import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { computeOpexBreakdown } from "../work/studio-empire/opex.js";
import { generateFinancialReport } from "../work/studio-empire/corporate.js";
import { capTable } from "../work/studio-empire/ownership.js";
import {
  CORPORATE_EVENTS,
  BENEFIT_POLICIES,
  EVENT_SCALE_ORDER,
  MAX_EVENTS_PER_26_WEEKS,
  initCorporateLife,
  eligibleBenefitsHeadcount,
  computeBenefitsSummary,
  computeCorporateLifeSummary,
  checkEventEligibility,
  quoteCorporateEvent,
  isCorporateLifeEnabled,
  cultureSimulationEffects,
  cultureAdjustedTalentFee,
  cultureAdjustedProductionCost,
  cultureIncidentRiskMultiplier,
  cultureAwardsScoreBonus,
  cultureTalentFeeMultiplier,
} from "../work/studio-empire/corporate-life.js";
import { corporateLifePanel } from "../work/studio-empire/corporate-life-ui.js";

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
    7777,
  );

function makeUiHelpers() {
  // Match the live Studio Empire helpers in work/studio-empire/ui.js so tests
  // catch argument-order bugs that previously dumped <select> markup as text.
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
        return (
          '<option value="' +
          esc(id) +
          '" ' +
          (id === v ? "selected" : "") +
          ">" +
          esc(t) +
          "</option>"
        );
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

function assertCleanCorporateLifeHtml(html, label) {
  assert.ok(html.length > 100, label + " must render non-empty HTML");
  assert.equal((html.match(/<select\b/g) || []).length, (html.match(/<\/select>/g) || []).length, label + " must close every <select>");
  assert.equal((html.match(/<form\b/g) || []).length, (html.match(/<\/form>/g) || []).length, label + " must close every <form>");
  assert.equal((html.match(/<option\b/g) || []).length, (html.match(/<\/option>/g) || []).length, label + " must close every <option>");
  assert.ok(!/data-id="[^"]*</.test(html), label + " must not dump HTML into data-id");
  const text = visibleText(html);
  assert.ok(!text.includes('">'), label + ' must not leak stray "> characters into visible text');
  assert.ok(!/<\/?(select|option|form|label|input)\b/i.test(text), label + " must not leak raw control tags into visible text");
}

test("1. $0 solo founder with 0 direct employees pays $0 benefits and renders clean empty-state UI", () => {
  let s = makeStudio({ cash: 0, mode: "Career", startingBackground: "bootstrapped" });
  // Ensure 0 direct staff across all departments
  for (const d of Object.values(s.opex.departments)) {
    d.headcount = 0;
  }
  const hc = eligibleBenefitsHeadcount(s);
  assert.equal(hc.eligibleEmployees, 0, "Solo founder must have 0 eligible direct employees");

  // Enable EVERY non-equity benefit policy to its highest tier
  for (const pol of BENEFIT_POLICIES) {
    if (pol.isEquity) continue;
    const topTier = pol.tiers[pol.tiers.length - 1];
    s = command(s, "setBenefitPolicy", { policyId: pol.id, tierId: topTier.id });
  }

  const ben = computeBenefitsSummary(s);
  assert.equal(ben.weeklyCost, 0, "$0 solo founder with 0 direct staff must pay $0/wk for benefits");
  assert.equal(ben.annualCost, 0, "$0 solo founder annualized benefits must be $0/yr");
  assert.equal(computeOpexBreakdown(s).categories.employeeBenefits, 0, "OpEx breakdown must show $0 benefits");

  // Advance 4 weeks and verify zero Employee Benefits ledger entries
  for (let i = 0; i < 4; i++) s = command(s, "advance", { weeks: 1 });
  const benEntries = (s.ledger || []).filter((r) => String(r[1]).includes("Employee Benefits"));
  assert.equal(benEntries.length, 0, "Solo founder must have zero Employee Benefits charges in ledger");

  // Render all 4 UI sub-views cleanly without throwing
  const h = makeUiHelpers();
  for (const tab of ["culture", "events", "benefits", "history"]) {
    const html = corporateLifePanel(s, { corpLifeTab: tab, corpLifeScale: "standard", corpLifeHistPage: 1 }, h);
    assertCleanCorporateLifeHtml(html, "Sub-view " + tab);
  }
  const benHtml = corporateLifePanel(s, { corpLifeTab: "benefits" }, h);
  assert.ok(benHtml.includes("$0/wk"), "Benefits UI must clearly display $0/wk for solo founder");
});

