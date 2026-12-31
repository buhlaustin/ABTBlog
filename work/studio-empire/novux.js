import { check, clamp, news, sum } from "./world.js";
import { departmentOperationalEffects } from "./staffing.js";
import { settlePresidentReReleaseBackend } from "./president-comp.js";
import { CINEMA_CHAINS, availableExhibitors, findExhibitor } from "./distribution.js";
import {
  boostedExhibitorLicenseIncome,
  boostedTechLicenseIncome,
  researchSpeedMultiplier,
} from "./operating-division-benefits.js";
import {
  MOONSHOTS,
  isMoonshotTech,
  initMoonshots,
  moonshotProductionModifiers,
  moonshotProvenCount,
} from "./moonshots.js";

function novuxRoll(s, salt, max) {
  let h = ((s.seed || 1) ^ Math.imul((s.week || 0) + 7, 2246822519) ^ Math.imul(salt + 3, 2654435761)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 3266489917) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return max > 0 ? h % max : 0;
}

// Complete 26-Technology Novux R&D Suite (costs in $K, durations in weeks).
export const NOVUX_TECHS = [
  {
    id: "novux_sphere",
    name: "Novux Sphere",
    cost: 25000,
    duration: 52,
    ownedFromStart: true,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 650,
    capability: "Reduced filming costs and duration; flagship volumetric stage (Next-Gen R&D upgrade: $25M / 52 wks)",
    effects: { shootCostDisc: 0.12, shootWeekCut: 1, qualityBonus: 4 },
    nextGenEffects: { shootCostDisc: 0.22, shootWeekCut: 2, qualityBonus: 8 },
  },
  {
    id: "novux_render",
    name: "Novux Render",
    cost: 15000,
    duration: 36,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 420,
    capability: "Improved VFX efficiency",
    effects: { postCostDisc: 0.12, qualityBonus: 3 },
  },
  {
    id: "novux_audio",
    name: "Novux Audio",
    cost: 10000,
    duration: 26,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: true,
    baseLicenseFee: 320,
    capability: "Premium immersive audio",
    effects: { qualityBonus: 3, plfSynergy: 0.02 },
  },
  {
    id: "novux_vision",
    name: "NovuxVision",
    cost: 75000,
    duration: 78,
    licensable: true,
    isFormat: true,
    licenseScope: "film",
    exhibitorLicensable: true,
    formatName: "NovuxVision",
    baseLicenseFee: 3200,
    royaltyRate: 0.045,
    capability: "Premium large-format (IMAX/Infinity Vision style) ticket revenue and rival format licensing",
    effects: { plfLift: 0.16 },
  },
  {
    id: "novux_ai",
    name: "Novux AI",
    cost: 50000,
    duration: 52,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 900,
    capability: "Production efficiency across scheduling, post, and asset pipelines",
    effects: { shootCostDisc: 0.1, shootWeekCut: 1, postCostDisc: 0.12 },
  },
  {
    id: "novux_capture",
    name: "Novux Capture",
    cost: 20000,
    duration: 40,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 480,
    capability: "Advanced motion capture",
    effects: { qualityBonus: 4, genres: ["Action", "Sci-Fi", "Fantasy", "Superhero", "Animation"] },
  },
  {
    id: "novux_animate",
    name: "Novux Animate",
    cost: 35000,
    duration: 52,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 700,
    capability: "Proprietary animation engine, lower animation production costs",
    effects: { animCostDisc: 0.22, qualityBonus: 5, genres: ["Animation", "Family"] },
  },
  {
    id: "novux_stream",
    name: "Novux Stream",
    cost: 40000,
    duration: 52,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 780,
    capability: "Streaming infrastructure, reduced platform operating costs",
    effects: { streamOpexDisc: 0.25, streamRevLift: 0.1 },
  },
  {
    id: "novux_pulse",
    name: "Novux Pulse",
    cost: 15000,
    duration: 26,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 400,
    capability: "Audience analytics, improved box office forecasting and marketing targeting",
    effects: { forecastPrecision: 0.35, marketingLift: 0.08 },
  },
  {
    id: "novux_lens",
    name: "Novux Lens",
    cost: 30000,
    duration: 40,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 580,
    capability: "Proprietary digital cinema cameras, improved cinematography",
    effects: { qualityBonus: 5 },
  },
  {
    id: "novux_world",
    name: "Novux World",
    cost: 60000,
    duration: 78,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 1100,
    capability: "Persistent digital environments reusable across films and franchises",
    effects: { franchiseCostDisc: 0.15, qualityBonus: 4 },
  },
  {
    id: "novux_crowd",
    name: "Novux Crowd",
    cost: 20000,
    duration: 36,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 460,
    capability: "Digital extras and large-scale battle simulation",
    effects: { shootCostDisc: 0.06, qualityBonus: 3, genres: ["Action", "War", "Fantasy", "Sci-Fi", "Superhero"] },
  },
  {
    id: "novux_restore",
    name: "Novux Restore",
    cost: 12000,
    duration: 26,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 340,
    capability: "Film restoration and remastering for theatrical re-releases",
    effects: { reReleaseBoost: 0.25, reReleaseCostDisc: 0.4 },
  },
  {
    id: "novux_sync",
    name: "Novux Sync",
    cost: 15000,
    duration: 32,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 420,
    capability: "Automated dubbing and localization, improved international reach",
    effects: { intlReachBoost: 0.14 },
  },
  {
    id: "novux_vault",
    name: "Novux Vault",
    cost: 10000,
    duration: 26,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    capability: "Digital asset management and reduced archival costs",
    effects: { vaultCostDisc: 0.6 },
  },
  {
    id: "novux_immersion",
    name: "Novux Immersion",
    cost: 100000,
    duration: 104,
    licensable: true,
    isFormat: true,
    licenseScope: "exhibitor",
    studioLicensable: false,
    exhibitorLicensable: true,
    formatName: "Novux Immersion",
    baseLicenseFee: 4200,
    royaltyRate: 0.05,
    capability: "Immersive entertainment experiences and next-generation exhibition",
    effects: { immersionLift: 0.12 },
  },
  {
    id: "novux_vr",
    name: "Novux VR",
    cost: 45000,
    duration: 52,
    licensable: true,
    isFormat: true,
    licenseScope: "film",
    exhibitorLicensable: true,
    formatName: "Novux VR",
    baseLicenseFee: 1900,
    royaltyRate: 0.035,
    capability: "VR movie theater distribution channel and rival studio format licensing",
    effects: { vrLift: 0.11 },
  },
  {
    id: "previs_lab",
    name: "Previs Lab",
    cost: 12000,
    duration: 26,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 320,
    capability: "Full 3D previsualization: writing and prep finish 1 week sooner, and shoots face fewer costly overruns",
    effects: { preWeekCut: 1, overrunRiskCut: 0.1, overrunCostCut: 0.18 },
  },
  {
    id: "digital_deaging",
    name: "Digital De-Aging",
    cost: 40000,
    duration: 52,
    licensable: true,
    licenseScope: "film",
    exhibitorLicensable: false,
    baseLicenseFee: 1100,
    capability: "Older stars can play younger selves on period pieces, sequels, and legacy franchise films, with a craft bonus and easier casting fit",
    effects: { qualityBonus: 4, deagingFitBonus: 3 },
  },
  {
    id: "creature_shop",
    name: "Creature Shop",
    cost: 18000,
    duration: 30,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    capability: "Practical effects and animatronics workshop for Horror, Fantasy, and Sci-Fi, with lower shoot costs on those films",
    effects: { qualityBonus: 3, shootCostDisc: 0.05, genres: ["Horror", "Fantasy", "Sci-Fi"] },
  },
  {
    id: "motion_control",
    name: "Motion-Control Rigs",
    cost: 15000,
    duration: 26,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    capability: "Robotic camera and stunt rigs: stronger Action craft, plus lower completion-bond and production-insurance costs",
    effects: { qualityBonus: 3, genres: ["Action"], completionBondDisc: 0.15, insuranceDisc: 0.12 },
  },
  {
    id: "forensic_watermark",
    name: "Forensic Watermarking",
    cost: 8000,
    duration: 16,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: true,
    baseLicenseFee: 240,
    capability: "Anti-piracy tagging that raises home entertainment and streaming revenue after release",
    effects: { streamRevLift: 0.04, homeRevLift: 0.05 },
  },
  {
    id: "biometric_screenings",
    name: "Biometric Test Screenings",
    cost: 10000,
    duration: 20,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 300,
    capability: "Tighter opening forecasts and better-targeted reshoots that cost less and lift the cut more",
    effects: { forecastPrecision: 0.22, reshootCostDisc: 0.1, reshootQualityBonus: 1 },
  },
  {
    id: "cloud_dailies",
    name: "Cloud Dailies",
    cost: 14000,
    duration: 24,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 360,
    capability: "Remote dailies review: post-production finishes 1 week sooner, and large or multi-unit shoots cost a bit less",
    effects: { postWeekCut: 1, shootCostDisc: 0.04, largeProductionOnly: true },
  },
  {
    id: "green_stage",
    name: "Green Stage Power",
    cost: 20000,
    duration: 40,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    capability: "Cleaner stage power that lowers facility and stage upkeep, plus a one-time reputation lift when the system comes online",
    effects: { facilityUpkeepDisc: 0.08, reputationBoost: 2 },
  },
  {
    id: "accessibility_suite",
    name: "Accessibility Suite",
    cost: 6000,
    duration: 12,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: true,
    baseLicenseFee: 150,
    capability: "Captions, audio description, and accessible masters that widen international reach and streaming revenue",
    effects: { intlReachBoost: 0.06, streamRevLift: 0.04 },
  },
];

export const NOVUX_TECH_MAP = Object.fromEntries([...NOVUX_TECHS, ...MOONSHOTS].map((t) => [t.id, t]));
export const STUDIO_LICENSE_TECHS = [...NOVUX_TECHS, ...MOONSHOTS.filter((t) => t.licensable)];
export const ENTERPRISE_TERM_YEARS = [1, 2, 3, 5];
export const EXHIBITOR_TERM_YEARS = ENTERPRISE_TERM_YEARS;
export const FILM_LICENSE_TECH_IDS = NOVUX_TECHS.filter((t) => t.licenseScope === "film").map((t) => t.id);
export const ENTERPRISE_LICENSE_TECH_IDS = NOVUX_TECHS.filter((t) => t.licenseScope === "enterprise").map((t) => t.id);
export const EXHIBITOR_LICENSE_TECH_IDS = NOVUX_TECHS.filter((t) => t.exhibitorLicensable).map((t) => t.id);
export const EXHIBITOR_AUTO_CONTRACT_CAP = 12;
export const EXHIBITOR_CHAIN_TECH_CAP = 3;
export const EXHIBITOR_CHAIN_COOLDOWN_WEEKS = 16;

export function techLicenseScope(techId) {
  return NOVUX_TECH_MAP[techId]?.licenseScope || "enterprise";
}

export function isFilmLicenseTech(techId) {
  return techLicenseScope(techId) === "film";
}

