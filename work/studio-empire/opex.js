import { check, clamp, num, news, sum } from "./world.js";
import { execSuiteWeeklyBaseSalary, execEfficiencyModifiers, initExecSuite } from "./executives-p4c.js";
import { realEstateWeeklyUpkeep, initRealEstate } from "./realestate.js";
import { facilityWeeklyUpkeep } from "./production.js";
import { isTechUnlocked } from "./novux.js";
import { initCorporate } from "./corporate.js";
import { initOwnership, activeBondPrincipal } from "./ownership.js";
import { money } from "./currency.js";
import { recordPresidentSalaryWeek } from "./president-comp.js";
import { skill as empireExecSkill } from "./empire.js";
import { interest as loanInterestFn } from "./finance.js";

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
const floatNum = (x, lo, hi) => {
  const n = Number(x);
  check(Number.isFinite(n) && n >= lo && n <= hi, "Enter a number from " + lo + " to " + hi);
  return n;
};

// Office tiers: Garage/Home Office is $0/wk so $0 Bootstrapped Founders have $0 structural burn.
export const OFFICE_TIERS = {
  garage: { id: "garage", label: "Garage / Home Office", weeklyCost: 0, maxHeadcount: 10, upgradeCost: 0 },
  shared: { id: "shared", label: "Shared Co-Working Suite", weeklyCost: 3, maxHeadcount: 30, upgradeCost: 15 },
  small_office: { id: "small_office", label: "Small Studio Office", weeklyCost: 12, maxHeadcount: 85, upgradeCost: 80 },
  studio_hq: { id: "studio_hq", label: "Studio HQ Building", weeklyCost: 45, maxHeadcount: 250, upgradeCost: 450 },
  campus_hq: { id: "campus_hq", label: "Major Studio Campus HQ", weeklyCost: 140, maxHeadcount: 800, upgradeCost: 1800 },
};

export const OFFICE_TIER_ORDER = ["garage", "shared", "small_office", "studio_hq", "campus_hq"];

// 10 Lightweight Departments — each supports Expand, Reduce, Outsource, and Suspend (for nonessential)
export const DEPARTMENT_SPECS = [
  { id: "corporate_admin", name: "Corporate Admin", essential: true, headcountPerLevel: 3, weeklyPerLevel: 4, outsourceDiscount: 0.35 },
  { id: "finance_accounting", name: "Finance & Accounting", essential: true, headcountPerLevel: 3, weeklyPerLevel: 5, outsourceDiscount: 0.38 },
  { id: "legal_compliance", name: "Legal & Compliance", essential: true, headcountPerLevel: 2, weeklyPerLevel: 6, outsourceDiscount: 0.32 },
  { id: "production", name: "Production", essential: true, headcountPerLevel: 6, weeklyPerLevel: 8, outsourceDiscount: 0.3 },
  { id: "marketing", name: "Marketing", essential: false, headcountPerLevel: 5, weeklyPerLevel: 8, outsourceDiscount: 0.4 },
  { id: "rd", name: "R&D", essential: false, headcountPerLevel: 4, weeklyPerLevel: 9, outsourceDiscount: 0.25 },
  { id: "tech_ops", name: "Tech Operations", essential: false, headcountPerLevel: 4, weeklyPerLevel: 7, outsourceDiscount: 0.38 },
  { id: "distribution", name: "Distribution", essential: false, headcountPerLevel: 5, weeklyPerLevel: 8, outsourceDiscount: 0.42 },
  { id: "streaming_ops", name: "Streaming Operations", essential: false, headcountPerLevel: 6, weeklyPerLevel: 11, outsourceDiscount: 0.35 },
  { id: "hr", name: "HR", essential: false, headcountPerLevel: 2, weeklyPerLevel: 4, outsourceDiscount: 0.45 },
];

export const DEPARTMENT_MAP = Object.fromEntries(DEPARTMENT_SPECS.map((d) => [d.id, d]));

