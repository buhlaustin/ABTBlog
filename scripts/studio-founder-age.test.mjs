import test from "node:test";
import assert from "node:assert/strict";
import { create, date, monthIndex } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { simDate } from "../work/studio-empire/history.js";
import {
  founderAge,
  formatFounderAge,
  gameCalendar,
  readFounderBirth,
} from "../work/studio-empire/founder-age.js";
import { computeCareerStats, initCareer } from "../work/studio-empire/career.js";
import { personalCareerPanel } from "../work/studio-empire/phase4a-ui.js";
import { buildRetrospective, careerNumbers } from "../work/studio-empire/retrospective.js";
import { office } from "../work/studio-empire/empire-ui.js";
import { money } from "../work/studio-empire/currency.js";

function firstWeekOfMonth(month) {
  for (let w = 0; w < 52; w++) {
    if (monthIndex(w) + 1 === month) return w;
  }
  throw new Error("No week for month " + month);
}

function juneFounder(opts = {}) {
  return create(
    {
      studio: "Meridian Pictures",
      producer: "Alex West",
      year: 2016,
      cash: 10000,
      level: 1,
      birthMonth: 6,
      birthYear: 1998,
      ...opts,
    },
    11,
  );
}

function stripBirth(s) {
  delete s.birthMonth;
  delete s.birthYear;
  if (s.career) {
    delete s.career.birthMonth;
    delete s.career.birthYear;
  }
  return s;
}

const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const helpers = {
  esc,
  money,
  panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
  stats: (items) =>
    '<div class="stats">' + items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") + "</div>",
  table: () => "",
  btn: (label, action, id = "") => '<button data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  form: (action, html, label) => '<form data-action="' + action + '">' + html + "<button>" + label + "</button></form>",
  field: (label, key, value = "") => "<label>" + label + '<input name="' + key + '" value="' + esc(value) + '"></label>',
  select: (label, key, opts, v) =>
    "<label>" +
    label +
    '<select name="' +
    key +
    '">' +
    opts
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return '<option value="' + esc(id) + '"' + (String(id) === String(v) ? " selected" : "") + ">" + esc(t) + "</option>";
      })
      .join("") +
    "</select></label>",
  filmLink: (f) => esc(f.title),
};

test("game calendar month matches the displayed in-game date helper", () => {
  const s = juneFounder();
  for (const week of [0, 17, 18, 21, 22, 51, 52, 74]) {
    s.week = week;
    const cal = gameCalendar(s);
    const sim = simDate(s);
    assert.equal(cal.year, sim.year);
    assert.equal(cal.month, sim.month);
    assert.match(date(s), new RegExp(sim.year));
  }
});

test("born June 1998 and starting January 2016 is age 17, then 18 in June, then 19 the next June", () => {
  const s = juneFounder();
  assert.equal(s.week, 0);
  assert.match(date(s), /^January 2016/);
  assert.equal(founderAge(s), 17);
  assert.equal(formatFounderAge(s), "17 (Born Jun 1998)");
  assert.equal(computeCareerStats(s).age, 17);

  const mayWeek = firstWeekOfMonth(5);
  s.week = mayWeek;
  assert.match(date(s), /^May 2016/);
  assert.equal(founderAge(s), 17);

  const juneWeek = firstWeekOfMonth(6);
  s.week = juneWeek;
  assert.match(date(s), /^June 2016/);
  assert.equal(founderAge(s), 18);
  assert.equal(formatFounderAge(s), "18 (Born Jun 1998)");

  s.week = 52 + juneWeek;
  assert.match(date(s), /^June 2017/);
  assert.equal(founderAge(s), 19);
});

test("advancing weeks updates live age when the calendar crosses the birth month", () => {
  let s = juneFounder({ mode: "Sandbox", rivals: 0, noIncident: true });
  assert.equal(founderAge(s), 17);
  const juneWeek = firstWeekOfMonth(6);
  s = command(s, "advance", { weeks: juneWeek });
  assert.equal(s.week, juneWeek);
  assert.match(date(s), /^June 2016/);
  assert.equal(founderAge(s), 18);
  s = command(s, "advance", { weeks: 52 });
  assert.match(date(s), /^June 2017/);
  assert.equal(founderAge(s), 19);
});

test("setup persists birth month and year on the save and career record", () => {
  const s = juneFounder();
  assert.equal(s.birthMonth, 6);
  assert.equal(s.birthYear, 1998);
  assert.equal(s.career.birthMonth, 6);
  assert.equal(s.career.birthYear, 1998);
  assert.deepEqual(readFounderBirth(s), { birthMonth: 6, birthYear: 1998 });
});

