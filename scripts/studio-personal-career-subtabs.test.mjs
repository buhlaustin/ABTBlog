import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { money } from "../work/studio-empire/currency.js";
import { personalCareerPanel, PERSONAL_CAREER_TABS } from "../work/studio-empire/phase4a-ui.js";
import {
  CAREER_INNER_TABS,
  resolveCareerInnerTab,
} from "../work/studio-empire/personal-career-tabs.js";
import { personalLifeJournalPanel } from "../work/studio-empire/personal-life-ui.js";
import { retrospectivePanel } from "../work/studio-empire/retrospective-ui.js";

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

function studio() {
  return create(
    {
      studio: "Harbor Career",
      producer: "Rae Cole",
      year: 2026,
      cash: 40000,
      level: 1,
      mode: "Sandbox",
      rivals: 0,
      birthMonth: 6,
      birthYear: 1990,
    },
    19,
  );
}

test("Personal Career top-level tab list is unchanged", () => {
  assert.deepEqual(
    PERSONAL_CAREER_TABS.map(([id]) => id),
    ["overview", "creative", "filmography", "wealth", "lifestyle", "personal-life", "retrospective", "awards", "rankings"],
  );
});

test("stacked Personal Career tabs expose nested sub-tabs and keep one panel visible", () => {
  const s = studio();
  const expected = {
    overview: ["Executive &amp; Career Overview", "Active Project Commitments", "Dynamic Career Timeline"],
    lifestyle: ["Personal Wealth &amp; Lifestyle", "Personal Lifestyle", "Personal Wealth Spending", "Owned Personal Assets", "Personal Spend History"],
    "personal-life": ["Personal Life", "Education", "Travel", "Personal Life Timeline"],
    retrospective: ["Career in Numbers", "retro-timeline"],
    awards: ["Honors &amp; Personal Career Records", "Individual Awards"],
  };

  for (const [top, tabs] of Object.entries(CAREER_INNER_TABS)) {
    const first = personalCareerPanel(s, { careerSubTab: top, careerInnerTabs: {} }, helpers);
    assert.match(first, new RegExp('data-career-inner-tabs="' + top + '"'));
    assert.match(first, /class="sub-tabs finance-overview-tabs career-inner-tabs"/);
    for (const [id, label] of tabs) {
      assert.match(first, new RegExp('data-action="careerInnerTab" data-id="' + top + ":" + id + '"'));
      assert.match(first, new RegExp(">" + label + "<"));
    }
    const htmlByTab = {};
    for (const [id] of tabs) {
      htmlByTab[id] = personalCareerPanel(s, { careerSubTab: top, careerInnerTabs: { [top]: id } }, helpers);
      assert.match(htmlByTab[id], new RegExp('data-id="' + top + ":" + id + '"[^>]*class="selected"|class="selected"[^>]*data-id="' + top + ":" + id + '"'));
    }
    if (top === "overview") {
      assert.match(htmlByTab.snapshot, /Executive &amp; Career Overview/);
      assert.doesNotMatch(htmlByTab.snapshot, /Dynamic Career Timeline/);
      assert.match(htmlByTab.commitments, /Active Project Commitments/);
      assert.doesNotMatch(htmlByTab.commitments, /Executive &amp; Career Overview/);
      assert.match(htmlByTab.timeline, /Dynamic Career Timeline/);
    }
    if (top === "lifestyle") {
      assert.match(htmlByTab.snapshot, /Personal Wealth &amp; Lifestyle/);
      assert.doesNotMatch(htmlByTab.snapshot, /Personal Wealth Spending/);
      assert.match(htmlByTab.lifestyle, /Change Lifestyle/);
      assert.match(htmlByTab.spending, /Personal Wealth Spending/);
      assert.match(htmlByTab.spending, /data-personal-wealth-filters/);
      assert.match(htmlByTab.owned, /Owned Personal Assets/);
      assert.match(htmlByTab.history, /Personal Spend History/);
    }
    if (top === "personal-life") {
      assert.match(htmlByTab.snapshot, /Spent on Personal Life/);
      assert.doesNotMatch(htmlByTab.snapshot, /data-personal-life-item="college-tuition"/);
      assert.match(htmlByTab.education, /data-personal-life-item="college-tuition"/);
      assert.match(htmlByTab.travel, /data-personal-life-category="travel"/);
      assert.doesNotMatch(htmlByTab.travel, /data-personal-life-category="education"/);
      assert.match(htmlByTab.timeline, /Personal Life Timeline/);
    }
    if (top === "retrospective") {
      assert.match(htmlByTab.summary, /Career in Numbers/);
      assert.doesNotMatch(htmlByTab.summary, /data-retro-order/);
      assert.match(htmlByTab.timeline, /data-retro-order/);
      assert.match(htmlByTab.timeline, /data-action="retroFilter"/);
      assert.match(htmlByTab.summary, /data-action="retroPdf"/);
    }
    if (top === "awards") {
      assert.match(htmlByTab.honors, /Honors &amp; Personal Career Records/);
      assert.doesNotMatch(htmlByTab.honors, /Individual Awards/);
      assert.match(htmlByTab.awards, /Individual Awards/);
      assert.doesNotMatch(htmlByTab.awards, /Honors &amp; Personal Career Records/);
    }
    void expected;
  }
});

