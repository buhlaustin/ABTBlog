import { date, genres } from "./world.js";
import { renderIpMarketplace } from "./ip-market-ui.js";
import { presidentTalents, PRESIDENT_TALENTS } from "./career.js";
import { formatFounderAge } from "./founder-age.js";
import { compensationSummary, CREATIVE_FEE_ROLES } from "./president-comp.js";
import {
  generateFinancialReport,
  computeBalanceSheet,
  filmProfitabilityBreakdown,
  studioNameAt,
  incomeStatementRevenueLines,
  incomeStatementExpenseLines,
  incomeStatementLineOptions,
  cashFlowFinancingLines,
  cashFlowInvestingLines,
  streamingServiceInPeriod,
  streamingReportContext,
  attributedStreamingSignupsLabel,
  isStreamingSignupMetric,
  readAttributedStreamingSignups,
  STREAMING_SIGNUPS_KEY,
  LEGACY_STREAMING_SIGNUPS_KEY,
  withClosedYearStampBatch,
} from "./corporate.js";
import { repairClosedAnnualReports, ensureClosedYearFinancials, closedYearViewBalanceSheet } from "./archives.js";
import { free } from "./engine.js";
import { inspectDeal, remaining } from "./agreements.js";

import { types, terms, rightsScopes, defaultScopeFor, quoteIP, roles, skill, chief } from "./empire.js";
import {
  initExecSuite,
  EXEC_ROLES,
  EXEC_ROLE_IDS,
  EXEC_ROLE_MAP,
  DEPARTMENT_TO_EXEC_ROLE,
  EXEC_ROLE_TO_DEPARTMENT,
  computeExecEffectiveness,
  execEfficiencyModifiers,
  subsidiaryLeadershipRows,
  subsidiarySeatAcceptsProducers,
  producerPresidentCandidates,
  usesPortfolioPresident,
  PORTFOLIO_PRESIDENT_ROLE,
  SUBSIDIARY_PRESIDENT_ROLE,
  isSubsidiarySeatRole,
  execSuiteLeadershipPayroll,
} from "./executives-p4c.js";
import { subsidiaryLeadershipPanel, executiveCompensationForm } from "./phase4c-ui.js";

export const EXECUTIVES_SUB_TABS = [
  ["org", "Org Chart & Recruiting"],
  ["subsidiary", "Subsidiary Leadership"],
  ["roster", "Full Roster"],
  ["comp", "Compensation & Equity"],
  ["sandbox", "Sandbox Creator"],
];

export function resolveExecutivesSubTab(filters = {}, { sandbox = false } = {}) {
  const available = EXECUTIVES_SUB_TABS.filter(([id]) => id !== "sandbox" || sandbox).map(([id]) => id);
  return available.includes(filters.executivesSubTab) ? filters.executivesSubTab : "org";
}
import {
  renderStreamingHub,
  setStreamingTab,
  setStreamingMarket,
  setCatalogView,
  setAgreementsPage,
  setWindowsQuery,
  getStreamingMarket,
  getCatalogView,
  getWindowsQuery,
} from "./streaming-ui.js";

export { setStreamingTab, setStreamingMarket, setCatalogView, setAgreementsPage, setWindowsQuery, getStreamingMarket, getCatalogView, getWindowsQuery };

let annualReportYear = null;
let annualReportTab = "scorecard";
let annualReportCopied = false;

export function setAnnualReportYear(year) {
  const n = year == null || year === "" ? null : Number(year);
  annualReportYear = Number.isFinite(n) ? n : null;
  annualReportCopied = false;
  annualReportTab = "scorecard";
}
export function setAnnualReportTab(tab) {
  annualReportTab = ["scorecard", "financials", "slate"].includes(tab) ? tab : "scorecard";
}
export function setAnnualReportCopied(flag) {
  annualReportCopied = !!flag;
}
export function resetAnnualReportView() {
  annualReportYear = null;
  annualReportTab = "scorecard";
  annualReportCopied = false;
}
export function getAnnualReportYear() {
  return annualReportYear;
}

export function fiscalYearBounds(s, year) {
  const startYear = s.year || 2026;
  const offset = Number(year) - startYear;
  return { afterWeek: offset * 52, endWeek: (offset + 1) * 52, year: Number(year) };
}

export function currentFiscalYearBounds(s) {
  const fyIndex = Math.floor((s.week || 0) / 52);
  return {
    afterWeek: fyIndex * 52,
    endWeek: s.week || 0,
    year: (s.year || 2026) + fyIndex,
  };
}

export function filmsReleasedInWindow(s, afterWeek, endWeek) {
  return [...(s.films || [])]
    .filter(
      (f) =>
        f.release != null &&
        f.release > afterWeek &&
        f.release <= endWeek &&
        f.stage !== "Cancelled",
    )
    .sort((a, b) => (b.dom || 0) + (b.int || 0) - ((a.dom || 0) + (a.int || 0)));
}

export function slateHighlightsForWindow(s, afterWeek, endWeek, limit = 5) {
  return filmsReleasedInWindow(s, afterWeek, endWeek)
    .slice(0, limit)
    .map((f) => {
      const profit = filmProfitabilityBreakdown(s, f);
      return {
        id: f.id,
        title: f.title,
        kind: profit.streaming ? "Streaming original" : "Theatrical",
        streaming: profit.streaming,
        worldwideGross: profit.worldwideGross,
        theatricalReceipts: profit.theatricalReceipts,
        theatricalNet: profit.theatricalNet,
        postTheatricalReceipts: profit.postTheatricalReceipts,
        studioReceipts: profit.totalReceipts,
        cost: profit.cost,
        net: profit.lifetimeNet,
        lifetimeNet: profit.lifetimeNet,
        signups: profit.streaming ? profit.signups : null,
      };
    });
}

export function formatYoYChange(cur, prior) {
  if (typeof cur !== "number" || typeof prior !== "number" || !(prior > 0)) return "";
  const pct = ((cur - prior) / prior) * 100;
  const rounded = Number(pct.toFixed(1));
  return " (" + (rounded > 0 ? "+" : "") + rounded.toFixed(1) + "%)";
}

export function reconciledClosedYearValues(s, report) {
  const fin = closedYearFinancials(s, report);
  const values = { ...(report.values || {}) };
  values.Revenue = fin.incomeStatement.totalRevenue;
  values.Expenses = fin.incomeStatement.totalExpenses;
  values.Profit = fin.incomeStatement.netOperatingIncome;
  values["Financing cash flow"] = fin.cashFlow.financingCashFlow;
  values["Investing cash flow"] = fin.cashFlow.investingCashFlow;
  values.Cash = fin.cashFlow.closingCash ?? fin.cashFlow.endingCash;
  const released = filmsReleasedInWindow(s, fin.afterWeek, fin.endWeek);
  values.Losses = released.filter(
    (f) => f.stage === "Library" && (f.revenue || 0) < (f.cost || 0),
  ).length;
  const signups = released
    .filter((f) => f.original || f.strategy === "Streaming")
    .reduce((n, f) => n + (f.signups || 0), 0);
  const inPeriod = streamingServiceInPeriod(
    s,
    fin.afterWeek,
    fin.endWeek,
    report.values,
    fin.incomeStatement,
  );
  delete values[LEGACY_STREAMING_SIGNUPS_KEY];
  if (inPeriod) values[STREAMING_SIGNUPS_KEY] = signups;
  else {
    delete values[STREAMING_SIGNUPS_KEY];
    delete values.Subscribers;
  }
  delete values["Theatrical losses"];
  delete values["Streaming original losses"];
  return values;
}

function displayScorecardMetric(key, s) {
  return isStreamingSignupMetric(key) ? attributedStreamingSignupsLabel(s) : key;
}

function closedYearShowsStreaming(s, report, fin) {
  return streamingServiceInPeriod(
    s,
    fin.afterWeek,
    fin.endWeek,
    report?.values,
    fin.incomeStatement,
  );
}

function moneyOrUnrecorded(moneyFn, value) {
  return value == null || !Number.isFinite(Number(value)) ? "Not recorded at year-end" : moneyFn(value);
}

function deferredAccruedTotal(bs) {
  const deferred = bs?.liabilities?.deferredObligations;
  const revenue = bs?.liabilities?.deferredRevenue;
  if (deferred == null && revenue == null) return null;
  return (deferred || 0) + (revenue || 0);
}

