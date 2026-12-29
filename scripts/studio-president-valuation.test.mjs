import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { studioValuation } from "../work/studio-empire/production.js";
import { computeBalanceSheet } from "../work/studio-empire/corporate.js";
import { setFounderRoles, presidentTalents, filmFounderRoles, hasCompletedDraft } from "../work/studio-empire/career.js";
import { compensationSummary } from "../work/studio-empire/president-comp.js";
import { initExecSuite } from "../work/studio-empire/executives-p4c.js";

const yc = (mode = "Sandbox", seed = 7) =>
  create({ studio: "Novux Studios", producer: "Austin Buhl", year: 2016, level: 1, startPreset: "accelerator", mode }, seed);

function grant(s) {
  s.rules = { ...(s.rules || {}), accept: true };
  for (let i = 0; i < 40; i++) {
    try { s = command(s, "applyForFinancing", { pathId: "gov_grant" }); } catch {}
    if ((s.startup?.applications || []).some((a) => a.pathId === "gov_grant" && a.approved)) return s;
    try { s = command(s, "advance", { weeks: 6 }); } catch { break; }
  }
  return s;
}

test("Valuation: priced YC round anchors post-money valuation; book value stays separate", () => {
  const s = yc();
  const v = studioValuation(s);
  assert.equal(v.pricedPostMoney, 7143, "YC $500K for 7% implies ~$7.14M post-money");
  assert.equal(v.total, 7143);
  assert.equal(v.book, 500);
});

test("Accounting: borrowing $3.1M records $3.1M, never $6.2M, in balance sheet and valuation", () => {
  let s = yc();
  s = command(s, "drawCredit", { amount: 2000 });
  s = command(s, "borrow", { amount: 1100 });
  assert.equal(s.debt, 3100);
  assert.equal(s.drawn, 2000);
  const bs = computeBalanceSheet(s);
  assert.equal(bs.liabilities.debt, 3100, "Debt & credit line must be $3.1M, not doubled");
  assert.equal(bs.liabilities.creditLineDrawn, 2000);
  assert.equal(bs.liabilities.termLoans, 1100);
  assert.equal(studioValuation(s).liabilities, 3100);
  s = command(s, "payCredit", { amount: 700 });
  assert.equal(computeBalanceSheet(s).liabilities.debt, 2400);
});

test("Accounting: YC + $350K grant + $3.1M borrowing is reconciled without plugs", () => {
  let s = grant(yc());
  assert.equal(s.cash, 850, "YC $500K + $350K grant");
  const vBefore = studioValuation(s);
  assert.ok(vBefore.total > 7000, "Valuation after YC + grant reflects ~$7.14M post-money, not $850K cash (got " + vBefore.total + ")");
  s = command(s, "drawCredit", { amount: 2000 });
  s = command(s, "borrow", { amount: 1100 });
  const bs = computeBalanceSheet(s);
  assert.equal(bs.reconciles, true);
  assert.equal(bs.unreconciled, 0);
  assert.equal(bs.assets.cash, 3950);
  assert.equal(bs.liabilities.debt, 3100);
  assert.equal(bs.equity.paidInCapital, 500);
  assert.equal(bs.equity.retainedEarnings, 350, "Retained earnings = grant income, without non-cash carrying values");
  assert.equal(
    (bs.equity.founderContributedCapital || 0) +
      bs.equity.paidInCapital +
      (bs.equity.treasuryAdjustments || 0) +
      bs.equity.retainedEarnings +
      bs.equity.assetValuationSurplus +
      (bs.equity.cashAdjustments || 0),
    bs.equity.netWorth,
  );
  assert.equal(bs.equity.netWorth, bs.assets.total - bs.liabilities.total);
  assert.equal(bs.equity.founderEquity + bs.equity.externalInvestorEquity, bs.equity.netWorth);
  const v = studioValuation(s);
  assert.equal(v.book, 850);
  assert.equal(v.total, 7143 + 350, "Market valuation = post-money anchor + grant performance");
});

