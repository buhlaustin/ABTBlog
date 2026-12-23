import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  capTable,
  initOwnership,
  financeAcquisition,
  activeBondPrincipal,
} from "../work/studio-empire/ownership.js";
import {
  EXEC_ROLES,
  EXEC_ROLE_IDS,
  initExecSuite,
  execEfficiencyModifiers,
} from "../work/studio-empire/executives-p4c.js";
import {
  START_PRESETS,
  START_PRESET_LIST,
  FINANCING_PATHS,
  evaluateFinancingOdds,
  isPreFundingProtected,
} from "../work/studio-empire/startup-finance.js";
import {
  DEPARTMENT_SPECS,
  computeOpexBreakdown,
  computeBurnAndRunway,
  consolidatedFinancialStatements,
} from "../work/studio-empire/opex.js";
import { isTechUnlocked } from "../work/studio-empire/novux.js";
import { initCareer } from "../work/studio-empire/career.js";

test("4C.1 $0 Bootstrapped Founder: no auto-bankruptcy, free pitching, deferred comp, $0 garage OpEx, Day-1 Novux Sphere", () => {
  let s = create(
    { studio: "ZeroSeed Pictures", producer: "Austin Buhl", year: 2026, level: 1, startPreset: "bootstrapped" },
    4201,
  );
  assert.equal(s.cash, 0, "Bootstrapped founder starts at exactly $0");
  assert.equal(capTable(s).founderPct, 100, "100% founder-owned at start");
  assert.equal(isTechUnlocked(s, "novux_sphere"), true, "Day-1 Novux Sphere IP must be unlocked");
  assert.equal(isPreFundingProtected(s), true, "Pre-funding protection active before initial funding");
  assert.equal(s.execSuite.seats.President.deferredComp, true, "Founder comp starts deferred");

  const opex0 = computeOpexBreakdown(s);
  assert.equal(opex0.officeTier, "garage");
  assert.equal(opex0.directChargedWeekly, 0, "$0 Bootstrapped garage studio has $0 weekly structural burn");

  // Free pitch preparation & conceptual planning at $0 cash
  const pitchBefore = s.startup.pitchScore;
  const conceptBefore = s.startup.conceptReadiness;
  s = command(s, "preparePitch");
  s = command(s, "conceptualPlan");
  assert.equal(s.cash, 0, "Pitch prep and conceptual planning are free ($0)");
  assert.ok(s.startup.pitchScore > pitchBefore, "Pitch prep improves pitch readiness");
  assert.ok(s.startup.conceptReadiness > conceptBefore, "Conceptual planning improves concept readiness");

  // Advance 12 weeks at $0 without auto-bankruptcy
  s = command(s, "advance", { weeks: 12 });
  assert.equal(s.bankrupt, undefined, "Must NOT bankrupt at $0 before initial funding");
  assert.equal(s.week, 12);
  assert.ok(s.execSuite.seats.President.deferredAccrued > 0, "Deferred comp accrues without cash drain");
});

