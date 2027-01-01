import {
  DISTRIBUTION_ARM_KIND,
  FACILITIES_KIND,
  FILM_FINANCE_KIND,
  GAMING_KIND,
  HOME_ENTERTAINMENT_KIND,
  INTERNATIONAL_SALES_KIND,
  IP_ARM_KIND,
  MARKETING_AGENCY_KIND,
  MUSIC_LABEL_KIND,
  POST_HOUSE_KIND,
  TALENT_AGENCY_KIND,
  TECH_KIND,
  TV_STUDIO_KIND,
  VENUES_KIND,
} from "./operating-division-benefits.js";
import { MOONSHOT_FACILITY_TYPES } from "./moonshots.js";

const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

// Load units added by each active operating division. New kinds are one line each.
// recommendedStaff ≈ round(units * targetStaffPerLoad).
export const DIVISION_STAFFING_DEMAND = {
  [TECH_KIND]: { label: "Tech & R&D Division", rd: 1.5, tech_ops: 1.3 },
  [TV_STUDIO_KIND]: { label: "Television Studio", production: 1.2, marketing: 0.6 },
  [POST_HOUSE_KIND]: { label: "Post-Production & VFX House", production: 1.0, tech_ops: 0.8 },
  [DISTRIBUTION_ARM_KIND]: { label: "Distribution Arm", distribution: 1.6 },
  [IP_ARM_KIND]: { label: "IP & Licensing Arm", legal_compliance: 1.2, marketing: 0.8 },
  [VENUES_KIND]: { label: "Entertainment & Venues", marketing: 0.9, distribution: 0.8 },
  [FACILITIES_KIND]: { label: "Studio Facilities & Lots", tech_ops: 0.9, corporate_admin: 0.8 },
  [GAMING_KIND]: { label: "Interactive & Gaming", legal_compliance: 0.8, tech_ops: 0.9 },
  [MARKETING_AGENCY_KIND]: { label: "Marketing & Publicity Agency", marketing: 1.4, corporate_admin: 0.4 },
  [MUSIC_LABEL_KIND]: { label: "Music & Soundtrack Label", marketing: 0.8, legal_compliance: 0.5 },
  [HOME_ENTERTAINMENT_KIND]: { label: "Home Entertainment Division", distribution: 1.1, marketing: 0.5 },
  [INTERNATIONAL_SALES_KIND]: { label: "International Sales Agency", distribution: 1.2, legal_compliance: 0.4 },
  [TALENT_AGENCY_KIND]: { label: "Talent & Casting Agency", legal_compliance: 0.9, production: 0.5 },
  [FILM_FINANCE_KIND]: { label: "Film Finance Arm", finance_accounting: 1.3, legal_compliance: 0.5 },
};

export const FILM_LABEL_STAFFING_DEMAND = {
  label: "Film label",
  production: 0.7,
  marketing: 0.5,
};

export const ASSET_STAFFING_WEIGHTS = {
  moonshotFacility: { rd: 0.55, tech_ops: 0.7 },
  rdLab: { rd: 0.4, tech_ops: 0.45 },
  studioLot: { tech_ops: 0.4, corporate_admin: 0.3 },
  otherRealEstate: { tech_ops: 0.1 },
  unlockedTechExtra: { rd: 0.75, tech_ops: 0.22 },
  libraryTitle: { distribution: 0.04, legal_compliance: 0.025, marketing: 0.03 },
  ipLicense: { legal_compliance: 0.7, marketing: 0.25, distribution: 0.2 },
};

// Minimum load for non-suspended departments, keyed by lifecycle rank.
// Rank 0–1 stay near zero so a startup is not forced into a large payroll.
export const SCALE_FLOOR_BY_RANK = {
  0: {},
  1: {
    corporate_admin: 0.12,
    finance_accounting: 0.12,
    legal_compliance: 0.1,
    production: 0.1,
    marketing: 0.12,
    distribution: 0.1,
    hr: 0.08,
  },
  2: {
    corporate_admin: 0.28,
    finance_accounting: 0.26,
    legal_compliance: 0.24,
    production: 0.22,
    marketing: 0.3,
    rd: 0.16,
    tech_ops: 0.18,
    distribution: 0.26,
    streaming_ops: 0.08,
    hr: 0.18,
  },
  3: {
    corporate_admin: 0.5,
    finance_accounting: 0.46,
    legal_compliance: 0.42,
    production: 0.4,
    marketing: 0.55,
    rd: 0.32,
    tech_ops: 0.36,
    distribution: 0.48,
    streaming_ops: 0.16,
    hr: 0.32,
  },
  4: {
    corporate_admin: 0.85,
    finance_accounting: 0.75,
    legal_compliance: 0.7,
    production: 0.65,
    marketing: 0.9,
    rd: 0.5,
    tech_ops: 0.55,
    distribution: 0.8,
    streaming_ops: 0.28,
    hr: 0.5,
  },
};

