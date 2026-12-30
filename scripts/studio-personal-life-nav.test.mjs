import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { money } from "../work/studio-empire/currency.js";
import { personalCareerPanel } from "../work/studio-empire/phase4a-ui.js";
import { CAREER_INNER_TABS } from "../work/studio-empire/personal-career-tabs.js";
import { personalLifeJournalPanel } from "../work/studio-empire/personal-life-ui.js";

const uiSrc = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
const phaseSrc = readFileSync(new URL("../work/studio-empire/phase4a-ui.js", import.meta.url), "utf8");
const lifeSrc = readFileSync(new URL("../work/studio-empire/personal-life-ui.js", import.meta.url), "utf8");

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
  filmLink: () => "",
};

function studio(mode = "Career") {
  return create(
    {
      studio: "Harbor Career",
      producer: "Rae Cole",
      year: 2026,
      cash: 40000,
      level: 1,
      mode,
      rivals: 0,
      birthMonth: 6,
      birthYear: 1990,
    },
    19,
  );
}

function productionUiState() {
  const match = uiSrc.match(/let p4aState = \{([^;]+)\};/);
  assert.ok(match, "ui.js declares p4aState");
  assert.match(match[1], /careerSubTab:\s*"overview"/);
  assert.match(match[1], /careerInnerTabs:\s*\{\}/);
  return { careerSubTab: "overview", careerInnerTabs: {} };
}

function clickCareerSubTab(uiState, id) {
  assert.match(uiSrc, /case "careerSubTab":/);
  assert.match(uiSrc, /p4aState\.careerSubTab = d\.id \|\| "overview"/);
  uiState.careerSubTab = id || "overview";
}

function clickCareerInnerTab(uiState, rawId) {
  assert.match(uiSrc, /case "careerInnerTab":/);
  assert.match(uiSrc, /raw\.indexOf\(":"\)/);
  const raw = String(rawId || "");
  const splitAt = raw.indexOf(":");
  const top = splitAt >= 0 ? raw.slice(0, splitAt) : uiState.careerSubTab || "overview";
  const inner = splitAt >= 0 ? raw.slice(splitAt + 1) : raw;
  uiState.careerInnerTabs = { ...(uiState.careerInnerTabs || {}), [top]: inner };
}

function renderProductionPersonalCareer(s, uiState) {
  assert.match(
    uiSrc,
    /\(\) => personalCareerPanel\(s, p4aState, \{ panel, stats, table, select, btn, form, field, esc, money, filmLink \}\)/,
  );
  assert.match(phaseSrc, /personalLifeJournalPanel\(s, h, uiState \|\| \{\}\)/);
  return personalCareerPanel(s, uiState, helpers);
}

test("production Personal Career view passes live p4aState into Personal Life", () => {
  assert.match(uiSrc, /navGroup\("Founder", navItem\(25\)/);
  assert.match(uiSrc, /"Personal Career"/);
  assert.doesNotMatch(lifeSrc, /if \(!uiState\)/);
  assert.doesNotMatch(lifeSrc, /Personal Life Activities/);
  assert.match(lifeSrc, /careerInnerTabBar\("personal-life", inner\)/);
});

test("sidebar Personal Life path renders inner tabs for Career and Sandbox defaults", () => {
  for (const mode of ["Career", "Sandbox"]) {
    const s = studio(mode);
    const uiState = productionUiState();
    clickCareerSubTab(uiState, "personal-life");
    const html = renderProductionPersonalCareer(s, uiState);
    assert.match(html, /data-career-inner-tabs="personal-life"/);
    assert.match(html, /class="sub-tabs finance-overview-tabs career-inner-tabs"/);
    assert.match(html, /Spent on Personal Life/);
    assert.doesNotMatch(html, /Personal Life Activities/);
    assert.doesNotMatch(html, /data-personal-life-item="college-tuition"/);
    for (const [id, label] of CAREER_INNER_TABS["personal-life"]) {
      assert.match(html, new RegExp('data-action="careerInnerTab" data-id="personal-life:' + id + '"'));
      assert.match(html, new RegExp(">" + label + "<"));
    }
  }
});

test("hyphenated personal-life inner tab ids survive the production click handler", () => {
  const s = studio();
  const uiState = productionUiState();
  clickCareerSubTab(uiState, "personal-life");

  const expected = {
    snapshot: /Spent on Personal Life/,
    education: /data-personal-life-item="college-tuition"/,
    travel: /data-personal-life-category="travel"/,
    relationships: /data-personal-life-category="relationships"/,
    family: /data-personal-life-category="family"/,
    social: /data-personal-life-category="social"/,
    development: /data-personal-life-category="development"/,
    community: /data-personal-life-category="community"/,
    timeline: /Personal Life Timeline/,
  };

  for (const [id] of CAREER_INNER_TABS["personal-life"]) {
    clickCareerInnerTab(uiState, "personal-life:" + id);
    assert.equal(uiState.careerInnerTabs["personal-life"], id);
    const html = renderProductionPersonalCareer(s, uiState);
    assert.match(html, /data-career-inner-tabs="personal-life"/);
    assert.match(html, expected[id]);
    assert.doesNotMatch(html, /Personal Life Activities/);
    if (id !== "snapshot") assert.doesNotMatch(html, /Spent on Personal Life/);
    if (id !== "education") assert.doesNotMatch(html, /data-personal-life-item="college-tuition"/);
    if (id !== "timeline") assert.doesNotMatch(html, /Personal Life Timeline/);
  }
});

test("omitting UI state still renders Personal Life inner tabs instead of the stacked layout", () => {
  const s = studio();
  const html = personalLifeJournalPanel(s, helpers);
  assert.match(html, /data-career-inner-tabs="personal-life"/);
  assert.match(html, /Spent on Personal Life/);
  assert.doesNotMatch(html, /Personal Life Activities/);
  const careerHtml = personalCareerPanel(s, { careerSubTab: "personal-life" }, helpers);
  assert.match(careerHtml, /data-career-inner-tabs="personal-life"/);
  assert.doesNotMatch(careerHtml, /Personal Life Activities/);
});
