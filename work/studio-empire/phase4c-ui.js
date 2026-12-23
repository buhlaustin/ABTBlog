import {
  initOwnership,
  capTable,
  FUNDING_ROUND_TYPES,
  canGoPublic,
  activeBondPrincipal,
} from "./ownership.js";
import {
  initExecSuite,
  EXEC_ROLES,
  EXEC_ROLE_IDS,
  computeExecEffectiveness,
  execEfficiencyModifiers,
} from "./executives-p4c.js";
import {
  initStartupFinance,
  FINANCING_PATHS,
  evaluateFinancingOdds,
  isPreFundingProtected,
} from "./startup-finance.js";
import {
  initOpex,
  OFFICE_TIERS,
  OFFICE_TIER_ORDER,
  computeOpexBreakdown,
  computeBurnAndRunway,
  consolidatedFinancialStatements,
} from "./opex.js";
import { initCorporate } from "./corporate.js";

export function capTableAndStartupPanel(s, { panel, stats, table, btn, form, field, select, esc, money }) {
  const own = initOwnership(s);
  const ct = capTable(s);
  const st = initStartupFinance(s);
  const ipoCheck = canGoPublic(s);
  const pub = own.publicCompany;
  const bondDebt = activeBondPrincipal(s);

  const summary = stats([
    ["Founder Ownership", ct.founderPct.toFixed(2) + "%"],
    ["Total Shares", ct.totalShares.toLocaleString("en-US")],
    ["Implied Valuation", money(ct.valuation)],
    ["Share Price", "$" + ct.sharePrice.toFixed(2)],
    ["Status", pub.isPublic ? "Public ($" + pub.ticker + ")" : "Private"],
    ["Corporate Bonds", money(bondDebt)],
  ]);

  const capRows = ct.rows.map((r) => [
    esc(r.name),
    esc(r.category),
    r.shares.toLocaleString("en-US"),
    r.pct.toFixed(2) + "%",
    money(r.investedAmount || 0),
    money(r.impliedValue),
    money(r.dividendsPaid || 0),
  ]);

  const roundOptions = Object.values(FUNDING_ROUND_TYPES).map((r) => [
    r.id,
    r.label + " (default " + r.defaultPct + "%)",
  ]);

  const outsideHolders = ct.rows.filter((r) => r.category !== "Founder");
  const buybackForm = outsideHolders.length
    ? form(
        "buybackShares",
        select(
          "Shareholder",
          "holderId",
          outsideHolders.map((h) => [h.id, h.name + " (" + h.pct.toFixed(2) + "%)"]),
        ) + field("Repurchase Spend ($K)", "amount", 500, 50, 10000000),
        "Repurchase & Retire Shares",
      )
    : "<p><small>100% founder-owned — no outside shares to repurchase.</small></p>";

  const bondRows = own.bonds.map((b) => [
    esc(b.label),
    money(b.remainingPrincipal),
    (b.couponRate * 100).toFixed(1) + "%",
    "W" + b.maturityWeek,
    esc(b.status),
    b.status === "Active"
      ? '<button type="button" data-action="repayCorporateBond" data-bond-id="' + b.id + '">Redeem</button>'
      : "—",
  ]);

  const ipoHtml = pub.isPublic
    ? stats([
        ["Ticker", "$" + pub.ticker],
        ["Live Share Price", "$" + pub.sharePrice.toFixed(2)],
        ["IPO Price", "$" + pub.ipoPrice.toFixed(2)],
        ["Market Cap", money(pub.marketCap)],
        ["Public Float", pub.floatPct.toFixed(2) + "%"],
        ["History Points", String(pub.priceHistory.length) + " wks"],
      ])
    : ipoCheck.eligible
      ? form(
          "launchIPO",
          field("Ticker Symbol", "ticker", pub.ticker) +
            field("Public Float (%)", "floatPct", 20, 10, 45),
          "Launch IPO →",
        )
      : "<p><small>IPO eligibility: " + esc(ipoCheck.reason || "Build studio valuation to $50M+") + "</small></p>";

  const startupHeader = stats([
    ["Starting Preset", esc(st.preset)],
    ["Pre-Funding Protection", isPreFundingProtected(s) ? "Active ($0 safe)" : "Standard"],
    ["Pitch Readiness", st.pitchScore + "/100"],
    ["Concept Readiness", st.conceptReadiness + "/100"],
    ["Non-Dilutive Raised", money(st.totalRaisedNonDilutive || 0)],
    ["Dilutive Raised", money(st.totalRaisedDilutive || 0)],
  ]);

  const freePrepBtns =
    '<div class="row">' +
    '<button type="button" class="gold" data-action="preparePitch">Prepare Investor Pitch ($0)</button> ' +
    '<button type="button" data-action="conceptualPlan">Conceptual Slate & Tech Planning ($0)</button>' +
    '</div>';

  const pathRows = FINANCING_PATHS.map((p) => {
    const ev = evaluateFinancingOdds(s, p.id);
    return [
      esc(p.pathGroup),
      esc(p.name),
      money(ev.amount),
      p.dilutive ? p.equityPct + "% equity" : "0% (Non-dilutive)",
      Math.round(ev.odds * 100) + "%",
      ev.onCooldown
        ? "<small>Cooldown until W" + ev.cooldownUntil + "</small>"
        : '<button type="button" data-action="applyForFinancing" data-path-id="' + p.id + '">Apply ($0)</button>',
    ];
  });

  const appHistoryRows = st.applications
    .slice(-10)
    .reverse()
    .map((a) => [
      "W" + a.week,
      esc(a.name),
      a.approved ? "Approved" : "Declined",
      Math.round(a.odds * 100) + "%",
      esc(a.reason),
    ]);

  return (
    panel(
      "Capitalization Table & Ownership",
      summary +
        table(
          "Shareholder|Category|Shares|Ownership %|Invested|Implied Value|Dividends",
          capRows,
        ),
    ) +
    panel(
      "Startup Financing Hub (8 Paths · Free Applications)",
      startupHeader +
        freePrepBtns +
        table("Path|Program / Investor|Est. Amount|Dilution|Est. Odds|Action", pathRows) +
        (appHistoryRows.length
          ? "<h4>Recent Applications</h4>" +
            table("Week|Program|Outcome|Odds|Notes", appHistoryRows)
          : ""),
    ) +
    panel(
      "Capital Structure · Funding Rounds, Dividends, Buybacks & Bonds",
      form(
        "raiseFundingRound",
        select("Round Type", "roundType", roundOptions) +
          field("Investor Name", "investorName", "Horizon Ventures") +
          field("Equity Sold (%)", "equityPct", 12, 1, 49) +
          field("Amount ($K, optional)", "amount", ""),
        "Close Funding Round",
      ) +
        form(
          "payOwnershipDividend",
          field("Total Dividend Payout ($K)", "amount", 500, 50, 100000000),
          "Pay Proportional Dividend",
        ) +
        buybackForm +
        form(
          "issueCorporateBond",
          field("Bond Label", "label", "Senior Notes " + (own.bonds.length + 1)) +
            field("Principal ($K)", "principal", 5000, 500, 1000000) +
            field("Term (Years)", "termYears", 3, 1, 10),
          "Issue Corporate Bond",
        ) +
        (bondRows.length
          ? table("Bond|Principal|Coupon|Maturity|Status|Action", bondRows)
          : ""),
    ) +
    panel("Public Company & IPO", ipoHtml)
  );
}