test("new games default birth year to about 26 years before the starting year", () => {
  const s = create({ studio: "Quartz", producer: "Rae", year: 2016, cash: 10000, level: 1 }, 3);
  assert.equal(s.birthMonth, 1);
  assert.equal(s.birthYear, 1990);
  assert.equal(founderAge(s), 26);
});

test("legacy saves without birth month or year render cleanly with no NaN", () => {
  const s = stripBirth(juneFounder());
  migrate(s);
  initCareer(s);
  assert.equal(readFounderBirth(s), null);
  assert.equal(founderAge(s), null);
  assert.equal(formatFounderAge(s), null);
  const stats = computeCareerStats(s);
  assert.equal(stats.age, null);
  assert.equal(stats.ageLabel, null);

  const html = personalCareerPanel(s, { careerSubTab: "overview" }, helpers);
  assert.doesNotMatch(html, /NaN/);
  assert.match(html, /Not set/);
  assert.match(html, /<small>Age<\/small><b>Not set<\/b>/);
  assert.match(html, /Save birth date/);
  assert.match(html, /Birth month/);
  assert.match(html, /Birth year/);
  assert.match(html, /<h3>Birth Date<\/h3>/);
  assert.doesNotMatch(html, /sandbox-birth-editor/);
  assert.doesNotMatch(html, /Birth Date · Sandbox/);

  const retro = buildRetrospective(s);
  assert.equal(retro.header.ageLabel, null);
  assert.doesNotMatch(JSON.stringify(careerNumbers(retro.header)), /NaN/);
  assert.equal(
    careerNumbers(retro.header).some(([k]) => k === "Age"),
    false,
  );
});

test("Personal Career shows live age and birth month/year", () => {
  const s = juneFounder();
  const html = personalCareerPanel(s, { careerSubTab: "overview" }, helpers);
  assert.match(html, /<small>Age<\/small><b>17<\/b>/);
  assert.doesNotMatch(html, /<small>Age<\/small><b>17 \(Born Jun 1998\)<\/b>/);
  assert.match(html, /Age 17 \(Born Jun 1998\)/);
  assert.doesNotMatch(html, /NaN/);
  assert.doesNotMatch(html, /Save birth date/);

  s.week = firstWeekOfMonth(6);
  const later = personalCareerPanel(s, { careerSubTab: "overview" }, helpers);
  assert.match(later, /<small>Age<\/small><b>18<\/b>/);
  assert.doesNotMatch(later, /<small>Age<\/small><b>18 \(Born Jun 1998\)<\/b>/);
  assert.match(later, /Age 18 \(Born Jun 1998\)/);
});

test("Sandbox can edit birth date; Career can set it only when missing", () => {
  const career = juneFounder();
  assert.throws(() => command(career, "setFounderBirth", { birthMonth: 1, birthYear: 1990 }));

  let legacy = stripBirth(juneFounder());
  legacy = command(legacy, "setFounderBirth", { birthMonth: 6, birthYear: 1998 });
  assert.equal(founderAge(legacy), 17);

  let sandbox = juneFounder({ mode: "Sandbox", rivals: 0 });
  sandbox = command(sandbox, "setFounderBirth", { birthMonth: 1, birthYear: 1990 });
  assert.equal(sandbox.career.birthMonth, 1);
  assert.equal(sandbox.birthYear, 1990);
  assert.equal(founderAge(sandbox), 26);

  const html = personalCareerPanel(sandbox, { careerSubTab: "overview" }, helpers);
  assert.match(html, /Save birth date/);
  assert.match(html, /<details class="sandbox-birth-editor"><summary>Birth Date · Sandbox<\/summary>/);
  assert.doesNotMatch(html, /<details class="sandbox-birth-editor"[^>]*\sopen/);
  assert.match(html, /<small>Age<\/small><b>26<\/b>/);
  assert.doesNotMatch(html, /<h3>Birth Date · Sandbox<\/h3>/);
});

test("President card and retrospective include live founder age when birth date is set", () => {
  const s = juneFounder({ mode: "Sandbox", rivals: 0 });
  const retro = buildRetrospective(s);
  assert.equal(retro.header.ageLabel, "17 (Born Jun 1998)");
  assert.deepEqual(
    careerNumbers(retro.header).find(([k]) => k === "Age"),
    ["Age", "17 (Born Jun 1998)"],
  );

  const suite = office(s, {
    panel: helpers.panel,
    stats: helpers.stats,
    table: helpers.table,
    form: helpers.form,
    field: helpers.field,
    select: helpers.select,
    btn: helpers.btn,
    esc: helpers.esc,
    money: helpers.money,
  });
  const html = suite.views[2]();
  assert.match(html, /Age 17 \(Born Jun 1998\)/);
  assert.doesNotMatch(html, /NaN/);
});