test("2. Indie (5-20) vs Conglomerate (200+) benefits & event scaling strictly from workforceSummary (excludes contractors)", () => {
  let indie = makeStudio({ cash: 500000 });
  for (const d of Object.values(indie.opex.departments)) d.headcount = 0;
  // 10 in-house Production staff (triggers +1 auto VP => 11 eligible direct employees)
  indie = command(indie, "setDepartmentStaffing", { departmentId: "production", headcount: 10, staffingModel: "in_house", workArrangement: "in_office" });
  // Add 30 outsourced Marketing contractors — MUST be excluded from benefits!
  indie = command(indie, "setDepartmentStaffing", { departmentId: "marketing", headcount: 30, staffingModel: "outsourced", workArrangement: "remote" });

  const indieHc = eligibleBenefitsHeadcount(indie);
  assert.equal(indieHc.departmentStaff, 10);
  assert.equal(indieHc.departmentHeads, 1);
  assert.equal(indieHc.contractorsExcluded, 30, "30 outsourced contractors must be tracked as excluded");
  assert.equal(indieHc.eligibleEmployees, 11, "Only direct staff + auto-VPs + executives count toward benefits");

  indie = command(indie, "setBenefitPolicy", { policyId: "healthInsurance", tierId: "standard" });
  indie = command(indie, "setBenefitPolicy", { policyId: "retirement401k", tierId: "match_5" });
  const indieBen = computeBenefitsSummary(indie);
  assert.ok(indieBen.weeklyCost > 0, "Indie studio with 11 direct employees must pay positive benefits cost");

  // Adding 50 more outsourced contractors must NOT change benefits cost by $1
  const costBefore = indieBen.weeklyCost;
  indie = command(indie, "setDepartmentStaffing", { departmentId: "distribution", headcount: 50, staffingModel: "outsourced", workArrangement: "remote" });
  assert.equal(computeBenefitsSummary(indie).weeklyCost, costBefore, "Outsourced contractors must never increase benefits cost");

  // Conglomerate (220+ direct staff)
  let cong = makeStudio({ cash: 5000000 });
  for (const d of Object.values(cong.opex.departments)) d.headcount = 0;
  cong = command(cong, "setDepartmentStaffing", { departmentId: "production", headcount: 80, staffingModel: "in_house", workArrangement: "in_office" });
  cong = command(cong, "setDepartmentStaffing", { departmentId: "marketing", headcount: 70, staffingModel: "in_house", workArrangement: "in_office" });
  cong = command(cong, "setDepartmentStaffing", { departmentId: "distribution", headcount: 70, staffingModel: "in_house", workArrangement: "in_office" });
  cong = command(cong, "setBenefitPolicy", { policyId: "healthInsurance", tierId: "standard" });
  cong = command(cong, "setBenefitPolicy", { policyId: "retirement401k", tierId: "match_5" });

  const congHc = eligibleBenefitsHeadcount(cong);
  const congBen = computeBenefitsSummary(cong);
  assert.ok(congHc.eligibleEmployees >= 220, "Conglomerate should have 220+ direct employees");
  assert.ok(congBen.weeklyCost > indieBen.weeklyCost * 15, "Conglomerate benefits cost must scale proportionally with direct headcount");

  // Event cost scaling: Indie vs Conglomerate
  const indieQuote = quoteCorporateEvent(indie, { eventId: "town_hall", scale: "standard" });
  const congQuote = quoteCorporateEvent(cong, { eventId: "town_hall", scale: "standard" });
  assert.ok(congQuote.attendees > indieQuote.attendees * 10, "Conglomerate event attendance must scale with direct headcount");
  assert.ok(congQuote.totalCost > indieQuote.totalCost * 2, "Conglomerate event cost must scale with attendance");
});

