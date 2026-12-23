import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  FINANCING_PATHS,
  LIFECYCLE_STAGES,
  computeLifecycleProfile,
  evaluateFinancingEligibility,
  evaluateFinancingOdds,
  eligibleFinancingPaths,
  eligibleCrowdfundingProjects,
} from "../work/studio-empire/startup-finance.js";
import { computeBalanceSheet, generateFinancialReport } from "../work/studio-empire/corporate.js";
import { activeBondPrincipal, capTable } from "../work/studio-empire/ownership.js";
import { captureAnnualArchive } from "../work/studio-empire/archives.js";

function acceptUntilApproved(s, pathId, extra = {}) {
  const copy = structuredClone(s);
  copy.rules = { ...(copy.rules || {}), accept: true };
  return command(copy, "applyForFinancing", { pathId, ...extra });
}

test("1. Accelerators (YC & Techstars): strictly one-time acceptance per company; rejections retry after cooldown", () => {
  // Bootstrapped startup can apply to YC; once accepted, permanently completed
  let s = create({ studio: "IndieSpark", producer: "Alex", year: 2026, level: 1, startPreset: "bootstrapped" }, 1201);
  s = acceptUntilApproved(s, "accelerator_yc");
  assert.equal(evaluateFinancingEligibility(s, "accelerator_yc").eligible, false);
  assert.equal(evaluateFinancingEligibility(s, "accelerator_yc").status, "completed");
  assert.throws(() => command(s, "applyForFinancing", { pathId: "accelerator_yc" }), /one-time|completed/i);

  // Techstars also strictly one-time
  s = acceptUntilApproved(s, "accelerator_techstars");
  assert.equal(evaluateFinancingEligibility(s, "accelerator_techstars").eligible, false);
  assert.equal(evaluateFinancingEligibility(s, "accelerator_techstars").status, "completed");
  assert.throws(() => command(s, "applyForFinancing", { pathId: "accelerator_techstars" }), /one-time|completed/i);

  // Accelerator preset starts as a YC graduate and cannot apply to YC a second time
  const acc = create({ studio: "Graduated Co", producer: "Sam", year: 2026, level: 1, startPreset: "accelerator" }, 1202);
  assert.equal(evaluateFinancingEligibility(acc, "accelerator_yc").status, "completed");
  assert.throws(() => command(acc, "applyForFinancing", { pathId: "accelerator_yc" }), /one-time|completed/i);

  // Rejection triggers cooldown, and after cooldown expires the company can retry
  let rejected = null;
  for (let seed = 1; seed <= 40; seed++) {
    const cand = create({ studio: "RetryStudios", producer: "Pat", year: 2026, level: 1, startPreset: "bootstrapped" }, seed);
    const res = command(cand, "applyForFinancing", { pathId: "accelerator_yc" });
    if (res.startup.applications.at(-1).approved === false) {
      rejected = res;
      break;
    }
  }
  assert.ok(rejected, "Should deterministically find a rejected YC application in Career mode");
  assert.equal(evaluateFinancingEligibility(rejected, "accelerator_yc").status, "cooldown");
  assert.throws(() => command(rejected, "applyForFinancing", { pathId: "accelerator_yc" }), /cooldown/i);
  rejected = command(rejected, "advance", { weeks: 12 });
  assert.equal(evaluateFinancingEligibility(rejected, "accelerator_yc").eligible, true);
  const before = rejected.startup.applications.length;
  rejected = command(rejected, "applyForFinancing", { pathId: "accelerator_yc" });
  assert.equal(rejected.startup.applications.length, before + 1, "Retry after cooldown must succeed");
});