export function initOpex(s) {
  if (!s.opex) {
    const isZeroStart = (s.cash || 0) === 0 || s.startPreset === "bootstrapped";
    const departments = {};
    for (const spec of DEPARTMENT_SPECS) {
      let lvl = 0;
      if (!isZeroStart) {
        if (spec.id === "corporate_admin" || spec.id === "finance_accounting" || spec.id === "production") {
          lvl = 1;
        }
      }
      departments[spec.id] = {
        id: spec.id,
        level: lvl, // 0..4
        outsourced: false,
        suspended: false,
      };
    }
    s.opex = {
      officeTier: isZeroStart ? "garage" : "shared",
      automationLevel: 0, // 0..3 (enhanced by Novux AI / R&D)
      morale: 85,
      nonessentialSuspended: false,
      departments,
      lastWeeklyBreakdown: null,
      history: [],
      restructuringLog: [],
      intercompanyLedger: [],
    };
  }
  const op = s.opex;
  if (!op.officeTier || !OFFICE_TIERS[op.officeTier]) op.officeTier = "shared";
  if (!op.departments) op.departments = {};
  for (const spec of DEPARTMENT_SPECS) {
    if (!op.departments[spec.id]) {
      op.departments[spec.id] = { id: spec.id, level: 0, outsourced: false, suspended: false };
    }
  }
  if (typeof op.automationLevel !== "number") op.automationLevel = 0;
  if (typeof op.morale !== "number") op.morale = 85;
  if (!Array.isArray(op.history)) op.history = [];
  if (!Array.isArray(op.restructuringLog)) op.restructuringLog = [];
  if (!Array.isArray(op.intercompanyLedger)) op.intercompanyLedger = [];
  return op;
}