export function closedYearBalanceSheetRows(bs, moneyFn) {
  const money = moneyFn || ((n) => String(n));
  return [
    ["Cash", moneyOrUnrecorded(money, bs?.assets?.cash)],
    ["Work-in-Progress", moneyOrUnrecorded(money, bs?.assets?.wip)],
    ["Film Library & IP", moneyOrUnrecorded(money, bs?.assets?.libraryAndIp)],
    ["Studio Infrastructure", moneyOrUnrecorded(money, bs?.assets?.infrastructure)],
    ["Subsidiaries", moneyOrUnrecorded(money, bs?.assets?.subsidiaries)],
    ["Reputation Goodwill", moneyOrUnrecorded(money, bs?.assets?.goodwill)],
    ["Total Assets", moneyOrUnrecorded(money, bs?.assets?.total)],
    ["Debt & Credit Line", moneyOrUnrecorded(money, bs?.liabilities?.debt)],
    ["Commitments", moneyOrUnrecorded(money, bs?.liabilities?.contractualCommitments)],
    ["Deferred/Accrued", moneyOrUnrecorded(money, deferredAccruedTotal(bs))],
    ["Total Liabilities", moneyOrUnrecorded(money, bs?.liabilities?.total)],
    ["Paid-in Investor Capital", moneyOrUnrecorded(money, bs?.equity?.paidInCapital)],
    ["Retained Earnings", moneyOrUnrecorded(money, bs?.equity?.retainedEarnings)],
    ["Asset Valuation Surplus", moneyOrUnrecorded(money, bs?.equity?.assetValuationSurplus)],
    ["Total Net Worth", moneyOrUnrecorded(money, bs?.equity?.netWorth)],
  ];
}

export function closedYearFinancials(s, report) {
  const liveReport = (s.empire?.reports || []).find((r) => Number(r.year) === Number(report.year)) || report;
  const { afterWeek, endWeek } = fiscalYearBounds(s, liveReport.year);
  const fin = ensureClosedYearFinancials(s, liveReport, { allowOpenYear: true }) || liveReport.financials || {};
  return {
    incomeStatement: fin.incomeStatement,
    cashFlow: fin.cashFlow,
    balanceSheet: closedYearViewBalanceSheet(liveReport) || fin.balanceSheet,
    afterWeek,
    endWeek,
  };
}

function formatCount(v) {
  return typeof v === "number" && Number.isFinite(v) ? v.toLocaleString("en-US") : v;
}

export function formatClosedAnnualReportText(s, year, moneyFn) {
  const e = s.empire || {};
  const reports = e.reports || [];
  const idx = reports.findIndex((r) => Number(r.year) === Number(year));
  if (idx < 0) return "";
  const report = reports[idx];
  const prevReport = reports[idx - 1];
  const money = moneyFn || ((n) => String(n));
  const cashKeys = new Set([
    "Revenue",
    "Expenses",
    "Profit",
    "Cash",
    "Commitments",
    "Budget cap",
    "Payroll",
    "MRR",
    "ARR",
    "Subscriptions",
    "Original spending",
    "Platform costs",
    "Platform net",
    "Financing cash flow",
    "Investing cash flow",
  ]);
  const fmt = (k, v) => {
    if (v == null || v === "") return "—";
    if (cashKeys.has(k) && typeof v === "number") return money(v);
    if (typeof v === "number") return formatCount(v);
    return String(v);
  };
  const fin = closedYearFinancials(s, report);
  const values = reconciledClosedYearValues(s, report);
  const prev = prevReport ? reconciledClosedYearValues(s, prevReport) : {};
  const inc = fin.incomeStatement;
  const bs = fin.balanceSheet;
  const cf = fin.cashFlow;
  const studio = report.studio || studioNameAt(s, Math.max(0, fin.endWeek - 1));
  const films = slateHighlightsForWindow(s, fin.afterWeek, fin.endWeek);
  const showStreaming = closedYearShowsStreaming(s, report, fin);
  const lineOpts = incomeStatementLineOptions(s, fin.afterWeek, fin.endWeek, inc, report.values);
  const signupLabel = attributedStreamingSignupsLabel(s);
  const lines = [
    "============================================================",
    String(studio).toUpperCase() + " — FY " + report.year + " EXECUTIVE ANNUAL REPORT",
    "Closed fiscal year" + (report.manual ? " · directed changes" : ""),
    "============================================================",
    "",
    "KEY RESULTS",
    "  Annual Revenue:            " + money(values.Revenue || 0) + formatYoYChange(values.Revenue, prev.Revenue),
    "  Net Profit:                " + money(values.Profit || 0) + formatYoYChange(values.Profit, prev.Profit),
    "  Releases:                  " + formatCount(values.Releases ?? values.Features ?? 0),
    "  Originals:                 " + formatCount(values.Originals ?? 0),
    "  Awards:                    " + formatCount(values.Awards ?? 0),
    ...(showStreaming
      ? [
          "  Subscribers:               " + (values.Subscribers != null ? formatCount(values.Subscribers) : "—"),
        ]
      : []),
    "  Losses:                    " + formatCount(values.Losses ?? 0),
    ...(showStreaming
      ? [
          "  " +
            signupLabel +
            ": " +
            formatCount(readAttributedStreamingSignups(values) ?? 0) +
            " (memo, not cash revenue)",
        ]
      : []),
    "",
    "FINANCIAL & GOAL SCORECARD",
  ];
  for (const [k, v] of Object.entries(values || {})) {
    const prior = isStreamingSignupMetric(k) ? readAttributedStreamingSignups(prev) : prev[k];
    const goal = report.goals?.[k] ?? (isStreamingSignupMetric(k) ? report.goals?.[LEGACY_STREAMING_SIGNUPS_KEY] : undefined);
    lines.push(
      "  " +
        displayScorecardMetric(k, s) +
        ": " +
        fmt(k, v) +
        " | Prior: " +
        fmt(k, prior) +
        formatYoYChange(v, prior) +
        (goal == null ? "" : " | Goal: " + fmt(k, goal)),
    );
  }
  lines.push("", "EXECUTIVE COMMENTARY");
  if (report.advice?.length) {
    for (const line of report.advice) lines.push("  - " + line);
  } else {
    lines.push("  Steady operational execution across the fiscal year.");
  }
  lines.push(
    "",
    "INCOME STATEMENT (FY " + report.year + ")",
    ...incomeStatementRevenueLines(inc, lineOpts).map((row) => "  " + row.label + ": " + money(row.amount)),
    "  TOTAL REVENUE:             " + money(inc.totalRevenue),
    ...incomeStatementExpenseLines(inc, lineOpts).map((row) => "  " + row.label + ": " + money(-row.amount)),
    "  TOTAL EXPENSES:            " + money(-inc.totalExpenses),
    "  NET OPERATING INCOME:      " + money(inc.netOperatingIncome),
    "",
    "BALANCE SHEET & CASH FLOW SNAPSHOT",
    ...(bs.note ? ["  " + bs.note] : []),
    ...closedYearBalanceSheetRows(bs, money).map(([label, amount]) => "  " + label + ": " + amount),
    "  Opening Cash:              " + money(cf.openingCash),
    "  Operating Cash Flow:       " + money(cf.operatingCashFlow),
    "  Investing Cash Flow:       " + money(cf.investingCashFlow),
    ...cashFlowInvestingLines(cf).map((row) => "    " + row.label + ": " + money(row.amount)),
    "  Financing Cash Flow:       " + money(cf.financingCashFlow),
    ...cashFlowFinancingLines(cf).map((row) => "    " + row.label + ": " + money(row.amount)),
    ...(cf.cashReconciliation ? ["  Cash reconciliation:       " + money(cf.cashReconciliation)] : []),
    "  Net Cash Change:           " + money(cf.netCashChange),
    "  Closing Cash:              " + money(cf.closingCash ?? cf.endingCash),
    "",
    "SLATE PERFORMANCE HIGHLIGHTS",
  );
  if (films.length) {
    for (const f of films) {
      lines.push(
        "  - " +
          f.title +
          " | " +
          f.kind +
          " | WW Gross: " +
          money(f.worldwideGross) +
          " | Theatrical receipts: " +
          (f.theatricalReceipts == null ? "—" : money(f.theatricalReceipts)) +
          " | Theatrical Net: " +
          (f.theatricalNet == null ? "—" : money(f.theatricalNet)) +
          " | Post-Theatrical: " +
          (f.postTheatricalReceipts == null ? "—" : money(f.postTheatricalReceipts)) +
          " | Lifetime Net: " +
          money(f.lifetimeNet ?? f.net) +
          (showStreaming && f.streaming ? " | Attributed signups (memo): " + formatCount(f.signups || 0) : ""),
      );
    }
  } else {
    lines.push("  No theatrical or streaming releases in FY " + report.year);
  }
  return lines.join("\n");
}

