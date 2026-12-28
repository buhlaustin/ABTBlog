import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { computeOpexBreakdown } from "../work/studio-empire/opex.js";
import {
  BENEFIT_POLICIES,
  CULTURE_INITIATIVES,
  initCorporateLife,
  computeBenefitsSummary,
  computeCultureArchetype,
  computeCultureInitiativesSummary,
  computeCorporateLifeSummary,
  cultureSimulationEffects,
  quoteCorporateEvent,
} from "../work/studio-empire/corporate-life.js";
import { corporateLifePanel } from "../work/studio-empire/corporate-life-ui.js";

const ORIGINAL_BENEFIT_IDS = [
  "healthInsurance",
  "retirement401k",
  "pto",
  "performanceBonuses",
  "profitSharing",
  "profDev",
  "wellnessPerks",
  "equityIncentives",
];
const NEW_BENEFIT_IDS = ["parentalLeave", "lifeDisability", "guildDues"];

const makeStudio = (opts = {}) =>
  create(
    {
      studio: "Meridian Pictures",
      producer: "Jordan Vance",
      year: 2026,
      cash: 250000,
      level: 1,
      mode: "Sandbox",
      rivals: 8,
      ...opts,
    },
    4242,
  );

function makeUiHelpers() {
  const esc = (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
  const money = (v) => "$" + Math.round(Number(v) || 0) + "K";
  const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
  const stats = (items) =>
    '<div class="stats">' +
    items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") +
    "</div>";
  const table = (cols, rows) =>
    rows.length
      ? '<div class="scroll"><table><thead><tr>' +
        cols.split("|").map((c) => "<th>" + c + "</th>").join("") +
        "</tr></thead><tbody>" +
        rows.map((row) => "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
        "</tbody></table></div>"
      : "<p>No entries yet.</p>";
  const form = (action, html, label, id = "") =>
    `<form data-action="${action}" data-id="${id}">${html}<button class="gold">${label}</button></form>`;
  const field = (label, key, value = "") =>
    `<label>${label}<input required name="${key}" value="${esc(value)}" maxlength="150"></label>`;
  const select = (label, key, opts, v) =>
    `<label>${label}<select name="${key}">${opts
      .map((x) => {
        const [id, t] = Array.isArray(x) ? x : [x, x];
        return '<option value="' + esc(id) + '" ' + (id === v ? "selected" : "") + ">" + esc(t) + "</option>";
      })
      .join("")}</select></label>`;
  const btn = (label, action, id = "", cls = "") =>
    `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`;
  return { panel, stats, table, form, field, select, btn, esc, money };
}

function visibleText(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
}

test("new benefit programs are distinct from the original eight and default off", () => {
  assert.equal(BENEFIT_POLICIES.length, 11);
  const ids = BENEFIT_POLICIES.map((p) => p.id);
  for (const id of ORIGINAL_BENEFIT_IDS) assert.ok(ids.includes(id), "missing original benefit " + id);
  for (const id of NEW_BENEFIT_IDS) assert.ok(ids.includes(id), "missing new benefit " + id);
  assert.equal(new Set(ids).size, ids.length);

  const names = BENEFIT_POLICIES.map((p) => p.name.toLowerCase());
  assert.ok(names.includes("parental & family leave"));
  assert.ok(names.includes("life & disability coverage"));
  assert.ok(names.includes("guild dues reimbursement"));
  assert.ok(!names.some((n) => n.includes("401") && n.includes("profit")));

  const s = makeStudio();
  const cl = initCorporateLife(s);
  for (const id of NEW_BENEFIT_IDS) assert.equal(cl.benefits[id], "none");
  assert.equal(computeBenefitsSummary(s).weeklyCost, 0);
});

test("legacy saves migrate new benefits to none without spiking OpEx", () => {
  let legacy = makeStudio({ cash: 300000 });
  legacy = command(legacy, "setDepartmentStaffing", {
    departmentId: "production",
    headcount: 12,
    staffingModel: "in_house",
    workArrangement: "in_office",
  });
  legacy = command(legacy, "setBenefitPolicy", { policyId: "healthInsurance", tierId: "standard" });
  const before = computeBenefitsSummary(legacy).weeklyCost;
  assert.ok(before > 0);

  delete legacy.corporateLife.benefits.parentalLeave;
  delete legacy.corporateLife.benefits.lifeDisability;
  delete legacy.corporateLife.benefits.guildDues;
  delete legacy.corporateLife.cultureInitiatives;
  delete legacy.corporateLife.cultureShifts;

  const migrated = migrate(legacy);
  assert.equal(migrated.corporateLife.benefits.parentalLeave, "none");
  assert.equal(migrated.corporateLife.benefits.lifeDisability, "none");
  assert.equal(migrated.corporateLife.benefits.guildDues, "none");
  assert.equal(migrated.corporateLife.benefits.healthInsurance, "standard");
  assert.equal(computeBenefitsSummary(migrated).weeklyCost, before);
  assert.equal(computeCultureInitiativesSummary(migrated).weeklyCost, 0);
  assert.equal(computeOpexBreakdown(migrated).categories.cultureInitiatives, 0);
  for (const id of CULTURE_INITIATIVES.map((p) => p.id)) {
    assert.equal(migrated.corporateLife.cultureInitiatives[id], false);
  }
});

test("new benefits charge weekly OpEx and improve retention or reputation", () => {
  let s = makeStudio({ cash: 400000 });
  s = command(s, "setDepartmentStaffing", {
    departmentId: "production",
    headcount: 14,
    staffingModel: "in_house",
    workArrangement: "in_office",
  });
  const baseline = computeBenefitsSummary(s);
  assert.equal(baseline.weeklyCost, 0);

  s = command(s, "setBenefitPolicy", { policyId: "parentalLeave", tierId: "standard" });
  s = command(s, "setBenefitPolicy", { policyId: "lifeDisability", tierId: "premium" });
  s = command(s, "setBenefitPolicy", { policyId: "guildDues", tierId: "standard" });
  const after = computeBenefitsSummary(s);
  assert.ok(after.weeklyCost > 0);
  assert.ok(after.retentionBonus > baseline.retentionBonus);
  assert.ok(after.reputationBonus > baseline.reputationBonus);
  assert.ok(after.satisfactionBonus > 0);
  assert.equal(computeOpexBreakdown(s).categories.employeeBenefits, after.weeklyCost);

  const beforeAutonomy = s.corporateLife.culture.creativeAutonomy;
  s = command(s, "advance", { weeks: 2 });
  assert.ok(s.corporateLife.culture.creativeAutonomy >= beforeAutonomy);
  const ledger = s.ledger.filter((r) => String(r[1]) === "Operating Expenses · Employee Benefits");
  assert.ok(ledger.length >= 2);
});

test("culture archetype, initiatives, and shift log have live effects", () => {
  const auteur = computeCultureArchetype({
    creativeAutonomy: 82,
    executionDiscipline: 54,
    collaborativeWarmth: 60,
    highStakesAmbition: 58,
  });
  assert.equal(auteur.id, "auteur_powerhouse");
  assert.ok(auteur.strengths.length >= 2);
  assert.ok(auteur.tradeoffs.length >= 2);
  assert.ok(auteur.identityEffectLabel);

  const balanced = computeCultureArchetype({
    creativeAutonomy: 64,
    executionDiscipline: 62,
    collaborativeWarmth: 65,
    highStakesAmbition: 63,
  });
  assert.equal(balanced.id, "balanced_major");

  let s = makeStudio({ cash: 400000 });
  s = command(s, "setDepartmentStaffing", {
    departmentId: "production",
    headcount: 10,
    staffingModel: "in_house",
    workArrangement: "in_office",
  });
  const beforeFx = cultureSimulationEffects(s);
  const beforeAutonomy = s.corporateLife.culture.creativeAutonomy;
  const beforeDiscipline = s.corporateLife.culture.executionDiscipline;

  s = command(s, "setCultureInitiative", { initiativeId: "directors_cut", enabled: "1" });
  const init = computeCultureInitiativesSummary(s);
  assert.equal(init.activeCount, 1);
  assert.ok(init.weeklyCost > 0);
  assert.equal(computeOpexBreakdown(s).categories.cultureInitiatives, init.weeklyCost);
  assert.ok(s.corporateLife.culture.creativeAutonomy > beforeAutonomy);
  assert.ok(s.corporateLife.culture.executionDiscipline < beforeDiscipline);
  assert.ok(s.corporateLife.cultureShifts.length >= 1);
  assert.match(s.corporateLife.cultureShifts[0].title, /Director's Cut Mandate/);

  const afterFx = cultureSimulationEffects(s);
  assert.ok(afterFx.originalScriptBonus >= beforeFx.originalScriptBonus);

  s.cash = Math.max(s.cash, 50000);
  const cashBefore = s.cash;
  s = command(s, "advance", { weeks: 1 });
  const initLedger = s.ledger.filter((r) => String(r[1]) === "Operating Expenses · Culture Initiatives");
  assert.equal(initLedger.length, 1);
  assert.equal(initLedger[0][2], -init.weeklyCost);
  assert.ok(s.cash < cashBefore);

  s = command(s, "hostCorporateEvent", { eventId: "town_hall", scale: "standard" });
  assert.ok(s.corporateLife.cultureShifts.some((row) => /Town Hall/.test(row.title)));
  assert.ok(s.corporateLife.cultureShifts.length <= 8);

  const summary = computeCorporateLifeSummary(s);
  assert.ok(summary.archetype?.name);
  assert.equal(summary.initiatives.activeCount, 1);
});

test("redesigned Corporate Events UI uses cards and keeps Host visible", () => {
  let s = makeStudio({ cash: 400000 });
  s = command(s, "setDepartmentStaffing", {
    departmentId: "production",
    headcount: 8,
    staffingModel: "in_house",
    workArrangement: "in_office",
  });
  s = command(s, "create", { title: "Glass Horizon", genre: "Drama", premise: "A quiet coastal thriller", budget: 15000 });
  s.films[0].stage = "Post";

  const h = makeUiHelpers();
  const html = corporateLifePanel(s, { corpLifeTab: "events", corpLifeScale: "standard" }, h);
  assert.match(html, /corp-event-grid/);
  assert.match(html, /corp-event-card/);
  assert.doesNotMatch(html, /Event\|Attendees\|Projected Cost\|Projected Impact\|Action/);
  assert.doesNotMatch(html, /<th>Projected Cost<\/th>/);
  assert.match(html, /Host \(/);
  assert.match(html, /<select name="scale">/);
  assert.match(html, /Venue &amp; cost/);
  assert.match(html, /Projected impact/);
  const text = visibleText(html);
  assert.match(text, /Holiday Party/);
  assert.match(text, /Private Film Screening/);
  assert.ok(!html.includes("<small>Seasonal"), "event descriptions must not use uppercase small tags");
  assert.match(html, /class="corp-card-copy"/);
  assert.match(html, /class="corp-pill"/);

  const quote = quoteCorporateEvent(s, { eventId: "town_hall", scale: "premium" });
  assert.ok(quote.venueLabel);
  assert.ok(quote.projected.cultureDelta.collaborativeWarmth > 0);

  const cultureHtml = corporateLifePanel(s, { corpLifeTab: "culture", corpLifeCultureTab: "profile" }, h);
  assert.match(cultureHtml, /Studio Culture Archetype/);
  assert.match(cultureHtml, /Signature Strengths/);
  const initHtml = corporateLifePanel(s, { corpLifeTab: "culture", corpLifeCultureTab: "initiatives" }, h);
  assert.match(initHtml, /Director's Cut Mandate/);
  assert.match(initHtml, /Open-Lot Cross-Division Labs/);
  assert.match(initHtml, /On-Time Milestone Bonuses/);
  assert.match(initHtml, /Awards-Season Prestige Push/);
  const shiftHtml = corporateLifePanel(s, { corpLifeTab: "culture", corpLifeCultureTab: "shifts" }, h);
  assert.match(shiftHtml, /Recent Culture Shifts/);

  const benHtml = corporateLifePanel(s, { corpLifeTab: "benefits" }, h);
  assert.match(benHtml, /Parental &amp; Family Leave/);
  assert.match(benHtml, /Life &amp; Disability Coverage/);
  assert.match(benHtml, /Guild Dues Reimbursement/);
});