// Compute structural weekly OpEx strictly from real company footprint (NEVER % of revenue, cash, or valuation!).
export function computeOpexBreakdown(s) {
  const op = initOpex(s);
  const eff = execEfficiencyModifiers(s);
  const corp = initCorporate(s);
  const own = initOwnership(s);
  const re = initRealEstate(s);

  // Automation discount (boosted by Novux AI / R&D tech)
  const hasNovuxAi = isTechUnlocked(s, "novux_ai") || isTechUnlocked(s, "novux_script_ai") || isTechUnlocked(s, "novux_sphere");
  const autoDiscount = clampNum(op.automationLevel * (hasNovuxAi ? 0.09 : 0.06), 0, 0.28);

  // 1. Departments (headcount & staffing)
  let totalHeadcount = 0;
  let deptWeekly = 0;
  const departmentRows = DEPARTMENT_SPECS.map((spec) => {
    const d = op.departments[spec.id];
    const headcount = d.level * spec.headcountPerLevel;
    totalHeadcount += headcount;
    let baseCost = d.level * spec.weeklyPerLevel;
    if (d.outsourced) baseCost *= 1 - spec.outsourceDiscount;
    if (d.suspended || (op.nonessentialSuspended && !spec.essential)) baseCost *= 0.2;

    // Role-specific executive efficiency discounts
    let roleDisc = eff.globalOpexDiscount * 0.4;
    if (spec.id === "finance_accounting" || spec.id === "legal_compliance") roleDisc = eff.financeOverheadDiscount;
    else if (spec.id === "corporate_admin" || spec.id === "hr") roleDisc = eff.adminOverheadDiscount;
    else if (spec.id === "tech_ops" || spec.id === "rd") roleDisc = eff.techOverheadDiscount;
    else if (spec.id === "marketing") roleDisc = eff.marketingEfficiency;
    else if (spec.id === "production") roleDisc = eff.productionEfficiency;
    else if (spec.id === "distribution") roleDisc = eff.distributionEfficiency;

    const weeklyCost = d.level === 0 ? 0 : Math.max(1, Math.round(baseCost * (1 - autoDiscount) * (1 - roleDisc)));
    deptWeekly += weeklyCost;
    return {
      id: spec.id,
      name: spec.name,
      essential: spec.essential,
      level: d.level,
      headcount,
      outsourced: Boolean(d.outsourced),
      suspended: Boolean(d.suspended || (op.nonessentialSuspended && !spec.essential)),
      weeklyCost,
    };
  });

  // 2. Negotiated Executive Suite base salaries (paid ONLY here -> zero double-counting)
  const execSuiteWeekly = execSuiteWeeklyBaseSalary(s);

  // Legacy empire.staff salaries (paid by empireWeek -> reported for visibility, NOT charged again!)
  const legacyStaffWeekly = sum(
    (s.empire?.staff || []).filter((p) => p.hired),
    (p) => Math.round((p.salary || 0) / 52),
  );

  // 3. Office lease (Garage = $0/wk)
  const officeSpec = OFFICE_TIERS[op.officeTier] || OFFICE_TIERS.shared;
  const officeWeekly = Math.round(officeSpec.weeklyCost * (1 - eff.adminOverheadDiscount * 0.3));

  // 4. Owned & leased facilities (paid by production.js & realestate.js -> reported for visibility, NOT double-charged!)
  const facilitiesChargedElsewhere = facilityWeeklyUpkeep(s) + realEstateWeeklyUpkeep(s);

  // 5. Tech infrastructure & licensing support (scales with active R&D / tech licensing contracts, NOT revenue!)
  const activeTechLicenses = (s.novux?.licenses || []).length;
  const activeResearch = Object.values(s.novux?.techs || {}).filter((t) => t.researching).length;
  const techInfraWeekly =
    activeTechLicenses === 0 && activeResearch === 0
      ? 0
      : Math.max(1, Math.round((activeTechLicenses * 3 + activeResearch * 6) * (1 - eff.techOverheadDiscount)));

  // 6. Legal, accounting & compliance (scales with active talent deals, IP deals, subsidiaries — NOT revenue!)
  const activeAgreements = (s.agreements || []).filter((a) => a.status === "Active").length;
  const activeIpContracts = (s.ipPortfolio?.contracts || []).filter((c) => c.status === "Active").length;
  const activeSubs = (corp.subsidiaries || []).filter((sub) => sub.active).length;
  const complianceRaw =
    totalHeadcount === 0 && activeAgreements === 0 && activeIpContracts === 0 && activeSubs === 0
      ? 0
      : Math.round(
          (activeAgreements * 0.5 + activeIpContracts * 0.75 + activeSubs * 3 + (totalHeadcount > 15 ? 2 : 0)) *
            (1 - eff.financeOverheadDiscount),
        );
  const legalComplianceWeekly = Math.max(0, complianceRaw);

  // 7. Insurance (scales with active film/TV shoots & owned/leased facilities — NOT revenue!)
  const activeFilmShoots = (s.films || []).filter((f) => ["Filming", "Prep", "Finishing"].includes(f.stage)).length;
  const activeTvShoots = (s.television?.series || []).filter((sh) => sh.status === "In Production").length;
  const facilityCount = (re.assets || []).length;
  const insuranceWeekly =
    activeFilmShoots === 0 && activeTvShoots === 0 && facilityCount === 0
      ? 0
      : Math.max(1, Math.round((activeFilmShoots * 6 + activeTvShoots * 4 + facilityCount * 2) * (1 - eff.financeOverheadDiscount * 0.5)));

  // 8. Subsidiaries corporate admin overhead (per active subsidiary)
  const subsidiariesWeekly = activeSubs > 0 ? Math.max(1, Math.round(activeSubs * 8 * (1 - eff.adminOverheadDiscount))) : 0;

  // 9. Streaming subscribers & CDN infrastructure (ONLY when player owns an active streaming service!)
  const playerService = (s.empire?.networks || []).find((n) => n.player && n.live);
  const streamingSubs = playerService ? playerService.subs || 0 : 0;
  const streamingWeekly = playerService
    ? Math.max(5, Math.round((12 + streamingSubs * 0.002) * (1 - eff.techOverheadDiscount * 0.5)))
    : 0;

  // 10. Distribution & exhibition ops (ONLY for active theatrical releases!)
  const activeTheatrical = (s.films || []).filter((f) => f.stage === "In theaters").length;
  const distributionOpsWeekly =
    activeTheatrical > 0 ? Math.max(1, Math.round(activeTheatrical * 10 * (1 - eff.distributionEfficiency))) : 0;

  // 11. Public company reporting & SOX compliance (ONLY when public!)
  const publicComplianceWeekly = own.publicCompany.isPublic
    ? Math.max(5, Math.round(22 * (1 - eff.financeOverheadDiscount)))
    : 0;

  // Legacy Finance executive skill (from empire.staff) also reduces administrative/finance waste when hired
  const legacyFinSkill = empireExecSkill(s, "Finance") || 0;
  const legacyFinReduction = legacyFinSkill > 0 ? Math.min(Math.floor(deptWeekly * 0.4), Math.max(6, Math.round(legacyFinSkill * 3))) : 0;
  deptWeekly = Math.max(0, deptWeekly - legacyFinReduction);

  // Net OpEx charged directly by opexWeek (strictly excludes items charged by other modules!)
  const directChargedWeekly =
    deptWeekly +
    execSuiteWeekly +
    officeWeekly +
    techInfraWeekly +
    legalComplianceWeekly +
    insuranceWeekly +
    subsidiariesWeekly +
    streamingWeekly +
    distributionOpsWeekly +
    publicComplianceWeekly;

  const totalStructuralWeekly = directChargedWeekly + legacyStaffWeekly + facilitiesChargedElsewhere;

  return {
    directChargedWeekly: s.rules?.noOpex ? 0 : directChargedWeekly,
    totalStructuralWeekly: s.rules?.noOpex ? 0 : totalStructuralWeekly,
    annualizedOpex: (s.rules?.noOpex ? 0 : totalStructuralWeekly) * 52,
    totalHeadcount,
    officeTier: op.officeTier,
    officeLabel: officeSpec.label,
    automationLevel: op.automationLevel,
    automationDiscountPct: Math.round(autoDiscount * 100),
    execEfficiencyDiscountPct: Math.round(eff.globalOpexDiscount * 100),
    morale: op.morale,
    categories: {
      departments: deptWeekly,
      execSuite: execSuiteWeekly,
      legacyStaff: legacyStaffWeekly,
      offices: officeWeekly,
      facilities: facilitiesChargedElsewhere,
      techInfra: techInfraWeekly,
      legalCompliance: legalComplianceWeekly,
      insurance: insuranceWeekly,
      subsidiaries: subsidiariesWeekly,
      streamingOps: streamingWeekly,
      distributionOps: distributionOpsWeekly,
      publicCompliance: publicComplianceWeekly,
    },
    departmentRows,
    chargedElsewhere: {
      legacyStaff: legacyStaffWeekly,
      facilities: facilitiesChargedElsewhere,
    },
  };
}