export function cSuiteExecutivesPanel(s, { panel, stats, table, btn, form, field, select, esc, money }) {
  const ex = initExecSuite(s);
  const eff = execEfficiencyModifiers(s);
  const pres = ex.seats.President;

  const summary = stats([
    ["Top Executive (President)", esc(pres?.name || s.producer)],
    ["Active C-Suite Seats", EXEC_ROLE_IDS.filter((id) => ex.seats[id]).length + " / " + EXEC_ROLE_IDS.length],
    ["CFO OpEx Efficiency", "-" + Math.round(eff.financeOverheadDiscount * 100) + "% finance/legal"],
    ["COO Admin Efficiency", "-" + Math.round(eff.adminOverheadDiscount * 100) + "% admin/ops"],
    ["CTO Tech Efficiency", "-" + Math.round(eff.techOverheadDiscount * 100) + "% tech/R&D"],
    ["President Comp", pres?.deferredComp ? "Deferred (" + money(pres.deferredAccrued || 0) + ")" : money(pres?.baseSalary || 0) + "/yr"],
  ]);

  const seatRows = EXEC_ROLES.map((r) => {
    const seat = ex.seats[r.id];
    if (!seat) {
      return [
        esc(r.label),
        "<small>Vacant</small>",
        "—",
        "—",
        "—",
        "—",
        '<button type="button" data-action="appointPlayerExecutive" data-role="' + esc(r.id) + '">Appoint Self</button>',
      ];
    }
    const effScore = computeExecEffectiveness(s, seat);
    return [
      "<strong>" + esc(r.label) + "</strong>",
      esc(seat.name) + (seat.holderType === "player" ? " <small>(Founder)</small>" : ""),
      seat.deferredComp ? "Deferred ($0)" : money(seat.baseSalary || 0) + "/yr",
      (seat.equityPct || 0).toFixed(2) + "%",
      effScore + "/100",
      seat.satisfaction + "/100",
      r.id === "President"
        ? "<small>Top Seat</small>"
        : '<button type="button" data-action="terminateExecutive" data-role="' + esc(r.id) + '">Vacate / Terminate</button>',
    ];
  });

  const openRoles = EXEC_ROLE_IDS.filter((id) => id !== "President" && !ex.seats[id]);
  const candRows = ex.candidates.map((c) => {
    const isOpen = !ex.seats[c.role];
    return [
      esc(c.name),
      esc(c.role),
      String(c.skill),
      c.experience + " yrs",
      money(c.askSalary) + "/yr",
      c.askEquityPct.toFixed(2) + "%",
      isOpen
        ? '<button type="button" data-action="hireExecutive" data-candidate-id="' + c.id + '" data-role="' + esc(c.role) + '">Hire at Ask</button>'
        : "<small>Seat Filled</small>",
    ];
  });

  const filledRoles = EXEC_ROLE_IDS.filter((id) => ex.seats[id]).map((id) => [id, id + " (" + ex.seats[id].name + ")"]);
  const renegForm = form(
    "renegotiateExecutive",
    select("Executive Seat", "role", filledRoles) +
      field("Annual Base Salary ($K)", "baseSalary", pres?.baseSalary || 0, 0, 50000) +
      field("Performance Bonus (%)", "performanceBonusPct", 10, 0, 50) +
      field("Profit Participation (%)", "profitParticipationPct", 0, 0, 15) +
      field("Additional Equity Grant (%)", "equityGrantPct", 0, 0, 5),
    "Update Compensation Package",
  );

  const histRows = ex.history
    .slice(-10)
    .reverse()
    .map((h) => ["W" + h.week, esc(h.type), esc(h.name), esc(h.role)]);

  return (
    panel(
      "Executive Leadership Roster (President = Founder · " + (EXEC_ROLE_IDS.length) + " Unified Roles)",
      summary +
        table("Role|Holder|Base Salary|Equity|Effectiveness|Satisfaction|Action", seatRows),
    ) +
    panel("Renegotiate Executive Compensation", renegForm) +
    panel(
      "Executive Candidate Pool" + (openRoles.length ? " (" + openRoles.length + " open seats)" : ""),
      "<p>" + ex.candidates.length + " executive candidates across " + (EXEC_ROLE_IDS.length - 1) + " roles. Refresh recruiting to see a new slate.</p>" +
        '<div class="exec-refresh">' +
        btn("Refresh all candidates", "refreshExecutiveCandidates", "All") +
        EXEC_ROLE_IDS.filter((id) => id !== "President").map((id) => btn("Refresh " + id, "refreshExecutiveCandidates", id)).join("") +
        "</div>" +
        table("Candidate|Target Role|Skill|Exp|Ask Salary|Ask Equity|Action", candRows),
    ) +
    (histRows.length ? panel("Executive Lifecycle & Moves", table("Week|Event|Executive|Role", histRows)) : "")
  );
}

