// Shared distribution data model & contractual records.
//
// Phase 1 of Distribution & Release Management. Theatrical distribution,
// exhibition agreements, festival-acquired rights, sandbox custom deals,
// subsidiary settlement, and later Phase 2 festival/scheduling work all
// read and write the same records on `s.distribution`.
//
// Dollar amounts are $K ($1M = 1_000, $1B = 1_000_000).
//
// Exported records
// ----------------
// s.distribution = {
//   version, nextAgreementId, nextBookingId, nextSettlementId, nextFacilityId,
//   agreements: DistributionAgreement[],
//   bookings: DistributionBooking[],
//   settlements: DistributionSettlement[],
//   facilities: DistributionCreditFacility[],
//   rights: DistributionRights[],
// }
//
// Phase 2 plug-in APIs
// -------------------
// listAgreements, getAgreement, listBookings, getBookingForFilm,
// checkReleaseEligibility, checkBookingNotice, checkCommitmentConflicts,
// checkRescheduleEligibility, updateBookingReleaseWeek,
// attachFilmToAgreement, bookTheatricalRelease, completeTheatricalRun,
// evaluatePerformanceOptions, recordFestivalAcquisitionRights,
// theatricalStudioShare, theatricalReachModifier, minTheatricalRunWeeks

import { check, news, date } from "./world.js";
import { studios } from "./studios.js";
import { simDate } from "./history.js";
import { acquiredLibraryFilms } from "./acquired-library.js";
import {
  PREMIUM_FORMATS,
  STANDARD_THEATRICAL_FORMAT,
  FORMAT_CATALOG,
  FORMAT_FIELD_NAMES,
  calculateMultiFormatLift,
  formatAvailability,
  isFormatAvailable,
  studioCalendarYear,
} from "./novux.js";

export const DISTRIBUTION_MODEL_VERSION = 1;

export const AGREEMENT_KINDS = [
  "self",
  "third-party",
  "exhibition",
  "co-distribution",
  "streaming-license",
];

export const EXCLUSIVITY_MODES = [
  "none",
  "first-release",
  "per-release",
  "term",
];

export const MARKETING_RESPONSIBILITIES = ["studio", "distributor", "shared"];

export const FORMAT_EXCLUSIVITY_MODES = ["none", "opening", "run"];

export const DEAL_FORMATS = [STANDARD_THEATRICAL_FORMAT, ...PREMIUM_FORMATS];

export const AGREEMENT_STATUSES = [
  "Draft",
  "Active",
  "Expired",
  "Terminated",
  "Fulfilled",
];

export const SLOT_STATUSES = [
  "guaranteed",
  "option-locked",
  "option-open",
  "optional",
  "exercised",
  "fulfilled",
  "expired",
];

/** Real cinema chains with historical operating windows. */
export const CINEMA_CHAINS = [
  { id: "amc", name: "AMC Theatres", territories: ["domestic"], fromYear: 1920, screens: 8000, reach: 1.08 },
  { id: "regal", name: "Regal Cinemas", territories: ["domestic"], fromYear: 1989, screens: 7000, reach: 1.06 },
  { id: "cinemark", name: "Cinemark", territories: ["domestic"], fromYear: 1984, screens: 4500, reach: 1.02 },
  { id: "cineplex", name: "Cineplex", territories: ["canada"], fromYear: 2003, screens: 1650, reach: 0.92 },
  { id: "odeon", name: "Odeon Cinemas", territories: ["uk", "europe"], fromYear: 1930, screens: 2500, reach: 0.9 },
  { id: "vue", name: "Vue International", territories: ["uk", "europe"], fromYear: 2003, screens: 1800, reach: 0.86 },
  { id: "cineworld", name: "Cineworld", territories: ["uk", "europe"], fromYear: 1995, screens: 2200, reach: 0.88 },
  { id: "pathe", name: "Pathé", territories: ["europe"], fromYear: 1896, screens: 1200, reach: 0.84 },
  { id: "hoyts", name: "Hoyts", territories: ["australia"], fromYear: 1909, screens: 450, reach: 0.78 },
  { id: "event", name: "Event Cinemas", territories: ["australia"], fromYear: 1913, screens: 600, reach: 0.8 },
  { id: "alamo", name: "Alamo Drafthouse", territories: ["domestic"], fromYear: 1997, screens: 400, reach: 0.72 },
  { id: "landmark", name: "Landmark Theatres", territories: ["domestic"], fromYear: 1974, screens: 220, reach: 0.68 },
  { id: "marcus", name: "Marcus Theatres", territories: ["domestic"], fromYear: 1935, screens: 1100, reach: 0.8 },
  { id: "showcase", name: "Showcase Cinemas", territories: ["domestic", "uk"], fromYear: 1968, screens: 900, reach: 0.78 },
  { id: "cinemex", name: "Cinemex", territories: ["latam"], fromYear: 1995, screens: 3000, reach: 0.82 },
  { id: "cinepolis", name: "Cinépolis", territories: ["latam", "domestic"], fromYear: 1971, screens: 4000, reach: 0.86 },
  { id: "toho", name: "TOHO Cinemas", territories: ["japan"], fromYear: 1950, screens: 700, reach: 0.8 },
  { id: "cgv", name: "CGV", territories: ["asia"], fromYear: 1998, screens: 3500, reach: 0.84 },
];

const DISTRIBUTOR_META = {
  "Walt Disney Pictures": { fromYear: 1923, fee: 12, territories: ["domestic", "international"] },
  "Universal Pictures": { fromYear: 1912, fee: 12, territories: ["domestic", "international"] },
  "Warner Bros. Pictures": { fromYear: 1923, fee: 12, territories: ["domestic", "international"] },
  "Paramount Pictures": { fromYear: 1912, fee: 12, territories: ["domestic", "international"] },
  "Columbia Pictures": { fromYear: 1924, fee: 12, territories: ["domestic", "international"] },
  "20th Century Studios": { fromYear: 1935, fee: 13, territories: ["domestic", "international"] },
  Lionsgate: { fromYear: 1997, fee: 15, territories: ["domestic", "international"] },
  "Metro-Goldwyn-Mayer": { fromYear: 1924, fee: 15, territories: ["domestic", "international"] },
  "Searchlight Pictures": { fromYear: 1994, fee: 18, territories: ["domestic", "international"] },
  "Focus Features": { fromYear: 2002, fee: 18, territories: ["domestic", "international"] },
  "New Line Cinema": { fromYear: 1967, fee: 16, territories: ["domestic", "international"] },
  A24: { fromYear: 2012, fee: 20, territories: ["domestic", "international"] },
  Neon: { fromYear: 2017, fee: 20, territories: ["domestic"] },
  "Bleecker Street": { fromYear: 2014, fee: 22, territories: ["domestic"] },
  "Roadside Attractions": { fromYear: 2003, fee: 22, territories: ["domestic"] },
  "IFC Films": { fromYear: 2000, fee: 22, territories: ["domestic"] },
  Magnolia: { fromYear: 2001, fee: 22, territories: ["domestic"] },
  "Sony Pictures Classics": { fromYear: 1992, fee: 18, territories: ["domestic", "international"] },
  "Amazon MGM Studios": { fromYear: 2023, fee: 14, territories: ["domestic", "international"] },
};

export const DISTRIBUTORS = [
  ...studios.map((name) => ({
    id: slug(name),
    name,
    ...(DISTRIBUTOR_META[name] || {
      fromYear: 1990,
      fee: 16,
      territories: ["domestic", "international"],
    }),
  })),
  ...Object.entries(DISTRIBUTOR_META)
    .filter(([name]) => !studios.includes(name))
    .map(([name, meta]) => ({ id: slug(name), name, ...meta })),
];