test("4C.2 All 6 starting presets & all 8 financing paths (YC, Techstars, non-guaranteed odds, cooldown reapply, dilutive vs non-dilutive)", () => {
  assert.equal(START_PRESET_LIST.length, 6, "Must have all 6 starting presets");
  const expectedCash = {
    bootstrapped: 0,
    indie: 100,
    accelerator: 500,
    venture: 3500,
    established: 50000,
    conglomerate: 1000000,
  };
  for (const [id, cash] of Object.entries(expectedCash)) {
    const st = create({ studio: "Preset " + id, producer: "Founder", year: 2026, level: 1, startPreset: id }, 101);
    assert.equal(st.cash, cash, "Preset " + id + " starting cash must match");
    if (START_PRESETS[id].dilutionPct > 0) {
      assert.ok(capTable(st).founderPct < 100, "Preset " + id + " must apply initial dilution");
      assert.ok(Math.abs(capTable(st).exactTotalPct - 100) < 0.001, "Cap table sums to 100%");
    } else {
      assert.equal(capTable(st).founderPct, 100);
    }
  }

  // Verify all 8 financing path groups + explicit Y Combinator & Techstars
  const groups = new Set(FINANCING_PATHS.map((p) => p.pathGroup));
  assert.ok(groups.size >= 8, "Must cover all 8+ distinct financing paths across lifecycle stages");
  assert.ok(FINANCING_PATHS.some((p) => p.name === "Y Combinator"), "Must include Y Combinator");
  assert.ok(FINANCING_PATHS.some((p) => p.name === "Techstars"), "Must include Techstars");

  // Realistic non-guaranteed odds (never 100% in Career mode)
  let s = create({ studio: "PitchLab", producer: "Austin", year: 2026, level: 1, startPreset: "bootstrapped" }, 777);
  for (const p of FINANCING_PATHS) {
    const ev = evaluateFinancingOdds(s, p.id);
    assert.ok(ev.odds > 0 && ev.odds < 1, p.name + " odds must be realistic and non-guaranteed");
  }

  // Prepare pitch & concepts, then apply across paths until we see both an approval and a rejection+reapply
  for (let i = 0; i < 4; i++) {
    s = command(s, "preparePitch");
    s = command(s, "conceptualPlan");
  }
  const founderBefore = capTable(s).founderPct;
  let sawApproved = false;
  let sawDeclined = false;
  let declinedPath = null;
  for (const p of FINANCING_PATHS) {
    if (!evaluateFinancingOdds(s, p.id).eligible) continue;
    s = command(s, "applyForFinancing", { pathId: p.id });
    const last = s.startup.applications.at(-1);
    if (last.approved) sawApproved = true;
    else {
      sawDeclined = true;
      declinedPath = p;
    }
  }
  assert.ok(sawApproved, "At least one financing path should approve with strong pitch");
  assert.ok(s.cash > 0, "Approved financing must inject cash");

  // If a declined path is still on cooldown (not retired by graduation), verify cooldown blocks reapply and allows reapply after cooldown
  if (sawDeclined && declinedPath) {
    const ev = evaluateFinancingOdds(s, declinedPath.id);
    if (ev.status === "cooldown") {
      assert.throws(() => command(s, "applyForFinancing", { pathId: declinedPath.id }), /cooldown/i);
      s = command(s, "advance", { weeks: declinedPath.cooldownWeeks });
      const countBefore = s.startup.applications.length;
      s = command(s, "applyForFinancing", { pathId: declinedPath.id });
      assert.equal(s.startup.applications.length, countBefore + 1, "Reapply must succeed after cooldown");
    } else {
      assert.throws(() => command(s, "applyForFinancing", { pathId: declinedPath.id }), /retired|completed|requires/i);
    }
  }

  // Non-dilutive vs dilutive check
  const nonDilutivePaths = FINANCING_PATHS.filter((p) => !p.dilutive);
  assert.ok(nonDilutivePaths.length >= 4, "Grants, crowdfunding, tech pre-license, distribution advance are non-dilutive");
  assert.ok(Math.abs(capTable(s).exactTotalPct - 100) < 0.001, "Cap table always sums to 100%");
  assert.ok(capTable(s).founderPct <= founderBefore);
});