export const DEMAND_SMOOTH_HALF_LIFE_DROP = 26;
export const DEMAND_SMOOTH_HALF_LIFE_RISE = 6;

const MOONSHOT_FACILITY_SET = new Set(MOONSHOT_FACILITY_TYPES);
const RD_LAB_TYPES = new Set(["virtual_production", "mocap_facility", "animation_studio", "vfx_facility"]);
const STUDIO_LOT_TYPES = new Set(["studio_lot", "hollywood_studios_lot", "backlot_ranch", "intl_campus"]);
const OFFICE_TIER_RANK = {
  garage: 0,
  shared: 1,
  small_office: 2,
  studio_hq: 3,
  campus_hq: 3,
  global_campus: 4,
  worldwide_hq: 4,
};

export function demandSmoothAlpha(halfLifeWeeks) {
  const h = Math.max(1, Number(halfLifeWeeks) || 1);
  return 1 - Math.pow(0.5, 1 / h);
}

export function studioScaleRank(s) {
  const stored = Number(s?.startup?.lifecycle?.highestStageRank);
  if (Number.isFinite(stored) && stored >= 0) return Math.max(0, Math.min(4, Math.round(stored)));
  const tier = s?.opex?.officeTier;
  if (tier && OFFICE_TIER_RANK[tier] != null) return OFFICE_TIER_RANK[tier];
  return 1;
}

function addSource(bucket, deptId, label, amount) {
  const n = Number(amount) || 0;
  if (n <= 0) return;
  if (!bucket[deptId]) bucket[deptId] = [];
  bucket[deptId].push({ label, amount: round1(n) });
}

function addWeighted(bucket, weights, label, count = 1) {
  const n = Math.max(0, Number(count) || 0);
  if (!n || !weights) return;
  for (const [deptId, per] of Object.entries(weights)) {
    if (deptId === "label") continue;
    addSource(bucket, deptId, label, per * n);
  }
}

function ownedOperationalAssets(s) {
  return (s?.realEstate?.assets || []).filter(
    (a) => a && a.ownership === "Owned" && a.status === "Operational",
  );
}

export function countLibraryTitles(s) {
  const films = Array.isArray(s?.films) ? s.films : [];
  const libraryFilms = films.filter((f) => f.stage === "Library").length;
  const acquired = Array.isArray(s?.corporate?.acquiredLibrary) ? s.corporate.acquiredLibrary.length : 0;
  return libraryFilms + acquired;
}

export function countActiveIpLicenses(s) {
  const week = s?.week || 0;
  let n = (s?.ipPortfolio?.contracts || []).filter((c) => c && c.status === "Active").length;
  for (const ip of s?.ipPortfolio?.entries || []) {
    for (const deal of ip?.licenses || []) {
      if (!deal || deal.active === false) continue;
      if (deal.endWeek != null && deal.endWeek <= week) continue;
      n += 1;
    }
  }
  return n;
}