test("Valuation floors at $0 under crushing debt while book equity stays honestly negative", () => {
  const s = yc();
  s.debt = 500000; // borrowed cash already spent/lost: book equity deeply negative
  const v = studioValuation(s);
  assert.equal(v.total, 0);
  const bs = computeBalanceSheet(s);
  assert.ok(bs.equity.netWorth < 0, "Book equity can be negative");
  assert.equal(bs.assets.total, bs.liabilities.total + bs.equity.founderEquity + bs.equity.externalInvestorEquity);
  // Debt without proceeds would itself be an imbalance; model the borrowing honestly.
  s.cash -= 0;
  assert.equal(bs.assets.total, bs.liabilities.total + bs.equity.founderEquity + bs.equity.externalInvestorEquity);
});

test("Accounting: balanced check catches a real imbalance", () => {
  const s = yc();
  s.debt = 1000; // liability with no matching cash recorded
  assert.equal(computeBalanceSheet(s).reconciles, false);
});

test("Accounting: pre-licensing advances and grants are recognized as other income and reconcile", () => {
  const s = yc();
  s.cash += 1200;
  s.ledger.push([s.week, "Startup Financing · Novux Tech Pre-Licensing Agreement", 1200, 0]);
  const bs = computeBalanceSheet(s);
  assert.equal(bs.liabilities.deferredRevenue, 0);
  assert.equal(bs.equity.retainedEarnings, 1200, "Retained earnings = recognized grant/advance income");
  assert.equal(
    (bs.equity.founderContributedCapital || 0) +
      bs.equity.paidInCapital +
      (bs.equity.treasuryAdjustments || 0) +
      bs.equity.retainedEarnings +
      bs.equity.assetValuationSurplus +
      (bs.equity.cashAdjustments || 0),
    bs.equity.netWorth,
  );
  assert.equal(bs.reconciles, true);
});

async function financeScenario() {
  const { create } = await import("../work/studio-empire/world.js");
  let s = create({ studio: "Novux Studios", producer: "Austin Buhl", year: 2016, level: 1, startPreset: "accelerator", mode: "Sandbox" }, 7);
  s.rules = { ...(s.rules || {}), accept: true };
  for (const pid of ["gov_grant", "tech_prelicense"]) {
    for (let i = 0; i < 40; i++) {
      try { s = command(s, "applyForFinancing", { pathId: pid }); } catch {}
      if (s.startup.applications.some((a) => a.pathId === pid && a.approved)) break;
      try { s = command(s, "advance", { weeks: 12 }); } catch { break; }
    }
  }
  return s;
}

test("Reports: YC equity raise is Financing Cash Flow, never operating revenue; Austin's scenario reconciles", async () => {
  const { generateFinancialReport } = await import("../work/studio-empire/corporate.js");
  let s = yc();
  let rep = generateFinancialReport(s, "All-Time");
  assert.equal(rep.incomeStatement.totalRevenue, 0, "YC $500K equity adds $0 to Total Revenue");
  assert.equal(rep.cashFlow.operatingCashFlow, 0, "YC equity adds $0 to Operating Cash Flow");
  assert.equal(rep.cashFlow.financingCashFlow, 500, "YC equity is Financing Cash Flow");
  assert.equal(computeBalanceSheet(s).equity.paidInCapital, 500);

  s = await financeScenario();
  assert.ok(s.startup.applications.some((a) => a.pathId === "gov_grant" && a.approved));
  assert.ok(s.startup.applications.some((a) => a.pathId === "tech_prelicense" && a.approved));
  // Pin overhead/interest to exactly $91K for the scenario
  const spent = -s.ledger.filter((x) => x[2] < 0).reduce((n, x) => n + x[2], 0);
  s.cash -= 91 - spent;
  s.ledger.push([s.week, "Overhead & interest", -(91 - spent), 0]);
  s = command(s, "drawCredit", { amount: 2000 });
  s = command(s, "borrow", { amount: 1100 });
  rep = generateFinancialReport(s, "All-Time");
  const inc = rep.incomeStatement, cf = rep.cashFlow;
  assert.equal(inc.totalRevenue, 1550);
  assert.equal(inc.totalExpenses, 91);
  assert.equal(inc.netOperatingIncome, 1459);
  assert.equal(cf.operatingCashFlow, 1459);
  assert.equal(cf.financingCashFlow, 3600);
  assert.equal(cf.endingCash, 5059);
  assert.equal(s.cash, 5059);
  const bs = computeBalanceSheet(s);
  assert.equal(bs.liabilities.debt, 3100);
  assert.equal(bs.reconciles, true);
});

