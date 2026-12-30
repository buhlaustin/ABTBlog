// Executive Overview UI — 6 Focused Sub-Views, Pure Inline SVG Charts, Period & Scope Selectors
import {
  EXECUTIVE_SUBVIEWS,
  buildExecutiveOverviewData,
  buildUnifiedReleaseCalendar,
  queryProductionsTable,
} from "./management.js";
import { DEPARTMENT_SPECS } from "./opex.js";
import {
  incomeStatementRevenueLines,
  incomeStatementExpenseLines,
  incomeStatementLineOptions,
  cashFlowOperatingLines,
  cashFlowInvestingLines,
  cashFlowFinancingLines,
  resolveReportingWindow,
} from "./corporate.js";
import { date } from "./world.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { subsidiaryLeadershipPanel } from "./phase4c-ui.js";
import { studioIdentityPanel } from "./corporate-ui.js";

export const MARKET_PERIODS = ["annual", "rolling", "lifetime"];
export const MARKET_SORT_KEYS = ["rank", "studio", "annualGross", "rolling52WeekGross", "share", "lifetimeBoxOffice"];

const MARKET_PERIOD_SORT = {
  annual: "annualGross",
  rolling: "rolling52WeekGross",
  lifetime: "lifetimeBoxOffice",
};

export function defaultMarketView() {
  return {
    query: "",
    hideZero: false,
    period: "annual",
    sort: "annualGross",
    dir: "desc",
  };
}

export function normalizeMarketView(raw = {}) {
  const base = defaultMarketView();
  const view = { ...base, ...raw };
  view.query = String(view.query || "");
  view.hideZero = Boolean(view.hideZero);
  view.period = MARKET_PERIODS.includes(view.period) ? view.period : "annual";
  view.sort = MARKET_SORT_KEYS.includes(view.sort) ? view.sort : MARKET_PERIOD_SORT[view.period];
  view.dir = view.dir === "asc" ? "asc" : "desc";
  return view;
}

export function applyMarketPeriod(rawView, period) {
  const view = normalizeMarketView(rawView);
  view.period = MARKET_PERIODS.includes(period) ? period : "annual";
  view.sort = MARKET_PERIOD_SORT[view.period];
  view.dir = "desc";
  return view;
}

export function marketPeriodGross(row, period) {
  if (period === "rolling") return Number(row?.rolling52WeekGross) || 0;
  if (period === "lifetime") return Number(row?.lifetimeBoxOffice) || 0;
  return Number(row?.annualGross) || 0;
}

export function marketShareLabel(period) {
  if (period === "rolling") return "Rolling 52W Share";
  if (period === "lifetime") return "Lifetime Share";
  return "Annual Share";
}

function lifetimeShareOf(row, lifetimeDen) {
  if (!(lifetimeDen > 0)) return 0;
  return Number(((100 * (Number(row?.lifetimeBoxOffice) || 0)) / lifetimeDen).toFixed(2));
}

export function marketPeriodShare(row, period, lifetimeDen = 0) {
  if (period === "rolling") return Number(row?.rollingShare) || 0;
  if (period === "lifetime") return lifetimeShareOf(row, lifetimeDen);
  return Number(row?.annualMarketShare) || 0;
}

function assignPeriodRanks(rows, period) {
  const ranked = [...rows].sort((a, b) => {
    const gross = marketPeriodGross(b, period) - marketPeriodGross(a, period);
    if (gross) return gross;
    const lifetime = (Number(b.lifetimeBoxOffice) || 0) - (Number(a.lifetimeBoxOffice) || 0);
    if (lifetime) return lifetime;
    return String(a.studio || "").localeCompare(String(b.studio || ""));
  });
  ranked.forEach((row, idx) => {
    row.rank = idx + 1;
  });
  return rows;
}

export function queryMarketCompetitors(competitors, rawView = {}) {
  const view = normalizeMarketView(rawView);
  const source = Array.isArray(competitors) ? competitors : [];
  const lifetimeDen = source.reduce((n, row) => n + (Number(row.lifetimeBoxOffice) || 0), 0);
  const q = view.query.trim().toLowerCase();
  const decorated = source.map((row) => ({
    ...row,
    share: marketPeriodShare(row, view.period, lifetimeDen),
    periodGross: marketPeriodGross(row, view.period),
  }));
  assignPeriodRanks(decorated, view.period);
  const matched = decorated.filter((row) => {
    if (q && !String(row.studio || "").toLowerCase().includes(q)) return false;
    if (view.hideZero && !(row.periodGross > 0)) return false;
    return true;
  });
  const dir = view.dir === "asc" ? 1 : -1;
  matched.sort((a, b) => {
    let cmp = 0;
    if (view.sort === "studio") cmp = String(a.studio || "").localeCompare(String(b.studio || ""));
    else if (view.sort === "rank") cmp = (Number(a.rank) || 0) - (Number(b.rank) || 0);
    else cmp = (Number(a[view.sort]) || 0) - (Number(b[view.sort]) || 0);
    if (cmp === 0) cmp = (Number(a.rank) || 0) - (Number(b.rank) || 0);
    if (cmp === 0) cmp = String(a.studio || "").localeCompare(String(b.studio || ""));
    return cmp * dir;
  });
  return {
    view,
    rows: matched,
    shown: matched.length,
    total: source.length,
    playerVisible: matched.some((row) => row.isPlayer),
  };
}