function slug(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const int = (v, fallback = 0) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? n : fallback;
};
const pct = (v, fallback = 0) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return n > 1 ? n / 100 : n;
};
const clampShare = (n) => Math.max(0, Math.min(1, n));
const yearOf = (s, week = s.week) => simDate(s, week).year;
function formFlag(raw, key, fallback) {
  if (raw[key] === true || raw[key] === "on" || raw[key] === "1" || raw[key] === 1) return true;
  if (raw[key] === false || raw[key] === "0" || raw[key] === "off") return false;
  const fromForm =
    raw.signedYear != null ||
    raw.guaranteedScreens != null ||
    raw.studioShare != null ||
    raw.custom != null;
  if (fromForm) return false;
  return Boolean(fallback);
}

export function weekForCalendarDate(s, year, month, day) {
  const y = int(year, s.year);
  const m = Math.max(1, Math.min(12, int(month, 1)));
  const d = Math.max(1, Math.min(31, int(day, 1)));
  const dayOfYear = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][m - 1] + d;
  const weekOfYear = Math.max(0, Math.min(51, Math.floor(((dayOfYear - 1) * 52) / 365)));
  return (y - s.year) * 52 + weekOfYear;
}

function emptyStore() {
  return {
    version: DISTRIBUTION_MODEL_VERSION,
    nextAgreementId: 1,
    nextBookingId: 1,
    nextSettlementId: 1,
    nextFacilityId: 1,
    nextRightsId: 1,
    agreements: [],
    bookings: [],
    settlements: [],
    facilities: [],
    rights: [],
  };
}

export function initDistribution(s) {
  if (!s) return s;
  if (!s.distribution || typeof s.distribution !== "object") s.distribution = emptyStore();
  const d = s.distribution;
  d.version = DISTRIBUTION_MODEL_VERSION;
  d.nextAgreementId = Math.max(1, int(d.nextAgreementId, 1));
  d.nextBookingId = Math.max(1, int(d.nextBookingId, 1));
  d.nextSettlementId = Math.max(1, int(d.nextSettlementId, 1));
  d.nextFacilityId = Math.max(1, int(d.nextFacilityId, 1));
  d.nextRightsId = Math.max(1, int(d.nextRightsId, 1));
  d.agreements = Array.isArray(d.agreements) ? d.agreements : [];
  d.bookings = Array.isArray(d.bookings) ? d.bookings : [];
  d.settlements = Array.isArray(d.settlements) ? d.settlements : [];
  d.facilities = Array.isArray(d.facilities) ? d.facilities : [];
  d.rights = Array.isArray(d.rights) ? d.rights : [];
  for (const f of s.films || []) {
    backfillFilmSchedule(f);
    backfillFilmDistribution(s, f);
  }
  for (const f of s.corporate?.acquiredLibrary || []) {
    if (f && f.distributionAgreementId == null && f.legacyDistribution !== true) {
      f.legacyDistribution = true;
    }
  }
  return s;
}

export function migrateDistribution(s) {
  if (!s) return s;
  initDistribution(s);
  for (const f of s.films || []) {
    if (!f) continue;
    if (f.intlRelease == null && f.release != null) f.intlRelease = f.release;
    if (f.unscheduled == null) f.unscheduled = false;
    if (f.heldBooking == null) f.heldBooking = false;
    if (
      f.actualRelease == null &&
      f.release != null &&
      f.release <= s.week &&
      ["In theaters", "Library", "Streaming"].includes(f.stage)
    )
      f.actualRelease = f.release;
  }
  for (const b of s.distribution?.bookings || []) {
    if (b.releaseWeek == null) {
      const film = (s.films || []).find((x) => x.id === b.filmId);
      if (film?.release != null) b.releaseWeek = film.release;
    }
  }
  return s;
}

function backfillFilmSchedule(f) {
  if (!f) return;
  if (f.intlRelease == null && f.release != null) f.intlRelease = f.release;
  if (f.unscheduled == null) f.unscheduled = false;
  if (f.heldBooking == null) f.heldBooking = false;
}

function backfillFilmDistribution(s, f) {
  if (!f || f.legacyDistribution === false) return;
  const releasedOrBooked =
    f.release != null ||
    ["Scheduled", "In theaters", "Library", "Streaming"].includes(f.stage);
  if (!releasedOrBooked) return;
  if (f.intlRelease == null && f.release != null) f.intlRelease = f.release;
  if (f.unscheduled == null) f.unscheduled = false;
  if (f.distributionAgreementId) return;
  f.legacyDistribution = true;
  const existing = (s.distribution.bookings || []).find((b) => b.filmId === f.id);
  if (existing) return;
  if (f.strategy === "Streaming" || f.original) return;
  s.distribution.bookings.push({
    id: s.distribution.nextBookingId++,
    filmId: f.id,
    agreementId: null,
    entityId: f.subsidiaryId ?? null,
    releaseWeek: f.release ?? f.actualRelease ?? s.week,
    theaters: f.strategy === "Limited" ? 80 : 500,
    screens: f.strategy === "Limited" ? 400 : 3000,
    territories: { domestic: true, international: true },
    status: f.stage === "Library" ? "Completed" : f.stage === "In theaters" ? "Released" : "Booked",
    legacy: true,
  });
}

export function listAgreements(s, filter = {}) {
  initDistribution(s);
  return s.distribution.agreements.filter((a) => {
    if (!filter.kind && !filter.includeStreamingLicenses && a.kind === "streaming-license") return false;
    if (filter.status && a.status !== filter.status) return false;
    if (filter.kind && a.kind !== filter.kind) return false;
    if (filter.entityId !== undefined && String(a.entityId ?? "") !== String(filter.entityId ?? ""))
      return false;
    if (filter.filmId != null && !(a.filmIds || []).includes(filter.filmId)) return false;
    if (filter.custom != null && Boolean(a.custom) !== Boolean(filter.custom)) return false;
    return true;
  });
}

export const getAgreement = (s, id) => {
  initDistribution(s);
  return s.distribution.agreements.find((a) => a.id === +id) || null;
};

export function listBookings(s, filter = {}) {
  initDistribution(s);
  return s.distribution.bookings.filter((b) => {
    if (filter.filmId != null && b.filmId !== filter.filmId) return false;
    if (filter.agreementId != null && b.agreementId !== filter.agreementId) return false;
    if (filter.status && b.status !== filter.status) return false;
    return true;
  });
}

export const getBookingForFilm = (s, filmId) =>
  listBookings(s, { filmId: +filmId }).at(-1) || null;

export function availableExhibitors(s, week = s.week) {
  const year = yearOf(s, week);
  return CINEMA_CHAINS.filter((c) => year >= c.fromYear);
}

export function availableDistributors(s, week = s.week) {
  const year = yearOf(s, week);
  return DISTRIBUTORS.filter((d) => year >= d.fromYear);
}

export function findExhibitor(idOrName) {
  const key = String(idOrName || "").toLowerCase();
  return (
    CINEMA_CHAINS.find((c) => c.id === key || c.name.toLowerCase() === key) || null
  );
}

export function findDistributor(idOrName) {
  const key = String(idOrName || "").toLowerCase();
  return (
    DISTRIBUTORS.find((d) => d.id === key || d.name.toLowerCase() === key) || null
  );
}

function truthyFlag(v) {
  return v === true || v === "on" || v === "1" || v === 1 || v === "true";
}

function collectDealFormats(raw = {}) {
  const listed = [];
  const push = (fmt) => {
    if (fmt && DEAL_FORMATS.includes(fmt) && !listed.includes(fmt)) listed.push(fmt);
  };
  if (Array.isArray(raw.formats)) raw.formats.forEach(push);
  if (Array.isArray(raw.includedFormats)) raw.includedFormats.forEach(push);
  if (typeof raw.formats === "string" && raw.formats) raw.formats.split(",").forEach((x) => push(x.trim()));
  if (truthyFlag(raw.format_standard) || truthyFlag(raw.standard2d)) push(STANDARD_THEATRICAL_FORMAT);
  for (const fmt of PREMIUM_FORMATS) {
    const key = FORMAT_FIELD_NAMES[fmt];
    if (truthyFlag(raw[key]) || truthyFlag(raw[fmt])) push(fmt);
  }
  return listed;
}