export function isEnterpriseLicenseTech(techId) {
  return techLicenseScope(techId) === "enterprise";
}

export function isExhibitorLicenseTech(techId) {
  return Boolean(NOVUX_TECH_MAP[techId]?.exhibitorLicensable);
}

export function isStudioLicensableTech(techId) {
  const spec = NOVUX_TECH_MAP[techId];
  if (!spec || !spec.licensable) return false;
  if (spec.studioLicensable === false) return false;
  return spec.licenseScope === "film" || spec.licenseScope === "enterprise";
}

export function isExhibitorOnlyTech(techId) {
  return techLicenseScope(techId) === "exhibitor";
}

export const NOVUX_FORMATS = ["NovuxVision", "Novux VR", "Novux Immersion"];
export const THIRD_PARTY_FORMATS = ["IMAX", "Dolby Cinema", "3D", "4DX"];
export const PREMIUM_FORMATS = [...THIRD_PARTY_FORMATS, ...NOVUX_FORMATS];
export const STANDARD_THEATRICAL_FORMAT = "Standard 2D";

export const FORMAT_FIELD_NAMES = {
  IMAX: "format_imax",
  "Dolby Cinema": "format_dolby",
  "3D": "format_3d",
  "4DX": "format_4dx",
  NovuxVision: "format_novux_vision",
  "Novux VR": "format_novux_vr",
  "Novux Immersion": "format_novux_immersion",
};

export const FORMAT_CATALOG = {
  IMAX: {
    id: "IMAX",
    label: "IMAX",
    kind: "third-party",
    fromYear: 2002,
    raw: 0.12,
    spectacleScale: 0.8,
    masteringCost: 380,
    licenseShare: 0.12,
    screenKey: "guaranteedImaxScreens",
  },
  "Dolby Cinema": {
    id: "Dolby Cinema",
    label: "Dolby Cinema",
    kind: "third-party",
    fromYear: 2015,
    raw: 0.1,
    spectacleScale: 0.6,
    masteringCost: 320,
    licenseShare: 0.1,
    screenKey: "guaranteedDolbyScreens",
  },
  "3D": {
    id: "3D",
    label: "3D",
    kind: "third-party",
    fromYear: 2005,
    raw: 0.07,
    spectacleScale: 0.4,
    masteringCost: 160,
    licenseShare: 0.08,
    screenKey: "guaranteed3dScreens",
  },
  "4DX": {
    id: "4DX",
    label: "4DX",
    kind: "third-party",
    fromYear: 2009,
    raw: 0.06,
    spectacleScale: 0.3,
    masteringCost: 140,
    licenseShare: 0.09,
    screenKey: "guaranteed4dxScreens",
  },
  NovuxVision: {
    id: "NovuxVision",
    label: "NovuxVision",
    kind: "novux",
    tech: "novux_vision",
    raw: 0.16,
    spectacleScale: 1,
    masteringCost: 450,
    licenseShare: 0,
    screenKey: "guaranteedNovuxVisionScreens",
    proprietarySynergy: true,
  },
  "Novux VR": {
    id: "Novux VR",
    label: "Novux VR",
    kind: "novux",
    tech: "novux_vr",
    raw: 0.11,
    spectacleScale: 0.5,
    masteringCost: 280,
    licenseShare: 0,
    screenKey: "guaranteedNovuxVrScreens",
  },
  "Novux Immersion": {
    id: "Novux Immersion",
    label: "Novux Immersion",
    kind: "novux",
    tech: "novux_immersion",
    raw: 0.13,
    spectacleScale: 0.7,
    masteringCost: 600,
    licenseShare: 0,
    screenKey: "guaranteedNovuxImmersionScreens",
  },
};

export function studioCalendarYear(s, week = s?.week) {
  return (s?.year || 2016) + Math.floor((week || 0) / 52);
}

export function formatCatalogEntry(fmt) {
  return FORMAT_CATALOG[fmt] || null;
}

export function isThirdPartyFormat(fmt) {
  return FORMAT_CATALOG[fmt]?.kind === "third-party";
}

export function isNovuxFormat(fmt) {
  return FORMAT_CATALOG[fmt]?.kind === "novux";
}

export function formatAvailability(s, fmt, week = s?.week) {
  const spec = FORMAT_CATALOG[fmt];
  if (!spec) return { available: false, reason: "Unknown format" };
  if (spec.kind === "novux") {
    const unlocked = Boolean(initNovux(s).techs[spec.tech]?.unlocked);
    return {
      available: unlocked,
      locked: !unlocked,
      reason: unlocked ? "" : "Unlock " + spec.label + " in Research & Development",
      kind: spec.kind,
    };
  }
  const year = studioCalendarYear(s, week);
  const available = year >= spec.fromYear;
  return {
    available,
    locked: !available,
    reason: available ? "" : spec.label + " screens open in " + spec.fromYear,
    kind: spec.kind,
    fromYear: spec.fromYear,
  };
}

export function isFormatAvailable(s, fmt, week = s?.week) {
  return formatAvailability(s, fmt, week).available;
}

export function availableReleaseFormats(s, week = s?.week) {
  return PREMIUM_FORMATS.filter((fmt) => isFormatAvailable(s, fmt, week));
}

export function collectReleaseFormats(d = {}) {
  if (Array.isArray(d.releaseFormats)) return d.releaseFormats.filter((fmt) => PREMIUM_FORMATS.includes(fmt));
  if (Array.isArray(d.formats)) return d.formats.filter((fmt) => PREMIUM_FORMATS.includes(fmt));
  const named = PREMIUM_FORMATS.filter((fmt) => {
    const key = FORMAT_FIELD_NAMES[fmt];
    return d[key] === true || d[key] === "on" || d[key] === "1" || d[key] === 1 || d[fmt];
  });
  const indexed = PREMIUM_FORMATS.filter((_, i) => d["fmt_" + i]);
  return [...new Set([...named, ...indexed])];
}

export const RERELEASE_EDITIONS = [
  { id: "Standard", label: "Standard Theatrical Re-Release", lift: 1.0, masteringCost: 120 },
  { id: "Anniversary", label: "Anniversary Edition", lift: 1.28, masteringCost: 220 },
  { id: "NovuxVision Remaster", label: "NovuxVision PLF Remaster", lift: 1.45, masteringCost: 480, requiresTech: "novux_vision" },
  { id: "Director's Cut", label: "Director's Cut / Extended Edition", lift: 1.32, masteringCost: 350 },
  { id: "Novux VR", label: "Novux VR Theater Event", lift: 1.22, masteringCost: 300, requiresTech: "novux_vr" },
];

export function initNovux(s) {
  if (!s.novux) {
    const techs = {};
    for (const t of NOVUX_TECHS) {
      techs[t.id] = {
        id: t.id,
        unlocked: Boolean(t.ownedFromStart),
        level: t.ownedFromStart ? 1 : 0, // 1 = base unlocked; 2 = Next-Gen (for Novux Sphere)
        researching: false,
        weeksLeft: 0,
        totalWeeks: t.duration,
        unlockedWeek: t.ownedFromStart ? 0 : null,
      };
    }
    s.novux = {
      techs,
      sphereProvenFilms: 0,
      sphereCredibility: 0, // 0..100 — starts at 0 so NO week-1 licensing payout!
      licenses: [], // Active & completed rival studio tech/format licenses
      enterpriseContracts: [],
      exhibitorContracts: [],
      pendingOffers: [],
      totalLicensingRevenue: 0,
      totalExhibitorLicensingRevenue: 0,
      nextLicenseId: 1,
      nextEnterpriseId: 1,
      nextExhibitorId: 1,
      autoLicensing: false,
      autoLicensingDefaultOffMigrated: true,
      autoLicensingByStudio: {},
      exhibitorCooldownUntil: {},
    };
  }
  const n = s.novux;
  if (!n.techs) n.techs = {};
  for (const t of NOVUX_TECHS) {
    if (!n.techs[t.id]) {
      n.techs[t.id] = {
        id: t.id,
        unlocked: Boolean(t.ownedFromStart),
        level: t.ownedFromStart ? 1 : 0,
        researching: false,
        weeksLeft: 0,
        totalWeeks: t.duration,
        unlockedWeek: t.ownedFromStart ? 0 : null,
      };
    }
  }
  if (typeof n.sphereProvenFilms !== "number") n.sphereProvenFilms = 0;
  if (typeof n.sphereCredibility !== "number") n.sphereCredibility = 0;
  if (!Array.isArray(n.licenses)) n.licenses = [];
  if (!Array.isArray(n.enterpriseContracts)) n.enterpriseContracts = [];
  if (!Array.isArray(n.exhibitorContracts)) n.exhibitorContracts = [];
  if (!Array.isArray(n.pendingOffers)) n.pendingOffers = [];
  if (typeof n.totalLicensingRevenue !== "number") n.totalLicensingRevenue = 0;
  if (typeof n.totalExhibitorLicensingRevenue !== "number") n.totalExhibitorLicensingRevenue = 0;
  if (typeof n.nextLicenseId !== "number") n.nextLicenseId = 1;
  if (typeof n.nextEnterpriseId !== "number") n.nextEnterpriseId = 1;
  if (typeof n.nextExhibitorId !== "number") n.nextExhibitorId = 1;
  // Existing saves stored autoLicensing:true only because that used to be the default.
  // Flip those once, then keep whatever the player chooses afterward.
  if (!n.autoLicensingDefaultOffMigrated) {
    n.autoLicensing = false;
    n.autoLicensingDefaultOffMigrated = true;
  }
  if (typeof n.autoLicensing !== "boolean") n.autoLicensing = false;
  if (!n.autoLicensingByStudio || typeof n.autoLicensingByStudio !== "object") n.autoLicensingByStudio = {};
  if (!n.exhibitorCooldownUntil || typeof n.exhibitorCooldownUntil !== "object") n.exhibitorCooldownUntil = {};
  initMoonshots(s);
  return n;
}

export function isTechUnlocked(s, techId) {
  return Boolean(initNovux(s).techs[techId]?.unlocked);
}

export function startResearch(s, techId, pay, availableCash) {
  const n = initNovux(s);
  const spec = NOVUX_TECH_MAP[techId];
  check(spec, "Unknown Novux technology");
  check(!isMoonshotTech(techId), "Moonshot research is funded from the Moonshots tab");
  const entry = n.techs[techId];
  check(!entry.researching, spec.name + " is already in R&D");
  if (techId === "novux_sphere") {
    check(entry.level < 2, "Novux Sphere Next-Gen is already unlocked");
  } else {
    check(!entry.unlocked, spec.name + " is already unlocked");
  }
  const rdCostDisc = departmentOperationalEffects(s).rdCostDiscount || 0;
  const cost = Math.max(1, Math.round(spec.cost * (1 - rdCostDisc)));
  if (!s.rules?.unlimited) {
    check(cost <= availableCash, "Insufficient available cash for " + spec.name + " R&D");
  } else if (cost > availableCash) {
    pay(s, null, "Sandbox capital", cost - availableCash);
  }
  entry.researching = true;
  entry.weeksLeft = spec.duration;
  entry.totalWeeks = spec.duration;
  pay(s, null, "Novux R&D · " + spec.name, -cost);
  news(s, s.studio + " launched " + spec.name + " R&D (" + spec.duration + " weeks)");
  return entry;
}