function renderDepartmentHeadcountTable(rows, esc) {
  const body = (rows || [])
    .map((d) => {
      const staff = d.inHouseStaff + (d.hasVp ? " + 1 VP" : "") + (d.contractors ? " / " + d.contractors + " ext" : "");
      return (
        "<tr>" +
        "<td>" + esc(d.name) + "</td>" +
        '<td class="dept-lead">' + esc(d.headTitle) + "</td>" +
        "<td>" + esc(d.reportsTo) + "</td>" +
        "<td>" + staff + "</td>" +
        "<td>" + esc(d.mode) + "</td>" +
        "<td>" + esc(d.workArrangement) + "</td>" +
        "</tr>"
      );
    })
    .join("");
  return (
    '<div class="dept-headcount-wrap"><table class="dept-headcount-table">' +
    "<thead><tr>" +
    "<th>Department</th><th>Leadership</th><th>Reports To</th><th>Staff (In / Contr.)</th><th>Model</th><th>Arrangement</th>" +
    "</tr></thead><tbody>" +
    body +
    "</tbody></table></div>"
  );
}

function marketSortButton(label, key, view, btn) {
  const active = view.sort === key;
  const arrow = active ? (view.dir === "asc" ? " ↑" : " ↓") : "";
  return btn(label + arrow, "marketSort", key, active ? "selected" : "");
}

function renderMarketComparisonTable(mkt, state, h) {
  const { btn, esc, money } = h;
  const result = queryMarketCompetitors(mkt.competitors, {
    query: state.marketQuery,
    hideZero: state.marketHideZero,
    period: state.marketPeriod,
    sort: state.marketSort,
    dir: state.marketDir,
  });
  const view = result.view;
  const shareLabel = marketShareLabel(view.period);
  const periodOpts =
    '<option value="annual"' + (view.period === "annual" ? " selected" : "") + ">Annual</option>" +
    '<option value="rolling"' + (view.period === "rolling" ? " selected" : "") + ">Rolling 52W</option>" +
    '<option value="lifetime"' + (view.period === "lifetime" ? " selected" : "") + ">Lifetime</option>";
  const toolbar =
    '<div class="market-toolbar" data-market-toolbar>' +
    '<label>Search<input type="search" name="marketQuery" value="' +
    esc(view.query) +
    '" placeholder="Studio name" autocomplete="off"></label>' +
    '<label class="market-hide-zero"><input type="checkbox" name="marketHideZero"' +
    (view.hideZero ? " checked" : "") +
    "> Hide $0</label>" +
    '<label>Period<select name="marketPeriod">' +
    periodOpts +
    "</select></label>" +
    '<span class="market-match-count">' +
    result.shown +
    " of " +
    result.total +
    " studios</span></div>";

  if (!result.total) {
    return toolbar + '<p class="panel-hint">No studios to compare yet.</p>';
  }
  if (!result.shown) {
    return toolbar + '<p class="panel-hint">No studios match these filters.</p>';
  }

  const head =
    "<thead><tr>" +
    "<th>" + marketSortButton("Rank", "rank", view, btn) + "</th>" +
    "<th>" + marketSortButton("Studio", "studio", view, btn) + "</th>" +
    "<th>" + marketSortButton("Annual WW Gross", "annualGross", view, btn) + "</th>" +
    "<th>" + marketSortButton("Rolling 52W Gross", "rolling52WeekGross", view, btn) + "</th>" +
    "<th>" + marketSortButton(shareLabel, "share", view, btn) + "</th>" +
    "<th>" + marketSortButton("Lifetime WW Gross", "lifetimeBoxOffice", view, btn) + "</th>" +
    "</tr></thead>";
  const body = result.rows
    .map((c) => {
      const studio = c.isPlayer ? "<strong>" + esc(c.studio) + " (You)</strong>" : esc(c.studio);
      return (
        '<tr class="' + (c.isPlayer ? "market-player-row" : "") + '"' + (c.isPlayer ? ' data-market-player="1"' : "") + ">" +
        "<td>#" + c.rank + "</td>" +
        '<td class="market-studio">' + studio + "</td>" +
        "<td>" + money(c.annualGross) + "</td>" +
        "<td>" + money(c.rolling52WeekGross) + "</td>" +
        "<td>" + c.share + "%</td>" +
        "<td>" + money(c.lifetimeBoxOffice) + "</td>" +
        "</tr>"
      );
    })
    .join("");
  return (
    toolbar +
    '<div class="scroll market-table-wrap"><table class="market-table">' +
    head +
    "<tbody>" +
    body +
    "</tbody></table></div>"
  );
}