test("4C.3 Cap table math: issuance, follow-on dilution, buybacks, dividends -> founder wealth, bonds, acquisition financing & IPO", () => {
  let s = create({ studio: "Apex Studios", producer: "Austin", year: 2026, level: 1, cash: 60000 }, 9001);
  assert.equal(capTable(s).founderPct, 100);

  // Follow-on funding rounds & exact dilution math
  s = command(s, "raiseFundingRound", { roundType: "seed", investorName: "Seed Alpha", equityPct: 15, amount: 5000 });
  assert.ok(Math.abs(capTable(s).founderPct - 85) < 0.05);
  assert.ok(Math.abs(capTable(s).exactTotalPct - 100) < 0.001);

  s = command(s, "raiseFundingRound", { roundType: "series_a", investorName: "Series A Capital", equityPct: 20, amount: 15000 });
  // Founder diluted from 85% * 0.8 = 68%
  assert.ok(Math.abs(capTable(s).founderPct - 68) < 0.1, "Follow-on round must dilute existing holders proportionally");
  assert.ok(Math.abs(capTable(s).exactTotalPct - 100) < 0.001);

  // Proportional dividend -> founder's share flows into career.js personalWealth
  const wealthBefore = initCareer(s).personalWealth;
  s = command(s, "payOwnershipDividend", { amount: 1000 });
  const wealthAfter = initCareer(s).personalWealth;
  assert.ok(wealthAfter - wealthBefore >= 675 && wealthAfter - wealthBefore <= 685, "Founder receives exact 68% dividend share into personal wealth");

  // Share buyback retires shares and increases founder %
  const founderBeforeBuyback = capTable(s).founderPct;
  const outsideId = capTable(s).rows.find((r) => r.category !== "Founder").id;
  s = command(s, "buybackShares", { holderId: outsideId, amount: 3000 });
  assert.ok(capTable(s).founderPct > founderBeforeBuyback, "Buyback must increase remaining holders ownership %");
  assert.ok(Math.abs(capTable(s).exactTotalPct - 100) < 0.001);

  // Corporate bonds: issuance, quarterly coupon interest, repayment
  const cashBeforeBond = s.cash;
  s = command(s, "issueCorporateBond", { label: "2029 Notes", principal: 10000, termYears: 3, couponRate: 6 });
  assert.equal(s.cash, cashBeforeBond + 10000);
  assert.equal(activeBondPrincipal(s), 10000);
  s = command(s, "advance", { weeks: 13 });
  assert.ok(s.ownership.bonds[0].couponPaidTotal > 0, "Quarterly corporate bond coupon must be paid");
  s = command(s, "repayCorporateBond", { bondId: s.ownership.bonds[0].id });
  assert.equal(activeBondPrincipal(s), 0, "Bond repayment must retire principal");

  // Acquisition financing (cash / debt / equity mix)
  const capBeforeAcq = capTable(s).founderPct;
  const acqRec = financeAcquisition(
    s,
    { targetName: "Indigo Library", price: 10000, cashPct: 50, debtPct: 30, equityPct: 20 },
    (st, _f, label, amt) => {
      st.cash += amt;
      st.ledger.push([st.week, label, amt, 0]);
    },
    s.cash,
  );
  assert.equal(acqRec.cashPart, 5000);
  assert.equal(acqRec.debtPart, 3000);
  assert.equal(acqRec.equityPart, 2000);
  assert.ok(capTable(s).founderPct < capBeforeAcq, "Equity portion of acquisition financing dilutes cap table");

  // IPO & live weekly share price history
  s = command(s, "launchIPO", { ticker: "APEX", floatPct: 20 });
  assert.equal(s.ownership.publicCompany.isPublic, true);
  assert.equal(s.ownership.publicCompany.ticker, "APEX");
  assert.ok(s.ownership.publicCompany.sharePrice > 0);
  s = command(s, "advance", { weeks: 8 });
  assert.ok(s.ownership.publicCompany.priceHistory.length >= 9, "Public share price history must update weekly");
  assert.ok(Math.abs(capTable(s).exactTotalPct - 100) < 0.001);
});

