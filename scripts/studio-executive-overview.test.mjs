import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  computeAuthoritativeFinancials,
  generateFinancialReport,
  REPORTING_PERIODS,
} from "../work/studio-empire/corporate.js";
import { consolidatedFinancialStatements, workforceSummary } from "../work/studio-empire/opex.js";
import { captureAnnualArchive } from "../work/studio-empire/archives.js";
import { eligibleBenefitsHeadcount, BENEFIT_POLICIES, CORPORATE_EVENTS, checkEventEligibility } from "../work/studio-empire/corporate-life.js";
import {
  EXECUTIVE_SUBVIEWS,
  buildExecutiveHeader,
  buildExecutiveOverviewData,
  buildStrategicAlerts,
  formatExecutiveSummaryText,
} from "../work/studio-empire/management.js";
import { executiveOverviewPanel } from "../work/studio-empire/executive-overview-ui.js";
import { money } from "../work/studio-empire/currency.js";

const mockHelpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (cols, rows) => cols + " :: " + rows.map((r) => r.join(",")).join("; "),
  select: (l, k, opts, v) => "<select name=" + k + ">" + (opts || []).length + ":" + v + "</select>",
  btn: (l, a, id = "") => "<button data-action=" + a + " data-id=" + id + ">" + l + "</button>",
  esc: (x) => String(x ?? ""),
  money,
};