function fmtDelta(val, money, pct = null) {
  if (val == null) return "";
  const sign = val >= 0 ? "+" : "";
  const cls = val >= 0 ? "delta-pos" : "delta-neg";
  const pctStr = pct != null ? " (" + (pct >= 0 ? "+" : "") + pct + "%)" : "";
  return '<span class="exec-delta ' + cls + '">' + sign + money(val) + pctStr + " vs prior</span>";
}

function renderRevNetSvg(buckets, money) {
  if (!buckets.length) return '<p class="panel-hint">No ledger activity in this period yet.</p>';
  const w = 540;
  const h = 190;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const maxVal = Math.max(
    100,
    ...buckets.map((b) => Math.max(b.revenue, Math.abs(b.netIncome), b.expenses)),
  );
  const minVal = Math.min(0, ...buckets.map((b) => b.netIncome));
  const range = Math.max(1, maxVal - minVal);
  const yOf = (v) => padT + innerH - ((v - minVal) / range) * innerH;
  const zeroY = yOf(0);
  const step = innerW / buckets.length;
  const barW = Math.max(10, Math.min(34, step * 0.48));

  const bars = buckets
    .map((b, i) => {
      const cx = padL + i * step + step / 2;
      const revY = yOf(b.revenue);
      const revH = Math.max(1, zeroY - revY);
      return (
        '<rect x="' + (cx - barW / 2).toFixed(1) + '" y="' + revY.toFixed(1) +
        '" width="' + barW.toFixed(1) + '" height="' + revH.toFixed(1) +
        '" rx="3" fill="#c9a84c" opacity="0.85"><title>' + b.label + " Rev: " + money(b.revenue) + "</title></rect>" +
        '<text x="' + cx.toFixed(1) + '" y="' + (h - 8) + '" text-anchor="middle" fill="#9ca3af" font-size="10">' + b.label + "</text>"
      );
    })
    .join("");

  const pts = buckets
    .map((b, i) => {
      const cx = padL + i * step + step / 2;
      return cx.toFixed(1) + "," + yOf(b.netIncome).toFixed(1);
    })
    .join(" ");

  const dots = buckets
    .map((b, i) => {
      const cx = padL + i * step + step / 2;
      const cy = yOf(b.netIncome);
      const col = b.netIncome >= 0 ? "#52b788" : "#e07a5f";
      return '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="3.5" fill="' + col + '"><title>' + b.label + " Net: " + money(b.netIncome) + "</title></circle>";
    })
    .join("");

  return (
    '<svg class="exec-chart-svg" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="Operating Revenue and Net Operating Income Trend">' +
    '<line x1="' + padL + '" y1="' + zeroY.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + zeroY.toFixed(1) + '" stroke="#4b5563" stroke-dasharray="3 3" />' +
    '<text x="4" y="' + (padT + 8) + '" fill="#9ca3af" font-size="10">' + money(maxVal) + "</text>" +
    '<text x="4" y="' + (zeroY + 4).toFixed(1) + '" fill="#9ca3af" font-size="10">$0</text>' +
    bars +
    '<polyline fill="none" stroke="#52b788" stroke-width="2.2" points="' + pts + '" />' +
    dots +
    "</svg>"
  );
}

