import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  computeAuthoritativeFinancials,
  computeBalanceSheet,
  generateFinancialReport,
} from "../work/studio-empire/corporate.js";
import {
  office,
  resetAnnualReportView,
  setAnnualReportYear,
  setAnnualReportTab,
  formatClosedAnnualReportText,
  slateHighlightsForWindow,
  currentFiscalYearBounds,
  fiscalYearBounds,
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
    { studio: "Annual Pictures", producer: "Austin", year: 2026, level: 2, cash: 250000, mode: "Sandbox" },
    seed,
  );
}

function advanceYears(s, years) {
  for (let i = 0; i < years; i++) {
    s = command(s, "advance", { weeks: 52 });
  }
  return s;
}

function stubFilm(id, title, release, gross) {
  return {
    id,
    title,
    release,
    stage: "Library",
    strategy: "Theatrical",
    series: false,
    original: false,
    dom: gross,
    int: Math.round(gross * 0.4),
    revenue: Math.round(gross * 0.5),
    cost: Math.round(gross * 0.2),
  };
}

function reportsView(s) {
  return office(s, helpers).views[3]();
}

test("closed FY reports render as a year index instead of stacked full reports", () => {
  resetAnnualReportView();
  let s = fresh(7101);
  s = advanceYears(s, 2);
  assert.ok(s.empire.reports.length >= 2, "two closed fiscal years");
  s.empire.reports[0].values.Subscribers = 4500223;
  s.empire.reports[0].values.Growth = 4446000;
  s.empire.reports[0].values.Cancellations = 1363722;

  const indexHtml = reportsView(s);
  assert.match(indexHtml, /Executive Annual Reports/);
  assert.match(indexHtml, /View Report/);
  assert.match(indexHtml, /FY 2026/);
  assert.match(indexHtml, /FY 2027/);
  assert.doesNotMatch(indexHtml, /Financial &amp; Goal Scorecard/);
  assert.doesNotMatch(indexHtml, /FY 2026 · Annual Pictures Executive Annual Report/);
  assert.doesNotMatch(indexHtml, /FY 2027 · Annual Pictures Executive Annual Report/);
  assert.match(indexHtml, /Live YTD/);
  assert.match(indexHtml, /Income Statement \(Trailing 52 Weeks\)/);
  assert.match(indexHtml, /Balance Sheet &amp; Cash Flow Snapshot/);
});

test("selecting a closed year opens a focused report with formatted numbers, full financials, and copyable export", () => {
  resetAnnualReportView();
  let s = fresh(7102);
  s = advanceYears(s, 2);
  s.empire.reports[0].values.Subscribers = 4500223;
  s.empire.reports[0].values.Growth = 4446000;
  s.empire.reports[0].values.Cancellations = 1363722;

  setAnnualReportYear(2026);
  setAnnualReportTab("scorecard");
  const scorecardHtml = reportsView(s);
  assert.match(scorecardHtml, /← Back to Annual Reports/);
  assert.match(scorecardHtml, /FY 2026 · Annual Pictures Executive Annual Report/);
  assert.doesNotMatch(scorecardHtml, /FY 2027 · Annual Pictures Executive Annual Report/);
  assert.doesNotMatch(scorecardHtml, /Live YTD/);
  assert.match(scorecardHtml, /Executive Scorecard & Commentary/);
  assert.match(scorecardHtml, /Full Annual Financial Statement/);
  assert.match(scorecardHtml, /Copy \/ Export Report/);
  assert.match(scorecardHtml, /4,500,223/);
  assert.match(scorecardHtml, /4,446,000/);
  assert.match(scorecardHtml, /1,363,722/);
  assert.doesNotMatch(scorecardHtml, />4500223</);
  assert.doesNotMatch(scorecardHtml, /:4500223/);

  setAnnualReportTab("financials");
  const finHtml = reportsView(s);
  const closed = computeAuthoritativeFinancials(s, { afterWeek: 0, endWeek: 52, scope: "consolidated" });
  assert.match(finHtml, /Income Statement \(FY 2026\)/);
  assert.match(finHtml, /Balance Sheet &amp; Cash Flow Snapshot/);
  assert.match(finHtml, /Theatrical Rentals/);
  assert.match(finHtml, /Opening Cash/);
  assert.match(finHtml, /Closing Cash/);
  assert.ok(finHtml.includes(money(closed.incomeStatement.totalRevenue)));
  assert.ok(finHtml.includes(money(s.empire.reports[0].financials.balanceSheet.assets.total)));

  const exportText = formatClosedAnnualReportText(s, 2026, money);
  assert.match(exportText, /FY 2026 EXECUTIVE ANNUAL REPORT/);
  assert.match(exportText, /INCOME STATEMENT \(FY 2026\)/);
  assert.match(exportText, /BALANCE SHEET & CASH FLOW SNAPSHOT/);
  assert.match(exportText, /TOTAL REVENUE/);
  assert.match(exportText, /SLATE PERFORMANCE HIGHLIGHTS/);
  assert.match(exportText, /4,500,223/);
  assert.match(finHtml, /Plain-Text Export \/ Copy Source/);
  assert.ok(finHtml.includes("INCOME STATEMENT (FY 2026)"));
  resetAnnualReportView();
});