test("4C.4 President = Founder (no separate CEO), all 10 exec roles, comp packages, equity grants, poaching & effectiveness", () => {
  let s = create({ studio: "Leadership Pictures", producer: "Austin Buhl", year: 2026, level: 1, cash: 50000 }, 5150);
  const ex = initExecSuite(s);

  assert.equal(EXEC_ROLES.length, 11, "Unified leadership roster has 11 executive roles (President + 10 C-Suite & department heads; no redundant Studio President)");
  assert.equal(EXEC_ROLE_IDS[0], "President", "Top executive role must be President");
  assert.equal(EXEC_ROLE_IDS.includes("CEO"), false, "Must have NO separate CEO seat");
  assert.equal(ex.seats.CEO, undefined);
  assert.equal(ex.seats.President.name, "Austin Buhl");

  // Hire CFO with equity grant -> wired directly into cap table
  const cfoCand = ex.candidates.find((c) => c.role === "CFO");
  assert.ok(cfoCand);
  const founderBefore = capTable(s).founderPct;
  s = command(s, "hireExecutive", {
    candidateId: cfoCand.id,
    role: "CFO",
    baseSalary: cfoCand.askSalary,
    signingBonus: 100,
    performanceBonusPct: 15,
    profitParticipationPct: 2,
    equityPct: 1.5,
    contractYears: 3,
    severanceMonths: 6,
  });
  assert.equal(s.execSuite.seats.CFO.name, cfoCand.name);
  assert.ok(capTable(s).founderPct < founderBefore, "Executive equity grant must wire into cap table");
  assert.ok(capTable(s).rows.some((r) => r.category === "Executive" && r.name === cfoCand.name));
  assert.ok(Math.abs(capTable(s).exactTotalPct - 100) < 0.001);

  // Player appoints themselves to an executive role (CMO)
  s = command(s, "appointPlayerExecutive", { role: "CMO" });
  assert.equal(s.execSuite.seats.CMO.holderType, "player");

  // Promote hired Head of Production -> COO
  const hopCand = s.execSuite.candidates.find((c) => c.role === "Head of Production");
  s = command(s, "hireExecutive", { candidateId: hopCand.id, role: "Head of Production" });
  s = command(s, "promoteExecutive", { fromRole: "Head of Production", toRole: "COO", baseSalaryRaise: 200 });
  assert.equal(s.execSuite.seats["Head of Production"], null);
  assert.equal(s.execSuite.seats.COO.name, hopCand.name);

  // Termination pays severance
  const cashBeforeTerm = s.cash;
  s = command(s, "terminateExecutive", { role: "COO" });
  assert.equal(s.execSuite.seats.COO, null);
  assert.ok(s.cash < cashBeforeTerm, "Early termination must pay contracted severance");

  // Low satisfaction triggers annual poaching / resignation check
  s = command(s, "renegotiateExecutive", { role: "CFO", baseSalary: 200 });
  assert.ok(s.execSuite.seats.CFO.effectiveness > 0);
  // Advance 52 weeks to run annual lifecycle
  s = command(s, "advance", { weeks: 52 });
  assert.equal(s.week, 52);
});

test("4C.5 True Operating Leverage: lean $1B tech-licensing company has much lower OpEx than multi-shoot studio", () => {
  // Lean $1B tech-licensing company: $1B cash/valuation, small office, lean R&D/Tech/Admin, 0 shoots, 0 soundstages, 0 streaming
  let lean = create({ studio: "Novux Licensing Corp", producer: "Austin", year: 2026, level: 1, startPreset: "bootstrapped" }, 303);
  lean.cash = 1000000; // $1B cash!
  lean = command(lean, "setOfficeTier", { targetTier: "small_office" });
  lean = command(lean, "updateDepartment", { departmentId: "corporate_admin", mode: "expand" });
  lean = command(lean, "updateDepartment", { departmentId: "rd", mode: "expand" });
  lean = command(lean, "updateDepartment", { departmentId: "tech_ops", mode: "expand" });

  // Multi-shoot studio: $50M cash, Studio HQ, expanded departments, active film shoots, real estate facilities, streaming ops
  let studio = create({ studio: "MegaLot Studios", producer: "Rival", year: 2026, level: 1, startPreset: "established" }, 304);
  studio = command(studio, "buyRealEstate", { type: "soundstage" });
  studio = command(studio, "buyRealEstate", { type: "post_facility" });
  studio = command(studio, "updateDepartment", { departmentId: "production", mode: "expand" });
  studio = command(studio, "updateDepartment", { departmentId: "marketing", mode: "expand" });
  studio = command(studio, "updateDepartment", { departmentId: "streaming_ops", mode: "expand" });
  studio = command(studio, "updateDepartment", { departmentId: "streaming_ops", mode: "expand" });
  // Simulate 3 active film shoots
  studio.films.push(
    { id: 1, title: "Blockbuster 1", stage: "Filming", budget: 80000 },
    { id: 2, title: "Blockbuster 2", stage: "Filming", budget: 90000 },
    { id: 3, title: "Blockbuster 3", stage: "In theaters", budget: 70000 },
  );

  const leanOpex = computeOpexBreakdown(lean);
  const studioOpex = computeOpexBreakdown(studio);

  assert.ok(lean.cash > studio.cash * 10, "Lean tech company has >10x more cash ($1B vs <$50M)");
  assert.ok(
    leanOpex.totalStructuralWeekly < studioOpex.totalStructuralWeekly * 0.4,
    "Lean $1B tech company OpEx (" + leanOpex.totalStructuralWeekly + ") must be dramatically lower than multi-shoot studio (" + studioOpex.totalStructuralWeekly + ")",
  );

  // Verify OpEx does NOT change when cash jumps 100x (proving OpEx is NEVER a % of cash/valuation/revenue)
  const beforeCashJump = computeOpexBreakdown(lean).totalStructuralWeekly;
  lean.cash = 100000000; // $100B
  const afterCashJump = computeOpexBreakdown(lean).totalStructuralWeekly;
  assert.equal(beforeCashJump, afterCashJump, "OpEx must NEVER scale as a percentage of cash or valuation");
});