const DEAGING_PERIOD_GENRES = ["Historical Epic", "Biopic"];
const DEAGING_SEQUEL_KINDS = ["Sequel", "Prequel", "Spin-off", "Reboot", "Franchise Sequel"];
const HOME_ENTERTAINMENT_CHANNELS = ["Digital rental", "Digital purchase", "Physical media"];

export function isDeagingEligibleFilm(s, f = {}) {
  if (DEAGING_PERIOD_GENRES.includes(f.genre)) return true;
  if (DEAGING_SEQUEL_KINDS.includes(f.kind)) return true;
  const brands = Array.isArray(f.brands) ? f.brands : [];
  if (!brands.length) return false;
  return (s?.films || []).some(
    (x) =>
      x !== f &&
      x.stage === "Library" &&
      Array.isArray(x.brands) &&
      x.brands.some((b) => brands.includes(b)),
  );
}

export function isLargeOrMultiUnitProduction(f = {}) {
  return Boolean(f.series) || (f.episodes || 0) > 1 || (f.budget || f.target || 0) >= 10000;
}

export function isHomeEntertainmentChannel(channel) {
  return HOME_ENTERTAINMENT_CHANNELS.includes(channel);
}

export function completionBondFee(s, budget) {
  const base = Math.max(8, Math.round((Number(budget) || 0) * 0.012));
  const disc = novuxProductionModifiers(s).completionBondDisc || 0;
  return Math.max(1, Math.round(base * (1 - disc)));
}

// Compute production/post/international bonuses from unlocked Novux technologies.
export function novuxProductionModifiers(s, f = {}) {
  const n = initNovux(s);
  const genre = f.genre || "";
  const isFranchise = Array.isArray(f.brands) && f.brands.length > 0;

  let shootCostDisc = 0;
  let shootWeekCut = 0;
  let postCostDisc = 0;
  let qualityBonus = 0;
  let intlReachBoost = 0;
  let marketingLift = 0;
  let forecastPrecision = 0;
  let streamOpexDisc = 0;
  let vaultCostDisc = 0;
  let streamRevLift = 0;
  let homeRevLift = 0;
  let theatricalLift = 0;
  let preWeekCut = 0;
  let postWeekCut = 0;
  let overrunRiskCut = 0;
  let overrunCostCut = 0;
  let reshootCostDisc = 0;
  let reshootQualityBonus = 0;
  let facilityUpkeepDisc = 0;
  let insuranceDisc = 0;
  let completionBondDisc = 0;
  let deagingFitBonus = 0;

  const sphere = n.techs.novux_sphere;
  if (sphere?.unlocked) {
    const fx = sphere.level >= 2 ? NOVUX_TECH_MAP.novux_sphere.nextGenEffects : NOVUX_TECH_MAP.novux_sphere.effects;
    shootCostDisc += fx.shootCostDisc;
    shootWeekCut += fx.shootWeekCut;
    qualityBonus += fx.qualityBonus;
  }
  if (n.techs.novux_render?.unlocked) {
    postCostDisc += 0.12;
    qualityBonus += 3;
  }
  if (n.techs.novux_audio?.unlocked) qualityBonus += 3;
  if (n.techs.novux_ai?.unlocked) {
    shootCostDisc += 0.1;
    shootWeekCut += 1;
    postCostDisc += 0.12;
  }
  if (n.techs.novux_capture?.unlocked && ["Action", "Sci-Fi", "Fantasy", "Superhero", "Animation"].includes(genre)) {
    qualityBonus += 4;
  }
  if (n.techs.novux_animate?.unlocked && ["Animation", "Family"].includes(genre)) {
    shootCostDisc += 0.22;
    qualityBonus += 5;
  }
  if (n.techs.novux_stream?.unlocked) streamOpexDisc += 0.25;
  if (n.techs.novux_pulse?.unlocked) {
    forecastPrecision += 0.35;
    marketingLift += 0.08;
  }
  if (n.techs.novux_lens?.unlocked) qualityBonus += 5;
  if (n.techs.novux_world?.unlocked && isFranchise) {
    shootCostDisc += 0.15;
    qualityBonus += 4;
  }
  if (n.techs.novux_crowd?.unlocked && ["Action", "War", "Fantasy", "Sci-Fi", "Superhero"].includes(genre)) {
    shootCostDisc += 0.06;
    qualityBonus += 3;
  }
  if (n.techs.novux_sync?.unlocked) intlReachBoost += 0.14;
  if (n.techs.novux_vault?.unlocked) vaultCostDisc += 0.6;
  if (n.techs.novux_stream?.unlocked) streamRevLift += 0.1;
  if (n.techs.previs_lab?.unlocked) {
    preWeekCut += 1;
    overrunRiskCut += 0.1;
    overrunCostCut += 0.18;
  }
  if (n.techs.digital_deaging?.unlocked && isDeagingEligibleFilm(s, f)) {
    qualityBonus += 4;
    deagingFitBonus += 3;
  }
  if (n.techs.creature_shop?.unlocked && ["Horror", "Fantasy", "Sci-Fi"].includes(genre)) {
    qualityBonus += 3;
    shootCostDisc += 0.05;
  }
  if (n.techs.motion_control?.unlocked) {
    if (genre === "Action") qualityBonus += 3;
    completionBondDisc += 0.15;
    insuranceDisc += 0.12;
  }
  if (n.techs.forensic_watermark?.unlocked) {
    streamRevLift += 0.04;
    homeRevLift += 0.05;
  }
  if (n.techs.biometric_screenings?.unlocked) {
    forecastPrecision += 0.22;
    reshootCostDisc += 0.1;
    reshootQualityBonus += 1;
  }
  if (n.techs.cloud_dailies?.unlocked) {
    postWeekCut += 1;
    if (isLargeOrMultiUnitProduction(f)) shootCostDisc += 0.04;
  }
  if (n.techs.green_stage?.unlocked) facilityUpkeepDisc += 0.08;
  if (n.techs.accessibility_suite?.unlocked) {
    intlReachBoost += 0.06;
    streamRevLift += 0.04;
  }

  const moon = moonshotProductionModifiers(s, f);
  shootCostDisc += moon.shootCostDisc || 0;
  shootWeekCut += moon.shootWeekCut || 0;
  postCostDisc += moon.postCostDisc || 0;
  postWeekCut += moon.postWeekCut || 0;
  qualityBonus += moon.qualityBonus || 0;
  intlReachBoost += moon.intlReachBoost || 0;
  forecastPrecision += moon.forecastPrecision || 0;
  streamRevLift += moon.streamRevLift || 0;
  homeRevLift += moon.homeRevLift || 0;
  marketingLift += moon.marketingLift || 0;
  theatricalLift += moon.theatricalLift || 0;
  facilityUpkeepDisc += moon.facilityUpkeepDisc || 0;

  return {
    shootCostDisc: Math.min(0.45, Math.round(shootCostDisc * 1000) / 1000),
    shootWeekCut: Math.min(4, shootWeekCut),
    postCostDisc: Math.min(0.4, Math.round(postCostDisc * 1000) / 1000),
    qualityBonus: Math.min(20, qualityBonus),
    intlReachBoost: Math.min(0.32, Math.round(intlReachBoost * 1000) / 1000),
    marketingLift: Math.min(0.15, Math.round(marketingLift * 1000) / 1000),
    forecastPrecision: Math.min(0.78, forecastPrecision),
    streamOpexDisc,
    vaultCostDisc,
    streamRevLift: Math.min(0.28, Math.round(streamRevLift * 1000) / 1000),
    homeRevLift: Math.min(0.16, Math.round(homeRevLift * 1000) / 1000),
    theatricalLift: Math.min(0.16, Math.round(theatricalLift * 1000) / 1000),
    preWeekCut: Math.min(2, preWeekCut),
    postWeekCut: Math.min(2, postWeekCut),
    overrunRiskCut: Math.min(0.25, Math.round(overrunRiskCut * 1000) / 1000),
    overrunCostCut: Math.min(0.3, Math.round(overrunCostCut * 1000) / 1000),
    reshootCostDisc: Math.min(0.25, Math.round(reshootCostDisc * 1000) / 1000),
    reshootQualityBonus: Math.min(3, reshootQualityBonus),
    facilityUpkeepDisc: Math.min(0.2, Math.round(facilityUpkeepDisc * 1000) / 1000),
    insuranceDisc: Math.min(0.25, Math.round(insuranceDisc * 1000) / 1000),
    completionBondDisc: Math.min(0.3, Math.round(completionBondDisc * 1000) / 1000),
    deagingFitBonus: Math.min(6, deagingFitBonus),
  };
}

// Multi-Format Release Realistic Cannibalization Math:
// Combining Wide + NovuxVision + Novux VR yields realistic premium lift (+18% to +33%,
// e.g. $200M -> ~$245M-$265M), NEVER linear multiplication ($600M).
export function calculateMultiFormatLift(s, baseStrategy, formatsInput = [], genre = "") {
  const n = initNovux(s);
  const formats = [...new Set((formatsInput || []).filter((fmt) => PREMIUM_FORMATS.includes(fmt)))];
  const validFormats = formats.filter((fmt) => isFormatAvailable(s, fmt));

  if (!validFormats.length || baseStrategy === "Streaming") {
    return {
      multiplier: 1,
      formats: [],
      masteringCost: 0,
      breakdown: [],
      thirdPartyLicenseShare: 0,
    };
  }

  const spectacleGenres = ["Action", "Sci-Fi", "Superhero", "Fantasy", "Adventure", "Animation", "Horror"];
  const spectacleBonus = spectacleGenres.includes(genre) ? 0.025 : 0;
  const audioSynergy = n.techs.novux_audio?.unlocked ? 0.015 : 0;
  const sphereSynergy = n.techs.novux_sphere?.unlocked ? 0.015 : 0;

  // Individual gross incremental lifts before cannibalization overlap.
  // NovuxVision keeps its original proprietary synergy; third-party PLF uses catalog lifts.
  const rawLifts = validFormats.map((fmt) => {
    const spec = FORMAT_CATALOG[fmt];
    if (fmt === "NovuxVision") {
      return { format: fmt, raw: 0.16 + spectacleBonus + audioSynergy + sphereSynergy, cost: 450 };
    }
    if (fmt === "Novux VR") {
      return { format: fmt, raw: 0.11 + spectacleBonus * 0.5, cost: 280 };
    }
    if (fmt === "Novux Immersion") {
      return { format: fmt, raw: 0.13 + spectacleBonus * 0.7, cost: 600 };
    }
    return {
      format: fmt,
      raw: spec.raw + spectacleBonus * (spec.spectacleScale || 0),
      cost: spec.masteringCost,
    };
  });

  // Sort strongest first, then apply realistic cannibalization decay
  rawLifts.sort((a, b) => b.raw - a.raw);
  const overlapWeights = [1.0, 0.62, 0.42, 0.3, 0.22, 0.16, 0.12];
  let totalLift = 0;
  const breakdown = rawLifts.map((item, idx) => {
    const netLift = Math.round(item.raw * (overlapWeights[idx] ?? 0.1) * 1000) / 1000;
    totalLift += netLift;
    const spec = FORMAT_CATALOG[item.format];
    return {
      format: item.format,
      netLift,
      masteringCost: item.cost,
      kind: spec?.kind || "third-party",
      licenseShare: spec?.licenseShare || 0,
    };
  });

  // Smooth diminishing-returns compression capped strictly at +36% (1.36x)
  const compressedLift = Math.min(0.36, Math.round((0.4 * Math.tanh(totalLift / 0.4)) * 1000) / 1000);
  const masteringCost = sum(breakdown, (b) => b.masteringCost);
  const netTotal = sum(breakdown, (b) => b.netLift) || 1;
  const thirdPartyLicenseShare =
    Math.round(
      breakdown.reduce((nShare, b) => nShare + (b.licenseShare || 0) * (b.netLift / netTotal), 0) * 1000,
    ) / 1000;

  return {
    multiplier: Math.round((1 + compressedLift) * 1000) / 1000,
    formats: validFormats,
    masteringCost,
    breakdown,
    thirdPartyLicenseShare,
  };
}