function renderCashValSvg(buckets, money) {
  if (!buckets.length) return '<p class="panel-hint">No cash or valuation history yet.</p>';
  const w = 540;
  const h = 190;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const maxVal = Math.max(100, ...buckets.map((b) => Math.max(b.cashEnd, b.valuationEst)));
  const minVal = Math.min(0, ...buckets.map((b) => b.cashEnd));
  const range = Math.max(1, maxVal - minVal);
  const yOf = (v) => padT + innerH - ((v - minVal) / range) * innerH;
  const step = innerW / Math.max(1, buckets.length - 1);

  const xOf = (i) => (buckets.length === 1 ? padL + innerW / 2 : padL + i * step);
  const cashPts = buckets.map((b, i) => xOf(i).toFixed(1) + "," + yOf(b.cashEnd).toFixed(1)).join(" ");
  const valPts = buckets.map((b, i) => xOf(i).toFixed(1) + "," + yOf(b.valuationEst).toFixed(1)).join(" ");
  const labels = buckets
    .map((b, i) => '<text x="' + xOf(i).toFixed(1) + '" y="' + (h - 8) + '" text-anchor="middle" fill="#9ca3af" font-size="10">' + b.label + "</text>")
    .join("");

  return (
    '<svg class="exec-chart-svg" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="Cash and Valuation Trajectory">' +
    '<text x="4" y="' + (padT + 8) + '" fill="#9ca3af" font-size="10">' + money(maxVal) + "</text>" +
    '<text x="4" y="' + (yOf(0) + 4).toFixed(1) + '" fill="#9ca3af" font-size="10">$0</text>' +
    '<polyline fill="none" stroke="#5b8fd9" stroke-width="2.4" points="' + valPts + '" />' +
    '<polyline fill="none" stroke="#c9a84c" stroke-width="2.4" points="' + cashPts + '" />' +
    labels +
    "</svg>"
  );
}

function renderOpexMixSvg(opexMix, money) {
  const total = opexMix.reduce((a, x) => a + x.value, 0);
  if (!total) return '<p class="panel-hint">No operating expenses recorded in this period.</p>';
  const w = 540;
  const h = 44;
  let x = 0;
  const rects = opexMix
    .map((seg) => {
      const segW = Math.max(2, (seg.value / total) * w);
      const out =
        '<rect x="' + x.toFixed(1) + '" y="8" width="' + segW.toFixed(1) +
        '" height="24" fill="' + seg.color + '"><title>' + seg.label + ": " + money(seg.value) + "</title></rect>";
      x += segW;
      return out;
    })
    .join("");
  const legend =
    '<div class="exec-chart-legend">' +
    opexMix
      .map(
        (seg) =>
          '<span><i style="background:' + seg.color + '"></i>' +
          seg.label + ": <strong>" + money(seg.value) + "</strong> (" + Math.round((seg.value / total) * 100) + "%)</span>",
      )
      .join("") +
    "</div>";
  return (
    '<svg class="exec-chart-svg exec-opex-svg" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="Operating Expense Mix">' +
    rects +
    "</svg>" +
    legend
  );
}

