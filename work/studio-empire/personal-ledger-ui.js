// Personal cash ledger for Personal Career → Wealth & Compensation.
// Reads recorded cash movements; never writes amounts.
import { date } from "./world.js";
import { exact as formatExact } from "./currency.js";
import { compensationSummary, yearOf } from "./president-comp.js";
import { initCareer, isFounderShareSaleEarning } from "./career.js";
import { initPersonalCredit } from "./personal-credit.js";
import { initPersonalLife } from "./personal-wealth.js";
import { initPersonalLifeJournal } from "./personal-life.js";

export const PERSONAL_LEDGER_PAGE_SIZE = 25;
export const PERSONAL_LEDGER_CATEGORIES = [
  "Compensation",
  "Dividends",
  "Share sales",
  "Credit",
  "Lifestyle",
  "Personal life",
  "Studio funding",
];
export const PERSONAL_LEDGER_SORT_KEYS = ["date", "description", "category", "amount"];

const COMP_CATEGORY = {
  execSalary: "Compensation",
  execBonus: "Compensation",
  writing: "Compensation",
  directing: "Compensation",
  acting: "Compensation",
  producing: "Compensation",
  showrunning: "Compensation",
  backend: "Compensation",
  dividend: "Dividends",
  shareSale: "Share sales",
};

const CREDIT_CATEGORY = {
  borrow: "Credit",
  draw: "Credit",
  charge: "Credit",
  repay: "Credit",
  payoff: "Credit",
  autopay: "Credit",
  missed: "Credit",
  contribute: "Studio funding",
  "owner-loan": "Studio funding",
  "owner-repay": "Studio funding",
};

export function defaultPersonalLedgerView() {
  return {
    page: 1,
    query: "",
    category: "all",
    year: "all",
    sort: "date",
    dir: "desc",
  };
}

export function normalizePersonalLedgerView(raw = {}) {
  const base = defaultPersonalLedgerView();
  const view = { ...base, ...raw };
  view.page = Math.max(1, Math.floor(Number(view.page) || 1));
  view.query = String(view.query || "");
  view.category = PERSONAL_LEDGER_CATEGORIES.includes(view.category) ? view.category : "all";
  view.year = view.year === "all" || view.year === "" || view.year == null ? "all" : String(view.year);
  view.sort = PERSONAL_LEDGER_SORT_KEYS.includes(view.sort) ? view.sort : "date";
  view.dir = view.dir === "asc" ? "asc" : "desc";
  return view;
}

export function signedPersonalExact(n) {
  const v = Number(n) || 0;
  if (Math.round(v * 1000) === 0) return "$0";
  const body = formatExact(Math.abs(v));
  return (v > 0 ? "+" : "-") + body;
}

function pushRow(rows, s, { week, description, category, amount, source }) {
  const amt = Number(amount) || 0;
  const desc = String(description || "Personal cash");
  const cat = PERSONAL_LEDGER_CATEGORIES.includes(category) ? category : "Compensation";
  rows.push({
    week: Math.max(0, Math.round(Number(week) || 0)),
    year: yearOf(s, week || 0),
    dateLabel: date(s, week || 0),
    description: desc,
    category: cat,
    amount: amt,
    source: source || cat,
    searchText: (desc + " " + cat + " " + (source || "")).toLowerCase(),
  });
}

export function collectPersonalLedgerRows(s) {
  const rows = [];
  const cs = compensationSummary(s);
  for (const r of cs.rows || []) {
    const category = COMP_CATEGORY[r.bucket] || (isFounderShareSaleEarning(r) ? "Share sales" : "Compensation");
    const description = r.projectTitle
      ? r.projectTitle + (r.source ? " · " + r.source : "")
      : r.source || r.role || "Compensation";
    pushRow(rows, s, {
      week: r.week,
      description,
      category,
      amount: r.amount,
      source: r.source || r.role || category,
    });
  }

  const pc = initPersonalCredit(s);
  for (const e of pc.log || []) {
    if (!e) continue;
    pushRow(rows, s, {
      week: e.week,
      description: e.label || "Credit activity",
      category: CREDIT_CATEGORY[e.kind] || "Credit",
      amount: e.amount,
      source: e.kind || "credit",
    });
  }

  const life = initPersonalLife(s);
  for (const e of life.personalSpendLog || []) {
    if (!e) continue;
    pushRow(rows, s, {
      week: e.week,
      description: e.label || "Lifestyle spending",
      category: "Lifestyle",
      amount: e.amount,
      source: e.kind || "lifestyle",
    });
  }

  const journal = initPersonalLifeJournal(s);
  for (const e of journal.timeline || []) {
    if (!e || !Number(e.amount)) continue;
    pushRow(rows, s, {
      week: e.week,
      description: e.label || e.detail || "Personal life",
      category: "Personal life",
      amount: e.amount,
      source: e.category || "personal-life",
    });
  }

  return rows;
}