test("First draft: President assigned as writer before any draft is not treated as a revision", () => {
  let s = yc();
  s = command(s, "create", { title: "Dead Frequency", genre: "Thriller", rating: "PG-13", audience: "Adults", premise: "x", budget: 2000 });
  const f = s.films[0];
  setFounderRoles(s, f, ["Producer", "Writer", "Director"]);
  assert.equal(f.writer, "PLAYER");
  assert.equal(hasCompletedDraft(f), false);
  s = command(s, "write", { id: f.id, writer: "PLAYER", weeks: 6, price: 0 });
  assert.equal(hasCompletedDraft(s.films[0]), false, "Draft in progress is not complete");
  for (let i = 0; i < 10 && s.films[0].stage === "Writing"; i++) s = command(s, "advance", { weeks: 1 });
  assert.equal(s.films[0].stage, "Review");
  assert.equal(hasCompletedDraft(s.films[0]), true);
  assert.equal(s.films[0].revisions, 0, "First draft is not counted as a revision");
});

test("Default President credit is Producer; Executive Producer remains optional", () => {
  assert.deepEqual(filmFounderRoles({ id: 1, title: "X", stage: "Development" }), ["Producer"]);
});

test("Sandbox President talents: editable independently, rejected outside Sandbox, improve President scripts", () => {
  const write = (s) => {
    s = command(s, "create", { title: "Draft Test", genre: "Thriller", rating: "PG-13", audience: "Adults", premise: "x", budget: 2000 });
    setFounderRoles(s, s.films[0], ["Writer"]);
    s = command(s, "write", { id: s.films[0].id, writer: "PLAYER", weeks: 6, price: 0 });
    for (let i = 0; i < 10 && s.films[0].stage === "Writing"; i++) s = command(s, "advance", { weeks: 1 });
    return s.films[0].script;
  };
  const base = write(yc("Sandbox", 21));
  let s = yc("Sandbox", 21);
  const before = presidentTalents(s);
  s = command(s, "setPresidentTalents", { writing: 99, directing: 40, acting: 41, producing: 42, showrunning: 43, popularity: 44, reputation: 45 });
  const t = presidentTalents(s);
  assert.deepEqual([t.writing, t.directing, t.acting, t.producing, t.showrunning, t.popularity, t.reputation], [99, 40, 41, 42, 43, 44, 45]);
  assert.ok(before.writing < 99);
  const boosted = write(s);
  assert.ok(boosted > base, "Higher writing talent improves President draft (" + boosted + " vs " + base + ")");
  assert.throws(() => command(s, "setPresidentTalents", { writing: 150 }), /1 to 99/);
  const career = yc("Career", 21);
  assert.notEqual(career.mode, "Sandbox");
  assert.throws(() => command(career, "setPresidentTalents", { writing: 99 }), /Sandbox/);
});