test("2. Distinct Government Grant Programs: annual 52-week cycles, milestone gates, and caps block grant farming", () => {
  const grants = FINANCING_PATHS.filter((p) => p.pathGroup === "Government Grants");
  assert.ok(grants.length >= 4, "Must offer at least 4 distinct government grant programs");
  for (const g of grants) {
    assert.equal(g.annualCycle, true, g.name + " must enforce an annual cycle");
    assert.ok(g.maxAwards >= 1 && g.maxAwards <= 2, g.name + " must enforce a lifetime award cap");
  }

  let s = create({ studio: "GrantTest Films", producer: "Jordan", year: 2026, level: 1, startPreset: "bootstrapped" }, 2201);
  // Indie Film Development Grant requires Pitch >= 40 or active film
  assert.equal(evaluateFinancingEligibility(s, "grant_indie_dev").eligible, false);
  s = command(s, "preparePitch");
  assert.equal(evaluateFinancingEligibility(s, "grant_indie_dev").eligible, true);
  s = acceptUntilApproved(s, "grant_indie_dev");
  // One-time cap blocks repeat even after 60 weeks
  s = command(s, "advance", { weeks: 60 });
  assert.equal(evaluateFinancingEligibility(s, "grant_indie_dev").status, "completed");
  assert.throws(() => command(s, "applyForFinancing", { pathId: "grant_indie_dev" }), /limit|completed/i);

  // Emerging Media R&D Grant (gov_grant) enforces 52-week annual cycle — NO 5-week farming!
  let s2 = create({ studio: "RDGrant Studios", producer: "Morgan", year: 2026, level: 1, startPreset: "bootstrapped" }, 2202);
  s2 = acceptUntilApproved(s2, "gov_grant");
  assert.throws(() => command(s2, "applyForFinancing", { pathId: "gov_grant" }), /annual|week/i);
  s2 = command(s2, "advance", { weeks: 10 });
  assert.throws(() => command(s2, "applyForFinancing", { pathId: "gov_grant" }), /annual|week/i, "Still blocked after 10 weeks");
  // Even after 52 weeks, 2nd award requires >= 3 unlocked R&D technologies
  s2 = command(s2, "advance", { weeks: 45 });
  assert.equal(evaluateFinancingEligibility(s2, "gov_grant").eligible, false);
  assert.match(evaluateFinancingEligibility(s2, "gov_grant").lockReason, /3 unlocked/i);

  // Regional Production Incentive Grant requires an active production or released film
  assert.equal(evaluateFinancingEligibility(s2, "grant_regional_prod").eligible, false);
});

test("3. Progressive Venture Capital Stages: one-time ladder progression and supersession", () => {
  let s = create({ studio: "VentureLadder Pictures", producer: "Taylor", year: 2026, level: 1, startPreset: "bootstrapped" }, 3301);
  s = command(s, "preparePitch");
  s = acceptUntilApproved(s, "vc_pre_seed");
  assert.equal(evaluateFinancingEligibility(s, "vc_pre_seed").status, "completed");
  assert.throws(() => command(s, "applyForFinancing", { pathId: "vc_pre_seed" }), /one-time|completed/i);

  // Advance up the ladder to Seed
  s = acceptUntilApproved(s, "vc_seed");
  assert.equal(evaluateFinancingEligibility(s, "vc_seed").status, "completed");

  // Venture preset starts with Seed already completed, superseding Pre-Seed
  const v = create({ studio: "Seeded Co", producer: "Casey", year: 2026, level: 1, startPreset: "venture" }, 3302);
  assert.equal(evaluateFinancingEligibility(v, "vc_pre_seed").status, "completed");
  assert.equal(evaluateFinancingEligibility(v, "vc_seed").status, "completed");
  assert.equal(evaluateFinancingEligibility(v, "vc_series_a").eligible, true);
});

