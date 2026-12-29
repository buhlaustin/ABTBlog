import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  classifyLedgerEntry,
  computeAuthoritativeFinancials,
  computeBalanceSheet,
  incomeStatementExpenseLines,
  incomeStatementRevenueLines,
  ledgerCashAt,
  balanceSheetReconciles,
  generateFinancialReport,
  formatFinancialReportText,
  financialReportPeriodLabel,
  filmProfitabilityBreakdown,
} from "../work/studio-empire/corporate.js";
import { repairClosedAnnualReports } from "../work/studio-empire/archives.js";
import { studioValuation } from "../work/studio-empire/production.js";
import { syncIpPortfolio } from "../work/studio-empire/ip.js";
import {
  closedYearFinancials,
  fiscalYearBounds,
  formatClosedAnnualReportText,
  formatYoYChange,
  office,
  reconciledClosedYearValues,
  resetAnnualReportView,
  setAnnualReportTab,
  setAnnualReportYear,
} from "../work/studio-empire/empire-ui.js";
import { money } from "../work/studio-empire/currency.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) =>
    "<table data-cols=\"" + h + "\">" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</table>",
  btn: (l, a, id = "") => "<button data-action=" + a + " data-id=" + id + ">" + l + "</button>",
  form: (_a, b, l) => "<form>" + b + l + "</form>",
  field: (l) => "<label>" + l + "</label>",
  select: (l) => "<label>" + l + "</label>",
  esc: (x) => String(x ?? ""),
  money,
  filmLink: (f) => f.title,
};

function fresh(seed = 4242) {
  return create(
    { studio: "Ledger Pictures", producer: "Austin", year: 2022, level: 2, cash: 250000, mode: "Sandbox" },
    seed,
  );
}

function record(s, type, amount, filmId = 0) {
  s.ledger.push([s.week || 0, type, amount, filmId]);
  s.cash += amount;
  return s;
}

function closeYears(s, years) {
  for (let i = 0; i < years; i++) s = command(s, "advance", { weeks: 52 });
  return s;
}

test("IP Marketplace buyouts classify as investing cash flow, never Production & Talent Costs", () => {
  const buyout = classifyLedgerEntry("IP · Star Wars", -10_000_000);
  assert.equal(buyout.section, "investing");
  assert.equal(buyout.bucket, "acquisitionsAndCapex");

  const upgrade = classifyLedgerEntry("IP upgrade · Star Wars (SharedUniverse)", -2500);
  assert.equal(upgrade.section, "investing");

  const catalog = classifyLedgerEntry("IP Acquisition · Indie Comics Catalog", -4500);
  assert.equal(catalog.section, "investing");

  const sale = classifyLedgerEntry("Franchise sale", 1800);
  assert.equal(sale.section, "investing");
  assert.equal(sale.bucket, "divestitures");

  const realEstate = classifyLedgerEntry("Real estate · Purchase Burbank Lot", -8200);
  assert.equal(realEstate.section, "investing");

  const filmRights = classifyLedgerEntry("Rights", -400);
  assert.equal(filmRights.section, "operatingExpense");
  assert.equal(filmRights.bucket, "production");

  let s = fresh(8801);
  s = command(s, "advance", { weeks: 2 });
  record(s, "IP · Star Wars", -10_000_000);
  record(s, "Theatrical", 2200);
  record(s, "Photography", -300);
  const fin = computeAuthoritativeFinancials(s, { period: "lifetime", scope: "consolidated" });
  assert.equal(fin.cashFlow.investingCashFlow, -10_000_000);
  assert.ok(fin.incomeStatement.productionCosts < 10_000_000, "IP buyout must not land in Production & Talent Costs");
  assert.ok(fin.incomeStatement.totalExpenses < 10_000_000, "IP buyout must stay out of operating expenses");
  assert.ok(!incomeStatementExpenseLines(fin.incomeStatement).some((row) => row.label === "Production & Talent Costs" && row.amount >= 10_000_000));
});

