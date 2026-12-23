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

function cardForm(action, html, label, btnClass = "", id = "") {
  return (
    '<form class="card-form" data-action="' +
    action +
    '" data-id="' +
    id +
    '">' +
    html +
    '<div class="form-actions"><button class="' +
    btnClass +
    '">' +
    label +
    "</button></div></form>"
  );
}

export function capTableAndStartupPanel(s, { panel, stats, table, btn, form, field, select, esc, money }) {
  const own = initOwnership(s);
  const ct = capTable(s);
  const st = initStartupFinance(s);
  const ipoCheck = canGoPublic(s);
  const pub = own.publicCompany;
  const bondDebt = activeBondPrincipal(s);

  // Unmistakable confirmation banner for YC / accelerator / startup financing & closed funding rounds
  let outcomeBanner = "";
  const lastApp = st.lastOutcome;
  const lastRnd = own.lastRoundOutcome;
  const showRoundFirst = lastRnd && (!lastApp || lastRnd.week >= lastApp.week);

  if (showRoundFirst && lastRnd) {
    outcomeBanner =
      '<div class="notice-banner is-success" role="status">' +
      '<div class="notice-banner-head"><span class="badge-ok">Funding Closed</span><strong>' +
      esc(lastRnd.roundName) +
      " closed with " +
      esc(lastRnd.investorName) +
      "</strong></div>" +
      "<p><strong>+" +
      money(lastRnd.amount) +
      "</strong> wired to studio cash for <strong>" +
      Number(lastRnd.equityPct).toFixed(2) +
      "% equity</strong> at a " +
      money(lastRnd.postMoney) +
      " post-money valuation. Covered in Industry News.</p>" +
      "</div>";
  } else if (lastApp) {
    if (lastApp.approved) {
      const terms = lastApp.dilutive
        ? Number(lastApp.equityPct).toFixed(2) + "% equity"
        : "non-dilutive backing";
      outcomeBanner =
        '<div class="notice-banner is-success" role="status">' +
        '<div class="notice-banner-head"><span class="badge-ok">Accepted &amp; Funded</span><strong>' +
        esc(lastApp.name) +
        " backed " +
        esc(s.studio) +
        "</strong></div>" +
        "<p><strong>+" +
        money(lastApp.amount) +
        "</strong> added to studio cash (" +
        terms +
        "). Your studio's milestone has been published in Industry News.</p>" +
        "</div>";
    } else {
      outcomeBanner =
        '<div class="notice-banner is-declined" role="status">' +
        '<div class="notice-banner-head"><span class="badge-warn">Application Declined</span><strong>' +
        esc(lastApp.name) +
        " passed this cycle</strong></div>" +
        "<p>" +
        esc(lastApp.reason) +
        "</p>" +
        "</div>";
    }
  }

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
  const buybackCardBody = outsideHolders.length
    ? cardForm(
        "buybackShares",
        select(
          "Shareholder",
          "holderId",
          outsideHolders.map((h) => [h.id, h.name + " (" + h.pct.toFixed(2) + "%)"]),
        ) + field("Repurchase Spend ($K)", "amount", 500, 50, 10000000),
        "Repurchase & Retire Shares",
      )
    : '<p class="panel-empty">100% founder-owned — no outside shares available to repurchase.</p>';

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
      ? cardForm(
          "launchIPO",
          field("Ticker Symbol", "ticker", pub.ticker) +
            field("Public Float (%)", "floatPct", 20, 10, 45),
          "Launch IPO →",
          "gold",
        )
      : '<p class="panel-hint">IPO eligibility: ' + esc(ipoCheck.reason || "Build studio valuation to $50M+") + "</p>";

  const startupHeader = stats([
    ["Starting Preset", esc(st.preset)],
    ["Early-Stage Runway", isPreFundingProtected(s) ? "Protected ($0 safe)" : "Standard"],
    ["Pitch Readiness", st.pitchScore + "/100"],
    ["Concept Readiness", st.conceptReadiness + "/100"],
    ["Non-Dilutive Raised", money(st.totalRaisedNonDilutive || 0)],
    ["Dilutive Raised", money(st.totalRaisedDilutive || 0)],
  ]);

  const freePrepBtns =
    '<div class="action-bar">' +
    '<button type="button" class="gold" data-action="preparePitch">Prepare Investor Pitch ($0)</button>' +
    '<button type="button" data-action="conceptualPlan">Conceptual Slate &amp; Tech Planning ($0)</button>' +
    "</div>";

  const pathRows = FINANCING_PATHS.map((p) => {
    const ev = evaluateFinancingOdds(s, p.id);
    return [
      esc(p.pathGroup),
      "<strong>" + esc(p.name) + "</strong>",
      money(ev.amount),
      p.dilutive ? p.equityPct + "% equity" : "Non-dilutive",
      Math.round(ev.odds * 100) + "%",
      ev.onCooldown
        ? '<span class="badge-muted">Cooldown · W' + ev.cooldownUntil + "</span>"
        : '<button type="button" data-action="applyForFinancing" data-path-id="' + p.id + '">Apply ($0)</button>',
    ];
  });

  const appHistoryRows = st.applications
    .slice(-10)
    .reverse()
    .map((a) => [
      "W" + a.week,
      esc(a.name),
      a.approved ? '<span class="badge-ok">Approved</span>' : '<span class="badge-warn">Declined</span>',
      Math.round(a.odds * 100) + "%",
      esc(a.reason),
    ]);

  const capitalGrid =
    '<div class="action-grid">' +
    '<div class="action-card">' +
    "<h4>Funding Rounds</h4>" +
    '<p class="action-card-desc">Raise primary growth capital from outside investors in exchange for newly issued shares.</p>' +
    cardForm(
      "raiseFundingRound",
      select("Round Type", "roundType", roundOptions) +
        field("Investor Name", "investorName", "Horizon Ventures") +
        field("Equity Sold (%)", "equityPct", 12, 1, 49) +
        '<label>Amount ($K, optional)<input name="amount" value="" type="number" min="50" max="2000000" placeholder="Auto from valuation"></label>',
      "Close Funding Round",
      "gold",
    ) +
    "</div>" +
    '<div class="action-card">' +
    "<h4>Shareholder Dividends</h4>" +
    '<p class="action-card-desc">Distribute surplus studio cash proportionally to all shareholders on the cap table.</p>' +
    cardForm(
      "payOwnershipDividend",
      field("Total Dividend Payout ($K)", "amount", 500, 50, 100000000),
      "Pay Proportional Dividend",
    ) +
    "</div>" +
    '<div class="action-card">' +
    "<h4>Share Buybacks</h4>" +
    '<p class="action-card-desc">Repurchase and retire outside investor shares to consolidate founder ownership.</p>' +
    buybackCardBody +
    "</div>" +
    '<div class="action-card">' +
    "<h4>Corporate Bonds</h4>" +
    '<p class="action-card-desc">Issue fixed-term corporate notes to raise debt capital without diluting equity.</p>' +
    cardForm(
      "issueCorporateBond",
      field("Bond Label", "label", "Senior Notes " + (own.bonds.length + 1)) +
        field("Principal ($K)", "principal", 5000, 500, 1000000) +
        field("Term (Years)", "termYears", 3, 1, 10),
      "Issue Corporate Bond",
    ) +
    "</div>" +
    "</div>" +
    (bondRows.length
      ? '<h4 class="sub-heading">Active Corporate Bonds</h4>' +
        table("Bond|Principal|Coupon|Maturity|Status|Action", bondRows)
      : "");

  return (
    outcomeBanner +
    panel(
      "Capitalization Table & Ownership",
      summary +
        table(
          "Shareholder|Category|Shares|Ownership %|Invested|Implied Value|Dividends",
          capRows,
        ),
    ) +
    panel(
      "Startup Financing Hub",
      '<p class="panel-lead">Pitch accelerators, grants, angels, and venture investors to fund your early slate without upfront application fees.</p>' +
        startupHeader +
        freePrepBtns +
        table("Path|Program / Investor|Est. Amount|Dilution|Est. Odds|Action", pathRows) +
        (appHistoryRows.length
          ? '<h4 class="sub-heading">Recent Applications</h4>' +
            table("Week|Program|Outcome|Odds|Notes", appHistoryRows)
          : ""),
    ) +
    panel("Capital Structure", capitalGrid) +
    panel("Public Company & IPO", ipoHtml)
  );
}

