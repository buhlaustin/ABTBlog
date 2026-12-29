import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  classifyLedgerEntry,
  computeAuthoritativeFinancials,
  formatFinancialReportText,
  generateFinancialReport,
  incomeStatementExpenseLines,
  incomeStatementRevenueLines,
  streamingServiceInPeriod,
  STREAMING_SIGNUPS_KEY,
  LEGACY_STREAMING_SIGNUPS_KEY,
} from "../work/studio-empire/corporate.js";
import { streamingPnL } from "../work/studio-empire/streaming-licenses.js";
import { financialReportModal } from "../work/studio-empire/corporate-ui.js";
import {
  formatClosedAnnualReportText,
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

const launch = {
  title: "Harbor Play",
  price: 11,
  wait: 0,
  territories: 1,
  marketing: 80,
  content: 40,
  initial: "All",
};

function sandbox(seed = 4242, extra = {}) {
  return create(
    {
      studio: "Report Pictures",
      producer: "Austin",
      year: extra.year ?? 2018,
      level: 2,
      cash: 500000,
      mode: "Sandbox",
      unlimited: true,
      openStreaming: true,
      ...extra,
    },
    seed,
  );
}

function closeYears(s, years) {
  for (let i = 0; i < years; i++) s = command(s, "advance", { weeks: 52 });
  return s;
}

function record(s, type, amount, filmId = 0) {
  s.ledger.push([s.week || 0, type, amount, filmId]);
  s.cash += amount;
  return s;
}

function reportsView(s) {
  return office(s, helpers).views[3]();
}

function assertLinesReconcile(inc, opts, label) {
  const rev = incomeStatementRevenueLines(inc, opts);
  const exp = incomeStatementExpenseLines(inc, opts);
  assert.equal(
    rev.reduce((n, r) => n + r.amount, 0),
    inc.totalRevenue,
    label + " revenue lines must equal totalRevenue",
  );
  assert.equal(
    exp.reduce((n, r) => n + r.amount, 0),
    inc.totalExpenses,
    label + " expense lines must equal totalExpenses",
  );
}

test("studios without a streaming service omit service rows from annual, quarterly, and all-time reports", () => {
  resetAnnualReportView();
  let s = sandbox(6101);
  s = command(s, "advance", { weeks: 4 });
  record(s, "Theatrical", 8200);
  record(s, "Streaming", 1940);
  record(s, "Photography", -900);
  s = closeYears(s, 1);

  const report = s.empire.reports[0];
  const values = reconciledClosedYearValues(s, report);
  assert.equal(values.Subscribers, undefined);
  assert.equal(values[STREAMING_SIGNUPS_KEY], undefined);
  assert.equal(values[LEGACY_STREAMING_SIGNUPS_KEY], undefined);

  const exportText = formatClosedAnnualReportText(s, report.year, money);
  assert.doesNotMatch(exportText, /Novux\+/);
  assert.doesNotMatch(exportText, /Subscribers:/);
  assert.doesNotMatch(exportText, /Attributed .* signups/);
  assert.doesNotMatch(exportText, /Streaming Subscriptions:/);
  assert.doesNotMatch(exportText, /Streaming Platform Costs:/);
  assert.match(exportText, /Third-Party Licensing:/);
  assert.ok(exportText.includes(money(report.values.Revenue ?? values.Revenue)));

  const fin = computeAuthoritativeFinancials(s, { afterWeek: 0, endWeek: 52, scope: "consolidated" });
  const opts = { streamingServiceInPeriod: false };
  assert.equal(incomeStatementRevenueLines(fin.incomeStatement, opts).some((r) => r.label === "Streaming Subscriptions"), false);
  assert.equal(incomeStatementExpenseLines(fin.incomeStatement, opts).some((r) => r.label === "Streaming Platform Costs"), false);
  assert.equal(incomeStatementRevenueLines(fin.incomeStatement, opts).some((r) => r.label === "Third-Party Licensing"), true);
  assertLinesReconcile(fin.incomeStatement, opts, "closed year without service");

  setAnnualReportYear(report.year);
  setAnnualReportTab("scorecard");
  const scorecardHtml = reportsView(s);
  assert.doesNotMatch(scorecardHtml, /Subscribers:/);
  assert.doesNotMatch(scorecardHtml, /Novux\+/);
  assert.doesNotMatch(scorecardHtml, /Attributed .* signups/);

  setAnnualReportTab("financials");
  const finHtml = reportsView(s);
  assert.doesNotMatch(finHtml, /Streaming Subscriptions/);
  assert.doesNotMatch(finHtml, /Streaming Platform Costs/);
  assert.match(finHtml, /Third-Party Licensing/);

  setAnnualReportTab("slate");
  const slateHtml = reportsView(s);
  assert.doesNotMatch(slateHtml, /Signups \(memo\)/);

  for (const period of ["Quarterly", "Annual", "All-Time"]) {
    const live = generateFinancialReport(s, period);
    const text = formatFinancialReportText(live);
    assert.equal(live.streaming.inPeriod, false, period + " should have no service in period");
    assert.doesNotMatch(text, /Streaming Subscriptions:/);
    assert.doesNotMatch(text, /Streaming Platform Costs:/);
    assert.match(text, /Third-Party Licensing:/);
    const modal = financialReportModal(s, period, helpers);
    assert.doesNotMatch(modal, /Streaming Subscriptions/);
    assert.doesNotMatch(modal, /Streaming Platform Costs/);
    assert.doesNotMatch(modal, /Signups \(memo\)/);
    assertLinesReconcile(
      live.incomeStatement,
      { streamingServiceInPeriod: live.streaming.inPeriod },
      period + " without service",
    );
  }
  resetAnnualReportView();
});

test("an active service keeps zero-value streaming rows and uses the in-game service name", () => {
  resetAnnualReportView();
  let s = sandbox(6102);
  s.cash = Math.max(s.cash, 500000);
  s.rep = 70;
  s = command(s, "launch", launch);
  s = closeYears(s, 1);

  const report = s.empire.reports[0];
  const values = reconciledClosedYearValues(s, report);
  assert.equal(typeof values.Subscribers, "number");
  assert.equal(typeof values[STREAMING_SIGNUPS_KEY], "number");
  assert.equal(s.empire.service.name, "Harbor Play");

  const exportText = formatClosedAnnualReportText(s, report.year, money);
  assert.match(exportText, /Subscribers:/);
  assert.match(exportText, /Attributed Harbor Play signups:/);
  assert.doesNotMatch(exportText, /Novux\+/);
  assert.match(exportText, /Streaming Subscriptions:/);
  assert.match(exportText, /Streaming Platform Costs:/);
  assert.match(exportText, /Third-Party Licensing:/);

  const fin = computeAuthoritativeFinancials(s, { afterWeek: 0, endWeek: 52, scope: "consolidated" });
  const opts = { streamingServiceInPeriod: true };
  assert.equal(incomeStatementRevenueLines(fin.incomeStatement, opts).some((r) => r.label === "Streaming Subscriptions"), true);
  assert.equal(incomeStatementExpenseLines(fin.incomeStatement, opts).some((r) => r.label === "Streaming Platform Costs"), true);
  assertLinesReconcile(fin.incomeStatement, opts, "closed year with service");

  setAnnualReportYear(report.year);
  setAnnualReportTab("scorecard");
  const scorecardHtml = reportsView(s);
  assert.match(scorecardHtml, /Subscribers:/);
  assert.match(scorecardHtml, /Attributed Harbor Play signups/);
  assert.doesNotMatch(scorecardHtml, /Novux\+/);

  setAnnualReportTab("financials");
  const finHtml = reportsView(s);
  assert.match(finHtml, /Streaming Subscriptions/);
  assert.match(finHtml, /Streaming Platform Costs/);

  const live = generateFinancialReport(s, "Annual");
  assert.equal(live.streaming.inPeriod, true);
  assert.match(formatFinancialReportText(live), /Streaming Subscriptions:/);
  resetAnnualReportView();
});

test("a service launched after a closed year does not rewrite that year's report", () => {
  resetAnnualReportView();
  let s = sandbox(6103);
  s = closeYears(s, 1);
  const closedYear = s.empire.reports[0].year;
  const before = formatClosedAnnualReportText(s, closedYear, money);
  assert.doesNotMatch(before, /Subscribers:/);
  assert.doesNotMatch(before, /Streaming Subscriptions:/);

  s = command(s, "advance", { weeks: 8 });
  s.cash = Math.max(s.cash, 500000);
  s.rep = 70;
  s = command(s, "launch", { ...launch, title: "Later Play" });
  s = command(s, "advance", { weeks: 4 });

  const after = formatClosedAnnualReportText(s, closedYear, money);
  assert.doesNotMatch(after, /Subscribers:/);
  assert.doesNotMatch(after, /Attributed Later Play signups/);
  assert.doesNotMatch(after, /Streaming Subscriptions:/);
  assert.doesNotMatch(after, /Streaming Platform Costs:/);
  assert.match(after, /Third-Party Licensing:/);

  setAnnualReportYear(closedYear);
  setAnnualReportTab("financials");
  const html = reportsView(s);
  assert.doesNotMatch(html, /Streaming Subscriptions/);
  assert.doesNotMatch(html, /Streaming Platform Costs/);

  const live = generateFinancialReport(s, "Quarterly");
  assert.equal(live.streaming.inPeriod, true);
  assert.match(formatFinancialReportText(live), /Streaming Subscriptions:/);
  resetAnnualReportView();
});

test("old saves keep the legacy signup key and still compare across old and new snapshots", () => {
  resetAnnualReportView();
  let s = sandbox(6104);
  s.cash = Math.max(s.cash, 500000);
  s.rep = 70;
  s = command(s, "launch", launch);
  s = closeYears(s, 1);

  const first = s.empire.reports[0];
  const storedSignups = first.values[STREAMING_SIGNUPS_KEY] ?? first.values[LEGACY_STREAMING_SIGNUPS_KEY] ?? 0;
  delete first.values[STREAMING_SIGNUPS_KEY];
  first.values[LEGACY_STREAMING_SIGNUPS_KEY] = storedSignups;
  first.values.Subscribers = first.values.Subscribers ?? 0;

  const values = reconciledClosedYearValues(s, first);
  assert.equal(first.values[LEGACY_STREAMING_SIGNUPS_KEY], storedSignups, "legacy key stays on the save");
  assert.equal(values[STREAMING_SIGNUPS_KEY], storedSignups);
  assert.equal(values[LEGACY_STREAMING_SIGNUPS_KEY], undefined);

  const yearOne = formatClosedAnnualReportText(s, first.year, money);
  assert.match(yearOne, /Attributed Harbor Play signups:/);
  assert.doesNotMatch(yearOne, /Novux\+/);

  s = closeYears(s, 1);
  const second = s.empire.reports[1];
  assert.equal(typeof second.values[STREAMING_SIGNUPS_KEY], "number");
  const yearTwo = formatClosedAnnualReportText(s, second.year, money);
  assert.match(yearTwo, /Attributed Harbor Play signups:/);
  assert.match(yearTwo, /Prior:/);
  assert.doesNotMatch(yearTwo, /Novux\+/);

  setAnnualReportYear(second.year);
  setAnnualReportTab("scorecard");
  const html = reportsView(s);
  assert.match(html, /Attributed Harbor Play signups/);
  assert.doesNotMatch(html, /Novux\+/);
  resetAnnualReportView();
});

test("non-zero streaming amounts stay visible so displayed lines still sum to the totals", () => {
  let s = sandbox(6105);
  s = command(s, "advance", { weeks: 3 });
  record(s, "Subscriptions", 2400);
  record(s, "Streaming operations", -400);
  record(s, "Streaming", 500);

  const fin = computeAuthoritativeFinancials(s, { period: "lifetime", scope: "consolidated" });
  const opts = { streamingServiceInPeriod: false };
  const rev = incomeStatementRevenueLines(fin.incomeStatement, opts);
  const exp = incomeStatementExpenseLines(fin.incomeStatement, opts);
  assert.equal(rev.find((r) => r.label === "Streaming Subscriptions").amount, 2400);
  assert.equal(exp.find((r) => r.label === "Streaming Platform Costs").amount, 400);
  assert.equal(rev.find((r) => r.label === "Third-Party Licensing").amount, 500);
  assertLinesReconcile(fin.incomeStatement, opts, "non-zero streaming without a service object");

  const live = generateFinancialReport(s, "All-Time");
  const text = formatFinancialReportText(live);
  assert.match(text, /Streaming Subscriptions:/);
  assert.match(text, /Streaming Platform Costs:/);
  assert.match(text, /Third-Party Licensing:/);
});

test("outbound licensing with no service stays in Third-Party Licensing and does not create service rows", () => {
  resetAnnualReportView();
  let s = sandbox(6106);
  s = command(s, "advance", { weeks: 3 });
  record(s, "Streaming", 1800);
  record(s, "Exclusive streaming · Beam", 700);
  record(s, "Auto-License · Shared streaming · Hulu", 400);
  record(s, "Exclusive streaming royalties", 250);
  record(s, "Catalogue residuals", 90);

  assert.equal(classifyLedgerEntry("Streaming", 1800).bucket, "thirdPartyLicensing");
  assert.equal(classifyLedgerEntry("Exclusive streaming · Beam", 700).bucket, "thirdPartyLicensing");
  assert.equal(classifyLedgerEntry("Subscriptions", 50).bucket, "streamingSubscriptions");
  assert.equal(classifyLedgerEntry("Streaming advertising", 20).bucket, "streamingSubscriptions");

  const fin = computeAuthoritativeFinancials(s, { period: "lifetime", scope: "consolidated" });
  assert.equal(fin.incomeStatement.streamingSubscriptionsRevenue, 0);
  assert.equal(fin.incomeStatement.thirdPartyLicensingRevenue, 3240);
  assert.equal(streamingServiceInPeriod(s, -Infinity, s.week, null, fin.incomeStatement), false);

  const live = generateFinancialReport(s, "Annual");
  const text = formatFinancialReportText(live);
  assert.equal(live.streaming.inPeriod, false);
  assert.doesNotMatch(text, /Streaming Subscriptions:/);
  assert.match(text, /Third-Party Licensing: /);
  assert.ok(text.includes(money(3240)));
  assertLinesReconcile(fin.incomeStatement, { streamingServiceInPeriod: false }, "outbound licensing without service");

  s = closeYears(s, 1);
  const exportText = formatClosedAnnualReportText(s, s.empire.reports[0].year, money);
  assert.doesNotMatch(exportText, /Subscribers:/);
  assert.doesNotMatch(exportText, /Streaming Subscriptions:/);
  assert.match(exportText, /Third-Party Licensing:/);
  resetAnnualReportView();
});

test("outbound licensing beside an active service stays out of Streaming Subscriptions and service P&L", () => {
  let s = sandbox(6107);
  s.cash = Math.max(s.cash, 500000);
  s.rep = 70;
  s = command(s, "launch", launch);
  s = command(s, "advance", { weeks: 2 });
  record(s, "Subscriptions", 1200);
  record(s, "Streaming advertising", 80);
  record(s, "Streaming", 900);
  record(s, "Shared streaming · Hulu", 300);

  const fin = computeAuthoritativeFinancials(s, { period: "lifetime", scope: "consolidated" });
  assert.equal(fin.incomeStatement.streamingSubscriptionsRevenue, 1280);
  assert.equal(fin.incomeStatement.thirdPartyLicensingRevenue, 1200);
  const opts = { streamingServiceInPeriod: true };
  const rev = incomeStatementRevenueLines(fin.incomeStatement, opts);
  assert.equal(rev.find((r) => r.label === "Streaming Subscriptions").amount, 1280);
  assert.equal(rev.find((r) => r.label === "Third-Party Licensing").amount, 1200);
  assertLinesReconcile(fin.incomeStatement, opts, "service plus outbound licensing");

  const pnl = streamingPnL(s);
  assert.equal(pnl.subscriptions, 1200);
  assert.equal(pnl.ads, 80);
  assert.equal(pnl.revenue, 1280);

  const live = generateFinancialReport(s, "Quarterly");
  const text = formatFinancialReportText(live);
  assert.match(text, /Streaming Subscriptions:/);
  assert.match(text, /Third-Party Licensing:/);
  assert.ok(text.includes(money(1280)));
  assert.ok(text.includes(money(1200)));
});

test("old combined streaming snapshots rebuild from the ledger or use an honest fallback label", () => {
  let s = sandbox(6108);
  s = command(s, "advance", { weeks: 2 });
  record(s, "Subscriptions", 500);
  record(s, "Streaming advertising", 40);
  record(s, "Streaming", 260);
  const afterWeek = 0;
  const endWeek = s.week;
  const combinedOnly = {
    theatricalRevenue: 0,
    streamingLicensingRevenue: 800,
    catalogSubsidiaryRevenue: 0,
    facilityLeasingRevenue: 0,
    otherOperatingRevenue: 0,
    totalRevenue: 800,
  };

  const rebuilt = incomeStatementRevenueLines(combinedOnly, {
    s,
    afterWeek,
    endWeek,
    streamingServiceInPeriod: true,
  });
  assert.equal(rebuilt.find((r) => r.label === "Streaming Subscriptions").amount, 540);
  assert.equal(rebuilt.find((r) => r.label === "Third-Party Licensing").amount, 260);
  assert.equal(rebuilt.reduce((n, r) => n + r.amount, 0), combinedOnly.totalRevenue);
  assert.equal(rebuilt.some((r) => r.label === "Streaming & Licensing"), false);

  const noLedgerNoService = incomeStatementRevenueLines(combinedOnly, {
    streamingServiceInPeriod: false,
  });
  assert.equal(noLedgerNoService.some((r) => r.label === "Streaming Subscriptions"), false);
  assert.equal(noLedgerNoService.find((r) => r.label === "Third-Party Licensing").amount, 800);
  assert.equal(noLedgerNoService.reduce((n, r) => n + r.amount, 0), combinedOnly.totalRevenue);

  const noLedgerWithService = incomeStatementRevenueLines(combinedOnly, {
    streamingServiceInPeriod: true,
  });
  assert.equal(noLedgerWithService.find((r) => r.label === "Streaming & Licensing").amount, 800);
  assert.equal(noLedgerWithService.some((r) => r.label === "Streaming Subscriptions"), false);
  assert.equal(noLedgerWithService.reduce((n, r) => n + r.amount, 0), combinedOnly.totalRevenue);
});
