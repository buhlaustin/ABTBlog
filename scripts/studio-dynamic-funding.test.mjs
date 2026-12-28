import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, lineAvailable } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  CREDIT_VALUATION_TIERS,
  borrowingLimit,
  computeCreditProfile,
} from "../work/studio-empire/finance.js";
import {
  eligibleFinancingPaths,
  evaluateFinancingEligibility,
  evaluateFinancingOdds,
} from "../work/studio-empire/startup-finance.js";
import { computeBalanceSheet, generateFinancialReport } from "../work/studio-empire/corporate.js";
import { activeBondPrincipal, capTable } from "../work/studio-empire/ownership.js";
import { capTableAndStartupPanel } from "../work/studio-empire/phase4c-ui.js";
import { money } from "../work/studio-empire/currency.js";

function acceptPath(s, pathId, extra = {}) {
  const copy = structuredClone(s);
  copy.rules = { ...(copy.rules || {}), accept: true };
  return command(copy, "applyForFinancing", { pathId, ...extra });
}

test("1. $0 Bootstrapped studio immediately offers multiple dilutive AND non-dilutive options + corporate card & revolver", () => {
  let s = create(
    { studio: "ZeroStart Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "bootstrapped" },
    2001,
  );
  assert.equal(s.cash, 0, "Bootstrapped studio starts at $0 cash");

  const fin = eligibleFinancingPaths(s);
  const openDilutive = fin.available.filter((e) => e.dilutive && e.eligible);
  const openNonDilutive = fin.available.filter((e) => !e.dilutive && e.eligible);

  assert.ok(openDilutive.length >= 6, "Expected >= 6 immediate dilutive options at $0, got " + openDilutive.length);
  assert.ok(openNonDilutive.length >= 4, "Expected >= 4 immediate non-dilutive options at $0, got " + openNonDilutive.length);

  for (const id of ["friends_and_family", "local_angel", "indie_film_fund", "accelerator_yc", "vc_pre_seed"]) {
    assert.ok(openDilutive.some((e) => e.pathId === id), "Expected dilutive path open at $0: " + id);
  }
  for (const id of ["arts_micro_grant", "tax_credit_advance", "micro_bridge_line", "foreign_presale_advance"]) {
    assert.ok(openNonDilutive.some((e) => e.pathId === id), "Expected non-dilutive path open at $0: " + id);
  }

  // Non-dilutive Arts Grant preserves 100% founder ownership & enforces annual cycle
  let nd = acceptPath(s, "arts_micro_grant");
  assert.ok(nd.cash >= 85 && nd.cash <= 140, "Arts micro-grant injects $85K-$140K");
  assert.equal(capTable(nd).founderPct, 100, "Arts grant must cause zero equity dilution");
  assert.equal(evaluateFinancingEligibility(nd, "arts_micro_grant").status, "cooldown");
  assert.equal(computeBalanceSheet(nd).reconciles, true, "Balance sheet must reconcile after arts grant");

  // Non-dilutive Micro-Bridge Line creates real repayable debt facility with zero dilution
  nd = acceptPath(nd, "micro_bridge_line");
  assert.equal(capTable(nd).founderPct, 100, "Micro-bridge debt must cause zero dilution");
  assert.ok(activeBondPrincipal(nd) >= 250, "Micro-bridge creates real debt obligation");
  assert.equal(computeBalanceSheet(nd).reconciles, true, "Balance sheet must reconcile after micro-bridge");

  // Dilutive Friends & Family issues exact 4% equity, logs financing cash flow (not revenue), and reconciles
  let dil = acceptPath(s, "friends_and_family");
  assert.ok(dil.cash >= 90 && dil.cash <= 160, "Friends & Family injects $90K-$160K");
  assert.ok(Math.abs(capTable(dil).founderPct - 96) < 0.01, "Founder ownership drops to 96% after 4% F&F round");
  assert.ok(Math.abs(capTable(dil).exactTotalPct - 100) < 0.001, "Cap table sums to 100%");
  assert.equal(generateFinancialReport(dil, "All-Time").incomeStatement.totalRevenue, 0, "Equity round is not operating revenue");
  assert.equal(computeBalanceSheet(dil).reconciles, true, "Balance sheet must reconcile after F&F round");
});

test("2. Corporate Credit Cards & Revolving Credit: revolving replenishment, zero phantom cash, exact balance-sheet reconciliation", () => {
  let s = create(
    { studio: "CardTest Studios", producer: "Austin", year: 2026, level: 1, startPreset: "bootstrapped" },
    2002,
  );
  const cp0 = computeCreditProfile(s);
  assert.equal(cp0.tier.id, "under_1m");
  assert.ok(cp0.cardLimit >= 5 && cp0.cardLimit <= 50, "Under-$1M corporate card limit must be $5K-$50K, got " + cp0.cardLimit);
  assert.ok(cp0.revolverLimit >= 25 && cp0.revolverLimit <= 250, "Under-$1M revolver must be $25K-$250K, got " + cp0.revolverLimit);
  assert.equal(cp0.personalGuarantee.active, true, "Startup credit starts with active Personal Guarantee");

  // Available credit MUST NOT count as cash or revenue before draw
  assert.equal(s.cash, 0);
  assert.equal(s.debt, 0);
  assert.equal(generateFinancialReport(s, "All-Time").incomeStatement.totalRevenue, 0);

  // Draw $20K on Corporate Credit Card at $0 cash
  const drawAmt = Math.min(20, cp0.cardAvailable);
  s = command(s, "drawCorporateCard", { amount: drawAmt });
  assert.equal(s.cash, drawAmt, "Drawing card adds exact cash");
  assert.equal(s.debt, drawAmt, "Drawing card creates exact equivalent liability");
  const bs1 = computeBalanceSheet(s);
  assert.equal(bs1.liabilities.corporateCardBalance, drawAmt);
  assert.equal(bs1.liabilities.debt, drawAmt);
  assert.equal(bs1.reconciles, true, "Balance sheet must reconcile after card draw");
  assert.equal(generateFinancialReport(s, "All-Time").incomeStatement.totalRevenue, 0, "Card draw is financing debt, never revenue");

  // Available card capacity dropped by drawAmt
  const cp1 = computeCreditProfile(s);
  assert.equal(cp1.cardBalance, drawAmt);
  assert.equal(cp1.cardAvailable, cp1.cardLimit - drawAmt);

  // Repay $10K -> auto-replenishes available credit without any new loan application
  const repayAmt = Math.min(10, drawAmt);
  s = command(s, "payCorporateCard", { amount: repayAmt });
  assert.equal(s.cash, drawAmt - repayAmt);
  assert.equal(s.debt, drawAmt - repayAmt);
  const cp2 = computeCreditProfile(s);
  assert.equal(cp2.cardBalance, drawAmt - repayAmt);
  assert.equal(cp2.cardAvailable, cp2.cardLimit - (drawAmt - repayAmt), "Card limit must auto-replenish on repayment");
  assert.equal(cp2.factors.onTimeRepayments, 1, "Card repayment records on-time repayment history");
  assert.equal(computeBalanceSheet(s).reconciles, true, "Balance sheet must reconcile after card repayment");

  // Revolving bank line also auto-replenishes cleanly
  const revAvail = lineAvailable(s);
  s = command(s, "drawCredit", { amount: 25 });
  assert.equal(lineAvailable(s), revAvail - 25);
  s = command(s, "payCredit", { amount: 25 });
  assert.equal(lineAvailable(s), revAvail, "Revolving credit line must auto-replenish on repayment");
  assert.equal(computeBalanceSheet(s).reconciles, true);
});

test("3. Valuation-tiered Corporate Card & Revolving Credit scale across ALL 7 tiers (Under $1M to $20B+)", () => {
  const cases = [
    { valCash: 0, tierId: "under_1m", cardMin: 5, cardMax: 50, revMin: 25, revMax: 250, preset: "bootstrapped" },
    { valCash: 4_000, tierId: "1m_10m", cardMin: 50, cardMax: 250, revMin: 250, revMax: 2_000 },
    { valCash: 40_000, tierId: "10m_100m", cardMin: 250, cardMax: 1_000, revMin: 2_000, revMax: 25_000 },
    { valCash: 400_000, tierId: "100m_1b", cardMin: 1_000, cardMax: 5_000, revMin: 25_000, revMax: 250_000 },
    { valCash: 2_500_000, tierId: "1b_5b", cardMin: 5_000, cardMax: 25_000, revMin: 250_000, revMax: 1_000_000 },
    { valCash: 10_000_000, tierId: "5b_20b", cardMin: 25_000, cardMax: 100_000, revMin: 1_000_000, revMax: 5_000_000 },
    { valCash: 25_000_000, tierId: "over_20b", cardMin: 100_000, cardMax: Infinity, revMin: 5_000_000, revMax: Infinity },
  ];

  assert.equal(CREDIT_VALUATION_TIERS.length, 7);
  let prevCard = 0;
  let prevRev = 0;

  for (const c of cases) {
    const s = create(
      {
        studio: "TierTest " + c.tierId,
        producer: "Austin",
        year: 2026,
        level: 1,
        startPreset: c.preset || "indie",
      },
      2003,
    );
    s.cash = c.valCash;
    s.rep = 75;
    const cp = computeCreditProfile(s);
    assert.equal(cp.tier.id, c.tierId, "Expected tier " + c.tierId + ", got " + cp.tier.id);
    assert.ok(
      cp.cardLimit >= c.cardMin && cp.cardLimit <= c.cardMax,
      c.tierId + " card limit " + cp.cardLimit + " outside [" + c.cardMin + ", " + c.cardMax + "]",
    );
    assert.ok(
      cp.revolverLimit >= c.revMin && cp.revolverLimit <= c.revMax,
      c.tierId + " revolver limit " + cp.revolverLimit + " outside [" + c.revMin + ", " + c.revMax + "]",
    );
    assert.ok(cp.cardLimit >= prevCard, "Card limit must scale monotonically across tiers");
    assert.ok(cp.revolverLimit >= prevRev, "Revolver limit must scale monotonically across tiers");
    prevCard = cp.cardLimit;
    prevRev = cp.revolverLimit;
  }
});

test("4. Multi-billion studio unlocks Marvel-scale Library Credit, Multi-Picture Slate Debt, and $500M-$1B+ Institutional Facilities", () => {
  let s = create({ studio: "Colossus Entertainment", producer: "Austin", year: 2026, level: 1, cash: 500000 }, 2004);
  s.cash = 3_000_000; // $3B cash
  s.rep = 90;
  s.week = 260;
  // Seed a blockbuster film library
  s.films = [
    { id: 1, title: "Titan I", stage: "Library", release: 50, cost: 150000, revenue: 900000, dom: 400000, int: 500000, remaining: 0 },
    { id: 2, title: "Titan II", stage: "Library", release: 120, cost: 180000, revenue: 1200000, dom: 500000, int: 700000, remaining: 0 },
    { id: 3, title: "Titan III", stage: "Library", release: 190, cost: 200000, revenue: 1400000, dom: 600000, int: 800000, remaining: 0 },
  ];

  // Revolving facility at $3B+ must be well into $500M-$1B range
  const lim = borrowingLimit(s);
  assert.ok(lim >= 500_000, "Multi-billion studio revolver must be >= $500M, got $" + lim + "K");

  // Library-backed credit, Multi-Picture Slate Debt, and Syndicated Revolving Credit all open & scale hugely
  const libEval = evaluateFinancingOdds(s, "library_revolving_credit");
  assert.equal(libEval.eligible, true, "Library & IP-Backed Revolving Credit must unlock with 3 blockbuster library films");
  assert.ok(libEval.amount >= 500_000, "Library credit should scale to $500M+ on $3B+ valuation + $875M library, got $" + libEval.amount + "K");

  const slateEval = evaluateFinancingOdds(s, "slate_debt_facility");
  assert.equal(slateEval.eligible, true, "Multi-Picture Slate Financing must unlock at Conglomerate stage with 3+ releases");
  assert.ok(slateEval.amount >= 500_000, "Multi-Picture Slate Debt should scale to $500M+, got $" + slateEval.amount + "K");

  const instRev = evaluateFinancingOdds(s, "inst_revolving_credit");
  assert.equal(instRev.eligible, true);
  assert.ok(instRev.amount >= 600_000, "Syndicated Revolving Credit should scale to $600M+ on $3B+ studio, got $" + instRev.amount + "K");

  // Closing Library & IP-Backed Credit adds real debt with zero dilution and reconciles balance sheet
  const founderBefore = capTable(s).founderPct;
  s = acceptPath(s, "library_revolving_credit");
  assert.equal(capTable(s).founderPct, founderBefore, "Library credit must be non-dilutive");
  assert.equal(computeBalanceSheet(s).reconciles, true, "Balance sheet must reconcile after library facility");
});

test("5. Automatic Credit Reviews, Manual Request Credit Increase, and Formal Personal Guarantee Release", () => {
  let s = create(
    { studio: "GrowthLadder Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "bootstrapped" },
    2005,
  );
  // Starts with active Personal Guarantee and ineligible for release at $0
  let cp = computeCreditProfile(s);
  assert.equal(cp.personalGuarantee.active, true);
  assert.equal(cp.personalGuarantee.eligibleForRelease, false);
  assert.throws(() => command(s, "releasePersonalGuarantee"), /Requires/i);

  // Draw & repay corporate card twice to build on-time repayment history
  s = command(s, "drawCorporateCard", { amount: 15 });
  s = command(s, "payCorporateCard", { amount: 5 });
  s = command(s, "payCorporateCard", { amount: 10 });
  assert.equal(computeCreditProfile(s).factors.onTimeRepayments, 2);

  // Grow studio to $15M cash/valuation + strong rep
  s.cash = 15_000;
  s.rep = 70;

  // Player-initiated Request Credit Increase works and logs review
  const beforeRev = computeCreditProfile(s).revolverLimit;
  s = command(s, "requestCreditIncrease");
  cp = computeCreditProfile(s);
  assert.ok(cp.reviewHistory.some((r) => r.trigger === "manual_request"), "Manual credit increase must log review history");
  assert.ok(cp.revolverLimit >= beforeRev, "Healthy manual increase request must not shrink revolver");
  // Cooldown prevents spamming manual increase requests
  assert.equal(cp.creditIncrease.eligible, false);
  assert.throws(() => command(s, "requestCreditIncrease"), /Week/i);

  // Formal Personal Guarantee release is now eligible and succeeds
  assert.equal(cp.personalGuarantee.eligibleForRelease, true);
  s = command(s, "releasePersonalGuarantee");
  cp = computeCreditProfile(s);
  assert.equal(cp.personalGuarantee.active, false, "Personal Guarantee must be formally released");
  assert.equal(cp.personalGuarantee.releasedWeek, s.week);
  assert.ok(cp.reviewHistory.some((r) => r.trigger === "pg_release"));

  // Automatic periodic credit review fires at Week 26
  s = command(s, "advance", { weeks: 26 });
  cp = computeCreditProfile(s);
  assert.ok(cp.reviewHistory.some((r) => r.trigger === "automatic"), "Automatic credit review must run at Week 26");
});

test("6. Legacy save migration compatibility & Cap Table UI renders Dilutive, Non-Dilutive, and Credit Stack cleanly", () => {
  const s = create(
    { studio: "LegacyMigrate", producer: "Austin", year: 2026, level: 1, startPreset: "bootstrapped" },
    2006,
  );
  delete s.creditProfile;
  const migrated = migrate(JSON.parse(JSON.stringify(s)));
  const cp = computeCreditProfile(migrated);
  assert.ok(cp.cardLimit >= 5 && cp.revolverLimit >= 25, "Migrated legacy save must compute valid credit profile");

  const helpers = {
    panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
    stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
    table: (h, rows) => "<table>" + h + rows.map((r) => r.join("|")).join("\n") + "</table>",
    btn: (l) => "<button>" + l + "</button>",
    form: (_a, b, l) => "<form>" + b + l + "</form>",
    field: (l) => "<label>" + l + "</label>",
    select: (l) => "<label>" + l + "</label>",
    esc: (x) => String(x ?? ""),
    money,
  };

  const financingHtml = capTableAndStartupPanel(migrated, helpers, { capTableTab: "financing" });
  assert.match(financingHtml, /Dilutive Capital — Equity &amp; Venture/i);
  assert.match(financingHtml, /Non-Dilutive Capital — Grants, Advances &amp; Production\/Slate Debt/i);

  const creditHtml = capTableAndStartupPanel(migrated, helpers, { capTableTab: "credit" });
  assert.match(creditHtml, /Studio Credit &amp; Revolving Liquidity Stack|Studio Credit & Revolving Liquidity Stack/i);
  assert.match(creditHtml, /Corporate Credit Card/i);
  assert.match(creditHtml, /Revolving Credit Facility/i);
  assert.match(creditHtml, /Request Credit Increase/i);
  assert.match(creditHtml, /Personal Guarantee/i);
});
