import { check, clamp, num, name, news, sum } from "./world.js";
import { grantEquityShares, initOwnership } from "./ownership.js";
import { recordPersonalEarning } from "./career.js";
import { payPresidentExecBonus, setPresidentSalary, setPresidentCreativePay } from "./president-comp.js";
import { setPresidentTalents } from "./career.js";
import { money } from "./currency.js";
import { initStudioLeadership, studioExecutive } from "./history.js";
import { subsidiaryCanBeFilmLabel, subsidiaryCanBeTvLabel } from "./corporate.js";
import {
  buildProducerPresidentCandidates,
  isProducerCandidateId,
  isProducerPresidentSeat,
  producerPresidentEndedCareer,
  startProducerPresidentTenure,
  syncProducerPresidentTenures,
  rememberDepartingProducerPresident,
} from "./producer-presidents.js";

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
const floatNum = (x, lo, hi) => {
  const n = Number(x);
  check(Number.isFinite(n) && n >= lo && n <= hi, "Enter a number from " + lo + " to " + hi);
  return n;
};

// President is ALWAYS the top executive role (= named startup founder). NO separate CEO seat.
export const EXEC_ROLES = [
  { id: "President", label: "President", department: "Executive", marketSalary: 0, impactArea: "Overall leadership & vision" },
  { id: "CFO", label: "CFO", department: "Finance & Accounting", marketSalary: 1400, impactArea: "OpEx efficiency, compliance & capital allocation" },
  { id: "COO", label: "COO", department: "Corporate Admin", marketSalary: 1300, impactArea: "Departmental efficiency & restructuring" },
  { id: "CCO", label: "CCO", department: "Production", marketSalary: 1350, impactArea: "Slate creative quality & talent morale" },
  { id: "CMO", label: "CMO", department: "Marketing", marketSalary: 1150, impactArea: "Marketing efficiency & release awareness" },
  { id: "CTO", label: "CTO", department: "Tech Operations", marketSalary: 1250, impactArea: "Novux R&D, automation & tech infra efficiency" },
  { id: "Head of Production", label: "Head of Production", department: "Production", marketSalary: 950, impactArea: "Physical production & schedule discipline" },
  { id: "Head of Acquisitions", label: "Head of Acquisitions", department: "Legal & Compliance", marketSalary: 900, impactArea: "IP acquisitions & licensing deal terms" },
  { id: "Head of Distribution", label: "Head of Distribution", department: "Distribution", marketSalary: 950, impactArea: "Theatrical & streaming distribution ops" },
  { id: "Head of Casting", label: "Head of Casting", department: "Casting", marketSalary: 850, impactArea: "Casting costs & talent relationships" },
  { id: "Head of Streaming", label: "Head of Streaming", department: "Streaming", marketSalary: 1000, impactArea: "Streaming signups & retention" },
];

export const EXEC_ROLE_IDS = EXEC_ROLES.map((r) => r.id);
export const EXEC_ROLE_MAP = Object.fromEntries(EXEC_ROLES.map((r) => [r.id, r]));

export const SUBSIDIARY_PRESIDENT_ROLE = "Subsidiary President";
export const PORTFOLIO_PRESIDENT_ROLE = "President, Portfolio Companies";
export const PORTFOLIO_SUBSIDIARY_THRESHOLD = 4;
const EXTRA_ROLE_SPECS = {
  [SUBSIDIARY_PRESIDENT_ROLE]: {
    id: SUBSIDIARY_PRESIDENT_ROLE,
    label: SUBSIDIARY_PRESIDENT_ROLE,
    department: "Subsidiaries",
    marketSalary: 1100,
    impactArea: "Subsidiary studio leadership",
  },
  [PORTFOLIO_PRESIDENT_ROLE]: {
    id: PORTFOLIO_PRESIDENT_ROLE,
    label: PORTFOLIO_PRESIDENT_ROLE,
    department: "Portfolio Companies",
    marketSalary: 1600,
    impactArea: "Oversight of subsidiary studio leadership",
  },
};

const EXEC_FIRST_NAMES = [
  "Elena", "Marcus", "Claire", "David", "Priya", "Julian", "Hannah", "Victor",
  "Sophia", "Arthur", "Naomi", "Devon", "Rachel", "Owen", "Camille", "Grant",
  "Tessa", "Nolan", "Maya", "Graham", "Lydia", "Caleb", "Iris", "Malcolm",
  "Adriana", "benjamin", "Beatrice", "Carlos", "diana", "Elliott", "Farah", "Gideon",
  "Helena", "Isaac", "Jasmine", "Kenneth", "Lauren", "Mateo", "Nadia", "Oliver",
  "Paloma", "Quentin", "Rebecca", "Samuel", "Theresa", "Umar", "Valerie", "Wesley",
].map((n) => n[0].toUpperCase() + n.slice(1));
const EXEC_LAST_NAMES = [
  "Vance", "Sterling", "Kowalski", "Patel", "Mercer", "Sinclair", "Chen", "Hargrove",
  "Delgado", "Whitman", "Keller", "Okafor", "Benson", "Caldwell", "Takahashi", "Rowe",
  "Alvarez", "Preston", "Lindqvist", "Morales", "Sutton", "Hayes", "Galloway", "Park",
  "Ashford", "Blackwood", "Castillo", "Donovan", "Ellison", "Fitzgerald", "Grayson", "Holloway",
  "Ibrahim", "Jensen", "Kimura", "Langford", "Mendoza", "Nakamura", "Ortega", "Pemberton",
  "Quinn", "Ramirez", "Strickland", "Thornton", "Upton", "Vasquez", "Westbrook", "Zimmerman",
];
const FORMER_STUDIOS = [
  "Universal Pictures", "Warner Bros. Pictures", "Walt Disney Pictures", "Paramount Pictures",
  "Columbia Pictures", "A24", "Searchlight Pictures", "Focus Features", "Lionsgate",
  "20th Century Studios", "Marvel Studios", "Pixar Animation Studios", "Blumhouse Productions",
  "Neon", "New Line Cinema", "DreamWorks Animation", "Metro-Goldwyn-Mayer", "Lucasfilm",
  "Sony Pictures Animation", "Illumination",
];
const ROLE_SPECIALTIES = {
  CFO: ["Debt & M&A Structuring", "Tax Credit Optimization", "IPO & Investor Relations", "Slate Co-Financing", "Cost Discipline & Treasury"],
  COO: ["Multi-Division Operations", "Post-Merger Integration", "Studio Restructuring", "Global Backlot Logistics", "Enterprise Scaling"],
  CCO: ["Franchise World-Building", "Awards & Prestige Development", "Genre Tentpole Packaging", "Auteur Talent Relations", "Script-to-Screen Quality"],
  CMO: ["Global Theatrical Rollouts", "Viral & Social Campaigns", "Awards Season Positioning", "Four-Quadrant Event Marketing", "International Market Localization"],
  CTO: ["Virtual Production & LED Volumes", "Cloud Render Pipelines", "AI Workflow Automation", "Streaming Platform Architecture", "Post-Production Tech Stack"],
  "Head of Production": ["Location & Tax Incentive Shoots", "Megabudget Schedule Control", "Soundstage & Crew Management", "VFX Pipeline Oversight", "Multi-Unit Physical Production"],
  "Head of Acquisitions": ["Festival Bidding & Breakouts", "IP & Book Rights Licensing", "Catalog & Library Deals", "International Pre-Sales", "Co-Production Structuring"],
  "Head of Distribution": ["Domestic Theatrical Booking", "Global Release Windows", "IMAX & PLF Negotiations", "PVOD & Home Entertainment", "Exhibitor Relations"],
  "Head of Casting": ["A-List Star Packaging", "Multi-Picture Franchise Deals", "Breakout Talent Discovery", "Ensemble Chemistry", "Agency Negotiation"],
  "Head of Streaming": ["SVOD Retention & Churn", "Original Series Commissioning", "Global Subscriber Acquisition", "AVOD & Ad-Tier Monetization", "Content Windowing"],
  [SUBSIDIARY_PRESIDENT_ROLE]: ["Label Slate Leadership", "Post-Merger Studio Integration", "Genre Imprint Strategy", "Catalog & Franchise Stewardship", "Division P&L Ownership"],
  [PORTFOLIO_PRESIDENT_ROLE]: ["Multi-Studio Portfolio Oversight", "Subsidiary Operating Reviews", "Conglomerate Capital Allocation", "Label Leadership Development", "Cross-Division Slate Coordination"],
};
const EXEC_TIERS = [
  { label: "Rising Indie Exec", minSkill: 56, maxSkill: 68, minExp: 4, maxExp: 9, salMult: 0.72, eqMult: 0.75 },
  { label: "Established VP", minSkill: 69, maxSkill: 79, minExp: 8, maxExp: 15, salMult: 0.95, eqMult: 1.0 },
  { label: "Veteran Studio SVP", minSkill: 80, maxSkill: 89, minExp: 14, maxExp: 22, salMult: 1.22, eqMult: 1.25 },
  { label: "Industry Heavyweight", minSkill: 90, maxSkill: 97, minExp: 19, maxExp: 28, salMult: 1.52, eqMult: 1.55 },
];