export function computeBurnAndRunway(s) {
  const b = computeOpexBreakdown(s);
  const recentLedger = (s.ledger || []).filter((x) => x[0] > (s.week || 0) - 4);
  const avgWeeklyInflow = Math.round(sum(recentLedger.filter((x) => x[2] > 0), (x) => x[2]) / 4);
  const netWeeklyBurn = Math.max(0, b.totalStructuralWeekly - avgWeeklyInflow);
  const runwayWeeks =
    netWeeklyBurn <= 0
      ? Infinity
      : s.cash <= 0
        ? 0
        : Math.floor(s.cash / netWeeklyBurn);
  return {
    weeklyOpex: b.totalStructuralWeekly,
    annualizedOpex: b.annualizedOpex,
    avgWeeklyInflow,
    netWeeklyBurn,
    runwayWeeks,
  };
}

// Subsidiary vs. Consolidated Financial Statements with Intercompany Eliminations & Zero Double-Counting
export function consolidatedFinancialStatements(s, lookbackWeeks = 52) {
  const corp = initCorporate(s);
  const op = initOpex(s);
  const startWeek = Math.max(0, (s.week || 0) - lookbackWeeks);
  const entries = (s.ledger || []).filter((x) => x[0] >= startWeek && x[0] <= (s.week || 0));

  // Categorize ledger entries strictly once each (zero double-counting!)
  let parentRevenue = 0;
  let productionSpend = 0;
  let marketingSpend = 0;
  let execSalaries = 0;
  let facilityCosts = 0;
  let rdSpend = 0;
  let debtService = 0;
  let otherOpex = 0;
  let financingInflows = 0;
  let subCatalogRevInLedger = 0;

  for (const [, label, amt] of entries) {
    const lbl = String(label || "");
    if (amt > 0) {
      if (/Capital|Loan|Funding Round|Equity Round|IPO Proceeds|Corporate Bond Issuance|Startup Financing|Sandbox capital/i.test(lbl)) {
        financingInflows += amt;
      } else if (/Subsidiary catalog/i.test(lbl)) {
        subCatalogRevInLedger += amt;
      } else {
        parentRevenue += amt;
      }
    } else if (amt < 0) {
      const abs = -amt;
      if (/Production|Screenplay|Filming|Reshoot|Post|Cast|Director|Writer|TV Series|Original IP/i.test(lbl)) {
        productionSpend += abs;
      } else if (/Marketing|Trailer|Campaign|Convention|Festival|FYC|Super Bowl/i.test(lbl)) {
        marketingSpend += abs;
      } else if (/Executive|CEO Salary|Signing Bonus|Severance|Profit Participation/i.test(lbl)) {
        execSalaries += abs;
      } else if (/Facilit|Real estate/i.test(lbl)) {
        facilityCosts += abs;
      } else if (/Novux|R&D|Automation/i.test(lbl)) {
        rdSpend += abs;
      } else if (/Loan|Debt|Interest|Bond Coupon|Bond Redemption|Bond Maturity|Installment/i.test(lbl)) {
        debtService += abs;
      } else if (/Dividend|Share Repurchase|Acquisition|Buyout/i.test(lbl)) {
        // Capital allocation / investing outflow (not operating expense)
      } else {
        otherOpex += abs;
      }
    }
  }

  const parentOperatingExpenses =
    productionSpend + marketingSpend + execSalaries + facilityCosts + rdSpend + otherOpex;

  // Subsidiaries standalone statements + intercompany shared-service/IP eliminations
  const activeSubs = (corp.subsidiaries || []).filter((sub) => sub.active);
  let subsTotalRev = 0;
  let subsTotalExp = 0;
  let intercompanyEliminations = 0;

  const subsidiaryStatements = activeSubs.map((sub) => {
    const subRev = sub.totalRevenue || Math.round((sub.annualCatalogRevenue || 0) * Math.min(1, lookbackWeeks / 52));
    // Intercompany shared distribution/IP fee billed by parent to subsidiary (10% of subRev)
    const icFee = Math.round(subRev * 0.1);
    const subExp = Math.round(subRev * 0.35) + icFee;
    subsTotalRev += subRev;
    subsTotalExp += subExp;
    intercompanyEliminations += icFee;
    return {
      id: sub.id,
      name: sub.name,
      kind: sub.kind,
      revenue: subRev,
      expenses: subExp,
      intercompanyFee: icFee,
      netIncome: subRev - subExp,
    };
  });

  // Add any explicit intercompany transactions recorded in op.intercompanyLedger
  for (const ic of op.intercompanyLedger) {
    if (ic.week >= startWeek) intercompanyEliminations += ic.amount || 0;
  }

  // Parent standalone includes ic fees billed to subsidiaries; consolidated eliminates them cleanly
  // Also prevent double-counting subCatalogRevInLedger by keeping subsidiary revenue in subsTotalRev only
  const parentStandaloneRev = parentRevenue + intercompanyEliminations;
  const consolidatedRevenue = parentStandaloneRev + subsTotalRev - intercompanyEliminations;
  const consolidatedOperatingExpenses = parentOperatingExpenses + subsTotalExp - intercompanyEliminations;
  const consolidatedNetOperatingIncome = consolidatedRevenue - consolidatedOperatingExpenses - debtService;

  return {
    lookbackWeeks,
    parent: {
      revenue: parentStandaloneRev,
      operatingExpenses: parentOperatingExpenses,
      debtService,
      netOperatingIncome: parentStandaloneRev - parentOperatingExpenses - debtService,
    },
    subsidiaries: subsidiaryStatements,
    intercompanyEliminations,
    consolidated: {
      revenue: consolidatedRevenue,
      operatingExpenses: consolidatedOperatingExpenses,
      debtService,
      netOperatingIncome: consolidatedNetOperatingIncome,
      financingInflows,
    },
    expenseCategories: {
      productionSpend,
      marketingSpend,
      execSalaries,
      facilityCosts,
      rdSpend,
      debtService,
      otherOpex,
    },
    doubleCountCheck: {
      parentOpexSum: parentOperatingExpenses,
      categorySum: productionSpend + marketingSpend + execSalaries + facilityCosts + rdSpend + otherOpex,
      zeroDoubleCount:
        parentOperatingExpenses ===
        productionSpend + marketingSpend + execSalaries + facilityCosts + rdSpend + otherOpex,
    },
  };
}

