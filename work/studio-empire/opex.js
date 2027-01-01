import { check, num, news, sum } from "./world.js";
import { execSuiteWeeklyBaseSalary, execEfficiencyModifiers, initExecSuite, reconcileSubsidiaryLeadership } from "./executives-p4c.js";
import { realEstateWeeklyUpkeep, initRealEstate } from "./realestate.js";
import { facilityWeeklyUpkeep } from "./production.js";
import { isTechUnlocked, novuxProductionModifiers } from "./novux.js";
import {
  initCorporate,
  computeAuthoritativeFinancials,
  classifyLedgerEntry,
  subsidiaryCanBeFilmLabel,
  subsidiaryCanBeTvLabel,
  filmHasReleased,
  stampFilmReleaseLabel,
  removeLabelFromFilmCoLabels,
} from "./corporate.js";
import { initOwnership } from "./ownership.js";
import { money } from "./currency.js";
import { recordPresidentSalaryWeek } from "./president-comp.js";
import { skill as empireExecSkill } from "./empire.js";
import { interest as loanInterestFn } from "./finance.js";
import { computeBenefitsSummary, computeCultureInitiativesSummary, applyRestructuringCommunication, cultureSimulationEffects } from "./corporate-life.js";
import {
  MAX_DEPT_HEADCOUNT,
  AUTO_VP_THRESHOLD,
  STAFFING_MODELS,
  WORK_ARRANGEMENTS,
  OFFICE_TIERS,
  OFFICE_TIER_ORDER,
  DEPARTMENT_SPECS,
  DEPARTMENT_MAP,
  ensureOpexState,
  workforceSummary,
  computeDepartmentWorkloads,
  updateSmoothedDepartmentDemand,
  departmentOperationalEffects,
  computeDepartmentWeeklyCost,
  computeStaffingTransition,
  validateHeadcount,
} from "./staffing.js";

export {
  MAX_DEPT_HEADCOUNT,
  AUTO_VP_THRESHOLD,
  STAFFING_MODELS,
  WORK_ARRANGEMENTS,
  OFFICE_TIERS,
  OFFICE_TIER_ORDER,
  DEPARTMENT_SPECS,
  DEPARTMENT_MAP,
  workforceSummary,
  computeDepartmentWorkloads,
  updateSmoothedDepartmentDemand,
  departmentOperationalEffects,
};

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));

export function initOpex(s) {
  return ensureOpexState(s);
}

function getDeptPricingContext(s, deptId) {
  const op = initOpex(s);
  const eff = execEfficiencyModifiers(s);
  const hasNovuxAi = isTechUnlocked(s, "novux_ai") || isTechUnlocked(s, "novux_script_ai") || isTechUnlocked(s, "novux_sphere");
  const autoDiscount = clampNum(op.automationLevel * (hasNovuxAi ? 0.09 : 0.06), 0, 0.28);
  let roleDisc = eff.globalOpexDiscount * 0.4;
  if (deptId === "finance_accounting" || deptId === "legal_compliance") roleDisc = eff.financeOverheadDiscount;
  else if (deptId === "corporate_admin" || deptId === "hr") roleDisc = eff.adminOverheadDiscount;
  else if (deptId === "tech_ops" || deptId === "rd") roleDisc = eff.techOverheadDiscount;
  else if (deptId === "marketing") roleDisc = eff.marketingEfficiency;
  else if (deptId === "production") roleDisc = eff.productionEfficiency;
  else if (deptId === "distribution") roleDisc = eff.distributionEfficiency;
  return { eff, autoDiscount, roleDisc };
}