export function office(
  s,
  {
    filters = {},
    btn,
    field,
    form,
    go,
    stats,
    select,
    table,
    panel,
    esc,
    money,
    filmLink,
  },
) {
  const e = s.empire,
    p = e.service;
  const details = (heading, body) =>
    "<details><summary>" + heading + "</summary>" + body + "</details>";
  const cashKeys = new Set([
    "Revenue",
    "Expenses",
    "Profit",
    "Cash",
    "Commitments",
    "Budget cap",
    "Payroll",
    "MRR",
    "ARR",
    "Subscriptions",
    "Original spending",
    "Platform costs",
    "Platform net",
    "Financing cash flow",
    "Investing cash flow",
  ]);
  const measure = (k, v) =>
    esc(
      v == null
        ? "—"
        : cashKeys.has(k) && typeof v === "number"
          ? money(v)
          : typeof v === "number"
            ? v.toLocaleString("en-US")
            : v,
    );
  const rows = (obj) =>
    table(
      "Measure|Value",
      Object.entries(obj).map(([k, v]) => [esc(k), measure(k, v)]),
    );
  const menu = (activePage = 33) =>
    '<div class="sub-tabs company-tabs">' +
    [
      [33, "Executive Overview"],
      [23, "Executives"],
      [37, "Corporate Life"],
      [24, "Annual Reports"],
    ]
      .map(([i, label]) => btn(label, "page", i, i === activePage ? "selected" : ""))
      .join("") +
    "</div>";
  const yn = ["No", "Yes"];
  const directed = (x) => (x?.manual ? " †" : "");
  function editIP(x = {}) {
    return !s.rules
      ? ""
      : details(
          "Direct property †",
          form(
            "directIP",
            field("Title", "title", x.title) +
              field("Character", "hero", x.hero) +
              field("Description", "description", x.description) +
              select("Type", "type", types, x.type) +
              select("Genre", "genre", genres, x.genre) +
              field("Rights holder", "holder", x.holder || "Independent") +
              select(
                "Studio owns",
                "owned",
                yn,
                x.deal === "Purchase" ? "Yes" : "No",
              ) +
              field("Price ($K, thousands)", "price", x.price ?? 500, 1, 1e8) +
              field("License weeks", "weeks", x.weeks ?? 156, 1, 5200) +
              field("Royalty %", "rate", x.rate ?? 6, 0, 30) +
              field("Fans (thousands)", "fans", x.fans ?? 500, 0) +
              ["pop", "potential", "expect", "franchise"]
                .map((k, i) =>
                  field(
                    ["Popularity", "Adaptation", "Expectations", "Franchise"][
                      i
                    ],
                    k,
                    x[k] ?? 60,
                    0,
                    100,
                  ),
                )
                .join(""),
            "Save directed property",
            x.id ?? "new",
          ),
        );
  }
  function marketplace() {
    return renderIpMarketplace(s, { btn, field, form, select, panel, esc, money, types, genres });
  }
  function streaming() {
    return renderStreamingHub(s, { btn, field, form, select, panel, esc, money, filmLink, go, stats });
  }
  function series(f) {
    return !f.series
      ? "Film"
      : f.ended
        ? "Ended"
        : f.nextSeason
          ? "Renewed"
          : f.stage === "Library"
            ? btn("Renew", "renew", f.id) + btn("End series", "endSeries", f.id)
            : f.stage;
  }
  function project(f) {
    if (f.distributionOnly || f.stage === "Cancelled") return "";
    let body = f.original
      ? "<p>" +
        esc(p.name) +
        " exclusive · " +
        (f.series
          ? "Season " +
            f.season +
            (f.episodes
              ? " · " +
                (f.aired || 0) +
                " of " +
                f.episodes +
                " episodes aired · " +
                f.cadence +
                " · " +
                money(f.perEpisode) +
                " each · Showrunner " +
                esc(f.showrunner === "PLAYER" ? (s.producer || "President") + " (President)" : (s.people[f.showrunner]?.name || "TBA"))
              : " · Writer serves as showrunner")
          : "Film") +
        "</p>" +
        series(f)
      : "";
    if (!f.cast && !f.release) {
      if (p && !f.original)
        body += form(
          "format",
          select("Platform original", "format", ["Film", "Series"]),
          "Order original",
          f.id,
        );
      if (f.brands.some((b) => e.ips.some((x) => x.brand === b)))
        body +=
          "<p>Fidelity above 60 costs 0.1% of the planned budget per point when filming starts.</p>" +
          form(
            "adapt",
            field("Source fidelity %", "fidelity", f.fidelity ?? 60, 0, 100),
            "Set fidelity",
            f.id,
          );
    }
    if (f.stage === "Filming" && !f.event && !f.authority) {
      body += form(
        "cutChoice",
        select("Final cut", "authority", ["Director", "Studio"]) +
          "<p>Director control improves loyalty. A studio cut adds one week and 3% of budget.</p>",
        "Set authority",
        f.id,
      );
      if (!f.replaced)
        body += form(
          "replaceDirector",
          select(
            "Replacement · two extra weeks",
            "director",
            s.people
              .filter(
                (x) =>
                  x.role === "Director" && free(s, x) && x.id !== f.cast[0] && x.id !== f.coDirector,
              )
              .map((x) => {
                const info = inspectDeal(s, f, x, 0);
                const m = info.match;
                return [
                  x.id,
                  x.name +
                    " · " +
                    money(m ? m.x.price : x.fee) +
                    (m ? " · Contract (" + remaining(m.a) + " left)" : ""),
                ];
              }),
          ) + '<div class="contract-lock" hidden></div>',
          "Replace director",
          f.id,
        );
      if (f.coDirector != null)
        body += form(
          "dropCoDirector",
          "<p>The lead director stays on the picture. The co-director is released from the shoot.</p>",
          "Release co-director",
          f.id,
        );
    }
    return body ? panel("Creative decisions", body) : "";
  }
  function careerLine(x = {}) {
    if (x.careerHistory) return x.careerHistory;
    if (Array.isArray(x.history) && x.history.length) return x.history.join(" → ");
    if (x.formerStudio) return "Former executive at " + x.formerStudio;
    if (x.holderType === "player") return "Founder self-appointed";
    return "Executive appointment";
  }
  function execDetailRows(x = {}) {
    const salary = x.deferredComp ? "Deferred ($0)" : money(x.salary ?? x.baseSalary ?? 0) + " / yr";
    const sat = x.satisfaction ?? x.rep;
    const started = x.started ?? x.contractStart;
    return [
      x.age != null ? "Age " + x.age : null,
      x.experience != null ? x.experience + " yrs experience" : null,
      x.tier ? esc(x.tier) : null,
      x.specialty ? "Specialty: " + esc(x.specialty) : null,
      x.formerStudio ? "Former studio: " + esc(x.formerStudio) : null,
      "Career: " + esc(careerLine(x)),
      Array.isArray(x.filmCredits) && x.filmCredits.length
        ? "Film credits: " + x.filmCredits.map((c) => esc((c.credit || "Co-Producer") + " · " + (c.title || ""))).join("; ")
        : null,
      x.effectiveness != null ? "Effectiveness " + Math.round(x.effectiveness) + "/100" : null,
      sat != null ? "Satisfaction " + sat + "/100" : null,
      "Base salary " + salary,
      (x.equityPct || 0).toFixed(2) + "% equity",
      started != null ? "In office since " + date(s, started) : null,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  function execDetailsBlock(x, extra = "") {
    return details("Career history & details", execDetailRows(x) + extra);
  }
  function editStaff(x = {}) {
    // Seat-backed executives (custom sandbox appointments, C-Suite hires,
    // founder self-appointments, portfolio and subsidiary presidents) are
    // stored on s.execSuite, not in s.empire.staff. Their seat id is a
    // candidate sequence number, so the form targets the seat by role.
    const seatBacked = !!x.unifiedSeat && !!x.role;
    const formId = seatBacked ? "seat:" + x.role : (x.id ?? "new");
    const salary = x.salary ?? x.baseSalary ?? 520;
    const reputation = x.satisfaction ?? x.rep ?? 70;
    const positionLabel =
      x.title ||
      EXEC_ROLE_MAP[x.role]?.label ||
      (String(x.role || "").startsWith("sub:") ? "Subsidiary President" : x.role);
    const positionField = seatBacked
      ? select("Position", "role", [[x.role, positionLabel]], x.role)
      : select("Position", "role", Object.keys(roles), x.role);
    return !s.rules
      ? ""
      : details(
          "Direct executive †",
          form(
            "directExec",
            field("Name", "title", x.name) +
              positionField +
              field("Age", "age", x.age ?? 44, 18, 99) +
              field("Experience", "experience", x.experience ?? 15, 0, 80) +
              field("Skill", "skill", x.skill ?? 70, 0, 100) +
              field("Reputation / Satisfaction", "rep", reputation, 0, 100) +
              field(
                "Annual salary ($K, thousands)",
                "salary",
                salary,
                0,
                1e7,
              ) +
              '<label>Equity (%)<input required name="equityPct" value="' +
              esc(x.equityPct ?? 0) +
              '" type="number" min="0" max="25" step="0.01"></label>' +
              field("Specialty", "specialty", x.specialty || "Studio Leadership") +
              field("Former Studio", "formerStudio", x.formerStudio || "Independent") +
              field("Career History", "careerHistory", careerLine(x)),
            "Save executive",
            formId,
          ),
        );
  }
  function presidentCompensationPanel() {
    const sum = compensationSummary(s);
    const k = sum.config;
    const sal = sum.salary;
    const sandbox = s.mode === "Sandbox";
    const salCap = sandbox ? 1000000 : 50000;
    const feeCap = sandbox ? 1000000 : 100000;
    const lt = sum.lifetime;
    return panel(
      "President Executive Compensation · " + esc(s.producer || "President"),
      '<p class="panel-lead">Your executive salary is paid weekly through operating expenses. Creative fees and backend participation are paid once, from the project, when a credited film or season finishes. Both are tracked together in your Personal Career compensation tracker.</p>' +
        stats([
          ["Executive Salary", sal.deferred ? "Deferred" : money(sal.annual) + "/yr"],
          ["Annual Executive Bonus", money(k.execBonusAnnual || 0) + "/yr"],
          ["Executive Salary Earned", money(lt.execSalary)],
          ["Executive Bonuses Earned", money(lt.execBonus)],
          ["Creative Compensation Earned", money(lt.writing + lt.directing + lt.acting + lt.producing + lt.showrunning + lt.backend)],
          ["Total Compensation", money(lt.totalCompensation)],
        ]) +
        '<div class="action-grid"><div class="action-card"><h4>Executive Salary &amp; Bonus</h4>' +
        form(
          "setPresidentSalary",
          field("Annual salary ($K)", "baseSalary", sal.annual, 0, salCap) +
            field("Annual executive bonus ($K)", "execBonusAnnual", k.execBonusAnnual || 0, 0, salCap) +
            select("Salary status", "deferredComp", [["false", "Paid weekly"], ["true", "Deferred (no cash paid)"]], sal.deferred ? "true" : "false"),
          "Save Executive Compensation",
        ) +
        '</div><div class="action-card"><h4>Creative Compensation</h4>' +
        form(
          "setPresidentCreativePay",
          CREATIVE_FEE_ROLES.map((r) => field(r + " fee per credit ($K)", "fee" + r.replace(/\s+/g, ""), k.creativeFees[r] || 0, 0, feeCap)).join("") +
            field("Backend participation (% of project profit)", "backendPct", k.backendPct || 0, 0, 25),
          "Save Creative Compensation",
        ) +
        "</div></div>",
    );
  }
  function presidentTalentsPanel() {
    if (s.mode !== "Sandbox") return "";
    const t = presidentTalents(s);
    return panel(
      "Sandbox · Edit President Talents",
      '<p class="panel-lead">Set your President\'s creative and leadership talents. Changes apply immediately to scripts, films, series, and audience draw.</p>' +
        form(
          "setPresidentTalents",
          PRESIDENT_TALENTS.map(([k, label]) => field(label + " (1–99)", k, t[k], 1, 99)).join("") +
            select("Genre specialty", "genre", [["", "— Generalist —"], ...genres.map((g) => [g, g])], t.genre || "") +
            select("Secondary specialty", "secondary", [["", "— None —"], ...genres.map((g) => [g, g])], t.secondary || ""),
          "Save President Talents",
        ),
    );
  }
  function executives() {
    const { department = "Finance", order = "Skill", index = 0 } = filters;
    const activeSub = resolveExecutivesSubTab(filters, { sandbox: s.mode === "Sandbox" });
    const ex = initExecSuite(s);
    const eff = execEfficiencyModifiers(s);
    const pres = ex.seats.President;

    // All 11 reporting leadership seats in one unified visual hierarchy
    const ORG_SEATS = [
      { id: "Finance", roleId: "CFO", title: "CFO", fullTitle: "Chief Financial Officer", deptLabel: "Finance", desc: roles.Finance },
      { id: "COO", roleId: "COO", title: "COO", fullTitle: "Chief Operating Officer", deptLabel: "Operations", desc: EXEC_ROLE_MAP.COO.impactArea },
      { id: "Creative", roleId: "CCO", title: "CCO", fullTitle: "Chief Creative Officer", deptLabel: "Creative", desc: roles.Creative },
      { id: "Marketing", roleId: "CMO", title: "CMO", fullTitle: "Chief Marketing Officer", deptLabel: "Marketing", desc: roles.Marketing },
      { id: "CTO", roleId: "CTO", title: "CTO", fullTitle: "Chief Technology Officer", deptLabel: "Technology", desc: EXEC_ROLE_MAP.CTO.impactArea },

      { id: "Production", roleId: "Head of Production", title: "Head of Production", fullTitle: "Head of Production", deptLabel: "Production", desc: roles.Production },
      { id: "Casting", roleId: "Head of Casting", title: "Head of Casting", fullTitle: "Head of Casting", deptLabel: "Casting", desc: roles.Casting },
      { id: "Distribution", roleId: "Head of Distribution", title: "Head of Distribution", fullTitle: "Head of Distribution", deptLabel: "Distribution", desc: roles.Distribution },
      { id: "Acquisitions", roleId: "Head of Acquisitions", title: "Head of Acquisitions", fullTitle: "Head of Acquisitions", deptLabel: "Acquisitions", desc: roles.Acquisitions },
      { id: "Streaming", roleId: "Head of Streaming", title: "Head of Streaming", fullTitle: "Head of Streaming", deptLabel: "Streaming", desc: roles.Streaming },
    ];

    const portfolioMode = usesPortfolioPresident(s);
    const subsidiarySeatDefs = subsidiaryLeadershipRows(s).map((row) => ({
      id: row.roleId,
      roleId: row.roleId,
      poolRole: SUBSIDIARY_PRESIDENT_ROLE,
      title: row.label,
      fullTitle: row.label,
      deptLabel: row.kind || "Subsidiary",
      desc: portfolioMode
        ? "Leads " + row.name + " and reports to the President, Portfolio Companies"
        : "Leads " + row.name + " and reports to the studio President",
      extra: "subsidiary",
      subsidiaryId: row.subsidiaryId,
    }));
    const extraSeats = portfolioMode
      ? [{
          id: PORTFOLIO_PRESIDENT_ROLE,
          roleId: PORTFOLIO_PRESIDENT_ROLE,
          poolRole: PORTFOLIO_PRESIDENT_ROLE,
          title: "President, Portfolio Companies",
          fullTitle: "President, Portfolio Companies",
          deptLabel: "Portfolio",
          desc: "Oversees subsidiary studio leadership across the portfolio",
          extra: "portfolio",
        }]
      : subsidiarySeatDefs;
    const ALL_SEATS = [...ORG_SEATS, ...extraSeats];
    // Portfolio mode keeps subsidiary presidents off the org-chart cards, but they
    // remain selectable so the candidate inspector can hire into a specific studio.
    const selectableSeats = portfolioMode ? [...ALL_SEATS, ...subsidiarySeatDefs] : ALL_SEATS;

    const selectedSeat = selectableSeats.find((x) => x.id === department || x.roleId === department) || ORG_SEATS[0];
    const isDeptMapped = Object.prototype.hasOwnProperty.call(roles, selectedSeat.id);

    const seatFromRecord = (seat) => {
      if (!seat || seat.status === "Departed") return null;
      return {
        ...seat,
        id: seat.role,
        unifiedSeat: true,
        salary: seat.deferredComp ? 0 : seat.baseSalary || 0,
        rep: seat.rep ?? seat.satisfaction ?? 80,
        started: seat.contractStart ?? 0,
        history: [
          seat.careerHistory ||
            (seat.holderType === "player" ? "Founder self-appointed" : "Executive appointment"),
        ],
      };
    };

    const headForSeat = (seatDef) => {
      if (seatDef.extra === "subsidiary") {
        const seat = ex.subsidiarySeats?.[String(seatDef.subsidiaryId)] ?? ex.subsidiarySeats?.[seatDef.subsidiaryId] ?? null;
        return seatFromRecord(seat);
      }
      if (seatDef.extra === "portfolio") {
        return seatFromRecord(ex.seats?.[PORTFOLIO_PRESIDENT_ROLE]);
      }
      if (Object.prototype.hasOwnProperty.call(roles, seatDef.id)) {
        const holder = chief(s, seatDef.id);
        if (!holder) return null;
        const mapped = ex.seats?.[seatDef.roleId];
        if (Array.isArray(holder.history)) {
          const satisfaction = mapped?.satisfaction ?? holder.satisfaction ?? holder.rep;
          return {
            ...holder,
            specialty: holder.specialty || mapped?.specialty,
            formerStudio: holder.formerStudio || mapped?.formerStudio,
            careerHistory: holder.careerHistory || mapped?.careerHistory,
            tier: holder.tier || mapped?.tier,
            equityPct: holder.equityPct ?? mapped?.equityPct ?? 0,
            filmCredits: mapped?.filmCredits || holder.filmCredits,
            satisfaction,
            rep: satisfaction ?? holder.rep,
            effectiveness: holder.effectiveness ?? mapped?.effectiveness,
            contractStart: holder.contractStart ?? mapped?.contractStart ?? holder.started,
          };
        }
        return {
          ...holder,
          unifiedSeat: true,
          salary: holder.deferredComp ? 0 : holder.baseSalary || 0,
          rep: holder.rep ?? holder.satisfaction ?? 80,
          started: holder.contractStart ?? 0,
          history: [
            holder.careerHistory ||
              (holder.holderType === "player" ? "Founder self-appointed" : "Executive appointment"),
          ],
        };
      }
      const seat = ex.seats?.[seatDef.roleId];
      if (!seat || seat.status !== "Active") return null;
      return seatFromRecord(seat);
    };

    const filledCount = EXEC_ROLE_IDS.filter((id) => ex.seats[id]).length;
    const { annual: totalAnnualPayroll, weekly: totalWeeklyPayroll } = execSuiteLeadershipPayroll(s);

    const current = headForSeat(selectedSeat);
    const locked = selectedSeat.id === "Streaming" && !p;
    const sorts = {
      Skill: (a, b) => b.skill - a.skill,
      Reputation: (a, b) => b.rep - a.rep,
      Experience: (a, b) => b.experience - a.experience,
      "Lowest salary": (a, b) => a.salary - b.salary,
    };

    const seatButton = (seatDef) => {
      const leader = headForSeat(seatDef);
      const isSelected = seatDef.id === selectedSeat.id;
      const statusText = leader
        ? esc(leader.name)
        : seatDef.id === "Streaming" && !p
          ? "Requires service"
          : "Vacant";
      return `<button type="button" data-action="department" data-id="${esc(seatDef.id)}" data-org-seat="${esc(seatDef.extra || "csuite")}" aria-pressed="${isSelected}">
        <span class="exec-seat-top"><strong>${esc(seatDef.title)}</strong><small class="exec-seat-dept">${esc(seatDef.deptLabel)}</small></span>
        <span class="exec-seat-holder"><i class="seat-dot ${leader ? "is-filled" : "is-vacant"}"></i>${statusText}</span>
      </button>`;
    };
    const seatsHtml = ORG_SEATS.map(seatButton).join("");
    const extraSeatsHtml = extraSeats.map(seatButton).join("");

    // Unified candidate pool for the selected seat
    const size = 5;
    let inspectorBody = "";
    if (isDeptMapped) {
      const applicants = e.staff
        .filter((x) => x.role === selectedSeat.id && !x.retired && !x.hired && !x.away)
        .sort(sorts[order]);
      const pagesCount = Math.max(1, Math.ceil(applicants.length / size));
      const pageIdx = Math.min(index, pagesCount - 1);
      const teamPayroll = e.staff.filter((x) => x.hired).reduce((n, x) => n + x.salary, 0);

      function profile(x) {
        const incumbent = x === current;
        const delta = current ? x.skill - current.skill : 0;
        const sat = x.satisfaction ?? x.rep;
        return `<div class="exec-profile ${incumbent ? "incumbent" : ""}" data-executive="${x.id}">
        <div class="exec-grade">${x.skill}<small>Skill</small></div>
        <div><strong>${esc(x.name)}${directed(x)}${x.holderType === "player" ? ' <span class="badge-gold">Founder</span>' : ""}${x.tier ? ' <span class="badge-muted">' + esc(x.tier) + "</span>" : ""}</strong>
        <span>Age ${x.age ?? "—"} · ${x.experience ?? "—"} yrs experience · Satisfaction ${sat ?? "—"}/100 · ${(x.equityPct || 0).toFixed(2)}% equity</span>
        ${x.specialty ? `<span>Specialty: ${esc(x.specialty)}${x.formerStudio ? " · " + esc(x.formerStudio) : ""}</span>` : x.formerStudio ? `<span>${esc(x.formerStudio)}</span>` : ""}
        ${incumbent ? `<span>In office since ${date(s, x.started ?? x.contractStart ?? 0)}</span>` : current ? `<span>${delta > 0 ? "+" : ""}${delta} skill · ${money(teamPayroll - current.salary + x.salary)} dept payroll if hired</span>` : ""}</div>
        <div class="exec-pay"><span class="exec-pay-amt">${x.deferredComp ? "Deferred ($0)" : money(x.salary ?? x.baseSalary ?? 0) + " / yr"}</span>
        ${incumbent ? (x.unifiedSeat ? btn("Vacate / Terminate", "terminateExecutive", DEPARTMENT_TO_EXEC_ROLE[selectedSeat.id] || selectedSeat.roleId) : btn("Dismiss", "dismiss", x.id)) : locked ? "" : btn(current ? "Replace incumbent" : "Hire", "appoint", x.id, "gold")}</div>
        ${execDetailsBlock(x, incumbent || !x.unifiedSeat ? editStaff(x) : "")}
        </div>`;
      }

      const vacantBar = !current && !locked
        ? `<div class="exec-vacant-bar"><span>This seat is currently vacant. Hire from the candidate pool below or step in yourself.</span><button type="button" data-action="appointPlayerExecutive" data-role="${esc(selectedSeat.roleId)}">Appoint Self</button></div>`
        : "";

      inspectorBody =
        `<p class="panel-lead">${esc(selectedSeat.desc)}.</p>` +
        (current ? profile(current) : locked ? "<p>Launch a streaming service to hire for this role.</p>" : vacantBar) +
        `<div class="exec-tools"><strong>${applicants.length} candidates</strong>${select("Sort by", "execSort", Object.keys(sorts), order)}</div>` +
        applicants.slice(pageIdx * size, (pageIdx + 1) * size).map(profile).join("") +
        `<div class="exec-tools">${pageIdx ? btn("Previous", "execPage", pageIdx - 1) : ""}<span>Page ${pageIdx + 1} of ${pagesCount}</span>${pageIdx + 1 < pagesCount ? btn("Next", "execPage", pageIdx + 1) : ""}</div>` +
        editStaff();
    } else {
      const poolRole = selectedSeat.poolRole || selectedSeat.roleId;
      const executiveCands = (ex.candidates || []).filter((c) => c.role === poolRole);
      const acceptsProducers = subsidiarySeatAcceptsProducers(s, selectedSeat.roleId);
      const producerCands = acceptsProducers ? producerPresidentCandidates(s, selectedSeat.roleId) : [];
      const candidateType = acceptsProducers && ["Executives", "Producers"].includes(filters.execCandidateType)
        ? filters.execCandidateType
        : "All";
      const roleCands =
        candidateType === "Executives" ? executiveCands :
        candidateType === "Producers" ? producerCands :
        [...executiveCands, ...producerCands];
      const sortedCands = [...roleCands].sort((a, b) =>
        order === "Experience" ? b.experience - a.experience :
        order === "Lowest salary" ? a.askSalary - b.askSalary :
        b.skill - a.skill
      );
      const pagesCount = Math.max(1, Math.ceil(sortedCands.length / size));
      const pageIdx = Math.min(index, pagesCount - 1);

      const currentHtml = current
        ? `<div class="exec-profile incumbent" data-executive="${esc(selectedSeat.roleId)}">
            <div class="exec-grade">${Math.round(current.skill || 80)}<small>Skill</small></div>
            <div><strong>${esc(current.name)}${directed(current)}${current.holderType === "player" ? ' <span class="badge-gold">Founder</span>' : ""}${current.producerPresident ? ' <span class="badge-gold">Producer</span>' : ""}${current.tier ? ' <span class="badge-muted">' + esc(current.tier) + "</span>" : ""}</strong>
            <span>${current.producerPresident && current.age == null ? "" : "Age " + (current.age ?? "—") + " · "}${current.experience ?? "—"} yrs experience · Satisfaction ${current.satisfaction ?? current.rep ?? 80}/100 · ${(current.equityPct || 0).toFixed(2)}% equity</span>
            ${current.specialty ? `<span>Specialty: ${esc(current.specialty)}${current.formerStudio ? " · " + esc(current.formerStudio) : ""}</span>` : current.formerStudio ? `<span>${esc(current.formerStudio)}</span>` : ""}
            <span>In office since ${date(s, current.started ?? current.contractStart ?? 0)}</span></div>
            <div class="exec-pay"><span class="exec-pay-amt">${current.deferredComp ? "Deferred ($0)" : money(current.salary ?? current.baseSalary ?? 0) + " / yr"}</span>
            <button type="button" data-action="terminateExecutive" data-role="${esc(selectedSeat.roleId)}">Vacate / Terminate</button></div>
            ${execDetailsBlock(current, editStaff(current))}
          </div>`
        : `<div class="exec-vacant-bar"><span>This seat is currently vacant. ${acceptsProducers ? "Hire from the candidates below" : "Hire from the executive slate below"} or step in yourself.</span><button type="button" data-action="appointPlayerExecutive" data-role="${esc(selectedSeat.roleId)}">Appoint Self</button></div>`;

      const candCards = sortedCands.slice(pageIdx * size, (pageIdx + 1) * size).map((c) => `<div class="exec-profile" data-executive="${c.id}">
        <div class="exec-grade">${c.skill}<small>Skill</small></div>
        <div><strong>${esc(c.name)}${c.producerPresident ? ' <span class="badge-gold">Producer</span>' : ""}${c.tier ? ' <span class="badge-muted">' + esc(c.tier) + "</span>" : ""}${c.custom ? ' <span class="badge-gold">Custom</span>' : ""}</strong>
        <span>${c.experience} yrs exp${c.producerPresident && c.age == null ? "" : " · Age " + c.age} · Ask ${(c.askEquityPct || 0).toFixed(2)}% equity${c.formerStudio ? " · " + esc(c.careerHistory || ("Ex-" + c.formerStudio)) : ""}</span>
        ${c.producerPresident ? "<span>Producer skill " + c.producerSkill + " · " + (c.producerPresident.kind === "talent" ? "Reputation &amp; fame " : "Reputation ") + c.rep + "</span>" : ""}
        ${c.specialty ? "<span>Specialty: " + esc(c.specialty) + "</span>" : ""}</div>
        <div class="exec-pay"><span class="exec-pay-amt">${money(c.askSalary)} / yr</span>
        ${!current ? `<button type="button" class="gold" data-action="hireExecutive" data-candidate-id="${c.id}" data-role="${esc(selectedSeat.roleId)}">Hire at Ask</button>` : '<span class="badge-muted">Seat Filled</span>'}</div>
        ${execDetailsBlock({ ...c, salary: c.askSalary, equityPct: c.askEquityPct, satisfaction: c.satisfaction })}
      </div>`).join("");

      inspectorBody =
        `<p class="panel-lead">${esc(selectedSeat.desc)}.</p>` +
        currentHtml +
        (acceptsProducers
          ? '<div class="sub-tabs exec-candidate-tabs" role="tablist" aria-label="Candidate type">' +
            [["All", "All", executiveCands.length + producerCands.length], ["Executives", "Executives", executiveCands.length], ["Producers", "Producers", producerCands.length]]
              .map(([id, label, count]) => '<button type="button" role="tab" aria-selected="' + (candidateType === id) + '" class="' + (candidateType === id ? "selected" : "") + '" data-action="execCandidateType" data-id="' + id + '">' + label + " (" + count + ")</button>")
              .join("") + "</div>"
          : "") +
        `<div class="exec-tools"><strong>${sortedCands.length} candidates</strong><div class="exec-tools-right">${btn("Refresh " + selectedSeat.title, "refreshExecutiveCandidates", selectedSeat.poolRole || selectedSeat.roleId)}${select("Sort by", "execSort", Object.keys(sorts), order)}</div></div>` +
        (candCards || "<p>No candidates available — refresh to recruit a new slate.</p>") +
        (pagesCount > 1 ? `<div class="exec-tools">${pageIdx ? btn("Previous", "execPage", pageIdx - 1) : ""}<span>Page ${pageIdx + 1} of ${pagesCount}</span>${pageIdx + 1 < pagesCount ? btn("Next", "execPage", pageIdx + 1) : ""}</div>` : "");
    }

    // Compact full leadership roster table (12 seats) for at-a-glance comp/equity/actions
    const rosterRow = (label, division, seat, roleId) => {
      if (!seat) {
        return [
          "<strong>" + esc(label) + "</strong>",
          esc(division),
          '<span class="badge-muted">Vacant</span>',
          "—",
          "—",
          "—",
          roleId === "President"
            ? '<span class="badge-muted">Top Seat</span>'
            : '<button type="button" data-action="appointPlayerExecutive" data-role="' + esc(roleId) + '">Appoint Self</button>',
        ];
      }
      const effScore = computeExecEffectiveness(s, seat);
      return [
        "<strong>" + esc(label) + "</strong>",
        esc(division),
        esc(seat.name) + (seat.holderType === "player" ? ' <span class="badge-gold">Founder</span>' : ""),
        seat.deferredComp ? "Deferred ($0)" : money(seat.baseSalary || 0) + "/yr",
        (seat.equityPct || 0).toFixed(2) + "%",
        effScore + "/100",
        roleId === "President"
          ? '<span class="badge-muted">Top Seat</span>'
          : '<button type="button" data-action="terminateExecutive" data-role="' + esc(roleId) + '">Vacate / Terminate</button>',
      ];
    };
    const rosterRows = [
      ...EXEC_ROLES.map((r) => {
        const seat = ex.seats[r.id];
        const dept = EXEC_ROLE_TO_DEPARTMENT[r.id];
        return rosterRow(r.label, dept || r.department, seat, r.id);
      }),
      ...(portfolioMode
        ? [rosterRow(PORTFOLIO_PRESIDENT_ROLE, "Portfolio Companies", ex.seats?.[PORTFOLIO_PRESIDENT_ROLE], PORTFOLIO_PRESIDENT_ROLE)]
        : []),
      ...subsidiaryLeadershipRows(s).map((row) => rosterRow(row.label, row.kind || "Subsidiary", row.seat, row.roleId)),
    ];

    const renegForm =
      executiveCompensationForm(
        s,
        { form, select, esc },
        { includePresident: false, roleId: filters.renegRole || selectedSeat.roleId },
      ) ||
      '<p class="panel-hint">No C-Suite leadership seats are filled yet. Hire or appoint an executive above to manage their compensation, or configure your own pay under ' +
        btn("Founder → Compensation &amp; Talents", "page", 36, "link") +
        ".</p>";

    const customExecRoles = EXEC_ROLES.filter((r) => r.id !== "President").map((r) => [r.id, r.label]);
    const poolExecRoles = [
      ...customExecRoles,
      [SUBSIDIARY_PRESIDENT_ROLE, SUBSIDIARY_PRESIDENT_ROLE],
      [PORTFOLIO_PRESIDENT_ROLE, PORTFOLIO_PRESIDENT_ROLE],
    ];
    const appointExecRoles = [
      ...customExecRoles,
      ...(portfolioMode ? [[PORTFOLIO_PRESIDENT_ROLE, PORTFOLIO_PRESIDENT_ROLE]] : []),
      ...subsidiaryLeadershipRows(s).map((row) => [row.roleId, row.label]),
    ];
    const poolDefaultRole = selectedSeat.poolRole || selectedSeat.roleId;
    const appointDefaultRole = appointExecRoles.some(([id]) => String(id) === String(selectedSeat.roleId))
      ? selectedSeat.roleId
      : appointExecRoles[0][0];
    const sandboxCustomExecPanel = s.mode === "Sandbox"
      ? panel(
          "Sandbox · Custom Executive Creator",
          '<p class="panel-lead">Design a custom executive and either add them to the recruiting pool or appoint them directly to a seat.</p>' +
            '<div class="action-grid">' +
            '<div class="action-card"><h4>Add to Recruiting Pool</h4>' +
            form(
              "sbCreateCustomExecutive",
              '<input type="hidden" name="mode" value="pool">' +
                field("Executive Name", "name", "") +
                select("Role", "role", poolExecRoles, poolDefaultRole) +
                field("Skill (1–99)", "skill", 88, 1, 99) +
                field("Experience (years)", "experience", 14, 0, 45) +
                field("Base Salary ($K/yr)", "baseSalary", 1200, 0, 100000) +
                '<label>Equity (%)<input required name="equityPct" type="number" min="0" max="25" step="0.01" value="0.5"></label>' +
                field("Specialty", "specialty", "Franchise Slate Strategy") +
                field("Former Studio", "formerStudio", "Universal Pictures"),
              "Add to Recruiting Pool",
            ) +
            '</div><div class="action-card"><h4>Appoint Directly to Seat</h4>' +
            form(
              "sbCreateCustomExecutive",
              '<input type="hidden" name="mode" value="appoint">' +
                field("Executive Name", "name", "") +
                select("Role", "role", appointExecRoles, appointDefaultRole) +
                field("Skill (1–99)", "skill", 92, 1, 99) +
                field("Experience (years)", "experience", 16, 0, 45) +
                field("Base Salary ($K/yr)", "baseSalary", 1400, 0, 100000) +
                '<label>Equity (%)<input required name="equityPct" type="number" min="0" max="25" step="0.01" value="0.75"></label>' +
                field("Specialty", "specialty", "Global Studio Operations") +
                field("Former Studio", "formerStudio", "Warner Bros. Pictures"),
              "Appoint Directly to Seat",
            ) +
            "</div></div>",
        )
      : "";

    const histRows = (ex.history || [])
      .slice(-10)
      .reverse()
      .map((h) => ["W" + h.week, esc(h.type), esc(h.name), esc(h.role)]);

    const inspectorPanel = panel(
      selectedSeat.fullTitle + " · " + selectedSeat.deptLabel,
      inspectorBody,
    );
    const orgChartPanel = panel(
      "Leadership team",
      `<div class="exec-president">
          <strong>${esc(s.producer)}</strong>
          <span>President, ${esc(s.studio)}${formatFounderAge(s) ? " · Age " + esc(formatFounderAge(s)) : ""}</span>
          <small class="exec-pres-comp">${pres?.deferredComp ? "Deferred Comp (" + money(pres.deferredAccrued || 0) + ")" : pres?.baseSalary ? money(pres.baseSalary) + "/yr" : "Founder · $0 salary"}</small>
        </div>
        <div class="exec-seats" role="group" aria-label="Leadership seats reporting to the president">${seatsHtml}${extraSeatsHtml}</div>
        <p class="panel-hint">Select any seat in the org chart to inspect the incumbent, step in as founder, or recruit candidates.</p>`,
    );
    const subsidiaryPanel =
      subsidiaryLeadershipPanel(
        s,
        { panel, table, esc, money },
        {
          hideDirectReports: false,
          portfolioListOnly: portfolioMode,
          selectedRoleId: selectedSeat.roleId,
        },
      ) ||
      panel(
        "Subsidiary Leadership",
        '<p class="panel-hint">No subsidiaries yet. Launch or acquire a label to appoint subsidiary presidents.</p>',
      );
    const selectedIsSubsidiary = selectedSeat.extra === "subsidiary" || isSubsidiarySeatRole(selectedSeat.roleId);

    const availableTabs = EXECUTIVES_SUB_TABS.filter(([id]) => id !== "sandbox" || s.mode === "Sandbox");
    const tabBar =
      '<div class="sub-tabs exec-sub-tabs" role="tablist" aria-label="Executives views">' +
      availableTabs
        .map(
          ([id, label]) =>
            '<button type="button" role="tab" aria-selected="' +
            (activeSub === id) +
            '" class="' +
            (activeSub === id ? "selected" : "") +
            '" data-action="executivesSubTab" data-id="' +
            id +
            '">' +
            label +
            "</button>",
        )
        .join("") +
      "</div>";

    const kpiStrip =
      '<div class="stats exec-kpi" role="group" aria-label="Executives summary">' +
      [
        ["Filled Seats", filledCount + " / " + EXEC_ROLE_IDS.length],
        ["Annual Payroll", money(totalAnnualPayroll)],
        ["Weekly Payroll", money(totalWeeklyPayroll)],
        ["CFO Efficiency", "-" + Math.round(eff.financeOverheadDiscount * 100) + "% Finance & Legal"],
        ["COO Efficiency", "-" + Math.round(eff.adminOverheadDiscount * 100) + "% Admin & Ops"],
        ["CTO Efficiency", "-" + Math.round(eff.techOverheadDiscount * 100) + "% Tech & R&D"],
      ]
        .map(([label, value]) => "<div><small>" + esc(label) + "</small><b>" + value + "</b></div>")
        .join("") +
      "</div>";

    let body = "";
    if (activeSub === "org") {
      body = orgChartPanel + inspectorPanel;
    } else if (activeSub === "subsidiary") {
      body = subsidiaryPanel + (selectedIsSubsidiary ? inspectorPanel : "");
    } else if (activeSub === "roster") {
      body = panel(
        "Executive Leadership Roster",
        '<div class="exec-roster-table">' +
          table("Role|Division|Holder|Base Salary|Equity|Effectiveness|Action", rosterRows) +
          "</div>",
      );
    } else if (activeSub === "comp") {
      body = panel(
        "Executive Compensation & Equity",
        '<p class="panel-lead">Adjust base salary, performance bonus, profit participation, or equity grants for any filled C-Suite leadership seat. President compensation is managed under ' +
          btn("Founder → Compensation &amp; Talents", "page", 36, "link") +
          ".</p>" +
          renegForm +
          (histRows.length
            ? details("Executive Lifecycle & Moves (" + histRows.length + ")", table("Week|Event|Executive|Role", histRows))
            : ""),
      );
    } else {
      body = sandboxCustomExecPanel || panel("Sandbox · Custom Executive Creator", "<p>Sandbox mode only.</p>");
    }

    return (
      '<div class="exec-panel">' +
      kpiStrip +
      tabBar +
      '<div class="exec-tab-body">' +
      body +
      "</div></div>"
    );
  }
  function reports() {
    const stampEnds = (s.empire?.reports || []).map(
      (r) => fiscalYearBounds(s, r.year).endWeek,
    );
    return withClosedYearStampBatch(s, stampEnds, () => reportsBody());
  }
  function reportsBody() {
    repairClosedAnnualReports(s);
    const yoyBadge = (cur, prev) => {
      if (prev == null || prev === 0) return '<span class="badge-muted annual-yoy">—</span>';
      const pct = Math.round(((cur - prev) / Math.abs(prev)) * 100);
      const cls = pct >= 0 ? "badge-ok" : "badge-danger";
      return (
        '<span class="' +
        cls +
        ' annual-yoy">' +
        (pct >= 0 ? "+" : "") +
        pct.toLocaleString("en-US") +
        "% YoY</span>"
      );
    };
    const closedYearMemo = new Map();
    const closedValues = (report) => {
      const year = Number(report?.year);
      if (!closedYearMemo.has(year)) closedYearMemo.set(year, reconciledClosedYearValues(s, report));
      return closedYearMemo.get(year);
    };
    const slateTable = (films, year, showStreaming) =>
      films.length
        ? "<h4>Slate Performance Highlights</h4>" +
          '<p class="panel-hint">Losses count every library title, including streaming films.' +
          (showStreaming
            ? " " + attributedStreamingSignupsLabel(s) + " are a memo only and are not added to cash revenue."
            : "") +
          "</p>" +
          table(
            showStreaming
              ? "Film|Release|WW Gross|Theatrical Net|Post-Theatrical|Lifetime Net|Signups (memo)"
              : "Film|Release|WW Gross|Theatrical Net|Post-Theatrical|Lifetime Net",
            films.map((f) => {
              const row = [
                "<strong>" + esc(f.title) + "</strong>",
                esc(f.kind || "Theatrical"),
                money(f.worldwideGross),
                f.theatricalNet == null ? "—" : money(f.theatricalNet),
                f.postTheatricalReceipts == null ? "—" : money(f.postTheatricalReceipts),
                money(f.lifetimeNet ?? f.net),
              ];
              if (showStreaming) {
                row.push(f.streaming ? Number(f.signups || 0).toLocaleString("en-US") : "—");
              }
              return row;
            }),
          )
        : '<p class="panel-hint">No theatrical or streaming releases in FY ' + year + "</p>";

    const selected = e.reports.find((r) => Number(r.year) === Number(annualReportYear));
    let ytdCard = "";
    let goalsPanel = "";
    if (!selected) {
      const liveRep = generateFinancialReport(s, "Annual");
      const liveInc = liveRep.incomeStatement;
      const liveBs = computeBalanceSheet(s);
      const liveCf = liveRep.cashFlow;
      const ytdWindow = currentFiscalYearBounds(s);
      const ytdFilms = slateHighlightsForWindow(s, ytdWindow.afterWeek, ytdWindow.endWeek);
      const ytdStreaming = streamingReportContext(s, ytdWindow.afterWeek, ytdWindow.endWeek, null, liveInc);
      const ytdLineOpts = incomeStatementLineOptions(s, ytdWindow.afterWeek, ytdWindow.endWeek, liveInc);

      ytdCard = panel(
        "FY " + ((s.year || 2026) + Math.floor((s.week || 0) / 52)) + " Executive Report · Live YTD",
        '<div class="report-toolbar">' +
          btn("Open Full Annual Statement", "openFinReport", "Annual", "gold") +
          btn("Quarterly Statement", "openFinReport", "Quarterly") +
          btn("Copy / Export Report", "copyFinReport", "Annual") +
          "</div>" +
          stats([
            ["YTD Revenue", money(liveInc.totalRevenue)],
            ["YTD Expenses", money(liveInc.totalExpenses)],
            ["Net Operating Income", money(liveInc.netOperatingIncome)],
            ["Closing Cash", money(liveCf.closingCash ?? liveCf.endingCash)],
            ["Total Assets", money(liveBs.assets.total)],
            ["Total Net Worth", money(liveBs.equity.netWorth)],
          ]) +
          '<div class="grid">' +
          "<div><h4>Income Statement (Trailing 52 Weeks)</h4>" +
          table("Line Item|Amount", [
            ...incomeStatementRevenueLines(liveInc, ytdLineOpts).map((row) => [row.label, money(row.amount)]),
            ["<strong>Total Revenue</strong>", "<strong>" + money(liveInc.totalRevenue) + "</strong>"],
            ...incomeStatementExpenseLines(liveInc, ytdLineOpts).map((row) => [row.label, money(-row.amount)]),
            ["<strong>Total Expenses</strong>", "<strong>" + money(-liveInc.totalExpenses) + "</strong>"],
            ["<strong>Net Operating Income</strong>", "<strong>" + money(liveInc.netOperatingIncome) + "</strong>"],
          ]) +
          "</div><div><h4>Balance Sheet &amp; Cash Flow Snapshot</h4>" +
          table("Account|Amount", [
            ...closedYearBalanceSheetRows(liveBs, money),
            ["Opening Cash", money(liveCf.openingCash)],
            ["Operating Cash Flow", money(liveCf.operatingCashFlow)],
            ["Investing Cash Flow", money(liveCf.investingCashFlow)],
            ...cashFlowInvestingLines(liveCf).map((row) => [row.label, money(row.amount)]),
            ["Financing Cash Flow", money(liveCf.financingCashFlow)],
            ...cashFlowFinancingLines(liveCf).map((row) => [row.label, money(row.amount)]),
            ...(liveCf.cashReconciliation ? [["Cash reconciliation", money(liveCf.cashReconciliation)]] : []),
            ["Net Cash Change", money(liveCf.netCashChange)],
            ["Closing Cash", money(liveCf.closingCash ?? liveCf.endingCash)],
          ]) +
          "</div></div>" +
          slateTable(ytdFilms, ytdWindow.year, ytdStreaming.inPeriod),
      );

      goalsPanel = panel(
        "Optional annual goals",
        rows(e.goals) +
          form(
            "goal",
            select("Measure", "metric", [
              "Revenue",
              "Profit",
              "Releases",
              "Originals",
              "Subscribers",
              "Awards",
              "Budget cap",
            ]) +
              field(
                "Target (money goals in $K, thousands)",
                "target",
                10,
                0,
                1e9,
              ),
            "Set target",
          ),
      );
    }

    if (selected) {
      const idx = e.reports.findIndex((r) => Number(r.year) === Number(selected.year));
      const prevReport = e.reports[idx - 1];
      const nextReport = e.reports[idx + 1];
      const prev = prevReport ? closedValues(prevReport) : {};
      const values = closedValues(selected);
      const goals = selected.goals || {};
      const advice = selected.advice || [];
      const reportStudio =
        selected.studio || studioNameAt(s, Math.max(0, (Number(selected.year) - (s.year || 2026) + 1) * 52 - 1));
      const fin = closedYearFinancials(s, selected);
      const inc = fin.incomeStatement;
      const bs = fin.balanceSheet;
      const cf = fin.cashFlow;
      const yearFilms = slateHighlightsForWindow(s, fin.afterWeek, fin.endWeek);
      const exportText = formatClosedAnnualReportText(s, selected.year, money);
      const showStreaming = closedYearShowsStreaming(s, selected, fin);
      const lineOpts = incomeStatementLineOptions(s, fin.afterWeek, fin.endWeek, inc, selected.values);
      const metricEntries = Object.entries(values);
      const scorecardTable = table(
        "Metric|FY " + selected.year + "|Prior Year|YoY|Annual Goal",
        metricEntries.map(([k, v]) => {
          const prior = isStreamingSignupMetric(k) ? readAttributedStreamingSignups(prev) : prev[k];
          const goal = goals[k] ?? (isStreamingSignupMetric(k) ? goals[LEGACY_STREAMING_SIGNUPS_KEY] : undefined);
          return [
            "<strong>" + esc(displayScorecardMetric(k, s)) + "</strong>",
            '<span class="annual-metric-value">' + measure(k, v) + "</span>",
            measure(k, prior),
            typeof v === "number" && typeof prior === "number" ? yoyBadge(v, prior) : "—",
            goal == null
              ? "—"
              : measure(k, goal) +
                ((k === "Budget cap" ? v <= goal : v >= goal)
                  ? ' <span class="badge-ok">Met</span>'
                  : ' <span class="badge-danger">Missed</span>'),
          ];
        }),
      );
      const tabBtn = (id, label) =>
        btn(label, "annualReportTab", id, annualReportTab === id ? "selected" : "");
      let tabBody = "";
      if (annualReportTab === "financials") {
        tabBody =
          '<div class="grid">' +
          "<div><h4>Income Statement (FY " +
          selected.year +
          ")</h4>" +
          table("Line Item|Amount", [
            ...incomeStatementRevenueLines(inc, lineOpts).map((row) => [row.label, money(row.amount)]),
            ["<strong>Total Revenue</strong>", "<strong>" + money(inc.totalRevenue) + "</strong>"],
            ...incomeStatementExpenseLines(inc, lineOpts).map((row) => [row.label, money(-row.amount)]),
            ["<strong>Total Expenses</strong>", "<strong>" + money(-inc.totalExpenses) + "</strong>"],
            ["<strong>Net Operating Income</strong>", "<strong>" + money(inc.netOperatingIncome) + "</strong>"],
          ]) +
          "</div><div><h4>Balance Sheet &amp; Cash Flow Snapshot</h4>" +
          (bs.note ? '<p class="panel-hint">' + esc(bs.note) + "</p>" : "") +
          table("Account|Amount", [
            ...closedYearBalanceSheetRows(bs, money),
            ["Opening Cash", money(cf.openingCash)],
            ["Operating Cash Flow", money(cf.operatingCashFlow)],
            ["Investing Cash Flow", money(cf.investingCashFlow)],
            ...cashFlowInvestingLines(cf).map((row) => [row.label, money(row.amount)]),
            ["Financing Cash Flow", money(cf.financingCashFlow)],
            ...cashFlowFinancingLines(cf).map((row) => [row.label, money(row.amount)]),
            ...(cf.cashReconciliation ? [["Cash reconciliation", money(cf.cashReconciliation)]] : []),
            ["Net Cash Change", money(cf.netCashChange)],
            ["Closing Cash", money(cf.closingCash ?? cf.endingCash)],
          ]) +
          "</div></div>";
      } else if (annualReportTab === "slate") {
        tabBody = slateTable(yearFilms, selected.year, showStreaming);
      } else {
        tabBody =
          "<h4>Financial &amp; Goal Scorecard</h4>" +
          '<div class="annual-scorecard-table">' +
          scorecardTable +
          "</div>" +
          "<h4>Executive Commentary &amp; Milestones</h4>" +
          (advice.length
            ? '<ul class="annual-highlights">' +
              advice.map((line) => "<li>" + esc(line) + "</li>").join("") +
              "</ul>"
            : '<p class="panel-hint">Steady operational execution across the fiscal year.</p>');
      }

      return panel(
        "FY " +
          selected.year +
          (selected.manual ? " †" : "") +
          " · " +
          esc(reportStudio) +
          " Executive Annual Report",
        '<div class="annual-year-nav">' +
          btn("← Back to Annual Reports", "annualReportYear", "") +
          (prevReport ? btn("Previous Year · FY " + prevReport.year, "annualReportYear", prevReport.year) : "") +
          (nextReport ? btn("Next Year · FY " + nextReport.year, "annualReportYear", nextReport.year) : "") +
          "</div>" +
          '<div class="annual-card-header">' +
          '<span class="badge-gold">Closed Fiscal Year</span> ' +
          (prevReport
            ? yoyBadge(values.Revenue, prev.Revenue) + " " + yoyBadge(values.Profit, prev.Profit) + " "
            : "") +
          btn(annualReportCopied ? "Copied ✓" : "Copy / Export Report", "copyAnnualReport", selected.year, "gold") +
          "</div>" +
          stats([
            ["Annual Revenue", money(values.Revenue || 0)],
            ["Net Profit", money(values.Profit || 0)],
            ["Releases", (values.Releases ?? values.Features ?? 0).toLocaleString("en-US")],
            ["Originals", (values.Originals ?? 0).toLocaleString("en-US")],
            ["Awards", (values.Awards ?? 0).toLocaleString("en-US")],
            ...(showStreaming
              ? [["Subscribers", values.Subscribers != null ? Number(values.Subscribers).toLocaleString("en-US") : "—"]]
              : []),
          ]) +
          '<div class="sub-tabs annual-report-tabs">' +
          tabBtn("scorecard", "Executive Scorecard & Commentary") +
          tabBtn("financials", "Full Annual Financial Statement") +
          tabBtn("slate", "Slate Performance Highlights") +
          "</div>" +
          tabBody +
          '<details class="fin-export-details"><summary>Plain-Text Export / Copy Source</summary>' +
          '<textarea class="fin-report-raw" readonly rows="8" aria-label="Plain text annual report">' +
          esc(exportText) +
          "</textarea></details>",
      );
    }

    const indexCards = e.reports
      .slice()
      .reverse()
      .map((report) => {
        const i = e.reports.findIndex((r) => Number(r.year) === Number(report.year));
        const values = closedValues(report);
        const prev = i > 0 ? closedValues(e.reports[i - 1]) : {};
        const reportStudio =
          report.studio || studioNameAt(s, Math.max(0, (Number(report.year) - (s.year || 2026) + 1) * 52 - 1));
        return (
          '<article class="annual-year-row">' +
          "<div><strong>FY " +
          report.year +
          (report.manual ? " †" : "") +
          "</strong><small>" +
          esc(reportStudio) +
          "</small></div>" +
          "<div><small>Annual Revenue</small><b>" +
          money(values.Revenue || 0) +
          "</b></div>" +
          "<div><small>Net Profit</small><b>" +
          money(values.Profit || 0) +
          "</b></div>" +
          "<div><small>YoY</small><span>" +
          (i > 0
            ? yoyBadge(values.Revenue, prev.Revenue) + " " + yoyBadge(values.Profit, prev.Profit)
            : '<span class="badge-muted annual-yoy">First year</span>') +
          "</span></div>" +
          "<div><small>Releases</small><b>" +
          (values.Releases ?? values.Features ?? 0).toLocaleString("en-US") +
          "</b></div>" +
          "<div><small>Awards</small><b>" +
          (values.Awards ?? 0).toLocaleString("en-US") +
          "</b></div>" +
          '<div class="annual-year-action">' +
          btn("View Report", "annualReportYear", report.year, "gold") +
          "</div></article>"
        );
      })
      .join("");

    return (
      ytdCard +
      panel(
        "Executive Annual Reports",
        e.reports.length
          ? '<p class="panel-hint">Open a closed fiscal year to review its scorecard, full annual financial statement, and slate highlights.</p>' +
            '<div class="annual-year-index">' +
            indexCards +
            "</div>"
          : '<p class="panel-hint">Closed fiscal-year reports appear here after each annual meeting.</p>',
      ) +
      goalsPanel
    );
  }
  function founderSettings() {
    return presidentCompensationPanel() + presidentTalentsPanel();
  }
  return {
    views: [marketplace, streaming, executives, reports],
    founderSettings,
    project,
    menu,
  };
}