function formatFieldsPresent(raw = {}) {
  if (raw.formatTerms && typeof raw.formatTerms === "object") return true;
  if (Array.isArray(raw.formats) || Array.isArray(raw.includedFormats)) return true;
  if (raw.premiumStudioShare != null || raw.premiumStudioSharePct != null) return true;
  if (raw.formatExclusivity != null || raw.formatExclusivityWeeks != null) return true;
  if (raw.format_standard != null || raw.standard2d != null) return true;
  for (const fmt of PREMIUM_FORMATS) {
    if (raw[FORMAT_FIELD_NAMES[fmt]] != null || raw[fmt] != null) return true;
    const screenKey = FORMAT_CATALOG[fmt]?.screenKey;
    if (screenKey && raw[screenKey] != null) return true;
  }
  return false;
}

export function parseFormatTerms(s, raw = {}) {
  if (raw.formatTerms && typeof raw.formatTerms === "object" && raw.formatTerms.active === false) {
    return { active: false, formats: [STANDARD_THEATRICAL_FORMAT], guaranteedScreens: {}, premiumStudioShare: null, exclusivity: "none", exclusivityWeeks: 0, exclusivityFormats: [], notes: [] };
  }
  if (!formatFieldsPresent(raw) && !(raw.formatTerms && typeof raw.formatTerms === "object")) {
    return null;
  }
  const source = raw.formatTerms && typeof raw.formatTerms === "object" ? { ...raw, ...raw.formatTerms } : raw;
  const selected = collectDealFormats(source);
  const guaranteedScreens = {};
  for (const fmt of PREMIUM_FORMATS) {
    const spec = FORMAT_CATALOG[fmt];
    const fromMap = source.guaranteedScreens?.[fmt];
    const n = Math.max(0, int(fromMap ?? source[spec.screenKey], 0));
    if (n > 0) guaranteedScreens[fmt] = n;
  }
  const premiumRaw = source.premiumStudioShare ?? source.premiumStudioSharePct;
  const premiumStudioShare =
    premiumRaw == null || premiumRaw === ""
      ? null
      : clampShare(pct(premiumRaw, 0.5));
  const exclusivity = FORMAT_EXCLUSIVITY_MODES.includes(source.formatExclusivity)
    ? source.formatExclusivity
    : "none";
  const exclusivityWeeks = Math.max(0, int(source.formatExclusivityWeeks ?? source.exclusivityWeeks, exclusivity === "opening" ? 2 : 0));
  const exclusivityFormats = PREMIUM_FORMATS.filter((fmt) => {
    if (Array.isArray(source.exclusivityFormats) && source.exclusivityFormats.includes(fmt)) return true;
    if (Array.isArray(source.formatExclusivityFormats) && source.formatExclusivityFormats.includes(fmt)) return true;
    return selected.includes(fmt);
  });
  const premiumSelected = selected.filter((fmt) => PREMIUM_FORMATS.includes(fmt));
  const notes = [];
  const custom = Boolean(raw.custom);
  for (const fmt of premiumSelected) {
    const avail = formatAvailability(s, fmt);
    if (!avail.available) {
      if (!custom && FORMAT_CATALOG[fmt]?.kind === "novux") {
        check(false, avail.reason);
      }
      notes.push(avail.reason || fmt + " is not available yet");
    }
  }
  const active =
    premiumSelected.length > 0 ||
    Object.keys(guaranteedScreens).length > 0 ||
    premiumStudioShare != null ||
    exclusivity !== "none";
  if (!active) return null;
  const formats = selected.includes(STANDARD_THEATRICAL_FORMAT) || !selected.length
    ? [STANDARD_THEATRICAL_FORMAT, ...premiumSelected]
    : premiumSelected;
  return {
    active: true,
    formats,
    guaranteedScreens,
    premiumStudioShare,
    exclusivity,
    exclusivityWeeks,
    exclusivityFormats: exclusivity === "none" ? [] : exclusivityFormats.filter((fmt) => premiumSelected.includes(fmt) || !premiumSelected.length),
    notes,
    year: studioCalendarYear(s),
  };
}

export function agreementFormatTerms(a) {
  const ft = a?.terms?.formatTerms;
  return ft && ft.active ? ft : null;
}

export function formatCommitmentSummary(a) {
  const ft = agreementFormatTerms(a);
  if (!ft) return "";
  const bits = [];
  const premium = (ft.formats || []).filter((fmt) => PREMIUM_FORMATS.includes(fmt));
  if (premium.length) bits.push(premium.join(" + "));
  const screens = Object.entries(ft.guaranteedScreens || {})
    .filter(([, n]) => n > 0)
    .map(([fmt, n]) => n + " " + fmt + " screens");
  if (screens.length) bits.push(screens.join(", "));
  if (ft.premiumStudioShare != null) bits.push(Math.round(ft.premiumStudioShare * 100) + "% premium share");
  if (ft.exclusivity && ft.exclusivity !== "none") {
    bits.push(
      (ft.exclusivity === "opening" ? ft.exclusivityWeeks + "-week opening " : "run ") +
        "format exclusivity",
    );
  }
  return bits.join(" · ");
}

function defaultTerms(kind, counterparty) {
  if (kind === "exhibition") {
    return {
      studioShare: 0.45,
      exhibitorShare: 0.55,
      distributionFee: 0,
      guaranteedTheaters: Math.round((counterparty?.screens || 3000) / 8),
      guaranteedScreens: counterparty?.screens || 3000,
      minRunWeeks: 4,
      bookingNoticeWeeks: 8,
      exclusivity: "none",
      marketing: "studio",
      marketingShare: 100,
      advance: 0,
      domestic: true,
      international: (counterparty?.territories || []).some((t) => t !== "domestic"),
    };
  }
  if (kind === "third-party" || kind === "co-distribution") {
    const fee = (counterparty?.fee || 15) / 100;
    return {
      studioShare: clampShare(0.45 * (1 - fee)),
      exhibitorShare: 0.55,
      distributionFee: fee,
      guaranteedTheaters: 2500,
      guaranteedScreens: 3000,
      minRunWeeks: 3,
      bookingNoticeWeeks: 6,
      exclusivity: "none",
      marketing: "shared",
      marketingShare: 50,
      advance: 0,
      domestic: true,
      international: true,
    };
  }
  return {
    studioShare: 0.45,
    exhibitorShare: 0.55,
    distributionFee: 0,
    guaranteedTheaters: 2500,
    guaranteedScreens: 3000,
    minRunWeeks: 2,
    bookingNoticeWeeks: 1,
    exclusivity: "none",
    marketing: "studio",
    marketingShare: 100,
    advance: 0,
    domestic: true,
    international: true,
  };
}

function normalizeSlots(guaranteed, options, optional) {
  const slots = [];
  for (let n = 1; n <= guaranteed; n++)
    slots.push({ n, kind: "guaranteed", status: "guaranteed", filmId: null });
  for (let n = 1; n <= options; n++)
    slots.push({
      n: guaranteed + n,
      kind: "option",
      status: "option-locked",
      filmId: null,
    });
  for (let n = 1; n <= optional; n++)
    slots.push({
      n: guaranteed + options + n,
      kind: "optional",
      status: "optional",
      filmId: null,
    });
  return slots;
}