test("Streaming Subscriptions, Third-Party Licensing, and Streaming Platform Costs are separate income-statement lines", () => {
  let s = fresh(8802);
  s = command(s, "advance", { weeks: 3 });
  record(s, "Subscriptions", 2400);
  record(s, "Streaming advertising", 150);
  record(s, "Streaming", 900);
  record(s, "TV License Upfront · Night Desk S1 (North)", 400);
  record(s, "Streaming operations", -938);
  record(s, "Photography", -120);

  const fin = computeAuthoritativeFinancials(s, { period: "lifetime", scope: "consolidated" });
  assert.equal(fin.incomeStatement.streamingSubscriptionsRevenue, 2550);
  assert.equal(fin.incomeStatement.thirdPartyLicensingRevenue, 900);
  assert.equal(fin.incomeStatement.televisionRevenue, 400);
  assert.equal(fin.incomeStatement.streamingLicensingRevenue, 3450);
  assert.equal(fin.incomeStatement.streamingPlatformCosts, 938);
  assert.equal(fin.incomeStatement.productionCosts, 120);

  const revLines = incomeStatementRevenueLines(fin.incomeStatement);
  const expLines = incomeStatementExpenseLines(fin.incomeStatement);
  assert.equal(revLines.find((r) => r.label === "Streaming Subscriptions").amount, 2550);
  assert.equal(revLines.find((r) => r.label === "Third-Party Licensing").amount, 900);
  assert.equal(revLines.find((r) => r.label === "Television").amount, 400);
  assert.equal(expLines.find((r) => r.label === "Streaming Platform Costs").amount, 938);
  assert.equal(
    revLines.reduce((n, r) => n + r.amount, 0),
    fin.incomeStatement.totalRevenue,
  );
  assert.equal(
    expLines.reduce((n, r) => n + r.amount, 0),
    fin.incomeStatement.totalExpenses,
  );
});

test("closed-year scorecard, income statement, and cash flow reconcile, and closing cash chains forward", () => {
  let s = fresh(8803);
  s = command(s, "advance", { weeks: 4 });
  record(s, "Theatrical", 5000);
  record(s, "IP · Star Wars", -8000);
  record(s, "Credit draw", 2000);
  s.debt = (s.debt || 0) + 2000;
  s.drawn = (s.drawn || 0) + 2000;
  s = closeYears(s, 1);

  s = command(s, "advance", { weeks: 3 });
  record(s, "Subscriptions", 1600);
  record(s, "Streaming operations", -400);
  record(s, "Real estate · Purchase Studio Lot", -1200);
  s = closeYears(s, 1);

  s = command(s, "advance", { weeks: 2 });
  record(s, "Theatrical", 3100);
  s = closeYears(s, 1);

  assert.equal(s.empire.reports.length, 3);

  let prevClosing = ledgerCashAt(s, 0);
  for (const report of s.empire.reports) {
    const fin = closedYearFinancials(s, report);
    const values = reconciledClosedYearValues(s, report);
    const bounds = fiscalYearBounds(s, report.year);
    const auth = computeAuthoritativeFinancials(s, {
      afterWeek: bounds.afterWeek,
      endWeek: bounds.endWeek,
      scope: "consolidated",
    });

    assert.equal(values.Revenue, fin.incomeStatement.totalRevenue, "FY " + report.year + " scorecard revenue");
    assert.equal(values.Expenses, fin.incomeStatement.totalExpenses, "FY " + report.year + " scorecard expenses");
    assert.equal(values.Profit, fin.incomeStatement.netOperatingIncome, "FY " + report.year + " scorecard profit");
    assert.equal(values.Cash, fin.cashFlow.closingCash, "FY " + report.year + " scorecard cash");
    assert.equal(values["Financing cash flow"], fin.cashFlow.financingCashFlow);
    assert.equal(values["Investing cash flow"], fin.cashFlow.investingCashFlow);
    assert.equal(fin.incomeStatement.totalRevenue, auth.incomeStatement.totalRevenue);
    assert.equal(fin.cashFlow.openingCash, prevClosing, "FY " + report.year + " opening cash continues prior close");
    prevClosing = fin.cashFlow.closingCash;

    const exportText = formatClosedAnnualReportText(s, report.year, money);
    assert.match(exportText, /KEY RESULTS/);
    assert.ok(exportText.includes(money(fin.incomeStatement.totalRevenue)));
    assert.ok(exportText.includes(money(fin.incomeStatement.totalExpenses * -1)) || exportText.includes(money(-fin.incomeStatement.totalExpenses)));
    assert.ok(exportText.includes("Closing Cash"));
  }

  const fy22 = closedYearFinancials(s, s.empire.reports[0]);
  const fy23 = closedYearFinancials(s, s.empire.reports[1]);
  assert.equal(fy22.cashFlow.closingCash, fy23.cashFlow.openingCash);
  assert.equal(fy22.incomeStatement.productionCosts < 8000, true, "Star Wars buyout must stay out of production costs");
  assert.equal(fy22.cashFlow.investingCashFlow <= -8000, true);
});