// Record a film released using Novux Sphere to organically build rival licensing credibility.
export function recordNovuxSphereProof(s, f) {
  const n = initNovux(s);
  if (!n.techs.novux_sphere?.unlocked) return;
  n.sphereProvenFilms += 1;
  const ww = (f.dom || 0) + (f.int || 0);
  const qualityGain = (f.quality || 60) >= 70 ? 18 : 10;
  const boGain = ww >= 100000 ? 16 : ww >= 30000 ? 10 : 5;
  n.sphereCredibility = clamp(n.sphereCredibility + qualityGain + boGain, 0, 100);
}

// Eligible rival studios can license unlocked Novux technologies / formats (e.g., Marvel licensing NovuxVision).
export function canLicenseTechToRivals(s, techId) {
  const n = initNovux(s);
  const spec = NOVUX_TECH_MAP[techId];
  if (!spec || !spec.licensable) return false;
  if (!isStudioLicensableTech(techId)) return false;
  if (!n.techs[techId]?.unlocked) return false;
  // Novux Sphere does NOT pay out immediately on Week 1 — must be proven first!
  if (techId === "novux_sphere") {
    return n.sphereProvenFilms >= 1 && n.sphereCredibility >= 20 && (s.week || 0) >= 4;
  }
  if (isMoonshotTech(techId)) {
    return moonshotProvenCount(s, techId) >= 1;
  }
  return true;
}

export function canLicenseTechToExhibitors(s, techId) {
  const n = initNovux(s);
  const spec = NOVUX_TECH_MAP[techId];
  if (!spec || !spec.exhibitorLicensable) return false;
  if (!n.techs[techId]?.unlocked) return false;
  if (isMoonshotTech(techId)) return moonshotProvenCount(s, techId) >= 1;
  return true;
}

export function rivalFilmGross(rf) {
  if (!rf) return 0;
  const actual = Math.max(0, (rf.dom || 0) + (rf.int || 0));
  if (actual > 0) return actual;
  return Math.max(0, Math.round((rf.power || 0) * 18));
}

export function partnerStudioFilms(s, companyIndex) {
  const idx = +companyIndex;
  const week = s.week || 0;
  return (s.competition || [])
    .filter((f) => f.company === idx && f.title && (f.release || 0) >= week - 52)
    .slice()
    .sort((a, b) => {
      const aUp = (a.release || 0) >= week ? 0 : 1;
      const bUp = (b.release || 0) >= week ? 0 : 1;
      if (aUp !== bUp) return aUp - bUp;
      return (a.release || 0) - (b.release || 0);
    });
}

export function partnerStudioScale(s, companyIndex) {
  const c = (s.companies || [])[+companyIndex] || {};
  const prestige = Number(c.prestige || c.reputation || 40);
  const capital = Number(c.capital || c.workingCapital || 0);
  const gross = Number(c.gross || 0);
  const scale = 0.72 + prestige / 140 + Math.min(0.35, capital / 500000) + Math.min(0.25, gross / 2000000);
  return Math.round(Math.min(1.95, Math.max(0.7, scale)) * 1000) / 1000;
}

function techTierBoost(spec) {
  if ((spec?.cost || 0) >= 50000) return 1.35;
  if ((spec?.cost || 0) >= 25000) return 1.15;
  return 1;
}

function licenseFeeBoosts(s, techId) {
  const n = initNovux(s);
  const levelBoost = techId === "novux_sphere" && n.techs.novux_sphere?.level >= 2 ? 1.5 : 1;
  const techLicBoost = departmentOperationalEffects(s).techLicenseBoost || 0;
  return { levelBoost, techLicBoost };
}

function resolveCompanyIndex(s, companyIndex) {
  const companies = s.companies || [];
  if (companyIndex != null && companyIndex !== "" && companies[+companyIndex]) return +companyIndex;
  const marvel = companies.findIndex((c) => /Marvel/i.test(c.label));
  return marvel >= 0 ? marvel : 0;
}

function slateExpectedGross(s, companyIndex) {
  const films = partnerStudioFilms(s, companyIndex);
  const upcoming = films.filter((f) => (f.release || 0) >= (s.week || 0));
  const pool = upcoming.length ? upcoming : films.slice(0, 4);
  if (pool.length) return pool.reduce((n, f) => n + rivalFilmGross(f), 0);
  const prestige = Number((s.companies || [])[companyIndex]?.prestige || 40);
  return Math.max(80000, Math.round(prestige * 4000));
}

function findPartnerFilm(s, companyIndex, filmId, filmTitle) {
  const films = partnerStudioFilms(s, companyIndex);
  if (filmId != null && filmId !== "" && filmId !== "slate" && filmId !== "custom") {
    const byId = films.find((f) => String(f.id) === String(filmId));
    if (byId) return byId;
  }
  if (filmTitle) {
    const byTitle = films.find((f) => f.title === filmTitle);
    if (byTitle) return byTitle;
  }
  return null;
}

export function quoteFilmLicense(s, { techId, companyIndex = null, filmId = "", filmTitle = "", expectedGross = null, slate = false, boosted = true } = {}) {
  const spec = NOVUX_TECH_MAP[techId];
  check(
    spec && spec.licensable && isFilmLicenseTech(techId),
    spec && isExhibitorOnlyTech(techId)
      ? spec.name + " is licensed to cinema chains, not rival studios"
      : "Select a film or format technology",
  );
  const targetIdx = resolveCompanyIndex(s, companyIndex);
  const partnerName = (s.companies || [])[targetIdx]?.label || "Competing Studio";
  const film = slate ? null : findPartnerFilm(s, targetIdx, filmId, filmTitle);
  const useSlate = slate || filmId === "slate" || (!film && !filmTitle);
  const gross =
    expectedGross != null && expectedGross !== "" && Number.isFinite(Number(expectedGross))
      ? Math.max(0, Number(expectedGross))
      : useSlate
        ? slateExpectedGross(s, targetIdx)
        : rivalFilmGross(film) || slateExpectedGross(s, targetIdx);
  const { levelBoost, techLicBoost } = licenseFeeBoosts(s, techId);
  const partner = partnerStudioScale(s, targetIdx);
  const upfrontFee = Math.round(spec.baseLicenseFee * levelBoost * (1 + techLicBoost) * (0.85 + partner * 0.15));
  const royaltyFee = spec.royaltyRate ? Math.round(Math.max(0, gross) * spec.royaltyRate) : 0;
  const shownUpfront = boosted ? boostedTechLicenseIncome(s, upfrontFee) : upfrontFee;
  const shownRoyalty = boosted ? boostedTechLicenseIncome(s, royaltyFee) : royaltyFee;
  return {
    scope: "film",
    techId,
    techName: spec.name,
    companyIndex: targetIdx,
    partnerName,
    filmId: film?.id ?? null,
    filmTitle: filmTitle || film?.title || partnerName + " Studio Slate",
    expectedGross: gross,
    upfrontFee: shownUpfront,
    royaltyFee: shownRoyalty,
    totalFee: shownUpfront + shownRoyalty,
    slate: useSlate,
  };
}

export function quoteEnterpriseLicense(s, { techId, companyIndex = null, termYears = 3, boosted = true } = {}) {
  const spec = NOVUX_TECH_MAP[techId];
  check(
    spec && spec.licensable && isEnterpriseLicenseTech(techId),
    spec && isExhibitorOnlyTech(techId)
      ? spec.name + " is licensed to cinema chains, not rival studios"
      : "Select a studio-wide enterprise technology",
  );
  const years = ENTERPRISE_TERM_YEARS.includes(+termYears) ? +termYears : 3;
  const targetIdx = resolveCompanyIndex(s, companyIndex);
  const partnerName = (s.companies || [])[targetIdx]?.label || "Competing Studio";
  const { levelBoost, techLicBoost } = licenseFeeBoosts(s, techId);
  const partner = partnerStudioScale(s, targetIdx);
  const feeBase = spec.baseLicenseFee * levelBoost * (1 + techLicBoost) * partner * techTierBoost(spec);
  const upfrontFee = Math.round(feeBase * (2.4 + years * 0.55));
  const annualFee = Math.round(feeBase * 1.55);
  const quarterlyFee = Math.max(1, Math.round(annualFee / 4));
  const shownUpfront = boosted ? boostedTechLicenseIncome(s, upfrontFee) : upfrontFee;
  const shownAnnual = boosted ? boostedTechLicenseIncome(s, annualFee) : annualFee;
  const shownQuarterly = boosted ? boostedTechLicenseIncome(s, quarterlyFee) : quarterlyFee;
  return {
    scope: "enterprise",
    techId,
    techName: spec.name,
    companyIndex: targetIdx,
    partnerName,
    termYears: years,
    termWeeks: years * 52,
    partnerScale: partner,
    upfrontFee: shownUpfront,
    annualFee: shownAnnual,
    quarterlyFee: shownQuarterly,
    contractValue: shownUpfront + shownAnnual * years,
    royaltyFee: 0,
    totalFee: shownUpfront,
  };
}

export function activeEnterpriseContracts(s) {
  return (initNovux(s).enterpriseContracts || []).filter((c) => c.status === "active" && (c.endWeek || 0) > (s.week || 0));
}

export function enterpriseAnnualRunRate(s) {
  return activeEnterpriseContracts(s).reduce((n, c) => n + boostedTechLicenseIncome(s, c.annualFee || 0), 0);
}