function detRand(seed, idx) {
  let x = (seed ^ (idx * 2654435761)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function roleSpec(roleId) {
  if (EXEC_ROLE_MAP[roleId]) return EXEC_ROLE_MAP[roleId];
  if (EXTRA_ROLE_SPECS[roleId]) return EXTRA_ROLE_SPECS[roleId];
  if (isSubsidiarySeatRole(roleId)) return EXTRA_ROLE_SPECS[SUBSIDIARY_PRESIDENT_ROLE];
  return EXEC_ROLES[1];
}

export function subsidiarySeatRole(subsidiaryId) {
  return "sub:" + subsidiaryId;
}

export function isSubsidiarySeatRole(roleId) {
  return String(roleId || "").startsWith("sub:");
}

export function subsidiaryIdFromRole(roleId) {
  return isSubsidiarySeatRole(roleId) ? String(roleId).slice(4) : null;
}

export function activeOwnedSubsidiaries(s) {
  return (s?.corporate?.subsidiaries || []).filter((sub) => sub && sub.active !== false);
}

export function usesPortfolioPresident(s) {
  return activeOwnedSubsidiaries(s).length > PORTFOLIO_SUBSIDIARY_THRESHOLD;
}

function makeCandidate(seed, seq, roleId, usedNames = null, tierHint = null) {
  const spec = roleSpec(roleId);
  let fnIdx = Math.floor(detRand(seed, seq * 5 + 1) * EXEC_FIRST_NAMES.length);
  let lnIdx = Math.floor(detRand(seed, seq * 5 + 2) * EXEC_LAST_NAMES.length);
  let fullName = EXEC_FIRST_NAMES[fnIdx] + " " + EXEC_LAST_NAMES[lnIdx];
  if (usedNames) {
    let probe = 0;
    while (usedNames.has(fullName) && probe < 2304) {
      fnIdx = (fnIdx + 7) % EXEC_FIRST_NAMES.length;
      lnIdx = (lnIdx + 11 + (probe % 5)) % EXEC_LAST_NAMES.length;
      fullName = EXEC_FIRST_NAMES[fnIdx] + " " + EXEC_LAST_NAMES[lnIdx];
      probe++;
    }
    usedNames.add(fullName);
  }
  const tierIdx =
    tierHint != null
      ? tierHint % EXEC_TIERS.length
      : Math.floor(detRand(seed, seq * 5 + 3) * EXEC_TIERS.length);
  const tier = EXEC_TIERS[tierIdx];
  const skill = Math.round(
    tier.minSkill + detRand(seed, seq * 5 + 4) * (tier.maxSkill - tier.minSkill),
  );
  const experience = Math.round(
    tier.minExp + detRand(seed, seq * 5 + 5) * (tier.maxExp - tier.minExp),
  );
  const age = Math.min(64, 28 + experience + Math.round(detRand(seed, seq * 5 + 6) * 6));
  const askSalary = Math.round(
    (spec.marketSalary || 1000) * tier.salMult * (0.9 + detRand(seed, seq * 5 + 7) * 0.2),
  );
  const specs = ROLE_SPECIALTIES[roleId] || ROLE_SPECIALTIES[isSubsidiarySeatRole(roleId) ? SUBSIDIARY_PRESIDENT_ROLE : roleId] || [spec.impactArea];
  const specialty = specs[Math.floor(detRand(seed, seq * 5 + 8) * specs.length)];
  const formerStudio =
    FORMER_STUDIOS[Math.floor(detRand(seed, seq * 5 + 9) * FORMER_STUDIOS.length)];
  const prevTitle =
    tierIdx >= 3 ? "EVP" : tierIdx === 2 ? "SVP" : tierIdx === 1 ? "VP" : "Director";
  return {
    id: seq,
    name: fullName,
    role: roleId,
    tier: tier.label,
    skill,
    experience,
    age,
    specialty,
    formerStudio,
    careerHistory: "Former " + prevTitle + " at " + formerStudio,
    askSalary,
    askSigningBonus: Math.round(askSalary * 0.15),
    askEquityPct: Math.round(Math.max(0.15, (0.25 + (skill - 55) * 0.03) * tier.eqMult) * 100) / 100,
    currentEmployer: "Free Agent",
  };
}

export function initExecSuite(s) {
  if (!s.execSuite) {
    const seed = s.seed || 1337;
    let seq = 0;
    const seats = {};
    for (const r of EXEC_ROLES) {
      if (r.id === "President") {
        // Migrate any legacy corporate CEO salary cleanly into President seat
        const legacySal = s.corporate?.execComp?.ceoSalary || 0;
        seats[r.id] = {
          role: "President",
          holderType: "player",
          name: s.producer || "Founder",
          skill: 80,
          experience: 5,
          age: 34,
          baseSalary: legacySal,
          deferredComp: false,
          deferredAccrued: 0,
          signingBonus: 0,
          performanceBonusPct: s.corporate?.execComp?.bonusPoolPct ?? 5,
          profitParticipationPct: 0,
          equityPct: 0,
          contractStart: 0,
          severanceMonths: 0,
          satisfaction: 90,
          effectiveness: 82,
          status: "Active",
        };
      } else {
        seats[r.id] = null;
      }
    }

    const candidates = [];
    for (const r of EXEC_ROLES) {
      if (r.id === "President") continue;
      for (let i = 0; i < 2; i++) {
        candidates.push(makeCandidate(seed, ++seq, r.id, null, 2));
      }
    }

    s.execSuite = {
      seq,
      seats,
      candidates,
      history: [],
      rivalMoves: [],
      playerExtraRoles: [],
      subsidiarySeats: {},
    };
  }
  const ex = s.execSuite;
  if (!ex.seats) ex.seats = {};
  if (!ex.subsidiarySeats || typeof ex.subsidiarySeats !== "object") ex.subsidiarySeats = {};
  if (!ex.seats.President) {
    ex.seats.President = {
      role: "President",
      holderType: "player",
      name: s.producer || "Founder",
      skill: 80,
      experience: 5,
      age: 34,
      baseSalary: 0,
      deferredComp: false,
      deferredAccrued: 0,
      signingBonus: 0,
      performanceBonusPct: 5,
      profitParticipationPct: 0,
      equityPct: 0,
      contractStart: 0,
      severanceMonths: 0,
      satisfaction: 90,
      effectiveness: 82,
      status: "Active",
    };
  }
  // Ensure NO separate CEO or redundant Studio President seat ever exists (migrate cleanly)
  delete ex.seats.CEO;
  for (const legacyKey of ["Studio President", "studio_president"]) {
    const legacySeat = ex.seats[legacyKey];
    if (legacySeat) {
      if (legacySeat.holderType === "hired") {
        if (!ex.seats.COO) {
          ex.seats.COO = { ...legacySeat, role: "COO" };
        } else if (!ex.seats["Head of Production"]) {
          ex.seats["Head of Production"] = { ...legacySeat, role: "Head of Production" };
        } else {
          ex.history = Array.isArray(ex.history) ? ex.history : [];
          ex.history.push({ week: s.week || 0, type: "Consolidated", name: legacySeat.name, role: "Studio President" });
        }
      }
      delete ex.seats[legacyKey];
    }
  }
  if (Array.isArray(ex.playerExtraRoles)) {
    ex.playerExtraRoles = ex.playerExtraRoles.filter(
      (r) => r !== "Studio President" && r !== "studio_president",
    );
  }
  if (Array.isArray(ex.candidates)) {
    ex.candidates = ex.candidates.filter(
      (c) => c.role !== "Studio President" && c.role !== "studio_president",
    );
  }
  if (!Array.isArray(ex.candidates)) ex.candidates = [];
  if (!Array.isArray(ex.history)) ex.history = [];
  if (!Array.isArray(ex.rivalMoves)) ex.rivalMoves = [];
  if (!Array.isArray(ex.playerExtraRoles)) ex.playerExtraRoles = [];
  if (!ex.reconciling) {
    ex.reconciling = true;
    try {
      reconcileExecutiveRoster(s);
      reconcileSubsidiaryLeadership(s);
    } finally {
      delete ex.reconciling;
    }
  }
  return ex;
}

export function computeExecEffectiveness(s, exec, opts = {}) {
  if (!exec) return 0;
  const spec = roleSpec(exec.role);
  const market = spec.marketSalary || 1000;
  const compRatio =
    exec.holderType === "player"
      ? 1.0
      : clampNum((exec.baseSalary || 0) / Math.max(100, market), 0.4, 1.5);
  const compSat =
    exec.holderType === "player"
      ? 90
      : clampNum(Math.round(50 + (compRatio - 0.85) * 60 + (exec.equityPct || 0) * 6 + (exec.performanceBonusPct || 0) * 0.8), 20, 100);

  const repBonus = clampNum(((s.rep || 0) - 30) * 0.15, -6, 10);
  const expBonus = clampNum((exec.experience || 0) * 0.7, 0, 14);
  const extraLoadPenalty =
    exec.holderType === "player"
      ? Math.max(0, ((s.execSuite?.playerExtraRoles?.length || 0) - 1) * 4)
      : 0;

  if (!opts.preserveSatisfaction) {
    exec.satisfaction = Math.round(clampNum(compSat + repBonus * 0.5, 15, 100));
  }
  const eff = Math.round(
    clampNum(
      (exec.skill || 65) * 0.55 +
        exec.satisfaction * 0.3 +
        expBonus +
        repBonus -
        extraLoadPenalty,
      20,
      100,
    ),
  );
  exec.effectiveness = eff;
  return eff;
}

export function activeExecutives(s) {
  const ex = initExecSuite(s);
  const core = EXEC_ROLE_IDS.map((id) => ex.seats[id]).filter(Boolean);
  const extra = [];
  if (ex.seats[PORTFOLIO_PRESIDENT_ROLE]) extra.push(ex.seats[PORTFOLIO_PRESIDENT_ROLE]);
  for (const seat of Object.values(ex.subsidiarySeats || {})) {
    if (seat) extra.push(seat);
  }
  return [...core, ...extra];
}

function payrollSeatIsPaid(seat) {
  if (!seat || seat.status !== "Active") return false;
  if (seat.deferredComp) return false;
  return (seat.baseSalary || 0) > 0;
}

function payrollSeatWeekly(seat) {
  if (!payrollSeatIsPaid(seat)) return 0;
  if (seat.payroll === "empire") return 0;
  return Math.max(1, Math.round(seat.baseSalary / 52));
}

function leadershipPayrollSeats(ex) {
  const seats = [];
  for (const roleId of EXEC_ROLE_IDS) {
    if (ex.seats[roleId]) seats.push(ex.seats[roleId]);
  }
  if (ex.seats[PORTFOLIO_PRESIDENT_ROLE]) seats.push(ex.seats[PORTFOLIO_PRESIDENT_ROLE]);
  for (const seat of Object.values(ex.subsidiarySeats || {})) {
    if (seat) seats.push(seat);
  }
  return seats;
}

// Display totals for the Executives header. Includes department heads already
// shown on the tile, plus portfolio and subsidiary presidents. Weekly is the
// sum of each paid seat's weekly amount so the tile cannot drift from the roster.
export function execSuiteLeadershipPayroll(s) {
  const ex = initExecSuite(s);
  let annual = 0;
  let weekly = 0;
  for (const seat of leadershipPayrollSeats(ex)) {
    if (!payrollSeatIsPaid(seat)) continue;
    annual += seat.baseSalary || 0;
    weekly += Math.max(1, Math.round(seat.baseSalary / 52));
  }
  return { annual, weekly };
}

// Weekly base salary sum for hired C-Suite execs (charged ONLY in opex.js -> zero double-counting)
export function execSuiteWeeklyBaseSalary(s) {
  const ex = initExecSuite(s);
  return leadershipPayrollSeats(ex).reduce((total, seat) => total + payrollSeatWeekly(seat), 0);
}

// Efficiency modifiers fed directly into opex.js & operations
export function execEfficiencyModifiers(s) {
  const ex = initExecSuite(s);
  const cfo = ex.seats.CFO;
  const coo = ex.seats.COO;
  const cto = ex.seats.CTO;
  const cmo = ex.seats.CMO;
  const hop = ex.seats["Head of Production"];
  const hod = ex.seats["Head of Distribution"];

  const eff = (e) => (e && e.status === "Active" ? computeExecEffectiveness(s, e) : 0);
  const cfoEff = eff(cfo);
  const cooEff = eff(coo);
  const ctoEff = eff(cto);
  const cmoEff = eff(cmo);
  const hopEff = eff(hop);
  const hodEff = eff(hod);

  // Measurable overhead waste reduction driven by CFO, COO, CTO
  const financeOverheadDiscount = cfoEff > 0 ? clampNum(((cfoEff - 30) / 70) * 0.24, 0.03, 0.24) : 0;
  const adminOverheadDiscount = cooEff > 0 ? clampNum(((cooEff - 30) / 70) * 0.18, 0.02, 0.18) : 0;
  const techOverheadDiscount = ctoEff > 0 ? clampNum(((ctoEff - 30) / 70) * 0.18, 0.02, 0.18) : 0;
  const marketingEfficiency = cmoEff > 0 ? clampNum(((cmoEff - 30) / 70) * 0.14, 0.02, 0.14) : 0;
  const productionEfficiency = hopEff > 0 ? clampNum(((hopEff - 30) / 70) * 0.14, 0.02, 0.14) : 0;
  const distributionEfficiency = hodEff > 0 ? clampNum(((hodEff - 30) / 70) * 0.14, 0.02, 0.14) : 0;
  const globalOpexDiscount = clampNum(
    financeOverheadDiscount * 0.55 + adminOverheadDiscount * 0.45 + techOverheadDiscount * 0.25,
    0,
    0.35,
  );
  const restructuringDiscount = clampNum(financeOverheadDiscount * 0.6 + adminOverheadDiscount * 0.5, 0, 0.3);

  return {
    cfoEff,
    cooEff,
    ctoEff,
    cmoEff,
    hopEff,
    hodEff,
    financeOverheadDiscount,
    adminOverheadDiscount,
    techOverheadDiscount,
    marketingEfficiency,
    productionEfficiency,
    distributionEfficiency,
    globalOpexDiscount,
    restructuringDiscount,
  };
}

function managedRoleLabel(s, roleId) {
  if (roleId === PORTFOLIO_PRESIDENT_ROLE) return PORTFOLIO_PRESIDENT_ROLE;
  if (isSubsidiarySeatRole(roleId)) {
    const sub = activeOwnedSubsidiaries(s).find((x) => String(x.id) === String(subsidiaryIdFromRole(roleId)));
    return sub ? "President, " + sub.name : "Subsidiary President";
  }
  return roleId;
}

function getManagedSeat(ex, roleId) {
  if (isSubsidiarySeatRole(roleId)) return ex.subsidiarySeats?.[subsidiaryIdFromRole(roleId)] || null;
  return ex.seats?.[roleId] || null;
}

export function managedExecutiveSeat(s, roleId) {
  const ex = initExecSuite(s);
  return getManagedSeat(ex, roleId);
}

function setManagedSeat(ex, roleId, seat, s = null) {
  if (isSubsidiarySeatRole(roleId)) {
    ex.subsidiarySeats ??= {};
    const id = subsidiaryIdFromRole(roleId);
    const previous = ex.subsidiarySeats[id];
    if (s && previous?.producerPresident && previous !== seat)
      rememberDepartingProducerPresident(s, previous, id);
    ex.subsidiarySeats[id] = seat;
    if (s) syncProducerPresidentTenures(s);
    return;
  }
  ex.seats[roleId] = seat;
}

function clipText(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

function syncDepartmentStaffFromSeat(s, seat, dept) {
  if (!dept || !seat) return;
  const staff =
    (seat.staffId != null && s.empire?.staff?.find((x) => x.id === seat.staffId)) ||
    s.empire?.staff?.find((x) => x.role === dept && x.hired) ||
    null;
  if (!staff) return;
  if (seat.source && seat.source !== "department" && seat.staffId == null) return;
  Object.assign(staff, {
    manual: true,
    name: seat.name,
    skill: seat.skill,
    rep: seat.rep ?? seat.satisfaction ?? staff.rep,
    salary: seat.baseSalary ?? staff.salary,
    age: seat.age,
    experience: seat.experience,
    specialty: seat.specialty ?? staff.specialty,
    formerStudio: seat.formerStudio ?? staff.formerStudio,
    equityPct: seat.equityPct ?? staff.equityPct ?? 0,
    performanceBonusPct: seat.performanceBonusPct ?? staff.performanceBonusPct ?? 0,
    profitParticipationPct: seat.profitParticipationPct ?? staff.profitParticipationPct ?? 0,
    deferredComp: seat.deferredComp ?? staff.deferredComp ?? false,
    history: seat.careerHistory ? [seat.careerHistory] : staff.history,
  });
}

// Sandbox Direct executive edits write through to the authoritative seat
// (C-Suite, department heads, portfolio president, and subsidiary presidents).
export function directEditManagedSeat(s, roleId, d = {}) {
  check(roleId && roleId !== "President", "Choose an executive");
  const ex = initExecSuite(s);
  const seat = getManagedSeat(ex, roleId);
  check(seat && seat.status !== "Departed", "Choose an executive");
  const dept = EXEC_ROLE_TO_DEPARTMENT[roleId];
  const allowed = new Set([roleId, dept].filter(Boolean));
  if (d.role) check(allowed.has(d.role), "Cannot change a hired executive's position");

  const sat = num(d.rep ?? d.satisfaction ?? seat.satisfaction ?? seat.rep ?? 70, 0, 100);
  const equityPct =
    d.equityPct != null && d.equityPct !== ""
      ? Math.round(floatNum(d.equityPct, 0, 25) * 100) / 100
      : seat.equityPct || 0;
  const specialty = clipText(d.specialty, 80) || seat.specialty || "";
  const formerStudio = clipText(d.formerStudio, 60) || seat.formerStudio || "";
  const careerHistory =
    clipText(d.careerHistory, 180) ||
    (clipText(d.formerStudio, 60) ? "Former executive at " + formerStudio : seat.careerHistory || "");

  Object.assign(seat, {
    manual: true,
    custom: true,
    role: roleId,
    name: name(d.title),
    skill: num(d.skill, 0, 100),
    rep: sat,
    satisfaction: sat,
    baseSalary: num(d.salary ?? d.baseSalary, 0, 1e7),
    age: num(d.age, 18, 99),
    experience: num(d.experience, 0, 80),
    equityPct,
    specialty,
    formerStudio,
    careerHistory,
  });
  if (dept) syncDepartmentStaffFromSeat(s, seat, dept);
  computeExecEffectiveness(s, seat, { preserveSatisfaction: true });
  seat.satisfaction = sat;
  seat.rep = sat;
  return seat;
}

export function syncManagedSeatFromDepartmentHead(s, staff) {
  if (!staff?.hired) return;
  const roleId = DEPARTMENT_TO_EXEC_ROLE[staff.role];
  if (!roleId || !s.execSuite) return;
  const seat = s.execSuite.seats?.[roleId];
  if (!seat || seat.source !== "department" || seat.staffId !== staff.id) return;
  Object.assign(seat, {
    manual: true,
    custom: true,
    name: staff.name,
    skill: staff.skill,
    rep: staff.rep,
    satisfaction: staff.rep ?? seat.satisfaction,
    baseSalary: staff.salary,
    age: staff.age,
    experience: staff.experience,
    specialty: staff.specialty ?? seat.specialty,
    formerStudio: staff.formerStudio ?? seat.formerStudio,
    equityPct: staff.equityPct ?? seat.equityPct ?? 0,
    careerHistory: Array.isArray(staff.history) ? staff.history.join(" → ") : seat.careerHistory,
  });
  computeExecEffectiveness(s, seat, { preserveSatisfaction: true });
}

function isHireableRole(s, roleId) {
  if (!roleId || roleId === "President") return false;
  if (EXEC_ROLE_MAP[roleId]) return true;
  if (roleId === PORTFOLIO_PRESIDENT_ROLE) return usesPortfolioPresident(s);
  if (isSubsidiarySeatRole(roleId)) {
    return activeOwnedSubsidiaries(s).some((sub) => String(sub.id) === String(subsidiaryIdFromRole(roleId)));
  }
  return false;
}

function candidateFitsRole(cand, roleId) {
  if (!cand) return false;
  if (cand.producerPresident) return isSubsidiarySeatRole(roleId);
  if (cand.role === roleId) return true;
  if (isSubsidiarySeatRole(roleId) && cand.role === SUBSIDIARY_PRESIDENT_ROLE) return true;
  return false;
}

export function subsidiarySeatAcceptsProducers(s, roleId) {
  if (!isSubsidiarySeatRole(roleId)) return false;
  const sub = activeOwnedSubsidiaries(s).find(
    (x) => String(x.id) === String(subsidiaryIdFromRole(roleId)),
  );
  return Boolean(sub && (subsidiaryCanBeFilmLabel(sub) || subsidiaryCanBeTvLabel(sub)));
}

export function producerPresidentCandidates(s, roleId) {
  if (!subsidiarySeatAcceptsProducers(s, roleId)) return [];
  return buildProducerPresidentCandidates(s);
}

export function hireExecutive(s, d, pay, availableCash) {
  const ex = initExecSuite(s);
  let cand;
  if (isProducerCandidateId(d.candidateId)) {
    check(
      subsidiarySeatAcceptsProducers(s, d.role),
      "Producers can only be hired as presidents of film or TV labels",
    );
    cand = buildProducerPresidentCandidates(s).find((c) => c.id === d.candidateId);
    check(cand, "This producer is no longer available for a president seat");
  } else {
    cand = ex.candidates.find((c) => c.id === Number(d.candidateId));
  }
  check(cand, "Select a valid executive candidate");
  const roleId = d.role || cand.role;
  check(isHireableRole(s, roleId), "Choose a valid non-President executive role");
  check(candidateFitsRole(cand, roleId), "That candidate is not recruiting for this seat");
  const prevSeat = getManagedSeat(ex, roleId);
  check(
    !prevSeat || prevSeat.source === "department",
    managedRoleLabel(s, roleId) + " seat is already filled — terminate or promote first",
  );

  const baseSalary = d.baseSalary != null && d.baseSalary !== "" ? num(d.baseSalary, 100, 25000) : cand.askSalary;
  const signingBonus = d.signingBonus != null && d.signingBonus !== "" ? num(d.signingBonus, 0, 10000) : cand.askSigningBonus;
  const performanceBonusPct = num(d.performanceBonusPct ?? 10, 0, 50);
  const profitParticipationPct = floatNum(d.profitParticipationPct ?? 0, 0, 10);
  const equityPct = Math.round((d.equityPct != null && d.equityPct !== "" ? floatNum(d.equityPct, 0, 10) : cand.askEquityPct) * 100) / 100;
  const severanceMonths = num(d.severanceMonths ?? 6, 0, 24);

  // Acceptance check unless Sandbox accept
  if (!s.rules?.accept) {
    const offerScore = baseSalary / Math.max(100, cand.askSalary) + (equityPct >= cand.askEquityPct ? 0.15 : 0);
    check(offerScore >= 0.85, cand.name + " declined — compensation package too far below ask (" + money(cand.askSalary) + "/yr)");
  }
  if (signingBonus > 0 && !s.rules?.unlimited) {
    check(signingBonus <= (availableCash ?? s.cash), "Insufficient cash for executive signing bonus");
  }
  if (signingBonus > 0) {
    pay(s, null, "Executive Signing Bonus · " + cand.name + " (" + roleId + ")", -signingBonus);
  }

  let grantedPct = 0;
  if (equityPct > 0) {
    const res = grantEquityShares(s, {
      name: cand.name,
      category: "Executive",
      targetPct: equityPct,
      role: roleId,
    });
    grantedPct = res.postPct;
  }

  const seat = {
    id: cand.id,
    role: roleId,
    title: managedRoleLabel(s, roleId),
    holderType: "hired",
    name: cand.name,
    skill: cand.skill,
    experience: cand.experience,
    age: cand.age,
    tier: cand.tier,
    specialty: cand.specialty,
    formerStudio: cand.formerStudio,
    careerHistory: cand.careerHistory,
    baseSalary,
    deferredComp: false,
    deferredAccrued: 0,
    signingBonus,
    performanceBonusPct,
    profitParticipationPct,
    equityPct: grantedPct,
    contractStart: s.week || 0,
    severanceMonths,
    satisfaction: 82,
    effectiveness: 75,
    status: "Active",
    subsidiaryId: isSubsidiarySeatRole(roleId) ? subsidiaryIdFromRole(roleId) : undefined,
  };
  seat.source = "csuite";
  seat.payroll = "opex";
  if (cand.producerPresident) {
    seat.id = ++ex.seq;
    seat.producerPresident = { ...cand.producerPresident };
    seat.producerSkill = cand.producerSkill;
  }
  computeExecEffectiveness(s, seat);
  if (prevSeat && prevSeat.source === "department") {
    const dept = EXEC_ROLE_TO_DEPARTMENT[roleId];
    const head = dept && s.empire?.staff?.find((x) => x.id === prevSeat.staffId);
    if (head) {
      head.hired = false;
      delete head.started;
    }
    ex.history.push({ week: s.week || 0, type: "Replaced", name: prevSeat.name, role: managedRoleLabel(s, roleId) });
  }
  setManagedSeat(ex, roleId, seat, s);
  if (cand.producerPresident) startProducerPresidentTenure(s, seat);
  if (!cand.producerPresident) {
    ex.candidates = ex.candidates.filter((c) => c.id !== cand.id);
    const refillRole = isSubsidiarySeatRole(roleId) ? SUBSIDIARY_PRESIDENT_ROLE : roleId;
    ex.candidates.push(makeCandidate(s.seed || 1337, ++ex.seq, refillRole));
  }
  ex.history.push({ week: s.week || 0, type: "Hired", name: cand.name, role: managedRoleLabel(s, roleId), baseSalary, equityPct: grantedPct });
  news(s, s.studio + " hired " + cand.name + " as " + managedRoleLabel(s, roleId) + " (" + money(baseSalary) + "/yr)");
  return seat;
}

export function appointPlayerExecutive(s, { role }) {
  const ex = initExecSuite(s);
  check(isHireableRole(s, role), "Choose a valid executive role to assume");
  const prevSeat = getManagedSeat(ex, role);
  check(
    !prevSeat || prevSeat.source === "department",
    managedRoleLabel(s, role) + " seat is currently occupied — vacate it first",
  );
  if (prevSeat && prevSeat.source === "department") {
    const dept = EXEC_ROLE_TO_DEPARTMENT[role];
    const head = dept && s.empire?.staff?.find((x) => x.id === prevSeat.staffId);
    if (head) {
      head.hired = false;
      delete head.started;
    }
  }
  const seat = {
    role,
    title: managedRoleLabel(s, role),
    holderType: "player",
    name: s.producer || "Founder",
    subsidiaryId: isSubsidiarySeatRole(role) ? subsidiaryIdFromRole(role) : undefined,
    skill: 76,
    experience: Math.max(4, Math.floor((s.week || 0) / 52) + 3),
    age: 34 + Math.floor((s.week || 0) / 52),
    tier: "Founder",
    specialty: roleSpec(role)?.impactArea || "Studio Leadership",
    formerStudio: s.studio || "Independent",
    careerHistory: "Founder self-appointed",
    baseSalary: 0,
    deferredComp: false,
    deferredAccrued: 0,
    signingBonus: 0,
    performanceBonusPct: 0,
    profitParticipationPct: 0,
    equityPct: 0,
    contractStart: s.week || 0,
    severanceMonths: 0,
    satisfaction: 88,
    effectiveness: 75,
    status: "Active",
  };
  seat.source = "csuite";
  seat.payroll = "none";
  setManagedSeat(ex, role, seat, s);
  if (!ex.playerExtraRoles.includes(role)) ex.playerExtraRoles.push(role);
  computeExecEffectiveness(s, seat);
  ex.history.push({ week: s.week || 0, type: "Self-Appointed", name: seat.name, role: managedRoleLabel(s, role) });
  news(s, seat.name + " (President) assumed the role of " + managedRoleLabel(s, role));
  return seat;
}

export function renegotiateExecutive(s, d, pay) {
  const ex = initExecSuite(s);
  const roleId = d.role || "President";
  const seat = getManagedSeat(ex, roleId);
  check(seat, "No active executive in " + managedRoleLabel(s, roleId));

  if (d.baseSalary != null && d.baseSalary !== "") {
    seat.baseSalary = num(d.baseSalary, 0, 50000);
  }
  if (d.deferredComp != null) {
    seat.deferredComp = d.deferredComp === true || d.deferredComp === "1" || d.deferredComp === "true";
  }
  if (d.performanceBonusPct != null && d.performanceBonusPct !== "") {
    seat.performanceBonusPct = num(d.performanceBonusPct, 0, 50);
  }
  if (d.profitParticipationPct != null && d.profitParticipationPct !== "") {
    seat.profitParticipationPct = floatNum(d.profitParticipationPct, 0, 15);
  }
  if (d.equityGrantPct != null && d.equityGrantPct !== "" && Number(d.equityGrantPct) > 0 && seat.holderType !== "player") {
    const grantPct = Math.round(floatNum(d.equityGrantPct, 0.05, 5) * 100) / 100;
    const res = grantEquityShares(s, {
      name: seat.name,
      category: "Executive",
      targetPct: grantPct,
      role: roleId,
    });
    seat.equityPct = Math.round(((seat.equityPct || 0) + res.postPct) * 100) / 100;
  }
  if (roleId === "President" && s.corporate?.execComp) {
    s.corporate.execComp.ceoSalary = seat.baseSalary;
    s.corporate.execComp.bonusPoolPct = seat.performanceBonusPct;
  }
  const dept = EXEC_ROLE_TO_DEPARTMENT[roleId];
  if (dept) syncDepartmentStaffFromSeat(s, seat, dept);
  computeExecEffectiveness(s, seat);
  ex.history.push({ week: s.week || 0, type: "Renegotiated", name: seat.name, role: managedRoleLabel(s, roleId), baseSalary: seat.baseSalary });
  news(s, "Renegotiated " + managedRoleLabel(s, roleId) + " (" + seat.name + ") compensation: " + money(seat.baseSalary) + "/yr");
  return seat;
}

export function promoteExecutive(s, { fromRole, toRole, baseSalaryRaise = 150 }) {
  const ex = initExecSuite(s);
  check(fromRole !== "President" && toRole !== "President", "President seat belongs to the founder");
  const seat = ex.seats[fromRole];
  check(seat && seat.holderType === "hired", "No hired executive in " + fromRole);
  check(EXEC_ROLE_MAP[toRole] && !ex.seats[toRole], toRole + " must be an open executive role");

  ex.seats[fromRole] = null;
  if (seat.source === "department") {
    const head = s.empire?.staff?.find((x) => x.id === seat.staffId);
    if (head) {
      head.hired = false;
      delete head.started;
    }
    seat.source = "csuite";
    seat.payroll = "opex";
    delete seat.staffId;
  }
  seat.role = toRole;
  seat.baseSalary = Math.round(seat.baseSalary + num(baseSalaryRaise, 0, 5000));
  seat.skill = clampNum(seat.skill + 2, 1, 100);
  seat.satisfaction = clampNum(seat.satisfaction + 12, 1, 100);
  ex.seats[toRole] = seat;
  computeExecEffectiveness(s, seat);
  ex.history.push({ week: s.week || 0, type: "Promoted", name: seat.name, fromRole, role: toRole });
  news(s, seat.name + " promoted from " + fromRole + " to " + toRole);
  return seat;
}

export function terminateExecutive(s, { role }, pay) {
  const ex = initExecSuite(s);
  check(role !== "President", "Cannot terminate the studio President");
  const seat = getManagedSeat(ex, role);
  check(seat, "No executive in " + managedRoleLabel(s, role));

  let severance = 0;
  if (seat.holderType === "hired" && (seat.severanceMonths || 0) > 0 && (seat.baseSalary || 0) > 0) {
    const effMod = execEfficiencyModifiers(s);
    const rawSev = Math.round((seat.baseSalary * seat.severanceMonths) / 12);
    severance = Math.max(1, Math.round(rawSev * (1 - effMod.restructuringDiscount * 0.35)));
    pay(s, null, "Executive Severance · " + seat.name + " (" + managedRoleLabel(s, role) + ")", -severance, true);
  }
  if (seat.source === "department") {
    const head = s.empire?.staff?.find((x) => x.id === seat.staffId);
    if (head) {
      head.hired = false;
      delete head.started;
    }
  }
  setManagedSeat(ex, role, null, s);
  ex.playerExtraRoles = ex.playerExtraRoles.filter((r) => r !== role);
  ex.history.push({ week: s.week || 0, type: "Departed", name: seat.name, role: managedRoleLabel(s, role), severance });
  news(
    s,
    seat.name +
      " stepped down as " +
      managedRoleLabel(s, role) +
      (severance > 0 ? " (severance: " + money(severance) + ")" : ""),
  );
  return { name: seat.name, role, severance };
}

export function execSuiteWeek(s, pay) {
  const ex = initExecSuite(s);
  syncProducerPresidentTenures(s);
  initOwnership(s);

  // President deferred comp tracking (accrues without cash drain while deferred)
  const pres = ex.seats.President;
  if (pres && pres.deferredComp) {
    pres.deferredAccrued = (pres.deferredAccrued || 0) + 4; // $4K/wk deferred founder accrual
  }

  for (const roleId of managedSeatRoleIds(s, ex)) {
    const seat = getManagedSeat(ex, roleId);
    if (!seat) continue;
    computeExecEffectiveness(s, seat);
  }

  // Annual executive lifecycle: aging, retirement, resignations, rival poaching, bonuses
  if ((s.week || 0) > 0 && (s.week || 0) % 52 === 0) {
    const yearNet = sum(
      (s.ledger || []).filter((x) => x[0] > s.week - 52),
      (x) => x[2],
    );

    for (const roleId of managedSeatRoleIds(s, ex)) {
      const seat = getManagedSeat(ex, roleId);
      if (!seat) continue;
      if (!isProducerPresidentSeat(seat) || seat.age != null) seat.age = (seat.age || 40) + 1;
      seat.experience = (seat.experience || 1) + 1;

      if (seat.holderType !== "hired") continue;

      // Annual profit participation & performance bonus if studio had positive net year
      if (yearNet > 0 && (seat.profitParticipationPct || 0) > 0) {
        const pp = Math.min(Math.round(yearNet * 0.1), Math.round((yearNet * seat.profitParticipationPct) / 100));
        if (pp > 0) {
          pay(s, null, "Executive Profit Participation · " + seat.name, -pp, true);
        }
      }

      // Retirement
      const retiring = isProducerPresidentSeat(seat)
        ? producerPresidentEndedCareer(s, seat)
        : seat.age >= 68;
      if (!s.rules?.stableTeam && !s.rules?.noRetire && retiring) {
        setManagedSeat(ex, roleId, null, s);
        ex.history.push({ week: s.week, type: "Retired", name: seat.name, role: managedRoleLabel(s, roleId) });
        news(s, seat.name + " retired as " + managedRoleLabel(s, roleId) + " of " + s.studio);
        continue;
      }

      // Low satisfaction resignation or rival poaching
      const rollVal = detRand((s.seed || 1) + s.week, seat.id || 1);
      if (!s.rules?.noExit && !s.rules?.stableTeam) {
        if (seat.satisfaction < 42 && rollVal < 0.45) {
          const rivals = (s.companies || []).filter((c) => !c.acquired);
          const dest = rivals.length ? rivals[Math.floor(rollVal * 100) % rivals.length].label : "a rival studio";
          setManagedSeat(ex, roleId, null, s);
          ex.history.push({ week: s.week, type: "Poached", name: seat.name, role: managedRoleLabel(s, roleId), destination: dest });
          ex.rivalMoves.push({ week: s.week, name: seat.name, role: managedRoleLabel(s, roleId), from: s.studio, to: dest });
          news(s, dest + " poached " + seat.name + " from " + s.studio + " (" + managedRoleLabel(s, roleId) + ")");
        }
      }
    }

    // Track President personal salary credit into career if paid
    // President salary is now credited weekly as it is paid through OpEx (no annual lump sum).
    payPresidentExecBonus(s);
  }
}

export function execSuiteAction(s, a, d, pay, availableCash) {
  switch (a) {
    case "hireExecutive":
      hireExecutive(s, d, pay, availableCash);
      return true;
    case "appointPlayerExecutive":
      appointPlayerExecutive(s, d);
      return true;
    case "renegotiateExecutive":
      renegotiateExecutive(s, d, pay);
      return true;
    case "promoteExecutive":
      promoteExecutive(s, d);
      return true;
    case "terminateExecutive":
      terminateExecutive(s, d, pay);
      return true;
    case "setPresidentSalary":
      setPresidentSalary(s, d);
      return true;
    case "setPresidentCreativePay":
      setPresidentCreativePay(s, d);
      return true;
    case "setPresidentTalents":
      setPresidentTalents(s, d);
      return true;
    case "refreshExecutiveCandidates":
      refreshExecutiveCandidates(s, d);
      return true;
    case "createCustomExecutive":
    case "sbCreateCustomExecutive":
      createCustomExecutive(s, d);
      return true;
    default:
      return false;
  }
}

function resolveCustomExecutiveRole(s, rawRole, mode) {
  const role = String(rawRole || "").trim();
  if (EXEC_ROLE_IDS.includes(role) && role !== "President") return role;
  if (mode === "pool") {
    if (role === PORTFOLIO_PRESIDENT_ROLE || role === SUBSIDIARY_PRESIDENT_ROLE) return role;
  } else if (role === PORTFOLIO_PRESIDENT_ROLE) {
    check(usesPortfolioPresident(s), "President, Portfolio Companies is available once you own more than four subsidiaries");
    return role;
  } else if (isSubsidiarySeatRole(role)) {
    const sub = activeOwnedSubsidiaries(s).find((x) => String(x.id) === String(subsidiaryIdFromRole(role)));
    check(sub, "Choose an active subsidiary president seat");
    return subsidiarySeatRole(sub.id);
  }
  return "CFO";
}

export function createCustomExecutive(s, d = {}) {
  check(s.mode === "Sandbox", "Custom Executive Creator is available in Sandbox Mode");
  const ex = initExecSuite(s);
  const mode = d.mode === "appoint" ? "appoint" : "pool";
  const roleId = resolveCustomExecutiveRole(s, d.role, mode);
  const roleLabel = managedRoleLabel(s, roleId);
  const execName = String(d.name || d.execName || "").trim();
  check(execName.length >= 2, "Enter an executive name (at least 2 characters)");
  const skill = clampNum(d.skill ?? 85, 1, 99);
  const experience = clampNum(d.experience ?? 12, 0, 45);
  const baseSalary = clampNum(d.baseSalary ?? d.salary ?? 1200, 0, 100000);
  const equityPct = Math.round(floatNum(d.equityPct ?? 0.5, 0, 25) * 100) / 100;
  const specialty = String(d.specialty || roleSpec(roleId)?.impactArea || roleLabel || "Studio Leadership").trim().slice(0, 80);
  const formerStudio = String(d.formerStudio || "Independent").trim().slice(0, 60);
  const age = Math.min(66, 26 + experience);
  const tier =
    skill >= 90 ? "Industry Heavyweight" : skill >= 80 ? "Veteran Studio SVP" : skill >= 69 ? "Established VP" : "Rising Indie Exec";

  if (mode === "appoint") {
    check(isHireableRole(s, roleId), "Choose a valid seat to appoint this executive");
    const prev = getManagedSeat(ex, roleId);
    if (prev && prev.holderType === "hired") {
      ex.history.push({ week: s.week || 0, type: "Replaced", name: prev.name, role: roleLabel });
    }
    const dept = EXEC_ROLE_TO_DEPARTMENT[roleId];
    if (dept) releaseLegacyHead(s, dept, null);
    ex.playerExtraRoles = ex.playerExtraRoles.filter((r) => r !== roleId);
    const seat = {
      id: ++ex.seq,
      role: roleId,
      title: roleLabel,
      holderType: "hired",
      name: execName,
      tier,
      skill,
      experience,
      age,
      specialty,
      formerStudio,
      careerHistory: "Former executive at " + formerStudio,
      baseSalary,
      deferredComp: false,
      deferredAccrued: 0,
      signingBonus: 0,
      performanceBonusPct: 10,
      profitParticipationPct: 0,
      equityPct,
      contractStart: s.week || 0,
      severanceMonths: 6,
      satisfaction: 92,
      effectiveness: Math.round(skill * 0.9),
      status: "Active",
      source: "csuite",
      payroll: "opex",
      custom: true,
      subsidiaryId: isSubsidiarySeatRole(roleId) ? subsidiaryIdFromRole(roleId) : undefined,
    };
    if (equityPct > 0) {
      initOwnership(s);
      grantEquityShares(s, { name: execName, targetPct: Math.min(15, Math.max(0.05, equityPct)), role: roleId });
    }
    setManagedSeat(ex, roleId, seat, s);
    computeExecEffectiveness(s, seat);
    ex.history.push({ week: s.week || 0, type: "Custom Appointed", name: execName, role: roleLabel });
    news(s, "Sandbox: Appointed custom executive " + execName + " as " + roleLabel + " (" + money(baseSalary) + "/yr)");
    return seat;
  }

  const cand = {
    id: ++ex.seq,
    name: execName,
    role: roleId,
    tier,
    skill,
    experience,
    age,
    specialty,
    formerStudio,
    careerHistory: "Former executive at " + formerStudio,
    askSalary: baseSalary,
    askSigningBonus: Math.round(baseSalary * 0.15),
    askEquityPct: equityPct,
    currentEmployer: "Free Agent",
    custom: true,
  };
  ex.candidates.unshift(cand);
  news(s, "Sandbox: Added custom executive " + execName + " to the " + roleLabel + " recruiting pool");
  return cand;
}

// ---------------------------------------------------------------------------
// Unified authoritative executive roster.
// s.execSuite.seats is the single source of truth for every leadership seat.
// Legacy department heads (s.empire.staff hired entries) are migrated into the
// mapped seat and kept in sync; they remain the applicant pool for their
// department. Department-head seats are paid by empire payroll (payroll:
// "empire"); C-Suite hires are paid by OpEx (payroll: "opex"). Never both.
// ---------------------------------------------------------------------------
export const DEPARTMENT_TO_EXEC_ROLE = {
  Finance: "CFO",
  Production: "Head of Production",
  Marketing: "CMO",
  Casting: "Head of Casting",
  Creative: "CCO",
  Distribution: "Head of Distribution",
  Acquisitions: "Head of Acquisitions",
  Streaming: "Head of Streaming",
};
export const EXEC_ROLE_TO_DEPARTMENT = Object.fromEntries(
  Object.entries(DEPARTMENT_TO_EXEC_ROLE).map(([d, r]) => [r, d]),
);
export const DEEP_POOL_PER_ROLE = 22;

function legacyHead(s, dept) {
  return s.empire?.staff?.find((x) => x.role === dept && x.hired) || null;
}
function releaseLegacyHead(s, dept, seat) {
  const p = legacyHead(s, dept);
  if (!p) return;
  if (seat && seat.source === "department" && seat.staffId === p.id) return;
  p.hired = false;
  delete p.started;
}
function seatFromDepartmentHead(p, roleId, s) {
  return {
    id: "staff-" + p.id,
    staffId: p.id,
    source: "department",
    payroll: "empire",
    role: roleId,
    holderType: "hired",
    name: p.name,
    skill: p.skill,
    experience: p.experience,
    age: p.age,
    baseSalary: p.salary,
    deferredComp: false,
    deferredAccrued: 0,
    signingBonus: 0,
    performanceBonusPct: 0,
    profitParticipationPct: 0,
    equityPct: 0,
    contractStart: p.started ?? s.week ?? 0,
    severanceMonths: 0,
    satisfaction: 85,
    effectiveness: 75,
    status: "Active",
  };
}
const DEEP_POOL_ROLES = [
  ...EXEC_ROLES.filter((r) => r.id !== "President"),
  EXTRA_ROLE_SPECS[SUBSIDIARY_PRESIDENT_ROLE],
  EXTRA_ROLE_SPECS[PORTFOLIO_PRESIDENT_ROLE],
];
const DEEP_POOL_ROLE_MAP = new Map(DEEP_POOL_ROLES.map((r) => [r.id, r]));

function ensureDeepPool(s, ex) {
  const counts = new Map();
  const candidates = ex.candidates;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const r = DEEP_POOL_ROLE_MAP.get(c.role);
    if (!r) continue;
    counts.set(c.role, (counts.get(c.role) || 0) + 1);
    if (!c.specialty) c.specialty = (ROLE_SPECIALTIES[r.id] || [r.impactArea])[0];
    if (!c.formerStudio) {
      c.formerStudio = FORMER_STUDIOS[(c.id || 1) % FORMER_STUDIOS.length];
      c.careerHistory = "Former VP at " + c.formerStudio;
    }
    if (!c.tier) {
      c.tier = c.skill >= 90 ? "Industry Heavyweight" : c.skill >= 80 ? "Veteran Studio SVP" : c.skill >= 69 ? "Established VP" : "Rising Indie Exec";
    }
  }
  let needsFill = false;
  for (let i = 0; i < DEEP_POOL_ROLES.length; i++) {
    if ((counts.get(DEEP_POOL_ROLES[i].id) || 0) < DEEP_POOL_PER_ROLE) {
      needsFill = true;
      break;
    }
  }
  if (!needsFill) return;
  const usedNames = new Set();
  for (let i = 0; i < candidates.length; i++) usedNames.add(candidates[i].name);
  for (const roleId of EXEC_ROLE_IDS) {
    if (ex.seats[roleId]?.name) usedNames.add(ex.seats[roleId].name);
  }
  if (ex.seats[PORTFOLIO_PRESIDENT_ROLE]?.name) usedNames.add(ex.seats[PORTFOLIO_PRESIDENT_ROLE].name);
  for (const seat of Object.values(ex.subsidiarySeats || {})) {
    if (seat?.name) usedNames.add(seat.name);
  }
  for (let i = 0; i < DEEP_POOL_ROLES.length; i++) {
    const r = DEEP_POOL_ROLES[i];
    let count = counts.get(r.id) || 0;
    while (count < DEEP_POOL_PER_ROLE) {
      const c = makeCandidate(s.seed || 1337, ++ex.seq, r.id, usedNames, (count + 2) % EXEC_TIERS.length);
      candidates.push(c);
      count++;
    }
  }
}
export function reconcileExecutiveRoster(s) {
  const ex = s.execSuite;
  if (!ex) return;
  for (const id of EXEC_ROLE_IDS) if (!(id in ex.seats)) ex.seats[id] = null;
  ensureDeepPool(s, ex);
  const staff = s.empire?.staff;
  if (!Array.isArray(staff)) return;
  const hiredByRole = new Map();
  for (let i = 0; i < staff.length; i++) {
    const p = staff[i];
    if (p && p.hired && !hiredByRole.has(p.role)) hiredByRole.set(p.role, p);
  }
  for (const [dept, roleId] of Object.entries(DEPARTMENT_TO_EXEC_ROLE)) {
    const head = hiredByRole.get(dept) || null;
    const seat = ex.seats[roleId];
    if (seat && seat.source === "department") {
      if (head && head.id === seat.staffId) {
        seat.name = head.name;
        seat.skill = head.skill;
        seat.baseSalary = head.salary;
        seat.age = head.age;
        seat.experience = head.experience;
      } else if (head) {
        ex.seats[roleId] = seatFromDepartmentHead(head, roleId, s);
      } else {
        ex.seats[roleId] = null;
      }
      continue;
    }
    if (!head) continue;
    if (!seat) {
      ex.seats[roleId] = seatFromDepartmentHead(head, roleId, s);
    } else {
      // Old save with both a C-Suite occupant and a department head: the
      // authoritative C-Suite seat wins; release the duplicate department head.
      head.hired = false;
      delete head.started;
    }
  }
}
// Called by legacy appoint: the department head takes the mapped seat.
export function claimSeatForDepartmentHead(s, p) {
  const roleId = DEPARTMENT_TO_EXEC_ROLE[p.role];
  if (!roleId) return;
  const ex = initExecSuite(s);
  const prev = ex.seats[roleId];
  if (prev && prev.source !== "department") {
    ex.playerExtraRoles = ex.playerExtraRoles.filter((r) => r !== roleId);
    ex.history.push({ week: s.week || 0, type: "Replaced", name: prev.name, role: roleId });
  }
  ex.seats[roleId] = seatFromDepartmentHead(p, roleId, s);
}
export function releaseSeatForDepartmentHead(s, p) {
  const roleId = DEPARTMENT_TO_EXEC_ROLE[p.role];
  if (!roleId || !s.execSuite) return;
  const seat = s.execSuite.seats[roleId];
  if (seat && seat.source === "department" && seat.staffId === p.id)
    s.execSuite.seats[roleId] = null;
}
// Authoritative holder for a legacy department (returns seat or null).
export function unifiedChief(s, dept) {
  const roleId = DEPARTMENT_TO_EXEC_ROLE[dept];
  if (!roleId) return undefined;
  const ex = initExecSuite(s);
  const seat = ex.seats[roleId];
  if (!seat || seat.status === "Departed") return null;
  if (seat.source === "department") {
    const p = s.empire?.staff?.find((x) => x.id === seat.staffId);
    return p || seat;
  }
  return seat;
}
export function refreshExecutiveCandidates(s, { role } = {}) {
  const ex = initExecSuite(s);
  const extraRefresh = [SUBSIDIARY_PRESIDENT_ROLE, PORTFOLIO_PRESIDENT_ROLE];
  const refreshRole = isSubsidiarySeatRole(role) ? SUBSIDIARY_PRESIDENT_ROLE : role;
  const rolesToRefresh = refreshRole && refreshRole !== "All" ? [refreshRole] : [...EXEC_ROLE_IDS.filter((r) => r !== "President"), ...extraRefresh];
  for (const r of rolesToRefresh) {
    check((EXEC_ROLE_MAP[r] || EXTRA_ROLE_SPECS[r]) && r !== "President", "Choose a valid executive role");
    ex.candidates = ex.candidates.filter((c) => c.role !== r);
    for (let i = 0; i < DEEP_POOL_PER_ROLE; i++) {
      const c = makeCandidate((s.seed || 1337) + (s.week || 0) * 7 + 1, ++ex.seq, r);
      c.specialty = roleSpec(r).impactArea;
      ex.candidates.push(c);
    }
  }
  return ex.candidates.length;
}

function managedSeatRoleIds(s, ex) {
  const ids = [...EXEC_ROLE_IDS];
  if (usesPortfolioPresident(s) || ex.seats?.[PORTFOLIO_PRESIDENT_ROLE]) ids.push(PORTFOLIO_PRESIDENT_ROLE);
  for (const sub of activeOwnedSubsidiaries(s)) ids.push(subsidiarySeatRole(sub.id));
  return ids;
}

function acquiredSubsidiary(sub) {
  if (!sub) return false;
  if (sub.companyIndex != null) return true;
  if (sub.kind === "IP Publisher" || sub.kind === "Rival Studio") return true;
  if ((sub.libraryFilmIds || []).length || (sub.ipIds || []).length) return true;
  if (sub.origin === "acquired") return true;
  return false;
}

function generatedIncumbentName(s, sub) {
  const seed = (s.seed || 1337) ^ String(sub.id).split("").reduce((n, ch) => n + ch.charCodeAt(0) * 17, 0);
  const first = EXEC_FIRST_NAMES[Math.floor(detRand(seed, 11) * EXEC_FIRST_NAMES.length)];
  const last = EXEC_LAST_NAMES[Math.floor(detRand(seed, 19) * EXEC_LAST_NAMES.length)];
  return first + " " + last;
}

function incumbentForSubsidiary(s, sub) {
  if (sub.companyIndex != null) {
    initStudioLeadership(s);
    const company = s.companies?.[sub.companyIndex];
    const exec = studioExecutive(s, company);
    if (exec) {
      return {
        name: exec.name,
        skill: exec.skill || 82,
        age: exec.age || 52,
        experience: Math.max(8, (exec.age || 52) - 30),
        title: exec.title || "President, " + sub.name,
      };
    }
  }
  return {
    name: generatedIncumbentName(s, sub),
    skill: 80,
    age: 51,
    experience: 18,
    title: "President, " + sub.name,
  };
}

function makeIncumbentSeat(s, sub) {
  const inc = incumbentForSubsidiary(s, sub);
  const roleId = subsidiarySeatRole(sub.id);
  const market = EXTRA_ROLE_SPECS[SUBSIDIARY_PRESIDENT_ROLE].marketSalary;
  const seat = {
    id: "incumbent-" + sub.id,
    role: roleId,
    title: "President, " + sub.name,
    holderType: "hired",
    name: inc.name,
    skill: inc.skill,
    experience: inc.experience,
    age: inc.age,
    specialty: "Label Slate Leadership",
    formerStudio: sub.name,
    careerHistory: (inc.title || "President") + " at " + sub.name,
    baseSalary: Math.round(market * (0.92 + Math.max(0, (inc.skill || 80) - 75) * 0.012)),
    deferredComp: false,
    deferredAccrued: 0,
    signingBonus: 0,
    performanceBonusPct: 10,
    profitParticipationPct: 0,
    equityPct: 0,
    contractStart: s.week || 0,
    severanceMonths: 6,
    satisfaction: 84,
    effectiveness: 78,
    status: "Active",
    source: "incumbent",
    payroll: "opex",
    subsidiaryId: sub.id,
    retained: true,
  };
  computeExecEffectiveness(s, seat);
  return seat;
}

export function subsidiaryLeadershipRows(s) {
  const ex = initExecSuite(s);
  return activeOwnedSubsidiaries(s).map((sub) => {
    const roleId = subsidiarySeatRole(sub.id);
    const seat = ex.subsidiarySeats?.[String(sub.id)] ?? ex.subsidiarySeats?.[sub.id] ?? null;
    return {
      subsidiaryId: sub.id,
      name: sub.name,
      kind: sub.kind || "Subsidiary",
      roleId,
      label: "President, " + sub.name,
      seat,
      acquired: acquiredSubsidiary(sub),
    };
  });
}

export function reconcileSubsidiaryLeadership(s, pay = null) {
  if (!s) return;
  if (!s.execSuite) {
    initExecSuite(s);
    return;
  }
  const ex = s.execSuite;
  ex.subsidiarySeats ??= {};
  const active = activeOwnedSubsidiaries(s);
  const activeIds = new Set(active.map((sub) => String(sub.id)));

  for (const sub of active) {
    const key = String(sub.id);
    if (!(key in ex.subsidiarySeats)) {
      ex.subsidiarySeats[key] = acquiredSubsidiary(sub) ? makeIncumbentSeat(s, sub) : null;
      if (ex.subsidiarySeats[key]) {
        ex.history = Array.isArray(ex.history) ? ex.history : [];
        ex.history.push({
          week: s.week || 0,
          type: "Retained",
          name: ex.subsidiarySeats[key].name,
          role: "President, " + sub.name,
        });
      }
    } else if (ex.subsidiarySeats[key]) {
      ex.subsidiarySeats[key].title = "President, " + sub.name;
      ex.subsidiarySeats[key].role = subsidiarySeatRole(sub.id);
      ex.subsidiarySeats[key].subsidiaryId = sub.id;
    }
  }

  for (const key of Object.keys(ex.subsidiarySeats)) {
    if (activeIds.has(String(key))) continue;
    const seat = ex.subsidiarySeats[key];
    const roleId = subsidiarySeatRole(key);
    const folded = (s.corporate?.subsidiaries || []).some(
      (sub) => sub && String(sub.id) === String(key) && (sub.foldedWeek != null || sub.mergedInto != null),
    );
    if (seat) {
      ex.history = Array.isArray(ex.history) ? ex.history : [];
      ex.history.push({
        week: s.week || 0,
        type: folded ? "Departed" : "Divested",
        name: seat.name,
        role: seat.title || "President, subsidiary",
      });
    }
    delete ex.subsidiarySeats[key];
    if (seat?.producerPresident) syncProducerPresidentTenures(s);
    if (ex.seats && roleId in ex.seats) delete ex.seats[roleId];
    ex.playerExtraRoles = (ex.playerExtraRoles || []).filter((r) => r !== roleId && r !== "sub:" + key);
  }
  for (const roleId of Object.keys(ex.seats || {})) {
    if (!isSubsidiarySeatRole(roleId)) continue;
    if (activeIds.has(String(subsidiaryIdFromRole(roleId)))) continue;
    delete ex.seats[roleId];
    ex.playerExtraRoles = (ex.playerExtraRoles || []).filter((r) => r !== roleId);
  }

  if (active.length > PORTFOLIO_SUBSIDIARY_THRESHOLD) {
    if (!(PORTFOLIO_PRESIDENT_ROLE in ex.seats)) ex.seats[PORTFOLIO_PRESIDENT_ROLE] = null;
  } else if (ex.seats[PORTFOLIO_PRESIDENT_ROLE]) {
    const seat = ex.seats[PORTFOLIO_PRESIDENT_ROLE];
    let severance = 0;
    if (pay && seat.holderType === "hired" && (seat.severanceMonths || 0) > 0 && (seat.baseSalary || 0) > 0) {
      severance = Math.max(1, Math.round((seat.baseSalary * seat.severanceMonths) / 12));
      pay(s, null, "Executive Severance · " + seat.name + " (" + PORTFOLIO_PRESIDENT_ROLE + ")", -severance, true);
    }
    ex.history = Array.isArray(ex.history) ? ex.history : [];
    ex.history.push({
      week: s.week || 0,
      type: "Portfolio Seat Closed",
      name: seat.name,
      role: PORTFOLIO_PRESIDENT_ROLE,
      severance,
    });
    news(s, seat.name + " stepped down as " + PORTFOLIO_PRESIDENT_ROLE + " as the subsidiary portfolio returned to " + active.length);
    ex.seats[PORTFOLIO_PRESIDENT_ROLE] = null;
    delete ex.seats[PORTFOLIO_PRESIDENT_ROLE];
    ex.playerExtraRoles = (ex.playerExtraRoles || []).filter((r) => r !== PORTFOLIO_PRESIDENT_ROLE);
  } else if (PORTFOLIO_PRESIDENT_ROLE in (ex.seats || {})) {
    delete ex.seats[PORTFOLIO_PRESIDENT_ROLE];
  }
}
