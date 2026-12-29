import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, free } from "../work/studio-empire/engine.js";
import {
  classifyLedgerEntry,
  computeAuthoritativeFinancials,
  computeBalanceSheet,
  generateFinancialReport,
  formatFinancialReportText,
  incomeStatementRevenueLines,
  incomeStatementExpenseLines,
  cashFlowOperatingLines,
  cashFlowInvestingLines,
  cashFlowFinancingLines,
  ledgerCashAt,
  lifetimeLedgerCash,
  REPORTING_PERIODS,
} from "../work/studio-empire/corporate.js";
import { financialReportModal } from "../work/studio-empire/corporate-ui.js";
import { office } from "../work/studio-empire/empire-ui.js";
import { executiveOverviewPanel } from "../work/studio-empire/executive-overview-ui.js";
import { captureAnnualArchive } from "../work/studio-empire/archives.js";
import { BENEFIT_POLICIES, CORPORATE_EVENTS, checkEventEligibility } from "../work/studio-empire/corporate-life.js";
import { money } from "../work/studio-empire/currency.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) =>
    "<table data-cols=\"" + h + "\">" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</table>",
  btn: (l) => "<button>" + l + "</button>",
  form: (_a, b, l) => "<form>" + b + l + "</form>",
  field: (l) => "<label>" + l + "</label>",
  select: (l) => "<label>" + l + "</label>",
  esc: (x) => String(x ?? ""),
  money,
  rows: () => "",
  details: (_t, b) => b,
};

const sum = (rows, pick = (x) => x) => rows.reduce((n, row) => n + pick(row), 0);

function fresh(seed = 4242) {
  return create(
    { studio: "Reconcile Pictures", producer: "Austin", year: 2026, level: 2, cash: 250000 },
    seed,
  );
}

function tryCommand(s, action, data = {}) {
  try {
    return command(s, action, data);
  } catch {
    return s;
  }
}

function resolveOpenEvents(s) {
  for (const f of s.films || []) {
    if (f.event) s = tryCommand(s, "resolve", { id: f.id, choice: "pay" });
  }
  return s;
}

function advanceTo(s, week) {
  let guard = 0;
  while (s.week < week && guard++ < 500) {
    s = resolveOpenEvents(s);
    const before = s.week;
    s = command(s, "advance", { weeks: Math.min(13, week - s.week) });
    if (s.week === before) {
      s = resolveOpenEvents(s);
      s = tryCommand(s, "advance", { weeks: 1 });
      if (s.week === before) break;
    }
  }
  return s;
}

function record(s, type, amount, filmId = 0) {
  s.ledger.push([s.week || 0, type, amount, filmId]);
  s.cash += amount;
  return s;
}

function assertIncomeReconciles(inc, label) {
  const rev = sum(incomeStatementRevenueLines(inc), (r) => r.amount);
  const exp = sum(incomeStatementExpenseLines(inc), (r) => r.amount);
  assert.equal(rev, inc.totalRevenue, label + " revenue lines must equal totalRevenue");
  assert.equal(exp, inc.totalExpenses, label + " expense lines must equal totalExpenses");
  assert.equal(inc.totalRevenue - inc.totalExpenses, inc.netOperatingIncome, label + " NOI identity");
  assert.ok(!incomeStatementExpenseLines(inc).some((r) => r.key === "execFacilitiesCosts"));
}

function assertCashFlowReconciles(fin, label) {
  const cf = fin.cashFlow;
  const inc = fin.incomeStatement;
  assert.equal(
    sum(cashFlowOperatingLines(cf, inc), (r) => r.amount),
    cf.operatingCashFlow,
    label + " operating sub-lines",
  );
  assert.equal(
    sum(cashFlowInvestingLines(cf), (r) => r.amount),
    cf.investingCashFlow,
    label + " investing sub-lines",
  );
  assert.equal(
    sum(cashFlowFinancingLines(cf), (r) => r.amount),
    cf.financingCashFlow,
    label + " financing sub-lines",
  );
  assert.equal(
    cf.operatingCashFlow + cf.investingCashFlow + cf.financingCashFlow,
    cf.netCashChange,
    label + " net cash change",
  );
  assert.equal(
    cf.openingCash + cf.netCashChange + (cf.scopeCashAdjustment || 0) + (cf.cashReconciliation || 0),
    cf.closingCash,
    label + " opening + net cash change must equal closing cash",
  );
  assert.equal(cf.endingCash, cf.closingCash, label + " endingCash aliases closingCash");
}