test("1. Full-Fiscal-Year 4-Surface Financial Reconciliation (ZERO debt/equity in Operating Revenue)", () => {
  let s = create({ studio: "Apex Pictures", producer: "Morgan Vance", year: 2026, level: 1, cash: 50000 }, 202601);

  // Advance 2 weeks into FY1 so all events happen strictly within weeks 1..52
  s = command(s, "advance", { weeks: 2 });

  // 1) Equity financing (YC / VC round) -> Financing Cash Flow, NEVER Operating Revenue
  s.ledger.push([s.week, "Startup Financing · Y Combinator (YC)", 500, 0]);
  s.cash += 500;
  s.ledger.push([s.week, "Funding Round · Series A (Sequoia)", 12000, 0]);
  s.cash += 12000;

  // 2) Debt / credit draw of $3,100K ($3.1M) -> Financing Cash Flow, NEVER Operating Revenue!
  s.ledger.push([s.week, "Credit draw", 3100, 0]);
  s.cash += 3100;
  s.debt = (s.debt || 0) + 3100;
  s.drawn = (s.drawn || 0) + 3100;

  // 3) Real Operating Revenue: Film box-office theatrical receipts + rival facility lease
  s.ledger.push([s.week, "Theatrical", 8400, 1]);
  s.cash += 8400;
  s.ledger.push([s.week, "Real estate · Rival lease (Partner Studio)", 250, 0]);
  s.cash += 250;

  // 4) Department payroll, benefits, and corporate event OpEx
  s = command(s, "updateDepartment", { departmentId: "production", headcount: 6, mode: "in_house" });
  const pol = BENEFIT_POLICIES[0];
  const tier = pol.tiers.find((t) => t.id !== "none") || pol.tiers[1];
  s = command(s, "setBenefitPolicy", { policyId: pol.id, tierId: tier.id });
  const eligEv = CORPORATE_EVENTS.find((e) => checkEventEligibility(s, e.id).eligible);
  assert.ok(eligEv, "Must find an eligible corporate event");
  s = command(s, "hostCorporateEvent", { eventId: eligEv.id, scale: "standard" });

  // 5) Investing outflow: IP Acquisition -> Investing Cash Flow, NEVER Operating Expense
  s.ledger.push([s.week, "IP Acquisition · Indie Comics Catalog", -4500, 0]);
  s.cash -= 4500;

  // 6) Shareholder dividend -> Financing Cash Flow, NEVER Operating Expense
  s.ledger.push([s.week, "Dividend distribution", -1000, 0]);
  s.cash -= 1000;

  // Advance to complete full 52-week fiscal year (week 52 triggers Annual Report meeting)
  s = command(s, "advance", { weeks: 50 });
  assert.equal(s.week, 52, "Should land cleanly on week 52");

  // Surface 1: Executive Overview
  const execData = buildExecutiveOverviewData(s, { period: "trailing_52w", scope: "consolidated" });
  const execInc = execData.financials.incomeStatement;
  const execCf = execData.financials.cashFlow;

  // Surface 2: Finances (generateFinancialReport + consolidatedFinancialStatements)
  const finReport = generateFinancialReport(s, "Annual");
  const opexStmt = consolidatedFinancialStatements(s, 52);

  // Surface 3: Annual Reports (empire.js meeting() report for FY1)
  assert.ok(s.empire.reports.length >= 1, "Annual Report must be generated at week 52");
  const annualReport = s.empire.reports.at(-1).values;

  // Surface 4: Studio Archives historical snapshot
  const archiveSnap = captureAnnualArchive(s, 2026);

  // EXACT dollar-for-dollar Operating Revenue reconciliation across ALL 4 surfaces
  assert.equal(execInc.totalRevenue, 8650, "Operating Revenue must be strictly Theatrical ($8.4M) + Rival Lease ($250K) = $8,650K — ZERO $3.1M debt or $12.5M equity!");
  assert.equal(finReport.incomeStatement.totalRevenue, execInc.totalRevenue, "Finances report revenue must match Executive Overview");
  assert.equal(opexStmt.consolidated.revenue, execInc.totalRevenue, "OpEx consolidated revenue must match Executive Overview");
  assert.equal(annualReport.Revenue, execInc.totalRevenue, "Annual Report revenue must match Executive Overview");
  assert.equal(archiveSnap.financials.revenue, execInc.totalRevenue, "Studio Archives revenue must match Executive Overview");

  // EXACT dollar-for-dollar Operating Expenses & Net Operating Income reconciliation across ALL 4 surfaces
  assert.equal(finReport.incomeStatement.totalExpenses, execInc.totalExpenses, "Finances expenses must match Executive Overview");
  assert.equal(opexStmt.consolidated.operatingExpenses, execInc.totalExpenses, "OpEx expenses must match Executive Overview");
  assert.equal(annualReport.Expenses, execInc.totalExpenses, "Annual Report expenses must match Executive Overview");
  assert.equal(archiveSnap.financials.expenses, execInc.totalExpenses, "Studio Archives expenses must match Executive Overview");

  assert.equal(finReport.incomeStatement.netOperatingIncome, execInc.netOperatingIncome, "Finances net income must match Executive Overview");
  assert.equal(opexStmt.consolidated.netOperatingIncome, execInc.netOperatingIncome, "OpEx net income must match Executive Overview");
  assert.equal(annualReport.Profit, execInc.netOperatingIncome, "Annual Report profit must match Executive Overview");
  assert.equal(archiveSnap.financials.netProfit, execInc.netOperatingIncome, "Studio Archives net profit must match Executive Overview");

  // Verify Financing & Investing cash flows are strictly separated and non-zero
  assert.equal(execCf.debtInflows, 3100, "$3.1M credit draw must be tracked under debtInflows");
  assert.equal(execCf.equityInflows, 12500, "$500K YC + $12M Series A must be tracked under equityInflows");
  assert.equal(execCf.dividendsPaid, 1000, "$1M dividend must be tracked under dividendsPaid");
  assert.equal(execCf.investingCashFlow, -4500, "$4.5M IP acquisition must be tracked under investingCashFlow");
  assert.equal(annualReport["Financing cash flow"], execCf.financingCashFlow, "Annual Report financing cash flow must match");
  assert.equal(archiveSnap.financials.financingCashFlow, execCf.financingCashFlow, "Archives financing cash flow must match");
  assert.ok(archiveSnap.financials.assets > 0 && Number.isFinite(archiveSnap.financials.equity), "Archives balance sheet fields must be valid numbers");
});