test("3. Event eligibility, 12 events, 4 scales, cooldowns, diminishing returns & anti-farming cap", () => {
  assert.equal(CORPORATE_EVENTS.length, 12, "Must define exactly 12 corporate events");
  let s = makeStudio({ cash: 500000 });
  for (const d of Object.values(s.opex.departments)) d.headcount = 0;
  s = command(s, "setDepartmentStaffing", { departmentId: "production", headcount: 10, staffingModel: "in_house", workArrangement: "in_office" });

  // Eligibility checks
  s.week = 10; // Week 11 of year -> outside holiday window (weeks 45-52 or 1)
  assert.equal(checkEventEligibility(s, "holiday_party").eligible, false, "Holiday Party ineligible outside seasonal window");
  s.week = 48; // Week 49 of year -> inside holiday window
  assert.equal(checkEventEligibility(s, "holiday_party").eligible, true, "Holiday Party eligible in Nov-Dec window");

  assert.equal(checkEventEligibility(s, "company_anniversary").eligible, false, "Company Anniversary ineligible before week 52");
  assert.equal(checkEventEligibility(s, "wrap_party").eligible, false, "Wrap Party ineligible with no wrapped film");
  assert.equal(checkEventEligibility(s, "executive_retreat").eligible, true, "Executive Retreat eligible with automatic VP");

  // 4-scale cost and impact progression
  const quotes = EVENT_SCALE_ORDER.map((sc) => quoteCorporateEvent(s, { eventId: "charity_event", scale: sc }));
  for (let i = 1; i < quotes.length; i++) {
    assert.ok(quotes[i].totalCost > quotes[i - 1].totalCost, "Higher event scale must cost more");
    assert.ok(quotes[i].projected.moraleGain > quotes[i - 1].projected.moraleGain, "Higher event scale must have larger projected impact");
  }

  // Host 1st event -> cooldown blocks immediate repeat
  s.opex.morale = 60;
  s = command(s, "hostCorporateEvent", { eventId: "town_hall", scale: "standard" });
  const cdCheck = checkEventEligibility(s, "town_hall");
  assert.equal(cdCheck.eligible, false, "Town Hall must be on cooldown immediately after hosting");
  assert.ok(cdCheck.cooldownRemaining > 0);

  // Diminishing returns on subsequent events within 13 weeks
  const drAfter1 = quoteCorporateEvent(s, { eventId: "charity_event", scale: "standard" }).diminishingMultiplier;
  assert.equal(drAfter1, 0.75, "2nd event within 13 weeks must have 75% diminishing returns");

  s = command(s, "hostCorporateEvent", { eventId: "charity_event", scale: "standard" });
  const drAfter2 = quoteCorporateEvent(s, { eventId: "employee_appreciation", scale: "standard" }).diminishingMultiplier;
  assert.equal(drAfter2, 0.5, "3rd event within 13 weeks must have 50% diminishing returns");

  s = command(s, "hostCorporateEvent", { eventId: "employee_appreciation", scale: "standard" });
  s = command(s, "hostCorporateEvent", { eventId: "family_day", scale: "standard" });

  // 4 events hosted in 26-week window -> anti-farming cap blocks 5th event
  assert.equal(s.corporateLife.recentEventWeeks.length, MAX_EVENTS_PER_26_WEEKS);
  const capCheck = checkEventEligibility(s, "holiday_party");
  assert.equal(capCheck.eligible, false, "Anti-farming cap must block 5th event within 26 weeks");
  assert.equal(capCheck.atCap, true);
  assert.throws(() => command(s, "hostCorporateEvent", { eventId: "holiday_party", scale: "modest" }), /fatigue cap/i);
});

test("4. Internal Private Film Screening boosts morale/culture only — zero film score/BO impact; Theater & HR reduce costs", () => {
  let s = makeStudio({ cash: 500000 });
  for (const d of Object.values(s.opex.departments)) d.headcount = 0;
  s = command(s, "setDepartmentStaffing", { departmentId: "production", headcount: 12, staffingModel: "in_house", workArrangement: "in_office" });

  // Create a wrapped film in Post stage with known quality/critics/audience/estimate
  s = command(s, "create", { title: "Glass Horizon", genre: "Drama", premise: "A quiet coastal thriller", budget: 15000 });
  const film = s.films[0];
  film.stage = "Post";
  film.quality = 74;
  film.critics = 76;
  film.audienceScore = 79;
  film.estimate = 42000;
  film.hype = 55;

  const baseQuote = quoteCorporateEvent(s, { eventId: "private_screening", scale: "standard" });
  assert.equal(baseQuote.eligible, true, "Private Film Screening must be eligible with a Post-stage film");

  // Add Screening & Premiere Theater -> reduces venue cost by 65%
  s.realEstate.assets.push({ id: 99, type: "screening_theater", name: "Studio Screening Theater", status: "Owned", tier: 1 });
  const theaterQuote = quoteCorporateEvent(s, { eventId: "private_screening", scale: "standard" });
  assert.equal(theaterQuote.venueDiscountPct, 65, "Screening Theater must give 65% venue discount on Private Film Screening");
  assert.ok(theaterQuote.totalCost < baseQuote.totalCost, "Screening Theater must reduce total screening cost");

  // Staff HR department -> reduces planning overhead further
  s = command(s, "setDepartmentStaffing", { departmentId: "hr", headcount: 15, staffingModel: "in_house", workArrangement: "in_office" });
  const hrQuote = quoteCorporateEvent(s, { eventId: "private_screening", scale: "standard" });
  assert.ok(hrQuote.hrDiscountPct > 0, "Staffed HR department must apply planning discount");

  s.opex.morale = 65;
  const beforeWarmth = s.corporateLife.culture.collaborativeWarmth;
  s = command(s, "hostCorporateEvent", { eventId: "private_screening", scale: "premium", filmId: film.id });

  // Morale & culture increased
  assert.ok(s.opex.morale > 65, "Private Film Screening must boost employee morale");
  assert.ok(s.corporateLife.culture.collaborativeWarmth > beforeWarmth, "Private Film Screening must boost culture");

  // STRICT CHECK: zero modification to film quality, critics, audience, hype, or BO forecast
  const afterFilm = s.films.find((f) => f.id === film.id);
  assert.equal(afterFilm.quality, 74, "Private Film Screening must NEVER modify film quality");
  assert.equal(afterFilm.critics, 76, "Private Film Screening must NEVER modify critic score");
  assert.equal(afterFilm.audienceScore, 79, "Private Film Screening must NEVER modify audience score");
  assert.equal(afterFilm.estimate, 42000, "Private Film Screening must NEVER modify box-office forecast");
  assert.equal(afterFilm.hype, 55, "Private Film Screening must NEVER modify film hype");
});