export function executiveOverviewPanel(s, state, h) {
  const { panel, stats, table, select, btn, esc, money } = h;
  const subView = state.execSubView || "overview";
  const period = state.execPeriod || "trailing_52w";
  const scope = state.execScope || "consolidated";
  const data = buildExecutiveOverviewData(s, { period, scope });
  const hdr = data.header;
  const inc = data.financials.incomeStatement;
  const cf = data.financials.cashFlow;
  const bs = data.financials.balanceSheet;
  const reportWindow = resolveReportingWindow(s, { period });
  const lineOpts = incomeStatementLineOptions(s, reportWindow.afterWeek, reportWindow.endWeek, inc);
  const wf = data.workforce.summary;

  // 1. Executive Summary Header Banner + Period & Scope Selectors + Export Actions
  const periodSelect =
    '<label class="exec-ctrl">Period<select name="execPeriod">' +
    hdr.periods
      .map((p) => '<option value="' + esc(p.id) + '"' + (p.id === hdr.period ? " selected" : "") + ">" + esc(p.label) + "</option>")
      .join("") +
    "</select></label>";

  const scopeSelect =
    hdr.scopeOptions.length > 1
      ? '<label class="exec-ctrl">Scope<select name="execScope">' +
        hdr.scopeOptions
          .map((o) => '<option value="' + esc(o.id) + '"' + (o.id === hdr.scope ? " selected" : "") + ">" + esc(o.label) + "</option>")
          .join("") +
        "</select></label>"
      : '<span class="exec-scope-pill">Scope: Standalone Parent</span>';

  const headerHtml =
    '<section class="exec-header-banner">' +
    '<div class="exec-header-top">' +
    "<div>" +
    '<div class="exec-eyebrow">EXECUTIVE OVERVIEW · ' + esc(hdr.lifecycleStage.toUpperCase()) + " · " + esc(hdr.publicStatus.toUpperCase()) + (hdr.ticker ? " ($" + esc(hdr.ticker) + ")" : "") + "</div>" +
    "<h3>" + esc(hdr.studio) + "</h3>" +
    '<p class="exec-meta">President: <strong>' + esc(hdr.president) + "</strong> · Founded " + esc(hdr.foundingDate) + " (" + esc(hdr.operatingHistory) + ") · Subsidiaries: <strong>" + hdr.subsidiaryCount + "</strong></p>" +
    "</div>" +
    '<div class="exec-header-actions">' +
    periodSelect +
    scopeSelect +
    btn(state.execCopied ? "Summary Copied ✓" : "Copy Executive Summary", "copyExecSummary", "", "gold") +
    btn("Print / Export", "printExecSummary", "") +
    "</div></div>" +
    '<div class="exec-header-kpis">' +
    '<div class="exec-kpi"><small>Market Valuation</small><strong>' + money(hdr.marketValuation) + "</strong></div>" +
    '<div class="exec-kpi"><small>Founder Ownership</small><strong>' + Number(hdr.founderOwnershipPct || 0).toFixed(2) + "%</strong></div>" +
    '<div class="exec-kpi"><small>Operating Revenue (' + esc(hdr.periodLabel) + ')</small><strong>' + money(inc.totalRevenue) + "</strong>" + fmtDelta(hdr.deltas.revenueDelta, money, hdr.deltas.revenueDeltaPct) + "</div>" +
    '<div class="exec-kpi"><small>Net Operating Income</small><strong>' + money(inc.netOperatingIncome) + "</strong>" + fmtDelta(hdr.deltas.netIncomeDelta, money) + "</div>" +
    '<div class="exec-kpi"><small>Cash on Hand</small><strong>' + money(cf.endingCash) + "</strong></div>" +
    (hdr.isPublic ? '<div class="exec-kpi"><small>Share Price ($' + esc(hdr.ticker) + ")</small><strong>" + money(hdr.sharePrice) + "</strong></div>" : "") +
    "</div></section>";

  // 2. Six Focused Sub-View Tabs
  const subTabsHtml =
    '<div class="sub-tabs exec-sub-tabs">' +
    EXECUTIVE_SUBVIEWS.map((t) => btn(t.label, "execSubView", t.id, t.id === subView ? "selected" : "")).join("") +
    "</div>";

  // 3. Render Active Sub-View Only (No Giant Stacked Scroll)
  let bodyHtml = "";

  if (subView === "overview") {
    const alertsHtml = data.alerts.length
      ? '<div class="exec-alerts-list">' +
        data.alerts
          .map(
            (al) =>
              '<div class="exec-alert exec-alert-' + esc(al.severity) + '">' +
              "<div><span class=\"exec-badge\">" + esc(al.category) + "</span> <strong>" + esc(al.title) + "</strong><p>" + esc(al.detail) + "</p></div>" +
              btn(al.actionLabel, "page", al.targetPage) +
              "</div>",
          )
          .join("") +
        "</div>"
      : '<p class="panel-hint">All executive indicators are within healthy operating ranges.</p>';

    const structureHtml = data.tree.children.length
      ? table(
          "Entity|Type|Ownership|Operating Revenue|Operating Expenses|Net",
          data.financials.entityBreakdown.subsidiaries.map((sub) => [
            esc(sub.name),
            esc(sub.kind),
            "100%",
            money(sub.revenue),
            money(sub.expenses),
            money(sub.netIncome),
          ]),
        )
      : '<p class="panel-hint">Operating as a standalone parent studio. Acquired studios and formed subsidiaries appear here with full Consolidated / Parent / Subsidiary scope switching.</p>';

    bodyHtml =
      panel(
        "Executive Scorecard · " + esc(hdr.periodLabel) + " (" + esc(hdr.scopeLabel) + ")",
        stats([
          ["Operating Revenue", money(inc.totalRevenue)],
          ["Operating Expenses", money(inc.totalExpenses)],
          ["Net Operating Income", money(inc.netOperatingIncome)],
          ["Operating Margin", inc.operatingMarginPct + "%"],
          ["Financing Cash Flow (Separate)", money(cf.financingCashFlow)],
          ["Total Employees", String(wf.totalEmployees)],
          ["Active Pipeline", data.operations.activePipeline.length + " films · " + data.operations.tvShows.length + " TV"],
          ["Industry Rank", "#" + data.market.playerRank + " (" + data.market.annualMarketShare + "% share)"],
        ]),
      ) +
      panel("Strategic Briefing & Prioritized Alerts (" + data.alerts.length + ")", alertsHtml) +
      panel("Corporate Structure & Entity Scope", structureHtml) +
      studioIdentityPanel(s, h);
  } else if (subView === "financials") {
    bodyHtml =
      panel(
        "Authoritative Income Statement & Cash Flow · " + esc(hdr.periodLabel) + " (" + esc(hdr.scopeLabel) + ")",
        '<p class="panel-hint">Single authoritative financial ledger shared with Finances, Annual Reports, and Studio Archives. Debt draws, credit lines, bonds, equity raises, and IPO proceeds are strictly reported under Financing Cash Flows — never Operating Revenue.</p>' +
        stats([
          ["Operating Revenue", money(inc.totalRevenue)],
          ["Operating Expenses", money(inc.totalExpenses)],
          ["Net Operating Income", money(inc.netOperatingIncome)],
          ["Operating Cash Flow", money(cf.operatingCashFlow)],
          ["Investing Cash Flow", money(cf.investingCashFlow)],
          ["Financing Cash Flow", money(cf.financingCashFlow)],
          ["Debt Draws (Non-Operating)", money(cf.debtInflows)],
          ["Equity Raises (Non-Operating)", money(cf.equityInflows)],
        ]) +
        '<div class="grid"><div><h4>Operating Revenue Segments</h4>' +
        table("Revenue Stream|Amount", [
          ...incomeStatementRevenueLines(inc, lineOpts).map((row) => [row.label, money(row.amount)]),
          ["<strong>Total Operating Revenue</strong>", "<strong>" + money(inc.totalRevenue) + "</strong>"],
        ]) +
        "<h4>Operating Expense Segments</h4>" +
        table("Expense|Amount", [
          ...incomeStatementExpenseLines(inc, lineOpts).map((row) => [row.label, money(-row.amount)]),
          ["<strong>Total Operating Expenses</strong>", "<strong>" + money(-inc.totalExpenses) + "</strong>"],
        ]) +
        "<h4>Cash Flow</h4>" +
        table("Cash Flow Activity|Amount", [
          ["Opening Cash", money(cf.openingCash)],
          ["Operating Cash Flow", money(cf.operatingCashFlow)],
          ...cashFlowOperatingLines(cf, inc).map((row) => [row.label, money(row.amount)]),
          ["Investing Cash Flow", money(cf.investingCashFlow)],
          ...cashFlowInvestingLines(cf).map((row) => [row.label, money(row.amount)]),
          ["Financing Cash Flow", money(cf.financingCashFlow)],
          ...cashFlowFinancingLines(cf).map((row) => [row.label, money(row.amount)]),
          ...(cf.scopeCashAdjustment ? [["Cash movements outside this view", money(cf.scopeCashAdjustment)]] : []),
          ...(cf.cashReconciliation ? [["Cash reconciliation", money(cf.cashReconciliation)]] : []),
          ["Net Cash Change", money(cf.netCashChange)],
          ["<strong>Closing Cash</strong>", "<strong>" + money(cf.closingCash ?? cf.endingCash) + "</strong>"],
        ]) +
        "</div><div><h4>Balance Sheet Snapshot</h4>" +
        table("Account|Value", [
          ["Cash & Equivalents", money(bs.assets.cash)],
          ["Total Assets", money(bs.assets.total)],
          ["Total Liabilities", money(bs.liabilities.total)],
          ["Net Worth (Book Equity)", money(bs.equity.netWorth)],
          ["Market Valuation", money(bs.marketValuation)],
          ["Reconciliation Status", bs.reconciles ? "Balanced ✓" : "Check"],
        ]) +
        "</div></div>",
      ) +
      panel(
        "Financial Trend Charts",
        '<div class="exec-charts-grid">' +
        '<div><h4>Operating Revenue (Bars) &amp; Net Operating Income (Line)</h4>' +
        renderRevNetSvg(data.trends.buckets, money) +
        "</div><div><h4>Cash Balance (Gold) &amp; Valuation Trajectory (Blue)</h4>" +
        renderCashValSvg(data.trends.buckets, money) +
        "</div></div>" +
        "<h4>Operating Expense Mix</h4>" +
        renderOpexMixSvg(data.trends.opexMix, money),
      );
  } else if (subView === "workforce") {
    const cl = data.workforce.corporateLife;
    const org = data.workforce.org;
    const deptIds = DEPARTMENT_SPECS.map((d) => d.id).join(",");
    bodyHtml =
      panel(
        "Authoritative Workforce Reconciliation",
        stats([
          ["Total Employees", String(wf.totalEmployees)],
          ["Department Staff", String(wf.departmentStaff)],
          ["Automatic Department Heads (VPs)", String(wf.departmentHeads)],
          ["C-Suite Executives", String(wf.executives)],
          ["President", String(wf.president)],
          ["Outsourced Contractors (Separate)", String(wf.outsourcedContractors)],
          ["Weekly Structural OpEx", money(data.workforce.burn.weeklyOpex || 0)],
          ["Annualized Structural OpEx", money(data.workforce.burn.annualizedOpex || 0)],
        ]),
      ) +
      panel(
        "Corporate Culture, Morale & Retention",
        stats([
          ["Company Morale", cl.morale + "/100"],
          ["Employer Reputation", cl.employerReputation + "/100"],
          ["Leadership Confidence", cl.leadershipConfidence + "/100"],
          ["Culture Profile", esc(cl.cultureProfile || "Balanced")],
          ["Retention Risk", esc(cl.retentionRisk || "Low")],
          ["Weekly Benefits Spend", money(cl.benefitsSummary?.weeklyCost || 0)],
        ]) +
        '<div class="report-toolbar">' + btn("Manage Corporate Life", "page", 37) + btn("Manage OpEx & Staffing", "page", 31) + "</div>",
      ) +
      panel(
        "Executive Org Chart & Department Payroll",
        table(
          "Seat|Department|Executive|Skill|Base Salary/yr|Equity|Satisfaction|Source",
          org.cSuite.map((e) => [
            esc(e.role),
            esc(e.department || "—"),
            esc(e.holder) + (e.isPlayer ? " (Founder)" : ""),
            e.skill,
            money(e.baseSalary),
            Number(e.equityPct || 0).toFixed(2) + "%",
            e.satisfaction == null ? "—" : e.satisfaction + "/100",
            esc(e.source || "—"),
          ]),
        ) +
        "<h4>Department Leadership &amp; Headcount (" + wf.departmentHeads + " Active Auto VPs)</h4>" +
        renderDepartmentHeadcountTable(org.departmentHeads, esc) +
        '<div class="report-toolbar">' +
        '<button type="button" data-action="mgmtBulk" data-op="bulkDepartmentMode" data-dept-ids="' + esc(deptIds) + '" data-mode="hybrid">Set All Departments Hybrid</button>' +
        '<button type="button" data-action="mgmtBulk" data-op="bulkDepartmentMode" data-dept-ids="' + esc(deptIds) + '" data-mode="inhouse">Set All Departments In-House</button>' +
        "</div>",
      ) +
      subsidiaryLeadershipPanel(s, { panel, table, esc, money });
  } else if (subView === "operations") {
    const ops = data.operations;
    const cal = buildUnifiedReleaseCalendar(s, {
      query: state.calQuery || "",
      type: state.calType || "All",
      sortBy: state.calSort || "week",
      sortDir: state.calDir || "asc",
      page: state.calPage || 1,
      pageSize: 15,
    });
    const prods = queryProductionsTable(s, {
      query: state.prodQuery || "",
      kind: state.prodKind || "All",
      status: state.prodStatus || "All",
      sortBy: state.prodSort || "title",
      sortDir: state.prodDir || "asc",
      page: state.prodPage || 1,
      pageSize: 15,
    });
    const activeFilmIds = prods.items.filter((x) => x.kind === "Film" && x.status !== "Sold" && !["Library", "Cancelled"].includes(x.status)).map((x) => x.id).join(",");

    bodyHtml =
      panel(
        "Operations & Slate Performance (" + esc(hdr.scopeLabel) + ")",
        '<p class="panel-hint">Worldwide Box Office Gross reflects total ticket sales at theaters; Studio Net Receipts reflects your studio\'s actual revenue share.</p>' +
        stats([
          ["Active Films in Pipeline", String(ops.activePipeline.length)],
          ["Released Films", String(ops.releasedFilms.length)],
          ["TV Series", String(ops.tvShows.length)],
          ["Worldwide Box Office Gross", money(ops.totalWwGross)],
          ["Studio Net Film Receipts", money(ops.totalStudioReceipts)],
          ["Film Slate ROI", ops.roiPct + "%"],
          ["Avg Critics / Audience", ops.avgCritics + "% / " + ops.avgAudience + "%"],
          ["Avg Community Rating", ops.avgCommunity > 0 ? ops.avgCommunity + " / 10" : "—"],
          ["Major Awards Won", String(ops.awardsWon)],
        ]) +
        (ops.topFilms.length
          ? "<h4>Top Released Films</h4>" +
            table(
              "Title|Genre|Worldwide Gross|Studio Receipts|Cost|Net|Critics / Audience",
              ops.topFilms.map((f) => [
                btn(esc(f.title), "openFilmDb", f.dbId, "link"),
                esc(f.genre),
                money(f.wwGross),
                money(f.studioRevenue),
                money(f.cost),
                money(f.net),
                f.critics + "% / " + f.audience + "%",
              ]),
            )
          : '<p class="panel-hint">No released films in this scope yet.</p>'),
      ) +
      panel(
        "Studio-Wide Unified Release Calendar (" + cal.total + " items)",
        '<div class="archive-controls">' +
        '<label>Search<input type="search" name="calQuery" value="' + esc(state.calQuery || "") + '" placeholder="Title or studio..."></label>' +
        select("Type", "calType", ["All", "Film", "TV", "Re-Release", "Streaming"], state.calType || "All") +
        "</div>" +
        table(
          "Type|Title|Studio|Release|Status|Est. / Gross",
          cal.items.map((x) => [esc(x.type), esc(x.title), esc(x.studio), esc(x.dateLabel), esc(x.status), money(x.gross || 0)]),
        ),
      ) +
      panel(
        "Active Slate & Bulk Operations (" + prods.total + " titles)",
        '<div class="report-toolbar">' +
        (activeFilmIds
          ? '<button type="button" class="gold" data-action="mgmtBulk" data-op="bulkMarketingBoost" data-film-ids="' + esc(activeFilmIds) + '">Boost Marketing (Active Page)</button>' +
            '<button type="button" data-action="mgmtBulk" data-op="bulkShelve" data-film-ids="' + esc(activeFilmIds) + '">Shelve Active Films</button>'
          : "") +
        "</div>" +
        table(
          "Kind|Title|Genre|Stage|Release|Budget|Gross",
          prods.items.map((x) => [esc(x.kind), esc(x.title), esc(x.genre), esc(x.status), esc(x.releaseLabel), money(x.budget || 0), money(x.gross || 0)]),
        ),
      );
  } else if (subView === "market") {
    const mkt = data.market;
    bodyHtml = panel(
      "Market Position & Era-Accurate Competitor Comparison",
      '<p class="panel-hint">Studio names reflect the current simulation era. Worldwide Box Office Gross and Studio Operating Revenue are strictly separated.</p>' +
      stats([
        ["Studio Industry Rank (Annual)", "#" + mkt.playerRank + " of " + mkt.totalStudios],
        ["Annual Box Office Share", mkt.annualMarketShare + "%"],
        ["Rolling 52W Share", mkt.rollingShare + "%"],
        ["Your Worldwide Gross", money(mkt.playerWwGross)],
        ["Your Operating Revenue (" + esc(hdr.periodLabel) + ")", money(mkt.playerStudioRevenue)],
      ]) +
      renderMarketComparisonTable(mkt, state, h),
    );
  } else if (subView === "assets") {
    const a = data.assets;
    const ex = a.excessCapacity;
    const own = a.ownership;
    bodyHtml =
      panel(
        "Unified Facilities, Occupancy & Rival Leasing",
        stats([
          ["Owned Facilities", String(a.ownedFacilities)],
          ["Leased Facilities", String(a.leasedFacilities)],
          ["Facilities Book Value", money(a.facilitiesBookValue)],
          ["Weekly Upkeep & Leases", money(a.facilitiesWeeklyUpkeep)],
          ["Filming Capacity", a.activeFilming + " / " + a.filmingCapacity + " slots"],
          ["Post-Production Capacity", a.activePost + " / " + a.postCapacity + " slots"],
          ["Rival Lease Occupancy", Math.round((ex.occupancyRate || 0) * 100) + "% (" + (ex.activeLeases?.length || 0) + " active)"],
          ["Weekly Rival Lease Income", money(ex.weeklyRentalIncome || 0)],
        ]) +
        '<div class="report-toolbar">' + btn("Manage Real Estate", "page", 26) + btn("Manage R&D", "page", 34) + "</div>",
      ) +
      panel(
        "R&D, IP Portfolio & Capital Structure",
        stats([
          ["R&D Breakthroughs Unlocked", String(a.novuxUnlocked)],
          ["Active Franchises", String(a.activeFranchises)],
          ["Licensed / Owned IPs", String(a.ownedIps)],
          ["Founder Ownership", Number(own.founderPct || 0).toFixed(2) + "%"],
          ["External Investors", Number(own.investorPct || 0).toFixed(2) + "%"],
          ["Total Debt & Bonds", money(a.debtTotal)],
          ["Borrowing Limit", money(a.creditLimit)],
          ["Credit Headroom", money(a.creditHeadroom)],
          ["Dividends Paid (" + esc(hdr.periodLabel) + ")", money(a.dividendsPaid)],
          ["Share Buybacks (" + esc(hdr.periodLabel) + ")", money(a.shareBuybacks)],
          ...(own.isPublic
            ? [
                ["Public Ticker", "$" + esc(own.ticker || "STUD")],
                ["Share Price", money(own.sharePrice || 0)],
                ["Market Cap", money(own.valuation || 0)],
              ]
            : []),
        ]) +
        table(
          "Shareholder|Category|Shares|Ownership %|Invested",
          (own.shareholders || []).map((sh) => [
            esc(sh.name),
            esc(sh.category),
            String(sh.shares || 0),
            Number(sh.pct || 0).toFixed(2) + "%",
            money(sh.investedAmount || 0),
          ]),
        ),
      );
  }

  return '<div class="exec-overview-root">' + headerHtml + subTabsHtml + bodyHtml + "</div>";
}