test("2. All 6 Executive Overview sub-views render cleanly across solo founder, indie, growth, public & conglomerate states (zero NaN/undefined)", () => {
  const states = [];

  // $0 solo founder
  const solo = create({ studio: "Solo Garage Films", producer: "Alex Mercer", year: 2026, level: 0, cash: 0 }, 1001);
  states.push(["solo", solo]);

  // Indie studio
  const indie = create({ studio: "Harbor Indie", producer: "Sam Lin", year: 2026, level: 1, cash: 15000 }, 1002);
  states.push(["indie", indie]);

  // Private growth studio with debt & departments
  let growth = create({ studio: "Summit Growth Pictures", producer: "Jordan Ellis", year: 2026, level: 2, cash: 80000 }, 1003);
  growth = command(growth, "updateDepartment", { departmentId: "marketing", headcount: 8, mode: "hybrid" });
  growth = command(growth, "advance", { weeks: 10 });
  states.push(["growth", growth]);

  // Public studio
  const pub = create({ studio: "Meridian Media Corp", producer: "Taylor Brooks", year: 2026, level: 2, cash: 250000 }, 1004);
  pub.ownership = { ...(pub.ownership || {}), isPublic: true, ticker: "MMDC", sharePrice: 42 };
  states.push(["public", pub]);

  // Multi-subsidiary conglomerate
  let cong = create({ studio: "Helios Holdings", producer: "Casey Reed", year: 2026, level: 2, cash: 300000 }, 1005);
  cong = command(cong, "createSubsidiary", { name: "Helios Animation", kind: "Animation" });
  cong = command(cong, "createSubsidiary", { name: "Helios Genre", kind: "Genre Label" });
  states.push(["conglomerate", cong]);

  for (const [label, st] of states) {
    for (const view of EXECUTIVE_SUBVIEWS) {
      const html = executiveOverviewPanel(st, { execSubView: view.id, execPeriod: "trailing_52w", execScope: "consolidated" }, mockHelpers);
      assert.ok(html.length > 100, label + "/" + view.id + " must render non-empty HTML");
      assert.ok(!/\bNaN\b/.test(html), label + "/" + view.id + " must not contain NaN");
      assert.ok(!/\bundefined\b/.test(html), label + "/" + view.id + " must not contain undefined");
    }
    const summaryText = formatExecutiveSummaryText(st, { period: "trailing_52w", scope: "consolidated" });
    assert.ok(summaryText.includes(st.studio.toUpperCase()), label + " summary text must include studio name");
    assert.ok(!/\bNaN\b|\bundefined\b/.test(summaryText), label + " summary text must have zero NaN/undefined");
  }
});

test("3. Authoritative headcount reconciliation matches workforceSummary(s) identically across Executive Overview, Staffing, Corporate Life, and Annual Reports", () => {
  let s = create({ studio: "Headcount Studio", producer: "Dana Cruz", year: 2026, level: 1, cash: 90000 }, 3030);
  s = command(s, "updateDepartment", { departmentId: "production", headcount: 6, mode: "in_house" }); // 6 staff + 1 auto VP
  s = command(s, "updateDepartment", { departmentId: "marketing", headcount: 4, mode: "hybrid" }); // 2 in-house + 2 contractors, 0 VP
  s = command(s, "advance", { weeks: 52 });

  const wf = workforceSummary(s);
  const execData = buildExecutiveOverviewData(s, { period: "trailing_52w" });
  const clEligible = eligibleBenefitsHeadcount(s);
  const annualReport = s.empire.reports.at(-1).values;

  assert.equal(execData.workforce.summary.totalEmployees, wf.totalEmployees, "Executive Overview headcount must match workforceSummary");
  assert.equal(annualReport.Employees, wf.totalEmployees, "Annual Report headcount must match workforceSummary");
  // Eligible benefits headcount = direct employees excluding founder president (totalEmployees - president)
  assert.equal(clEligible.totalEmployees, wf.totalEmployees, "Corporate Life totalEmployees must match workforceSummary");
  assert.equal(clEligible.eligibleEmployees, Math.max(0, wf.totalEmployees - wf.president), "Corporate Life eligible headcount must reconcile with workforceSummary");
});

test("4. Consolidated vs. Parent Only vs. Subsidiary Scope Selector: zero double-counting", () => {
  let s = create({ studio: "Parent Pictures", producer: "Riley Grant", year: 2026, level: 2, cash: 180000 }, 4040);
  s = command(s, "createSubsidiary", { name: "Alpha Label", kind: "Genre Label" });
  s = command(s, "createSubsidiary", { name: "Beta Toons", kind: "Animation" });
  s = command(s, "advance", { weeks: 1 });

  const subA = s.corporate.subsidiaries[0];
  const subB = s.corporate.subsidiaries[1];

  // Record distinct parent and subsidiary operating revenues in the ledger
  s.ledger.push([s.week, "Theatrical", 5000, 0]);
  s.ledger.push([s.week, "Subsidiary catalog · " + subA.name, 1200, 0]);
  s.ledger.push([s.week, "Subsidiary catalog · " + subB.name, 800, 0]);

  const cons = computeAuthoritativeFinancials(s, { period: "trailing_52w", scope: "consolidated" });
  const parent = computeAuthoritativeFinancials(s, { period: "trailing_52w", scope: "parent" });
  const viewA = computeAuthoritativeFinancials(s, { period: "trailing_52w", scope: "subsidiary:" + subA.id });
  const viewB = computeAuthoritativeFinancials(s, { period: "trailing_52w", scope: "subsidiary:" + subB.id });

  assert.equal(parent.incomeStatement.totalRevenue, 5000, "Parent Only revenue must exclude subsidiary catalog");
  assert.equal(viewA.incomeStatement.totalRevenue, 1200, "Subsidiary A revenue must match strictly");
  assert.equal(viewB.incomeStatement.totalRevenue, 800, "Subsidiary B revenue must match strictly");
  assert.equal(
    cons.incomeStatement.totalRevenue,
    parent.incomeStatement.totalRevenue + viewA.incomeStatement.totalRevenue + viewB.incomeStatement.totalRevenue,
    "Consolidated revenue must equal Parent + Subsidiary A + Subsidiary B with ZERO double-counting",
  );
});