// Preview exact weekly/annualized payroll delta, VP addition/removal, and severance BEFORE confirming.
export function previewDepartmentStaffing(s, { departmentId, headcount, staffingModel, workArrangement, suspended }) {
  const op = initOpex(s);
  const spec = DEPARTMENT_MAP[departmentId];
  check(spec, "Select a valid department");
  const dept = op.departments[departmentId];
  const nextHeadcount = headcount != null && headcount !== "" ? clampNum(Math.round(Number(headcount)), 0, MAX_DEPT_HEADCOUNT) : dept.headcount;
  const nextModel = staffingModel && STAFFING_MODELS[staffingModel] ? staffingModel : dept.staffingModel;
  const nextArr = workArrangement && WORK_ARRANGEMENTS[workArrangement] ? workArrangement : dept.workArrangement;
  const nextSuspended = suspended != null ? Boolean(suspended) : dept.suspended;
  const { eff, autoDiscount, roleDisc } = getDeptPricingContext(s, departmentId);
  const deptFx = departmentOperationalEffects(s);
  return computeStaffingTransition(
    s,
    spec,
    { headcount: dept.headcount, staffingModel: dept.staffingModel, workArrangement: dept.workArrangement, suspended: dept.suspended },
    { headcount: nextHeadcount, staffingModel: nextModel, workArrangement: nextArr, suspended: nextSuspended },
    {
      restructuringDiscount: eff.restructuringDiscount,
      layoffMoraleMitigation: deptFx.layoffMoraleMitigation,
      autoDiscount,
      roleDisc,
    },
  );
}

