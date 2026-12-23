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
  const esc = (x) => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const money = (v) => "$" + Math.round(Number(v) || 0) + "K";
  const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
  const stats = (rows) => "<div>" + rows.map(([k, v]) => k + ":" + v).join(" | ") + "</div>";
  const table = (hdr, rows) => "<table>" + hdr + rows.map((r) => r.join("|")).join("\n") + "</table>";
  const form = (a, id, label, html) => "<form data-action=" + a + ">" + html + "<button>" + label + "</button></form>";
  const field = (label, name, val) => "<label>" + label + "<input name=" + name + " value=" + val + "></label>";
  const select = (label, name, opts, val) => "<label>" + label + "<select name=" + name + " data-v=" + val + ">" + opts.length + "</select></label>";
  const btn = (label, a, id) => "<button data-action=" + a + " data-id=" + id + ">" + label + "</button>";
  return { panel, stats, table, form, field, select, btn, esc, money };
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
    assert.ok(html.length > 100, "Sub-view " + tab + " must render non-empty HTML");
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
