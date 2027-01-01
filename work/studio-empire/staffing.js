import { check } from "./world.js";
import {
  collectBaselineDemandSources,
  departmentIsSuspended,
  initializeSmoothedDemand,
  mergeDemandSources,
  scaleFloorForDepartment,
  sumSources,
  updateSmoothedDepartmentDemand as applySmoothedDemandUpdate,
} from "./staffing-demand.js";

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
const fmtCount = (n) => Number(n || 0).toLocaleString("en-US");

export const MAX_DEPT_HEADCOUNT = 1000;
export const AUTO_VP_THRESHOLD = 4; // 0-4 in-house staff: 0 VP; 5-1000 in-house staff: +1 automatic VP

export const STAFFING_MODELS = {
  in_house: {
    id: "in_house",
    label: "In-House",
    inHouseRatio: 1,
    effectivenessCap: 1.0,
    qualityFactor: 1.0,
    description: "100% direct employees. Full institutional capability and peak effectiveness.",
  },
  hybrid: {
    id: "hybrid",
    label: "Hybrid",
    inHouseRatio: 0.5,
    effectivenessCap: 0.88,
    qualityFactor: 0.9,
    description: "50% direct staff / 50% outsourced contractors. Lower payroll with modest coordination trade-off.",
  },
  outsourced: {
    id: "outsourced",
    label: "Outsourced",
    inHouseRatio: 0,
    effectivenessCap: 0.72,
    qualityFactor: 0.72,
    description: "100% outsourced contractors (not direct employees). Lowest weekly cost, capped peak effectiveness.",
  },
};

export const WORK_ARRANGEMENTS = {
  in_office: {
    id: "in_office",
    label: "In-Office",
    seatRatio: 1.0,
    effectivenessFactor: 1.0,
    costFactor: 1.0,
    description: "Full on-site collaboration; requires 100% office seating.",
  },
  hybrid: {
    id: "hybrid",
    label: "Hybrid",
    seatRatio: 0.5,
    effectivenessFactor: 0.97,
    costFactor: 0.98,
    description: "Split studio/remote schedule; requires 50% office seating.",
  },
  remote: {
    id: "remote",
    label: "Remote",
    seatRatio: 0,
    effectivenessFactor: 0.92,
    costFactor: 0.95,
    description: "Distributed team; 0 office seats required with minor coordination drag.",
  },
};

// Office tiers: Garage/Home Office is $0/wk so $0 Bootstrapped Founders have $0 structural burn.
export const OFFICE_TIERS = {
  garage: { id: "garage", label: "Garage / Home Office", weeklyCost: 0, maxHeadcount: 10, upgradeCost: 0 },
  shared: { id: "shared", label: "Shared Co-Working Suite", weeklyCost: 3, maxHeadcount: 30, upgradeCost: 15 },
  small_office: { id: "small_office", label: "Small Studio Office", weeklyCost: 12, maxHeadcount: 85, upgradeCost: 80 },
  studio_hq: { id: "studio_hq", label: "Studio HQ Building", weeklyCost: 45, maxHeadcount: 250, upgradeCost: 450 },
  campus_hq: { id: "campus_hq", label: "Major Studio Campus HQ", weeklyCost: 140, maxHeadcount: 900, upgradeCost: 1800 },
  global_campus: { id: "global_campus", label: "Global Conglomerate Campus", weeklyCost: 340, maxHeadcount: 3000, upgradeCost: 4800 },
  worldwide_hq: { id: "worldwide_hq", label: "Worldwide Headquarters", weeklyCost: 1000, maxHeadcount: 10000, upgradeCost: 15000 },
};

export const OFFICE_TIER_ORDER = ["garage", "shared", "small_office", "studio_hq", "campus_hq", "global_campus", "worldwide_hq"];