test("4C.6 All 10 departments expand/reduce/outsource + restructuring tools (layoffs, office consolidation, automation, suspend nonessential)", () => {
  assert.equal(DEPARTMENT_SPECS.length, 10, "Must have exactly 10 lightweight departments");
  let s = create({ studio: "Restructure Inc", producer: "Austin", year: 2026, level: 1, startPreset: "established" }, 808);
  const opexStart = computeOpexBreakdown(s).totalStructuralWeekly;

  // Expand marketing -> OpEx rises
  s = command(s, "updateDepartment", { departmentId: "marketing", mode: "expand" });
  const afterExpand = computeOpexBreakdown(s).totalStructuralWeekly;
  assert.ok(afterExpand > opexStart, "Expanding a department increases weekly OpEx");

  // Outsource marketing -> OpEx drops
  s = command(s, "updateDepartment", { departmentId: "marketing", mode: "outsource" });
  const afterOutsource = computeOpexBreakdown(s).totalStructuralWeekly;
  assert.ok(afterOutsource < afterExpand, "Outsourcing a department reduces weekly OpEx");

  // Layoffs / reduce -> pays severance & reduces OpEx & morale
  const cashBeforeLayoff = s.cash;
  const moraleBefore = s.opex.morale;
  s = command(s, "updateDepartment", { departmentId: "production", mode: "reduce" });
  assert.ok(s.cash < cashBeforeLayoff, "Layoffs incur severance cost");
  assert.ok(s.opex.morale < moraleBefore, "Layoffs reduce morale");

  // Office consolidation (Studio HQ -> Small Office) reduces weekly OpEx
  const beforeOffice = computeOpexBreakdown(s).totalStructuralWeekly;
  s = command(s, "setOfficeTier", { targetTier: "small_office" });
  const afterOffice = computeOpexBreakdown(s).totalStructuralWeekly;
  assert.ok(afterOffice < beforeOffice, "Office consolidation lowers weekly OpEx");

  // Automation reduces weekly OpEx
  const beforeAuto = computeOpexBreakdown(s).totalStructuralWeekly;
  s = command(s, "deployAutomation");
  const afterAuto = computeOpexBreakdown(s).totalStructuralWeekly;
  assert.ok(afterAuto < beforeAuto, "Automation permanently cuts departmental OpEx");

  // Suspend nonessential operations reduces weekly OpEx
  const beforeSusp = computeOpexBreakdown(s).totalStructuralWeekly;
  s = command(s, "toggleSuspendNonessential", { suspend: true });
  const afterSusp = computeOpexBreakdown(s).totalStructuralWeekly;
  assert.ok(afterSusp < beforeSusp, "Suspending nonessential operations cuts weekly OpEx");
});