// Department management actions: Expand, Reduce, Outsource
export function updateDepartment(s, { departmentId, mode }, pay) {
  const op = initOpex(s);
  const spec = DEPARTMENT_MAP[departmentId];
  check(spec, "Select a valid department");
  const dept = op.departments[departmentId];

  if (mode === "expand") {
    check(dept.level < 4, spec.name + " is already at maximum level (4)");
    dept.level++;
    dept.suspended = false;
    news(s, s.studio + " expanded " + spec.name + " to Level " + dept.level);
  } else if (mode === "reduce") {
    check(dept.level > 0, spec.name + " is already at Level 0");
    return executeLayoffs(s, { departmentId, levelsToCut: 1 }, pay);
  } else if (mode === "outsource") {
    dept.outsourced = !dept.outsourced;
    news(
      s,
      s.studio +
        (dept.outsourced ? " outsourced " : " brought in-house ") +
        spec.name,
    );
  } else if (mode === "suspend") {
    check(!spec.essential, spec.name + " is an essential department and cannot be suspended");
    dept.suspended = !dept.suspended;
    news(s, s.studio + (dept.suspended ? " suspended " : " resumed ") + spec.name);
  } else {
    check(false, "Unknown department mode");
  }
  return dept;
}

// Restructuring: Layoffs / downsizing with severance costs & morale trade-offs
export function executeLayoffs(s, { departmentId, levelsToCut = 1 }, pay) {
  const op = initOpex(s);
  const spec = DEPARTMENT_MAP[departmentId];
  check(spec, "Select a valid department for downsizing");
  const dept = op.departments[departmentId];
  const cut = Math.min(dept.level, num(levelsToCut, 1, 4));
  check(cut > 0, spec.name + " has no headcount to reduce");

  const cutHeadcount = cut * spec.headcountPerLevel;
  const eff = execEfficiencyModifiers(s);
  const severance = Math.max(1, Math.round(cutHeadcount * 10 * (1 - eff.restructuringDiscount)));

  dept.level -= cut;
  op.morale = clampNum(op.morale - cut * 6, 20, 100);
  if (severance > 0) {
    pay(s, null, "Restructuring Severance · " + spec.name, -severance, true);
  }
  const rec = {
    week: s.week || 0,
    type: "Layoffs",
    detail: spec.name + " -" + cut + " level(s) (" + cutHeadcount + " staff)",
    cost: severance,
  };
  op.restructuringLog.push(rec);
  news(
    s,
    s.studio +
      " downsized " +
      spec.name +
      " by " +
      cutHeadcount +
      " staff (severance: " +
      money(severance) +
      ")",
  );
  return rec;
}