test("4. Multi-Factor Corporate Lifecycle & Startup Graduation (NEVER valuation alone)", () => {
  assert.equal(LIFECYCLE_STAGES.length, 5, "Must define 5 corporate lifecycle stages");

  // Case A: Bootstrapped studio starts at pre_seed
  let s = create({ studio: "MultiFactor Films", producer: "Riley", year: 2026, level: 1, startPreset: "bootstrapped" }, 4401);
  assert.equal(computeLifecycleProfile(s).stageId, "pre_seed");
  assert.equal(computeLifecycleProfile(s).graduatedFromStartup, false);

  // Case B: High paper valuation ALONE (low cash, $0 revenue, week 4) must NOT graduate out of startup!
  let valOnly = command(s, "raiseFundingRound", { roundType: "seed", investorName: "Hype Capital", equityPct: 10, amount: 2000 });
  valOnly.cash = 100; // cash mostly spent, valuation still anchored around ~$18M
  valOnly.week = 4;
  const valOnlyProf = computeLifecycleProfile(valOnly);
  assert.equal(valOnlyProf.factors.valuation.score, 2);
  assert.equal(valOnlyProf.graduatedFromStartup, false, "Valuation alone must NOT graduate a startup");

  // Case C: Multi-factor growth (valuation + revenue + cash + operating history + prior funding) graduates to Growth Studio
  const growth = structuredClone(s);
  growth.week = 110;
  growth.cash = 6000;
  growth.ledger.push([100, "Theatrical distribution · Hit Film", 9000, 0]);
  growth.ownership.pricedValuation = 22000;
  growth.startup.totalRaisedDilutive = 6000;
  const growthProf = computeLifecycleProfile(growth);
  assert.equal(growthProf.stageId, "growth_studio");
  assert.equal(growthProf.graduatedFromStartup, true, "Multi-factor maturity must graduate studio to Growth Studio");

  // Graduated studio automatically retires YC, Techstars, Angel, and early crowdfunding
  for (const retiredId of ["accelerator_yc", "accelerator_techstars", "angel", "crowdfunding"]) {
    const elig = evaluateFinancingEligibility(growth, retiredId);
    assert.equal(elig.eligible, false, retiredId + " must be blocked after startup graduation");
    assert.equal(elig.status, "retired", retiredId + " must be marked retired");
  }
});

test("5. $1B+ Conglomerate blocked from startup programs & offered mature institutional/bond/public financing with clean accounting", () => {
  let s = create({ studio: "Apex Global Media", producer: "Morgan", year: 2026, level: 1, startPreset: "conglomerate" }, 5501);
  const prof = computeLifecycleProfile(s);
  assert.equal(prof.stageId, "conglomerate");
  assert.equal(prof.graduatedFromStartup, true);

  // Strictly blocked from early-stage startup programs
  for (const blocked of ["accelerator_yc", "accelerator_techstars", "angel", "crowdfunding", "grant_indie_dev", "vc_pre_seed", "vc_seed"]) {
    assert.equal(evaluateFinancingEligibility(s, blocked).eligible, false, "$1B+ conglomerate must be blocked from " + blocked);
    assert.throws(() => command(s, "applyForFinancing", { pathId: blocked }), /retired/i);
  }

  // Automatically offered mature institutional replacements
  const availIds = eligibleFinancingPaths(s).available.map((e) => e.pathId);
  assert.ok(availIds.includes("inst_revolving_credit"), "Conglomerate must be offered Syndicated Revolving Credit");
  assert.ok(availIds.includes("inst_corporate_bonds"), "Conglomerate must be offered Investment-Grade Corporate Bonds");
  assert.ok(availIds.includes("inst_strategic_cofinance"), "Conglomerate must be offered Strategic Co-Financing");

  // Execute Investment-Grade Corporate Bonds -> reconciles on Balance Sheet & Financing Cash Flow
  const bondsBefore = activeBondPrincipal(s);
  const cashBefore = s.cash;
  s = acceptUntilApproved(s, "inst_corporate_bonds");
  const raisedBond = s.cash - cashBefore;
  assert.ok(raisedBond >= 25000, "Investment-grade bond should raise institutional scale");
  assert.equal(activeBondPrincipal(s), bondsBefore + raisedBond);
  assert.equal(computeBalanceSheet(s).reconciles, true, "Balance sheet must reconcile after institutional bond");
  const repBond = generateFinancialReport(s, "All-Time");
  assert.equal(repBond.incomeStatement.totalRevenue, 0, "Corporate bond is Financing Cash Flow, not revenue");

  // Go public via IPO -> unlocks Follow-On Public Equity Offering
  s = command(s, "launchIPO", { ticker: "APEX", floatPct: 20 });
  assert.equal(evaluateFinancingEligibility(s, "inst_public_follow_on").eligible, true);
  const cashPreFollowOn = s.cash;
  s = acceptUntilApproved(s, "inst_public_follow_on");
  assert.ok(s.cash > cashPreFollowOn, "Follow-on public offering injects cash");
  assert.equal(computeBalanceSheet(s).reconciles, true, "Balance sheet must reconcile after follow-on equity offering");
  assert.ok(Math.abs(capTable(s).exactTotalPct - 100) < 0.001, "Cap table sums to 100%");
  const repPub = generateFinancialReport(s, "All-Time");
  assert.equal(repPub.incomeStatement.totalRevenue, 0, "Follow-on equity is strictly Financing Cash Flow");
});