test("Slate Performance Highlights lists only films released in that report fiscal year", () => {
  resetAnnualReportView();
  let s = fresh(7103);
  s = advanceYears(s, 2);
  s = command(s, "advance", { weeks: 20 });
  s.films = [
    stubFilm(9001, "Harbor Lights FY26", 20, 90000),
    stubFilm(9002, "Night Desk FY27", 70, 80000),
    stubFilm(9003, "Current Slate FY28", 120, 70000),
    stubFilm(9004, "All-Time Smash FY26", 24, 120000),
  ];

  const ytd = currentFiscalYearBounds(s);
  assert.equal(ytd.year, 2028);
  const ytdTitles = slateHighlightsForWindow(s, ytd.afterWeek, ytd.endWeek).map((f) => f.title);
  assert.deepEqual(ytdTitles, ["Current Slate FY28"]);

  const fy26 = fiscalYearBounds(s, 2026);
  const fy26Titles = slateHighlightsForWindow(s, fy26.afterWeek, fy26.endWeek).map((f) => f.title);
  assert.deepEqual(fy26Titles, ["All-Time Smash FY26", "Harbor Lights FY26"]);

  const fy27 = fiscalYearBounds(s, 2027);
  const fy27Titles = slateHighlightsForWindow(s, fy27.afterWeek, fy27.endWeek).map((f) => f.title);
  assert.deepEqual(fy27Titles, ["Night Desk FY27"]);

  const indexHtml = reportsView(s);
  assert.match(indexHtml, /Current Slate FY28/);
  assert.doesNotMatch(indexHtml, /Harbor Lights FY26/);
  assert.doesNotMatch(indexHtml, /Night Desk FY27/);
  assert.doesNotMatch(indexHtml, /All-Time Smash FY26/);

  setAnnualReportYear(2026);
  setAnnualReportTab("slate");
  const fy26Html = reportsView(s);
  assert.match(fy26Html, /Harbor Lights FY26/);
  assert.match(fy26Html, /All-Time Smash FY26/);
  assert.doesNotMatch(fy26Html, /Night Desk FY27/);
  assert.doesNotMatch(fy26Html, /Current Slate FY28/);

  setAnnualReportYear(2027);
  setAnnualReportTab("slate");
  const fy27Html = reportsView(s);
  assert.match(fy27Html, /Night Desk FY27/);
  assert.doesNotMatch(fy27Html, /Harbor Lights FY26/);
  assert.doesNotMatch(fy27Html, /Current Slate FY28/);

  const exportText = formatClosedAnnualReportText(s, 2027, money);
  assert.match(exportText, /Night Desk FY27/);
  assert.doesNotMatch(exportText, /Harbor Lights FY26/);
  resetAnnualReportView();
});

test("empty slate years show a fiscal-year empty state", () => {
  resetAnnualReportView();
  let s = fresh(7104);
  s = advanceYears(s, 1);
  s.films = [stubFilm(9101, "Later Hit", 80, 50000)];
  setAnnualReportYear(2026);
  setAnnualReportTab("slate");
  const html = reportsView(s);
  assert.match(html, /No theatrical or streaming releases in FY 2026/);
  assert.doesNotMatch(html, /Later Hit/);
  resetAnnualReportView();
});

test("YTD financial statement calculations stay aligned with the live annual ledger", () => {
  resetAnnualReportView();
  let s = fresh(7105);
  s = command(s, "advance", { weeks: 20 });
  s.ledger.push([s.week, "Theatrical", 8400, 0]);
  s.cash += 8400;
  s.ledger.push([s.week, "Credit draw", 3100, 0]);
  s.cash += 3100;
  s.debt = (s.debt || 0) + 3100;

  const liveRep = generateFinancialReport(s, "Annual");
  const auth = computeAuthoritativeFinancials(s, { period: "trailing_52w", scope: "consolidated" });
  const bs = computeBalanceSheet(s);
  assert.equal(liveRep.incomeStatement.totalRevenue, auth.incomeStatement.totalRevenue);
  assert.equal(liveRep.incomeStatement.totalExpenses, auth.incomeStatement.totalExpenses);
  assert.equal(liveRep.incomeStatement.netOperatingIncome, auth.incomeStatement.netOperatingIncome);
  assert.equal(liveRep.cashFlow.closingCash ?? liveRep.cashFlow.endingCash, auth.cashFlow.closingCash ?? auth.cashFlow.endingCash);
  assert.equal(liveRep.balanceSheet.assets.total, bs.assets.total);
  assert.equal(liveRep.incomeStatement.totalRevenue, 8400, "debt draws stay out of YTD operating revenue");

  const html = reportsView(s);
  assert.match(html, /YTD Revenue:/);
  assert.ok(html.includes(money(liveRep.incomeStatement.totalRevenue)));
  assert.ok(html.includes(money(liveRep.incomeStatement.totalExpenses)));
  assert.ok(html.includes(money(liveRep.incomeStatement.netOperatingIncome)));
  assert.ok(html.includes(money(liveRep.cashFlow.closingCash ?? liveRep.cashFlow.endingCash)));
  assert.ok(html.includes(money(bs.assets.total)));
  assert.ok(html.includes(money(bs.equity.netWorth)));
  assert.match(html, /Income Statement \(Trailing 52 Weeks\)/);
  assert.match(html, /Balance Sheet &amp; Cash Flow Snapshot/);
  resetAnnualReportView();
});