function assertEveryLedgerRowClassified(s) {
  for (const [, type, amount] of s.ledger || []) {
    const n = Number(amount) || 0;
    const cls = classifyLedgerEntry(type, n);
    if (n === 0) {
      assert.equal(cls.section, "zero");
      continue;
    }
    assert.ok(
      ["operatingRevenue", "operatingExpense", "investing", "financing"].includes(cls.section),
      "unclassified ledger row: " + type + " " + n,
    );
  }
}

function tableAmounts(html, heading) {
  const start = html.indexOf(heading);
  assert.ok(start >= 0, "missing heading " + heading);
  const tableStart = html.indexOf("<table", start);
  const tableEnd = html.indexOf("</table>", tableStart);
  const body = html.slice(tableStart, tableEnd);
  return [...body.matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map((m) => ({
    label: m[1].replace(/<\/?strong>/g, ""),
    text: m[2].replace(/<\/?strong>/g, ""),
  }));
}

function simulateStudio(seed = 9001) {
  let s = fresh(seed);
  s = tryCommand(s, "createSubsidiary", { name: "North Label", kind: "Genre Label" });
  s = tryCommand(s, "drawCredit", { amount: 4000 });
  s = tryCommand(s, "borrow", { amount: 2500 });
  s = tryCommand(s, "updateDepartment", { departmentId: "production", headcount: 6, mode: "in_house" });
  const pol = BENEFIT_POLICIES[0];
  const tier = pol.tiers.find((t) => t.id !== "none") || pol.tiers[1];
  s = tryCommand(s, "setBenefitPolicy", { policyId: pol.id, tierId: tier.id });
  const eligEv = CORPORATE_EVENTS.find((e) => checkEventEligibility(s, e.id).eligible);
  if (eligEv) s = tryCommand(s, "hostCorporateEvent", { eventId: eligEv.id, scale: "standard" });

  s.career.personalWealth = 80;
  s = tryCommand(s, "contributeFounderCapital", { amount: 15 });
  s = tryCommand(s, "makeOwnerLoan", { amount: 20 });
  s = tryCommand(s, "repayOwnerLoan", { amount: 8 });

  s = tryCommand(s, "create", {
    title: "Harbor Lights",
    genre: "Drama",
    premise: "A last voyage",
    budget: 1800,
  });
  if (s.films[0]) {
    const id = s.films[0].id;
    const writer = s.people.find((p) => p.role === "Writer" && free(s, p));
    if (writer) s = tryCommand(s, "write", { id, writer: writer.id, price: writer.fee, weeks: 6 });
  }

  for (let year = 0; year < 3; year++) {
    if (year === 0) {
      record(s, "Theatrical", 9200, s.films[0]?.id || 0);
      record(s, "Streaming", 1400);
      record(s, "Real estate · Rival lease (Harbor Lot)", 180);
      record(s, "Subsidiary catalog · North Label", 360);
      record(s, "Novux R&D · Volume Stage", -700);
      record(s, "R&D · Workflow Automation L1", -250);
      record(s, "Facilities upkeep", -80);
      record(s, "Executive · C-Suite Base Salaries", -140);
      s = tryCommand(s, "upgradeFacility", { kind: "soundstages" });
      s = tryCommand(s, "declareDividend", { amount: 400 });
    }
    if (year === 1) {
      s = advanceTo(s, 53);
      record(s, "Theatrical", 5100);
      record(s, "TV License Upfront · Night Desk S1 (North)", 800);
    }
    s = advanceTo(s, (year + 1) * 52);
  }
  return { s };
}

test("classifyLedgerEntry covers financing, investing, and operating rows with zero drops", () => {
  const samples = [
    ["Capital", 1000, "financing", "capital"],
    ["Founder capital contribution", 15, "financing", "capital"],
    ["Owner loan from founder", 20, "financing", "debtInflow"],
    ["Owner loan repayment", -8, "financing", "debtRepayment"],
    ["Credit draw", 4000, "financing", "debtInflow"],
    ["Loan", 2500, "financing", "debtInflow"],
    ["Repayment", -40, "financing", "debtRepayment"],
    ["Corporate Bond Issuance · Notes", 3000, "financing", "debtInflow"],
    ["Dividend distribution", -400, "financing", "dividends"],
    ["Share Repurchase · Investor", -150, "financing", "buybacks"],
    ["IPO Proceeds (REC)", 8000, "financing", "equityInflow"],
    ["IP Acquisition · Catalog", -1200, "investing", "acquisitionsAndCapex"],
    ["IP · Star Wars", -10000000, "investing", "acquisitionsAndCapex"],
    ["IP upgrade · Star Wars (SharedUniverse)", -2500, "investing", "acquisitionsAndCapex"],
    ["Facility · Soundstage", -1600, "investing", "acquisitionsAndCapex"],
    ["Subscriptions", 1800, "operatingRevenue", "streamingSubscriptions"],
    ["Streaming", 1400, "operatingRevenue", "thirdPartyLicensing"],
    ["Streaming operations", -900, "operatingExpense", "streamingPlatform"],
    ["Subsidiary Divestiture · North", 900, "investing", "divestitures"],
    ["Theatrical", 9200, "operatingRevenue", "theatrical"],
    ["TV License Upfront · Night Desk S1 (North)", 800, "operatingRevenue", "thirdPartyLicensing"],
    ["Real estate · Rival lease (Lot)", 180, "operatingRevenue", "facilityLeasing"],
    ["Subsidiary catalog · North Label", 360, "operatingRevenue", "subsidiaryCatalog"],
    ["Distribution grant", 200, "operatingRevenue", "grantsAndOther"],
    ["Operating Expenses · Employee Benefits", -90, "operatingExpense", "corporateLife"],
    ["Novux R&D · Volume Stage", -700, "operatingExpense", "rd"],
    ["Facilities upkeep", -80, "operatingExpense", "facilitiesUpkeep"],
    ["Executive · C-Suite Base Salaries", -140, "operatingExpense", "payrollAndExec"],
    ["Overhead & interest", -50, "operatingExpense", "overheadAndInterest"],
    ["Marketing", -30, "operatingExpense", "marketing"],
    ["Photography", -200, "operatingExpense", "production"],
    ["Mystery studio fee", -12, "operatingExpense", "otherOperating"],
  ];
  for (const [type, amount, section, bucket] of samples) {
    const cls = classifyLedgerEntry(type, amount);
    assert.equal(cls.section, section, type);
    assert.equal(cls.bucket, bucket, type);
  }
});

test("multi-year studio financial statements and cash flow reconcile for every period and scope", () => {
  const { s } = simulateStudio(9001);
  assert.equal(s.week, 156);
  assert.equal(s.cash, lifetimeLedgerCash(s), "every cash movement must be on the ledger");
  assertEveryLedgerRowClassified(s);

  const founder = classifyLedgerEntry("Founder capital contribution", 15);
  const ownerLoan = classifyLedgerEntry("Owner loan from founder", 20);
  assert.equal(founder.section, "financing");
  assert.equal(ownerLoan.section, "financing");

  const scopes = ["consolidated", "parent"];
  if (s.corporate?.subsidiaries?.[0]) scopes.push("subsidiary:" + s.corporate.subsidiaries[0].id);

  for (const period of REPORTING_PERIODS) {
    for (const scope of scopes) {
      const fin = computeAuthoritativeFinancials(s, { period: period.id, scope });
      assertIncomeReconciles(fin.incomeStatement, period.id + " / " + scope);
      assertCashFlowReconciles(fin, period.id + " / " + scope);
    }
  }

  for (const reportPeriod of ["Quarterly", "Annual", "All-Time"]) {
    const rep = generateFinancialReport(s, reportPeriod);
    assertIncomeReconciles(rep.incomeStatement, "report " + reportPeriod);
    assertCashFlowReconciles({ incomeStatement: rep.incomeStatement, cashFlow: rep.cashFlow }, "report " + reportPeriod);
    const txt = formatFinancialReportText(rep);
    assert.match(txt, /Facility Leasing/);
    assert.match(txt, /Corporate Life/);
    assert.match(txt, /Research & Development/);
    assert.match(txt, /Payroll & Executive Compensation/);
    assert.match(txt, /Opening Cash/);
    assert.match(txt, /Closing Cash/);
    assert.match(txt, /Other financing/);
  }

  let prevClosing = ledgerCashAt(s, 0);
  for (let fy = 0; fy < 3; fy++) {
    const afterWeek = fy * 52;
    const endWeek = (fy + 1) * 52;
    const fin = computeAuthoritativeFinancials(s, { afterWeek, endWeek, scope: "consolidated" });
    assertIncomeReconciles(fin.incomeStatement, "FY" + (fy + 1));
    assertCashFlowReconciles(fin, "FY" + (fy + 1));
    assert.equal(fin.cashFlow.openingCash, prevClosing, "FY" + (fy + 1) + " opening cash continues prior close");
    assert.equal(
      fin.cashFlow.closingCash,
      fy < 2 ? ledgerCashAt(s, endWeek) : s.cash,
    );
    if (fy < 2) {
      assert.notEqual(
        fin.cashFlow.closingCash,
        s.cash,
        "historical fiscal-year closing cash must not use live studio cash",
      );
    }
    prevClosing = fin.cashFlow.closingCash;
    const archive = captureAnnualArchive(s, 2026 + fy);
    assert.equal(archive.financials.cash, fin.cashFlow.closingCash, "archive year-end cash");
  }

  const live = computeAuthoritativeFinancials(s, { period: "trailing_52w", scope: "consolidated" });
  assert.equal(live.cashFlow.closingCash, s.cash);
  assert.equal(live.incomeStatement.facilityLeasingRevenue >= 0, true);
  assert.ok(live.incomeStatement.rdCosts >= 0);
  assert.equal(s.cash, lifetimeLedgerCash(s));
});

test("rendered revenue, expense, and cash-flow rows add up on every report surface", () => {
  const { s } = simulateStudio(9002);
  const annual = computeAuthoritativeFinancials(s, { period: "trailing_52w", scope: "consolidated" });

  const modal = financialReportModal(s, "Annual", helpers);
  const modalRows = tableAmounts(modal, "Income Statement");
  const modalRev = incomeStatementRevenueLines(annual.incomeStatement);
  const modalExp = incomeStatementExpenseLines(annual.incomeStatement);
  for (const line of modalRev) {
    assert.ok(modalRows.some((r) => r.label === line.label), "modal missing revenue line " + line.label);
  }
  for (const line of modalExp) {
    assert.ok(modalRows.some((r) => r.label === line.label), "modal missing expense line " + line.label);
  }
  assert.equal(sum(modalRev, (r) => r.amount), annual.incomeStatement.totalRevenue);
  assert.equal(sum(modalExp, (r) => r.amount), annual.incomeStatement.totalExpenses);

  const cashRows = tableAmounts(modal, "Cash Flow Summary");
  assert.ok(cashRows.some((r) => r.label === "Opening Cash"));
  assert.ok(cashRows.some((r) => r.label === "Closing Cash"));
  assert.ok(cashRows.some((r) => r.label === "Other financing"));
  assert.equal(
    annual.cashFlow.openingCash +
      annual.cashFlow.operatingCashFlow +
      annual.cashFlow.investingCashFlow +
      annual.cashFlow.financingCashFlow +
      (annual.cashFlow.cashReconciliation || 0),
    annual.cashFlow.closingCash,
  );

  const reportsHtml = office(s, helpers).views[3]();
  for (const line of [...modalRev, ...modalExp]) {
    assert.ok(reportsHtml.includes(line.label), "annual reports view missing " + line.label);
  }
  assert.ok(reportsHtml.includes("Opening Cash"));
  assert.ok(reportsHtml.includes("Closing Cash"));

  const execHtml = executiveOverviewPanel(s, { execSubView: "financials", execPeriod: "trailing_52w" }, helpers);
  for (const line of [...modalRev, ...modalExp]) {
    assert.ok(execHtml.includes(line.label), "executive overview missing " + line.label);
  }
  assert.ok(execHtml.includes("Opening Cash"));
  assert.ok(execHtml.includes("Other financing"));
});

test("legacy cash drift is disclosed and still rolls opening cash into closing cash", () => {
  let s = fresh(9003);
  s = advanceTo(s, 8);
  s.cash += 250;
  const fin = computeAuthoritativeFinancials(s, { period: "lifetime", scope: "consolidated" });
  assert.equal(fin.cashFlow.cashReconciliation, 250);
  assertCashFlowReconciles(fin, "legacy drift");
  const txt = formatFinancialReportText(generateFinancialReport(s, "All-Time"));
  assert.match(txt, /Cash reconciliation/);
  const modal = financialReportModal(s, "All-Time", helpers);
  assert.match(modal, /Cash reconciliation/);
});

test("owner loans and founder capital stay out of operating revenue", () => {
  let s = create({ studio: "Zero Pictures", producer: "Riley", year: 2026, level: 1, cash: 0, startPreset: "bootstrapped" }, 11);
  s.career.personalWealth = 40;
  s = command(s, "contributeFounderCapital", { amount: 10 });
  s = command(s, "makeOwnerLoan", { amount: 12 });
  const fin = computeAuthoritativeFinancials(s, { period: "lifetime", scope: "consolidated" });
  assert.equal(fin.incomeStatement.totalRevenue, 0);
  assert.equal(fin.incomeStatement.otherOperatingRevenue, 0);
  assert.equal(fin.cashFlow.capitalContributions, 10);
  assert.equal(fin.cashFlow.debtInflows, 12);
  assertCashFlowReconciles(fin, "founder funding");
  assert.equal(computeBalanceSheet(s).liabilities.ownerLoansPayable, 12);
  assert.equal(computeBalanceSheet(s).reconciles, true);
});