function resolveCounterparty(kind, spec) {
  if (kind === "self") return { type: "self", id: "self", name: "Self-distribution" };
  if (kind === "exhibition") {
    const chain = findExhibitor(spec.counterpartyId || spec.exhibitor || spec.counterparty);
    check(chain, "Choose a cinema chain");
    return { type: "exhibitor", id: chain.id, name: chain.name, screens: chain.screens, territories: chain.territories };
  }
  const dist = findDistributor(spec.counterpartyId || spec.distributor || spec.counterparty);
  check(dist, "Choose a distributor");
  const partner =
    kind === "co-distribution"
      ? findDistributor(spec.partnerId || spec.partner)
      : null;
  if (kind === "co-distribution") check(partner && partner.id !== dist.id, "Choose a co-distribution partner");
  return {
    type: "distributor",
    id: dist.id,
    name: dist.name,
    fee: dist.fee,
    territories: dist.territories,
    partner: partner ? { id: partner.id, name: partner.name } : null,
  };
}

export function parseAgreementSpec(s, raw = {}) {
  const kind = AGREEMENT_KINDS.includes(raw.kind) ? raw.kind : "exhibition";
  const counterparty = resolveCounterparty(kind, raw);
  const defaults = defaultTerms(kind, counterparty);
  const guaranteed = Math.max(1, int(raw.guaranteedFilms ?? raw.guaranteed, 1));
  const options = Math.max(0, int(raw.optionFilms ?? raw.options, 0));
  const optional = Math.max(0, int(raw.optionalFilms ?? raw.optional, 0));
  const studioShare = clampShare(pct(raw.studioShare ?? raw.studioSharePct, defaults.studioShare));
  const exhibitorShare = clampShare(
    pct(raw.exhibitorShare ?? raw.exhibitorSharePct, defaults.exhibitorShare),
  );
  const distributionFee = clampShare(
    pct(raw.distributionFee ?? raw.distributionFeePct, defaults.distributionFee),
  );
  const signedWeek =
    raw.signedWeek != null
      ? int(raw.signedWeek, s.week)
      : raw.signedYear
        ? weekForCalendarDate(s, raw.signedYear, raw.signedMonth, raw.signedDay)
        : s.week;
  const startWeek = raw.startWeek != null ? int(raw.startWeek, s.week) : s.week;
  const endWeek =
    raw.endWeek != null
      ? int(raw.endWeek, startWeek + 52)
      : raw.endYear
        ? weekForCalendarDate(s, raw.endYear, 12, 31)
        : startWeek + Math.max(52, int(raw.termWeeks, 156));
  const performance = [];
  const threshold = int(raw.performanceThreshold ?? raw.worldwideThreshold, 0);
  if (threshold > 0 || raw.performanceMetric) {
    performance.push({
      metric: raw.performanceMetric === "domestic" ? "domestic" : "worldwide",
      threshold: threshold || 50000,
      filmIndex: Math.max(0, int(raw.performanceFilmIndex, 0)),
      activate: raw.performanceActivate || "remaining-options",
      triggered: false,
    });
  }
  return {
    kind,
    title: String(raw.title || counterparty.name + " distribution agreement").slice(0, 80),
    entityId: raw.entityId === "" || raw.entityId == null ? null : raw.entityId,
    counterparty,
    signedWeek,
    startWeek,
    endWeek,
    territories: {
      domestic: formFlag(raw, "domestic", defaults.domestic),
      international: formFlag(raw, "international", defaults.international),
    },
    guaranteedFilms: guaranteed,
    optionFilms: options,
    optionalFilms: optional,
    terms: {
      studioShare,
      exhibitorShare,
      distributionFee,
      guaranteedTheaters: Math.max(1, int(raw.guaranteedTheaters, defaults.guaranteedTheaters)),
      guaranteedScreens: Math.max(1, int(raw.guaranteedScreens, defaults.guaranteedScreens)),
      minRunWeeks: Math.max(1, int(raw.minRunWeeks, defaults.minRunWeeks)),
      bookingNoticeWeeks: Math.max(0, int(raw.bookingNoticeWeeks, defaults.bookingNoticeWeeks)),
      exclusivity: EXCLUSIVITY_MODES.includes(raw.exclusivity) ? raw.exclusivity : defaults.exclusivity,
      marketing: MARKETING_RESPONSIBILITIES.includes(raw.marketing) ? raw.marketing : defaults.marketing,
      marketingShare: Math.max(0, Math.min(100, int(raw.marketingShare, defaults.marketingShare))),
      advance: Math.max(0, int(raw.advance, defaults.advance)),
      domestic: formFlag(raw, "domestic", defaults.domestic),
      international: formFlag(raw, "international", defaults.international),
      formatTerms: parseFormatTerms(s, raw),
    },
    performanceOptions: performance,
    financing: {
      grant: Math.max(0, int(raw.grant, 0)),
      advance: Math.max(0, int(raw.advance, 0)),
      revolver: Math.max(0, int(raw.revolver ?? raw.revolverLimit, 0)),
      revolverYears: Math.max(1, int(raw.revolverYears, 5)),
    },
    custom: Boolean(raw.custom),
    notes: String(raw.notes || ""),
  };
}

function buildAgreement(s, spec) {
  initDistribution(s);
  const parsed = spec.kind && spec.terms ? spec : parseAgreementSpec(s, spec);
  const id = s.distribution.nextAgreementId++;
  return {
    id,
    kind: parsed.kind,
    title: parsed.title,
    status: "Draft",
    entityId: parsed.entityId ?? null,
    counterparty: parsed.counterparty,
    signedWeek: parsed.signedWeek,
    startWeek: parsed.startWeek,
    endWeek: parsed.endWeek,
    territories: parsed.territories,
    guaranteedFilms: parsed.guaranteedFilms,
    optionFilms: parsed.optionFilms,
    optionalFilms: parsed.optionalFilms,
    slots: normalizeSlots(parsed.guaranteedFilms, parsed.optionFilms, parsed.optionalFilms),
    terms: parsed.terms,
    performanceOptions: parsed.performanceOptions || [],
    financing: {
      grant: { amount: parsed.financing?.grant || 0, disbursed: false, ledgerKey: null },
      advance: { amount: parsed.financing?.advance || parsed.terms?.advance || 0, disbursed: false, recouped: 0, ledgerKey: null },
      revolver: {
        limit: parsed.financing?.revolver || 0,
        drawn: 0,
        facilityId: null,
        years: parsed.financing?.revolverYears || 5,
        repayByWeek: null,
        opened: false,
      },
    },
    filmIds: [],
    fulfillment: [],
    custom: Boolean(parsed.custom),
    legacy: false,
    notes: parsed.notes || "",
    history: [],
  };
}

function liveAgreement(a) {
  return a && (a.status === "Active" || a.status === "Draft");
}

function remainingSlots(a, { includeLocked = false } = {}) {
  return (a.slots || []).filter((slot) => {
    if (slot.filmId) return false;
    if (slot.status === "guaranteed" || slot.status === "option-open" || slot.status === "optional")
      return true;
    return includeLocked && slot.status === "option-locked";
  });
}

function filmsReleasedOn(a) {
  return (a.fulfillment || []).filter((x) => x.released).length;
}

export function agreementIsExclusiveForFilm(a, filmIndex) {
  const mode = a?.terms?.exclusivity || "none";
  if (mode === "none") return false;
  if (mode === "term" || mode === "per-release") return true;
  if (mode === "first-release") return filmIndex === 0;
  return false;
}