// 10 Studio Departments with realistic per-employee weekly wages ($K) and VP-tier compensation ($K/wk).
// Every internal dollar figure in Studio Empire is in thousands ($K): 1.8 = $1,800/wk (~$93.6K/yr).
export const DEPARTMENT_SPECS = [
  {
    id: "corporate_admin",
    name: "Corporate Admin",
    essential: true,
    reportsTo: "COO",
    weeklyPerStaff: 1.5,
    vpWeekly: 5.0,
    outsourceDiscount: 0.35,
    legacyHeadcountPerLevel: 3,
    targetStaffPerLoad: 3.0,
    summary: "Administrative efficiency, overhead/waste reduction, and organizational capacity.",
    hiringHint: "Hiring reduces office & subsidiary overhead and cuts administrative friction.",
  },
  {
    id: "finance_accounting",
    name: "Finance & Accounting",
    essential: true,
    reportsTo: "CFO",
    weeklyPerStaff: 1.9,
    vpWeekly: 6.0,
    outsourceDiscount: 0.38,
    legacyHeadcountPerLevel: 3,
    targetStaffPerLoad: 3.0,
    summary: "Financial management, lower debt interest, and reduced compliance/insurance waste.",
    hiringHint: "Hiring lowers weekly loan interest and cuts insurance & public-reporting overhead.",
  },
  {
    id: "legal_compliance",
    name: "Legal & Compliance",
    essential: true,
    reportsTo: "CFO",
    weeklyPerStaff: 2.4,
    vpWeekly: 7.0,
    outsourceDiscount: 0.32,
    legacyHeadcountPerLevel: 2,
    targetStaffPerLoad: 2.5,
    summary: "Contract negotiation leverage, IP licensing efficiency, and reduced legal exposure.",
    hiringHint: "Hiring improves talent/IP deal terms and cuts ongoing legal & compliance costs.",
  },
  {
    id: "production",
    name: "Production",
    essential: true,
    reportsTo: "Head of Production",
    weeklyPerStaff: 1.8,
    vpWeekly: 6.2,
    outsourceDiscount: 0.3,
    legacyHeadcountPerLevel: 6,
    targetStaffPerLoad: 4.5,
    summary: "Production coordination, scheduling efficiency, lower overruns, and craft support.",
    hiringHint: "Hiring trims stage/post rental overhead and adds finishing craft quality.",
  },
  {
    id: "marketing",
    name: "Marketing",
    essential: false,
    reportsTo: "CMO",
    weeklyPerStaff: 1.8,
    vpWeekly: 6.0,
    outsourceDiscount: 0.4,
    legacyHeadcountPerLevel: 5,
    targetStaffPerLoad: 4.0,
    summary: "Campaign effectiveness (opening/buzz lift) and marketing spend efficiency.",
    hiringHint: "Hiring boosts campaign opening reach (with diminishing returns) and lowers ad spend.",
  },
  {
    id: "rd",
    name: "R&D",
    essential: false,
    reportsTo: "CTO",
    weeklyPerStaff: 2.6,
    vpWeekly: 7.5,
    outsourceDiscount: 0.25,
    legacyHeadcountPerLevel: 4,
    targetStaffPerLoad: 3.5,
    summary: "Research speed and technology development cost efficiency.",
    hiringHint: "Hiring accelerates active R&D timelines and discounts new tech development costs.",
  },
  {
    id: "tech_ops",
    name: "Tech Operations",
    essential: false,
    reportsTo: "CTO",
    weeklyPerStaff: 2.2,
    vpWeekly: 6.5,
    outsourceDiscount: 0.38,
    legacyHeadcountPerLevel: 4,
    targetStaffPerLoad: 3.5,
    summary: "Technology infrastructure reliability, licensing support, and lower tech upkeep.",
    hiringHint: "Hiring cuts tech infrastructure burn and boosts rival technology licensing fees.",
  },
  {
    id: "distribution",
    name: "Distribution",
    essential: false,
    reportsTo: "Head of Distribution",
    weeklyPerStaff: 1.8,
    vpWeekly: 6.0,
    outsourceDiscount: 0.42,
    legacyHeadcountPerLevel: 5,
    targetStaffPerLoad: 4.0,
    summary: "Distribution efficiency, release management, and stronger theatrical rental capture.",
    hiringHint: "Hiring lowers exhibition ops cost and raises theatrical rental share (up to +5 pts).",
  },
  {
    id: "streaming_ops",
    name: "Streaming Operations",
    essential: false,
    reportsTo: "CTO",
    weeklyPerStaff: 2.1,
    vpWeekly: 6.8,
    outsourceDiscount: 0.35,
    legacyHeadcountPerLevel: 6,
    targetStaffPerLoad: 4.5,
    summary: "Platform reliability, lower subscriber churn, and streaming CDN efficiency.",
    hiringHint: "Hiring lowers subscriber churn, boosts platform satisfaction, and trims CDN costs.",
  },
  {
    id: "hr",
    name: "HR",
    essential: false,
    reportsTo: "COO",
    weeklyPerStaff: 1.6,
    vpWeekly: 5.2,
    outsourceDiscount: 0.45,
    legacyHeadcountPerLevel: 2,
    targetStaffPerLoad: 2.5,
    summary: "Recruitment, retention, morale stability, and cross-department efficiency.",
    hiringHint: "Hiring speeds morale recovery, cushions restructuring shock, and lifts all teams.",
  },
];

export const DEPARTMENT_MAP = Object.fromEntries(DEPARTMENT_SPECS.map((d) => [d.id, d]));

export function normalizeDepartmentEntry(spec, raw) {
  const d = raw && typeof raw === "object" ? raw : { id: spec.id };
  d.id = spec.id;
  // Clean one-time migration from legacy L0..L4 level saves preserving exact headcount
  if (typeof d.headcount !== "number" || !Number.isFinite(d.headcount)) {
    const legacyLvl = typeof d.level === "number" && Number.isFinite(d.level) ? d.level : 0;
    d.headcount = clampNum(Math.round(legacyLvl * spec.legacyHeadcountPerLevel), 0, MAX_DEPT_HEADCOUNT);
  } else {
    d.headcount = clampNum(Math.round(d.headcount), 0, MAX_DEPT_HEADCOUNT);
  }
  if ("level" in d) delete d.level;

  if (!d.staffingModel || !STAFFING_MODELS[d.staffingModel]) {
    d.staffingModel = d.outsourced ? "outsourced" : "in_house";
  }
  d.outsourced = d.staffingModel === "outsourced";

  if (!d.workArrangement || !WORK_ARRANGEMENTS[d.workArrangement]) {
    d.workArrangement = "in_office";
  }
  d.suspended = Boolean(d.suspended);
  return d;
}

