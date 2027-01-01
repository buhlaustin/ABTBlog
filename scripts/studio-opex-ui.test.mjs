import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  computeOpexBreakdown,
  consolidatedFinancialStatements,
  OPEX_SUB_TABS,
  resolveOpexSubTab,
  visibleConsolidatedSubsidiaries,
  shouldShowConsolidatedSubsidiaryRow,
} from "../work/studio-empire/opex.js";
import { opexAndRestructuringPanel } from "../work/studio-empire/phase4c-ui.js";
import { money } from "../work/studio-empire/currency.js";
import { computeAuthoritativeFinancials, computeBalanceSheet, initCorporate } from "../work/studio-empire/corporate.js";
import { studioValuation } from "../work/studio-empire/production.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) =>
    '<div class="stats">' +
    rows.map(([k, v]) => "<div><small>" + k + "</small><b>" + v + "</b></div>").join("") +
    "</div>",
  table: (h, rows) =>
    '<table data-cols="' +
    h +
    '">' +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</table>",
  btn: (l) => "<button>" + l + "</button>",
  form: (_a, b, l) => "<form>" + b + l + "</form>",
  field: (l) => "<label>" + l + "</label>",
  select: (l, k, opts = []) =>
    "<label>" +
    l +
    '<select name="' +
    k +
    '">' +
    opts
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return '<option value="' + id + '">' + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money,
};

const fresh = (extra = {}, seed = 4242) =>
  create({ studio: "OpEx UI Pictures", producer: "Austin", year: 2026, level: 1, cash: 250000, mode: "Sandbox", unlimited: true, accept: true, ...extra }, seed);

test("OpEx sub-tabs resolve cleanly and render only the active panel", () => {
  assert.equal(OPEX_SUB_TABS.length, 4);
  assert.equal(resolveOpexSubTab("departments"), "departments");
  assert.equal(resolveOpexSubTab("nope"), "overhead");

  const s = fresh();
  const expected = {
    overhead: /Operating Expenses & Overhead|Category\|Weekly Cost/,
    departments: /Studio Departments|dept-suspend-btn|Suspend/,
    restructuring: /Restructuring & Cost Reduction|Automation &amp; Operations|Office Footprint/,
    statements: /Consolidated Financial Statements|Parent Standalone/,
  };

  for (const [tab, pattern] of Object.entries(expected)) {
    const html = opexAndRestructuringPanel(s, helpers, { opexSubTab: tab });
    assert.match(html, /opex-sub-tabs/, "sub-tab bar stays visible");
    for (const [id, label] of OPEX_SUB_TABS) {
      assert.match(html, new RegExp('data-action="opexSubTab" data-id="' + id + '"'));
      assert.ok(html.includes(label), "sub-tab label visible: " + label);
    }
    assert.match(html, pattern, "active sub-tab " + tab + " renders its body");
    if (tab !== "overhead") assert.doesNotMatch(html, /data-cols="Category\|Weekly Cost\|Cost Center"/);
    if (tab !== "departments") assert.doesNotMatch(html, /dept-staffing-table/);
    if (tab !== "restructuring") assert.doesNotMatch(html, /data-action="deployAutomation"|opex-max-level-pill/);
    if (tab !== "statements") assert.doesNotMatch(html, /opex-stmt-note/);
  }
});

test("Max Level (L3) automation control replaces Deploy Automation (L3 → L3)", () => {
  const s = fresh();
  s.opex = { ...(s.opex || {}), automationLevel: 3 };
  const html = opexAndRestructuringPanel(s, helpers, { opexSubTab: "restructuring" });
  assert.match(html, /Max Level \(L3\)/);
  assert.match(html, /opex-max-level-pill/);
  assert.doesNotMatch(html, /Deploy Automation \(L3/);
  assert.doesNotMatch(html, /L3 → L3|L3 &rarr; L3|L3 -> L3/);

  s.opex.automationLevel = 2;
  const mid = opexAndRestructuringPanel(s, helpers, { opexSubTab: "restructuring" });
  assert.match(mid, /Deploy Automation \(L2 → L3\)/);
  assert.doesNotMatch(mid, /Max Level \(L3\)/);
  assert.match(mid, /Worldwide Headquarters/);
  assert.match(mid, /10,000 seats/);
  assert.match(mid, /opex-office-card/);
});

test("OpEx KPI strip formats employee and office capacity counts with thousands separators", () => {
  let s = fresh({ cash: 250000 });
  s = command(s, "setOfficeTier", { targetTier: "worldwide_hq" });
  s = command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: 1000, staffingModel: "in_house" });
  const html = opexAndRestructuringPanel(s, helpers, { opexSubTab: "overhead" });
  assert.match(html, /\/10,000 on-site/);
  assert.doesNotMatch(html, /\/10000 on-site/);
  assert.match(html, /Total Employees<\/small><b>\d{1,3}(?:,\d{3})+/);
  const deptHtml = opexAndRestructuringPanel(s, helpers, { opexSubTab: "departments" });
  assert.match(deptHtml, /1,000 emp \+ 1 VP \(1,001 total\)/);
});