function disburseFinancing(s, a, pay) {
  const fin = a.financing;
  if (fin.grant.amount > 0 && !fin.grant.disbursed) {
    pay(s, null, "Distribution grant", fin.grant.amount);
    fin.grant.disbursed = true;
    fin.grant.ledgerKey = "grant:" + a.id;
  }
  if (fin.advance.amount > 0 && !fin.advance.disbursed) {
    pay(s, null, "Distribution Advance", fin.advance.amount);
    fin.advance.disbursed = true;
    fin.advance.ledgerKey = "advance:" + a.id;
  }
  if (fin.revolver.limit > 0 && !fin.revolver.opened) {
    const facility = {
      id: s.distribution.nextFacilityId++,
      agreementId: a.id,
      entityId: a.entityId,
      name: a.counterparty.name + " revolving credit",
      limit: fin.revolver.limit,
      drawn: 0,
      apr: 0.08,
      openedWeek: s.week,
      repayByWeek: s.week + fin.revolver.years * 52,
      status: "Open",
    };
    s.distribution.facilities.push(facility);
    fin.revolver.facilityId = facility.id;
    fin.revolver.opened = true;
    fin.revolver.repayByWeek = facility.repayByWeek;
  }
}

export function createAgreement(s, spec, pay, { sign = false } = {}) {
  initDistribution(s);
  const agreement = buildAgreement(s, spec);
  s.distribution.agreements.push(agreement);
  agreement.history.push({ week: s.week, text: "Drafted " + agreement.title });
  if (sign) signAgreement(s, agreement.id, pay);
  return agreement;
}

export function signAgreement(s, id, pay) {
  const a = getAgreement(s, id);
  check(a, "Agreement not found");
  check(a.status === "Draft" || a.status === "Active", "This agreement cannot be signed");
  if (a.status === "Active") return a;
  a.status = "Active";
  a.signedWeek = a.signedWeek ?? s.week;
  a.startWeek = a.startWeek != null && a.startWeek > s.week ? a.startWeek : s.week;
  disburseFinancing(s, a, pay);
  a.history.push({ week: s.week, text: "Signed with " + a.counterparty.name });
  news(s, s.studio + " signed a distribution agreement with " + a.counterparty.name);
  return a;
}

export function renewAgreement(s, id, extraWeeks, pay) {
  const a = getAgreement(s, id);
  check(a && (a.status === "Active" || a.status === "Expired"), "Choose an agreement to renew");
  a.endWeek = Math.max(a.endWeek, s.week) + Math.max(26, int(extraWeeks, 52));
  a.status = "Active";
  a.history.push({ week: s.week, text: "Renewed through " + date(s, a.endWeek) });
  news(s, a.title + " renewed");
  return a;
}

export function terminateAgreement(s, id) {
  const a = getAgreement(s, id);
  check(a && a.status === "Active", "Choose an active agreement");
  a.status = "Terminated";
  a.history.push({ week: s.week, text: "Terminated" });
  news(s, a.title + " ended");
  return a;
}

function filmEntityId(f) {
  return f?.subsidiaryId ?? null;
}

export function agreementsForFilm(s, f) {
  initDistribution(s);
  const entity = filmEntityId(f);
  return s.distribution.agreements.filter(
    (a) =>
      a.status === "Active" &&
      String(a.entityId ?? "") === String(entity ?? "") &&
      s.week <= a.endWeek,
  );
}

export function attachedAgreement(s, f) {
  if (!f) return null;
  if (f.distributionAgreementId) return getAgreement(s, f.distributionAgreementId);
  const booking = getBookingForFilm(s, f.id);
  if (booking?.agreementId) return getAgreement(s, booking.agreementId);
  return null;
}

export function attachFilmToAgreement(s, agreementId, filmId) {
  const a = getAgreement(s, agreementId);
  const f = (s.films || []).find((x) => x.id === +filmId);
  check(a && a.status === "Active", "Choose an active distribution agreement");
  check(f, "Choose a film");
  check(
    String(a.entityId ?? "") === String(filmEntityId(f) ?? ""),
    "This agreement belongs to a different studio label",
  );
  check(!f.original && f.strategy !== "Streaming", "Streaming titles do not use theatrical agreements");
  if ((a.filmIds || []).includes(f.id)) return a;
  const slot = remainingSlots(a)[0];
  check(slot, "No remaining film slots on this agreement");
  slot.filmId = f.id;
  slot.status = "exercised";
  a.filmIds.push(f.id);
  f.distributionAgreementId = a.id;
  f.legacyDistribution = false;
  a.history.push({ week: s.week, text: "Attached " + f.title });
  return a;
}

export function detachFilmFromAgreement(s, filmId) {
  const f = (s.films || []).find((x) => x.id === +filmId);
  check(f, "Choose a film");
  const a = attachedAgreement(s, f);
  if (!a) return null;
  check(!["In theaters", "Library"].includes(f.stage), "Released films keep their distribution terms");
  const slot = (a.slots || []).find((x) => x.filmId === f.id);
  if (slot) {
    slot.filmId = null;
    slot.status = slot.kind === "option" ? "option-open" : slot.kind;
  }
  a.filmIds = (a.filmIds || []).filter((id) => id !== f.id);
  delete f.distributionAgreementId;
  return a;
}

export function requiredAgreementForFilm(s, f) {
  const attached = attachedAgreement(s, f);
  if (attached) return attached;
  const candidates = agreementsForFilm(s, f).filter((a) => remainingSlots(a).length);
  const exclusiveFirst = candidates.find(
    (a) => a.terms.exclusivity === "first-release" && filmsReleasedOn(a) === 0,
  );
  if (exclusiveFirst) return exclusiveFirst;
  const termExclusive = candidates.find((a) => a.terms.exclusivity === "term");
  return termExclusive || null;
}

export function checkBookingNotice(s, f, releaseWeek) {
  const a = attachedAgreement(s, f) || requiredAgreementForFilm(s, f);
  if (!a || a.legacy) return { ok: true, weeks: 0, agreement: a };
  if (releaseWeek == null)
    return { ok: true, weeks: a.terms.bookingNoticeWeeks || 0, wait: null, agreement: a, message: "" };
  const need = a.terms.bookingNoticeWeeks || 0;
  const wait = releaseWeek - s.week;
  return {
    ok: wait >= need,
    weeks: need,
    wait,
    agreement: a,
    message:
      wait >= need
        ? ""
        : a.counterparty.name + " requires " + need + " weeks booking notice",
  };
}

export function checkCommitmentConflicts(s, f, releaseWeek) {
  const conflicts = [];
  const a = attachedAgreement(s, f) || requiredAgreementForFilm(s, f);
  if (a) {
    if (releaseWeek == null) {
      conflicts.push(
        a.title +
          " expects a theatrical date between " +
          date(s, a.startWeek) +
          " and " +
          date(s, a.endWeek),
      );
      if ((a.terms.minRunWeeks || 0) > 0 && (f.release != null || getBookingForFilm(s, f.id)))
        conflicts.push(
          a.counterparty.name +
            " booked a minimum " +
            a.terms.minRunWeeks +
            "-week theatrical run",
        );
    } else {
      if (releaseWeek < a.startWeek)
        conflicts.push(a.title + " does not start until " + date(s, a.startWeek));
      if (releaseWeek > a.endWeek)
        conflicts.push(a.title + " expires before this release date");
    }
    if (!remainingSlots(a).length && !(a.filmIds || []).includes(f.id))
      conflicts.push(a.title + " has no remaining film slots");
  }
  for (const other of s.distribution?.agreements || []) {
    if (!a || other.id === a.id || other.status !== "Active") continue;
    if (other.terms.exclusivity !== "term") continue;
    if (String(other.entityId ?? "") !== String(filmEntityId(f) ?? "")) continue;
    if (releaseWeek == null) {
      conflicts.push(other.counterparty.name + " holds exclusive theatrical rights during this agreement");
      continue;
    }
    if (releaseWeek >= other.startWeek && releaseWeek <= other.endWeek)
      conflicts.push(other.counterparty.name + " holds exclusive theatrical rights in this window");
  }
  return { ok: conflicts.length === 0, conflicts, agreement: a };
}