test("closed-year balance sheet snapshots stay frozen and reconcile assets to liabilities plus equity", () => {
  let s = fresh(8804);
  s = closeYears(s, 1);
  const fy22Snap = structuredClone(s.empire.reports[0].financials.balanceSheet);
  assert.equal(fy22Snap.historicalBreakdownRecorded, true);
  assert.equal(balanceSheetReconciles(fy22Snap), true);
  assert.equal(fy22Snap.assets.total, fy22Snap.liabilities.total + fy22Snap.equity.netWorth);
  const liveAtClose = computeBalanceSheet(s);
  const flows = liveAtClose.ledger;
  assert.equal(
    fy22Snap.equity.retainedEarnings,
    Math.round((flows.operating || 0) + (flows.grantsAndCrowdfunding || 0)) - Math.round(flows.dividends || 0),
    "Retained earnings must be cumulative operating profit minus dividends",
  );
  assert.equal(
    (fy22Snap.equity.founderContributedCapital || 0) +
      (fy22Snap.equity.paidInCapital || 0) +
      (fy22Snap.equity.treasuryAdjustments || 0) +
      (fy22Snap.equity.retainedEarnings || 0) +
      (fy22Snap.equity.assetValuationSurplus || 0) +
      (fy22Snap.equity.cashAdjustments || 0),
    fy22Snap.equity.netWorth,
  );
  assert.ok(fy22Snap.assets.wip != null);
  assert.ok(fy22Snap.assets.libraryAndIp != null);
  assert.ok(fy22Snap.liabilities.debt != null);

  s = command(s, "advance", { weeks: 8 });
  record(s, "Theatrical", 9000);
  const live = computeBalanceSheet(s);
  s = closeYears(s, 1);

  const fy22 = closedYearFinancials(s, s.empire.reports[0]);
  const fy23 = closedYearFinancials(s, s.empire.reports[1]);
  assert.equal(fy22.balanceSheet.assets.total, fy22Snap.assets.total);
  assert.equal(fy22.balanceSheet.equity.netWorth, fy22Snap.equity.netWorth);
  assert.notEqual(fy22.balanceSheet.assets.total, live.assets.total);
  assert.equal(balanceSheetReconciles(fy23.balanceSheet), true);
  assert.equal(fy23.balanceSheet.assets.cash, fy23.cashFlow.closingCash);

  resetAnnualReportView();
  setAnnualReportYear(2022);
  setAnnualReportTab("financials");
  const html = office(s, helpers).views[3]();
  assert.match(html, /Work-in-Progress/);
  assert.match(html, /Film Library & IP/);
  assert.match(html, /Studio Infrastructure/);
  assert.match(html, /Reputation Goodwill/);
  assert.match(html, /Debt & Credit Line/);
  assert.ok(html.includes(money(fy22Snap.assets.total)));
  if (fy22Snap.assets.total !== live.assets.total) {
    assert.ok(html.includes(money(fy22Snap.assets.total)));
  }
  resetAnnualReportView();
});