const EXHIBITOR_SCREEN_SHARE = {
  novux_immersion: 0.012,
  novux_vision: 0.022,
  novux_vr: 0.008,
  novux_audio: 0.07,
  forensic_watermark: 0.03,
  accessibility_suite: 0.025,
  hologram_premieres: 0.018,
  full_immersion_xr_venues: 0.02,
  haptic_cinema: 0.016,
  quantum_secure_distribution: 0.028,
};

export function exhibitorLicensedScreens(chain, techId) {
  const screens = Math.max(0, Number(chain?.screens) || 0);
  const share = EXHIBITOR_SCREEN_SHARE[techId] || 0.01;
  const reach = Math.max(0.65, Math.min(1.15, Number(chain?.reach) || 0.85));
  return Math.max(1, Math.round(screens * share * reach));
}

function bound(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function exhibitorScale(chain, licensedScreens) {
  const screenFactor = bound(licensedScreens / 48, 0.12, 2.2);
  const reach = bound(Number(chain?.reach) || 0.85, 0.65, 1.15);
  return Math.round(screenFactor * reach * 1000) / 1000;
}

// Custom counts above the default follow fee = defaultFee * (screens/default)^0.65.
export const EXHIBITOR_VOLUME_EXPONENT = 0.65;

export function lastExhibitorContractFor(s, exhibitorId, techId) {
  const list = (initNovux(s).exhibitorContracts || []).filter(
    (c) => c.exhibitorId === exhibitorId && c.techId === techId,
  );
  if (!list.length) return null;
  return list.reduce((best, c) => ((c.id || 0) >= (best.id || 0) ? c : best));
}

export function exhibitorScreenLimits(s, exhibitorId, techId) {
  const chain = typeof exhibitorId === "object" && exhibitorId ? exhibitorId : resolveExhibitor(s, exhibitorId);
  const defaultScreens = exhibitorLicensedScreens(chain, techId);
  const chainScreens = Math.max(1, Math.round(Number(chain?.screens) || 0) || defaultScreens);
  const last = lastExhibitorContractFor(s, chain.id, techId);
  const lastScreens = Math.max(0, Math.round(Number(last?.licensedScreens) || 0));
  const sandbox = s?.mode === "Sandbox";
  const careerFloor = Math.min(chainScreens, Math.max(defaultScreens, defaultScreens * 3));
  const progressed = lastScreens > 0 ? lastScreens * 3 : careerFloor;
  const maxScreens = sandbox ? chainScreens : Math.min(chainScreens, Math.max(careerFloor, progressed));
  const prefillScreens = Math.min(maxScreens, Math.max(1, lastScreens > 0 ? lastScreens : defaultScreens));
  return {
    exhibitorId: chain.id,
    techId,
    defaultScreens,
    chainScreens,
    lastScreens: lastScreens || null,
    minScreens: 1,
    maxScreens,
    prefillScreens,
    sandbox,
  };
}

function parseLicensedScreens(raw) {
  if (raw == null || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number(String(raw).trim());
  check(Number.isFinite(n) && Number.isInteger(n), "Enter a whole number of screens");
  return n;
}

function exhibitorFeeMultiplier(screens, defaultScreens) {
  if (screens === defaultScreens) return 1;
  if (screens < defaultScreens) return screens / defaultScreens;
  return Math.pow(screens / defaultScreens, EXHIBITOR_VOLUME_EXPONENT);
}

function exhibitorCustomFees(defaultQuote, screens, defaultScreens) {
  if (screens === defaultScreens) {
    return {
      upfrontFee: defaultQuote.upfrontFee,
      annualFee: defaultQuote.annualFee,
      quarterlyFee: defaultQuote.quarterlyFee,
    };
  }
  const mult = exhibitorFeeMultiplier(screens, defaultScreens);
  const upfrontFee = Math.max(1, Math.round(defaultQuote.upfrontFee * mult));
  const annualFee = Math.max(1, Math.round(defaultQuote.annualFee * mult));
  return {
    upfrontFee,
    annualFee,
    quarterlyFee: Math.max(1, Math.round(annualFee / 4)),
  };
}

function resolveExhibitor(s, exhibitorId) {
  const live = availableExhibitors(s);
  if (exhibitorId != null && exhibitorId !== "") {
    const found = findExhibitor(exhibitorId);
    check(found, "Select a cinema chain");
    check(
      live.some((c) => c.id === found.id),
      found.name + " is not operating yet",
    );
    return found;
  }
  return live[0] || CINEMA_CHAINS[0];
}

export function quoteExhibitorLicense(s, { techId, exhibitorId = null, termYears = 3, licensedScreens = null, boosted = true } = {}) {
  const spec = NOVUX_TECH_MAP[techId];
  check(spec && spec.exhibitorLicensable, "Select a theater technology cinema chains can license");
  const years = EXHIBITOR_TERM_YEARS.includes(+termYears) ? +termYears : 3;
  const chain = resolveExhibitor(s, exhibitorId);
  const defaultScreens = exhibitorLicensedScreens(chain, techId);
  const requested = parseLicensedScreens(licensedScreens);
  const limits = exhibitorScreenLimits(s, chain, techId);
  const screens = requested == null ? defaultScreens : requested;
  if (requested != null) {
    check(screens >= limits.minScreens, "License at least 1 screen");
    check(
      screens <= limits.maxScreens,
      "This deal can cover at most " + limits.maxScreens.toLocaleString("en-US") + " screens",
    );
    check(screens <= limits.chainScreens, chain.name + " only has " + limits.chainScreens.toLocaleString("en-US") + " screens");
  }
  const { techLicBoost } = licenseFeeBoosts(s, techId);
  const scale = exhibitorScale(chain, defaultScreens);
  const feeBase = spec.baseLicenseFee * (1 + techLicBoost) * scale * techTierBoost(spec);
  const defaultUpfront = Math.max(40, Math.round(feeBase * (0.9 + years * 0.22)));
  const defaultAnnual = Math.max(40, Math.round(feeBase * 0.72));
  const defaultQuarterly = Math.max(1, Math.round(defaultAnnual / 4));
  const fees =
    screens === defaultScreens
      ? { upfrontFee: defaultUpfront, annualFee: defaultAnnual, quarterlyFee: defaultQuarterly }
      : exhibitorCustomFees(
          { upfrontFee: defaultUpfront, annualFee: defaultAnnual, quarterlyFee: defaultQuarterly },
          screens,
          defaultScreens,
        );
  const { upfrontFee, annualFee, quarterlyFee } = fees;
  const shownUpfront = boosted ? boostedExhibitorLicenseIncome(s, upfrontFee) : upfrontFee;
  const shownAnnual = boosted ? boostedExhibitorLicenseIncome(s, annualFee) : annualFee;
  const shownQuarterly = boosted ? boostedExhibitorLicenseIncome(s, quarterlyFee) : quarterlyFee;
  return {
    scope: "exhibitor",
    partnerType: "exhibitor",
    techId,
    techName: spec.name,
    exhibitorId: chain.id,
    partnerName: chain.name,
    chainScreens: chain.screens,
    licensedScreens: screens,
    defaultScreens,
    minScreens: limits.minScreens,
    maxScreens: limits.maxScreens,
    termYears: years,
    termWeeks: years * 52,
    exhibitorScale: scale,
    upfrontFee: shownUpfront,
    annualFee: shownAnnual,
    quarterlyFee: shownQuarterly,
    annualFeePerScreen: screens > 0 ? shownAnnual / screens : shownAnnual,
    contractValue: shownUpfront + shownAnnual * years,
    royaltyFee: 0,
    totalFee: shownUpfront,
  };
}

export function activeExhibitorContracts(s) {
  return (initNovux(s).exhibitorContracts || []).filter((c) => c.status === "active" && (c.endWeek || 0) > (s.week || 0));
}

export function exhibitorAnnualRunRate(s) {
  return activeExhibitorContracts(s).reduce((n, c) => n + boostedExhibitorLicenseIncome(s, c.annualFee || 0), 0);
}

function activeExhibitorFor(n, techId, exhibitorId, week = 0) {
  return (n.exhibitorContracts || []).find(
    (c) =>
      c.techId === techId &&
      c.exhibitorId === exhibitorId &&
      c.status === "active" &&
      (c.endWeek || 0) > week,
  );
}

function creditExhibitorRevenue(s, n, pay, amount, label) {
  if (!amount) return;
  n.totalExhibitorLicensingRevenue = (n.totalExhibitorLicensingRevenue || 0) + amount;
  creditLicensingRevenue(s, n, pay, amount, label);
}

export function signExhibitorContract(
  s,
  { techId, exhibitorId = null, termYears = 3, autoRenew = true, licensedScreens = null } = {},
  pay,
) {
  const n = initNovux(s);
  const spec = NOVUX_TECH_MAP[techId];
  check(spec && spec.exhibitorLicensable, "Cinema chains only license theater and exhibition technologies");
  check(
    canLicenseTechToExhibitors(s, techId),
    isMoonshotTech(techId)
      ? "Use " + spec.name + " on at least one of your own films before licensing it to cinema chains"
      : "Unlock " + spec.name + " before licensing it to cinema chains",
  );
  const quote = quoteExhibitorLicense(s, { techId, exhibitorId, termYears, licensedScreens });
  const base = quoteExhibitorLicense(s, { techId, exhibitorId, termYears, licensedScreens, boosted: false });
  check(
    !activeExhibitorFor(n, techId, quote.exhibitorId, s.week || 0),
    quote.partnerName + " already holds an active " + spec.name + " theater license",
  );

  const contract = {
    id: n.nextExhibitorId++,
    scope: "exhibitor",
    partnerType: "exhibitor",
    techId,
    techName: spec.name,
    exhibitorId: quote.exhibitorId,
    partnerName: quote.partnerName,
    chainScreens: quote.chainScreens,
    licensedScreens: quote.licensedScreens,
    termYears: quote.termYears,
    startWeek: s.week || 0,
    endWeek: (s.week || 0) + quote.termWeeks,
    nextPaymentWeek: (s.week || 0) + 13,
    upfrontFee: base.upfrontFee,
    annualFee: base.annualFee,
    quarterlyFee: base.quarterlyFee,
    collected: quote.upfrontFee,
    autoRenew: autoRenew !== false,
    renewals: 0,
    status: "active",
    week: s.week || 0,
  };
  n.exhibitorContracts.push(contract);
  n.exhibitorCooldownUntil[quote.exhibitorId] = (s.week || 0) + EXHIBITOR_CHAIN_COOLDOWN_WEEKS;
  creditExhibitorRevenue(
    s,
    n,
    pay,
    quote.upfrontFee,
    "Novux exhibitor license · " + spec.name + " (" + quote.partnerName + ")",
  );
  news(
    s,
    quote.partnerName +
      " signed a " +
      quote.termYears +
      "-year " +
      spec.name +
      " theater license for " +
      quote.licensedScreens +
      " screens (+" +
      Math.round((quote.upfrontFee / 1000) * 10) / 10 +
      "M upfront, " +
      Math.round((quote.annualFee / 1000) * 10) / 10 +
      "M/year)",
  );
  return contract;
}

export function studioAutoLicensingEnabled(s, companyIndex) {
  const n = initNovux(s);
  if (n.autoLicensing !== true) return false;
  if (companyIndex == null || companyIndex === "") return true;
  return n.autoLicensingByStudio?.[companyIndex] !== false && n.autoLicensingByStudio?.[String(companyIndex)] !== false;
}

export function setNovuxAutoLicensing(s, enabled) {
  const n = initNovux(s);
  n.autoLicensing = Boolean(enabled);
  return n.autoLicensing;
}

export function setNovuxStudioAutoLicensing(s, companyIndex, enabled) {
  const n = initNovux(s);
  const idx = String(+companyIndex);
  n.autoLicensingByStudio[idx] = Boolean(enabled);
  return n.autoLicensingByStudio[idx];
}

function alreadyLicensedFilm(n, techId, companyIndex, film) {
  if (!film) return false;
  return (n.licenses || []).some(
    (l) =>
      l.techId === techId &&
      l.partnerCompany === companyIndex &&
      ((film.id != null && l.filmId === film.id) || l.filmTitle === film.title),
  );
}

function activeEnterpriseFor(n, techId, companyIndex) {
  return (n.enterpriseContracts || []).find(
    (c) => c.techId === techId && c.partnerCompany === companyIndex && c.status === "active",
  );
}

function creditLicensingRevenue(s, n, pay, amount, label) {
  if (!amount) return;
  n.totalLicensingRevenue += amount;
  pay(s, null, label, amount);
}

export function licenseTechToRival(
  s,
  { techId, companyIndex = null, filmTitle = "", filmId = "", expectedGross = null, slate = false, termYears = 3 } = {},
  pay,
) {
  const spec = NOVUX_TECH_MAP[techId];
  check(spec && spec.licensable, "This Novux technology is not externally licensable");
  check(
    !isExhibitorOnlyTech(techId),
    spec.name + " is licensed to cinema chains, not rival studios",
  );
  check(
    canLicenseTechToRivals(s, techId),
    techId === "novux_sphere"
      ? "Prove Novux Sphere on at least one released film before competing studios will license it"
      : isMoonshotTech(techId)
        ? "Use " + spec.name + " on at least one of your own films before licensing it"
        : "Unlock " + spec.name + " before licensing it to competing studios",
  );
  if (isEnterpriseLicenseTech(techId)) {
    return signEnterpriseContract(s, { techId, companyIndex, termYears }, pay);
  }

  const n = initNovux(s);
  const quote = quoteFilmLicense(s, { techId, companyIndex, filmId, filmTitle, expectedGross, slate });
  const film = findPartnerFilm(s, quote.companyIndex, filmId, filmTitle);
  check(!alreadyLicensedFilm(n, techId, quote.companyIndex, film), spec.name + " is already licensed for this film");

  const deal = {
    id: n.nextLicenseId++,
    scope: "film",
    techId,
    techName: spec.name,
    partnerCompany: quote.companyIndex,
    partnerName: quote.partnerName,
    filmId: quote.filmId,
    filmTitle: quote.filmTitle,
    week: s.week || 0,
    expectedGross: quote.expectedGross,
    upfrontFee: quote.upfrontFee,
    royaltyFee: quote.royaltyFee,
    totalFee: quote.totalFee,
  };
  n.licenses.push(deal);
  creditLicensingRevenue(s, n, pay, deal.totalFee, "Novux licensing · " + spec.name + " (" + quote.partnerName + ")");
  news(
    s,
    quote.partnerName +
      " licensed " +
      spec.name +
      " for " +
      deal.filmTitle +
      " (+" +
      Math.round((deal.totalFee / 1000) * 10) / 10 +
      "M)",
  );
  return deal;
}

export function signEnterpriseContract(s, { techId, companyIndex = null, termYears = 3, autoRenew = true } = {}, pay) {
  const n = initNovux(s);
  const spec = NOVUX_TECH_MAP[techId];
  check(spec && spec.licensable, "This Novux technology is not externally licensable");
  check(
    !isExhibitorOnlyTech(techId),
    spec.name + " is licensed to cinema chains, not rival studios",
  );
  check(isEnterpriseLicenseTech(techId), spec.name + " is licensed per film, not as a studio-wide contract");
  check(
    canLicenseTechToRivals(s, techId),
    techId === "novux_sphere"
      ? "Prove Novux Sphere on at least one released film before competing studios will license it"
      : isMoonshotTech(techId)
        ? "Use " + spec.name + " on at least one of your own films before licensing it"
        : "Unlock " + spec.name + " before licensing it to competing studios",
  );
  const quote = quoteEnterpriseLicense(s, { techId, companyIndex, termYears });
  const base = quoteEnterpriseLicense(s, { techId, companyIndex, termYears, boosted: false });
  check(
    !activeEnterpriseFor(n, techId, quote.companyIndex),
    quote.partnerName + " already holds an active " + spec.name + " studio license",
  );

  const contract = {
    id: n.nextEnterpriseId++,
    scope: "enterprise",
    techId,
    techName: spec.name,
    partnerCompany: quote.companyIndex,
    partnerName: quote.partnerName,
    termYears: quote.termYears,
    startWeek: s.week || 0,
    endWeek: (s.week || 0) + quote.termWeeks,
    nextPaymentWeek: (s.week || 0) + 13,
    upfrontFee: base.upfrontFee,
    annualFee: base.annualFee,
    quarterlyFee: base.quarterlyFee,
    collected: quote.upfrontFee,
    autoRenew: autoRenew !== false,
    renewals: 0,
    status: "active",
    week: s.week || 0,
  };
  n.enterpriseContracts.push(contract);
  creditLicensingRevenue(
    s,
    n,
    pay,
    quote.upfrontFee,
    "Novux enterprise license · " + spec.name + " (" + quote.partnerName + ")",
  );
  news(
    s,
    quote.partnerName +
      " signed a " +
      quote.termYears +
      "-year " +
      spec.name +
      " studio license (+" +
      Math.round((quote.upfrontFee / 1000) * 10) / 10 +
      "M upfront, " +
      Math.round((quote.annualFee / 1000) * 10) / 10 +
      "M/year)",
  );
  return contract;
}

function collectEnterpriseRevenue(s, n, pay) {
  for (const contract of n.enterpriseContracts || []) {
    if (contract.status !== "active") continue;
    while (
      contract.nextPaymentWeek <= (s.week || 0) &&
      contract.nextPaymentWeek < (contract.endWeek || 0)
    ) {
      const fee = boostedTechLicenseIncome(s, contract.quarterlyFee || Math.round((contract.annualFee || 0) / 4));
      contract.collected = (contract.collected || 0) + fee;
      contract.nextPaymentWeek += 13;
      creditLicensingRevenue(
        s,
        n,
        pay,
        fee,
        "Novux enterprise fee · " + contract.techName + " (" + contract.partnerName + ")",
      );
    }
  }
}

function renewOrExpireEnterprise(s, n, pay) {
  for (const contract of n.enterpriseContracts || []) {
    if (contract.status !== "active") continue;
    if ((s.week || 0) < (contract.endWeek || 0)) continue;
    const canRenew =
      contract.autoRenew !== false &&
      studioAutoLicensingEnabled(s, contract.partnerCompany) &&
      canLicenseTechToRivals(s, contract.techId);
    if (!canRenew) {
      contract.status = "expired";
      news(s, contract.partnerName + "'s " + contract.techName + " studio license expired");
      continue;
    }
    const quote = quoteEnterpriseLicense(s, {
      techId: contract.techId,
      companyIndex: contract.partnerCompany,
      termYears: contract.termYears,
    });
    const base = quoteEnterpriseLicense(s, {
      techId: contract.techId,
      companyIndex: contract.partnerCompany,
      termYears: contract.termYears,
      boosted: false,
    });
    const renewalFee = Math.round(quote.upfrontFee * 0.5);
    contract.startWeek = s.week || 0;
    contract.endWeek = (s.week || 0) + quote.termWeeks;
    contract.nextPaymentWeek = (s.week || 0) + 13;
    contract.upfrontFee = base.upfrontFee;
    contract.annualFee = base.annualFee;
    contract.quarterlyFee = base.quarterlyFee;
    contract.collected = (contract.collected || 0) + renewalFee;
    contract.renewals = (contract.renewals || 0) + 1;
    creditLicensingRevenue(
      s,
      n,
      pay,
      renewalFee,
      "Novux enterprise renewal · " + contract.techName + " (" + contract.partnerName + ")",
    );
    news(
      s,
      contract.partnerName +
        " renewed its " +
        contract.termYears +
        "-year " +
        contract.techName +
        " studio license",
    );
  }
}

function collectExhibitorRevenue(s, n, pay) {
  for (const contract of n.exhibitorContracts || []) {
    if (contract.status !== "active") continue;
    while (
      contract.nextPaymentWeek <= (s.week || 0) &&
      contract.nextPaymentWeek < (contract.endWeek || 0)
    ) {
      const fee = boostedExhibitorLicenseIncome(s, contract.quarterlyFee || Math.round((contract.annualFee || 0) / 4));
      contract.collected = (contract.collected || 0) + fee;
      contract.nextPaymentWeek += 13;
      creditExhibitorRevenue(
        s,
        n,
        pay,
        fee,
        "Novux exhibitor fee · " + contract.techName + " (" + contract.partnerName + ")",
      );
    }
  }
}

function renewOrExpireExhibitor(s, n, pay) {
  for (const contract of n.exhibitorContracts || []) {
    if (contract.status !== "active") continue;
    if ((s.week || 0) < (contract.endWeek || 0)) continue;
    const chainLive = availableExhibitors(s).some((c) => c.id === contract.exhibitorId);
    const canRenew =
      contract.autoRenew !== false &&
      n.autoLicensing === true &&
      chainLive &&
      canLicenseTechToExhibitors(s, contract.techId);
    if (!canRenew) {
      contract.status = "expired";
      news(s, contract.partnerName + "'s " + contract.techName + " theater license expired");
      continue;
    }
    const quote = quoteExhibitorLicense(s, {
      techId: contract.techId,
      exhibitorId: contract.exhibitorId,
      termYears: contract.termYears,
      licensedScreens: contract.licensedScreens || null,
    });
    const base = quoteExhibitorLicense(s, {
      techId: contract.techId,
      exhibitorId: contract.exhibitorId,
      termYears: contract.termYears,
      licensedScreens: contract.licensedScreens || null,
      boosted: false,
    });
    const renewalFee = Math.round(quote.upfrontFee * 0.45);
    contract.startWeek = s.week || 0;
    contract.endWeek = (s.week || 0) + quote.termWeeks;
    contract.nextPaymentWeek = (s.week || 0) + 13;
    contract.upfrontFee = base.upfrontFee;
    contract.annualFee = base.annualFee;
    contract.quarterlyFee = base.quarterlyFee;
    contract.licensedScreens = quote.licensedScreens;
    contract.chainScreens = quote.chainScreens;
    contract.collected = (contract.collected || 0) + renewalFee;
    contract.renewals = (contract.renewals || 0) + 1;
    creditExhibitorRevenue(
      s,
      n,
      pay,
      renewalFee,
      "Novux exhibitor renewal · " + contract.techName + " (" + contract.partnerName + ")",
    );
    news(
      s,
      contract.partnerName +
        " renewed its " +
        contract.termYears +
        "-year " +
        contract.techName +
        " theater license",
    );
  }
}

function autoLicenseFilmFormats(s, n, pay) {
  const formatTechs = STUDIO_LICENSE_TECHS.filter((t) => isFilmLicenseTech(t.id) && canLicenseTechToRivals(s, t.id));
  if (!formatTechs.length || !Array.isArray(s.competition)) return;
  const candidates = s.competition.filter((rf) => {
    if (!studioAutoLicensingEnabled(s, rf.company)) return false;
    const release = rf.release || 0;
    const inWindow = release === s.week || (release > s.week && release - s.week <= 6) || (release < s.week && s.week - release <= 2);
    if (!inWindow) return false;
    return rivalFilmGross(rf) >= 120000 || (rf.power || 0) >= 5000;
  });
  const ordered = candidates
    .slice()
    .sort((a, b) => novuxRoll(s, 70 + Math.abs(a.id || 0), 997) - novuxRoll(s, 70 + Math.abs(b.id || 0), 997));
  for (const [idx, rf] of ordered.slice(0, 3).entries()) {
    if (novuxRoll(s, 10 + idx, 100) >= 45) continue;
    const chosen = formatTechs[novuxRoll(s, 20 + idx, formatTechs.length)];
    if (alreadyLicensedFilm(n, chosen.id, rf.company, rf)) continue;
    licenseTechToRival(
      s,
      {
        techId: chosen.id,
        companyIndex: rf.company,
        filmId: rf.id,
        filmTitle: rf.title,
        expectedGross: rivalFilmGross(rf),
      },
      pay,
    );
  }
}

function studioEnterpriseCap(s, companyIndex) {
  const prestige = Number((s.companies || [])[companyIndex]?.prestige || 40);
  return prestige >= 70 ? 6 : 4;
}

function autoLicenseEnterprise(s, n, pay) {
  const prodTechs = STUDIO_LICENSE_TECHS.filter((t) => t.licensable && isEnterpriseLicenseTech(t.id) && canLicenseTechToRivals(s, t.id));
  if (!prodTechs.length || !(s.companies || []).length) return;
  if ((s.week || 0) <= 0 || (s.week || 0) % 8 !== 0) return;

  let signed = 0;
  const maxSignings = 3;
  for (let attempt = 0; attempt < 8 && signed < maxSignings; attempt++) {
    const chosen = prodTechs[novuxRoll(s, 30 + attempt, prodTechs.length)];
    const credibilityChance = chosen.id === "novux_sphere" ? Math.min(75, n.sphereCredibility) : 50;
    if (novuxRoll(s, 40 + attempt, 100) >= credibilityChance) continue;
    const idx = novuxRoll(s, 50 + attempt, s.companies.length);
    if (!studioAutoLicensingEnabled(s, idx)) continue;
    if (activeEnterpriseFor(n, chosen.id, idx)) continue;
    const held = activeEnterpriseContracts(s).filter((c) => c.partnerCompany === idx).length;
    if (held >= studioEnterpriseCap(s, idx)) continue;
    const termYears = ENTERPRISE_TERM_YEARS[1 + novuxRoll(s, 60 + attempt, 3)]; // 2, 3, or 5
    signEnterpriseContract(s, { techId: chosen.id, companyIndex: idx, termYears, autoRenew: true }, pay);
    signed += 1;
  }
}

function autoLicenseExhibitors(s, n, pay) {
  const techs = [...NOVUX_TECHS, ...MOONSHOTS].filter((t) => t.exhibitorLicensable && canLicenseTechToExhibitors(s, t.id));
  if (!techs.length) return;
  if ((s.week || 0) <= 0 || (s.week || 0) % 8 !== 0) return;
  const live = activeExhibitorContracts(s);
  if (live.length >= EXHIBITOR_AUTO_CONTRACT_CAP) return;

  const chains = availableExhibitors(s)
    .slice()
    .sort((a, b) => (b.screens || 0) - (a.screens || 0));
  if (!chains.length) return;

  const week = s.week || 0;
  const ranked = [];
  for (const chain of chains) {
    const held = live.filter((c) => c.exhibitorId === chain.id).length;
    if (held >= EXHIBITOR_CHAIN_TECH_CAP) continue;
    if ((n.exhibitorCooldownUntil?.[chain.id] || 0) > week) continue;
    for (const tech of techs) {
      if (activeExhibitorFor(n, tech.id, chain.id, week)) continue;
      ranked.push({ chain, tech, held });
    }
  }
  if (!ranked.length) return;

  // Prefer flagship Immersion installs at larger circuits, then other theater tech.
  ranked.sort((a, b) => {
    const aImm = a.tech.id === "novux_immersion" ? 0 : 1;
    const bImm = b.tech.id === "novux_immersion" ? 0 : 1;
    if (aImm !== bImm) return aImm - bImm;
    if (a.held !== b.held) return a.held - b.held;
    return (b.chain.screens || 0) - (a.chain.screens || 0);
  });

  const pick = ranked[novuxRoll(s, 80, Math.min(4, ranked.length))];
  if (!pick) return;
  const chance = pick.tech.id === "novux_immersion" ? 70 : 48;
  if (novuxRoll(s, 81, 100) >= chance) return;
  const termYears = EXHIBITOR_TERM_YEARS[1 + novuxRoll(s, 82, 3)];
  signExhibitorContract(
    s,
    { techId: pick.tech.id, exhibitorId: pick.chain.id, termYears, autoRenew: true },
    pay,
  );
}

export function novuxWeek(s, pay) {
  const n = initNovux(s);

  // 1. Advance active R&D tracks
  for (const t of NOVUX_TECHS) {
    const entry = n.techs[t.id];
    if (!entry?.researching) continue;
    const rdSpeed = (1 + (departmentOperationalEffects(s).rdSpeedBoost || 0)) * researchSpeedMultiplier(s);
    entry.progressCarry = (entry.progressCarry || 0) + rdSpeed;
    const step = Math.floor(entry.progressCarry);
    entry.progressCarry -= step;
    entry.weeksLeft = Math.max(0, (entry.weeksLeft || 1) - Math.max(1, step));
    if (entry.weeksLeft === 0) {
      entry.researching = false;
      entry.unlocked = true;
      entry.level = t.id === "novux_sphere" ? 2 : 1;
      entry.unlockedWeek = s.week;
      const repBoost = t.effects?.reputationBoost || 0;
      if (repBoost) s.rep = clamp((s.rep || 0) + repBoost);
      news(
        s,
        "Novux R&D breakthrough: " +
          t.name +
          (t.id === "novux_sphere" ? " Next-Gen" : "") +
          " unlocked!",
      );
    }
  }

  // 2. Collect recurring enterprise and exhibitor fees and renew or expire contracts
  collectEnterpriseRevenue(s, n, pay);
  renewOrExpireEnterprise(s, n, pay);
  collectExhibitorRevenue(s, n, pay);
  renewOrExpireExhibitor(s, n, pay);

  // 3. Auto-managed film/format, enterprise, and cinema-chain licensing (only when the player turns auto-licensing on)
  if (n.autoLicensing !== true) return;
  autoLicenseFilmFormats(s, n, pay);
  autoLicenseEnterprise(s, n, pay);
  autoLicenseExhibitors(s, n, pay);
}

// ---- Film Re-Releases ----

export function quoteReRelease(s, f, { edition = "Standard", marketing = 400, formats = [] } = {}) {
  check(f && f.company == null, "Select one of your studio's library films");
  check(f.stage === "Library" && !f.writtenOff, "Only released library films can be re-released");
  const ageWeeks = Math.max(0, (s.week || 0) - (f.actualRelease ?? f.release ?? 0));
  const edSpec = RERELEASE_EDITIONS.find((e) => e.id === edition) || RERELEASE_EDITIONS[0];
  if (edSpec.requiresTech) {
    check(isTechUnlocked(s, edSpec.requiresTech), "Unlock " + NOVUX_TECH_MAP[edSpec.requiresTech].name + " first");
  }

  const hasRestore = isTechUnlocked(s, "novux_restore");
  const mkt = Math.max(0, Math.round(Number(marketing) || 0));
  const multi = calculateMultiFormatLift(s, "Wide", formats, f.genre);

  const masteringRaw = edSpec.masteringCost + multi.masteringCost;
  const masteringCost = hasRestore ? Math.round(masteringRaw * 0.6) : masteringRaw;
  const totalCost = masteringCost + mkt;

  const originalGross = Math.max(5000, (f.dom || 0) + (f.int || 0));
  const ageYears = ageWeeks / 52;
  // Nostalgia curve peaks around 5-25 year anniversaries, with modest near-term encore value
  const nostalgiaFactor =
    ageYears >= 10
      ? 1.28
      : ageYears >= 5
        ? 1.15
        : ageYears >= 1
          ? 0.92
          : 0.72;
  const prestigeFactor =
    0.75 +
    clamp((f.audienceScore ?? f.quality ?? 65), 20, 100) / 160 +
    Math.min(0.25, (f.honors || 0) * 0.08);
  const mktFactor = 0.7 + Math.min(0.65, Math.sqrt(mkt) / 55);
  const restoreFactor = hasRestore ? 1.25 : 1.0;

  // Base re-release captures ~5% to ~16% of original gross, boosted by edition, Restore, and multi-format
  const projectedTotal = Math.round(
    originalGross *
      0.068 *
      nostalgiaFactor *
      prestigeFactor *
      edSpec.lift *
      mktFactor *
      restoreFactor *
      multi.multiplier,
  );

  return {
    edition: edSpec.id,
    editionLabel: edSpec.label,
    ageWeeks,
    marketing: mkt,
    masteringCost,
    totalCost,
    hasRestore,
    multiFormat: multi,
    projectedTotal,
    projectedDom: Math.round(projectedTotal * 0.48),
    projectedInt: projectedTotal - Math.round(projectedTotal * 0.48),
  };
}

// ---- Multi-week theatrical re-release runs ----

const RERELEASE_MAX_WEEKS = 8;
const RERELEASE_MIN_WEEKS = 3;

export function isActiveReRelease(f) {
  return Boolean(f && f.activeReRelease != null && Array.isArray(f.reReleases) && f.reReleases[f.activeReRelease]);
}

export function activeReRelease(f) {
  return isActiveReRelease(f) ? f.reReleases[f.activeReRelease] : null;
}

// Re-release week currently playing in theaters this game week (active or just closed this week).
export function reReleaseChartWeek(f, week) {
  for (const [i, rr] of (f?.reReleases || []).entries()) {
    if (!Array.isArray(rr.weekly)) continue;
    const idx = rr.weekly.findIndex((w) => w.week === week);
    if (idx >= 0) return { rr, index: i, entry: rr.weekly[idx], weekNo: idx + 1 };
  }
  return null;
}

export function reReleaseLabel(f, rr, index) {
  const ed = RERELEASE_EDITIONS.find((e) => e.id === rr.edition);
  return "Re-Release #" + (index + 1) + " · " + (ed?.label || rr.edition || "Theatrical Re-Release");
}

// Preserve the original theatrical run before the first re-release touches lifetime gross.
export function snapshotOriginalRun(f) {
  if (f.originalRun) return f.originalRun;
  const prior = f.reReleases || [];
  const rrDom = prior.reduce((n, r) => n + (r.dom || 0), 0);
  const rrInt = prior.reduce((n, r) => n + (r.int || 0), 0);
  const dom = Math.max(0, (f.dom || 0) - rrDom);
  const int = Math.max(0, (f.int || 0) - rrInt);
  f.originalRun = {
    release: f.release,
    actualRelease: f.actualRelease ?? f.release,
    opening: f.weekly?.[0]?.total || 0,
    openingWeekend: f.openingWeekend ?? f.weekly?.[0]?.total ?? 0,
    weeks: (f.weekly || []).length,
    dom,
    int,
    gross: dom + int,
    critics: f.critics ?? null,
    audienceScore: f.audienceScore ?? null,
    honors: f.honors || 0,
    nods: f.nods || 0,
    entered: Boolean(f.entered),
  };
  return f.originalRun;
}

function planReReleaseRun(f, q, total) {
  const audience = f.audienceScore ?? f.quality ?? 65;
  let weeks = RERELEASE_MIN_WEEKS;
  if (["Anniversary", "Director's Cut", "NovuxVision Remaster"].includes(q.edition)) weeks++;
  if (q.edition === "NovuxVision Remaster" || q.edition === "Director's Cut") weeks++;
  if (audience >= 78) weeks++;
  if ((q.multiFormat?.formats || []).length) weeks++;
  if (q.hasRestore) weeks++;
  weeks = Math.max(RERELEASE_MIN_WEEKS, Math.min(RERELEASE_MAX_WEEKS, weeks));
  // Re-releases are front-loaded: strong opening, steeper drops than a new release, longer legs for loved films.
  const legs = Math.min(0.74, 0.46 + audience / 400);
  const weights = Array.from({ length: weeks }, (_, i) => legs ** i);
  const wsum = weights.reduce((a, b) => a + b, 0);
  const plan = weights.map((w) => Math.max(1, Math.round((total * w) / wsum)));
  plan[0] += total - plan.reduce((a, b) => a + b, 0);
  return plan;
}

function reReleaseRental(s, f, n) {
  const share = 0.45 + (departmentOperationalEffects(s).theatricalRentalLift || 0);
  const amount = Math.round(n * share);
  const frac = f?.coProduction ? (f.coProduction.revenueSplitPct ?? 50) / 100 : 1;
  return Math.round(amount * frac);
}

function recordReReleaseWeek(s, f, rr, pay) {
  const i = rr.weekly.length;
  const n = Math.max(0, rr.plan[i] || 0);
  const dom = Math.round(n * 0.48);
  const prev = rr.weekly.at(-1)?.total;
  const rental = reReleaseRental(s, f, n);
  rr.weekly.push({ week: s.week, dom, int: n - dom, total: n, change: prev ? Math.round((n / prev - 1) * 100) : 0, rental });
  rr.dom += dom;
  rr.int += n - dom;
  rr.total += n;
  rr.rental += rental;
  rr.weeks = rr.weekly.length;
  if (i === 0) rr.opening = n;
  f.dom = (f.dom || 0) + dom;
  f.int = (f.int || 0) + n - dom;
  if (rental) pay(s, f, "Re-release theatrical rentals", rental);
  if (i === 0)
    news(s, f.title + " (" + rr.editionLabel + " re-release) opens to " + "$".concat((n / 1000).toFixed(1), "M worldwide"));
}

function closeReRelease(s, f, rr) {
  rr.status = "completed";
  rr.active = false;
  rr.endWeek = s.week;
  rr.weeks = rr.weekly.length;
  delete rr.plan;
  f.activeReRelease = null;
  f.stage = "Library";
  settlePresidentReReleaseBackend(s, f, rr);
  f.history?.push?.(
    "Re-release closed · " + rr.editionLabel + " · " + rr.weeks + " weeks · $" + (rr.total / 1000).toFixed(1) + "M worldwide",
  );
  news(
    s,
    f.title +
      " (" +
      rr.editionLabel +
      " re-release) closes after " +
      rr.weeks +
      " weeks with $" +
      (rr.total / 1000).toFixed(1) +
      "M worldwide · lifetime $" +
      (((f.dom || 0) + (f.int || 0)) / 1000).toFixed(1) +
      "M. Back in the library.",
  );
}

// Called from the weekly tick for a film that is back in theaters on a re-release.
export function tickReRelease(s, f, pay) {
  const rr = activeReRelease(f);
  if (!rr) {
    f.activeReRelease = null;
    f.stage = "Library";
    return false;
  }
  if (!Array.isArray(rr.plan)) rr.plan = [rr.projectedTotal || 200];
  if (rr.weekly.length < rr.plan.length) recordReReleaseWeek(s, f, rr, pay);
  if (rr.weekly.length >= rr.plan.length) {
    closeReRelease(s, f, rr);
    return true;
  }
  return false;
}

export function launchReRelease(s, f, opts, pay, availableCash) {
  const q = quoteReRelease(s, f, opts);
  check(!isActiveReRelease(f), "This film is already back in theaters");
  const lastReRelease = (f.reReleases || []).at(-1);
  if (lastReRelease) {
    const lastEnd = lastReRelease.endWeek ?? lastReRelease.week ?? 0;
    check((s.week || 0) - lastEnd >= 26, "Wait at least 26 weeks between theatrical re-releases");
  }
  if (!s.rules?.unlimited) {
    check(q.totalCost <= availableCash, "Insufficient available cash for re-release");
  } else if (q.totalCost > availableCash) {
    pay(s, null, "Sandbox capital", q.totalCost - availableCash);
  }

  pay(s, f, "Re-release · " + q.editionLabel, -q.totalCost);
  snapshotOriginalRun(f);

  // Realized run gross with small deterministic variance, spread over a multi-week theatrical run
  const variance = 0.9 + (novuxRoll(s, 40 + (f.id || 0), 23) / 100);
  const total = Math.max(200, Math.round(q.projectedTotal * variance));
  const plan = planReReleaseRun(f, q, total);

  if (!Array.isArray(f.reReleases)) f.reReleases = [];
  const rec = {
    week: s.week || 0,
    startWeek: s.week || 0,
    endWeek: null,
    year: (s.year || 2026) + Math.floor((s.week || 0) / 52),
    edition: q.edition,
    editionLabel: q.editionLabel,
    formats: q.multiFormat.formats,
    marketing: q.marketing,
    masteringCost: q.masteringCost,
    totalCost: q.totalCost,
    hasRestore: q.hasRestore,
    projectedTotal: total,
    plannedWeeks: plan.length,
    plan,
    weekly: [],
    weeks: 0,
    opening: 0,
    dom: 0,
    int: 0,
    total: 0,
    rental: 0,
    status: "active",
    active: true,
  };
  f.reReleases.push(rec);
  f.activeReRelease = f.reReleases.length - 1;
  f.stage = "In theaters";

  // Opening week plays immediately on launch, like a normal release opening.
  recordReReleaseWeek(s, f, rec, pay);

  // Refresh franchise momentum on primary & participating brands
  for (const bid of f.brands || []) {
    const b = s.brands?.[bid];
    if (!b) continue;
    b.fatigue = Math.max(0, (b.fatigue || 0) - 10);
    b.recognition = clamp((b.recognition || 0) + 4);
    b.confidence = clamp((b.confidence || 50) + 5);
  }

  news(
    s,
    f.title +
      " returns to theaters · " +
      q.editionLabel +
      " re-release · planned " +
      plan.length +
      "-week run. Original release " +
      "lifetime $" +
      ((f.originalRun.gross || 0) / 1000).toFixed(1) +
      "M.",
  );
  return rec;
}

export function novuxAction(s, f, a, d, pay, availableCash) {
  switch (a) {
    case "startNovuxResearch":
      startResearch(s, d.techId || d.id, pay, availableCash);
      return true;
    case "licenseNovuxToRival":
      if (d.partnerType === "exhibitor" || d.exhibitorId) {
        signExhibitorContract(
          s,
          {
            techId: d.techId || d.exhibitorTechId,
            exhibitorId: d.exhibitorId || null,
            termYears: d.termYears != null && d.termYears !== "" ? +d.termYears : 3,
            licensedScreens: d.licensedScreens != null && d.licensedScreens !== "" ? d.licensedScreens : null,
          },
          pay,
        );
        return true;
      }
      licenseTechToRival(
        s,
        {
          techId: d.techId,
          companyIndex: d.companyIndex != null && d.companyIndex !== "" ? +d.companyIndex : null,
          filmTitle: d.customTitle || d.filmTitle || "",
          filmId: d.filmId || "",
          expectedGross: d.expectedGross != null && d.expectedGross !== "" ? Number(d.expectedGross) : null,
          slate: d.filmId === "slate" || d.slate === true || d.slate === "1",
          termYears: d.termYears != null && d.termYears !== "" ? +d.termYears : 3,
        },
        pay,
      );
      return true;
    case "signNovuxEnterprise":
      signEnterpriseContract(
        s,
        {
          techId: d.techId,
          companyIndex: d.companyIndex != null && d.companyIndex !== "" ? +d.companyIndex : null,
          termYears: d.termYears != null && d.termYears !== "" ? +d.termYears : 3,
        },
        pay,
      );
      return true;
    case "signNovuxExhibitor":
      signExhibitorContract(
        s,
        {
          techId: d.techId || d.exhibitorTechId,
          exhibitorId: d.exhibitorId || null,
          termYears: d.termYears != null && d.termYears !== "" ? +d.termYears : 3,
          licensedScreens: d.licensedScreens != null && d.licensedScreens !== "" ? d.licensedScreens : null,
        },
        pay,
      );
      return true;
    case "setNovuxAutoLicensing":
      setNovuxAutoLicensing(s, d.enabled === true || d.enabled === "1" || d.enabled === "true" || d.id === "1");
      return true;
    case "setNovuxStudioAutoLicensing": {
      const raw = String(d.id || "");
      const [idx, flag] = raw.includes(":") ? raw.split(":") : [d.companyIndex, d.enabled];
      setNovuxStudioAutoLicensing(s, idx, flag === true || flag === "1" || flag === "true");
      return true;
    }
    case "reReleaseFilm": {
      check(f, "Select a library film to re-release");
      const formats = collectReleaseFormats(d);
      launchReRelease(
        s,
        f,
        {
          edition: d.edition || "Standard",
          marketing: Number(d.marketing) || 400,
          formats,
        },
        pay,
        availableCash,
      );
      return true;
    }
    default:
      return false;
  }
}