export function checkRescheduleEligibility(s, f, releaseWeek, strategy = f?.strategy) {
  if (!f || strategy === "Streaming" || f.original) return { ok: true, reasons: [], agreement: null };
  initDistribution(s);
  const notice = checkBookingNotice(s, f, releaseWeek);
  const commit = checkCommitmentConflicts(s, f, releaseWeek);
  const reasons = [];
  if (!notice.ok) reasons.push(notice.message);
  reasons.push(...commit.conflicts);
  const a = notice.agreement || commit.agreement;
  if (a && a.terms.domestic === false && a.terms.international === false)
    reasons.push("This agreement grants no theatrical territories");
  return { ok: reasons.length === 0, reasons, agreement: a, notice, commit, formatNotes: formatReleaseNotes(s, f, a) };
}

export function updateBookingReleaseWeek(s, filmId, releaseWeek, status) {
  initDistribution(s);
  const booking = getBookingForFilm(s, filmId);
  if (!booking || booking.status === "Completed") return booking;
  if (releaseWeek != null) booking.releaseWeek = releaseWeek;
  if (status) booking.status = status;
  return booking;
}

export function checkReleaseEligibility(s, f, releaseWeek, strategy = f?.strategy) {
  if (!f || strategy === "Streaming" || f.original) return { ok: true, agreement: null };
  initDistribution(s);
  const notice = checkBookingNotice(s, f, releaseWeek);
  const commit = checkCommitmentConflicts(s, f, releaseWeek);
  const reasons = [];
  if (!notice.ok) reasons.push(notice.message);
  reasons.push(...commit.conflicts);
  const a = notice.agreement || commit.agreement;
  if (a && a.terms.domestic === false && a.terms.international === false)
    reasons.push("This agreement grants no theatrical territories");
  const formatNotes = formatReleaseNotes(s, f, a);
  return { ok: reasons.length === 0, reasons, agreement: a, formatNotes };
}

export function bookTheatricalRelease(s, f, releaseWeek) {
  initDistribution(s);
  const required = requiredAgreementForFilm(s, f);
  if (required && !attachedAgreement(s, f)) attachFilmToAgreement(s, required.id, f.id);
  const eligibility = checkReleaseEligibility(s, f, releaseWeek, f.strategy);
  check(eligibility.ok, eligibility.reasons[0] || "This film cannot be booked");
  const a = attachedAgreement(s, f);
  const booking = {
    id: s.distribution.nextBookingId++,
    filmId: f.id,
    agreementId: a?.id ?? null,
    entityId: filmEntityId(f),
    releaseWeek,
    theaters: a?.terms.guaranteedTheaters ?? (f.strategy === "Limited" ? 80 : 500),
    screens: a?.terms.guaranteedScreens ?? (f.strategy === "Limited" ? 400 : 3000),
    territories: a?.territories || { domestic: true, international: true },
    status: "Booked",
    legacy: !a,
    formats: [STANDARD_THEATRICAL_FORMAT, ...(f.releaseFormats || [])],
    formatCommitments: agreementFormatTerms(a),
    formatSummary: formatCommitmentSummary(a),
  };
  s.distribution.bookings = s.distribution.bookings.filter((b) => b.filmId !== f.id || b.status === "Completed");
  s.distribution.bookings.push(booking);
  if (!a) f.legacyDistribution = f.legacyDistribution !== false;
  return booking;
}

export function theatricalStudioShare(s, f, rentalLift = 0) {
  const a = attachedAgreement(s, f);
  if (!a || a.legacy || f.legacyDistribution) return 0.45 + (rentalLift || 0);
  if (a.kind === "self") return 0.45 + (rentalLift || 0);
  const studio = clampShare(a.terms.studioShare ?? 0.45);
  const fee = clampShare(a.terms.distributionFee || 0);
  if (a.kind === "third-party" || a.kind === "co-distribution")
    return clampShare(studio > 0 ? studio : 0.45 * (1 - fee));
  return studio;
}

export function theatricalReachModifier(s, f) {
  const a = attachedAgreement(s, f);
  if (!a || a.legacy || f.legacyDistribution) return 1;
  const screens = a.terms.guaranteedScreens || 3000;
  const baseline = f.strategy === "Limited" ? 400 : 3000;
  let reach = Math.max(0.55, Math.min(1.28, screens / baseline));
  const terr = a.territories || {};
  if (terr.domestic && !terr.international) reach *= 0.62;
  if (!terr.domestic && terr.international) reach *= 0.7;
  if (a.kind === "exhibition") {
    const chain = findExhibitor(a.counterparty.id);
    if (chain) reach *= chain.reach;
    if (agreementIsExclusiveForFilm(a, filmsReleasedOn(a))) reach *= 0.92;
  }
  reach *= formatScreenReachModifier(s, f, a);
  return reach;
}

function formatScreenReachModifier(s, f, a) {
  const ft = agreementFormatTerms(a);
  if (!ft) return 1;
  const formats = f.releaseFormats || [];
  let extra = 0;
  for (const fmt of formats) extra += ft.guaranteedScreens?.[fmt] || 0;
  let boost = extra > 0 ? Math.min(0.08, extra / 2500) : 0;
  const weekIndex = Math.max(1, (f.weekly || []).length || 1);
  if (formatExclusivityActive(ft, f, weekIndex)) boost += 0.02;
  return 1 + boost;
}

function formatExclusivityActive(ft, f, weekIndex) {
  if (!ft || ft.exclusivity === "none") return false;
  const formats = f.releaseFormats || [];
  const exclusive = (ft.exclusivityFormats || []).filter((fmt) => formats.includes(fmt));
  if (!exclusive.length) return false;
  if (ft.exclusivity === "run") return true;
  return weekIndex <= Math.max(1, ft.exclusivityWeeks || 2);
}

export function formatReleaseNotes(s, f, agreement = attachedAgreement(s, f)) {
  const notes = [];
  const formats = f?.releaseFormats || [];
  for (const fmt of formats) {
    if (!isFormatAvailable(s, fmt)) notes.push(formatAvailability(s, fmt).reason);
  }
  const ft = agreementFormatTerms(agreement);
  if (ft) {
    const uncovered = formats.filter((fmt) => !(ft.formats || []).includes(fmt));
    if (uncovered.length)
      notes.push(
        (agreement.counterparty?.name || "This partner") +
          " did not commit " +
          uncovered.join(", ") +
          " screens on this deal",
      );
    const summary = formatCommitmentSummary(agreement);
    if (summary) notes.push(summary);
  }
  return notes;
}