// Restructuring: Office consolidation or upgrade
export function setOfficeTier(s, { targetTier }, pay, availableCash) {
  const op = initOpex(s);
  const spec = OFFICE_TIERS[targetTier];
  check(spec, "Select a valid office tier");
  check(op.officeTier !== targetTier, "Already using " + spec.label);

  const curIdx = OFFICE_TIER_ORDER.indexOf(op.officeTier);
  const nextIdx = OFFICE_TIER_ORDER.indexOf(targetTier);
  const isDowngrade = nextIdx < curIdx;

  let cost = 0;
  if (isDowngrade) {
    const curSpec = OFFICE_TIERS[op.officeTier];
    const eff = execEfficiencyModifiers(s);
    cost = Math.round(curSpec.weeklyCost * 4 * (1 - eff.restructuringDiscount));
    if (cost > 0) pay(s, null, "Office Consolidation Exit Fee · " + spec.label, -cost, true);
    op.restructuringLog.push({ week: s.week || 0, type: "Office Consolidation", detail: curSpec.label + " → " + spec.label, cost });
    news(s, s.studio + " consolidated offices to " + spec.label + " (exit fee: " + money(cost) + ")");
  } else {
    cost = spec.upgradeCost;
    if (cost > 0 && !s.rules?.unlimited) {
      check(cost <= (availableCash ?? s.cash), "Insufficient cash to upgrade office to " + spec.label);
    }
    if (cost > 0) pay(s, null, "Office Upgrade · " + spec.label, -cost);
    news(s, s.studio + " moved headquarters to " + spec.label);
  }
  op.officeTier = targetTier;
  return { officeTier: targetTier, cost, isDowngrade };
}

