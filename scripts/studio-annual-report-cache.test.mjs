import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  computeAuthoritativeFinancials,
  closedYearLedgerStamp,
  CLOSED_YEAR_CACHE_VERSION,
} from "../work/studio-empire/corporate.js";
import { repairClosedAnnualReports } from "../work/studio-empire/archives.js";
import {
  closedYearFinancials,
  fiscalYearBounds,
  office,
  reconciledClosedYearValues,
  resetAnnualReportView,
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
    { studio: "Cache Pictures", producer: "Austin", year: 2022, level: 2, cash: 250000, mode: "Sandbox" },
    seed,
  );
}

function closeYears(s, years) {
  for (let i = 0; i < years; i++) s = command(s, "advance", { weeks: 52 });
  return s;
}

function liveClosedYear(s, report) {
  const bounds = fiscalYearBounds(s, report.year);
  return computeAuthoritativeFinancials(s, {
    afterWeek: bounds.afterWeek,
    endWeek: bounds.endWeek,
    scope: "consolidated",
  });
}

test("closed fiscal years stamp cached figures that match a live ledger recompute", () => {
  let s = fresh(9101);
  s.ledger.push([s.week || 0, "Theatrical", 4200, 0]);
  s.cash += 4200;
  s = closeYears(s, 3);
  s = command(s, "advance", { weeks: 6 });

  assert.equal(s.empire.reports.length, 3);
  for (const report of s.empire.reports) {
    const bounds = fiscalYearBounds(s, report.year);
    const live = liveClosedYear(s, report);
    const cached = closedYearFinancials(s, report);
    const values = reconciledClosedYearValues(s, report);

    assert.equal(report.financials.cacheVersion, CLOSED_YEAR_CACHE_VERSION);
    assert.equal(report.financials.stamp, closedYearLedgerStamp(s, bounds.endWeek));
    assert.equal(cached.incomeStatement.totalRevenue, live.incomeStatement.totalRevenue);
    assert.equal(cached.incomeStatement.totalExpenses, live.incomeStatement.totalExpenses);
    assert.equal(cached.incomeStatement.netOperatingIncome, live.incomeStatement.netOperatingIncome);
    assert.equal(cached.cashFlow.closingCash, live.cashFlow.closingCash);
    assert.equal(cached.cashFlow.openingCash, live.cashFlow.openingCash);
    assert.equal(values.Revenue, live.incomeStatement.totalRevenue);
    assert.equal(values.Profit, live.incomeStatement.netOperatingIncome);
    assert.equal(values.Cash, live.cashFlow.closingCash);
  }
});

test("a later ledger row inside a closed year invalidates the cache and rebuilds the same live figures", () => {
  let s = fresh(9102);
  s = closeYears(s, 2);
  const report = s.empire.reports[0];
  const before = closedYearFinancials(s, report);
  const stampBefore = report.financials.stamp;

  s.ledger.push([20, "Theatrical", 1800, 0]);
  s.cash += 1800;

  const rebuilt = closedYearFinancials(s, report);
  const live = liveClosedYear(s, report);
  assert.notEqual(report.financials.stamp, stampBefore);
  assert.equal(rebuilt.incomeStatement.totalRevenue, live.incomeStatement.totalRevenue);
  assert.equal(rebuilt.incomeStatement.totalRevenue, before.incomeStatement.totalRevenue + 1800);
  assert.equal(reconciledClosedYearValues(s, report).Revenue, live.incomeStatement.totalRevenue);
});

test("an old save missing cached financials backfills to the same figures as a live recompute", () => {
  let s = fresh(9103);
  s.ledger.push([8, "Theatrical", 2600, 0]);
  s.cash += 2600;
  s = closeYears(s, 2);
  s = command(s, "advance", { weeks: 4 });

  const legacy = JSON.parse(JSON.stringify(s));
  for (const report of legacy.empire.reports) {
    report.values.Revenue = 1;
    report.values.Expenses = 2;
    report.values.Profit = 3;
    report.values.Cash = 4;
    delete report.financials;
  }

  const loaded = migrate(legacy);
  repairClosedAnnualReports(loaded);

  for (const report of loaded.empire.reports) {
    const live = liveClosedYear(loaded, report);
    const cached = closedYearFinancials(loaded, report);
    const values = reconciledClosedYearValues(loaded, report);
    assert.ok(report.financials?.incomeStatement, "FY " + report.year + " backfilled income statement");
    assert.equal(report.financials.stamp, closedYearLedgerStamp(loaded, fiscalYearBounds(loaded, report.year).endWeek));
    assert.equal(cached.incomeStatement.totalRevenue, live.incomeStatement.totalRevenue);
    assert.equal(cached.cashFlow.closingCash, live.cashFlow.closingCash);
    assert.equal(values.Revenue, live.incomeStatement.totalRevenue);
    assert.equal(values.Profit, live.incomeStatement.netOperatingIncome);
    assert.equal(values.Cash, live.cashFlow.closingCash);
    assert.notEqual(values.Revenue, 1);
  }

  resetAnnualReportView();
  const html = office(loaded, helpers).views[3]();
  assert.match(html, /Live YTD/);
  assert.match(html, /View Report/);
  resetAnnualReportView();
});