test("nested Personal Career tab choice persists from UI state across re-renders", () => {
  const s = studio();
  const stored = {
    careerSubTab: "overview",
    careerInnerTabs: { overview: "timeline", lifestyle: "spending", awards: "awards" },
  };
  const overview = personalCareerPanel(s, stored, helpers);
  assert.match(overview, /Dynamic Career Timeline/);
  assert.doesNotMatch(overview, /Executive &amp; Career Overview/);
  assert.equal(resolveCareerInnerTab("overview", stored), "timeline");

  const lifestyle = personalCareerPanel(s, { ...stored, careerSubTab: "lifestyle" }, helpers);
  assert.match(lifestyle, /Personal Wealth Spending/);
  assert.equal(resolveCareerInnerTab("lifestyle", stored), "spending");

  const awards = personalCareerPanel(s, { ...stored, careerSubTab: "awards" }, helpers);
  assert.match(awards, /Individual Awards/);
  assert.equal(resolveCareerInnerTab("overview", stored), "timeline", "switching top tabs keeps the Overview inner choice");

  const fallback = personalCareerPanel(s, { careerSubTab: "overview", careerInnerTabs: { overview: "nope" } }, helpers);
  assert.match(fallback, /Executive &amp; Career Overview/);
});

test("single-panel Personal Career tabs stay unsplit", () => {
  const s = studio();
  for (const top of ["creative", "filmography", "rankings"]) {
    const html = personalCareerPanel(s, { careerSubTab: top, careerInnerTabs: {} }, helpers);
    assert.doesNotMatch(html, /data-career-inner-tabs=/);
  }
  const filmography = personalCareerPanel(s, { careerSubTab: "filmography" }, helpers);
  assert.match(filmography, /Personal Filmography/);
  assert.match(filmography, /name="careerFilmQuery"/);
  const rankings = personalCareerPanel(s, { careerSubTab: "rankings" }, helpers);
  assert.match(rankings, /Industry Career Rankings/);
  assert.match(rankings, /name="careerLbQuery"/);
});

test("Personal Life always renders inner tabs, including callers that omit UI state", () => {
  const s = studio();
  const life = personalLifeJournalPanel(s, helpers);
  assert.match(life, /data-career-inner-tabs="personal-life"/);
  assert.match(life, /Spent on Personal Life/);
  assert.doesNotMatch(life, /Personal Life Activities/);
  assert.doesNotMatch(life, /data-personal-life-item="college-tuition"/);

  const education = personalLifeJournalPanel(s, helpers, { careerInnerTabs: { "personal-life": "education" } });
  assert.match(education, /data-career-inner-tabs="personal-life"/);
  assert.match(education, /data-personal-life-item="college-tuition"/);
  assert.doesNotMatch(education, /Personal Life Timeline/);

  const retro = retrospectivePanel(s, {}, helpers);
  assert.match(retro, /Career in Numbers/);
  assert.match(retro, /data-retro-order/);
  assert.doesNotMatch(retro, /data-career-inner-tabs=/);
});

test("ui.js stores nested Personal Career tab choice on careerInnerTab", () => {
  const src = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.match(src, /careerInnerTabs:\s*\{\}/);
  assert.match(src, /case "careerInnerTab"/);
  assert.match(src, /p4aState\.careerInnerTabs/);
});