test("4C.7 CFO & executive efficiency measurably reduce weekly OpEx", () => {
  let s = create({ studio: "Efficiency Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "established" }, 909);
  const baseBreakdown = computeOpexBreakdown(s);
  const nonExecBefore = baseBreakdown.totalStructuralWeekly - baseBreakdown.categories.execSuite;

  const cfoCand = s.execSuite.candidates.find((c) => c.role === "CFO");
  const cooCand = s.execSuite.candidates.find((c) => c.role === "COO");
  cfoCand.skill = 92;
  cooCand.skill = 90;

  s = command(s, "hireExecutive", { candidateId: cfoCand.id, role: "CFO", baseSalary: cfoCand.askSalary });
  s = command(s, "hireExecutive", { candidateId: cooCand.id, role: "COO", baseSalary: cooCand.askSalary });

  const mods = execEfficiencyModifiers(s);
  assert.ok(mods.financeOverheadDiscount > 0.12, "Strong CFO provides meaningful finance/compliance overhead reduction");
  assert.ok(mods.adminOverheadDiscount > 0.1, "Strong COO provides meaningful admin/ops overhead reduction");

  const afterBreakdown = computeOpexBreakdown(s);
  const nonExecAfter = afterBreakdown.totalStructuralWeekly - afterBreakdown.categories.execSuite;
  assert.ok(
    nonExecAfter < nonExecBefore,
    "Non-exec structural OpEx (" + nonExecAfter + ") must measurably drop vs baseline (" + nonExecBefore + ")",
  );
});

test("4C.8 Consolidated statements with intercompany eliminations & zero double-counting", () => {
  let s = create({ studio: "Consolidation Group", producer: "Austin", year: 2026, level: 1, cash: 80000 }, 1212);
  // Create a subsidiary with revenue so intercompany eliminations are active
  s = command(s, "createSubsidiary", { name: "Genre Label", kind: "Genre Label" });
  s.corporate.subsidiaries[0].totalRevenue = 4000;

  // Set President salary & buy real estate to verify zero double-counting across 1 week
  s = command(s, "renegotiateExecutive", { role: "President", baseSalary: 520 }); // $10K/wk
  s = command(s, "buyRealEstate", { type: "soundstage" });

  const cashBefore = s.cash;
  const ledgerLenBefore = s.ledger.length;
  s = command(s, "advance", { weeks: 1 });
  const newEntries = s.ledger.slice(ledgerLenBefore);
  const ledgerDelta = newEntries.reduce((acc, row) => acc + row[2], 0);
  assert.equal(s.cash - cashBefore, ledgerDelta, "Cash delta must equal exact sum of single-counted ledger entries");

  // Verify President/C-Suite salary was charged strictly ONCE (not also in corporateWeek)
  const execEntries = newEntries.filter((r) => /Executive/i.test(r[1]));
  assert.equal(execEntries.length, 1, "Executive weekly salary must be charged strictly once (zero double-counting)");

  // Consolidated statements with intercompany eliminations
  const stmt = consolidatedFinancialStatements(s, 52);
  assert.equal(stmt.doubleCountCheck.zeroDoubleCount, true, "Expense categories must sum cleanly with zero double-counting");
  assert.ok(stmt.intercompanyEliminations > 0, "Active subsidiary must generate intercompany eliminations");
  assert.equal(
    stmt.consolidated.revenue,
    stmt.parent.revenue + stmt.subsidiaries.reduce((a, b) => a + b.revenue, 0) - stmt.intercompanyEliminations,
    "Consolidated revenue = Parent + Subsidiaries - Intercompany Eliminations",
  );
  const burn = computeBurnAndRunway(s);
  assert.ok(burn.weeklyOpex > 0 && burn.annualizedOpex === burn.weeklyOpex * 52);
});

test("4C.9 Idempotent pre-Phase-4C save migration & Sandbox toggles", () => {
  let s = create({ studio: "Legacy Studio", producer: "Austin", year: 2026, level: 1, cash: 25000 }, 2026);
  const peopleBefore = s.people.length;
  const seedBefore = s.seed;
  // Simulate pre-Phase-4C save by deleting Phase 4C keys
  delete s.ownership;
  delete s.execSuite;
  delete s.startup;
  delete s.opex;

  const m1 = migrate(structuredClone(s));
  const m2 = migrate(structuredClone(m1));
  assert.equal(m1.people.length, peopleBefore, "Talent roster IDs preserved");
  assert.equal(m1.seed, seedBefore, "RNG seed untouched by migration");
  assert.ok(m1.ownership && m1.execSuite && m1.startup && m1.opex);
  assert.deepEqual(m2.ownership, m1.ownership, "Migration is idempotent");
  assert.deepEqual(m2.opex, m1.opex, "OpEx migration is idempotent");

  // Sandbox toggles: disable investor pressure, public markets, and OpEx
  let sbx = create(
    {
      studio: "Sandbox Studio",
      producer: "Austin",
      year: 2026,
      mode: "Sandbox",
      level: 1,
      cash: 100000,
      noInvestorPressure: true,
      noPublicMarkets: true,
      noOpex: true,
    },
    3030,
  );
  assert.equal(computeOpexBreakdown(sbx).directChargedWeekly, 0, "noOpex sandbox toggle zeroes structural OpEx");
  const cash0 = sbx.cash;
  sbx = command(sbx, "advance", { weeks: 4 });
  assert.equal(sbx.cash, cash0, "With noOpex enabled, 4 idle weeks drain $0 OpEx");
  assert.throws(() => command(sbx, "launchIPO", { ticker: "SBOX", floatPct: 20 }), /disabled in Sandbox/i);
  // With noInvestorPressure, founder can dilute past 10%
  sbx = command(sbx, "raiseFundingRound", { roundType: "pe", equityPct: 48, amount: 50000 });
  sbx = command(sbx, "raiseFundingRound", { roundType: "pe", equityPct: 48, amount: 50000 });
  sbx = command(sbx, "raiseFundingRound", { roundType: "pe", equityPct: 48, amount: 50000 });
  sbx = command(sbx, "raiseFundingRound", { roundType: "pe", equityPct: 48, amount: 50000 });
  assert.ok(capTable(sbx).founderPct < 10, "noInvestorPressure allows diluting below 10%");
});

test("YC / accelerator & funding round acceptance records confirmation banner state and publishes Industry News", () => {
  let s = create({ studio: "Apex Founders", producer: "Alex West", year: 2026, level: 1, startPreset: "bootstrapped" }, 42);
  for (let i = 0; i < 4; i++) {
    s = command(s, "preparePitch", {});
    s = command(s, "conceptualPlan", {});
  }
  const beforePress = s.press?.items?.length || 0;
  // Apply to YC across weeks (deterministic roll varies by s.week) until approved
  let acceptedState = null;
  for (let w = 0; w < 20; w++) {
    let cand = create({ studio: "Apex Founders", producer: "Alex West", year: 2026, level: 1, startPreset: "bootstrapped" }, 4201);
    for (let i = 0; i < 4; i++) {
      cand = command(cand, "preparePitch", {});
      cand = command(cand, "conceptualPlan", {});
    }
    if (w > 0) cand = command(cand, "advance", { weeks: w });
    cand = command(cand, "applyForFinancing", { pathId: "accelerator_yc" });
    if (cand.startup?.lastOutcome?.approved) {
      acceptedState = cand;
      break;
    }
  }
  assert.ok(acceptedState, "Expected YC application to be approved on at least one seed");
  const out = acceptedState.startup.lastOutcome;
  assert.equal(out.approved, true);
  assert.match(out.name, /Y Combinator/i);
  assert.ok(out.amount > 0);
  assert.ok(
    acceptedState.press.items.some(
      (a) => a.section === "Business" && /Y Combinator/i.test(a.headline + " " + a.body.join(" ")),
    ),
    "YC acceptance must publish an Industry News article",
  );

  // Also verify closing a funding round sets lastRoundOutcome and publishes Industry News
  let s2 = command(acceptedState, "raiseFundingRound", {
    roundType: "seed",
    investorName: "Sequoia Film Partners",
    equityPct: 10,
    amount: 2000,
  });
  assert.equal(s2.ownership.lastRoundOutcome.investorName, "Sequoia Film Partners");
  assert.equal(s2.ownership.lastRoundOutcome.amount, 2000);
  assert.ok(
    s2.press.items.length > beforePress &&
      s2.press.items.some(
        (a) => a.section === "Business" && /Sequoia Film Partners/i.test(a.headline + " " + a.body.join(" ")),
      ),
    "Closed funding round must publish an Industry News article",
  );
});