export function cSuiteExecutivesPanel(s, { panel, stats, table, btn, form, field, select, esc, money }) {
  const ex = initExecSuite(s);
  const eff = execEfficiencyModifiers(s);
  const pres = ex.seats.President;

  const summary = stats([
    ["President", esc(pres?.name || s.producer)],
    ["Filled Seats", EXEC_ROLE_IDS.filter((id) => ex.seats[id]).length + " / " + EXEC_ROLE_IDS.length],
    ["CFO Efficiency", "-" + Math.round(eff.financeOverheadDiscount * 100) + "% Finance & Legal"],
    ["COO Efficiency", "-" + Math.round(eff.adminOverheadDiscount * 100) + "% Admin & Ops"],
    ["CTO Efficiency", "-" + Math.round(eff.techOverheadDiscount * 100) + "% Tech & R&D"],
    ["President Comp", pres?.deferredComp ? "Deferred (" + money(pres.deferredAccrued || 0) + ")" : money(pres?.baseSalary || 0) + "/yr"],
  ]);

  const seatRows = EXEC_ROLES.map((r) => {
    const seat = ex.seats[r.id];
    if (!seat) {
      return [
        esc(r.label),
        '<span class="badge-muted">Vacant</span>',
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
      esc(seat.name) + (seat.holderType === "player" ? ' <span class="badge-gold">Founder</span>' : ""),
      seat.deferredComp ? "Deferred ($0)" : money(seat.baseSalary || 0) + "/yr",
      (seat.equityPct || 0).toFixed(2) + "%",
      effScore + "/100",
      seat.satisfaction + "/100",
      r.id === "President"
        ? '<span class="badge-muted">Top Seat</span>'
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
        : '<span class="badge-muted">Seat Filled</span>',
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
      "Executive Leadership Roster",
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
    ["Weekly OpEx", money(b.totalStructuralWeekly) + "/wk"],
    ["Annualized OpEx", money(b.annualizedOpex) + "/yr"],
    ["Net Weekly Burn", burn.netWeeklyBurn === 0 ? "$0 (Self-sustaining)" : money(burn.netWeeklyBurn) + "/wk"],
    ["Cash Runway", Number.isFinite(burn.runwayWeeks) ? burn.runwayWeeks + " wks" : "∞"],
    ["Total Headcount", String(b.totalHeadcount)],
    ["Office Footprint", esc(b.officeLabel)],
    ["Automation", "L" + b.automationLevel + " (-" + b.automationDiscountPct + "%)"],
    ["Exec Efficiency", "-" + b.execEfficiencyDiscountPct + "% waste"],
  ]);

  const catRows = [
    ["Studio Departments", money(b.categories.departments), "Operating Expenses"],
    ["Executive Salaries", money(b.categories.execSuite), "Operating Expenses"],
    ["Department Head Payroll", money(b.categories.legacyStaff), "Studio Payroll"],
    ["Office Footprint (" + b.officeLabel + ")", money(b.categories.offices), "Operating Expenses"],
    ["Owned & Leased Facilities", money(b.categories.facilities), "Real Estate & Facilities"],
    ["Tech Infrastructure & Support", money(b.categories.techInfra), "Operating Expenses"],
    ["Legal, Accounting & Compliance", money(b.categories.legalCompliance), "Operating Expenses"],
    ["Production & Facility Insurance", money(b.categories.insurance), "Operating Expenses"],
    ["Subsidiaries Admin Overhead", money(b.categories.subsidiaries), "Operating Expenses"],
    ["Streaming Ops & CDN", money(b.categories.streamingOps), "Operating Expenses"],
    ["Distribution & Exhibition Ops", money(b.categories.distributionOps), "Operating Expenses"],
    ["Public Company Compliance", money(b.categories.publicCompliance), "Public Companies"],
  ];

  const deptRows = b.departmentRows.map((d) => [
    esc(d.name) + (d.essential ? "" : ' <span class="badge-muted">Optional</span>'),
    "L" + d.level,
    String(d.headcount),
    d.outsourced ? '<span class="badge-gold">Outsourced</span>' : "In-House",
    d.suspended ? '<span class="badge-warn">Suspended</span>' : '<span class="badge-ok">Active</span>',
    money(d.weeklyCost) + "/wk",
    '<button type="button" data-action="updateDepartment" data-department-id="' + d.id + '" data-mode="expand">Expand</button> ' +
      '<button type="button" data-action="updateDepartment" data-department-id="' + d.id + '" data-mode="reduce">Reduce</button> ' +
      '<button type="button" data-action="updateDepartment" data-department-id="' + d.id + '" data-mode="outsource">' + (d.outsourced ? "In-House" : "Outsource") + "</button>",
  ]);

  const officeCard =
    '<div class="action-card">' +
    "<h4>Office Footprint</h4>" +
    '<p class="action-card-desc">Upgrade headquarters capacity as headcount grows or downsize to cut weekly lease overhead.</p>' +
    cardForm(
      "setOfficeTier",
      select(
        "Office Tier",
        "targetTier",
        OFFICE_TIER_ORDER.map((id) => [
          id,
          OFFICE_TIERS[id].label + " (" + money(OFFICE_TIERS[id].weeklyCost) + "/wk)",
        ]),
        op.officeTier,
      ),
      "Consolidate / Change Office",
    ) +
    "</div>";

  const activeSubs = (corp.subsidiaries || []).filter((x) => x.active);
  const divestCard = activeSubs.length
    ? '<div class="action-card">' +
      "<h4>Subsidiary Divestiture</h4>" +
      '<p class="action-card-desc">Spin off or sell an operating subsidiary to streamline overhead and focus capital.</p>' +
      cardForm(
        "divestSubsidiary",
        select("Subsidiary", "subsidiaryId", activeSubs.map((x) => [x.id, x.name])),
        "Divest Subsidiary",
      ) +
      "</div>"
    : "";

  const restructuringControls =
    '<div class="action-grid">' +
    '<div class="action-card">' +
    "<h4>Automation &amp; Operations</h4>" +
    '<p class="action-card-desc">Invest in studio workflow automation or pause nonessential departments during cash crunches.</p>' +
    '<div class="action-bar">' +
    '<button type="button" class="gold" data-action="deployAutomation">Deploy Automation (L' + op.automationLevel + " → L" + Math.min(3, op.automationLevel + 1) + ")</button>" +
    '<button type="button" data-action="toggleSuspendNonessential">' + (op.nonessentialSuspended ? "Resume Nonessential Ops" : "Suspend Nonessential Ops") + "</button>" +
    "</div>" +
    "</div>" +
    officeCard +
    divestCard +
    "</div>";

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
      "Operating Expenses & Overhead",
      summary +
        "<p class=\"panel-lead\">Weekly overhead reflects your studio's actual footprint — departments, executive salaries, office space, facilities, and distribution operations.</p>" +
        table("Category|Weekly Cost|Cost Center", catRows),
    ) +
    panel(
      "Studio Departments",
      table("Department|Level|Headcount|Model|Status|Weekly OpEx|Actions", deptRows),
    ) +
    panel("Restructuring & Cost Reduction", restructuringControls) +
    panel(
      "Consolidated Financial Statements (52-Week)",
      table("Entity|Revenue|Operating Expenses|Debt Service|Net Operating Income", stmtRows) +
        '<p class="panel-hint">52-Week Spend Breakdown: Production ' + money(stmt.expenseCategories.productionSpend) +
        " · Marketing " + money(stmt.expenseCategories.marketingSpend) +
        " · Executive Salaries " + money(stmt.expenseCategories.execSalaries) +
        " · Facilities " + money(stmt.expenseCategories.facilityCosts) +
        " · R&amp;D " + money(stmt.expenseCategories.rdSpend) +
        " · Debt Service " + money(stmt.expenseCategories.debtService) + "</p>",
    )
  );
}