test("6. Project-Specific Crowdfunding: requires eligible indie project (<= $15M) and caps at once per project", () => {
  let s = create({ studio: "CrowdIndie Pictures", producer: "Drew", year: 2026, level: 1, startPreset: "indie" }, 6601);
  // No projects -> blocked
  assert.equal(eligibleCrowdfundingProjects(s).length, 0);
  assert.equal(evaluateFinancingEligibility(s, "crowdfunding").eligible, false);
  assert.throws(() => command(s, "applyForFinancing", { pathId: "crowdfunding" }), /indie film/i);

  // Add an eligible indie project in Development ($2M) and an over-budget blockbuster ($80M)
  s.films.push(
    { id: 901, title: "Midnight Signal", stage: "Development", budget: 2000, cast: [], weekly: [], genre: "Thriller" },
    { id: 902, title: "Galactic Armada", stage: "Development", budget: 80000, cast: [], weekly: [], genre: "Sci-Fi" },
  );
  const eligible = eligibleCrowdfundingProjects(s);
  assert.equal(eligible.length, 1, "Only the <= $15M indie project is eligible");
  assert.equal(eligible[0].id, 901);

  // Launch crowdfunding for Midnight Signal
  s = acceptUntilApproved(s, "crowdfunding", { filmId: 901 });
  assert.ok(s.startup.crowdfundedProjectIds.includes(901));
  assert.equal(s.startup.fundingHistory.at(-1).projectId, 901);
  assert.equal(s.startup.fundingHistory.at(-1).projectTitle, "Midnight Signal");

  // Cannot crowdfund the same project twice, even after cooldown
  s = command(s, "advance", { weeks: 10 });
  assert.equal(eligibleCrowdfundingProjects(s).length, 0);
  assert.throws(() => command(s, "applyForFinancing", { pathId: "crowdfunding", filmId: 901 }), /indie film|ineligible/i);
});