test("5. Restructuring communication modifies layoff morale penalty cleanly ONCE and logs to History", () => {
  // Baseline layoff without communication
  let sNone = makeStudio({ cash: 500000 });
  for (const d of Object.values(sNone.opex.departments)) d.headcount = 0;
  sNone = command(sNone, "setDepartmentStaffing", { departmentId: "production", headcount: 20, staffingModel: "in_house", workArrangement: "in_office" });
  sNone = command(sNone, "setDepartmentStaffing", { departmentId: "hr", headcount: 10, staffingModel: "in_house", workArrangement: "in_office" });
  sNone.opex.morale = 80;
  sNone = command(sNone, "executeLayoffs", { departmentId: "production", headcountToCut: 16, communicationMode: "none" });
  const dropNone = 80 - sNone.opex.morale;
  assert.ok(dropNone > 0, "Baseline layoff must reduce morale");

  // Identical layoff WITH Town Hall communication
  let sComm = makeStudio({ cash: 500000 });
  for (const d of Object.values(sComm.opex.departments)) d.headcount = 0;
  sComm = command(sComm, "setDepartmentStaffing", { departmentId: "production", headcount: 20, staffingModel: "in_house", workArrangement: "in_office" });
  sComm = command(sComm, "setDepartmentStaffing", { departmentId: "hr", headcount: 10, staffingModel: "in_house", workArrangement: "in_office" });
  sComm.opex.morale = 80;
  sComm = command(sComm, "executeLayoffs", { departmentId: "production", headcountToCut: 16, communicationMode: "town_hall" });
  const dropComm = 80 - sComm.opex.morale;

  assert.ok(dropComm < dropNone, "Town Hall communication must mitigate layoff morale penalty (" + dropComm + " < " + dropNone + ")");
  assert.ok(dropComm >= 0, "Morale drop must be non-negative");

  // Logged cleanly to Corporate Life History once
  const restrLogs = sComm.corporateLife.history.filter((h) => h.kind === "restructuring");
  assert.equal(restrLogs.length, 1, "Restructuring communication must be logged exactly once in History");
  assert.equal(restrLogs[0].communication, "Town Hall");
});

test("6. Single-ledger reconciliation for events & benefits + clean Equity Incentives sync with ownership.js", () => {
  let s = makeStudio({ cash: 500000 });
  for (const d of Object.values(s.opex.departments)) d.headcount = 0;
  s = command(s, "setDepartmentStaffing", { departmentId: "production", headcount: 25, staffingModel: "in_house", workArrangement: "in_office" });
  s = command(s, "setBenefitPolicy", { policyId: "healthInsurance", tierId: "standard" });
  s = command(s, "setBenefitPolicy", { policyId: "pto", tierId: "generous" });

  // Host an event and verify exact single-ledger cash deduction
  const quote = quoteCorporateEvent(s, { eventId: "town_hall", scale: "premium" });
  const cashBeforeEvent = s.cash;
  s = command(s, "hostCorporateEvent", { eventId: "town_hall", scale: "premium" });
  assert.equal(cashBeforeEvent - s.cash, quote.totalCost, "Event cost must be deducted from cash exactly once");
  const eventLedger = s.ledger.filter((r) => String(r[1]).includes("Corporate Events · Town Hall"));
  assert.equal(eventLedger.length, 1, "Event must appear exactly once in s.ledger");
  assert.equal(eventLedger[0][2], -quote.totalCost);

  // Advance 1 week and verify Employee Benefits charged ONCE and matches OpEx breakdown
  const expectedBenWeekly = computeBenefitsSummary(s).weeklyCost;
  assert.ok(expectedBenWeekly > 0);
  const opexBefore = computeOpexBreakdown(s);
  assert.equal(opexBefore.categories.employeeBenefits, expectedBenWeekly);

  s = command(s, "advance", { weeks: 1 });
  const benLedger = s.ledger.filter((r) => String(r[1]) === "Operating Expenses · Employee Benefits");
  assert.equal(benLedger.length, 1, "Employee Benefits must be charged exactly once per week");
  assert.equal(benLedger[0][2], -expectedBenWeekly);

  // Financial report includes both Operating Expenses entries cleanly in overheadInterestCosts
  const report = generateFinancialReport(s, "Annual");
  assert.ok(report.incomeStatement.overheadInterestCosts >= quote.totalCost + expectedBenWeekly, "Annual Financial Report must reconcile event & benefit OpEx");

  // Equity Incentives -> ties cleanly to ownership.js Employee Option Pool without double-issuing
  const sharesBefore = s.ownership.totalShares;
  s = command(s, "setBenefitPolicy", { policyId: "equityIncentives", tierId: "pool_5" });
  const capAfter5 = capTable(s);
  const poolRow5 = capAfter5.rows.find((r) => r.category === "Employee" && r.name === "Employee Option Pool");
  assert.ok(poolRow5, "Employee Option Pool row must exist on cap table");
  assert.ok(Math.abs(poolRow5.pct - 5) < 0.25, "Employee Option Pool must be ~5%");
  assert.ok(s.ownership.totalShares > sharesBefore);

  // Re-setting to same tier or toggling off and back to 5% must NOT double-issue shares
  const sharesAt5 = s.ownership.totalShares;
  s = command(s, "setBenefitPolicy", { policyId: "equityIncentives", tierId: "none" });
  s = command(s, "setBenefitPolicy", { policyId: "equityIncentives", tierId: "pool_5" });
  assert.equal(s.ownership.totalShares, sharesAt5, "Re-enabling same option pool tier must not double-issue shares");
  assert.equal(s.ownership.shareholders.filter((h) => h.name === "Employee Option Pool").length, 1, "Must keep single Employee Option Pool row");
});

