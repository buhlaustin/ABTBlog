import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { money } from "../work/studio-empire/currency.js";
import { fee } from "../work/studio-empire/engine.js";
import {
  newTalentDirectory,
  nextTalentSort,
  sortedTalent,
  talentPageHtml,
  talentResultsHtml,
  talentSortKey,
} from "../work/studio-empire/talent-page-ui.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) =>
    '<div class="stats">' +
    rows.map(([k, v]) => "<div><small>" + k + "</small><b>" + v + "</b></div>").join("") +
    "</div>",
  table: (h, rows) =>
    rows.length
      ? '<div class="scroll"><table><thead><tr>' +
        h.split("|").map((c) => "<th>" + c + "</th>").join("") +
        "</tr></thead><tbody>" +
        rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
        "</tbody></table></div>"
      : "<p>No entries yet.</p>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  form: (a, b, l, id = "") =>
    '<form data-action="' + a + '" data-id="' + id + '">' + b + '<button class="gold">' + l + "</button></form>",
  field: (l, k, v = "") => "<label>" + l + '<input name="' + k + '" value="' + v + '"></label>',
  select: (l, k, opts, v) =>
    "<label>" +
    l +
    '<select name="' +
    k +
    '">' +
    (opts || [])
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return '<option value="' + id + '"' + (String(id) === String(v) ? " selected" : "") + ">" + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"),
  money,
  person: (id) => helpers.btn("Person#" + id, "openPerson", id, "link"),
  dealLabel: (a) => "Deal#" + a.id,
};

function studio() {
  return create(
    {
      studio: "Harbor Talent",
      producer: "Rae Cole",
      year: 2026,
      cash: 40000,
      level: 1,
      mode: "Sandbox",
      rivals: 0,
    },
    19,
  );
}

function pageView(s, extra = {}) {
  return {
    detail: extra.detail ?? null,
    directory: extra.directory || newTalentDirectory(),
    talentPageTab: extra.talentPageTab || "roster",
    talentProfileReturn: extra.talentProfileReturn || "roster",
    p4aState: { talentTab: "overview", talentFilmSource: "All", talentFilmRole: "All", talentPageTab: extra.talentPageTab || "roster" },
    p3bState: { producerSort: "lifetimeGross", selectedProducer: extra.selectedProducer ?? null },
  };
}

test("Talent page uses roster and leaderboard sub-tabs instead of stacking panels", () => {
  const s = studio();
  const roster = talentPageHtml(s, pageView(s), helpers);
  assert.match(roster, /finance-overview-tabs/);
  assert.match(roster, /Agency Roster/);
  assert.match(roster, /Producers Leaderboard/);
  assert.match(roster, /Agency roster/);
  assert.doesNotMatch(roster, /All-Time Producers Leaderboard/);
  assert.doesNotMatch(roster, /Order by/);
  assert.doesNotMatch(roster, /name="talentOrder"/);
  assert.match(roster, /talent-roster-filters/);
  assert.match(roster, /name="talentQuery"/);
  assert.match(roster, /name="talentRole"/);
  assert.match(roster, /name="talentGenre"/);
  assert.match(roster, /name="talentStatus"/);
  assert.match(roster, /data-action="talentSort"/);
  assert.match(roster, /talent-col-name/);
  assert.match(roster, /talent-genre-head/);
  assert.match(roster, /Page 1 of /);
  assert.match(roster, /name="talentPageSize"/);
  assert.match(roster, />Previous</);
  assert.match(roster, />Next</);

  const board = talentPageHtml(s, pageView(s, { talentPageTab: "leaderboard" }), helpers);
  assert.match(board, /All-Time Producers Leaderboard/);
  assert.doesNotMatch(board, /Agency roster/);
  assert.doesNotMatch(board, /name="talentQuery"/);
});