function compareRows(a, b, sort, dir) {
  const mul = dir === "asc" ? 1 : -1;
  if (sort === "amount") return (a.amount - b.amount) * mul || (b.week - a.week);
  if (sort === "description") return a.description.localeCompare(b.description) * mul || (b.week - a.week);
  if (sort === "category") return a.category.localeCompare(b.category) * mul || (b.week - a.week);
  return (a.week - b.week) * mul || a.description.localeCompare(b.description);
}

export function queryPersonalLedger(s, rawView = {}) {
  const view = normalizePersonalLedgerView(rawView);
  const decorated = collectPersonalLedgerRows(s);
  const q = view.query.trim().toLowerCase();
  const matched = [];
  for (const row of decorated) {
    if (view.category !== "all" && row.category !== view.category) continue;
    if (view.year !== "all" && String(row.year) !== String(view.year)) continue;
    if (q && !row.searchText.includes(q)) continue;
    matched.push(row);
  }
  matched.sort((a, b) => compareRows(a, b, view.sort, view.dir));

  let moneyIn = 0;
  let moneyOut = 0;
  for (const row of matched) {
    if (row.amount > 0) moneyIn += row.amount;
    else if (row.amount < 0) moneyOut += Math.abs(row.amount);
  }

  const years = [...new Set(decorated.map((r) => r.year))].sort((a, b) => b - a);
  const pageSize = PERSONAL_LEDGER_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(matched.length / pageSize) || 1);
  const page = Math.min(totalPages, view.page);
  const start = (page - 1) * pageSize;
  const pageRows = matched.slice(start, start + pageSize);

  return {
    view: { ...view, page },
    matched,
    pageRows,
    page,
    totalPages,
    pageSize,
    start,
    years,
    totals: {
      count: matched.length,
      moneyIn,
      moneyOut,
      net: moneyIn - moneyOut,
    },
    ledgerCount: decorated.length,
    filtersOn: Boolean(q) || view.category !== "all" || view.year !== "all",
  };
}

function option(esc, value, label, selected) {
  return (
    '<option value="' +
    esc(value) +
    '"' +
    (String(selected) === String(value) ? " selected" : "") +
    ">" +
    esc(label) +
    "</option>"
  );
}

function sortButton(label, key, view, btn) {
  const active = view.sort === key;
  const arrow = active ? (view.dir === "asc" ? " ↑" : " ↓") : "";
  return btn(label + arrow, "personalLedgerSort", key, active ? "selected" : "");
}

function amountCell(amount, esc) {
  const cls = amount > 0 ? "ledger-in" : amount < 0 ? "ledger-out" : "ledger-zero";
  return '<span class="' + cls + '">' + esc(signedPersonalExact(amount)) + "</span>";
}