test("7. Partner-Backed Tech Pre-Licensing: requires actual R&D tech progress, partner matching, caps, and zero hardcoded Novux strings", () => {
  // Verify ZERO hardcoded "Novux" strings in user-facing copy of startup-finance.js
  const src = fs.readFileSync(new URL("../work/studio-empire/startup-finance.js", import.meta.url), "utf8");
  const strippedImports = src
    .replace(/import\s+\{[^}]*\}\s+from\s+"\.\/novux\.js";?/g, "")
    .replace(/\binitNovux\b/g, "")
    .replace(/"novux_sphere"/g, "");
  assert.equal(/novux/i.test(strippedImports), false, "startup-finance.js must contain zero hardcoded Novux branding");

  // If 0 technologies unlocked, tech_prelicense is blocked
  let s = create({ studio: "TechFree Studios", producer: "Jamie", year: 2026, level: 1, startPreset: "bootstrapped" }, 7701);
  for (const t of Object.values(s.novux.techs)) t.unlocked = false;
  assert.equal(evaluateFinancingEligibility(s, "tech_prelicense").eligible, false);
  assert.throws(() => command(s, "applyForFinancing", { pathId: "tech_prelicense" }), /technology/i);

  // Unlock 1 tech -> eligible, pairs with commercial partner, capped at 2 deals for 1 tech
  s.novux.techs.novux_sphere.unlocked = true;
  assert.equal(evaluateFinancingEligibility(s, "tech_prelicense").eligible, true);
  s = acceptUntilApproved(s, "tech_prelicense");
  const hist1 = s.startup.fundingHistory.at(-1);
  assert.ok(hist1.partnerName && hist1.partnerName.length > 0, "Tech pre-licensing must match a commercial partner");
  assert.equal(/novux/i.test(hist1.name), false, "Program name must be generic, not hardcoded Novux");

  s = command(s, "advance", { weeks: 16 });
  s = acceptUntilApproved(s, "tech_prelicense");
  s = command(s, "advance", { weeks: 16 });
  assert.equal(evaluateFinancingEligibility(s, "tech_prelicense").eligible, false, "Cap of 2 deals for 1 unlocked tech must block 3rd deal");
});

test("8. Permanent Funding History, Graduation Milestones, Annual Reports & Save Migration Persistence", () => {
  let s = create({ studio: "LegacyPath Pictures", producer: "Avery", year: 2026, level: 1, startPreset: "bootstrapped" }, 8801);
  s = acceptUntilApproved(s, "accelerator_yc");
  assert.ok(s.startup.fundingHistory.some((h) => h.pathId === "accelerator_yc"));

  // Push studio into Growth Studio maturity and advance 1 week to trigger graduation milestone
  s.week = 110;
  s.cash = 8000;
  s.ledger.push([105, "Theatrical distribution · Breakout Hit", 12000, 0]);
  s.ownership.pricedValuation = 25000;
  s.startup.totalRaisedDilutive = 8000;
  s = command(s, "advance", { weeks: 1 });

  assert.equal(s.startup.lifecycle.graduatedFromStartup, true);
  assert.ok(s.startup.lifecycle.milestones.some((m) => m.toStage === "growth_studio"));

  // Annual archive captures funding history, lifecycle stage, and graduation milestones
  const yr = s.year + Math.floor(s.week / 52);
  const report = captureAnnualArchive(s, yr);
  assert.equal(report.ownershipAndFinancing.lifecycleStageId, "growth_studio");
  assert.equal(report.ownershipAndFinancing.graduatedFromStartup, true);
  assert.ok(report.ownershipAndFinancing.lifecycleMilestonesInYear.length >= 1);
  assert.ok(report.industryMilestones.some((m) => m.category === "Lifecycle"));

  // JSON save/load round-trip + migrate preserves all permanent history & completed programs
  const reloaded = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(reloaded.startup.lifecycle.graduatedFromStartup, true);
  assert.ok(reloaded.startup.fundingHistory.some((h) => h.pathId === "accelerator_yc"));
  assert.equal(evaluateFinancingEligibility(reloaded, "accelerator_yc").status, "completed");
});

test("9. Sandbox Flexibility Preserved: bypassFinancingEligibility override toggle works on demand", () => {
  let s = create(
    { studio: "Sandbox Conglomerate", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate", mode: "Sandbox" },
    9901,
  );
  // Default Sandbox still enforces realistic lifecycle rules
  assert.equal(evaluateFinancingEligibility(s, "accelerator_yc").eligible, false);

  // Enabling Sandbox override unlocks bypassed eligibility
  s.rules = { ...(s.rules || {}), bypassFinancingEligibility: true, accept: true };
  assert.equal(evaluateFinancingEligibility(s, "accelerator_yc").eligible, true);
  assert.equal(evaluateFinancingEligibility(s, "accelerator_yc").sandboxOverride, true);
  s = command(s, "applyForFinancing", { pathId: "accelerator_yc" });
  assert.ok(s.startup.applications.some((a) => a.pathId === "accelerator_yc" && a.approved));
});