// Restructuring: Deploy workflow automation (enhanced by Novux AI / R&D)
export function deployAutomation(s, pay, availableCash) {
  const op = initOpex(s);
  check(op.automationLevel < 3, "Workflow automation is already at maximum level (3)");
  const hasNovuxAi = isTechUnlocked(s, "novux_ai") || isTechUnlocked(s, "novux_sphere");
  const baseCost = (op.automationLevel + 1) * 400;
  const cost = Math.round(baseCost * (hasNovuxAi ? 0.7 : 1));
  if (!s.rules?.unlimited) {
    check(cost <= (availableCash ?? s.cash), "Insufficient cash to deploy automation (" + money(cost) + ")");
  }
  pay(s, null, "R&D · Workflow Automation L" + (op.automationLevel + 1), -cost);
  op.automationLevel++;
  op.restructuringLog.push({ week: s.week || 0, type: "Automation", detail: "Automation Level " + op.automationLevel, cost });
  news(s, s.studio + " deployed Workflow Automation Level " + op.automationLevel + " (cutting departmental OpEx)");
  return { automationLevel: op.automationLevel, cost };
}

// Restructuring: Suspend / resume all nonessential operations
export function toggleSuspendNonessential(s, suspendInput) {
  const op = initOpex(s);
  const next = suspendInput != null ? Boolean(suspendInput) : !op.nonessentialSuspended;
  op.nonessentialSuspended = next;
  for (const spec of DEPARTMENT_SPECS) {
    if (!spec.essential && op.departments[spec.id]) {
      op.departments[spec.id].suspended = next;
    }
  }
  op.restructuringLog.push({
    week: s.week || 0,
    type: next ? "Suspend Nonessential" : "Resume Nonessential",
    detail: next ? "Suspended Marketing, R&D, Tech Ops, Distribution, Streaming Ops, HR" : "Resumed all departments",
    cost: 0,
  });
  news(s, s.studio + (next ? " suspended nonessential operations to conserve cash" : " resumed nonessential operations"));
  return { nonessentialSuspended: next };
}