test("legacy closed-year reports reconstruct from the ledger and never stamp live totals onto past years", () => {
  let s = fresh(8805);
  s = closeYears(s, 2);
  s = command(s, "advance", { weeks: 10 });
  record(s, "Theatrical", 4400);
  const live = computeBalanceSheet(s);

  for (const report of s.empire.reports) {
    report.values.Revenue = 1;
    report.values.Expenses = 431580;
    report.values.Profit = 5847000;
    report.values.Cash = 11975000;
    report.values["Financing cash flow"] = 0;
    delete report.financials;
  }

  const repaired = migrate(JSON.parse(JSON.stringify(s)));
  repairClosedAnnualReports(repaired);

  for (const report of repaired.empire.reports) {
    const fin = closedYearFinancials(repaired, report);
    const values = reconciledClosedYearValues(repaired, report);
    assert.equal(values.Revenue, fin.incomeStatement.totalRevenue);
    assert.equal(values.Expenses, fin.incomeStatement.totalExpenses);
    assert.equal(values.Profit, fin.incomeStatement.netOperatingIncome);
    assert.equal(values.Cash, fin.cashFlow.closingCash);
    assert.equal(fin.balanceSheet.assets.cash, fin.cashFlow.closingCash);
    assert.equal(fin.balanceSheet.historicalBreakdownRecorded, false);
    assert.equal(fin.balanceSheet.assets.total, null);
    assert.notEqual(fin.balanceSheet.assets.cash, live.assets.cash);
    assert.match(fin.balanceSheet.note, /not recorded/i);

    const exportText = formatClosedAnnualReportText(repaired, report.year, money);
    assert.match(exportText, /Not recorded at year-end/);
    assert.doesNotMatch(exportText, new RegExp("Total Assets: +" + money(live.assets.total).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("YoY percent formatting appears on prior-year comparisons when prior is greater than zero", () => {
  assert.equal(formatYoYChange(2158, 5725), " (-62.3%)");
  assert.equal(formatYoYChange(120, 100), " (+20.0%)");
  assert.equal(formatYoYChange(50, 0), "");
  assert.equal(formatYoYChange(50, -10), "");

  let s = fresh(8806);
  s = command(s, "advance", { weeks: 2 });
  record(s, "Theatrical", 5725);
  s = closeYears(s, 1);
  s = command(s, "advance", { weeks: 2 });
  record(s, "Theatrical", 2158);
  s = closeYears(s, 1);

  const exportText = formatClosedAnnualReportText(s, 2023, money);
  assert.match(exportText, /Prior:/);
  assert.match(exportText, /\(-?\d+\.\d%\)|\(\+\d+\.\d%\)|\(-\d+\.\d%\)/);
  const fy23 = closedYearFinancials(s, s.empire.reports[1]);
  const fy22 = closedYearFinancials(s, s.empire.reports[0]);
  if (fy22.incomeStatement.totalRevenue > 0) {
    assert.ok(exportText.includes(formatYoYChange(fy23.incomeStatement.totalRevenue, fy22.incomeStatement.totalRevenue).trim()));
  }
});

test("live financial report export uses trailing-window labels and film receipts", () => {
  assert.equal(financialReportPeriodLabel("Annual"), "Trailing 52 Weeks (LTM)");
  assert.equal(financialReportPeriodLabel("Quarterly"), "Trailing 13 Weeks");
  assert.equal(financialReportPeriodLabel("All-Time"), "All-Time");

  let s = fresh(8807);
  s = command(s, "advance", { weeks: 6 });
  s.films.push({
    id: 9901,
    title: "Harbor Afterlife",
    release: s.week,
    stage: "Library",
    strategy: "Theatrical",
    series: false,
    original: false,
    dom: 1200,
    int: 800,
    revenue: 3400,
    cost: 900,
  });

  const annual = generateFinancialReport(s, "Annual");
  const quarterly = generateFinancialReport(s, "Quarterly");
  const annualTxt = formatFinancialReportText(annual);
  const quarterlyTxt = formatFinancialReportText(quarterly);

  assert.equal(annual.branding.period, "Annual");
  assert.equal(annual.branding.periodLabel, "Trailing 52 Weeks (LTM)");
  assert.match(annualTxt, /TRAILING 52 WEEKS \(LTM\) EXECUTIVE FINANCIAL REPORT/);
  assert.match(annualTxt, /INCOME STATEMENT \(Trailing 52 Weeks \(LTM\)\)/);
  assert.match(annualTxt, /CASH FLOW SUMMARY \(Trailing 52 Weeks \(LTM\)\)/);
  assert.doesNotMatch(annualTxt, /ANNUAL EXECUTIVE FINANCIAL REPORT/);
  assert.doesNotMatch(annualTxt, /INCOME STATEMENT \(Annual\)/);

  assert.equal(quarterly.branding.periodLabel, "Trailing 13 Weeks");
  assert.match(quarterlyTxt, /TRAILING 13 WEEKS EXECUTIVE FINANCIAL REPORT/);
  assert.match(quarterlyTxt, /INCOME STATEMENT \(Trailing 13 Weeks\)/);
  assert.doesNotMatch(quarterlyTxt, /QUARTERLY EXECUTIVE FINANCIAL REPORT/);

  assert.match(annualTxt, /TOP PERFORMING FILMS/);
  assert.match(annualTxt, /Harbor Afterlife/);
  assert.match(annualTxt, /WW Gross: /);
  assert.match(annualTxt, /Theatrical Net: /);
  assert.match(annualTxt, /Post-Theatrical: /);
  assert.match(annualTxt, /Lifetime Net: /);
  const film = annual.topFilms.find((f) => f.title === "Harbor Afterlife");
  assert.ok(film);
  assert.ok(annualTxt.includes("Lifetime Net: " + money(film.lifetimeNet ?? film.net)));
});

test("buying a $10B IP for cash leaves equity unchanged, and later appreciation lands in Asset Valuation Surplus", () => {
  let s = migrate(
    create(
      {
        studio: "Ledger Pictures",
        producer: "Austin",
        year: 2026,
        level: 1,
        cash: 80_000_000,
        mode: "Sandbox",
        unlimited: true,
        timeline: "historical",
        accept: true,
      },
      8810,
    ),
  );
  const star = (s.empire?.ips || []).find((x) => x.title === "Star Wars");
  assert.ok(star, "Star Wars is listed in the historical marketplace");

  const before = computeBalanceSheet(s);
  s = command(s, "secure", { id: star.id, term: "Purchase" });
  const owned = s.empire.ips.find((x) => x.title === "Star Wars");
  const price = owned.paid || owned.price;
  assert.ok(price >= 8_000_000, "Star Wars purchase is a mega-IP deal, got " + price);

  const purchased = computeBalanceSheet(s);
  const ipDelta = purchased.assets.libraryAndIp - before.assets.libraryAndIp;
  assert.equal(purchased.ledger.investing, (before.ledger.investing || 0) - price);
  assert.equal(purchased.assets.cash, before.assets.cash - price);
  assert.ok(ipDelta >= price, "purchased Star Wars is carried on the books at least at cost");
  assert.equal(purchased.equity.retainedEarnings, before.equity.retainedEarnings);
  assert.equal(
    purchased.equity.assetValuationSurplus,
    before.equity.assetValuationSurplus + ipDelta - price,
  );
  assert.equal(purchased.equity.netWorth, before.equity.netWorth + ipDelta - price);
  assert.equal(purchased.reconciles, true);

  const portfolio = syncIpPortfolio(s);
  const franchise = portfolio.entries.find((e) => e.title === "Star Wars");
  assert.ok(franchise, "purchased Star Wars is on the IP books");
  const targetValue = Math.max(studioValuation(s).ip, price) + 5_000_000;
  franchise.acquisitionCost = Math.max(franchise.acquisitionCost || 0, targetValue);
  franchise.recognition = Math.max(franchise.recognition || 0, 99);
  const appreciated = computeBalanceSheet(s);
  const appreciation = appreciated.assets.libraryAndIp - purchased.assets.libraryAndIp;
  assert.ok(appreciation > 0, "Star Wars carrying value can rise after purchase");
  assert.equal(appreciated.equity.retainedEarnings, purchased.equity.retainedEarnings);
  assert.equal(
    appreciated.equity.assetValuationSurplus,
    purchased.equity.assetValuationSurplus + appreciation,
  );
  assert.equal(appreciated.equity.netWorth, purchased.equity.netWorth + appreciation);
  assert.equal(appreciated.reconciles, true);
});

test("streaming film losses count in Losses and profitability lines split theatrical from post-theatrical", () => {
  let s = fresh(8808);
  s = closeYears(s, 1);
  s.films.push({
    id: 7701,
    title: "GTA Stream",
    release: 20,
    stage: "Library",
    strategy: "Streaming",
    original: true,
    series: false,
    dom: 0,
    int: 0,
    revenue: 4200,
    cost: 6100,
    signups: 180000,
    theatricalReceipts: 0,
    postTheatricalReceipts: 4200,
    contracts: [],
    weekly: [],
  });
  s.films.push({
    id: 7702,
    title: "Harbor Rebound",
    release: 24,
    stage: "Library",
    strategy: "Theatrical",
    original: false,
    series: false,
    dom: 3000,
    int: 2000,
    revenue: 5100,
    cost: 4800,
    theatricalReceipts: 2100,
    postTheatricalReceipts: 3000,
    contracts: [],
    weekly: [],
  });

  const report = s.empire.reports[0];
  const values = reconciledClosedYearValues(s, report);
  assert.ok(values.Losses >= 1, "streaming original losses must count in Losses");
  assert.equal(values["Attributed streaming signups"], undefined);
  assert.equal(values["Attributed Novux+ signups"], undefined);

  const gta = filmProfitabilityBreakdown(s, s.films.find((f) => f.title === "GTA Stream"));
  assert.equal(gta.lifetimeNet, 4200 - 6100);
  assert.equal(gta.postTheatricalReceipts, 4200);
  assert.equal(gta.theatricalReceipts, 0);

  const rebound = filmProfitabilityBreakdown(s, s.films.find((f) => f.title === "Harbor Rebound"));
  assert.equal(rebound.theatricalReceipts, 2100);
  assert.equal(rebound.postTheatricalReceipts, 3000);
  assert.equal(rebound.lifetimeNet, 5100 - 4800);
  assert.ok(rebound.theatricalNet < 0, "theatrical net can be negative while lifetime net is positive");

  const exportText = formatClosedAnnualReportText(s, report.year, money);
  assert.match(exportText, /Losses:/);
  assert.doesNotMatch(exportText, /Attributed Novux\+ signups/);
  assert.doesNotMatch(exportText, /Subscribers:/);
  assert.doesNotMatch(exportText, /Streaming Subscriptions:/);
  assert.doesNotMatch(exportText, /Streaming Platform Costs:/);
  assert.match(exportText, /Third-Party Licensing:/);
  assert.match(exportText, /Harbor Rebound/);
  assert.match(exportText, /Post-Theatrical:/);
  assert.match(exportText, /Lifetime Net:/);
  assert.doesNotMatch(exportText, /Theatrical losses:/);
});