export function theatricalFormatEconomics(s, f, weeklyGross, baseShare) {
  const formats = f.releaseFormats || [];
  const multi = calculateMultiFormatLift(s, f.strategy || "Wide", formats, f.genre);
  const a = attachedAgreement(s, f);
  const ft = agreementFormatTerms(a);
  const gross = Math.max(0, Number(weeklyGross) || 0);
  let license = 0;
  if (multi.multiplier > 1 && multi.breakdown?.length) {
    const liftGross = gross - gross / multi.multiplier;
    const netTotal = multi.breakdown.reduce((n, b) => n + (b.netLift || 0), 0) || 1;
    for (const row of multi.breakdown) {
      if (row.kind === "third-party" && row.licenseShare)
        license += liftGross * (row.netLift / netTotal) * row.licenseShare;
    }
  }
  license = Math.round(license);

  if (!ft || multi.multiplier <= 1) {
    return {
      studioReceipts: Math.max(0, Math.round(gross * baseShare) - license),
      license,
      multiplier: multi.multiplier,
      formats: multi.formats,
      baseShare,
      premiumShare: baseShare,
      liftGross: 0,
    };
  }

  const included = new Set((ft.formats || []).filter((fmt) => PREMIUM_FORMATS.includes(fmt)));
  const coveredLift = (multi.breakdown || [])
    .filter((b) => included.has(b.format))
    .reduce((n, b) => n + (b.netLift || 0), 0);
  const totalLift = (multi.breakdown || []).reduce((n, b) => n + (b.netLift || 0), 0) || 1;
  const coveredShareOfLift = Math.max(0, Math.min(1, coveredLift / totalLift));
  const liftGross = gross - gross / multi.multiplier;
  const coveredLiftGross = liftGross * coveredShareOfLift;
  const uncoveredLiftGross = liftGross - coveredLiftGross;
  const baseGross = gross - liftGross;
  let premiumShare = ft.premiumStudioShare ?? baseShare;
  const weekIndex = Math.max(1, (f.weekly || []).length || 1);
  if (formatExclusivityActive(ft, f, weekIndex)) premiumShare = Math.min(1, premiumShare + 0.03);
  const studioReceipts = Math.max(
    0,
    Math.round(baseGross * baseShare + coveredLiftGross * premiumShare + uncoveredLiftGross * baseShare) - license,
  );
  return {
    studioReceipts,
    license,
    multiplier: multi.multiplier,
    formats: multi.formats,
    baseShare,
    premiumShare,
    liftGross: Math.round(liftGross),
    coveredLiftGross: Math.round(coveredLiftGross),
  };
}

export function minTheatricalRunWeeks(s, f) {
  const a = attachedAgreement(s, f);
  if (!a || a.legacy || f.legacyDistribution) return 0;
  return a.terms.minRunWeeks || 0;
}

export function marketingCostShare(s, f) {
  const a = attachedAgreement(s, f);
  if (!a || a.legacy) return 1;
  if (a.terms.marketing === "distributor") return 0;
  if (a.terms.marketing === "shared") return (a.terms.marketingShare ?? 50) / 100;
  return 1;
}

export function settleTheatricalWeek(s, f, weeklyGross, pay, remit, rentalLift = 0) {
  const share = theatricalStudioShare(s, f, rentalLift);
  const a = attachedAgreement(s, f);
  const economics = theatricalFormatEconomics(s, f, weeklyGross, share);
  let receipts = economics.studioReceipts;
  if (a && a.financing?.advance?.disbursed) {
    const remaining = Math.max(0, a.financing.advance.amount - (a.financing.advance.recouped || 0));
    const recoup = Math.min(remaining, receipts);
    if (recoup > 0) {
      receipts -= recoup;
      a.financing.advance.recouped = (a.financing.advance.recouped || 0) + recoup;
      pay(s, f, "Distribution Advance recoupment", -recoup, true);
    }
  }
  remit(s, f, "Theatrical rentals", receipts);
  if (a && a.terms.distributionFee > 0) {
    const fee = Math.round(weeklyGross * a.terms.distributionFee);
    if (fee > 0) {
      s.distribution.settlements.push({
        id: s.distribution.nextSettlementId++,
        filmId: f.id,
        agreementId: a.id,
        entityId: filmEntityId(f),
        week: s.week,
        gross: weeklyGross,
        studioReceipts: receipts,
        distributorFee: fee,
        exhibitorShare: Math.round(weeklyGross * (a.terms.exhibitorShare || 0)),
        formats: economics.formats,
        formatLicense: economics.license,
        formatMultiplier: economics.multiplier,
        premiumShare: economics.premiumShare,
      });
    }
  } else if (a) {
    s.distribution.settlements.push({
      id: s.distribution.nextSettlementId++,
      filmId: f.id,
      agreementId: a.id,
      entityId: filmEntityId(f),
      week: s.week,
      gross: weeklyGross,
      studioReceipts: receipts,
      distributorFee: 0,
      exhibitorShare: Math.round(weeklyGross * (a.terms.exhibitorShare || 0)),
      formats: economics.formats,
      formatLicense: economics.license,
      formatMultiplier: economics.multiplier,
      premiumShare: economics.premiumShare,
    });
  }
  return receipts;
}

export function evaluatePerformanceOptions(s, agreement, film) {
  const a = typeof agreement === "object" ? agreement : getAgreement(s, agreement);
  if (!a) return [];
  const activated = [];
  const released = (a.filmIds || [])
    .map((id) => (s.films || []).find((f) => f.id === id))
    .filter(Boolean);
  for (const rule of a.performanceOptions || []) {
    if (rule.triggered) continue;
    const target = film || released[rule.filmIndex] || released[0];
    if (!target) continue;
    const value =
      rule.metric === "domestic" ? target.dom || 0 : (target.dom || 0) + (target.int || 0);
    if (value < rule.threshold) continue;
    rule.triggered = true;
    rule.triggeredWeek = s.week;
    rule.filmId = target.id;
    if (rule.activate === "remaining-options") {
      for (const slot of a.slots || []) {
        if (slot.kind === "option" && slot.status === "option-locked") {
          slot.status = "option-open";
          activated.push(slot);
        }
      }
    }
    a.history.push({
      week: s.week,
      text:
        target.title +
        " reached the " +
        rule.metric +
        " threshold and opened remaining options",
    });
    news(
      s,
      a.counterparty.name +
        " options opened after " +
        target.title +
        " crossed the box office threshold",
    );
  }
  return activated;
}

export function completeTheatricalRun(s, f) {
  initDistribution(s);
  const booking = getBookingForFilm(s, f.id);
  if (booking) booking.status = "Completed";
  const a = attachedAgreement(s, f);
  if (!a) return null;
  const slot = (a.slots || []).find((x) => x.filmId === f.id);
  if (slot) slot.status = "fulfilled";
  a.fulfillment.push({
    filmId: f.id,
    title: f.title,
    week: s.week,
    worldwide: (f.dom || 0) + (f.int || 0),
    domestic: f.dom || 0,
    released: true,
  });
  evaluatePerformanceOptions(s, a, f);
  const guaranteedLeft = (a.slots || []).some(
    (x) => x.kind === "guaranteed" && x.status !== "fulfilled",
  );
  const optionsLeft = (a.slots || []).some(
    (x) => x.kind === "option" && !["fulfilled", "expired"].includes(x.status),
  );
  if (!guaranteedLeft && !optionsLeft) a.status = "Fulfilled";
  return a;
}

export function recordFestivalAcquisitionRights(s, film) {
  initDistribution(s);
  if (!film) return null;
  const existing = s.distribution.rights.find((r) => r.filmId === film.id);
  if (existing) return existing;
  const rec = {
    id: s.distribution.nextRightsId++,
    filmId: film.id,
    entityId: film.subsidiaryId ?? null,
    source: "festival-acquisition",
    distributionOnly: Boolean(film.distributionOnly),
    package: film.rightsPackage || (film.distributionOnly ? "Worldwide theatrical" : "Full film ownership"),
    packageId: film.rightsPackageId || (film.distributionOnly ? "worldwide-theatrical" : "full-ownership"),
    territories: {
      domestic: film.rightsTerritories?.domestic ?? true,
      international: film.rightsTerritories?.international ?? true,
    },
    theatrical: film.theatricalRights ?? true,
    streaming: Boolean(film.streamingRights || film.ipRights?.ownership || !film.distributionOnly),
    homeEntertainment: Boolean(film.homeEntertainmentRights || film.ipRights?.ownership || !film.distributionOnly),
    ipRights: film.ipRights || {
      sequel: !film.distributionOnly,
      remake: !film.distributionOnly,
      television: !film.distributionOnly,
      merchandise: !film.distributionOnly,
      ownership: !film.distributionOnly,
    },
    acquisitionCost: film.acquisitionCost ?? null,
    producerShare: typeof film.producerShare === "number" ? film.producerShare : film.distributionOnly ? 0.5 : 0,
    marketingObligation: film.marketingObligation ?? 0,
    expireWeek: film.rightsExpireWeek ?? null,
    acquiredWeek: s.week,
    theatricalAgreementId: film.distributionAgreementId ?? null,
    revenueCollected: 0,
  };
  s.distribution.rights.push(rec);
  film.distributionRightsId = rec.id;
  return rec;
}