test("7. Save/reload migration compatibility & Sandbox Corporate Life disable toggle", () => {
  // Legacy save missing s.corporateLife
  let legacy = makeStudio({ cash: 300000 });
  delete legacy.corporateLife;
  const migrated = migrate(legacy);
  assert.ok(migrated.corporateLife, "migrate() must initialize s.corporateLife on older saves");
  assert.equal(isCorporateLifeEnabled(migrated), true);

  // Hire staff & enable benefits
  let s = command(migrated, "setDepartmentStaffing", { departmentId: "production", headcount: 15, staffingModel: "in_house", workArrangement: "in_office" });
  s = command(s, "setBenefitPolicy", { policyId: "healthInsurance", tierId: "premium" });
  assert.ok(computeBenefitsSummary(s).weeklyCost > 0);

  // Disable Corporate Life in Sandbox Controls
  s = command(s, "configureSandboxCorporateLife", { enabled: false });
  assert.equal(isCorporateLifeEnabled(s), false, "Corporate Life must be disabled via Sandbox toggle");
  assert.equal(computeBenefitsSummary(s).weeklyCost, 0, "Disabled Corporate Life must set benefits upkeep to $0/wk");
  assert.equal(computeOpexBreakdown(s).categories.employeeBenefits, 0);

  // Advance 4 weeks -> staffing, payroll, production, and finances keep running with zero breakage
  const ledgerLenBefore = s.ledger.length;
  for (let i = 0; i < 4; i++) s = command(s, "advance", { weeks: 1 });
  assert.ok(s.ledger.length > ledgerLenBefore, "Core studio payroll/finances continue cleanly when Corporate Life is disabled");
  const newBenCharges = s.ledger.slice(ledgerLenBefore).filter((r) => String(r[1]).includes("Employee Benefits"));
  assert.equal(newBenCharges.length, 0, "Zero benefits charges while Corporate Life is disabled");

  // Morale override in Sandbox works cleanly
  s = command(s, "configureSandboxCorporateLife", { enabled: true, morale: 92, employerReputation: 88, leadershipConfidence: 90 });
  const sum = computeCorporateLifeSummary(s);
  assert.equal(sum.enabled, true);
  assert.equal(sum.morale, 92);
  assert.equal(sum.employerReputation, 88);
  assert.equal(sum.leadershipConfidence, 90);
});

test("8. Corporate Life HTML renders working selects with zero stray broken tags", () => {
  let s = makeStudio({ cash: 400000 });
  s = command(s, "setDepartmentStaffing", { departmentId: "production", headcount: 8, staffingModel: "in_house", workArrangement: "in_office" });
  s = command(s, "create", { title: "Glass Horizon", genre: "Drama", premise: "A quiet coastal thriller", budget: 15000 });
  s.films[0].stage = "Post";

  const h = makeUiHelpers();
  for (const tab of ["culture", "events", "benefits", "history"]) {
    const html = corporateLifePanel(s, { corpLifeTab: tab, corpLifeScale: "standard", corpLifeHistPage: 1 }, h);
    assertCleanCorporateLifeHtml(html, "Corporate Life " + tab);
  }

  const cultureHtml = corporateLifePanel(s, { corpLifeTab: "culture", corpLifeCultureTab: "profile" }, h);
  assert.match(cultureHtml, /Current Active Effect/);
  assert.match(cultureHtml, /How to Shape It/);
  assert.match(cultureHtml, /original\/non-sequel script/);
  assert.match(cultureHtml, /overrun risk/);
  assert.match(cultureHtml, /retention/);
  assert.match(cultureHtml, /tentpole\/awards prestige/);
  assert.match(cultureHtml, /Studio Culture Archetype/);
  const cultureText = visibleText(cultureHtml);
  assert.ok(!cultureText.includes('">'), "Culture visible text must not contain stray quotes from broken tags");

  const commHtml = corporateLifePanel(s, { corpLifeTab: "culture", corpLifeCultureTab: "communications" }, h);
  assert.match(commHtml, /<select name="modeId">/);
  assert.match(commHtml, /<option value="town_hall"/);
  assert.match(commHtml, /Town Hall/);
  assert.match(commHtml, /Save Default Protocol/);
  assert.match(commHtml, /Issue Communication/);
  const commText = visibleText(commHtml);
  assert.match(commText, /Town Hall/);
  assert.match(commText, /Departmental Meetings/);

  const eventsHtml = corporateLifePanel(s, { corpLifeTab: "events" }, h);
  assert.match(eventsHtml, /<select name="filmId">/);
  const benefitsHtml = corporateLifePanel(s, { corpLifeTab: "benefits" }, h);
  assert.match(benefitsHtml, /<select name="tierId">/);
});