export function opexAndRestructuringPanel(s, { panel, stats, table, btn, form, field, select, esc, money }) {
  const op = initOpex(s);
  const b = computeOpexBreakdown(s);
  const burn = computeBurnAndRunway(s);
  const stmt = consolidatedFinancialStatements(s, 52);
  const corp = initCorporate(s);

  const summary = stats([
    ["Weekly Structural OpEx", money(b.totalStructuralWeekly) + "/wk"],
    ["Annualized OpEx", money(b.annualizedOpex) + "/yr"],
    ["Net Weekly Burn", burn.netWeeklyBurn === 0 ? "$0 (Self-sustaining)" : money(burn.netWeeklyBurn) + "/wk"],
    ["Cash Runway", Number.isFinite(burn.runwayWeeks) ? burn.runwayWeeks + " wks" : "∞"],
    ["Total Headcount", String(b.totalHeadcount)],
    ["Office Footprint", esc(b.officeLabel)],
    ["Automation", "L" + b.automationLevel + " (-" + b.automationDiscountPct + "%)"],
    ["Exec Efficiency", "-" + b.execEfficiencyDiscountPct + "% waste"],
  ]);

  const catRows = [
    ["Departments (10 Depts)", money(b.categories.departments), "Charged in OpEx"],
    ["C-Suite Base Salaries", money(b.categories.execSuite), "Charged in OpEx (zero double-count)"],
    ["Legacy Studio Staff", money(b.categories.legacyStaff), "Charged in Empire tick"],
    ["Office Footprint (" + b.officeLabel + ")", money(b.categories.offices), "Charged in OpEx"],
    ["Owned & Leased Facilities", money(b.categories.facilities), "Charged in Real Estate / Facilities"],
    ["Tech Infra & Licensing Support", money(b.categories.techInfra), "Charged in OpEx"],
    ["Legal, Accounting & Compliance", money(b.categories.legalCompliance), "Charged in OpEx"],
    ["Production & Facility Insurance", money(b.categories.insurance), "Charged in OpEx"],
    ["Subsidiaries Admin Overhead", money(b.categories.subsidiaries), "Charged in OpEx"],
    ["Streaming Ops & CDN", money(b.categories.streamingOps), "Charged in OpEx"],
    ["Distribution & Exhibition Ops", money(b.categories.distributionOps), "Charged in OpEx"],
    ["Public Company SOX Compliance", money(b.categories.publicCompliance), "Charged in OpEx (Public only)"],
  ];

  const deptRows = b.departmentRows.map((d) => [
    esc(d.name) + (d.essential ? "" : " <small>(Nonessential)</small>"),
    "L" + d.level,
    String(d.headcount),
    d.outsourced ? "Outsourced" : "In-House",
    d.suspended ? "Suspended" : "Active",
    money(d.weeklyCost) + "/wk",
    '<button type="button" data-action="updateDepartment" data-department-id="' + d.id + '" data-mode="expand">Expand</button> ' +
      '<button type="button" data-action="updateDepartment" data-department-id="' + d.id + '" data-mode="reduce">Reduce</button> ' +
      '<button type="button" data-action="updateDepartment" data-department-id="' + d.id + '" data-mode="outsource">' + (d.outsourced ? "In-House" : "Outsource") + '</button>',
  ]);

  const officeForm = form(
    "setOfficeTier",
    select(
      "Office Footprint",
      "targetTier",
      OFFICE_TIER_ORDER.map((id) => [
        id,
        OFFICE_TIERS[id].label + " (" + money(OFFICE_TIERS[id].weeklyCost) + "/wk)",
      ]),
      op.officeTier,
    ),
    "Consolidate / Change Office",
  );

  const activeSubs = (corp.subsidiaries || []).filter((x) => x.active);
  const divestForm = activeSubs.length
    ? form(
        "divestSubsidiary",
        select("Subsidiary", "subsidiaryId", activeSubs.map((x) => [x.id, x.name])),
        "Divest Subsidiary",
      )
    : "";

  const restructuringControls =
    '<div class="row">' +
    '<button type="button" class="gold" data-action="deployAutomation">Deploy Automation (L' + op.automationLevel + ' → L' + Math.min(3, op.automationLevel + 1) + ')</button> ' +
    '<button type="button" data-action="toggleSuspendNonessential">' + (op.nonessentialSuspended ? "Resume Nonessential Ops" : "Suspend Nonessential Ops") + '</button>' +
    '</div>' +
    officeForm +
    divestForm;

  const stmtRows = [
    ["Parent Standalone", money(stmt.parent.revenue), money(stmt.parent.operatingExpenses), money(stmt.parent.debtService), money(stmt.parent.netOperatingIncome)],
    ...stmt.subsidiaries.map((sub) => [
      "Subsidiary · " + esc(sub.name),
      money(sub.revenue),
      money(sub.expenses),
      "$0",
      money(sub.netIncome),
    ]),
    ["Intercompany Eliminations", "-" + money(stmt.intercompanyEliminations), "-" + money(stmt.intercompanyEliminations), "$0", "$0"],
    [
      "<strong>Consolidated Total</strong>",
      "<strong>" + money(stmt.consolidated.revenue) + "</strong>",
      "<strong>" + money(stmt.consolidated.operatingExpenses) + "</strong>",
      "<strong>" + money(stmt.consolidated.debtService) + "</strong>",
      "<strong>" + money(stmt.consolidated.netOperatingIncome) + "</strong>",
    ],
  ];

  return (
    panel(
      "Dynamic Structural Operating Expenses (True Operating Leverage)",
      summary +
        "<p><small>OpEx is driven strictly by real company footprint (headcount, C-Suite salaries, offices, facilities, active shoots, streaming, and compliance) — NEVER a percentage of revenue, cash, or valuation.</small></p>" +
        table("Category|Weekly Cost|Accounting Source", catRows),
    ) +
    panel(
      "10 Lightweight Departments (Expand · Reduce · Outsource)",
      table("Department|Level|Headcount|Model|Status|Weekly OpEx|Actions", deptRows),
    ) +
    panel("Restructuring & Cost Reduction Tools", restructuringControls) +
    panel(
      "Consolidated Financial Statements (52-Week · Intercompany Eliminations)",
      table("Entity|Revenue|Operating Expenses|Debt Service|Net Operating Income", stmtRows) +
        "<p><small>Zero Double-Counting Audit: " + (stmt.doubleCountCheck.zeroDoubleCount ? "PASS" : "CHECK") +
        " · Production " + money(stmt.expenseCategories.productionSpend) +
        " · Marketing " + money(stmt.expenseCategories.marketingSpend) +
        " · Exec Salaries " + money(stmt.expenseCategories.execSalaries) +
        " · Facilities " + money(stmt.expenseCategories.facilityCosts) +
        " · R&D " + money(stmt.expenseCategories.rdSpend) +
        " · Debt " + money(stmt.expenseCategories.debtService) + "</small></p>",
    )
  );
}