export function collectBaselineDemandSources(s) {
  const sources = {};
  const divisionCounts = new Map();
  let filmLabels = 0;

  for (const sub of s?.corporate?.subsidiaries || []) {
    if (!sub || sub.active === false) continue;
    const kind = sub.kind;
    if (DIVISION_STAFFING_DEMAND[kind]) {
      divisionCounts.set(kind, (divisionCounts.get(kind) || 0) + 1);
      continue;
    }
    if (sub.canBeFilmLabel || sub.canBeTvLabel || (sub.canBeFilmLabel !== false && sub.canBeTvLabel !== false)) {
      filmLabels += 1;
    }
  }
  for (const [kind, count] of divisionCounts) {
    const division = DIVISION_STAFFING_DEMAND[kind];
    const label = count > 1 ? division.label + " ×" + count : division.label;
    addWeighted(sources, division, label, count);
  }
  if (filmLabels) {
    const label = filmLabels > 1 ? "Film labels ×" + filmLabels : FILM_LABEL_STAFFING_DEMAND.label;
    addWeighted(sources, FILM_LABEL_STAFFING_DEMAND, label, filmLabels);
  }

  const assets = ownedOperationalAssets(s);
  let moonshots = 0;
  let labs = 0;
  let lots = 0;
  let other = 0;
  for (const asset of assets) {
    if (MOONSHOT_FACILITY_SET.has(asset.type)) moonshots += 1;
    else if (RD_LAB_TYPES.has(asset.type)) labs += 1;
    else if (STUDIO_LOT_TYPES.has(asset.type)) lots += 1;
    else other += 1;
  }
  if (moonshots) addWeighted(sources, ASSET_STAFFING_WEIGHTS.moonshotFacility, "Moonshot facilities", moonshots);
  if (labs) addWeighted(sources, ASSET_STAFFING_WEIGHTS.rdLab, "R&D labs", labs);
  if (lots) addWeighted(sources, ASSET_STAFFING_WEIGHTS.studioLot, "Studio lots", lots);
  if (other) addWeighted(sources, ASSET_STAFFING_WEIGHTS.otherRealEstate, "Studio real estate", other);

  const unlockedTechs = Object.values(s?.novux?.techs || {}).filter((t) => t?.unlocked).length;
  const extraTechs = Math.max(0, unlockedTechs - 1);
  if (extraTechs) {
    const weighed = Math.min(8, extraTechs) + Math.max(0, extraTechs - 8) * 0.35;
    addWeighted(sources, ASSET_STAFFING_WEIGHTS.unlockedTechExtra, "Unlocked tech", weighed);
  }

  const library = countLibraryTitles(s);
  if (library) addWeighted(sources, ASSET_STAFFING_WEIGHTS.libraryTitle, "Library", library);

  const ipLicenses = countActiveIpLicenses(s);
  if (ipLicenses) addWeighted(sources, ASSET_STAFFING_WEIGHTS.ipLicense, "IP licenses", ipLicenses);

  return sources;
}

export function scaleFloorForDepartment(s, deptId, suspended) {
  if (suspended) return 0;
  const rank = studioScaleRank(s);
  const table = SCALE_FLOOR_BY_RANK[rank] || SCALE_FLOOR_BY_RANK[1];
  return Math.max(0, Number(table[deptId]) || 0);
}

export function departmentIsSuspended(s, spec) {
  const op = s?.opex;
  if (!op) return false;
  const d = op.departments?.[spec.id];
  return Boolean(d?.suspended || (op.nonessentialSuspended && !spec.essential));
}

export function mergeDemandSources(baseSources, extraSources) {
  const out = {};
  for (const [deptId, rows] of Object.entries(baseSources || {})) {
    out[deptId] = rows.map((r) => ({ ...r }));
  }
  for (const [deptId, rows] of Object.entries(extraSources || {})) {
    if (!out[deptId]) out[deptId] = [];
    out[deptId].push(...rows.map((r) => ({ ...r })));
  }
  return out;
}

export function sumSources(rows) {
  return (rows || []).reduce((n, r) => n + (Number(r.amount) || 0), 0);
}

export function ensureSmoothedDemandState(s) {
  if (!s.opex) return null;
  if (!s.opex.smoothedDemand || typeof s.opex.smoothedDemand !== "object") {
    s.opex.smoothedDemand = { week: null, units: {} };
  }
  if (!s.opex.smoothedDemand.units || typeof s.opex.smoothedDemand.units !== "object") {
    s.opex.smoothedDemand.units = {};
  }
  return s.opex.smoothedDemand;
}

export function initializeSmoothedDemand(s, currentByDept) {
  const state = ensureSmoothedDemandState(s);
  if (!state) return {};
  for (const [deptId, units] of Object.entries(currentByDept || {})) {
    const current = Math.max(0, Number(units) || 0);
    if (typeof state.units[deptId] !== "number" || !Number.isFinite(state.units[deptId])) {
      state.units[deptId] = round1(current);
    } else if (current > state.units[deptId]) {
      // Rises apply immediately so a new shoot or division is staffed at once.
      state.units[deptId] = round1(current);
    }
  }
  return state.units;
}

export function stepSmoothedDemand(prev, current) {
  const from = Math.max(0, Number(prev) || 0);
  const to = Math.max(0, Number(current) || 0);
  if (to >= from) return round1(to);
  const alpha = demandSmoothAlpha(DEMAND_SMOOTH_HALF_LIFE_DROP);
  return round1(from + (to - from) * alpha);
}

export function updateSmoothedDepartmentDemand(s, currentByDept) {
  const state = ensureSmoothedDemandState(s);
  if (!state) return {};
  const week = s.week || 0;
  initializeSmoothedDemand(s, currentByDept);
  if (state.week === week) return state.units;
  if (state.week == null) {
    state.week = week;
    return state.units;
  }
  for (const [deptId, current] of Object.entries(currentByDept || {})) {
    state.units[deptId] = stepSmoothedDemand(state.units[deptId], current);
  }
  state.week = week;
  return state.units;
}
