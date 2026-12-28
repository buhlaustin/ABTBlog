import test from "node:test";
import assert from "node:assert/strict";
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
import { computeAuthoritativeFinancials, computeBalanceSheet } from "../work/studio-empire/corporate.js";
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
});

test("Departments tab keeps Suspend on a single line-friendly control", () => {
  const s = fresh();
  const html = opexAndRestructuringPanel(s, helpers, { opexSubTab: "departments" });
  assert.match(html, /class="dept-suspend-btn"[^>]*>Suspend</);
  assert.match(html, /dept-status-cell/);
  assert.doesNotMatch(html, /Suspe\s*<br|Suspe<\/|>Suspe</);
});

test("Consolidated Statements omit non-label $0 operating divisions and note Parent Standalone roll-up", () => {
  let s = fresh({ cash: 5_000_000 });
  s = command(s, "createSubsidiary", { name: "Horizon Label", kind: "Imprint" });
  s = command(s, "createSubsidiary", { name: "Zero Ops Tech", kind: "Technology & R&D Division" });
  s = command(s, "createSubsidiary", { name: "Live Venues Arm", kind: "Entertainment & Venues Division" });

  // Give the venues division a real standalone P&L so it stays visible.
  const venues = s.corporate.subsidiaries.find((x) => x.name === "Live Venues Arm");
  assert.ok(venues);
  s.week = Math.max(1, s.week || 0);
  s.ledger.push([s.week, "Subsidiary catalog · " + venues.name, 1200, 0]);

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
  s = command(s, "createSubsidiary", { name: "Quiet Facilities", kind: "Studio Facilities & Lots Division" });
  s = command(s, "createSubsidiary", { name: "Pulse Label", kind: "Genre / Horror Label" });

  const beforeCash = s.cash;
  const beforeOpex = computeOpexBreakdown(s).totalStructuralWeekly;
  const beforeAuth = computeAuthoritativeFinancials(s, { period: "trailing_52w", scope: "consolidated" });
  const beforeBs = computeBalanceSheet(s);
  const beforeVal = studioValuation(s);
  const beforeStmt = consolidatedFinancialStatements(s, 52);

  // Render UI filter path (must be side-effect free for finances).
  opexAndRestructuringPanel(s, helpers, { opexSubTab: "statements" });
  visibleConsolidatedSubsidiaries(beforeStmt.subsidiaries);

  assert.equal(s.cash, beforeCash);
  assert.equal(computeOpexBreakdown(s).totalStructuralWeekly, beforeOpex);
  const afterAuth = computeAuthoritativeFinancials(s, { period: "trailing_52w", scope: "consolidated" });
  assert.equal(afterAuth.incomeStatement.totalRevenue, beforeAuth.incomeStatement.totalRevenue);
  assert.equal(afterAuth.incomeStatement.totalExpenses, beforeAuth.incomeStatement.totalExpenses);
  assert.equal(afterAuth.incomeStatement.netOperatingIncome, beforeAuth.incomeStatement.netOperatingIncome);
  assert.equal(computeBalanceSheet(s).totalAssets, beforeBs.totalAssets);
  assert.equal(studioValuation(s).total, beforeVal.total);

  // Full subsidiary list still exists on the statement object; UI just hides $0 non-label rows.
  assert.ok(beforeStmt.subsidiaries.some((x) => x.name === "Quiet Tech"));
  assert.ok(!visibleConsolidatedSubsidiaries(beforeStmt.subsidiaries).some((x) => x.name === "Quiet Tech"));
  assert.equal(beforeStmt.consolidated.netOperatingIncome, afterAuth.incomeStatement.netOperatingIncome);
});
