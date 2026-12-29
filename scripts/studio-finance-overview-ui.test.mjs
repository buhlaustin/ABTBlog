import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { money } from "../work/studio-empire/currency.js";
import { computeBalanceSheet } from "../work/studio-empire/corporate.js";
import { studioValuation } from "../work/studio-empire/production.js";
import {
  FINANCE_OVERVIEW_SUB_TABS,
  normalizeFinanceOverviewSubTab,
  financeOverviewPanel,
  balanceSheetPanel,
  commitmentsPanel,
} from "../work/studio-empire/corporate-ui.js";

const h = {
  panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
  stats: (items) =>
    '<div class="stats">' +
    items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") +
    "</div>",
  table: (cols, rows) =>
    rows.length
      ? '<div class="scroll"><table><thead><tr>' +
        cols
          .split("|")
          .map((c) => "<th>" + c + "</th>")
          .join("") +
        "</tr></thead><tbody>" +
        rows.map((row) => "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
        "</tbody></table></div>"
      : "<p>No entries yet.</p>",
  form: (action, html, label, id = "") =>
    '<form data-action="' + action + '" data-id="' + id + '">' + html + '<button class="gold">' + label + "</button></form>",
  field: (label, key, value = "") =>
    "<label>" + label + '<input name="' + key + '" value="' + value + '"></label>',
  select: () => "",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' +
    cls +
    '" data-action="' +
    action +
    '" data-id="' +
    id +
    '">' +
    label +
    "</button>",
  esc: (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"),
  money,
  filmLink: (f) => (f ? String(f.title) : "Studio"),
};

function fresh(opts = {}, seed = 88) {
  const s = create(
    {
      studio: "Harbor Ledger",
      producer: "Rae Cole",
      year: 2026,
      level: 1,
      cash: 75000,
      ...opts,
    },
    seed,
  );
  s.ledger = s.ledger || [];
  for (let i = 0; i < 40; i++) {
    s.ledger.push([i + 1, "Theatrical", 100 + i, 0]);
  }
  return s;
}

test("Finances Overview exposes four sub-tabs with stable ids", () => {
  assert.deepEqual(
    FINANCE_OVERVIEW_SUB_TABS.map(([id, label]) => [id, label]),
    [
      ["balance", "Balance Sheet"],
      ["commitments", "Commitments & Valuation"],
      ["loans", "Loans & Credit"],
      ["ledger", "Ledger"],
    ],
  );
  assert.equal(normalizeFinanceOverviewSubTab("loans"), "loans");
  assert.equal(normalizeFinanceOverviewSubTab("ledger"), "ledger");
  assert.equal(normalizeFinanceOverviewSubTab("nope"), "balance");
  assert.equal(normalizeFinanceOverviewSubTab(""), "balance");
});

test("KPI strip + sub-tab bar render above content; sections are mutually exclusive", () => {
  const s = fresh();
  const balance = financeOverviewPanel(s, { financeOverviewSubTab: "balance" }, h);
  assert.match(balance, /class="stats fin-overview-kpi"/);
  assert.match(balance, /data-finance-overview-tabs/);
  assert.match(balance, /data-action="financeOverviewTab" data-id="balance"/);
  assert.match(balance, /data-action="financeOverviewTab" data-id="commitments"/);
  assert.match(balance, /data-action="financeOverviewTab" data-id="loans"/);
  assert.match(balance, /data-action="financeOverviewTab" data-id="ledger"/);
  assert.match(balance, /data-finance-overview-sub="balance"/);
  assert.match(balance, /Balance Sheet ·/);
  assert.match(balance, /Quarterly Financial Report/);
  assert.match(balance, /Annual Financial Report/);
  assert.match(balance, /All-Time Executive Report/);
  assert.doesNotMatch(balance, /Upcoming Financial Commitments Calendar/);
  assert.doesNotMatch(balance, /Company valuation \(market\)/);
  assert.doesNotMatch(balance, /Financing ·/);
  assert.doesNotMatch(balance, /ledger-pager/);

  const commitments = financeOverviewPanel(s, { financeOverviewSubTab: "commitments" }, h);
  assert.match(commitments, /data-finance-overview-sub="commitments"/);
  assert.match(commitments, /Upcoming Financial Commitments Calendar/);
  assert.match(commitments, /Company valuation \(market\)/);
  assert.doesNotMatch(commitments, /Balance Sheet ·/);
  assert.doesNotMatch(commitments, /Financing ·/);
  assert.doesNotMatch(commitments, /ledger-pager/);

  const loans = financeOverviewPanel(s, { financeOverviewSubTab: "loans" }, h);
  assert.match(loans, /data-finance-overview-sub="loans"/);
  assert.match(loans, /Financing ·/);
  assert.match(loans, /Term loans/);
  assert.match(loans, /Corporate Credit Card/);
  assert.match(loans, /Revolving line/);
  assert.doesNotMatch(loans, /Balance Sheet ·/);
  assert.doesNotMatch(loans, /Upcoming Financial Commitments Calendar/);
  assert.doesNotMatch(loans, /ledger-pager/);

  const ledger = financeOverviewPanel(s, { financeOverviewSubTab: "ledger", ledgerPage: 1 }, h);
  assert.match(ledger, /data-finance-overview-sub="ledger"/);
  assert.match(ledger, /<h3>Ledger<\/h3>/);
  assert.match(ledger, /ledger-pager/);
  assert.doesNotMatch(ledger, /Balance Sheet ·/);
  assert.doesNotMatch(ledger, /Upcoming Financial Commitments Calendar/);
  assert.doesNotMatch(ledger, /Financing ·/);
});

test("sub-tab selection persists across re-renders; ledger paging stays on Ledger", () => {
  const s = fresh();
  let sub = "commitments";
  let page = 1;

  const render = () =>
    financeOverviewPanel(
      s,
      { financeOverviewSubTab: sub, ledgerPage: page },
      h,
    );

  let html = render();
  assert.match(html, /aria-selected="true"[^>]*data-id="commitments"|data-id="commitments"[^>]*aria-selected="true"/);
  assert.match(html, /Upcoming Financial Commitments Calendar/);

  // Simulate another Overview re-render with the same stored sub-tab.
  html = render();
  assert.match(html, /data-finance-overview-sub="commitments"/);
  assert.doesNotMatch(html, /data-finance-overview-sub="balance"/);

  // Switch to ledger, then page — active sub-tab remains ledger.
  sub = normalizeFinanceOverviewSubTab("ledger");
  page = 2;
  html = render();
  assert.match(html, /data-finance-overview-sub="ledger"/);
  assert.match(html, /Page 2 of/);
  assert.match(html, /data-action="ledgerPage" data-id="1"/);
  assert.match(html, /aria-selected="true"[^>]*data-id="ledger"|data-id="ledger"[^>]*aria-selected="true"/);
  assert.doesNotMatch(html, /Balance Sheet ·/);
});

test("ui.js wires financeOverviewTab + keeps ledgerPage on Ledger sub-tab", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.match(ui, /financeOverviewPanel\(/);
  assert.match(ui, /let financeOverviewSubTab = "balance"/);
  assert.match(ui, /case "financeOverviewTab":/);
  assert.match(ui, /financeOverviewSubTab = normalizeFinanceOverviewSubTab\(d\.id\)/);
  assert.match(ui, /case "ledgerPage":[\s\S]*?financeOverviewSubTab = "ledger"/);
  assert.ok(
    !/balanceSheetPanel\(s, corpHelpers\) \+\s*\n\s*commitmentsPanel/.test(ui),
    "Overview must not vertically stack balance sheet + commitments",
  );
});

test("non-regression: balance sheet, valuation, and ledger still render authoritative values", () => {
  const s = fresh({ cash: 88000, debt: 1200 });
  s.drawn = 400;
  const bs = computeBalanceSheet(s);
  const val = studioValuation(s);

  const sheet = balanceSheetPanel(s, h);
  assert.match(sheet, /Balance Sheet ·/);
  assert.match(sheet, new RegExp(money(bs.assets.total).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(sheet, new RegExp(money(bs.liabilities.total).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(sheet, /Total Equity \(Net Worth\)|Total Net Worth/);

  const overviewBalance = financeOverviewPanel(s, { financeOverviewSubTab: "balance" }, h);
  assert.match(overviewBalance, /Balance Sheet ·/);
  assert.match(overviewBalance, /Quarterly Financial Report/);

  const overviewCommitments = financeOverviewPanel(s, { financeOverviewSubTab: "commitments" }, h);
  assert.match(overviewCommitments, /Upcoming Financial Commitments Calendar/);
  assert.match(
    overviewCommitments,
    new RegExp("Company valuation \\(market\\) · " + money(val.total).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  );
  assert.equal(commitmentsPanel(s, h).includes("Upcoming Financial Commitments Calendar"), true);

  const overviewLedger = financeOverviewPanel(s, { financeOverviewSubTab: "ledger", ledgerPage: 1 }, h);
  assert.match(overviewLedger, /Date/);
  assert.match(overviewLedger, /Theatrical/);
  assert.match(overviewLedger, /Category/);
  assert.match(overviewLedger, /\+\$/);
  assert.match(overviewLedger, /Showing 1–25 of \d+/);
  assert.match(overviewLedger, /Page 1 of 2/);
  assert.match(overviewLedger, /data-action="ledgerPage" data-id="2"/);
  assert.ok(s.ledger.length > 25, "fixture must paginate the ledger");
  assert.match(overviewLedger, /\$139,000|\$100/);
});

test("CSS includes Finances Overview fit rules (no horizontal scroll / wrap tables)", () => {
  const css = readFileSync(new URL("../work/studio-empire/style.css", import.meta.url), "utf8");
  assert.match(css, /\.fin-overview\s*\{/);
  assert.match(css, /\.fin-overview-kpi\.stats/);
  assert.match(css, /\.finance-overview-tabs/);
  assert.match(css, /\.fin-overview \.scroll\s*\{[^}]*overflow-x:\s*hidden/s);
  assert.match(css, /\.fin-overview table\s*\{[^}]*table-layout:\s*fixed/s);
  assert.match(css, /\.fin-overview th,\s*\.fin-overview td\s*\{[^}]*white-space:\s*normal/s);
});