export function sandboxCreateAgreement(s, spec, pay) {
  check(s.mode === "Sandbox", "Custom distribution agreements are available in Sandbox Mode");
  return createAgreement(s, { ...spec, custom: true }, pay, { sign: spec.sign !== false && spec.sign !== "0" });
}

export function drawDistributionCredit(s, facilityId, amount, pay) {
  initDistribution(s);
  const fac = s.distribution.facilities.find((x) => x.id === +facilityId);
  check(fac && fac.status === "Open", "Choose an open distribution credit facility");
  check(s.week <= fac.repayByWeek, "This credit facility has reached its repayment date");
  const n = Math.max(1, int(amount, 0));
  check(fac.drawn + n <= fac.limit, "That draw exceeds the remaining credit");
  pay(s, null, "Distribution credit draw", n);
  fac.drawn += n;
  s.debt = (s.debt || 0) + n;
  const a = getAgreement(s, fac.agreementId);
  if (a) a.financing.revolver.drawn = fac.drawn;
  return n;
}

export function repayDistributionCredit(s, facilityId, amount, pay) {
  initDistribution(s);
  const fac = s.distribution.facilities.find((x) => x.id === +facilityId);
  check(fac && fac.drawn > 0, "No distribution credit balance to repay");
  const n = Math.max(1, Math.min(fac.drawn, int(amount, fac.drawn)));
  pay(s, null, "Distribution credit payment", -n);
  fac.drawn -= n;
  s.debt = Math.max(0, (s.debt || 0) - n);
  const a = getAgreement(s, fac.agreementId);
  if (a) a.financing.revolver.drawn = fac.drawn;
  if (fac.drawn === 0 && s.week >= fac.repayByWeek) fac.status = "Closed";
  return n;
}

export function distributionWeek(s, pay) {
  initDistribution(s);
  for (const a of s.distribution.agreements) {
    if (a.status !== "Active") continue;
    if (s.week > a.endWeek) {
      a.status = "Expired";
      for (const slot of a.slots || []) {
        if (["option-locked", "option-open", "optional", "guaranteed"].includes(slot.status) && !slot.filmId)
          slot.status = "expired";
      }
      news(s, a.title + " expired");
    }
  }
  for (const fac of s.distribution.facilities) {
    if (fac.status !== "Open" || fac.drawn <= 0) continue;
    const weeklyInterest = Math.max(1, Math.round((fac.drawn * (fac.apr || 0.08)) / 52));
    pay(s, null, "Distribution credit interest", -weeklyInterest, true);
    if (s.week >= fac.repayByWeek) {
      try {
        repayDistributionCredit(s, fac.id, fac.drawn, pay);
        news(s, fac.name + " repaid at maturity");
      } catch {
        news(s, fac.name + " is due and still outstanding");
      }
    }
  }
}

export function negotiateOffers(s, film = null) {
  initDistribution(s);
  const exhibitors = availableExhibitors(s).slice(0, 8).map((chain) => ({
    kind: "exhibition",
    counterpartyId: chain.id,
    title: chain.name + " exhibition agreement",
    studioShare: 45,
    exhibitorShare: 55,
    distributionFee: 0,
    guaranteedScreens: chain.screens,
    guaranteedTheaters: Math.round(chain.screens / 8),
    minRunWeeks: 3,
    bookingNoticeWeeks: 6,
    exclusivity: "none",
    marketing: "studio",
    domestic: chain.territories.includes("domestic"),
    international: chain.territories.some((t) => t !== "domestic"),
    guaranteedFilms: 1,
    optionFilms: 0,
  }));
  const distributors = availableDistributors(s)
    .filter((d) => !film || (film.budget || 0) < 80000 || d.fee <= 16)
    .slice(0, 8)
    .map((dist) => ({
      kind: "third-party",
      counterpartyId: dist.id,
      title: dist.name + " distribution agreement",
      studioShare: Math.round(45 * (1 - dist.fee / 100)),
      exhibitorShare: 55,
      distributionFee: dist.fee,
      guaranteedScreens: 3000,
      guaranteedTheaters: 2500,
      minRunWeeks: 3,
      bookingNoticeWeeks: 6,
      exclusivity: "none",
      marketing: "shared",
      marketingShare: 50,
      domestic: true,
      international: dist.territories.includes("international"),
      guaranteedFilms: 1,
      optionFilms: film?.brands?.length ? 1 : 0,
    }));
  return [
    {
      kind: "self",
      counterpartyId: "self",
      title: "Self-distribution",
      studioShare: 45,
      exhibitorShare: 55,
      distributionFee: 0,
      guaranteedScreens: 3000,
      guaranteedTheaters: 2500,
      minRunWeeks: 2,
      bookingNoticeWeeks: 1,
      exclusivity: "none",
      marketing: "studio",
      domestic: true,
      international: true,
      guaranteedFilms: 1,
      optionFilms: 0,
    },
    ...exhibitors,
    ...distributors,
  ];
}

export function distributionSummary(s) {
  initDistribution(s);
  const active = s.distribution.agreements.filter((a) => a.status === "Active");
  return {
    activeAgreements: active.length,
    bookings: s.distribution.bookings.filter((b) => b.status === "Booked" || b.status === "Released").length,
    facilitiesDrawn: s.distribution.facilities.reduce((n, f) => n + (f.drawn || 0), 0),
    festivalRights: s.distribution.rights.length,
    subsidiaryAgreements: active.filter((a) => a.entityId != null).length,
    acquiredCatalogTitles: acquiredLibraryFilms(s).length,
  };
}

export function distributionAction(s, action, d, pay) {
  if (!String(action || "").startsWith("dist")) return false;
  initDistribution(s);
  switch (action) {
    case "distNegotiate": {
      const spec = parseAgreementSpec(s, d);
      const a = createAgreement(s, spec, pay, { sign: true });
      if (d.filmId) attachFilmToAgreement(s, a.id, d.filmId);
      return true;
    }
    case "distSelf": {
      const a = createAgreement(
        s,
        parseAgreementSpec(s, { ...d, kind: "self", title: d.title || "Self-distribution" }),
        pay,
        { sign: true },
      );
      if (d.filmId) attachFilmToAgreement(s, a.id, d.filmId);
      return true;
    }
    case "distAttach":
      attachFilmToAgreement(s, d.agreementId || d.id, d.filmId);
      return true;
    case "distDetach":
      detachFilmFromAgreement(s, d.filmId || d.id);
      return true;
    case "distRenew":
      renewAgreement(s, d.id, d.weeks, pay);
      return true;
    case "distEnd":
      terminateAgreement(s, d.id);
      return true;
    case "distDraw": {
      const fac = s.distribution.facilities.find((x) => x.id === +(d.facilityId || d.id));
      const amount = d.amount != null && d.amount !== "" ? d.amount : Math.max(1, (fac?.limit || 0) - (fac?.drawn || 0));
      drawDistributionCredit(s, d.facilityId || d.id, amount, pay);
      return true;
    }
    case "distRepay": {
      const fac = s.distribution.facilities.find((x) => x.id === +(d.facilityId || d.id));
      const amount = d.amount != null && d.amount !== "" ? d.amount : fac?.drawn || 0;
      repayDistributionCredit(s, d.facilityId || d.id, amount, pay);
      return true;
    }
    case "distSandboxCreate":
      sandboxCreateAgreement(s, d, pay);
      return true;
    default:
      return false;
  }
}
