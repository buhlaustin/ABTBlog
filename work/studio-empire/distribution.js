import { renderCacheActive, renderMemo } from "./render-cache.js";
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
import { isSoldStudioFilm } from "./sold-film.js";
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
import {
  ECONOMICS_VERSION,
  exhibitorEconomics,
  distributorEconomics,
  partnerFilmBooking,
  agreementOutlook,
  agreementPerformance,
  backfillAgreementEconomics,
  backfillBookingEconomics,
  paginateList,
  BOOKING_PAGE_SIZE,
} from "./distribution-economics.js";
import {
  DISTRIBUTION_ARM_KIND,
  effectiveDistributionFee,
  premiumFormatReceiptBoost,
} from "./operating-division-benefits.js";

export {
  ECONOMICS_VERSION,
  exhibitorEconomics,
  distributorEconomics,
  partnerFilmBooking,
  agreementOutlook,
  agreementPerformance,
  paginateList,
  BOOKING_PAGE_SIZE,
};

export const DISTRIBUTION_MODEL_VERSION = 2;

export const STREAMING_LICENSE_KIND = "streaming-license";

export const AGREEMENT_KINDS = [
  "self",
  "third-party",
  "exhibition",
  "co-distribution",
  STREAMING_LICENSE_KIND,
];

export function isStreamingLicenseAgreement(agreement) {
  return Boolean(agreement) && agreement.kind === STREAMING_LICENSE_KIND;
}

function theatricalAgreement(agreement) {
  return agreement && !isStreamingLicenseAgreement(agreement) ? agreement : null;
}

export const THEATRICAL_AGREEMENT_KINDS = [
  "exhibition",
  "third-party",
  "co-distribution",
];

export const DEAL_TYPE_LABELS = {
  self: "Self-Distribution",
  exhibition: "Direct Exhibition (Cinema Chain / Multi-Chain)",
  "third-party": "Third-Party Studio Distribution",
  "co-distribution": "Co-Distribution",
  "streaming-license": "Streaming license",
};

export const DEAL_TYPE_HINTS = {
  exhibition: "Book one cinema chain or several chains together on a single exhibition deal. Distributor and co-distribution partner stay N/A.",
  "third-party": "An outside studio distributes the film. Cinema chains and the co-distribution partner stay N/A.",
  "co-distribution": "Share the release with a co-distribution partner. Cinema chains and a separate distributor stay N/A.",
};

export const EXCLUSIVITY_MODES = [
  "none",
  "first-release",
  "per-release",
  "term",
];

export const EXCLUSIVITY_LABELS = {
  none: "None",
  "first-release": "First release only",
  "per-release": "Each attached film",
  term: "Entire agreement term",
};

export const MARKETING_RESPONSIBILITIES = ["studio", "distributor", "shared"];

export const MARKETING_LABELS = {
  studio: "Studio pays",
  distributor: "Distributor pays",
  shared: "Shared",
};

export const FORMAT_EXCLUSIVITY_MODES = ["none", "opening", "run"];

export const FORMAT_EXCLUSIVITY_LABELS = {
  none: "None",
  opening: "Chain-Exclusive Opening Window",
  run: "Entire theatrical run",
};

export function dealFormats() {
  return [STANDARD_THEATRICAL_FORMAT, ...PREMIUM_FORMATS];
}
// Lazy so Novux exhibitor licensing can import cinema chains without a load-time cycle.
export const DEAL_FORMATS = {
  includes(fmt) {
    return dealFormats().includes(fmt);
  },
  [Symbol.iterator]() {
    return dealFormats()[Symbol.iterator]();
  },
};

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

const TERRITORY_LABELS = {
  domestic: "Domestic",
  canada: "Canada",
  uk: "UK",
  europe: "Europe",
  australia: "Australia",
  latam: "Latin America",
  japan: "Japan",
  asia: "Asia",
  international: "International",
};

export function territoryLabel(territories = []) {
  const labels = [...new Set((territories || []).map((t) => TERRITORY_LABELS[t] || t).filter(Boolean))];
  return labels.length ? labels.join(" / ") : "Domestic";
}

/** Real cinema chains with historical operating windows and market terms. */
export const CINEMA_CHAINS = [
  { id: "amc", name: "AMC Theatres", territories: ["domestic"], fromYear: 1920, screens: 8000, reach: 1.08, studioShare: 0.44, bookingNoticeWeeks: 10 },
  { id: "regal", name: "Regal Cinemas", territories: ["domestic"], fromYear: 1989, screens: 7000, reach: 1.06, studioShare: 0.45, bookingNoticeWeeks: 12 },
  { id: "cinemark", name: "Cinemark", territories: ["domestic"], fromYear: 1984, screens: 4500, reach: 1.02, studioShare: 0.47, bookingNoticeWeeks: 8 },
  { id: "cineplex", name: "Cineplex", territories: ["canada"], fromYear: 2003, screens: 1650, reach: 0.92, studioShare: 0.43, bookingNoticeWeeks: 8 },
  { id: "odeon", name: "Odeon Cinemas", territories: ["uk", "europe"], fromYear: 1930, screens: 2500, reach: 0.9, studioShare: 0.44, bookingNoticeWeeks: 6 },
  { id: "vue", name: "Vue International", territories: ["uk", "europe"], fromYear: 2003, screens: 1800, reach: 0.86, studioShare: 0.46, bookingNoticeWeeks: 6 },
  { id: "cineworld", name: "Cineworld", territories: ["uk", "europe"], fromYear: 1995, screens: 2200, reach: 0.88, studioShare: 0.45, bookingNoticeWeeks: 8 },
  { id: "pathe", name: "Pathé", territories: ["europe"], fromYear: 1896, screens: 1200, reach: 0.84, studioShare: 0.42, bookingNoticeWeeks: 6 },
  { id: "hoyts", name: "Hoyts", territories: ["australia"], fromYear: 1909, screens: 450, reach: 0.78, studioShare: 0.46, bookingNoticeWeeks: 5 },
  { id: "event", name: "Event Cinemas", territories: ["australia"], fromYear: 1913, screens: 600, reach: 0.8, studioShare: 0.45, bookingNoticeWeeks: 5 },
  { id: "alamo", name: "Alamo Drafthouse", territories: ["domestic"], fromYear: 1997, screens: 400, reach: 0.72, studioShare: 0.48, bookingNoticeWeeks: 4 },
  { id: "landmark", name: "Landmark Theatres", territories: ["domestic"], fromYear: 1974, screens: 220, reach: 0.68, studioShare: 0.48, bookingNoticeWeeks: 4 },
  { id: "marcus", name: "Marcus Theatres", territories: ["domestic"], fromYear: 1935, screens: 1100, reach: 0.8, studioShare: 0.47, bookingNoticeWeeks: 6 },
  { id: "showcase", name: "Showcase Cinemas", territories: ["domestic", "uk"], fromYear: 1968, screens: 900, reach: 0.78, studioShare: 0.46, bookingNoticeWeeks: 6 },
  { id: "cinemex", name: "Cinemex", territories: ["latam"], fromYear: 1995, screens: 3000, reach: 0.82, studioShare: 0.43, bookingNoticeWeeks: 7 },
  { id: "cinepolis", name: "Cinépolis", territories: ["latam", "domestic"], fromYear: 1971, screens: 4000, reach: 0.86, studioShare: 0.44, bookingNoticeWeeks: 8 },
  { id: "toho", name: "TOHO Cinemas", territories: ["japan"], fromYear: 1950, screens: 700, reach: 0.8, studioShare: 0.42, bookingNoticeWeeks: 8 },
  { id: "cgv", name: "CGV", territories: ["asia"], fromYear: 1998, screens: 3500, reach: 0.84, studioShare: 0.43, bookingNoticeWeeks: 7 },
];

const DISTRIBUTOR_META = {
  "Walt Disney Pictures": { fromYear: 1923, fee: 22, territories: ["domestic", "international"], bookingNoticeWeeks: 12, screens: 4200, domesticScreens: 4200, internationalScreens: 12000 },
  "Marvel Studios": { fromYear: 2008, fee: 21, territories: ["domestic", "international"], bookingNoticeWeeks: 10, screens: 4000, domesticScreens: 4000, internationalScreens: 11000 },
  "Pixar Animation Studios": { fromYear: 1986, fee: 20, territories: ["domestic", "international"], bookingNoticeWeeks: 9, screens: 3200, domesticScreens: 3200, internationalScreens: 9000 },
  Lucasfilm: { fromYear: 1971, fee: 21, territories: ["domestic", "international"], bookingNoticeWeeks: 10, screens: 3600, domesticScreens: 3600, internationalScreens: 10000 },
  "20th Century Studios": { fromYear: 1935, fee: 20, territories: ["domestic", "international"], bookingNoticeWeeks: 8, screens: 3700, domesticScreens: 3700, internationalScreens: 9800 },
  "Searchlight Pictures": { fromYear: 1994, fee: 17, territories: ["domestic", "international"], bookingNoticeWeeks: 6, screens: 1400, domesticScreens: 1400, internationalScreens: 2800 },
  "Universal Pictures": { fromYear: 1912, fee: 21, territories: ["domestic", "international"], bookingNoticeWeeks: 10, screens: 4000, domesticScreens: 4000, internationalScreens: 11500 },
  Illumination: { fromYear: 2007, fee: 19, territories: ["domestic", "international"], bookingNoticeWeeks: 8, screens: 3400, domesticScreens: 3400, internationalScreens: 8600 },
  "DreamWorks Animation": { fromYear: 1994, fee: 19, territories: ["domestic", "international"], bookingNoticeWeeks: 8, screens: 3300, domesticScreens: 3300, internationalScreens: 8400 },
  "Focus Features": { fromYear: 2002, fee: 17, territories: ["domestic", "international"], bookingNoticeWeeks: 6, screens: 1300, domesticScreens: 1300, internationalScreens: 2600 },
  "Warner Bros. Pictures": { fromYear: 1923, fee: 22, territories: ["domestic", "international"], bookingNoticeWeeks: 11, screens: 4100, domesticScreens: 4100, internationalScreens: 11800 },
  "New Line Cinema": { fromYear: 1967, fee: 18, territories: ["domestic", "international"], bookingNoticeWeeks: 7, screens: 2600, domesticScreens: 2600, internationalScreens: 5200 },
  "Columbia Pictures": { fromYear: 1924, fee: 21, territories: ["domestic", "international"], bookingNoticeWeeks: 10, screens: 3900, domesticScreens: 3900, internationalScreens: 10800 },
  "Sony Pictures Animation": { fromYear: 2002, fee: 19, territories: ["domestic", "international"], bookingNoticeWeeks: 8, screens: 3000, domesticScreens: 3000, internationalScreens: 7600 },
  "Paramount Pictures": { fromYear: 1912, fee: 20, territories: ["domestic", "international"], bookingNoticeWeeks: 9, screens: 3800, domesticScreens: 3800, internationalScreens: 10200 },
  Lionsgate: { fromYear: 1997, fee: 18, territories: ["domestic", "international"], bookingNoticeWeeks: 7, screens: 2400, domesticScreens: 2400, internationalScreens: 4800 },
  A24: { fromYear: 2012, fee: 16, territories: ["domestic", "international"], bookingNoticeWeeks: 5, screens: 1200, domesticScreens: 1200, internationalScreens: 2200 },
  "Metro-Goldwyn-Mayer": { fromYear: 1924, fee: 18, territories: ["domestic", "international"], bookingNoticeWeeks: 7, screens: 2200, domesticScreens: 2200, internationalScreens: 4600 },
  "Blumhouse Productions": { fromYear: 2000, fee: 16, territories: ["domestic", "international"], bookingNoticeWeeks: 5, screens: 1800, domesticScreens: 1800, internationalScreens: 2400 },
  Neon: { fromYear: 2017, fee: 15, territories: ["domestic"], bookingNoticeWeeks: 4, screens: 800, domesticScreens: 800, internationalScreens: 0 },
  "Bleecker Street": { fromYear: 2014, fee: 15, territories: ["domestic"], bookingNoticeWeeks: 4, screens: 600, domesticScreens: 600, internationalScreens: 0 },
  "Roadside Attractions": { fromYear: 2003, fee: 15, territories: ["domestic"], bookingNoticeWeeks: 4, screens: 550, domesticScreens: 550, internationalScreens: 0 },
  "IFC Films": { fromYear: 2000, fee: 15, territories: ["domestic"], bookingNoticeWeeks: 4, screens: 500, domesticScreens: 500, internationalScreens: 0 },
  Magnolia: { fromYear: 2001, fee: 15, territories: ["domestic"], bookingNoticeWeeks: 4, screens: 500, domesticScreens: 500, internationalScreens: 0 },
  "Sony Pictures Classics": { fromYear: 1992, fee: 16, territories: ["domestic", "international"], bookingNoticeWeeks: 5, screens: 900, domesticScreens: 900, internationalScreens: 1600 },
  "Amazon MGM Studios": { fromYear: 2023, fee: 20, territories: ["domestic", "international"], bookingNoticeWeeks: 8, screens: 2800, domesticScreens: 2800, internationalScreens: 6400 },
};