// Compute structural weekly OpEx strictly from real company footprint (NEVER % of revenue, cash, or valuation!).
export function computeOpexBreakdown(s) {
  const op = initOpex(s);
  const eff = execEfficiencyModifiers(s);
  const corp = initCorporate(s);
  const own = initOwnership(s);
  const re = initRealEstate(s);
  const wf = workforceSummary(s);
  const deptFx = departmentOperationalEffects(s);

  const hasNovuxAi = isTechUnlocked(s, "novux_ai") || isTechUnlocked(s, "novux_script_ai") || isTechUnlocked(s, "novux_sphere");
  const autoDiscount = clampNum(op.automationLevel * (hasNovuxAi ? 0.09 : 0.06), 0, 0.28);

  // 1. Departments (flexible 0..1000 headcount + automatic VP at >4 in-house staff)
  let deptWeekly = 0;
  let deptStaffWeekly = 0;
  let deptVpWeekly = 0;
  const departmentRows = DEPARTMENT_SPECS.map((spec) => {
    const d = op.departments[spec.id];
    const wfRow = wf.byDepartment.find((x) => x.id === spec.id);
    const fxRow = deptFx.byDept[spec.id];
    const { roleDisc } = getDeptPricingContext(s, spec.id);
    const suspended = Boolean(d.suspended || (op.nonessentialSuspended && !spec.essential));
    const cost = computeDepartmentWeeklyCost(
      spec,
      { headcount: d.headcount, staffingModel: d.staffingModel, workArrangement: d.workArrangement, suspended },
      { autoDiscount, roleDisc },
    );
    deptStaffWeekly += cost.weeklyStaffCost;
    deptVpWeekly += cost.weeklyVpCost;
    deptWeekly += cost.weeklyCost;
    return {
      id: spec.id,
      name: spec.name,
      essential: spec.essential,
      reportsTo: spec.reportsTo,
      summary: spec.summary,
      hiringHint: spec.hiringHint,
      headcount: cost.headcount,
      inHouseStaff: cost.inHouseStaff,
      contractors: cost.contractors,
      hasVp: Boolean(cost.hasVp),
      vpCount: cost.hasVp,
      deptEmployees: cost.deptEmployees,
      vpTitle: wfRow.vpTitle,
      leadershipLabel: wfRow.leadershipLabel,
      staffingModel: d.staffingModel,
      staffingModelLabel: wfRow.staffingModelLabel,
      workArrangement: d.workArrangement,
      workArrangementLabel: wfRow.workArrangementLabel,
      outsourced: d.staffingModel === "outsourced",
      suspended,
      status: suspended ? "Suspended" : cost.headcount === 0 ? "Lean" : "Active",
      workloadUnits: fxRow.workloadUnits,
      currentUnits: fxRow.currentUnits,
      smoothedUnits: fxRow.smoothedUnits,
      recommendedStaff: fxRow.recommendedStaff,
      workloadLabel: fxRow.workloadLabel,
      demandSources: fxRow.demandSources,
      effectiveness: fxRow.effectiveness,
      effectivenessPct: fxRow.effectivenessPct,
      bonusSummary: fxRow.bonusSummary,
      weeklyStaffCost: cost.weeklyStaffCost,
      weeklyVpCost: cost.weeklyVpCost,
      weeklyCost: cost.weeklyCost,
      annualizedCost: cost.annualizedCost,
    };
  });

  // 2. Negotiated Executive Suite base salaries (paid ONLY here -> zero double-counting)
  const execSuiteWeekly = execSuiteWeeklyBaseSalary(s);

  // Legacy empire.staff salaries (paid by empireWeek -> reported for visibility, NOT charged again!)
  const legacyStaffWeekly = sum(
    (s.empire?.staff || []).filter((p) => p.hired),
    (p) => Math.round((p.salary || 0) / 52),
  );

  // 3. Office lease (Garage = $0/wk; reduced by COO + Corporate Admin effectiveness)
  const officeSpec = OFFICE_TIERS[op.officeTier] || OFFICE_TIERS.shared;
  const cultureFx = cultureSimulationEffects(s);
  const officeWeekly = Math.round(
    officeSpec.weeklyCost * (1 - eff.adminOverheadDiscount * 0.3) * (1 - deptFx.adminEfficiency * 0.5) * (1 - (cultureFx.operationalEfficiency || 0)),
  );

  // 4. Owned & leased facilities (paid by production.js & realestate.js -> reported for visibility, NOT double-charged!)
  const facilitiesChargedElsewhere = facilityWeeklyUpkeep(s) + realEstateWeeklyUpkeep(s);

  // 5. Tech infrastructure & licensing support (reduced by CTO + Tech Ops effectiveness)
  const activeTechLicenses = (s.novux?.licenses || []).length;
  const activeResearch = Object.values(s.novux?.techs || {}).filter((t) => t.researching).length;
  const techInfraWeekly =
    activeTechLicenses === 0 && activeResearch === 0
      ? 0
      : Math.max(
          1,
          Math.round(
            (activeTechLicenses * 3 + activeResearch * 6) *
              (1 - eff.techOverheadDiscount) *
              (1 - deptFx.techUpkeepDiscount),
          ),
        );

  // 6. Legal, accounting & compliance (reduced by CFO + Legal & Compliance + Finance effectiveness)
  const activeAgreements = (s.agreements || []).filter((a) => a.status === "Active").length;
  const activeIpContracts = (s.ipPortfolio?.contracts || []).filter((c) => c.status === "Active").length;
  const activeSubs = (corp.subsidiaries || []).filter((sub) => sub.active).length;
  const complianceRaw =
    wf.departmentStaff === 0 && activeAgreements === 0 && activeIpContracts === 0 && activeSubs === 0
      ? 0
      : Math.round(
          (activeAgreements * 0.5 + activeIpContracts * 0.75 + activeSubs * 3 + (wf.departmentStaff > 15 ? 2 : 0)) *
            (1 - eff.financeOverheadDiscount) *
            (1 - deptFx.legalComplianceDiscount),
        );
  const legalComplianceWeekly = Math.max(0, complianceRaw);

  // 7. Insurance (reduced by CFO + Finance & Accounting effectiveness)
  const activeFilmShoots = (s.films || []).filter((f) => ["Filming", "Prep", "Finishing"].includes(f.stage)).length;
  const activeTvShoots = (s.television?.series || []).filter((sh) => sh.status === "In Production").length;
  const facilityCount = (re.assets || []).length;
  const insuranceWeekly =
    activeFilmShoots === 0 && activeTvShoots === 0 && facilityCount === 0
      ? 0
      : Math.max(
          1,
          Math.round(
            (activeFilmShoots * 6 + activeTvShoots * 4 + facilityCount * 2) *
              (1 - eff.financeOverheadDiscount * 0.5) *
              (1 - deptFx.financeEfficiency * 0.45) *
              (1 - deptFx.productionCostDiscount * 0.6) *
              (1 - (novuxProductionModifiers(s).insuranceDisc || 0)),
          ),
        );

  // 8. Subsidiaries corporate admin overhead (reduced by COO + Corporate Admin effectiveness)
  const subsidiariesWeekly =
    activeSubs > 0
      ? Math.max(
          1,
          Math.round(
            activeSubs * 8 * (1 - eff.adminOverheadDiscount) * (1 - deptFx.adminEfficiency),
          ),
        )
      : 0;

  // 9. Streaming subscribers & CDN infrastructure (reduced by CTO + Streaming Ops effectiveness)
  const playerService = (s.empire?.networks || []).find((n) => n.player && n.live);
  const streamingSubs = playerService ? playerService.subs || 0 : 0;
  const streamingWeekly = playerService
    ? Math.max(
        5,
        Math.round(
          (12 + streamingSubs * 0.002) *
            (1 - eff.techOverheadDiscount * 0.5) *
            (1 - deptFx.streamingCostDiscount),
        ),
      )
    : 0;

  // 10. Distribution & exhibition ops (reduced by Head of Distribution + Distribution dept effectiveness)
  const activeTheatrical = (s.films || []).filter((f) => f.stage === "In theaters").length;
  const distributionOpsWeekly =
    activeTheatrical > 0
      ? Math.max(
          1,
          Math.round(
            activeTheatrical * 10 * (1 - eff.distributionEfficiency) * (1 - deptFx.distributionOpsDiscount),
          ),
        )
      : 0;

  // 11. Public company reporting & SOX compliance (reduced by CFO + Finance & Accounting effectiveness)
  const publicComplianceWeekly = own.publicCompany.isPublic
    ? Math.max(5, Math.round(22 * (1 - eff.financeOverheadDiscount) * (1 - deptFx.financeEfficiency)))
    : 0;

  // Legacy Finance executive skill (from empire.staff) also reduces administrative/finance waste when hired
  const legacyFinSkill = empireExecSkill(s, "Finance") || 0;
  const legacyFinReduction = legacyFinSkill > 0 ? Math.min(Math.floor(deptWeekly * 0.4), Math.max(6, Math.round(legacyFinSkill * 3))) : 0;
  deptWeekly = Math.max(0, deptWeekly - legacyFinReduction);

  // 12. Company-wide employee benefits (strictly scaled by eligible direct employees; $0 if 0 direct staff or Corporate Life disabled)
  const employeeBenefitsWeekly = computeBenefitsSummary(s).weeklyCost;
  const cultureInitiativesWeekly = computeCultureInitiativesSummary(s).weeklyCost;

  const directChargedWeekly =
    deptWeekly +
    execSuiteWeekly +
    employeeBenefitsWeekly +
    cultureInitiativesWeekly +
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
    totalWeekly: s.rules?.noOpex ? 0 : totalStructuralWeekly,
    annualizedOpex: (s.rules?.noOpex ? 0 : totalStructuralWeekly) * 52,
    totalHeadcount: wf.totalEmployees,
    workforce: wf,
    departmentEffects: deptFx,
    officeTier: op.officeTier,
    officeLabel: officeSpec.label,
    automationLevel: op.automationLevel,
    automationDiscountPct: Math.round(autoDiscount * 100),
    execEfficiencyDiscountPct: Math.round(eff.globalOpexDiscount * 100),
    morale: op.morale,
    categories: {
      departments: deptWeekly,
      departmentStaff: deptStaffWeekly,
      departmentVps: deptVpWeekly,
      execSuite: execSuiteWeekly,
      employeeBenefits: employeeBenefitsWeekly,
      cultureInitiatives: cultureInitiativesWeekly,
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
      // Credit applied to department payroll by a hired legacy Finance executive (already netted out of `departments`).
      legacyFinanceDiscount: legacyFinReduction,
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
  // Only operating revenue counts as recurring inflow. Loans, credit/card draws, equity rounds, IPO proceeds,
  // capital & sandbox grants, and investing proceeds (divestitures, asset sales) are financing/investing cash
  // flows and must not make the studio look self-sustaining.
  const operatingInflows = recentLedger.filter(
    (x) => x[2] > 0 && classifyLedgerEntry(x[1], x[2]).section === "operatingRevenue",
  );
  const avgWeeklyInflow = Math.round(sum(operatingInflows, (x) => x[2]) / 4);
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

// Subsidiary vs. Consolidated Financial Statements — powered by Single Authoritative Financial Layer
export const OPEX_SUB_TABS = [
  ["overhead", "Overhead Breakdown"],
  ["departments", "Departments & Headcount"],
  ["restructuring", "Restructuring & Office"],
  ["statements", "Consolidated Statements"],
];

export function resolveOpexSubTab(id) {
  return OPEX_SUB_TABS.some(([tabId]) => tabId === id) ? id : "overhead";
}

// Display-only row filter for the Consolidated Statements table. The statement
// object and every cash, OpEx, P&L, balance sheet and valuation figure stay as computed.
export function shouldShowConsolidatedSubsidiaryRow(sub) {
  if (!sub) return false;
  if (subsidiaryCanBeFilmLabel(sub) || subsidiaryCanBeTvLabel(sub)) return true;
  return [sub.revenue, sub.expenses, sub.netIncome].some((v) => (Number(v) || 0) !== 0);
}

export function visibleConsolidatedSubsidiaries(subsidiaries) {
  return (subsidiaries || []).filter(shouldShowConsolidatedSubsidiaryRow);
}

export function consolidatedFinancialStatements(s, lookbackWeeks = 52) {
  const auth = computeAuthoritativeFinancials(s, {
    afterWeek: (s.week || 0) - lookbackWeeks,
    endWeek: s.week || 0,
    scope: "consolidated",
  });
  const inc = auth.incomeStatement;
  const cf = auth.cashFlow;
  const eb = auth.entityBreakdown;

  const productionSpend = inc.productionCosts;
  const streamingPlatformSpend = inc.streamingPlatformCosts || 0;
  const marketingSpend = inc.marketingCosts;
  const execSalaries = inc.payrollAndExecCosts;
  const facilityCosts = inc.facilitiesUpkeepCosts;
  const rdSpend = inc.rdCosts;
  const debtService = 0; // Interest is included in overheadAndInterest; debt principal repayments are financing cash flows
  const otherOpex = inc.corporateLifeCosts + inc.overheadInterestCosts + inc.otherOperatingCosts;
  const totalCategorySum = productionSpend + streamingPlatformSpend + marketingSpend + execSalaries + facilityCosts + rdSpend + otherOpex;

  const activeSubs = (s.corporate?.subsidiaries || []).filter((sub) => sub && sub.active !== false);
  const subById = new Map(activeSubs.map((sub) => [sub.id, sub]));
  let icElim = eb.intercompanyEliminations || 0;
  const subRows = eb.subsidiaries.map((sub) => {
    const rawSub = subById.get(sub.id);
    const feeBase = Math.max(sub.revenue || 0, rawSub?.totalRevenue || 0);
    const icFee = rawSub && feeBase > 0 ? Math.round(feeBase * 0.1) : 0;
    icElim += icFee;
    return { ...sub, intercompanyFee: icFee };
  });
  const parentStandaloneRev = eb.parent.revenue + icElim;

  return {
    lookbackWeeks,
    parent: {
      revenue: parentStandaloneRev,
      operatingExpenses: eb.parent.expenses,
      debtService,
      netOperatingIncome: parentStandaloneRev - eb.parent.expenses - debtService,
    },
    subsidiaries: subRows,
    intercompanyEliminations: icElim,
    consolidated: {
      revenue: inc.totalRevenue,
      operatingExpenses: inc.totalExpenses,
      debtService,
      netOperatingIncome: inc.netOperatingIncome,
      netIncome: inc.netOperatingIncome,
      financingInflows: cf.debtInflows + cf.equityInflows + cf.capitalContributions,
      financingCashFlow: cf.financingCashFlow,
      investingCashFlow: cf.investingCashFlow,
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
      parentOpexSum: inc.totalExpenses,
      categorySum: totalCategorySum,
      zeroDoubleCount: inc.totalExpenses === totalCategorySum,
    },
  };
}

export function setDepartmentStaffing(s, { departmentId, headcount, staffingModel, workArrangement, suspended, communicationMode }, pay) {
  const op = initOpex(s);
  const spec = DEPARTMENT_MAP[departmentId];
  check(spec, "Select a valid department");
  const dept = op.departments[departmentId];

  const nextHeadcount = headcount != null && headcount !== "" ? validateHeadcount(headcount) : dept.headcount;
  const nextModel = staffingModel != null && staffingModel !== "" ? staffingModel : dept.staffingModel;
  check(STAFFING_MODELS[nextModel], "Select a valid staffing model");
  const nextArr = workArrangement != null && workArrangement !== "" ? workArrangement : dept.workArrangement;
  check(WORK_ARRANGEMENTS[nextArr], "Select a valid work arrangement");
  let nextSuspended = suspended != null ? (suspended === true || suspended === "1" || suspended === "true") : dept.suspended;
  if (nextSuspended) check(!spec.essential, spec.name + " is an essential department and cannot be suspended");
  if (nextHeadcount > dept.headcount) nextSuspended = false;

  const preview = previewDepartmentStaffing(s, {
    departmentId,
    headcount: nextHeadcount,
    staffingModel: nextModel,
    workArrangement: nextArr,
    suspended: nextSuspended,
  });

  dept.headcount = nextHeadcount;
  dept.staffingModel = nextModel;
  dept.outsourced = nextModel === "outsourced";
  dept.workArrangement = nextArr;
  dept.suspended = nextSuspended;

  let commResult = null;
  if (preview.severanceCost > 0) {
    pay(s, null, "Restructuring Severance · " + spec.name, -preview.severanceCost, true);
    const layoffDetail =
      spec.name +
      " -" +
      preview.cutInHouse +
      " staff" +
      (preview.vpRemoved ? " (incl. VP)" : "");
    commResult = applyRestructuringCommunication(
      s,
      { modeId: communicationMode, baseMoraleDrop: preview.moraleDrop, actionSummary: "Layoffs · " + layoffDetail },
      pay,
    );
    op.morale = clampNum(op.morale - commResult.adjustedMoraleDrop, 20, 100);
    op.restructuringLog.push({
      week: s.week || 0,
      type: "Layoffs",
      detail: layoffDetail + (commResult.mitigationPct > 0 ? " · " + commResult.modeLabel : ""),
      cost: preview.severanceCost,
    });
    news(
      s,
      s.studio +
        " downsized " +
        spec.name +
        " to " +
        nextHeadcount +
        " staff" +
        (preview.vpRemoved ? " (VP removed)" : "") +
        " (severance: " +
        money(preview.severanceCost) +
        ")",
    );
  } else if (nextHeadcount > preview.prevHeadcount) {
    news(
      s,
      s.studio +
        " expanded " +
        spec.name +
        " to " +
        nextHeadcount +
        " staff" +
        (preview.vpAdded ? " (+1 automatic VP)" : ""),
    );
  } else if (preview.changed) {
    news(
      s,
      s.studio +
        " updated " +
        spec.name +
        " (" +
        STAFFING_MODELS[nextModel].label +
        ", " +
        WORK_ARRANGEMENTS[nextArr].label +
        ")",
    );
  }
  return { dept, preview, communication: commResult };
}

export function adjustDepartmentHeadcount(s, { departmentId, delta }, pay) {
  const op = initOpex(s);
  const spec = DEPARTMENT_MAP[departmentId];
  check(spec, "Select a valid department");
  const dept = op.departments[departmentId];
  const d = Math.trunc(Number(delta) || 0);
  check(d !== 0, "Specify a non-zero headcount adjustment");
  const next = clampNum(dept.headcount + d, 0, MAX_DEPT_HEADCOUNT);
  check(next !== dept.headcount, d > 0 ? spec.name + " is already at maximum headcount (" + MAX_DEPT_HEADCOUNT + ")" : spec.name + " has no headcount to reduce");
  return setDepartmentStaffing(s, { departmentId, headcount: next }, pay);
}

// Backward-compatible department management actions: expand (+1), reduce (-1), outsource, hybrid, in_house, suspend
export function updateDepartment(s, { departmentId, mode }, pay) {
  const op = initOpex(s);
  const spec = DEPARTMENT_MAP[departmentId];
  check(spec, "Select a valid department");
  const dept = op.departments[departmentId];

  if (mode === "expand") {
    check(dept.headcount < MAX_DEPT_HEADCOUNT, spec.name + " is already at maximum headcount (" + MAX_DEPT_HEADCOUNT + ")");
    return setDepartmentStaffing(s, { departmentId, headcount: dept.headcount + 1, suspended: false }, pay).dept;
  } else if (mode === "reduce") {
    check(dept.headcount > 0, spec.name + " has no headcount to reduce");
    return setDepartmentStaffing(s, { departmentId, headcount: dept.headcount - 1 }, pay).dept;
  } else if (mode === "outsource") {
    const nextModel = dept.staffingModel === "outsourced" ? "in_house" : "outsourced";
    return setDepartmentStaffing(s, { departmentId, staffingModel: nextModel }, pay).dept;
  } else if (mode === "hybrid" || mode === "in_house") {
    return setDepartmentStaffing(s, { departmentId, staffingModel: mode }, pay).dept;
  } else if (mode === "suspend") {
    check(!spec.essential, spec.name + " is an essential department and cannot be suspended");
    return setDepartmentStaffing(s, { departmentId, suspended: !dept.suspended }, pay).dept;
  } else {
    check(false, "Unknown department mode");
  }
  return dept;
}

// Restructuring: Layoffs / downsizing with proportional severance & VP severance when crossing <= 4
export function executeLayoffs(s, { departmentId, headcountToCut, levelsToCut, communicationMode }, pay) {
  const op = initOpex(s);
  const spec = DEPARTMENT_MAP[departmentId];
  check(spec, "Select a valid department for downsizing");
  const dept = op.departments[departmentId];
  const rawCut = headcountToCut != null ? num(headcountToCut, 1, MAX_DEPT_HEADCOUNT) : num(levelsToCut ?? 1, 1, 4) * spec.legacyHeadcountPerLevel;
  const cut = Math.min(dept.headcount, rawCut);
  check(cut > 0, spec.name + " has no headcount to reduce");
  const { preview, communication } = setDepartmentStaffing(s, { departmentId, headcount: dept.headcount - cut, communicationMode }, pay);
  return {
    week: s.week || 0,
    type: "Layoffs",
    detail: spec.name + " -" + cut + " staff" + (preview.vpRemoved ? " (incl. VP)" : ""),
    cost: preview.severanceCost,
    vpRemoved: preview.vpRemoved,
    vpSeverance: preview.vpSeverance,
    communication,
  };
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
  // Films and TV series tagged to a divested subsidiary return to the Main Studio label.
  for (const film of s.films || []) {
    if (film && film.subsidiaryId != null && String(film.subsidiaryId) === String(sub.id)) {
      if (filmHasReleased(s, film)) stampFilmReleaseLabel(s, film);
      delete film.subsidiaryId;
    }
    if (film) removeLabelFromFilmCoLabels(film, sub.id);
  }
  for (const show of s.television?.series || []) {
    if (show && show.subsidiaryId != null && String(show.subsidiaryId) === String(sub.id)) show.subsidiaryId = null;
  }
  pay(s, null, "Subsidiary Divestiture · " + sub.name, salePrice);
  initExecSuite(s);
  reconcileSubsidiaryLeadership(s, pay);
  const op = initOpex(s);
  op.restructuringLog.push({ week: s.week || 0, type: "Divestiture", detail: "Divested " + sub.name, cost: -salePrice });
  news(s, s.studio + " divested subsidiary " + sub.name + " for " + money(salePrice));
  return { subsidiary: sub, salePrice };
}

// Weekly structural OpEx tick (replaces old flat overhead formula with zero double-counting!)
export function opexWeek(s, pay) {
  const op = initOpex(s);
  initExecSuite(s);
  updateSmoothedDepartmentDemand(s);
  const breakdown = computeOpexBreakdown(s);
  op.lastWeeklyBreakdown = breakdown;

  const loanInt = loanInterestFn(s);
  const execPart = s.rules?.noOpex ? 0 : breakdown.categories.execSuite;
  const benefitsPart = s.rules?.noOpex ? 0 : (breakdown.categories.employeeBenefits || 0);
  const initiativesPart = s.rules?.noOpex ? 0 : (breakdown.categories.cultureInitiatives || 0);
  const otherStructural = s.rules?.noOpex ? 0 : breakdown.directChargedWeekly - execPart - benefitsPart - initiativesPart;
  if (execPart > 0) {
    pay(s, null, "Executive · C-Suite Base Salaries", -execPart, true);
    recordPresidentSalaryWeek(s, execPart);
    const pres = s.execSuite?.seats?.President;
    if (pres && !pres.deferredComp && (pres.baseSalary || 0) > 0 && s.corporate?.execComp) {
      s.corporate.execComp.totalPaid = (s.corporate.execComp.totalPaid || 0) + Math.max(1, Math.round(pres.baseSalary / 52));
    }
  }
  if (benefitsPart > 0) {
    pay(s, null, "Operating Expenses · Employee Benefits", -benefitsPart, true);
  }
  if (initiativesPart > 0) {
    pay(s, null, "Operating Expenses · Culture Initiatives", -initiativesPart, true);
  }
  const overheadAndInt = otherStructural + loanInt;
  if (overheadAndInt > 0) {
    pay(s, null, "Overhead & interest", -overheadAndInt, true);
  }

  // Gradual morale recovery (accelerated by HR department effectiveness)
  const moraleStep = 1 + (breakdown.departmentEffects?.moraleRecoveryBonus || 0) + (cultureSimulationEffects(s).moraleRecoveryBonus || 0);
  if (op.morale < 85) op.morale = Math.min(85, op.morale + moraleStep);

  const wf = breakdown.workforce;
  op.history.push({
    week: s.week || 0,
    totalStructuralWeekly: breakdown.totalStructuralWeekly,
    directChargedWeekly: breakdown.directChargedWeekly,
    headcount: wf.totalEmployees,
    totalEmployees: wf.totalEmployees,
    departmentStaff: wf.departmentStaff,
    departmentHeads: wf.departmentHeads,
    executives: wf.executives,
    president: wf.president,
    outsourcedContractors: wf.outsourcedContractors,
  });
  if (op.history.length > 104) op.history.shift();
}

export function opexAction(s, a, d, pay, availableCash) {
  switch (a) {
    case "setDepartmentStaffing":
      setDepartmentStaffing(s, d, pay);
      return true;
    case "adjustDepartmentHeadcount":
      adjustDepartmentHeadcount(s, d, pay);
      return true;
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