export function splitDepartmentHeadcount(headcount, staffingModel) {
  const hc = clampNum(Math.round(headcount || 0), 0, MAX_DEPT_HEADCOUNT);
  const model = STAFFING_MODELS[staffingModel] || STAFFING_MODELS.in_house;
  const inHouseStaff =
    model.inHouseRatio === 1
      ? hc
      : model.inHouseRatio === 0
        ? 0
        : Math.ceil(hc * model.inHouseRatio);
  const contractors = hc - inHouseStaff;
  const hasVp = inHouseStaff > AUTO_VP_THRESHOLD ? 1 : 0;
  const deptEmployees = inHouseStaff + hasVp;
  return { headcount: hc, inHouseStaff, contractors, hasVp, deptEmployees };
}

export function ensureOpexState(s) {
  if (!s.opex) {
    const isZeroStart = (s.cash || 0) === 0 || s.startPreset === "bootstrapped";
    const departments = {};
    for (const spec of DEPARTMENT_SPECS) {
      let hc = 0;
      if (!isZeroStart) {
        if (spec.id === "corporate_admin") hc = 3;
        else if (spec.id === "finance_accounting") hc = 2;
        else if (spec.id === "production") hc = 4;
      }
      departments[spec.id] = {
        id: spec.id,
        headcount: hc,
        staffingModel: "in_house",
        workArrangement: "in_office",
        outsourced: false,
        suspended: false,
      };
    }
    s.opex = {
      officeTier: isZeroStart ? "garage" : "shared",
      automationLevel: 0,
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
  if (!op.departments || typeof op.departments !== "object") op.departments = {};
  for (const spec of DEPARTMENT_SPECS) {
    op.departments[spec.id] = normalizeDepartmentEntry(spec, op.departments[spec.id]);
  }
  if (typeof op.automationLevel !== "number") op.automationLevel = 0;
  if (typeof op.morale !== "number") op.morale = 85;
  if (!Array.isArray(op.history)) op.history = [];
  if (!Array.isArray(op.restructuringLog)) op.restructuringLog = [];
  if (!Array.isArray(op.intercompanyLedger)) op.intercompanyLedger = [];
  if (!op.smoothedDemand || typeof op.smoothedDemand !== "object") {
    op.smoothedDemand = { week: null, units: {} };
  }
  if (!op.smoothedDemand.units || typeof op.smoothedDemand.units !== "object") {
    op.smoothedDemand.units = {};
  }
  return op;
}

export function countActiveNonPresidentExecutives(s) {
  const seats = s?.execSuite?.seats || {};
  let count = 0;
  for (const [roleId, seat] of Object.entries(seats)) {
    if (roleId === "President") continue;
    if (seat && seat.status === "Active" && seat.holderType !== "player") {
      count++;
    }
  }
  for (const seat of Object.values(s?.execSuite?.subsidiarySeats || {})) {
    if (seat && seat.status === "Active" && seat.holderType !== "player") {
      count++;
    }
  }
  return count;
}

// Single authoritative workforce summary used by payroll, annual reports, historical records, and org chart.
// Total Employees = Department Staff + Automatic Department Heads (VPs) + C-Suite Executives + President (1).
// Outsourced Contractors are tracked strictly separately from employees.
export function workforceSummary(s) {
  const op = ensureOpexState(s);
  const officeSpec = OFFICE_TIERS[op.officeTier] || OFFICE_TIERS.shared;
  const executives = countActiveNonPresidentExecutives(s);
  const president = 1;

  let departmentStaff = 0;
  let departmentHeads = 0;
  let outsourcedContractors = 0;
  let onSiteDeptEmployees = 0;

  const byDepartment = DEPARTMENT_SPECS.map((spec) => {
    const d = op.departments[spec.id];
    const split = splitDepartmentHeadcount(d.headcount, d.staffingModel);
    const arr = WORK_ARRANGEMENTS[d.workArrangement] || WORK_ARRANGEMENTS.in_office;
    const suspended = Boolean(d.suspended || (op.nonessentialSuspended && !spec.essential));

    departmentStaff += split.inHouseStaff;
    departmentHeads += split.hasVp;
    outsourcedContractors += split.contractors;
    if (!suspended) {
      onSiteDeptEmployees += Math.ceil(split.deptEmployees * arr.seatRatio);
    }

    return {
      id: spec.id,
      name: spec.name,
      essential: spec.essential,
      reportsTo: spec.reportsTo,
      headcount: split.headcount,
      inHouseStaff: split.inHouseStaff,
      contractors: split.contractors,
      hasVp: Boolean(split.hasVp),
      vpCount: split.hasVp,
      deptEmployees: split.deptEmployees,
      vpTitle: split.hasVp ? "VP, " + spec.name : null,
      leadershipLabel: split.hasVp
        ? "VP, " + spec.name + " (Auto)"
        : split.inHouseStaff > 0
          ? "Founder / " + spec.reportsTo + " Oversight (VP at 5+)"
          : split.contractors > 0
            ? "External Vendor Lead"
            : "Unstaffed (Founder Oversight)",
      staffingModel: d.staffingModel,
      staffingModelLabel: (STAFFING_MODELS[d.staffingModel] || STAFFING_MODELS.in_house).label,
      workArrangement: d.workArrangement,
      workArrangementLabel: arr.label,
      suspended,
    };
  });

  const totalEmployees = departmentStaff + departmentHeads + executives + president;
  const totalWorkforce = totalEmployees + outsourcedContractors;
  const onSiteHeadcount = onSiteDeptEmployees + executives + (departmentStaff > 0 || executives > 0 ? president : 0);
  const officeCapacity = officeSpec.maxHeadcount;
  const officeUtilizationPct = officeCapacity > 0 ? Math.round((onSiteHeadcount / officeCapacity) * 100) : 0;
  const overcrowded = onSiteHeadcount > officeCapacity;

  return {
    departmentStaff,
    departmentHeads,
    executives,
    president,
    totalEmployees,
    outsourcedContractors,
    totalWorkforce,
    onSiteHeadcount,
    officeCapacity,
    officeUtilizationPct,
    overcrowded,
    officeTier: op.officeTier,
    officeLabel: officeSpec.label,
    byDepartment,
  };
}

function pushOpSource(sources, deptId, label, amount) {
  const n = Math.max(0, Number(amount) || 0);
  if (n <= 0) return;
  if (!sources[deptId]) sources[deptId] = [];
  sources[deptId].push({ label, amount: Math.round(n * 10) / 10 });
}

function recommendedStaffFromUnits(units, spec) {
  const u = Math.max(0, Number(units) || 0);
  return u <= 0.1 ? 0 : Math.min(MAX_DEPT_HEADCOUNT, Math.max(2, Math.round(u * spec.targetStaffPerLoad)));
}

// Instantaneous (unsmoothed) department load, including baseline sources.
export function computeCurrentDepartmentDemand(s, wf = null) {
  const workforce = wf || workforceSummary(s);
  const films = Array.isArray(s?.films) ? s.films : [];
  const tvSeries = Array.isArray(s?.television?.series) ? s.television.series : [];
  const activeSubs = (s?.corporate?.subsidiaries || []).filter((sub) => sub && sub.active !== false).length;
  const isPublic = Boolean(s?.ownership?.publicCompany?.isPublic);
  const activeLoans = (s?.loans || []).filter((l) => (l.balance || 0) > 0).length;
  const activeBonds = (s?.ownership?.bonds || []).filter((b) => b.status === "Active").length;
  const activeAgreements = (s?.agreements || []).filter((a) => a.status === "Active").length;
  const activeIpContracts = (s?.ipPortfolio?.contracts || []).filter((c) => c.status === "Active").length;

  const activeFilmDev = films.filter((f) => ["Idea", "Script", "Greenlit", "Casting"].includes(f.stage)).length;
  const activeFilmShoots = films.filter((f) => ["Prep", "Filming"].includes(f.stage)).length;
  const activeFilmPost = films.filter((f) => ["Post", "Finishing"].includes(f.stage)).length;
  const activeTheatrical = films.filter((f) => f.stage === "In theaters").length;
  const upcomingFilms = films.filter((f) => ["Scheduled", "Marketing", "Ready", "Finishing"].includes(f.stage)).length;
  const libraryFilms = films.filter((f) => f.stage === "Library").length;

  const activeTvProd = tvSeries.filter((sh) => sh.status === "In Production" || sh.status === "Development").length;
  const activeTvLive = tvSeries.filter((sh) => sh.status === "Airing" || sh.status === "In Production").length;
  const activeProductions = activeFilmShoots + activeFilmPost + activeTvProd;

  const activeResearch = Object.values(s?.novux?.techs || {}).filter((t) => t?.researching).length;
  const activeTechLicenses = (s?.novux?.licenses || []).length;
  const ownedTechFacilities =
    (s?.facilities?.virtualStage || 0) +
    (s?.facilities?.vfx || 0) +
    (s?.facilities?.animation || 0) +
    (s?.realEstate?.assets || []).filter((a) => ["virtual_stage", "vfx_hub", "animation_studio"].includes(a.type)).length;

  const playerService =
    (s?.empire?.service && (s?.week || 0) >= (s.empire.service.launch || 0) ? s.empire.service : null) ||
    (s?.empire?.networks || []).find((n) => n.player && n.live) ||
    null;
  const streamingSubs = playerService ? playerService.subs || 0 : 0;
  const streamingLibrary = playerService ? playerService.library || libraryFilms : 0;

  const labels = {
    corporate_admin:
      activeSubs || isPublic || workforce.totalEmployees > 10
        ? fmtCount(workforce.totalEmployees) + " staff, " + activeSubs + " subs" + (isPublic ? ", Public" : "")
        : activeProductions > 0
          ? activeProductions + " active prod."
          : "Solo / Minimal",
    finance_accounting:
      activeLoans || activeBonds || isPublic || activeSubs
        ? activeLoans + activeBonds + " debt, " + activeSubs + " subs" + (isPublic ? ", Public" : "")
        : activeProductions > 0
          ? activeProductions + " active prod."
          : "Solo / Minimal",
    legal_compliance:
      activeAgreements || activeIpContracts || activeSubs
        ? activeAgreements + " talent, " + activeIpContracts + " IP deals"
        : activeProductions > 0
          ? activeProductions + " active prod."
          : "Solo / Minimal",
    production:
      activeFilmShoots || activeFilmPost || activeTvProd
        ? activeFilmShoots + " shoots, " + activeFilmPost + " post, " + activeTvProd + " TV"
        : activeFilmDev > 0
          ? activeFilmDev + " in dev"
          : "No active shoots",
    marketing:
      activeTheatrical + upcomingFilms || activeTvLive || playerService
        ? activeTheatrical + upcomingFilms + " campaigns, " + activeTvLive + " TV"
        : "No active campaigns",
    rd:
      activeResearch > 0
        ? activeResearch + " active R&D track" + (activeResearch > 1 ? "s" : "")
        : activeTechLicenses > 0
          ? activeTechLicenses + " tech licenses"
          : "Idle / Baseline",
    tech_ops:
      activeTechLicenses || playerService || ownedTechFacilities
        ? activeTechLicenses + " licenses, " + ownedTechFacilities + " tech facilities"
        : "Minimal infra",
    distribution:
      activeTheatrical || upcomingFilms || libraryFilms
        ? activeTheatrical + " in theaters, " + libraryFilms + " library"
        : "No active releases",
    streaming_ops: playerService
      ? Math.round(streamingSubs).toLocaleString("en-US") + " subs, " + streamingLibrary + " titles"
      : "No owned service",
    hr:
      workforce.totalEmployees > 1
        ? fmtCount(workforce.totalEmployees) + " employees (" + workforce.departmentHeads + " VPs)"
        : "Solo founder",
  };

  const opSources = {};
  pushOpSource(opSources, "corporate_admin", "Subsidiaries", activeSubs * 3);
  pushOpSource(opSources, "corporate_admin", "Active productions", activeProductions * 0.6 + (activeProductions > 0 ? 1 : 0));
  pushOpSource(opSources, "corporate_admin", "Studio staff", Math.max(0, workforce.totalEmployees - 1) / 25);
  pushOpSource(opSources, "corporate_admin", "Public company", isPublic ? 4 : 0);

  pushOpSource(opSources, "finance_accounting", "Loans", activeLoans * 1.5);
  pushOpSource(opSources, "finance_accounting", "Bonds", activeBonds * 2.5);
  pushOpSource(opSources, "finance_accounting", "Subsidiaries", activeSubs * 2.5);
  pushOpSource(opSources, "finance_accounting", "Public company", isPublic ? 5 : 0);
  pushOpSource(opSources, "finance_accounting", "Active productions", activeProductions * 0.7);

  pushOpSource(opSources, "legal_compliance", "Talent deals", activeAgreements * 0.9);
  pushOpSource(opSources, "legal_compliance", "IP deals", activeIpContracts * 1.4);
  pushOpSource(opSources, "legal_compliance", "Subsidiaries", activeSubs * 2);
  pushOpSource(opSources, "legal_compliance", "Public company", isPublic ? 3 : 0);
  pushOpSource(opSources, "legal_compliance", "Active productions", activeProductions * 0.6);

  pushOpSource(opSources, "production", "Shoots", activeFilmShoots * 4);
  pushOpSource(opSources, "production", "Post", activeFilmPost * 2.5);
  pushOpSource(opSources, "production", "TV production", activeTvProd * 3);
  pushOpSource(opSources, "production", "Development", activeFilmDev * 0.6);

  pushOpSource(opSources, "marketing", "Campaigns", (activeTheatrical + upcomingFilms) * 3.5);
  pushOpSource(opSources, "marketing", "TV campaigns", activeTvLive * 2);
  pushOpSource(opSources, "marketing", "Streaming service", playerService ? 3.5 : 0);

  pushOpSource(opSources, "rd", "Active research", activeResearch * 5);
  pushOpSource(opSources, "rd", "Tech licenses", activeTechLicenses * 1.0);

  pushOpSource(opSources, "tech_ops", "Tech licenses", activeTechLicenses * 2.5);
  pushOpSource(opSources, "tech_ops", "Active research", activeResearch * 2);
  pushOpSource(opSources, "tech_ops", "Streaming service", playerService ? 3.5 : 0);
  pushOpSource(opSources, "tech_ops", "Tech facilities", ownedTechFacilities * 1.5);

  pushOpSource(opSources, "distribution", "In theaters", activeTheatrical * 4);
  pushOpSource(opSources, "distribution", "Upcoming releases", upcomingFilms * 1.5);
  pushOpSource(opSources, "distribution", "Library slate", libraryFilms * 0.15);
  pushOpSource(opSources, "distribution", "Subsidiaries", activeSubs * 1.5);

  if (playerService) {
    pushOpSource(
      opSources,
      "streaming_ops",
      "Streaming service",
      3 + Math.sqrt(streamingSubs / 50000) * 2.5 + streamingLibrary * 0.15,
    );
  }

  pushOpSource(opSources, "hr", "Employees", Math.max(0, workforce.totalEmployees - 1) * 0.015);
  pushOpSource(opSources, "hr", "Executives", workforce.executives * 0.35);
  pushOpSource(opSources, "hr", "Subsidiaries", activeSubs * 1.0);

  const baseline = collectBaselineDemandSources(s);
  const sources = mergeDemandSources(opSources, baseline);

  const byDept = {};
  for (const spec of DEPARTMENT_SPECS) {
    const suspended = departmentIsSuspended(s, spec);
    const floor = scaleFloorForDepartment(s, spec.id, suspended);
    if (floor > 0) pushOpSource(sources, spec.id, "Scale floor", floor);
    const rows = sources[spec.id] || [];
    const currentUnits = Math.round(sumSources(rows) * 10) / 10;
    const label = labels[spec.id];
    byDept[spec.id] = {
      currentUnits,
      sources: rows.map((row) => ({ ...row, amount: Math.round((Number(row.amount) || 0) * 10) / 10 })),
      label,
      suspended,
    };
  }
  return byDept;
}

export function currentDemandUnitsByDept(s, wf = null) {
  const current = computeCurrentDepartmentDemand(s, wf);
  return Object.fromEntries(Object.entries(current).map(([id, row]) => [id, row.currentUnits]));
}

export function updateSmoothedDepartmentDemand(s, wf = null) {
  ensureOpexState(s);
  return applySmoothedDemandUpdate(s, currentDemandUnitsByDept(s, wf));
}

// Compute dynamic studio workload per department from actual studio operations.
export function computeDepartmentWorkloads(s, wf = null) {
  const workforce = wf || workforceSummary(s);
  ensureOpexState(s);
  const current = computeCurrentDepartmentDemand(s, workforce);
  const currentUnits = Object.fromEntries(Object.entries(current).map(([id, row]) => [id, row.currentUnits]));
  const smoothed = initializeSmoothedDemand(s, currentUnits);

  const makeLoad = (deptId, spec) => {
    const row = current[deptId];
    const smoothedUnits = Math.max(0, Number(smoothed[deptId]) || 0);
    return {
      units: Math.round(smoothedUnits * 10) / 10,
      currentUnits: row.currentUnits,
      smoothedUnits: Math.round(smoothedUnits * 10) / 10,
      recommendedStaff: recommendedStaffFromUnits(smoothedUnits, spec),
      label: row.label,
      sources: row.sources,
    };
  };

  return Object.fromEntries(DEPARTMENT_SPECS.map((spec) => [spec.id, makeLoad(spec.id, spec)]));
}

// Compute operational effectiveness (0..1) per department with workload scaling & diminishing returns,
// plus concrete, bounded simulation modifiers for all 10 departments.
export function departmentOperationalEffects(s) {
  const op = ensureOpexState(s);
  const wf = workforceSummary(s);
  const workloads = computeDepartmentWorkloads(s, wf);

  const crowdRatio = wf.overcrowded && wf.officeCapacity > 0
    ? Math.min(1, (wf.onSiteHeadcount - wf.officeCapacity) / Math.max(10, wf.officeCapacity))
    : 0;
  const crowdMult = 1 - crowdRatio * 0.25;

  const morale = clampNum(op.morale ?? 85, 20, 100);
  const moraleMult = morale >= 85 ? 1 + ((morale - 85) / 15) * 0.05 : 1 - ((85 - morale) / 65) * 0.2;

  const computeRawEff = (spec, deptRow, hrBonusMult = 1) => {
    if (deptRow.suspended || deptRow.headcount <= 0) return 0;
    const model = STAFFING_MODELS[deptRow.staffingModel] || STAFFING_MODELS.in_house;
    const arr = WORK_ARRANGEMENTS[deptRow.workArrangement] || WORK_ARRANGEMENTS.in_office;
    const wl = workloads[spec.id];

    const vpMult = deptRow.hasVp ? 1.12 : 1.0;
    const siteCrowd = arr.seatRatio > 0 ? crowdMult : 1.0;
    const effectiveStaff = deptRow.headcount * model.qualityFactor * arr.effectivenessFactor * vpMult * siteCrowd * moraleMult * hrBonusMult;

    const denom = Math.max(4, (wl?.recommendedStaff || 0) * 0.85);
    const ratio = effectiveStaff / denom;
    const raw = ratio <= 0 ? 0 : (ratio / (ratio + 0.85)) * model.effectivenessCap;
    return clampNum(raw, 0, model.effectivenessCap);
  };

  const hrRow = wf.byDepartment.find((d) => d.id === "hr");
  const hrEff = computeRawEff(DEPARTMENT_MAP.hr, hrRow, 1.0);
  const hrOrgBoost = Math.round(hrEff * 0.1 * 1000) / 1000;
  const hrMult = 1 + hrOrgBoost;

  const byDept = {};
  for (const deptRow of wf.byDepartment) {
    const spec = DEPARTMENT_MAP[deptRow.id];
    const eff = deptRow.id === "hr" ? hrEff : computeRawEff(spec, deptRow, hrMult);
    const wl = workloads[deptRow.id];
    byDept[deptRow.id] = {
      id: deptRow.id,
      effectiveness: Math.round(eff * 1000) / 1000,
      effectivenessPct: Math.round(eff * 100),
      workloadUnits: wl.units,
      currentUnits: wl.currentUnits,
      smoothedUnits: wl.smoothedUnits,
      recommendedStaff: wl.recommendedStaff,
      workloadLabel: wl.label,
      demandSources: wl.sources,
      suspended: deptRow.suspended,
    };
  }

  const e = (id) => byDept[id]?.effectiveness || 0;

  const adminEfficiency = Math.round(e("corporate_admin") * 0.2 * 1000) / 1000;
  const financeEfficiency = Math.round(e("finance_accounting") * 0.22 * 1000) / 1000;
  const interestRateDiscount = Math.round(e("finance_accounting") * 0.2 * 1000) / 1000;
  const legalComplianceDiscount = Math.round(e("legal_compliance") * 0.25 * 1000) / 1000;
  const contractNegotiationDiscount = Math.round(e("legal_compliance") * 0.1 * 1000) / 1000;
  const productionCostDiscount = Math.round(e("production") * 0.15 * 1000) / 1000;
  const productionCraftBonus = Math.round(e("production") * 4 * 10) / 10;
  const marketingLift = Math.round(e("marketing") * 0.18 * 1000) / 1000;
  const marketingCostDiscount = Math.round(e("marketing") * 0.15 * 1000) / 1000;
  const rdSpeedBoost = Math.round(e("rd") * 0.35 * 1000) / 1000;
  const rdCostDiscount = Math.round(e("rd") * 0.18 * 1000) / 1000;
  const techUpkeepDiscount = Math.round(e("tech_ops") * 0.28 * 1000) / 1000;
  const techLicenseBoost = Math.round(e("tech_ops") * 0.18 * 1000) / 1000;
  const distributionOpsDiscount = Math.round(e("distribution") * 0.22 * 1000) / 1000;
  const theatricalRentalLift = Math.round(e("distribution") * 0.05 * 1000) / 1000;
  const streamingCostDiscount = Math.round(e("streaming_ops") * 0.24 * 1000) / 1000;
  const streamingChurnReduction = Math.round(e("streaming_ops") * 0.22 * 1000) / 1000;
  const streamingSatisfactionBonus = Math.round(e("streaming_ops") * 4 * 10) / 10;
  const moraleRecoveryBonus = Math.round(e("hr") * 2);
  const layoffMoraleMitigation = Math.round(e("hr") * 0.3 * 1000) / 1000;

  const bonusSummary = {
    corporate_admin: adminEfficiency > 0 ? "-" + Math.round(adminEfficiency * 100) + "% admin & office waste" : "Baseline (no staff)",
    finance_accounting: financeEfficiency > 0 ? "-" + Math.round(interestRateDiscount * 100) + "% loan interest, -" + Math.round(financeEfficiency * 100) + "% finance burn" : "Baseline (no staff)",
    legal_compliance: legalComplianceDiscount > 0 ? "-" + Math.round(contractNegotiationDiscount * 100) + "% deal friction, -" + Math.round(legalComplianceDiscount * 100) + "% legal burn" : "Baseline (no staff)",
    production: productionCostDiscount > 0 ? "-" + Math.round(productionCostDiscount * 100) + "% rental/overrun, +" + productionCraftBonus.toFixed(1) + " craft" : "Baseline (solo capable)",
    marketing: marketingLift > 0 ? "+" + Math.round(marketingLift * 100) + "% campaign lift, -" + Math.round(marketingCostDiscount * 100) + "% ad cost" : "Baseline (no staff)",
    rd: rdSpeedBoost > 0 ? "+" + Math.round(rdSpeedBoost * 100) + "% R&D speed, -" + Math.round(rdCostDiscount * 100) + "% R&D cost" : "Baseline (no staff)",
    tech_ops: techUpkeepDiscount > 0 ? "-" + Math.round(techUpkeepDiscount * 100) + "% infra cost, +" + Math.round(techLicenseBoost * 100) + "% license fees" : "Baseline (no staff)",
    distribution: distributionOpsDiscount > 0 ? "+" + (theatricalRentalLift * 100).toFixed(1) + " pts rental share, -" + Math.round(distributionOpsDiscount * 100) + "% dist ops" : "Baseline (no staff)",
    streaming_ops: streamingChurnReduction > 0 ? "-" + Math.round(streamingChurnReduction * 100) + "% churn, -" + Math.round(streamingCostDiscount * 100) + "% CDN cost" : "Baseline (no staff)",
    hr: hrOrgBoost > 0 ? "+" + Math.round(hrOrgBoost * 100) + "% org efficiency, +" + moraleRecoveryBonus + " morale/wk" : "Baseline (no staff)",
  };

  for (const id of Object.keys(byDept)) {
    byDept[id].bonusSummary = bonusSummary[id];
  }

  return {
    byDept,
    overcrowded: wf.overcrowded,
    crowdMult,
    moraleMult,
    adminEfficiency,
    financeEfficiency,
    interestRateDiscount,
    legalComplianceDiscount,
    contractNegotiationDiscount,
    productionCostDiscount,
    productionCraftBonus,
    marketingLift,
    marketingCostDiscount,
    rdSpeedBoost,
    rdCostDiscount,
    techUpkeepDiscount,
    techLicenseBoost,
    distributionOpsDiscount,
    theatricalRentalLift,
    streamingCostDiscount,
    streamingChurnReduction,
    streamingSatisfactionBonus,
    hrOrgBoost,
    moraleRecoveryBonus,
    layoffMoraleMitigation,
  };
}

export function computeDepartmentWeeklyCost(spec, { headcount, staffingModel, workArrangement, suspended }, { autoDiscount = 0, roleDisc = 0 } = {}) {
  const split = splitDepartmentHeadcount(headcount, staffingModel);
  if (split.headcount === 0) {
    return { weeklyStaffCost: 0, weeklyVpCost: 0, weeklyCost: 0, annualizedCost: 0, ...split };
  }
  const arr = WORK_ARRANGEMENTS[workArrangement] || WORK_ARRANGEMENTS.in_office;
  const rawStaff =
    split.inHouseStaff * spec.weeklyPerStaff +
    split.contractors * spec.weeklyPerStaff * (1 - spec.outsourceDiscount);
  const rawVp = split.hasVp ? spec.vpWeekly : 0;

  let mult = arr.costFactor * (1 - autoDiscount) * (1 - roleDisc);
  if (suspended) mult *= 0.2;

  const weeklyStaffCost = suspended ? Math.max(0, Math.round(rawStaff * mult)) : Math.max(1, Math.round(rawStaff * mult));
  const weeklyVpCost = rawVp > 0 ? Math.max(1, Math.round(rawVp * (suspended ? 0.2 : 1) * (1 - roleDisc * 0.5))) : 0;
  const weeklyCost = weeklyStaffCost + weeklyVpCost;
  return {
    weeklyStaffCost,
    weeklyVpCost,
    weeklyCost,
    annualizedCost: weeklyCost * 52,
    ...split,
  };
}

export function computeStaffingTransition(s, spec, prevCfg, nextCfg, { restructuringDiscount = 0, layoffMoraleMitigation = 0, autoDiscount = 0, roleDisc = 0 } = {}) {
  const prevSplit = splitDepartmentHeadcount(prevCfg.headcount, prevCfg.staffingModel);
  const nextSplit = splitDepartmentHeadcount(nextCfg.headcount, nextCfg.staffingModel);
  const wf = workforceSummary(s);

  const prevCost = computeDepartmentWeeklyCost(spec, prevCfg, { autoDiscount, roleDisc });
  const nextCost = computeDepartmentWeeklyCost(spec, nextCfg, { autoDiscount, roleDisc });

  const cutInHouse = Math.max(0, prevSplit.inHouseStaff - nextSplit.inHouseStaff);
  const vpRemoved = prevSplit.hasVp === 1 && nextSplit.hasVp === 0;
  const vpAdded = prevSplit.hasVp === 0 && nextSplit.hasVp === 1;

  const isPureHeadcountCut = nextSplit.headcount < prevSplit.headcount;
  const chargeSeverance = cutInHouse > 0 && (isPureHeadcountCut || prevCfg.staffingModel === nextCfg.staffingModel);
  const staffSeverance = chargeSeverance
    ? Math.max(1, Math.round(cutInHouse * spec.weeklyPerStaff * 4 * (1 - restructuringDiscount)))
    : 0;
  const vpSeverance = vpRemoved && chargeSeverance
    ? Math.max(1, Math.round(spec.vpWeekly * 12 * (1 - restructuringDiscount)))
    : 0;
  const severanceCost = staffSeverance + vpSeverance;

  const rawMoraleDrop = chargeSeverance
    ? Math.min(30, Math.max(1, Math.round((cutInHouse / Math.max(5, wf.totalEmployees)) * 35 + (vpRemoved ? 3 : 0))))
    : 0;
  const moraleDrop = rawMoraleDrop > 0
    ? Math.max(1, Math.round(rawMoraleDrop * (1 - layoffMoraleMitigation)))
    : 0;

  return {
    departmentId: spec.id,
    departmentName: spec.name,
    prevHeadcount: prevSplit.headcount,
    nextHeadcount: nextSplit.headcount,
    prevInHouse: prevSplit.inHouseStaff,
    nextInHouse: nextSplit.inHouseStaff,
    prevContractors: prevSplit.contractors,
    nextContractors: nextSplit.contractors,
    prevHasVp: Boolean(prevSplit.hasVp),
    nextHasVp: Boolean(nextSplit.hasVp),
    vpAdded,
    vpRemoved,
    prevWeeklyCost: prevCost.weeklyCost,
    nextWeeklyCost: nextCost.weeklyCost,
    weeklyDelta: nextCost.weeklyCost - prevCost.weeklyCost,
    prevAnnualizedCost: prevCost.annualizedCost,
    nextAnnualizedCost: nextCost.annualizedCost,
    annualizedDelta: nextCost.annualizedCost - prevCost.annualizedCost,
    cutInHouse,
    staffSeverance,
    vpSeverance,
    severanceCost,
    moraleDrop,
    changed:
      prevSplit.headcount !== nextSplit.headcount ||
      prevCfg.staffingModel !== nextCfg.staffingModel ||
      prevCfg.workArrangement !== nextCfg.workArrangement ||
      Boolean(prevCfg.suspended) !== Boolean(nextCfg.suspended),
  };
}

export function validateHeadcount(value) {
  const n = Number(value);
  check(Number.isFinite(n) && Number.isInteger(n) && n >= 0 && n <= MAX_DEPT_HEADCOUNT, "Headcount must be a whole number from 0 to " + MAX_DEPT_HEADCOUNT);
  return n;
}