export const DISTRIBUTORS = [
  ...studios.map((name) => ({
    id: slug(name),
    name,
    ...(DISTRIBUTOR_META[name] || {
      fromYear: 1990,
      fee: 18,
      territories: ["domestic", "international"],
      bookingNoticeWeeks: 6,
      screens: 2000,
      domesticScreens: 2000,
      internationalScreens: 4200,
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

function providedNumber(value) {
  return value != null && value !== "";
}

function resolveScreenGuarantees(raw, defaults, territories) {
  const domesticOn = territories?.domestic !== false;
  const internationalOn = Boolean(territories?.international);
  const guaranteedDomesticScreens = Math.max(
    1,
    int(
      raw.guaranteedDomesticScreens,
      defaults.guaranteedDomesticScreens || Math.max(1, Math.round((defaults.guaranteedScreens || 3000) * 0.35)),
    ),
  );
  let guaranteedScreens = Math.max(1, int(raw.guaranteedScreens, defaults.guaranteedScreens));
  let guaranteedInternationalScreens;
  if (providedNumber(raw.guaranteedInternationalScreens)) {
    guaranteedInternationalScreens = Math.max(0, int(raw.guaranteedInternationalScreens, 0));
  } else if (!internationalOn) {
    guaranteedInternationalScreens = 0;
  } else if (providedNumber(raw.guaranteedScreens)) {
    const domesticCount = domesticOn ? guaranteedDomesticScreens : 0;
    guaranteedInternationalScreens = Math.max(0, guaranteedScreens - domesticCount);
  } else {
    guaranteedInternationalScreens = Math.max(0, int(defaults.guaranteedInternationalScreens, 0));
  }
  const domesticCount = domesticOn ? guaranteedDomesticScreens : 0;
  guaranteedScreens = Math.max(1, guaranteedScreens, domesticCount + guaranteedInternationalScreens);
  return { guaranteedScreens, guaranteedDomesticScreens, guaranteedInternationalScreens };
}

function syncAgreementScreenGuarantees(agreement) {
  if (!agreement?.terms) return agreement;
  const terms = agreement.terms;
  const domesticOn = agreement.territories?.domestic !== false && terms.domestic !== false;
  const internationalOn = Boolean(agreement.territories?.international || terms.international);
  const domesticCount = domesticOn ? Math.max(0, terms.guaranteedDomesticScreens || 0) : 0;
  if (!internationalOn) terms.guaranteedInternationalScreens = 0;
  else {
    terms.guaranteedInternationalScreens = Math.max(
      0,
      (terms.guaranteedScreens || 0) - domesticCount,
    );
  }
  terms.guaranteedScreens = Math.max(
    1,
    terms.guaranteedScreens || 0,
    domesticCount + (terms.guaranteedInternationalScreens || 0),
  );
  return agreement;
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
  if (renderCacheActive() && s.distribution) {
    return renderMemo("distribution:init", () => initDistributionPass(s));
  }
  return initDistributionPass(s);
}

function initDistributionPass(s) {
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
  if (d.pendingRenewal != null && typeof d.pendingRenewal !== "object") d.pendingRenewal = null;
  for (const a of d.agreements) {
    backfillAgreementRecord(a);
    backfillAgreementEconomics(a);
  }
  for (const b of d.bookings) backfillBookingEconomics(b);
  let existingBookings = null;
  for (const f of s.films || []) {
    backfillFilmSchedule(f);
    if (f && f.legacyDistribution !== false && studioDistributesFilm(f) &&
        (f.release != null || ["Scheduled", "In theaters", "Library", "Streaming"].includes(f.stage)) &&
        !f.distributionAgreementId && !existingBookings) {
      existingBookings = distributionRowsByFilm(s, "bookings");
    }
    const previousBookings = s.distribution.bookings;
    const previousLength = previousBookings.length;
    backfillFilmDistribution(s, f, existingBookings);
    if (existingBookings && s.distribution.bookings.length !== previousLength) {
      // A legacy booking was appended; keep this pass's lookup in sync.
      const added = s.distribution.bookings[s.distribution.bookings.length - 1];
      if (!Number.isNaN(added.filmId)) {
        const list = existingBookings.get(added.filmId);
        if (list) list.push(added);
        else existingBookings.set(added.filmId, [added]);
      }
      const cached = distributionFilmIndexes.get(s)?.bookings;
      if (cached && cached.rows === s.distribution.bookings && cached.refs.length === previousLength) {
        cached.refs.push(added);
        cached.ids.push(added.filmId);
      }
    }
  }
  for (const f of s.corporate?.acquiredLibrary || []) {
    if (f && f.distributionAgreementId == null && f.legacyDistribution !== true) {
      f.legacyDistribution = true;
    }
  }
  dropSoldFilmLegacyBookings(s);
  reconcileDistributionAssignments(s);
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
    backfillBookingEconomics(b);
  }
  for (const a of s.distribution?.agreements || []) {
    backfillAgreementRecord(a);
    backfillAgreementEconomics(a);
    maybeFulfillAgreement(s, a);
  }
  dropSoldFilmLegacyBookings(s);
  reconcileDistributionAssignments(s);
  s.distribution.version = DISTRIBUTION_MODEL_VERSION;
  return s;
}

function backfillAgreementRecord(a) {
  if (!a) return a;
  if (!Array.isArray(a.history)) a.history = [];
  if (!Array.isArray(a.filmIds)) a.filmIds = [];
  if (!Array.isArray(a.fulfillment)) a.fulfillment = [];
  if (!a.terms || typeof a.terms !== "object") a.terms = {};
  if (!Array.isArray(a.performanceOptions)) a.performanceOptions = [];
  if (isStreamingLicenseAgreement(a)) {
    if (!Array.isArray(a.slots)) a.slots = [];
    return a;
  }
  const guaranteed = Math.max(0, int(a.guaranteedFilms, 0));
  const options = Math.max(0, int(a.optionFilms, 0));
  const optional = Math.max(0, int(a.optionalFilms, 0));
  if (!Array.isArray(a.slots) || !a.slots.length) {
    a.slots = normalizeSlots(Math.max(1, guaranteed || 1), options, optional);
    if (!a.guaranteedFilms) a.guaranteedFilms = 1;
  } else {
    if (a.optionFilms == null) a.optionFilms = a.slots.filter((slot) => slot.kind === "option").length;
    if (a.optionalFilms == null) a.optionalFilms = a.slots.filter((slot) => slot.kind === "optional").length;
    if (a.guaranteedFilms == null) a.guaranteedFilms = a.slots.filter((slot) => slot.kind === "guaranteed").length;
  }
  return a;
}

function backfillFilmSchedule(f) {
  if (!f) return;
  if (f.intlRelease == null && f.release != null) f.intlRelease = f.release;
  if (f.unscheduled == null) f.unscheduled = false;
  if (f.heldBooking == null) f.heldBooking = false;
}

function backfillFilmDistribution(s, f, existingBookings = null) {
  if (!f || f.legacyDistribution === false) return;
  if (!studioDistributesFilm(f)) return;
  const releasedOrBooked =
    f.release != null ||
    ["Scheduled", "In theaters", "Library", "Streaming"].includes(f.stage);
  if (!releasedOrBooked) return;
  if (f.intlRelease == null && f.release != null) f.intlRelease = f.release;
  if (f.unscheduled == null) f.unscheduled = false;
  if (f.distributionAgreementId) return;
  f.legacyDistribution = true;
  const existing = existingBookings
    ? rowsForFilm(existingBookings, f.id)[0]
    : (s.distribution.bookings || []).find((b) => b.filmId === f.id);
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
    if (!filter.kind && !filter.includeStreamingLicenses && isStreamingLicenseAgreement(a)) return false;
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

function blankPartner(v) {
  if (v == null) return true;
  const key = String(v).trim().toLowerCase();
  return !key || key === "none" || key === "n/a" || key === "na";
}

function chainRecord(chain, year = 2016) {
  const economics = exhibitorEconomics(chain, year);
  return {
    type: "exhibitor",
    id: chain.id,
    name: chain.name,
    screens: chain.screens,
    territories: chain.territories,
    reach: chain.reach,
    studioShare: economics.studioShare,
    exhibitorShare: economics.exhibitorShare,
    bookingNoticeWeeks: chain.bookingNoticeWeeks,
  };
}

export function collectCinemaChains(raw = {}) {
  const ids = [];
  const push = (value) => {
    if (blankPartner(value)) return;
    const chain = findExhibitor(typeof value === "object" ? value.id || value.name : value);
    if (chain && !ids.includes(chain.id)) ids.push(chain.id);
  };
  const list = (value) => {
    if (Array.isArray(value)) value.forEach(push);
    else if (typeof value === "string" && value.includes(",")) value.split(",").forEach((part) => push(part.trim()));
    else push(value);
  };
  list(raw.exhibitors);
  list(raw.cinemaChains);
  list(raw.counterparties);
  for (const [key, value] of Object.entries(raw)) {
    if (key.startsWith("chain_") && truthyFlag(value)) push(key.slice(6));
  }
  if (!blankPartner(raw.exhibitor)) push(raw.exhibitor);
  if (!blankPartner(raw.counterpartyId) && findExhibitor(raw.counterpartyId)) push(raw.counterpartyId);
  if (!blankPartner(raw.counterparty) && findExhibitor(raw.counterparty)) push(raw.counterparty);
  return ids.map((id) => findExhibitor(id)).filter(Boolean);
}

function yearFrom(yearOrState) {
  if (typeof yearOrState === "number" && Number.isFinite(yearOrState)) return yearOrState;
  if (yearOrState && typeof yearOrState === "object") return yearOf(yearOrState);
  return 2016;
}

function combineExhibitors(chains, year = 2016) {
  const records = chains.map((chain) => chainRecord(chain, year));
  const screens = records.reduce((n, c) => n + (c.screens || 0), 0);
  const territories = [...new Set(records.flatMap((c) => c.territories || []))];
  const weight = screens || 1;
  const studioShare = records.reduce((n, c) => n + (c.studioShare || 0.55) * (c.screens || 0), 0) / weight;
  const reach = records.reduce((n, c) => n + (c.reach || 1) * (c.screens || 0), 0) / weight;
  const bookingNoticeWeeks = Math.max(...records.map((c) => c.bookingNoticeWeeks || 0), 0);
  return {
    type: "exhibitor",
    id: records[0].id,
    name: records.map((c) => c.name).join(" + "),
    screens,
    territories,
    reach,
    studioShare,
    bookingNoticeWeeks,
    chains: records,
  };
}

export function exhibitorMarketTerms(chainOrChains, yearOrState = 2016) {
  const year = yearFrom(yearOrState);
  const chains = Array.isArray(chainOrChains) ? chainOrChains : [chainOrChains].filter(Boolean);
  return exhibitorEconomics(chains, year);
}

export function distributorMarketTerms(dist, yearOrState = 2016) {
  return distributorEconomics(dist, yearFrom(yearOrState));
}

function agreementByIdRaw(s, id) {
  if (id == null || id === "") return null;
  return (s?.distribution?.agreements || []).find((a) => a.id === +id) || null;
}

function assignedAgreementRaw(s, f) {
  if (!f) return null;
  const agreements = s?.distribution?.agreements || [];
  if (f.distributionAgreementId != null && f.distributionAgreementId !== "") {
    const byId = theatricalAgreement(agreementByIdRaw(s, f.distributionAgreementId));
    if (byId) return byId;
  }
  return (
    agreements.find(
      (a) => !isStreamingLicenseAgreement(a) && (a.filmIds || []).includes(f.id),
    ) || null
  );
}

function partnerAgreementRaw(s, f) {
  const a = assignedAgreementRaw(s, f);
  return a && a.kind !== "self" ? a : null;
}

function filmCountsTowardSelfDistribution(s, f) {
  return studioDistributesFilm(f) && !partnerAgreementRaw(s, f);
}

export function selfDistributionReach(s) {
  const films = s?.films || [];
  const library = films.filter(
    (f) => ["Library", "Streaming"].includes(f.stage) && filmCountsTowardSelfDistribution(s, f),
  ).length;
  const released = films.filter(
    (f) =>
      (f.actualRelease != null || ["In theaters", "Library", "Streaming"].includes(f.stage)) &&
      filmCountsTowardSelfDistribution(s, f),
  ).length;
  const cash = Math.max(0, Number(s?.cash) || 0);
  const rep = Math.max(0, Number(s?.rep) || 0);
  const distHc = Math.max(0, Number(s?.opex?.departments?.distribution?.headcount) || 0);
  const hod = s?.execSuite?.seats?.["Head of Distribution"];
  const hodActive = Boolean(hod && hod.status === "Active");
  const subsidiaries = (s?.corporate?.subsidiaries || []).filter((sub) => sub && sub.active !== false);
  const arms = subsidiaries.filter((sub) => sub.kind === "Distribution Arm").length;
  const score = Math.max(
    0,
    Math.min(
      100,
      library * 1.6 +
        released * 0.8 +
        Math.min(18, Math.max(0, cash - 10000) / 18000) +
        rep * 0.28 +
        distHc * 0.12 +
        (hodActive ? 8 : 0) +
        arms * 14 +
        Math.min(8, Math.max(0, subsidiaries.length - arms) * 1.5),
    ),
  );
  const band = (lo, hi, t) => Math.round(lo + (hi - lo) * Math.max(0, Math.min(1, t)));
  let domesticScreens;
  let worldwideScreens;
  let tier;
  if (score < 16) {
    domesticScreens = band(1, 50, score / 16);
    worldwideScreens = band(2, 90, score / 16);
    tier = "Unknown startup";
  } else if (score < 34) {
    domesticScreens = band(50, 500, (score - 16) / 18);
    worldwideScreens = band(90, 1200, (score - 16) / 18);
    tier = "Established independent";
  } else if (score < 52) {
    domesticScreens = band(500, 1500, (score - 34) / 18);
    worldwideScreens = band(1200, 3500, (score - 34) / 18);
    tier = "Successful independent";
  } else if (score < 72) {
    domesticScreens = band(1500, 3000, (score - 52) / 20);
    worldwideScreens = band(3500, 9000, (score - 52) / 20);
    tier = "Emerging major";
  } else {
    domesticScreens = band(3000, 4500, (score - 72) / 28);
    worldwideScreens = band(10000, 15000, (score - 72) / 28);
    tier = "Major studio / conglomerate";
  }
  domesticScreens = Math.max(1, domesticScreens);
  worldwideScreens = Math.max(domesticScreens, worldwideScreens);
  let nextGrowth = "Release more films and grow the library";
  if (!hodActive) nextGrowth = "Hire a Head of Distribution";
  else if (distHc < 20) nextGrowth = "Staff the Distribution department";
  else if (!arms) nextGrowth = "Found a Distribution Arm";
  else if (library < 12) nextGrowth = "Release more films and grow the library";
  else if (rep < 70) nextGrowth = "Raise studio reputation";
  else nextGrowth = "Keep expanding distribution staff, reputation, and owned labels";
  return {
    screens: worldwideScreens,
    domesticScreens,
    worldwideScreens,
    internationalScreens: Math.max(0, worldwideScreens - domesticScreens),
    theaters: Math.max(1, Math.round(worldwideScreens / 8)),
    domesticTheaters: Math.max(1, Math.round(domesticScreens / 8)),
    studioShare: 0.45,
    exhibitorShare: 0.55,
    distributionFee: 0,
    bookingNoticeWeeks: 1,
    minRunWeeks: 2,
    tier,
    nextGrowth,
    capabilityScore: Math.round(score),
    library,
    distHc,
    hodActive,
    arms,
  };
}

export function selfFilmBooking(s, f = null) {
  const cap = selfDistributionReach(s);
  const ads = Math.max(0, Number(f?.ads) || 0);
  const rep = Math.max(0, Number(s?.rep) || 0);
  const star = Math.max(
    0,
    ...((f?.cast || []).map((id) => {
      const person = (s?.people || []).find((p) => p.id === id);
      return Number(person?.pop || person?.skill || 0);
    }) || [0]),
  );
  const competing = (s?.films || []).filter(
    (other) => other.id !== f?.id && ["Scheduled", "In theaters"].includes(other.stage),
  ).length;
  const demand = Math.max(
    0.18,
    Math.min(
      1,
      0.34 +
        rep / 220 +
        Math.min(0.22, ads / 4000) +
        Math.min(0.18, star / 280) +
        Math.min(0.12, (cap.distHc || 0) / 200) +
        (cap.hodActive ? 0.06 : 0) +
        Math.min(0.1, (cap.arms || 0) * 0.05) -
        Math.min(0.16, competing * 0.03),
    ),
  );
  const limited = f?.strategy === "Limited";
  const domesticScreens = Math.max(1, Math.min(cap.domesticScreens, Math.round(cap.domesticScreens * demand * (limited ? 0.35 : 1))));
  const worldwideScreens = Math.max(
    domesticScreens,
    Math.min(cap.worldwideScreens, Math.round(cap.worldwideScreens * demand * (limited ? 0.35 : 1))),
  );
  return {
    ...cap,
    demand,
    domesticScreens,
    worldwideScreens,
    internationalScreens: Math.max(0, worldwideScreens - domesticScreens),
    screens: worldwideScreens,
    theaters: Math.max(1, Math.round(worldwideScreens / 8)),
    capabilityDomesticScreens: cap.domesticScreens,
    capabilityWorldwideScreens: cap.worldwideScreens,
  };
}

export function selfMarketTerms(s = null) {
  const reach = s ? selfDistributionReach(s) : null;
  return {
    studioShare: 0.45,
    exhibitorShare: 0.55,
    distributionFee: 0,
    guaranteedScreens: reach?.worldwideScreens || 40,
    guaranteedDomesticScreens: reach?.domesticScreens || 20,
    guaranteedTheaters: reach?.theaters || 100,
    bookingNoticeWeeks: 1,
    minRunWeeks: 2,
  };
}

export function marketTermsForDeal({ kind, chains = [], distributor = null, year = 2016 } = {}) {
  if (kind === "exhibition") return exhibitorMarketTerms(chains, year);
  if (kind === "third-party" || kind === "co-distribution") return distributorMarketTerms(distributor, year);
  return selfMarketTerms();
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

function economicsFields(market) {
  return {
    economicsVersion: market.economicsVersion || ECONOMICS_VERSION,
    studioShare: market.studioShare,
    netStudioShare: market.netStudioShare ?? market.studioShare,
    filmRentalShare: market.filmRentalShare ?? market.studioShare,
    exhibitorShare: market.exhibitorShare,
    distributionFee: market.distributionFee || 0,
    guaranteedTheaters: market.guaranteedTheaters,
    guaranteedScreens: market.guaranteedScreens,
    guaranteedDomesticScreens: market.guaranteedDomesticScreens,
    guaranteedInternationalScreens: market.guaranteedInternationalScreens || 0,
    typicalDomesticScreens: market.typicalDomesticScreens,
    typicalInternationalScreens: market.typicalInternationalScreens,
    typicalScreens: market.typicalScreens,
    networkCapacity: market.networkCapacity,
    networkDomesticCapacity: market.networkDomesticCapacity,
    networkInternationalCapacity: market.networkInternationalCapacity,
    marketingMinimum: market.marketingMinimum || 0,
    serviceTier: market.serviceTier || null,
  };
}

function defaultTerms(kind, counterparty, s = null) {
  const year = s ? yearOf(s) : 2016;
  if (kind === "exhibition") {
    const chains = counterparty?.chains?.length
      ? counterparty.chains.map((c) => findExhibitor(c.id) || c)
      : counterparty?.id
        ? [findExhibitor(counterparty.id)].filter(Boolean)
        : [];
    const market = exhibitorMarketTerms(chains, year);
    return {
      ...economicsFields(market),
      minRunWeeks: 4,
      bookingNoticeWeeks: market.bookingNoticeWeeks,
      exclusivity: "none",
      marketing: "studio",
      marketingShare: 100,
      advance: 0,
      domestic: true,
      international: (counterparty?.territories || []).some((t) => t !== "domestic"),
    };
  }
  if (kind === "third-party" || kind === "co-distribution") {
    const dist = findDistributor(counterparty?.id) || counterparty;
    const market = distributorMarketTerms(dist, year);
    return {
      ...economicsFields(market),
      minRunWeeks: 3,
      bookingNoticeWeeks: market.bookingNoticeWeeks,
      exclusivity: "none",
      marketing: "shared",
      marketingShare: 50,
      advance: 0,
      domestic: true,
      international: true,
    };
  }
  const market = selfMarketTerms(s);
  return {
    studioShare: market.studioShare,
    exhibitorShare: market.exhibitorShare,
    distributionFee: 0,
    guaranteedTheaters: market.guaranteedTheaters,
    guaranteedScreens: market.guaranteedScreens,
    guaranteedDomesticScreens: market.guaranteedDomesticScreens,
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

function resolveCounterparty(kind, spec, year = 2016) {
  if (kind === "self") return { type: "self", id: "self", name: "Self-distribution" };
  if (kind === "exhibition") {
    const chains = collectCinemaChains(spec);
    check(chains.length, "Choose a cinema chain");
    return combineExhibitors(chains, year);
  }
  if (kind === "co-distribution") {
    const partner = findDistributor(spec.partnerId || spec.partner);
    const dist = blankPartner(spec.distributor) && blankPartner(spec.counterpartyId)
      ? null
      : findDistributor(spec.counterpartyId || spec.distributor || spec.counterparty);
    if (dist && partner && partner.id !== dist.id) {
      return {
        type: "distributor",
        id: dist.id,
        name: dist.name,
        fee: dist.fee,
        territories: dist.territories,
        partner: { id: partner.id, name: partner.name },
      };
    }
    check(partner, "Choose a co-distribution partner");
    return {
      type: "distributor",
      id: partner.id,
      name: partner.name,
      fee: partner.fee,
      territories: partner.territories,
      partner: { id: partner.id, name: partner.name },
    };
  }
  const dist = findDistributor(
    blankPartner(spec.distributor) ? spec.counterpartyId || spec.counterparty : spec.distributor,
  );
  check(dist, "Choose a distributor");
  return {
    type: "distributor",
    id: dist.id,
    name: dist.name,
    fee: dist.fee,
    territories: dist.territories,
    partner: null,
  };
}

export function parseAgreementSpec(s, raw = {}) {
  const kind = AGREEMENT_KINDS.includes(raw.kind) ? raw.kind : "exhibition";
  const year = yearOf(s);
  const counterparty = resolveCounterparty(kind, raw, year);
  const defaults = defaultTerms(kind, counterparty, s);
  const guaranteed = Math.max(1, int(raw.guaranteedFilms ?? raw.guaranteed, 1));
  const options = Math.max(0, int(raw.optionFilms ?? raw.options, 0));
  const optional = Math.max(0, int(raw.optionalFilms ?? raw.optional, 0));
  const studioShare = clampShare(pct(raw.studioShare ?? raw.studioSharePct, defaults.studioShare));
  const exhibitorShare = clampShare(
    pct(raw.exhibitorShare ?? raw.exhibitorSharePct, defaults.exhibitorShare),
  );
  const distributionFee = kind === "self"
    ? 0
    : clampShare(pct(raw.distributionFee ?? raw.distributionFeePct, defaults.distributionFee));
  const signedWeek =
    raw.signedWeek != null
      ? int(raw.signedWeek, s.week)
      : raw.signedYear
        ? weekForCalendarDate(s, raw.signedYear, raw.signedMonth, raw.signedDay ?? 1)
        : s.week;
  const startWeek = raw.startWeek != null ? int(raw.startWeek, s.week) : s.week;
  const endWeek =
    raw.endWeek != null
      ? int(raw.endWeek, startWeek + 52)
      : raw.endYear
        ? weekForCalendarDate(s, raw.endYear, raw.endMonth || 12, raw.endDay || 31)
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
    counterparties: counterparty?.chains || [counterparty],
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
      economicsVersion: defaults.economicsVersion || ECONOMICS_VERSION,
      studioShare,
      netStudioShare: studioShare,
      filmRentalShare: defaults.filmRentalShare ?? studioShare,
      exhibitorShare,
      distributionFee,
      guaranteedTheaters: Math.max(1, int(raw.guaranteedTheaters, defaults.guaranteedTheaters)),
      ...resolveScreenGuarantees(
        raw,
        defaults,
        {
          domestic: formFlag(raw, "domestic", defaults.domestic),
          international: formFlag(raw, "international", defaults.international),
        },
      ),
      typicalDomesticScreens: defaults.typicalDomesticScreens,
      typicalInternationalScreens: defaults.typicalInternationalScreens,
      typicalScreens: defaults.typicalScreens,
      networkCapacity: defaults.networkCapacity,
      networkDomesticCapacity: defaults.networkDomesticCapacity,
      networkInternationalCapacity: defaults.networkInternationalCapacity,
      marketingMinimum: Math.max(0, int(raw.marketingMinimum, defaults.marketingMinimum || 0)),
      serviceTier: defaults.serviceTier || null,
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
    counterparties: parsed.counterparty?.chains || parsed.counterparties || (parsed.counterparty ? [parsed.counterparty] : []),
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

function slotStillAvailable(slot) {
  if (!slot || slot.filmId) return false;
  if (slot.status === "fulfilled" || slot.status === "expired") return false;
  if (slot.kind === "guaranteed") return slot.status === "guaranteed";
  if (slot.kind === "option") return slot.status === "option-locked" || slot.status === "option-open";
  if (slot.kind === "optional") return slot.status === "optional";
  return false;
}

export function agreementHasRemainingSlots(a) {
  return (a?.slots || []).some(slotStillAvailable);
}

export function maybeFulfillAgreement(s, agreement) {
  const a = typeof agreement === "object" ? agreement : getAgreement(s, agreement);
  if (!a || a.status !== "Active") return a;
  if (isStreamingLicenseAgreement(a)) return a;
  backfillAgreementRecord(a);
  if (agreementHasRemainingSlots(a)) return a;
  a.status = "Fulfilled";
  const note = "All contracted pictures delivered; agreement fulfilled early";
  if (!(a.history || []).some((row) => row.text === note)) {
    a.history = Array.isArray(a.history) ? a.history : [];
    a.history.push({ week: s.week, text: note });
  }
  a.lastActionFeedback = note;
  if (s.distribution) s.distribution.lastFeedback = note;
  return a;
}

function reopenFulfilledAgreementIfSlotsRemain(s, a) {
  if (!a || a.status !== "Fulfilled") return a;
  if (a.endWeek != null && s.week > a.endWeek) return a;
  if (!agreementHasRemainingSlots(a)) return a;
  a.status = "Active";
  a.history = Array.isArray(a.history) ? a.history : [];
  a.history.push({ week: s.week, text: "A picture slot opened again, so the agreement is active." });
  return a;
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
  check(!isStreamingLicenseAgreement(a), "Streaming licenses are signed from the streaming catalog.");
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

function lockedOptionSlots(a) {
  return (a?.slots || []).filter((slot) => slot.kind === "option" && slot.status === "option-locked" && !slot.filmId);
}

function openUnusedOptionSlots(a) {
  return (a?.slots || []).filter((slot) => slot.kind === "option" && slot.status === "option-open" && !slot.filmId);
}

export function optionActivationState(s, agreement) {
  const a = typeof agreement === "object" ? agreement : getAgreement(s, agreement);
  if (!a) return { ok: false, remaining: 0, openUnused: 0, reason: "Choose a distribution agreement." };
  if (isStreamingLicenseAgreement(a))
    return { ok: false, remaining: 0, openUnused: 0, reason: "Streaming licenses do not use theatrical options." };
  backfillAgreementRecord(a);
  const remaining = lockedOptionSlots(a).length;
  const openUnused = openUnusedOptionSlots(a).length;
  if (a.status === "Terminated") {
    return { ok: false, remaining, openUnused, reason: "This agreement was ended, so its options cannot be activated." };
  }
  if (a.status === "Draft") {
    return { ok: false, remaining, openUnused, reason: "Sign the agreement before activating options." };
  }
  if (a.status === "Expired" || (a.endWeek != null && s.week > a.endWeek && a.status !== "Active")) {
    return { ok: false, remaining, openUnused, reason: "This agreement has expired. Renew it before activating options." };
  }
  if (a.status === "Fulfilled") {
    return { ok: false, remaining, openUnused, reason: "This agreement is fulfilled. Renew it before activating more options." };
  }
  if (a.status !== "Active") {
    return { ok: false, remaining, openUnused, reason: "Options can only be activated on an active agreement." };
  }
  if (remaining) {
    return {
      ok: true,
      remaining,
      openUnused,
      reason:
        remaining +
        " option picture" +
        (remaining === 1 ? "" : "s") +
        " can be activated. Activating one opens a picture slot within this agreement's current term.",
    };
  }
  if (openUnused) {
    return {
      ok: false,
      remaining,
      openUnused,
      reason:
        openUnused +
        " option picture" +
        (openUnused === 1 ? " is" : "s are") +
        " already active. Attach a film to use " +
        (openUnused === 1 ? "it" : "them") +
        ".",
    };
  }
  const optionCount = a.optionFilms || (a.slots || []).filter((slot) => slot.kind === "option").length;
  if (!optionCount) return { ok: false, remaining, openUnused, reason: "This agreement has no option pictures." };
  return { ok: false, remaining, openUnused, reason: "Every option on this agreement has already been used." };
}

export function exerciseAgreementOption(s, id, pay) {
  const a = getAgreement(s, id);
  check(a, "Agreement not found");
  check(!isStreamingLicenseAgreement(a), "Streaming licenses do not use theatrical options.");
  backfillAgreementRecord(a);
  const state = optionActivationState(s, a);
  check(state.ok, state.reason);
  const slot = lockedOptionSlots(a)[0];
  slot.status = "option-open";
  slot.exercisedWeek = s.week;
  a.optionsExercised = (a.optionsExercised || 0) + 1;
  const fee = Math.max(0, int(a.terms?.optionFee, 0));
  if (fee > 0 && typeof pay === "function") pay(s, null, "Distribution option fee · " + a.title, -fee);
  const remaining = lockedOptionSlots(a).length;
  a.history.push({
    week: s.week,
    text:
      "Activated option picture " +
      slot.n +
      ". " +
      remaining +
      " option" +
      (remaining === 1 ? "" : "s") +
      " remaining.",
  });
  news(s, (a.counterparty?.name || "A partner") + " option activated on " + a.title);
  a.lastActionFeedback = "Option activated. One more picture can be booked.";
  s.distribution.lastFeedback = a.lastActionFeedback;
  return a;
}

function restoreExpiredSlots(a) {
  for (const slot of a.slots || []) {
    if (slot.status !== "expired" || slot.filmId) continue;
    if (slot.kind === "option") slot.status = "option-locked";
    else if (slot.kind === "optional") slot.status = "optional";
    else slot.status = "guaranteed";
  }
}

function addRenewalCommitment(a) {
  const openGuaranteed = (a.slots || []).some(
    (slot) => slot.kind === "guaranteed" && !slot.filmId && slot.status !== "fulfilled" && slot.status !== "expired",
  );
  if (openGuaranteed) return false;
  const n = (a.slots || []).reduce((max, slot) => Math.max(max, slot.n || 0), 0) + 1;
  a.slots.push({ n, kind: "guaranteed", status: "guaranteed", filmId: null });
  a.guaranteedFilms = (a.guaranteedFilms || 0) + 1;
  return true;
}

export function renewalDecision(s, agreement) {
  const a = typeof agreement === "object" ? agreement : getAgreement(s, agreement);
  if (!a) return { ok: false, declined: true, reason: "Choose an agreement to renew." };
  if (isStreamingLicenseAgreement(a))
    return { ok: false, declined: true, reason: "Streaming licenses renew from the streaming catalog." };
  backfillAgreementRecord(a);
  if (!(a.status === "Active" || a.status === "Expired" || a.status === "Fulfilled")) {
    return { ok: false, declined: true, reason: "This agreement cannot be renewed." };
  }
  const outlook = agreementOutlook(s, a);
  const offer = outlook.renewalOffer || {};
  if (a.status === "Terminated") {
    return { ok: false, declined: true, outlook, offer, reason: "An ended agreement cannot be renewed." };
  }
  if (outlook.renewalLikelihood < 28 || outlook.satisfaction < 38) {
    return {
      ok: false,
      declined: true,
      outlook,
      offer,
      reason:
        (a.counterparty?.name || "The partner") +
        " declined to renew. Results on this agreement are too weak for another term.",
    };
  }
  return { ok: true, declined: false, outlook, offer, reason: offer.reason || "The partner is open to renewing." };
}

export function renewAgreement(s, id, extraWeeks, pay) {
  const a = getAgreement(s, id);
  check(a && (a.status === "Active" || a.status === "Expired" || a.status === "Fulfilled"), "Choose an agreement to renew");
  check(!isStreamingLicenseAgreement(a), "Streaming licenses renew from the streaming catalog.");
  backfillAgreementRecord(a);
  const decision = renewalDecision(s, a);
  const outlook = decision.outlook || agreementOutlook(s, a);
  const offer = decision.offer || outlook.renewalOffer;
  if (!decision.ok) {
    a.lastRenewal = { accepted: false, week: s.week, reason: decision.reason, likelihood: outlook.renewalLikelihood };
    a.history.push({ week: s.week, text: decision.reason });
    a.lastActionFeedback = decision.reason;
    s.distribution.lastFeedback = decision.reason;
    news(s, decision.reason);
    return a;
  }
  const weeks =
    extraWeeks == null || extraWeeks === ""
      ? Math.max(26, int(offer?.extraWeeks, 104))
      : Math.max(26, int(extraWeeks, offer?.extraWeeks || 104));
  a.endWeek = Math.max(a.endWeek || s.week, s.week) + weeks;
  a.status = "Active";
  restoreExpiredSlots(a);
  const addedCommitment = addRenewalCommitment(a);
  if (offer?.improved) {
    a.terms.studioShare = offer.studioShare;
    a.terms.netStudioShare = offer.studioShare;
    if (offer.guaranteedScreens) a.terms.guaranteedScreens = offer.guaranteedScreens;
    if (offer.guaranteedDomesticScreens) a.terms.guaranteedDomesticScreens = offer.guaranteedDomesticScreens;
    syncAgreementScreenGuarantees(a);
  } else if ((outlook.satisfaction || 0) >= 60 && offer?.studioShare) {
    a.terms.studioShare = offer.studioShare;
    a.terms.netStudioShare = offer.studioShare;
  }
  const termYears = Math.max(1, Math.round(weeks / 52));
  const feedback = offer?.improved
    ? (a.counterparty?.name || "The partner") +
      " renewed on improved terms through " +
      date(s, a.endWeek) +
      ": " +
      Math.round((a.terms.studioShare || 0) * 100) +
      "% studio share."
    : (a.counterparty?.name || "The partner") +
      " renewed this agreement for " +
      termYears +
      " more year" +
      (termYears === 1 ? "" : "s") +
      ", through " +
      date(s, a.endWeek) +
      ".";
  a.history.push({
    week: s.week,
    text:
      feedback +
      (addedCommitment ? " A new guaranteed picture was added for the renewed term." : ""),
  });
  a.lastRenewal = {
    accepted: true,
    week: s.week,
    extraWeeks: weeks,
    improved: Boolean(offer?.improved),
    studioShare: a.terms.studioShare,
    reason: feedback,
  };
  a.lastActionFeedback = feedback;
  s.distribution.lastFeedback = feedback;
  news(s, offer?.improved ? (a.counterparty?.name || "A partner") + " offered improved renewal terms after strong results" : a.title + " renewed");
  void pay;
  return a;
}

function agreementChainIds(a) {
  const ids = [];
  if (a?.counterparty?.chains) {
    for (const chain of a.counterparty.chains) if (chain?.id) ids.push(chain.id);
  }
  if (a?.counterparties) {
    for (const chain of a.counterparties) if (chain?.id && !ids.includes(chain.id)) ids.push(chain.id);
  }
  if (a?.kind === "exhibition" && a.counterparty?.id && !ids.includes(a.counterparty.id) && a.counterparty.id !== "combined") {
    ids.push(a.counterparty.id);
  }
  return ids;
}

export function renewalNegotiationDraft(s, agreement) {
  const a = typeof agreement === "object" ? agreement : getAgreement(s, agreement);
  if (!a || isStreamingLicenseAgreement(a)) return null;
  backfillAgreementRecord(a);
  const outlook = agreementOutlook(s, a);
  const offer = outlook.renewalOffer || {};
  const terms = a.terms || {};
  const studioShare = offer.studioShare || terms.studioShare || 0.45;
  const currentFee = terms.distributionFee || 0;
  const distributionFee = offer.improved ? Math.max(0, Math.round((currentFee - 0.01) * 1000) / 1000) : currentFee;
  const ft = agreementFormatTerms(a);
  const chainIds = agreementChainIds(a);
  const banner = "Renewing " + a.title + " — partner is open to improved terms";
  return {
    agreementId: a.id,
    title: a.title,
    kind: a.kind,
    entityId: a.entityId ?? "",
    exhibitor: chainIds[0] || "",
    cinemaChains: chainIds,
    distributor: a.kind === "exhibition" ? "" : a.counterparty?.id || "",
    partner: a.counterparty?.partner?.id || "",
    studioShare: Math.round(studioShare * 100),
    exhibitorShare: Math.round(
      (offer.improved ? Math.max(0, 1 - studioShare) : terms.exhibitorShare || Math.max(0, 1 - studioShare)) * 100,
    ),
    distributionFee: Math.round(distributionFee * 100),
    guaranteedScreens: offer.guaranteedScreens || terms.guaranteedScreens || 0,
    guaranteedDomesticScreens: offer.guaranteedDomesticScreens || terms.guaranteedDomesticScreens || 0,
    guaranteedTheaters: terms.guaranteedTheaters || 0,
    minRunWeeks: terms.minRunWeeks || 4,
    bookingNoticeWeeks: terms.bookingNoticeWeeks || 0,
    exclusivity: terms.exclusivity || "none",
    marketing: terms.marketing || "studio",
    advance: terms.advance || 0,
    guaranteedFilms: a.guaranteedFilms || 1,
    optionFilms: a.optionFilms || 0,
    optionalFilms: a.optionalFilms || 0,
    performanceThreshold: a.performanceOptions?.[0]?.threshold || 0,
    domestic: a.territories?.domestic !== false && terms.domestic !== false,
    international: Boolean(a.territories?.international || terms.international),
    formatTerms: ft,
    improved: Boolean(offer.improved),
    extraWeeks: offer.extraWeeks || 104,
    banner,
  };
}

export function beginRenewalNegotiation(s, id) {
  const a = getAgreement(s, id);
  check(a && (a.status === "Active" || a.status === "Expired" || a.status === "Fulfilled"), "Choose an agreement to renew");
  check(!isStreamingLicenseAgreement(a), "Streaming licenses renew from the streaming catalog.");
  backfillAgreementRecord(a);
  const decision = renewalDecision(s, a);
  const outlook = decision.outlook || agreementOutlook(s, a);
  if (!decision.ok) {
    s.distribution.pendingRenewal = null;
    a.lastRenewal = { accepted: false, week: s.week, reason: decision.reason, likelihood: outlook.renewalLikelihood };
    a.history.push({ week: s.week, text: decision.reason });
    a.lastActionFeedback = decision.reason;
    s.distribution.lastFeedback = decision.reason;
    news(s, decision.reason);
    return a;
  }
  const draft = renewalNegotiationDraft(s, a);
  s.distribution.pendingRenewal = draft;
  a.lastRenewal = {
    accepted: true,
    pending: true,
    week: s.week,
    improved: Boolean(draft.improved),
    studioShare: (draft.studioShare || 0) / 100,
    reason: draft.banner,
  };
  a.lastActionFeedback = draft.banner;
  s.distribution.lastFeedback = draft.banner;
  a.history.push({ week: s.week, text: draft.banner });
  return a;
}

function archiveRenewedAgreement(s, previous, next) {
  if (!previous || !next) return;
  next.renewedFromId = previous.id;
  previous.renewedToId = next.id;
  previous.history = Array.isArray(previous.history) ? previous.history : [];
  next.history = Array.isArray(next.history) ? next.history : [];
  if (previous.status === "Active") previous.status = "Fulfilled";
  previous.history.push({
    week: s.week,
    text: "Renewed into a new agreement with " + (next.counterparty?.name || "the partner"),
  });
  next.history.push({
    week: s.week,
    text: "Renewed from " + previous.title,
  });
}

export function terminateAgreement(s, id) {
  const a = getAgreement(s, id);
  check(a && a.status === "Active", "Choose an active agreement");
  check(!isStreamingLicenseAgreement(a), "Streaming licenses are managed from the streaming catalog.");
  a.status = "Terminated";
  a.history.push({ week: s.week, text: "Terminated" });
  news(s, a.title + " ended");
  return a;
}

function filmEntityId(f) {
  return f?.subsidiaryId ?? null;
}

const isParentEntityId = (id) => id == null || id === "";

// Other internal labels that co-produced the film (film.coLabels), lead excluded.
function filmCoLabelIdsLocal(f) {
  if (!f || !Array.isArray(f.coLabels)) return [];
  const out = [];
  for (const id of f.coLabels) {
    if (isParentEntityId(id)) continue;
    if (!isParentEntityId(f.subsidiaryId) && String(id) === String(f.subsidiaryId)) continue;
    if (out.some((x) => String(x) === String(id))) continue;
    out.push(id);
  }
  return out;
}

// Agreements signed by the parent studio are open to every film. Otherwise the agreement must
// belong to the film's lead label or one of its co-labels.
export function agreementAppliesToFilm(a, f) {
  if (!a) return false;
  if (isParentEntityId(a.entityId)) return true;
  const entity = String(a.entityId);
  if (!isParentEntityId(f?.subsidiaryId) && String(f.subsidiaryId) === entity) return true;
  return filmCoLabelIdsLocal(f).some((id) => String(id) === entity);
}

// Sort rank: lead label's agreements, then co-labels' (in co-label order), then parent.
// When the lead is the Main Studio, the parent is the lead and its agreements come first.
function agreementRankForFilm(a, f) {
  const co = filmCoLabelIdsLocal(f);
  const leadIsParent = isParentEntityId(f?.subsidiaryId);
  if (isParentEntityId(a.entityId)) return leadIsParent ? 0 : 2 + co.length;
  if (!leadIsParent && String(a.entityId) === String(f.subsidiaryId)) return 0;
  const idx = co.findIndex((id) => String(id) === String(a.entityId));
  return idx >= 0 ? 1 + idx : 99;
}

export function agreementsForFilm(s, f) {
  initDistribution(s);
  return s.distribution.agreements
    .filter(
      (a) =>
        !isStreamingLicenseAgreement(a) &&
        a.status === "Active" &&
        agreementAppliesToFilm(a, f) &&
        s.week <= a.endWeek,
    )
    .map((a, i) => [a, i])
    .sort((x, y) => agreementRankForFilm(x[0], f) - agreementRankForFilm(y[0], f) || x[1] - y[1])
    .map(([a]) => a);
}

const RELEASED_DISTRIBUTION_STAGES = ["Cancelled", "Library", "Streaming", "In theaters"];

export function isSoldDistributionFilm(f) {
  return isSoldStudioFilm(f);
}

export function studioDistributesFilm(f) {
  return Boolean(f) && f.company == null && !isSoldStudioFilm(f);
}

export function soldFilmBuyerName(f) {
  return f?.indieSale?.buyer || "";
}

function dropSoldFilmLegacyBookings(s) {
  if (!s?.distribution) return s;
  const filmsById = new Map((s.films || []).map((f) => [f?.id, f]));
  s.distribution.bookings = (s.distribution.bookings || []).filter((b) => {
    const film = filmsById.get(b.filmId);
    if (!film || !isSoldStudioFilm(film)) return true;
    return !(b.legacy && (b.agreementId == null || b.agreementId === ""));
  });
  return s;
}

export function filmDistributionAssignmentBlockReason(s, f) {
  if (!f) return "Choose a film";
  if (isSoldDistributionFilm(f)) return "This film was sold at the Indie Auction";
  if (f.original || f.series) return "This title does not use theatrical distribution agreements";
  if (f.strategy === "Streaming") return "Streaming titles do not use theatrical agreements";
  if (
    RELEASED_DISTRIBUTION_STAGES.includes(f.stage) ||
    f.released ||
    (f.release != null && s && f.release <= (s.week || 0)) ||
    f.buyerReleaseWeek != null
  ) {
    return "Released films keep their distribution terms";
  }
  return "";
}

export function filmEligibleForDistributionAssignment(s, f) {
  return !filmDistributionAssignmentBlockReason(s, f);
}

export function eligibleFilmsForDistribution(s) {
  return (s?.films || []).filter((f) => filmEligibleForDistributionAssignment(s, f));
}

export function attachedAgreement(s, f) {
  if (!f) return null;
  initDistribution(s);
  const assigned = assignedAgreementRaw(s, f);
  if (assigned) return assigned;
  if (f.distributionAgreementId) return theatricalAgreement(getAgreement(s, f.distributionAgreementId));
  const booking = getBookingForFilm(s, f.id);
  if (booking?.agreementId) return theatricalAgreement(getAgreement(s, booking.agreementId));
  return null;
}

const PARTNER_DISTRIBUTOR_KINDS = new Set(["third-party", "co-distribution"]);

function subsidiaryRecord(s, subsidiaryId) {
  if (subsidiaryId == null || subsidiaryId === "") return null;
  return (s?.corporate?.subsidiaries || []).find((x) => x && String(x.id) === String(subsidiaryId)) || null;
}

function subsidiaryDisplayName(sub, s = null) {
  if (!sub?.name) return "";
  if (sub.active === false && sub.mergedInto != null) {
    let survivor = sub;
    const seen = new Set();
    while (survivor && survivor.mergedInto != null && !seen.has(String(survivor.id))) {
      seen.add(String(survivor.id));
      const next = (s?.corporate?.subsidiaries || []).find((x) => x && String(x.id) === String(survivor.mergedInto));
      if (!next) break;
      survivor = next;
    }
    return sub.name + " (merged into " + (survivor && survivor !== sub ? survivor.name : "another subsidiary") + ")";
  }
  if (sub.active === false) return sub.name + (sub.foldedWeek != null ? " (folded)" : " (divested)");
  return sub.name;
}

function isDistributionArm(sub) {
  return Boolean(sub) && sub.kind === DISTRIBUTION_ARM_KIND;
}

function activeDistributionArms(s) {
  return (s?.corporate?.subsidiaries || [])
    .filter((sub) => isDistributionArm(sub) && sub.active !== false)
    .slice()
    .sort((a, b) => (Number(a.acquiredWeek) || 0) - (Number(b.acquiredWeek) || 0) || Number(a.id) - Number(b.id));
}

function armFromEntityId(s, entityId) {
  const sub = subsidiaryRecord(s, entityId);
  return isDistributionArm(sub) ? sub : null;
}

function theatricalAgreementForDistributor(s, f) {
  if (!s || !f) return null;
  const seen = new Set();
  const consider = (agreement) => {
    const theatrical = theatricalAgreement(agreement);
    if (!theatrical || seen.has(theatrical.id)) return null;
    seen.add(theatrical.id);
    return theatrical;
  };
  const assigned = consider(assignedAgreementRaw(s, f));
  if (assigned) return assigned;
  if (f.distributionAgreementId != null && f.distributionAgreementId !== "") {
    const byId = consider(agreementByIdRaw(s, f.distributionAgreementId));
    if (byId) return byId;
  }
  for (const booking of s.distribution?.bookings || []) {
    if (!booking || booking.filmId !== f.id) continue;
    if (booking.agreementId == null || booking.agreementId === "") continue;
    const fromBooking = consider(agreementByIdRaw(s, booking.agreementId));
    if (fromBooking) return fromBooking;
  }
  for (const agreement of s.distribution?.agreements || []) {
    if ((agreement.filmIds || []).includes(f.id) || (agreement.fulfillment || []).some((row) => row && row.filmId === f.id)) {
      const hit = consider(agreement);
      if (hit) return hit;
    }
  }
  return null;
}

function bookingForDistributor(s, f) {
  const bookings = (s.distribution?.bookings || []).filter((b) => b && b.filmId === f.id);
  return bookings.find((b) => b.status === "Released" || b.status === "Completed" || b.status === "Booked") || bookings.at(-1) || null;
}

function selfReleaseDistributor(s, f, agreement, booking) {
  const attached =
    armFromEntityId(s, agreement?.entityId) ||
    armFromEntityId(s, booking?.entityId);
  if (attached) {
    return { name: subsidiaryDisplayName(attached, s), kind: "arm", subsidiaryId: attached.id, agreementId: agreement?.id ?? null };
  }
  const oldest = activeDistributionArms(s)[0];
  if (oldest) {
    return { name: subsidiaryDisplayName(oldest, s), kind: "arm", subsidiaryId: oldest.id, agreementId: agreement?.id ?? null };
  }
  if (f?.subsidiaryId != null && f.subsidiaryId !== "") {
    const owner = subsidiaryRecord(s, f.subsidiaryId);
    if (owner?.name && !isDistributionArm(owner)) {
      return { name: subsidiaryDisplayName(owner, s), kind: "subsidiary", subsidiaryId: owner.id, agreementId: agreement?.id ?? null };
    }
  }
  const historical = typeof f?.releaseLabel === "string" ? f.releaseLabel.trim() : "";
  return {
    name: historical || s?.studio || "",
    kind: "studio",
    subsidiaryId: null,
    agreementId: agreement?.id ?? null,
  };
}

function partnerDistributorName(agreement) {
  const counterparty = agreement?.counterparty || {};
  const named = String(counterparty.name || "").trim();
  if (named) return named;
  const dist = findDistributor(counterparty.id);
  return dist?.name || "";
}

// Resolve who distributed a film. Names are read from live subsidiary / agreement
// records so a later rename stays in sync. Streaming licenses never count.
export function resolveFilmDistributor(s, f) {
  if (!s || !f) return { name: s?.studio || "", kind: "studio", subsidiaryId: null, agreementId: null };
  if (f.company != null) return { name: "", kind: "rival", subsidiaryId: null, agreementId: null };
  if (f.original) {
    const service = String(s.empire?.service?.name || "").trim();
    return { name: service || s.studio || "", kind: "streaming", subsidiaryId: null, agreementId: null };
  }
  const agreement = theatricalAgreementForDistributor(s, f);
  const booking = bookingForDistributor(s, f);
  if (agreement && PARTNER_DISTRIBUTOR_KINDS.has(agreement.kind)) {
    return {
      name: partnerDistributorName(agreement),
      kind: "partner",
      subsidiaryId: null,
      agreementId: agreement.id,
    };
  }
  return selfReleaseDistributor(s, f, agreement, booking);
}

export function filmDistributorChipText(s, f) {
  const resolved = resolveFilmDistributor(s, f);
  return resolved?.name ? resolved.name + " (dist.)" : "";
}

export function resolveFilmAgreement(s, f) {
  if (!f) return null;
  if (Object.prototype.hasOwnProperty.call(f, "previewAgreement")) {
    const id = f.previewAgreement;
    if (id == null || id === "" || id === "self" || id === "default-self") return null;
    return theatricalAgreement(getAgreement(s, id));
  }
  return attachedAgreement(s, f);
}

function previewFilm(f, agreementId) {
  if (agreementId === undefined) return f;
  return { ...f, previewAgreement: agreementId };
}

function footprintFromBooking(booking) {
  if (!booking) return null;
  const worldwide = booking.worldwideScreens || booking.screens || 0;
  const domestic = booking.domesticScreens || 0;
  if (!worldwide && !domestic) return null;
  return {
    domesticScreens: domestic || Math.max(1, Math.round(worldwide * 0.45)),
    internationalScreens:
      booking.internationalScreens ?? Math.max(0, worldwide - (domestic || Math.round(worldwide * 0.45))),
    worldwideScreens: worldwide || domestic,
  };
}

export function filmTheatricalFootprint(s, f, agreementId) {
  initDistribution(s);
  const film = previewFilm(f, agreementId);
  const agreement = resolveFilmAgreement(s, film);
  const booked =
    agreementId === undefined ? footprintFromBooking(getBookingForFilm(s, f?.id)) : null;
  if (!agreement || agreement.kind === "self") {
    const live = selfFilmBooking(s, film);
    const screens = booked || live;
    const reach = selfDistributionReach(s);
    return {
      kind: "self",
      title: "Default Self-Distribution",
      partner: "",
      agreement: null,
      domesticScreens: screens.domesticScreens,
      internationalScreens: screens.internationalScreens ?? Math.max(0, screens.worldwideScreens - screens.domesticScreens),
      worldwideScreens: screens.worldwideScreens,
      capabilityDomesticScreens: live.capabilityDomesticScreens ?? reach.domesticScreens,
      capabilityWorldwideScreens: live.capabilityWorldwideScreens ?? reach.worldwideScreens,
      marketing: "studio",
      marketingShare: 100,
      marketingMinimum: 0,
    };
  }
  const live = partnerFilmBooking(s, film, agreement);
  const screens = booked && (agreementId === undefined) && (!f.distributionAgreementId || f.distributionAgreementId === agreement.id)
    ? booked
    : live;
  return {
    kind: agreement.kind,
    title: agreement.title,
    partner: agreement.counterparty?.name || "Partner",
    agreement,
    domesticScreens: screens.domesticScreens,
    internationalScreens: screens.internationalScreens ?? Math.max(0, screens.worldwideScreens - screens.domesticScreens),
    worldwideScreens: screens.worldwideScreens,
    capabilityDomesticScreens: live.capabilityDomesticScreens ?? agreement.terms?.networkDomesticCapacity ?? live.domesticScreens,
    capabilityWorldwideScreens: live.capabilityWorldwideScreens ?? agreement.terms?.networkCapacity ?? live.worldwideScreens,
    marketing: agreement.terms?.marketing || "studio",
    marketingShare: agreement.terms?.marketingShare ?? (agreement.terms?.marketing === "shared" ? 50 : 100),
    marketingMinimum: agreement.terms?.marketingMinimum || 0,
  };
}

export function theatricalScreenReach(footprint, strategy = "Wide") {
  const worldwide = Math.max(1, Number(footprint?.worldwideScreens) || 1);
  const domestic = Math.max(0, Number(footprint?.domesticScreens) || 0);
  const international = Math.max(0, worldwide - domestic);
  // Domestic screens carry more opening-weekend weight; extra international
  // screens still lift worldwide gross with diminishing returns.
  const effective = Math.max(1, domestic * 1.35 + international * 0.85);
  const reference = strategy === "Limited" ? 4200 : 11800;
  const raw = Math.pow(effective / reference, 0.68);
  return Math.max(0.03, Math.min(1.34, raw));
}

function bookingFootprintFields(s, f, a) {
  const selfBook = selfFilmBooking(s, f);
  const partnerBook = a && a.kind !== "self" ? partnerFilmBooking(s, f, a) : null;
  const worldwideScreens =
    partnerBook?.worldwideScreens ?? a?.terms?.guaranteedScreens ?? selfBook.worldwideScreens;
  const domesticScreens =
    partnerBook?.domesticScreens ?? a?.terms?.guaranteedDomesticScreens ?? selfBook.domesticScreens;
  const fields = {
    theaters: partnerBook?.theaters ?? a?.terms?.guaranteedTheaters ?? selfBook.theaters,
    screens: worldwideScreens,
    domesticScreens,
    internationalScreens:
      partnerBook?.internationalScreens ?? Math.max(0, worldwideScreens - domesticScreens),
    worldwideScreens,
    capabilityDomesticScreens:
      partnerBook?.capabilityDomesticScreens ?? selfBook.capabilityDomesticScreens,
    capabilityWorldwideScreens:
      partnerBook?.capabilityWorldwideScreens ?? selfBook.capabilityWorldwideScreens,
  };
  if (partnerBook || (a && a.kind !== "self")) {
    fields.guaranteedDomesticScreens =
      partnerBook?.guaranteedDomesticScreens ?? a?.terms?.guaranteedDomesticScreens ?? null;
    fields.guaranteedInternationalScreens =
      partnerBook?.guaranteedInternationalScreens ?? a?.terms?.guaranteedInternationalScreens ?? null;
    fields.networkCapacity = partnerBook?.networkCapacity ?? a?.terms?.networkCapacity ?? null;
  } else {
    fields.guaranteedDomesticScreens = null;
    fields.guaranteedInternationalScreens = null;
    fields.networkCapacity = null;
  }
  return fields;
}

function bookingIsUnreleased(f, booking) {
  if (!booking || booking.status === "Completed" || booking.status === "Released") return false;
  if (f && ["In theaters", "Library", "Streaming"].includes(f.stage)) return false;
  return true;
}

function applyBookingAssignment(s, booking, f, a, { recomputeFootprint = true } = {}) {
  const partner = a && a.kind !== "self" ? a : null;
  booking.agreementId = partner?.id ?? null;
  booking.legacy = Boolean(partner?.legacy);
  booking.territories = partner?.territories || { domestic: true, international: true };
  booking.formatCommitments = agreementFormatTerms(partner);
  booking.formatSummary = formatCommitmentSummary(partner);
  if (recomputeFootprint) Object.assign(booking, bookingFootprintFields(s, f, partner));
  else if (!partner) {
    booking.guaranteedDomesticScreens = booking.guaranteedDomesticScreens ?? null;
    booking.guaranteedInternationalScreens = booking.guaranteedInternationalScreens ?? null;
    booking.networkCapacity = booking.networkCapacity ?? null;
  }
  return booking;
}

export function syncFilmBookingToAgreement(s, f, { recomputeFootprint } = {}) {
  if (!s || !f) return null;
  if (!s.distribution || typeof s.distribution !== "object") return null;
  const a = assignedAgreementRaw(s, f);
  const bookings = (s.distribution.bookings || []).filter((b) => b.filmId === f.id);
  if (!bookings.length) return null;
  let last = null;
  for (const booking of bookings) {
    const unreleased = bookingIsUnreleased(f, booking);
    applyBookingAssignment(s, booking, f, a, {
      recomputeFootprint: recomputeFootprint ?? unreleased,
    });
    last = booking;
  }
  return last;
}

export function listSelfDistributionBookings(s) {
  initDistribution(s);
  return (s.distribution.bookings || []).filter((b) => {
    const film = (s.films || []).find((f) => f.id === b.filmId);
    if (film && !studioDistributesFilm(film)) return false;
    if (film && partnerAgreementRaw(s, film)) return false;
    if (b.agreementId == null) return true;
    const a = agreementByIdRaw(s, b.agreementId);
    return !a || a.kind === "self";
  });
}

// Per-film indexes for distribution reconciliation. Each index verifies the
// source array (including in-place edits and reordering) before reuse.
const distributionFilmIndexes = new WeakMap();

function distributionRowsByFilm(s, kind) {
  const rows = s.distribution[kind] || [];
  let byKind = distributionFilmIndexes.get(s);
  if (!byKind) {
    byKind = {};
    distributionFilmIndexes.set(s, byKind);
  }
  const hit = byKind[kind];
  if (hit && hit.rows === rows && hit.refs.length === rows.length) {
    let same = true;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (row !== hit.refs[i] || !Object.is(row.filmId, hit.ids[i])) {
        same = false;
        break;
      }
    }
    if (same) return hit.index;
  }
  const index = new Map();
  const refs = new Array(rows.length);
  const ids = new Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    refs[i] = row;
    ids[i] = row.filmId;
    // NaN never matched with strict equality in the original scan.
    if (Number.isNaN(row.filmId)) continue;
    let list = index.get(row.filmId);
    if (!list) index.set(row.filmId, (list = []));
    list.push(row);
  }
  byKind[kind] = { rows, refs, ids, index };
  return index;
}
const NO_DISTRIBUTION_ROWS = [];
const rowsForFilm = (index, id) => (Number.isNaN(id) ? NO_DISTRIBUTION_ROWS : index.get(id) || NO_DISTRIBUTION_ROWS);

function reconcileFilmSettlements(s, f, partner, index = null) {
  const targetId = partner?.id ?? null;
  for (const row of index ? rowsForFilm(index, f.id) : s.distribution.settlements || []) {
    if (row.filmId !== f.id) continue;
    if (targetId != null) {
      if (row.agreementId !== targetId) row.agreementId = targetId;
      continue;
    }
    if (row.agreementId == null) continue;
    const claimed = agreementByIdRaw(s, row.agreementId);
    if (!claimed || !(claimed.filmIds || []).includes(f.id)) row.agreementId = null;
  }
}

function reconcileDistributionAssignments(s) {
  if (!s?.distribution) return s;
  const films = [...(s.films || []), ...(s.corporate?.acquiredLibrary || [])];
  const bookingsByFilm = distributionRowsByFilm(s, "bookings");
  const settlementsByFilm = distributionRowsByFilm(s, "settlements");
  for (const f of films) {
    if (!f) continue;
    const assigned = assignedAgreementRaw(s, f);
    if (assigned) {
      if (f.distributionAgreementId !== assigned.id) f.distributionAgreementId = assigned.id;
      if (assigned.kind !== "self") {
        f.legacyDistribution = false;
        f.preferSelfDistribution = false;
      }
    }
    const partner = assigned && assigned.kind !== "self" ? assigned : null;
    for (const booking of rowsForFilm(bookingsByFilm, f.id)) {
      if (booking.filmId !== f.id) continue;
      const targetId = partner?.id ?? null;
      if (booking.agreementId === targetId) continue;
      applyBookingAssignment(s, booking, f, assigned, {
        recomputeFootprint: bookingIsUnreleased(f, booking),
      });
    }
    reconcileFilmSettlements(s, f, partner, settlementsByFilm);
  }
  const filmsById = new Map();
  for (const film of films) {
    if (film && !Number.isNaN(film.id) && !filmsById.has(film.id)) filmsById.set(film.id, film);
  }
  for (const booking of s.distribution.bookings || []) {
    if (booking.agreementId == null) continue;
    const film = Number.isNaN(booking.filmId) ? null : filmsById.get(booking.filmId);
    if (film) continue;
    const claimed = agreementByIdRaw(s, booking.agreementId);
    if (!claimed || !(claimed.filmIds || []).includes(booking.filmId)) booking.agreementId = null;
  }
  return s;
}

export function attachFilmToAgreement(s, agreementId, filmId) {
  const a = getAgreement(s, agreementId);
  const f = (s.films || []).find((x) => x.id === +filmId);
  check(a && a.status === "Active" && !isStreamingLicenseAgreement(a), "Choose an active distribution agreement");
  check(f, "Choose a film");
  check(
    agreementAppliesToFilm(a, f),
    "This agreement belongs to a different studio label",
  );
  const blocked = filmDistributionAssignmentBlockReason(s, f);
  check(!blocked, blocked || "This film cannot be assigned a theatrical distribution agreement");
  check(!f.original && f.strategy !== "Streaming", "Streaming titles do not use theatrical agreements");
  if ((a.filmIds || []).includes(f.id)) {
    f.distributionAgreementId = a.id;
    f.legacyDistribution = false;
    f.preferSelfDistribution = false;
    syncFilmBookingToAgreement(s, f);
    return a;
  }
  const slot = remainingSlots(a)[0];
  check(slot, "No remaining film slots on this agreement");
  slot.filmId = f.id;
  slot.status = "exercised";
  a.filmIds.push(f.id);
  f.distributionAgreementId = a.id;
  f.legacyDistribution = false;
  f.preferSelfDistribution = false;
  a.history.push({ week: s.week, text: "Attached " + f.title });
  maybeFulfillAgreement(s, a);
  syncFilmBookingToAgreement(s, f);
  return a;
}

export function detachFilmFromAgreement(s, filmId) {
  const f = (s.films || []).find((x) => x.id === +filmId);
  check(f, "Choose a film");
  const blocked = filmDistributionAssignmentBlockReason(s, f);
  check(!blocked, blocked || "Released films keep their distribution terms");
  const a = attachedAgreement(s, f);
  f.preferSelfDistribution = true;
  f.legacyDistribution = false;
  if (!a) {
    syncFilmBookingToAgreement(s, f);
    return { agreement: null, warning: "" };
  }
  check(!["In theaters", "Library"].includes(f.stage), "Released films keep their distribution terms");
  const slot = (a.slots || []).find((x) => x.filmId === f.id);
  const guaranteedBreach = Boolean(slot && slot.kind === "guaranteed");
  if (slot) {
    slot.filmId = null;
    slot.status = slot.kind === "option" ? "option-open" : slot.kind;
  }
  a.filmIds = (a.filmIds || []).filter((id) => id !== f.id);
  delete f.distributionAgreementId;
  syncFilmBookingToAgreement(s, f);
  const warning = guaranteedBreach
    ? f.title + " left a guaranteed slot open on " + a.title + ". The commitment is still owed."
    : "";
  if (warning) {
    a.history.push({ week: s.week, text: warning });
    news(s, warning);
  } else {
    a.history.push({ week: s.week, text: "Returned " + f.title + " to default self-distribution" });
  }
  reopenFulfilledAgreementIfSlotsRemain(s, a);
  return { agreement: a, warning };
}

export function assignFilmDistribution(s, filmId, agreementId) {
  const f = (s.films || []).find((x) => x.id === +filmId);
  check(f, "Choose a film");
  const blocked = filmDistributionAssignmentBlockReason(s, f);
  check(!blocked, blocked || "Released films keep their distribution terms");
  check(!["In theaters", "Library", "Streaming", "Cancelled"].includes(f.stage), "Released films keep their distribution terms");
  if (agreementId == null || agreementId === "" || agreementId === "self" || agreementId === "default-self") {
    return detachFilmFromAgreement(s, f.id);
  }
  const current = attachedAgreement(s, f);
  if (current && current.id !== +agreementId) detachFilmFromAgreement(s, f.id);
  f.preferSelfDistribution = false;
  attachFilmToAgreement(s, agreementId, f.id);
  return { agreement: getAgreement(s, agreementId), warning: "" };
}

export function requiredAgreementForFilm(s, f) {
  const attached = theatricalAgreement(attachedAgreement(s, f));
  if (attached) return attached;
  if (f?.preferSelfDistribution) return null;
  const candidates = agreementsForFilm(s, f).filter(
    (a) => !isStreamingLicenseAgreement(a) && remainingSlots(a).length,
  );
  const exclusiveFirst = candidates.find(
    (a) => a.terms.exclusivity === "first-release" && filmsReleasedOn(a) === 0,
  );
  if (exclusiveFirst) return exclusiveFirst;
  const termExclusive = candidates.find((a) => a.terms.exclusivity === "term");
  return termExclusive || null;
}

export function checkBookingNotice(s, f, releaseWeek) {
  const a = theatricalAgreement(attachedAgreement(s, f) || requiredAgreementForFilm(s, f));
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
  const a = theatricalAgreement(attachedAgreement(s, f) || requiredAgreementForFilm(s, f));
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
    if (isStreamingLicenseAgreement(other)) continue;
    if (!a || other.id === a.id || other.status !== "Active") continue;
    if (other.terms.exclusivity !== "term") continue;
    if (!agreementAppliesToFilm(other, f)) continue;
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
  const partner = a && a.kind !== "self" ? a : null;
  const footprint = bookingFootprintFields(s, f, partner);
  const booking = {
    id: s.distribution.nextBookingId++,
    filmId: f.id,
    agreementId: partner?.id ?? null,
    entityId: filmEntityId(f),
    releaseWeek,
    ...footprint,
    territories: partner?.territories || { domestic: true, international: true },
    status: "Booked",
    legacy: Boolean(partner?.legacy),
    formats: [STANDARD_THEATRICAL_FORMAT, ...(f.releaseFormats || [])],
    formatCommitments: agreementFormatTerms(partner),
    formatSummary: formatCommitmentSummary(partner),
  };
  s.distribution.bookings = s.distribution.bookings.filter((b) => b.filmId !== f.id || b.status === "Completed");
  s.distribution.bookings.push(booking);
  if (!a) {
    f.preferSelfDistribution = true;
    f.legacyDistribution = false;
  }
  return booking;
}

export function theatricalStudioShare(s, f, rentalLift = 0) {
  const a = attachedAgreement(s, f);
  if (!a || a.legacy || f.legacyDistribution) return 0.45 + (rentalLift || 0);
  if (a.kind === "self") return 0.45 + (rentalLift || 0);
  const studio = clampShare(a.terms.studioShare ?? 0.45);
  const storedFee = clampShare(a.terms.distributionFee || 0);
  const fee = clampShare(effectiveDistributionFee(s, storedFee, a));
  if (a.kind === "third-party" || a.kind === "co-distribution") {
    if (studio > 0 && storedFee > 0 && storedFee < 1 && fee !== storedFee) {
      return clampShare((studio * (1 - fee)) / (1 - storedFee));
    }
    return clampShare(studio > 0 ? studio : 0.45 * (1 - fee));
  }
  return studio;
}

export function theatricalReachModifier(s, f) {
  const a = resolveFilmAgreement(s, f);
  if (a?.legacy || (f.legacyDistribution && a?.kind !== "self" && !f.preferSelfDistribution && f.previewAgreement === undefined))
    return 1;
  if (f.legacyDistribution && !a && f.previewAgreement === undefined && !f.preferSelfDistribution) return 1;
  const footprint = filmTheatricalFootprint(s, f, f.previewAgreement);
  let reach = theatricalScreenReach(footprint, f.strategy);
  const terr = a?.territories || {};
  if (a && terr.domestic && !terr.international) reach *= 0.62;
  if (a && !terr.domestic && terr.international) reach *= 0.7;
  if (a?.kind === "exhibition") {
    const chains = a.counterparty?.chains || a.counterparties || [];
    if (chains.length) {
      const screens = chains.reduce((n, c) => n + (c.screens || 0), 0) || 1;
      const weighted = chains.reduce((n, c) => {
        const live = findExhibitor(c.id);
        return n + ((c.reach ?? live?.reach ?? 1) * (c.screens || live?.screens || 0));
      }, 0) / screens;
      reach *= weighted;
    } else {
      const chain = findExhibitor(a.counterparty.id);
      if (chain) reach *= chain.reach;
    }
    if (agreementIsExclusiveForFilm(a, filmsReleasedOn(a))) reach *= 0.92;
  }
  if (a) reach *= formatScreenReachModifier(s, f, a);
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
  const premiumBoost = premiumFormatReceiptBoost(
    s,
    formats.filter((fmt) => PREMIUM_FORMATS.includes(fmt)),
  );
  const withPremiumBoost = (receipts) =>
    premiumBoost ? Math.max(0, Math.round(receipts * (1 + premiumBoost))) : receipts;

  if (!ft || multi.multiplier <= 1) {
    return {
      studioReceipts: withPremiumBoost(Math.max(0, Math.round(gross * baseShare) - license)),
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
  const studioReceipts = withPremiumBoost(
    Math.max(
      0,
      Math.round(baseGross * baseShare + coveredLiftGross * premiumShare + uncoveredLiftGross * baseShare) - license,
    ),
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
  if (a?.legacy || f?.legacyDistribution) return 0;
  if (!a || a.kind === "self") return 2;
  return a.terms.minRunWeeks || 0;
}

export function marketingCostShare(s, f) {
  const a = resolveFilmAgreement(s, f);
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
    const fee = Math.round(weeklyGross * effectiveDistributionFee(s, a.terms.distributionFee, a));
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
  if (!a || isStreamingLicenseAgreement(a)) return [];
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
  maybeFulfillAgreement(s, a);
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
    if (isStreamingLicenseAgreement(a)) continue;
    if (a.status === "Active") maybeFulfillAgreement(s, a);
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
  const exhibitors = availableExhibitors(s).map((chain) => {
    const market = exhibitorMarketTerms(chain, s);
    return {
      kind: "exhibition",
      typeLabel: DEAL_TYPE_LABELS.exhibition,
      counterpartyId: chain.id,
      title: chain.name + " exhibition agreement",
      territory: territoryLabel(chain.territories),
      studioShare: Math.round(market.studioShare * 100),
      exhibitorShare: Math.round(market.exhibitorShare * 100),
      distributionFee: 0,
      filmRentalShare: Math.round((market.filmRentalShare || market.studioShare) * 100),
      guaranteedScreens: market.guaranteedScreens,
      guaranteedDomesticScreens: market.guaranteedDomesticScreens,
      guaranteedInternationalScreens: market.guaranteedInternationalScreens,
      networkCapacity: market.networkCapacity,
      typicalDomesticScreens: market.typicalDomesticScreens,
      typicalInternationalScreens: market.typicalInternationalScreens,
      guaranteedTheaters: market.guaranteedTheaters,
      minRunWeeks: 3,
      bookingNoticeWeeks: market.bookingNoticeWeeks,
      exclusivity: "none",
      marketing: "studio",
      domestic: chain.territories.includes("domestic"),
      international: chain.territories.some((t) => t !== "domestic"),
      guaranteedFilms: 1,
      optionFilms: 0,
    };
  });
  const distributors = availableDistributors(s)
    .filter((d) => !film || (film.budget || 0) < 80000 || d.fee <= 22)
    .map((dist) => {
      const market = distributorMarketTerms(dist, s);
      return {
        kind: "third-party",
        typeLabel: DEAL_TYPE_LABELS["third-party"],
        counterpartyId: dist.id,
        title: dist.name + " distribution agreement",
        territory: territoryLabel(dist.territories),
        studioShare: Math.round(market.studioShare * 100),
        exhibitorShare: Math.round(market.exhibitorShare * 100),
        distributionFee: Math.round(market.distributionFee * 100),
        filmRentalShare: Math.round(market.filmRentalShare * 100),
        guaranteedScreens: market.guaranteedScreens,
        guaranteedDomesticScreens: market.guaranteedDomesticScreens,
        guaranteedInternationalScreens: market.guaranteedInternationalScreens,
        networkCapacity: market.networkCapacity,
        typicalDomesticScreens: market.typicalDomesticScreens,
        typicalInternationalScreens: market.typicalInternationalScreens,
        serviceTier: market.serviceTier,
        guaranteedTheaters: market.guaranteedTheaters,
        minRunWeeks: 3,
        bookingNoticeWeeks: market.bookingNoticeWeeks,
        exclusivity: "none",
        marketing: "shared",
        marketingShare: 50,
        domestic: true,
        international: dist.territories.includes("international"),
        guaranteedFilms: 1,
        optionFilms: film?.brands?.length ? 1 : 0,
      };
    });
  return [...exhibitors, ...distributors];
}

export function distributionSummary(s) {
  initDistribution(s);
  const active = s.distribution.agreements.filter(
    (a) => a.status === "Active" && !isStreamingLicenseAgreement(a),
  );
  return {
    activeAgreements: active.length,
    bookings: s.distribution.bookings.filter((b) => {
      if (b.status !== "Booked" && b.status !== "Released") return false;
      const film = (s.films || []).find((f) => f.id === b.filmId);
      return !film || studioDistributesFilm(film);
    }).length,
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
      const fromId = d.renewedFromId || s.distribution.pendingRenewal?.agreementId;
      if (fromId) {
        archiveRenewedAgreement(s, getAgreement(s, fromId), a);
        s.distribution.pendingRenewal = null;
      }
      if (d.filmId) attachFilmToAgreement(s, a.id, d.filmId);
      return true;
    }
    case "distSelf": {
      if (d.filmId) assignFilmDistribution(s, d.filmId, "self");
      return true;
    }
    case "distAttach":
      attachFilmToAgreement(s, d.agreementId || d.id, d.filmId);
      return true;
    case "distAssign":
      assignFilmDistribution(s, d.filmId || d.id, d.agreementId);
      return true;
    case "distDetach":
      detachFilmFromAgreement(s, d.filmId || d.id);
      return true;
    case "distRenew": {
      beginRenewalNegotiation(s, d.id);
      return true;
    }
    case "distExerciseOption":
    case "distActivateOption":
      exerciseAgreementOption(s, d.id, pay);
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