test("9. Culture traits produce bounded live effects, and Sandbox disable is neutral", () => {
  const high = makeStudio({ cash: 500000 });
  const low = makeStudio({ cash: 500000 });
  high.corporateLife.culture = { creativeAutonomy: 100, executionDiscipline: 100, collaborativeWarmth: 100, highStakesAmbition: 100 };
  low.corporateLife.culture = { creativeAutonomy: 10, executionDiscipline: 10, collaborativeWarmth: 10, highStakesAmbition: 10 };

  const hiFx = cultureSimulationEffects(high);
  const loFx = cultureSimulationEffects(low);
  assert.equal(hiFx.enabled, true);
  assert.ok(hiFx.originalScriptBonus > loFx.originalScriptBonus, "Creative Autonomy must raise original script upside");
  assert.ok(hiFx.auteurFeeDiscount > loFx.auteurFeeDiscount, "Creative Autonomy must improve auteur pull");
  assert.ok(hiFx.overrunRiskReduction > loFx.overrunRiskReduction, "Execution Discipline must reduce overrun risk");
  assert.ok(hiFx.productionCostDiscount > loFx.productionCostDiscount, "Execution Discipline must improve production cost");
  assert.ok(hiFx.operationalEfficiency > loFx.operationalEfficiency, "Execution Discipline must improve operational efficiency");
  assert.ok(hiFx.moraleRecoveryBonus > loFx.moraleRecoveryBonus, "Collaborative Warmth must improve morale recovery");
  assert.ok(hiFx.satisfactionBonus > loFx.satisfactionBonus, "Collaborative Warmth must improve satisfaction");
  assert.ok(hiFx.retentionLiftPct > loFx.retentionLiftPct, "Collaborative Warmth must improve retention");
  assert.ok(hiFx.awardsPrestigeBonus > loFx.awardsPrestigeBonus, "High-Stakes Ambition must improve awards prestige");
  assert.ok(hiFx.starFeeDiscount > loFx.starFeeDiscount, "High-Stakes Ambition must improve star pull");

  for (const fx of [hiFx, loFx]) {
    assert.ok(Math.abs(fx.originalScriptBonus) <= 4);
    assert.ok(Math.abs(fx.auteurFeeDiscount) <= 0.08);
    assert.ok(Math.abs(fx.overrunRiskReduction) <= 0.18);
    assert.ok(Math.abs(fx.productionCostDiscount) <= 0.06);
    assert.ok(Math.abs(fx.operationalEfficiency) <= 0.05);
    assert.ok(Math.abs(fx.moraleRecoveryBonus) <= 0.6);
    assert.ok(Math.abs(fx.satisfactionBonus) <= 6);
    assert.ok(Math.abs(fx.retentionLiftPct) <= 4);
    assert.ok(Math.abs(fx.awardsPrestigeBonus) <= 5);
    assert.ok(Math.abs(fx.starFeeDiscount) <= 0.07);
    assert.ok(fx.incidentRiskMultiplier >= 0.82 && fx.incidentRiskMultiplier <= 1.1);
  }

  const auteur = high.people.find((p) => (p.role === "Director" || p.roles?.includes("Director")) && (p.skill || 0) >= 78) || high.people.find((p) => p.role === "Writer");
  const originalFilm = { kind: "Original", brands: [], budget: 12000 };
  const sequelFilm = { kind: "Sequel", brands: [0], budget: 120000 };
  if (auteur) {
    const hiFee = cultureAdjustedTalentFee(high, auteur, auteur.role === "Writer" ? "Writer" : "Director", originalFilm, 1000);
    const loFee = cultureAdjustedTalentFee(low, auteur, auteur.role === "Writer" ? "Writer" : "Director", originalFilm, 1000);
    assert.ok(hiFee < loFee, "High Creative Autonomy must lower auteur fees on original films");
  }
  const star = high.people.find((p) => p.role === "Actor" && ((p.pop || 0) >= 80 || (p.skill || 0) >= 85));
  if (star) {
    const hiStar = cultureAdjustedTalentFee(high, star, "Actor", sequelFilm, 5000);
    const loStar = cultureAdjustedTalentFee(low, star, "Actor", sequelFilm, 5000);
    assert.ok(hiStar < loStar, "High High-Stakes Ambition must lower top-tier star fees on tentpoles");
  }

  assert.ok(cultureAdjustedProductionCost(high, 10000) < cultureAdjustedProductionCost(low, 10000));
  assert.ok(cultureIncidentRiskMultiplier(high) < cultureIncidentRiskMultiplier(low));
  assert.ok(
    cultureAwardsScoreBonus(high, { budget: 120000, brands: [0], entered: true, campaign: 400 }) >
      cultureAwardsScoreBonus(low, { budget: 120000, brands: [0], entered: true, campaign: 400 }),
  );
  assert.equal(cultureAwardsScoreBonus(high, { budget: 120000, company: 1, entered: true }), 0, "Rival films must not receive player culture awards bonuses");

  // Original script completion should reflect Creative Autonomy.
  let hiWrite = makeStudio({ cash: 400000, mode: "Sandbox" });
  let loWrite = makeStudio({ cash: 400000, mode: "Sandbox" });
  hiWrite.corporateLife.culture.creativeAutonomy = 100;
  loWrite.corporateLife.culture.creativeAutonomy = 10;
  hiWrite = command(hiWrite, "create", { title: "Open Water", genre: "Drama", premise: "An original drama", budget: 8000, kind: "Original" });
  loWrite = command(loWrite, "create", { title: "Open Water", genre: "Drama", premise: "An original drama", budget: 8000, kind: "Original" });
  hiWrite = command(hiWrite, "write", { id: hiWrite.films[0].id, writer: "PLAYER", weeks: 2 });
  loWrite = command(loWrite, "write", { id: loWrite.films[0].id, writer: "PLAYER", weeks: 2 });
  hiWrite = command(hiWrite, "advance", { weeks: 2 });
  loWrite = command(loWrite, "advance", { weeks: 2 });
  assert.ok(hiWrite.films[0].script > loWrite.films[0].script, "High Creative Autonomy must lift original script scores");

  // Warmth should change morale recovery and retention after a week of operations.
  let hiWarm = makeStudio({ cash: 400000 });
  let loWarm = makeStudio({ cash: 400000 });
  hiWarm = command(hiWarm, "setDepartmentStaffing", { departmentId: "production", headcount: 10, staffingModel: "in_house", workArrangement: "in_office" });
  loWarm = command(loWarm, "setDepartmentStaffing", { departmentId: "production", headcount: 10, staffingModel: "in_house", workArrangement: "in_office" });
  hiWarm.corporateLife.culture.collaborativeWarmth = 100;
  loWarm.corporateLife.culture.collaborativeWarmth = 10;
  hiWarm.opex.morale = 60;
  loWarm.opex.morale = 60;
  hiWarm.corporateLife.workforceSatisfaction = 60;
  loWarm.corporateLife.workforceSatisfaction = 60;
  hiWarm.corporateLife.annualizedTurnoverPct = 18;
  loWarm.corporateLife.annualizedTurnoverPct = 18;
  hiWarm = command(hiWarm, "advance", { weeks: 1 });
  loWarm = command(loWarm, "advance", { weeks: 1 });
  assert.ok(hiWarm.opex.morale > loWarm.opex.morale, "High Collaborative Warmth must recover morale faster");
  assert.ok(hiWarm.corporateLife.workforceSatisfaction > loWarm.corporateLife.workforceSatisfaction, "High Collaborative Warmth must lift satisfaction");
  assert.ok(hiWarm.corporateLife.annualizedTurnoverPct < loWarm.corporateLife.annualizedTurnoverPct, "High Collaborative Warmth must lower turnover");

  // Execution Discipline should change office efficiency when an office lease exists.
  let hiDisc = makeStudio({ cash: 400000 });
  let loDisc = makeStudio({ cash: 400000 });
  hiDisc = command(hiDisc, "setOfficeTier", { targetTier: "studio_hq" });
  loDisc = command(loDisc, "setOfficeTier", { targetTier: "studio_hq" });
  hiDisc.corporateLife.culture.executionDiscipline = 100;
  loDisc.corporateLife.culture.executionDiscipline = 10;
  const hiOffice = computeOpexBreakdown(hiDisc).categories.offices;
  const loOffice = computeOpexBreakdown(loDisc).categories.offices;
  assert.ok(hiOffice > 0 && loOffice > 0, "Studio HQ office lease must have a weekly cost");
  assert.ok(hiOffice < loOffice, "High Execution Discipline must reduce office overhead");

  // Sandbox disable: every modifier is neutral / zero.
  let disabled = makeStudio({ cash: 400000 });
  disabled.corporateLife.culture = { creativeAutonomy: 100, executionDiscipline: 100, collaborativeWarmth: 100, highStakesAmbition: 100 };
  disabled = command(disabled, "configureSandboxCorporateLife", { enabled: false });
  const off = cultureSimulationEffects(disabled);
  assert.equal(off.enabled, false);
  assert.equal(off.originalScriptBonus, 0);
  assert.equal(off.auteurFeeDiscount, 0);
  assert.equal(off.overrunRiskReduction, 0);
  assert.equal(off.productionCostDiscount, 0);
  assert.equal(off.operationalEfficiency, 0);
  assert.equal(off.moraleRecoveryBonus, 0);
  assert.equal(off.satisfactionBonus, 0);
  assert.equal(off.retentionLiftPct, 0);
  assert.equal(off.awardsPrestigeBonus, 0);
  assert.equal(off.starFeeDiscount, 0);
  assert.equal(off.incidentRiskMultiplier, 1);
  assert.equal(cultureAdjustedProductionCost(disabled, 10000), 10000);
  assert.equal(cultureIncidentRiskMultiplier(disabled), 1);
  assert.equal(cultureAwardsScoreBonus(disabled, { budget: 120000, entered: true }), 0);
  if (auteur) {
    assert.equal(cultureTalentFeeMultiplier(disabled, auteur, "Director", originalFilm), 1);
  }
});