test("Departments tab keeps Suspend on a single line and ui.js persists the active sub-tab", () => {
  const s = fresh();
  const html = opexAndRestructuringPanel(s, helpers, { opexSubTab: "departments" });
  assert.match(html, /Headcount \(0–1000\)/);
  assert.match(html, /max="1000"/);
  assert.match(html, /class="dept-suspend-btn"[^>]*>Suspend</);
  assert.match(html, /dept-status-cell/);

  const css = readFileSync(new URL("../work/studio-empire/style.css", import.meta.url), "utf8");
  assert.match(css, /\.dept-suspend-btn \{[^}]*white-space: nowrap;/);

  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.match(ui, /opexSubTab: "overhead"/);
  assert.match(ui, /opexAndRestructuringPanel\(s, \{[^}]*\}, p4dState\)/);
  assert.match(ui, /p4dState\.opexSubTab = resolveOpexSubTab\(d\.id\)/);
});

test("Consolidated Statements omit non-label $0 operating divisions and note Parent Standalone roll-up", () => {
  let s = fresh({ cash: 5_000_000 });
  s = command(s, "createSubsidiary", { name: "Horizon Label", kind: "Imprint" });
  s = command(s, "createSubsidiary", { name: "Zero Ops Tech", kind: "Technology & R&D Division" });
  s = command(s, "createSubsidiary", { name: "Live Venues Arm", kind: "Entertainment & Venues Division" });
  s = command(s, "createSubsidiary", { name: "Nightly TV", kind: "Television Studio" });
  const catalog = initCorporate(s).ipCatalogs[0];
  s = command(s, "acquireIpCatalog", { catalogId: catalog.id });

  // Give the venues division a real standalone P&L so it stays visible.
  const venues = s.corporate.subsidiaries.find((x) => x.name === "Live Venues Arm");
  assert.ok(venues);
  s.week = Math.max(1, s.week || 0);
  s.ledger.push([s.week, "Subsidiary catalog · " + venues.name, 1200, 0]);
  s.ledger.push([s.week, "Subsidiary catalog · " + catalog.name, 800, 0]);

  const stmt = consolidatedFinancialStatements(s, 52);
  const zeroTech = stmt.subsidiaries.find((x) => x.name === "Zero Ops Tech");
  const label = stmt.subsidiaries.find((x) => x.name === "Horizon Label");
  const live = stmt.subsidiaries.find((x) => x.name === "Live Venues Arm");
  assert.ok(zeroTech);
  assert.equal(shouldShowConsolidatedSubsidiaryRow(zeroTech), false, "$0 non-label operating division omitted");
  assert.equal(shouldShowConsolidatedSubsidiaryRow(label), true, "film/TV label kept even at $0");
  assert.equal(shouldShowConsolidatedSubsidiaryRow(live), true, "non-label with actual P&L kept");

  const visible = visibleConsolidatedSubsidiaries(stmt.subsidiaries).map((x) => x.name);
  assert.ok(visible.includes("Horizon Label"));
  assert.ok(visible.includes("Live Venues Arm"));
  assert.ok(visible.includes("Nightly TV"), "TV label kept");
  assert.ok(visible.includes(catalog.name), "acquired catalog with P&L kept");
  assert.ok(!visible.includes("Zero Ops Tech"));

  const html = opexAndRestructuringPanel(s, helpers, { opexSubTab: "statements" });
  assert.match(html, /Parent Standalone/);
  assert.match(html, /Horizon Label/);
  assert.match(html, /Live Venues Arm/);
  assert.doesNotMatch(html, /Zero Ops Tech/);
  assert.match(html, /Consolidated Total/);
  assert.match(
    html,
    /Non-label operating division cash flows roll directly into Parent Standalone/,
  );
});

test("OpEx / P&L / balance sheet / valuation math are unchanged by Consolidated Statements UI filter", () => {
  let s = fresh({ cash: 5_000_000 });
  s = command(s, "createSubsidiary", { name: "Quiet Tech", kind: "Technology & R&D Division" });
  s = command(s, "createSubsidiary", { name: "Pulse Label", kind: "Genre / Horror Label" });
  s = command(s, "advance", { weeks: 4 });
  s.ledger.push([s.week, "Subsidiary catalog · Pulse Label", 2000, 0]);

  const snapshot = () => ({
    cash: s.cash,
    opex: computeOpexBreakdown(s).totalStructuralWeekly,
    stmt: consolidatedFinancialStatements(s, 52),
    auth: computeAuthoritativeFinancials(s, { period: "trailing_52w", scope: "consolidated" }).incomeStatement,
    bs: computeBalanceSheet(s),
    val: studioValuation(s),
  });
  const before = structuredClone(snapshot());

  // Figures recorded from the implementation before the sub-tab redesign.
  assert.equal(before.cash, 4999288);
  assert.equal(before.opex, 40);
  assert.deepEqual(before.stmt.parent, { revenue: 200, operatingExpenses: 212, debtService: 0, netOperatingIncome: -12 });
  assert.equal(before.stmt.intercompanyEliminations, 200);
  assert.equal(before.stmt.consolidated.revenue, 2000);
  assert.equal(before.stmt.consolidated.operatingExpenses, 212);
  assert.equal(before.stmt.consolidated.netOperatingIncome, 1788);
  assert.equal(before.val.total, 4999288);
  assert.equal(before.bs.studioValuationTotal, 4999288);

  for (const [tab] of OPEX_SUB_TABS) opexAndRestructuringPanel(s, helpers, { opexSubTab: tab });
  assert.deepEqual(snapshot(), before);

  // The full subsidiary list stays on the statement object; only the table hides $0 non-label rows.
  assert.ok(before.stmt.subsidiaries.some((x) => x.name === "Quiet Tech"));
  assert.ok(!visibleConsolidatedSubsidiaries(before.stmt.subsidiaries).some((x) => x.name === "Quiet Tech"));
});