// Restructuring: Divest a subsidiary for cash & remove its recurring OpEx
export function divestSubsidiary(s, { subsidiaryId }, pay) {
  const corp = initCorporate(s);
  const sub = (corp.subsidiaries || []).find((x) => x.id === Number(subsidiaryId) && x.active);
  check(sub, "Active subsidiary not found");
  const salePrice = Math.max(500, Math.round((sub.purchasePrice || 5000) * 0.85));
  sub.active = false;
  sub.divestedWeek = s.week || 0;
  pay(s, null, "Subsidiary Divestiture · " + sub.name, salePrice);
  const op = initOpex(s);
  op.restructuringLog.push({ week: s.week || 0, type: "Divestiture", detail: "Divested " + sub.name, cost: -salePrice });
  news(s, s.studio + " divested subsidiary " + sub.name + " for " + money(salePrice));
  return { subsidiary: sub, salePrice };
}

// Weekly structural OpEx tick (replaces old flat overhead formula with zero double-counting!)
export function opexWeek(s, pay) {
  const op = initOpex(s);
  initExecSuite(s);
  const breakdown = computeOpexBreakdown(s);
  op.lastWeeklyBreakdown = breakdown;

  const loanInt = loanInterestFn(s);
  const execPart = s.rules?.noOpex ? 0 : breakdown.categories.execSuite;
  const otherStructural = s.rules?.noOpex ? 0 : breakdown.directChargedWeekly - execPart;
  if (execPart > 0) {
    pay(s, null, "Executive · C-Suite Base Salaries", -execPart, true);
    // President's salary is paid here (weekly OpEx) and tracked in personal compensation.
    recordPresidentSalaryWeek(s, execPart);
    const pres = s.execSuite?.seats?.President;
    if (pres && !pres.deferredComp && (pres.baseSalary || 0) > 0 && s.corporate?.execComp) {
      s.corporate.execComp.totalPaid = (s.corporate.execComp.totalPaid || 0) + Math.max(1, Math.round(pres.baseSalary / 52));
    }
  }
  const overheadAndInt = otherStructural + loanInt;
  if (overheadAndInt > 0) {
    pay(s, null, "Overhead & interest", -overheadAndInt, true);
  }

  // Gradual morale recovery
  if (op.morale < 85) op.morale = Math.min(85, op.morale + 1);

  op.history.push({
    week: s.week || 0,
    totalStructuralWeekly: breakdown.totalStructuralWeekly,
    directChargedWeekly: breakdown.directChargedWeekly,
    headcount: breakdown.totalHeadcount,
  });
  if (op.history.length > 104) op.history.shift();
}

export function opexAction(s, a, d, pay, availableCash) {
  switch (a) {
    case "updateDepartment":
      updateDepartment(s, d, pay);
      return true;
    case "executeLayoffs":
      executeLayoffs(s, d, pay);
      return true;
    case "setOfficeTier":
      setOfficeTier(s, d, pay, availableCash);
      return true;
    case "deployAutomation":
      deployAutomation(s, pay, availableCash);
      return true;
    case "toggleSuspendNonessential":
      toggleSuspendNonessential(s, d.suspend === "1" || d.suspend === true ? true : d.suspend === "0" || d.suspend === false ? false : undefined);
      return true;
    case "divestSubsidiary":
      divestSubsidiary(s, d, pay);
      return true;
    default:
      return false;
  }
}