test("10. Default restructuring protocol and milestone communications work end-to-end", () => {
  let s = makeStudio({ cash: 400000 });
  s = command(s, "setDepartmentStaffing", { departmentId: "production", headcount: 12, staffingModel: "in_house", workArrangement: "in_office" });
  s = command(s, "setDepartmentStaffing", { departmentId: "hr", headcount: 6, staffingModel: "in_house", workArrangement: "in_office" });

  s = command(s, "setDefaultRestructuringComm", { modeId: "town_hall" });
  assert.equal(s.corporateLife.pendingRestructuringComm, "town_hall");
  const preview = computeCorporateLifeSummary(s);
  assert.equal(preview.pendingRestructuringComm, "town_hall");

  const beforeWarmth = s.corporateLife.culture.collaborativeWarmth;
  const beforeMorale = s.opex.morale;
  s = command(s, "issueCorporateCommunication", { modeId: "town_hall", topic: "Quarterly Slate & Studio Update" });
  const commLogs = s.corporateLife.history.filter((h) => h.kind === "communication");
  assert.equal(commLogs.length, 1, "Issuing a milestone communication must log exactly once");
  assert.match(commLogs[0].title, /Town Hall/);
  assert.match(commLogs[0].title, /Quarterly Slate/);
  assert.ok(s.opex.morale >= beforeMorale, "Milestone communication must not reduce morale");
  assert.ok(s.corporateLife.culture.collaborativeWarmth >= beforeWarmth, "Town Hall communication should support Collaborative Warmth");

  s.opex.morale = 80;
  s = command(s, "executeLayoffs", { departmentId: "production", headcountToCut: 4 });
  const restrLogs = s.corporateLife.history.filter((h) => h.kind === "restructuring");
  assert.equal(restrLogs.length, 1, "Default restructuring protocol must apply once during layoffs");
  assert.equal(restrLogs[0].communication, "Town Hall");

  const h = makeUiHelpers();
  const html = corporateLifePanel(s, { corpLifeTab: "culture", corpLifeCultureTab: "communications" }, h);
  assertCleanCorporateLifeHtml(html, "Culture after communications");
  assert.match(html, /Current protocol: <strong>Town Hall<\/strong>/);
});

test("11. Culture trait effects remain backward compatible with existing saves", () => {
  let legacy = makeStudio({ cash: 300000 });
  delete legacy.corporateLife;
  const migrated = migrate(legacy);
  assert.ok(migrated.corporateLife?.culture, "Older saves must receive culture traits");
  const fx = cultureSimulationEffects(migrated);
  assert.equal(fx.enabled, true);
  assert.ok(Number.isFinite(fx.originalScriptBonus));
  const summary = computeCorporateLifeSummary(migrated);
  assert.ok(summary.cultureEffects);
  assert.ok(summary.retentionPct > 0);

  const h = makeUiHelpers();
  const html = corporateLifePanel(migrated, { corpLifeTab: "culture", corpLifeCultureTab: "profile" }, h);
  assertCleanCorporateLifeHtml(html, "Migrated culture page");
  assert.match(html, /Current Active Effect/);
  assert.equal(migrated.corporateLife.benefits.parentalLeave, "none");
  assert.equal(migrated.corporateLife.benefits.lifeDisability, "none");
  assert.equal(migrated.corporateLife.benefits.guildDues, "none");
});