test("5. Period selector, Strategic Alerts, and 8-pillar navigation + default Company landing (Executive Overview)", () => {
  let s = create({ studio: "Strategy Studio", producer: "Quinn Park", year: 2026, level: 1, cash: 200 }, 5050);
  s = command(s, "advance", { weeks: 60 }); // Past FY1 into FY2 so previous_fy is populated

  for (const p of REPORTING_PERIODS) {
    const hdr = buildExecutiveHeader(s, { period: p.id, scope: "consolidated" });
    assert.equal(hdr.period, p.id);
    const fin = computeAuthoritativeFinancials(s, { period: p.id, scope: "consolidated" });
    assert.ok(Number.isFinite(fin.incomeStatement.totalRevenue));
  }

  // Trigger low runway alert
  s.cash = -50;
  const alerts = buildStrategicAlerts(s);
  assert.ok(alerts.some((a) => a.id === "low-runway" && a.targetPage === 8), "Low runway alert must fire with direct link to Finances");

  // Verify 8-pillar navigation & Company default landing in ui.js and empire-ui.js
  const uiSrc = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  const empUiSrc = readFileSync(new URL("../work/studio-empire/empire-ui.js", import.meta.url), "utf8");

  assert.ok(uiSrc.includes('navItem(33, "Company")'), "Corporate -> Company must default to page 33 (Executive Overview)");
  assert.ok(uiSrc.includes('"Entertainment",\n    navItem(4) + navItem(28) + navItem(27) + navItem(21) + navItem(7)'), "IP Marketplace (21) must live under Entertainment");
  assert.ok(uiSrc.includes('"Distribution",\n    navItem(5) + navItem(6) + navItem(22) + navItem(38, "Distribution Deals")'), "Streaming (22) must live under Distribution");
  assert.ok(empUiSrc.includes('[33, "Executive Overview"]') && empUiSrc.includes('[23, "Executives"]') && empUiSrc.includes('[37, "Corporate Life"]') && empUiSrc.includes('[24, "Annual Reports"]'), "Company sub-tabs must be Executive Overview | Executives | Corporate Life | Annual Reports");
  assert.ok(!empUiSrc.includes("go(21)") && !empUiSrc.includes("go(22)"), "IP Marketplace and Streaming must no longer clutter Company sub-tabs");
});

test("6. Save/reload compatibility preserves identical authoritative financials & Executive Overview state", () => {
  let s = create({ studio: "Reload Pictures", producer: "Devon Cole", year: 2026, level: 1, cash: 40000 }, 6060);
  s = command(s, "advance", { weeks: 10 });
  s.ledger.push([s.week, "Credit draw", 3100, 0]);
  s.ledger.push([s.week, "Theatrical", 2200, 0]);
  s.cash += 5300;

  const before = buildExecutiveOverviewData(s, { period: "trailing_52w", scope: "consolidated" });
  const reloaded = JSON.parse(JSON.stringify(s));
  const after = buildExecutiveOverviewData(reloaded, { period: "trailing_52w", scope: "consolidated" });

  assert.equal(after.financials.incomeStatement.totalRevenue, before.financials.incomeStatement.totalRevenue);
  assert.equal(after.financials.cashFlow.debtInflows, 3100);
  assert.equal(after.workforce.summary.totalEmployees, before.workforce.summary.totalEmployees);
  assert.equal(after.header.marketValuation, before.header.marketValuation);
});