test("open talent profile is exclusive and offers Back to roster", () => {
  const s = studio();
  const person = s.people.find((p) => p.name === "Aaron Sorkin") || s.people[0];
  const html = talentPageHtml(s, pageView(s, { detail: person.id }), helpers);
  assert.match(html, /← Back to roster/);
  assert.match(html, /Close profile/);
  assert.match(html, new RegExp(person.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(html, /Agency roster/);
  assert.doesNotMatch(html, /All-Time Producers Leaderboard/);
  assert.doesNotMatch(html, /name="talentQuery"/);
  assert.doesNotMatch(html, /data-talent-page-tabs/);
});

test("profile opened from the leaderboard returns to the leaderboard", () => {
  const s = studio();
  const person = s.people[0];
  const html = talentPageHtml(
    s,
    pageView(s, { detail: person.id, talentProfileReturn: "leaderboard", talentPageTab: "leaderboard" }),
    helpers,
  );
  assert.match(html, /← Back to leaderboard/);
  assert.doesNotMatch(html, /All-Time Producers Leaderboard/);

  const producer = talentPageHtml(
    s,
    pageView(s, { selectedProducer: 15, talentPageTab: "leaderboard" }),
    helpers,
  );
  assert.match(producer, /Producer Career Profile/);
  assert.match(producer, /← Back to leaderboard/);
  assert.doesNotMatch(producer, /All-Time Producers Leaderboard/);
  assert.doesNotMatch(producer, /Agency roster/);
});

test("column sort keeps Lowest fee as Fee ascending and toggles direction", () => {
  const s = studio();
  const directory = newTalentDirectory();
  assert.equal(directory.talentOrder, "Roster");
  const rosterOrder = sortedTalent(s, directory).map((p) => p.id);
  assert.deepEqual(rosterOrder, s.people.map((p) => p.id));

  Object.assign(directory, nextTalentSort(directory, "Fee"));
  assert.equal(directory.talentOrder, "Fee");
  assert.equal(directory.talentDir, "asc");
  const byFee = sortedTalent(s, directory);
  for (let i = 1; i < Math.min(byFee.length, 40); i++) {
    assert.ok(fee(byFee[i - 1]) <= fee(byFee[i]));
  }

  const lowest = newTalentDirectory();
  lowest.talentOrder = "Lowest fee";
  assert.equal(talentSortKey(lowest.talentOrder), "Fee");
  const legacy = sortedTalent(s, lowest);
  assert.equal(fee(legacy[0]), Math.min(...s.people.map((p) => fee(p))));

  Object.assign(directory, nextTalentSort(directory, "Fee"));
  assert.equal(directory.talentDir, "desc");
  const expensive = sortedTalent(s, directory);
  assert.ok(fee(expensive[0]) >= fee(expensive[1]));

  Object.assign(directory, nextTalentSort(directory, "Skill"));
  assert.equal(directory.talentOrder, "Skill");
  assert.equal(directory.talentDir, "desc");
  const skilled = sortedTalent(s, directory);
  assert.ok(skilled[0].skill >= skilled[1].skill);
});

test("pager page size and markup stay in the results fragment", () => {
  const s = studio();
  const directory = newTalentDirectory();
  directory.talentPageSize = 25;
  const html = talentResultsHtml(s, directory, helpers);
  const pages = Math.ceil(s.people.length / 25);
  assert.match(html, new RegExp("Page 1 of " + pages));
  assert.equal((html.match(/class="talent-pager"/g) || []).length, 2);
  assert.match(html, /<option value="25" selected>/);
  directory.offset = 25;
  const page2 = talentResultsHtml(s, directory, helpers);
  assert.match(page2, /Page 2 of /);
  assert.match(page2, /data-action="talentOffset"/);
});

test("ui.js no longer stacks the talent profile above the roster", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../work/studio-empire/style.css", import.meta.url), "utf8");
  assert.match(ui, /talentPageHtml/);
  assert.doesNotMatch(ui, /"Order by"/);
  assert.doesNotMatch(ui, /Previous 50/);
  assert.match(css, /\.talent-roster-filters/);
  assert.match(css, /\.talent-page/);
  assert.match(css, /overflow-x:\s*hidden/);
});