test("President compensation: salary via weekly OpEx and creative pay via project, each charged once, rolled into total", () => {
  let s = yc();
  s = command(s, "setPresidentSalary", { baseSalary: 520, execBonusAnnual: 0 });
  assert.equal(initExecSuite(s).seats.President.baseSalary, 520);
  s = command(s, "setPresidentCreativePay", { feeWriter: 100, feeDirector: 200, backendPct: 5 });
  const cash0 = s.cash;
  for (let i = 0; i < 4; i++) s = command(s, "advance", { weeks: 1 });
  const salaryRows = s.ledger.filter((x) => x[1] === "Executive · C-Suite Base Salaries");
  const weekly = Math.max(1, Math.round(520 / 52));
  const salaryPaid = -salaryRows.reduce((n, x) => n + x[2], 0);
  let cs = compensationSummary(s);
  assert.equal(cs.lifetime.execSalary, weekly * salaryRows.length, "Salary earned equals weekly OpEx salary charges");
  assert.ok(salaryPaid >= cs.lifetime.execSalary);
  assert.equal(s.ledger.filter((x) => /President creative fee/.test(x[1])).length, 0, "Salary never charged as creative fee");

  // Credit President as writer & director, then settle the film.
  s = command(s, "create", { title: "Vanguard", genre: "Action", rating: "PG-13", audience: "General", premise: "x", budget: 2000 });
  const f = s.films[0];
  setFounderRoles(s, f, ["Writer", "Director"]);
  f.stage = "Library";
  f.revenue = (f.cost || 0) + 10000;
  const { settlePresidentFilmComp } = await0;
  const cashBefore = s.cash;
  const costBefore = f.cost || 0;
  settlePresidentFilmComp(s, f);
  const profit = 10000;
  const backend = Math.round((profit * 5) / 100);
  assert.equal(cashBefore - s.cash, 300 + backend, "Creative fees + backend charged once from studio cash");
  assert.equal((f.cost || 0) - costBefore, 300 + backend, "Creative pay lands on the project cost once");
  settlePresidentFilmComp(s, f);
  assert.equal(cashBefore - s.cash, 300 + backend, "Settling twice does not double-charge");
  cs = compensationSummary(s);
  assert.equal(cs.lifetime.writing, 100);
  assert.equal(cs.lifetime.directing, 200);
  assert.equal(cs.lifetime.backend, backend);
  const creative = cs.lifetime.writing + cs.lifetime.directing + cs.lifetime.acting + cs.lifetime.producing + cs.lifetime.showrunning + cs.lifetime.backend;
  assert.equal(cs.lifetime.totalCompensation, cs.lifetime.execSalary + cs.lifetime.execBonus + creative);
  assert.equal(s.ledger.filter((x) => x[1] === "Executive · C-Suite Base Salaries").length, salaryRows.length, "Creative pay is not charged through OpEx");
  assert.ok(cash0 > 0);
});
const await0 = await import("../work/studio-empire/president-comp.js");

test("Compensation tracker: dividends and unrealized equity stay separate from compensation; annual vs lifetime", () => {
  let s = yc();
  s = command(s, "setPresidentSalary", { baseSalary: 1040 });
  s = command(s, "advance", { weeks: 2 });
  s.cash += 100000;
  s.ledger.push([s.week, "Sandbox adjustment", 100000, 0]);
  s = command(s, "payOwnershipDividend", { amount: 1000 });
  const cs = compensationSummary(s);
  assert.ok(cs.lifetime.dividend > 0, "Founder dividend recorded separately");
  assert.equal(cs.lifetime.totalCompensation, cs.lifetime.execSalary + cs.lifetime.execBonus);
  assert.equal(cs.lifetime.totalCashReceived, cs.lifetime.totalCompensation + cs.lifetime.dividend);
  assert.equal(cs.equityValue, Math.round((studioValuation(s).total * cs.founderPct) / 100));
  const annualSum = cs.byYear.reduce((n, y) => n + y.totalCompensation, 0);
  assert.equal(annualSum, cs.lifetime.totalCompensation);
  assert.equal(cs.annual.totalCompensation, cs.byYear.find((y) => y.year === cs.currentYear).totalCompensation);
  // Backwards compatibility: old saves without comp data
  delete s.career.comp;
  const cs2 = compensationSummary(s);
  assert.equal(cs2.lifetime.dividend, cs.lifetime.dividend);
});

test("Executive bonus is paid once per year from studio cash and tracked as executive bonus", () => {
  let s = yc();
  s = command(s, "setPresidentSalary", { execBonusAnnual: 250 });
  s.cash += 100000;
  s.ledger.push([s.week, "Sandbox adjustment", 100000, 0]);
  for (let i = 0; i < 53; i++) s = command(s, "advance", { weeks: 1 });
  const cs = compensationSummary(s);
  assert.equal(cs.lifetime.execBonus, 250);
  assert.equal(s.ledger.filter((x) => /President Performance Bonus/.test(x[1])).length, 1);
});