export function personalLedgerPanel(s, rawView, h) {
  const { panel, btn, esc } = h;
  const result = queryPersonalLedger(s, rawView);
  const view = result.view;

  const categoryOpts =
    option(esc, "all", "All categories", view.category) +
    PERSONAL_LEDGER_CATEGORIES.map((c) => option(esc, c, c, view.category)).join("");
  const yearOpts =
    option(esc, "all", "All years", view.year) +
    result.years.map((y) => option(esc, String(y), String(y), view.year)).join("");

  const controls =
    '<div class="ledger-toolbar" data-personal-ledger-toolbar>' +
    '<div class="ledger-toolbar-row">' +
    '<label>Search<input type="search" name="personalLedgerQuery" value="' +
    esc(view.query) +
    '" placeholder="Description or category" autocomplete="off"></label>' +
    '<label>Category<select name="personalLedgerCategory">' +
    categoryOpts +
    "</select></label>" +
    '<label>Year<select name="personalLedgerYear">' +
    yearOpts +
    "</select></label>" +
    btn("Clear Filters", "personalLedgerClear", "") +
    '<span class="ledger-match-count">' +
    result.totals.count +
    (result.totals.count === 1 ? " entry matches" : " entries match") +
    "</span>" +
    "</div></div>";

  const totals =
    '<div class="ledger-totals" data-personal-ledger-totals>' +
    '<div><small>Money In</small><b class="ledger-in">' +
    esc(signedPersonalExact(result.totals.moneyIn)) +
    "</b></div>" +
    '<div><small>Money Out</small><b class="ledger-out">' +
    esc(result.totals.moneyOut ? "-" + formatExact(result.totals.moneyOut).replace(/^-/, "") : "$0") +
    "</b></div>" +
    '<div><small>Net</small><b class="' +
    (result.totals.net > 0 ? "ledger-in" : result.totals.net < 0 ? "ledger-out" : "") +
    '">' +
    esc(signedPersonalExact(result.totals.net)) +
    "</b></div></div>";

  let tableHtml;
  if (!result.ledgerCount) {
    tableHtml = '<p class="ledger-empty" data-personal-ledger-empty>No personal cash activity recorded yet.</p>';
  } else if (!result.totals.count) {
    tableHtml = '<p class="ledger-empty" data-personal-ledger-empty>No entries match these filters.</p>';
  } else {
    const head =
      "<thead><tr>" +
      "<th>" +
      sortButton("Date", "date", view, btn) +
      "</th><th>" +
      sortButton("Description", "description", view, btn) +
      "</th><th>" +
      sortButton("Category", "category", view, btn) +
      "</th><th>" +
      sortButton("Amount", "amount", view, btn) +
      "</th></tr></thead>";
    const body = result.pageRows
      .map(
        (row) =>
          "<tr>" +
          '<td data-label="Date">' +
          esc(row.dateLabel) +
          "</td>" +
          '<td data-label="Description">' +
          esc(row.description) +
          "</td>" +
          '<td data-label="Category">' +
          esc(row.category) +
          "</td>" +
          '<td class="ledger-amount" data-label="Amount">' +
          amountCell(row.amount, esc) +
          "</td></tr>",
      )
      .join("");
    tableHtml =
      '<div class="scroll ledger-table-wrap"><table class="ledger-table personal-ledger-table">' +
      head +
      "<tbody>" +
      body +
      "</tbody></table></div>";
  }

  const shownStart = result.totals.count ? result.start + 1 : 0;
  const shownEnd = result.totals.count ? Math.min(result.totals.count, result.start + result.pageSize) : 0;
  const pager =
    '<div class="ledger-pager"><span>' +
    (result.totals.count
      ? "Showing " + shownStart + "–" + shownEnd + " of " + result.totals.count + " · Page " + result.page + " of " + result.totalPages
      : result.ledgerCount
        ? "0 entries match"
        : "No transactions yet.") +
    "</span><div>" +
    (result.page > 1 ? btn("Previous", "personalLedgerPage", result.page - 1) : '<button type="button" disabled>Previous</button>') +
    (result.page < result.totalPages
      ? btn("Next", "personalLedgerPage", result.page + 1)
      : '<button type="button" disabled>Next</button>') +
    "</div></div>";

  return panel(
    "Personal Ledger",
    '<p class="panel-lead">Every recorded personal cash movement: pay, dividends, share-sale proceeds, borrowing, loan payments, lifestyle spending, and money moved into the studio.</p>' +
      controls +
      totals +
      tableHtml +
      pager,
  );
}

export function personalLedgerViewFromState(uiState = {}) {
  return normalizePersonalLedgerView({
    page: uiState.personalLedgerPage,
    query: uiState.personalLedgerQuery,
    category: uiState.personalLedgerCategory,
    year: uiState.personalLedgerYear,
    sort: uiState.personalLedgerSort,
    dir: uiState.personalLedgerDir,
  });
}
