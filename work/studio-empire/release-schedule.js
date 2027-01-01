// Release rescheduling and centralized calendar queries.
//
// Phase 2B of Distribution & Release Management. Player-facing date changes
// read Phase 1 contractual records on `s.distribution` and reuse the existing
// `moveDate` / booking countdown rather than a parallel calendar store.
//
// Dollar amounts are $K ($1M = 1_000, $1B = 1_000_000).

import { check, news, date, clamp } from "./world.js";
import { studioDisplayNameAt } from "./history.js";
import { resolveBuyer } from "./acquisition-buyers.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { subsidiaryNameFor, filmDisplayLabel, filmCoLabelIds, filmMatchesLabelFilter } from "./corporate.js";
import { target, moveDate, planDate, future } from "./windows.js";
import {
  initDistribution,
  attachedAgreement,
  requiredAgreementForFilm,
  agreementsForFilm,
  attachFilmToAgreement,
  checkRescheduleEligibility,
  getBookingForFilm,
  updateBookingReleaseWeek,
  listAgreements,
  soldFilmBuyerName,
} from "./distribution.js";

export const RELEASED_STAGES = ["In theaters", "Library", "Streaming"];
export const RESOLUTION_MODES = ["review", "accept", "resolve", "renegotiate"];

const PRESERVE_KEYS = [
  "stage",
  "left",
  "duration",
  "cost",
  "budget",
  "ads",
  "adsPaid",
  "campaign",
  "trailer",
  "trailerViews",
  "socialEngagement",
  "awareness",
  "buzz",
  "quality",
  "script",
  "cast",
  "crew",
  "contracts",
  "spots",
  "deals",
  "brands",
  "primaryBrand",
  "participatingBrands",
  "subsidiaryId",
  "distributionAgreementId",
  "distributionOnly",
  "premiere",
  "weekly",
  "history",
  "actualRelease",
  "dom",
  "int",
  "revenue",
];

export function isReleasedFilm(f) {
  if (!f) return false;
  if (RELEASED_STAGES.includes(f.stage)) return true;
  return f.actualRelease != null || (f.release != null && f.weekly?.length);
}

export function canRescheduleFilm(s, f) {
  if (!f || f.stage === "Cancelled" || f.writtenOff) return false;
  if (f.indieSale || f.stage === "Sold") return false;
  if (isReleasedFilm(f)) return false;
  if (f.stage === "Shelved") return false;
  return true;
}

export function filmDomesticWeek(f) {
  if (!f) return null;
  if (f.release != null) return f.release;
  if (f.unscheduled) return null;
  return f.targetWeek ?? null;
}

export function filmIntlWeek(f) {
  if (!f) return null;
  if (f.intlRelease != null) return f.intlRelease;
  return filmDomesticWeek(f);
}

export function filmReleaseStatus(s, f) {
  if (!f) return "unknown";
  if (isReleasedFilm(f)) return "released";
  if (f.unscheduled || f.heldBooking || (f.stage === "Marketing" && f.release == null && f.targetWeek == null))
    return "unscheduled";
  if (f.stage === "Marketing" && f.release == null) return "marketing";
  if (f.stage === "Scheduled" || (f.release != null && f.release > s.week)) return "scheduled";
  if (f.release == null) return "unscheduled";
  return "scheduled";
}

export function snapshotFilmState(s, f) {
  const snap = { cash: s.cash, ledger: (s.ledger || []).length, trust: s.trust };
  for (const key of PRESERVE_KEYS) {
    const value = f[key];
    snap[key] = value && typeof value === "object" ? JSON.stringify(value) : value;
  }
  return snap;
}

export function assertPreserved(before, s, f) {
  const after = snapshotFilmState(s, f);
  const changed = [];
  for (const key of PRESERVE_KEYS) {
    if (["stage", "left", "duration", "spots", "primaryBrand", "participatingBrands", "history"].includes(key))
      continue;
    if (before[key] !== after[key]) changed.push(key);
  }
  if (before.cash !== after.cash) changed.push("cash");
  if (before.ledger !== after.ledger) changed.push("ledger");
  return { ok: changed.length === 0, changed, after };
}

function clonePreserve(f) {
  return {
    ads: f.ads,
    adsPaid: f.adsPaid,
    campaign: f.campaign,
    trailerViews: f.trailerViews,
    cost: f.cost,
    brands: [...(f.brands || [])],
    subsidiaryId: f.subsidiaryId,
    coLabels: Array.isArray(f.coLabels) ? [...f.coLabels] : f.coLabels,
    contracts: f.contracts,
    cast: f.cast,
    crew: f.crew,
    spots: f.spots,
  };
}

function restorePreserve(f, kept) {
  f.ads = kept.ads;
  f.adsPaid = kept.adsPaid;
  f.campaign = kept.campaign;
  f.trailerViews = kept.trailerViews;
  f.cost = kept.cost;
  f.brands = kept.brands;
  if (kept.subsidiaryId != null) f.subsidiaryId = kept.subsidiaryId;
  else delete f.subsidiaryId;
  if (kept.coLabels !== undefined) f.coLabels = Array.isArray(kept.coLabels) ? [...kept.coLabels] : kept.coLabels;
  f.contracts = kept.contracts;
  f.cast = kept.cast;
  f.crew = kept.crew;
  f.spots = kept.spots;
}

export function inspectReschedule(s, f, { week = null, intlWeek = null, indefinite = false } = {}) {
  initDistribution(s);
  check(f, "Choose a film");
  if (isReleasedFilm(f)) {
    return {
      ok: false,
      blocked: true,
      reasons: ["Released films keep their original opening date"],
      agreement: attachedAgreement(s, f),
    };
  }
  check(canRescheduleFilm(s, f), "This film cannot be rescheduled");
  const releaseWeek = indefinite ? null : week;
  const agreement = attachedAgreement(s, f) || requiredAgreementForFilm(s, f);
  const booked = f.release != null || f.heldBooking || Boolean(getBookingForFilm(s, f.id));
  const eligibility =
    f.strategy === "Streaming" || f.original || (!agreement && !booked)
      ? { ok: true, reasons: [], agreement: agreement || null }
      : checkRescheduleEligibility(s, f, releaseWeek, f.strategy);
  const reasons = [...(eligibility.reasons || [])];
  if (!indefinite && week != null && week <= s.week)
    reasons.push("Choose a future opening week");
  if (intlWeek != null && intlWeek <= s.week)
    reasons.push("Choose a future international opening week");
  const cannibal = competitiveNotes(s, f, releaseWeek);
  return {
    ok: reasons.length === 0,
    blocked: false,
    reasons,
    warnings: cannibal,
    agreement: eligibility.agreement || attachedAgreement(s, f),
    week: releaseWeek,
    intlWeek: intlWeek ?? releaseWeek,
    indefinite,
  };
}

function competitiveNotes(s, f, week) {
  if (week == null) return [];
  const notes = [];
  for (const other of s.films || []) {
    if (other.id === f.id || other.release == null || other.stage === "Cancelled") continue;
    if (Math.abs(other.release - week) > 1) continue;
    const sameLabel = String(other.subsidiaryId ?? "") === String(f.subsidiaryId ?? "");
    notes.push(
      (sameLabel ? "Same studio window: " : "Studio slate overlap: ") +
        other.title +
        " opens near this date",
    );
  }
  for (const rival of s.competition || []) {
    if (rival.release == null) continue;
    if (Math.abs(rival.release - week) > 1) continue;
    notes.push("Rival opening nearby: " + rival.title);
  }
  return notes;
}

function applyConsequences(s, f, inspection, pay) {
  const a = inspection.agreement;
  s.trust = clamp((s.trust ?? 50) - 4);
  const penalty = Math.max(25, Math.round(((a?.terms?.advance || 0) + (f.adsPaid || f.ads || 0)) * 0.05));
  if (pay && penalty > 0 && !s.rules?.freeAds) {
    pay(s, f, "Distribution schedule penalty", -penalty, true);
  }
  if (a) {
    a.history = a.history || [];
    a.history.push({
      week: s.week,
      text:
        f.title +
        " moved outside agreed terms: " +
        (inspection.reasons || []).join("; "),
    });
  }
  news(
    s,
    f.title +
      " · release change accepted with contractual consequences" +
      (inspection.reasons?.[0] ? " · " + inspection.reasons[0] : ""),
  );
  f.contractualException = {
    week: s.week,
    reasons: inspection.reasons || [],
    penalty,
  };
}

function tryResolveAgreement(s, f, week) {
  const current = attachedAgreement(s, f);
  const candidates = agreementsForFilm(s, f).filter((a) => {
    if (current && a.id === current.id) return false;
    if (week != null && (week < a.startWeek || week > a.endWeek)) return false;
    return true;
  });
  for (const a of candidates) {
    try {
      attachFilmToAgreement(s, a.id, f.id);
      const next = checkRescheduleEligibility(s, f, week, f.strategy);
      if (next.ok) return a;
    } catch {
      /* try the next eligible agreement */
    }
  }
  return null;
}

function applyResolution(s, f, inspection, d, pay) {
  if (inspection.ok) return { proceed: true, inspection };
  const mode = String(d.resolution || d.conflict || "review");
  if (mode === "renegotiate") {
    const a = inspection.agreement;
    if (a) {
      a.history = a.history || [];
      a.history.push({
        week: s.week,
        text: "Renegotiation requested for " + f.title + " · " + (inspection.reasons || []).join("; "),
      });
      a.renegotiation = {
        filmId: f.id,
        week: s.week,
        reasons: inspection.reasons || [],
        requestedWeek: inspection.week,
      };
    }
    news(s, f.title + " · distribution terms need renegotiation before this date change");
    return { proceed: false, inspection, renegotiate: true };
  }
  if (mode === "resolve") {
    const switched = tryResolveAgreement(s, f, inspection.week);
    const next = inspectReschedule(s, f, {
      week: inspection.week,
      intlWeek: inspection.intlWeek,
      indefinite: inspection.indefinite,
    });
    if (next.ok) return { proceed: true, inspection: next, resolvedWith: switched };
    check(false, next.reasons[0] || "No alternate agreement covers this date");
  }
  if (mode === "accept") {
    applyConsequences(s, f, inspection, pay);
    return { proceed: true, inspection, accepted: true };
  }
  check(false, inspection.reasons[0] || "This date conflicts with a distribution commitment");
}

function stageHeld(s, f, stageName) {
  f.stage = stageName;
}

export function delayReleaseIndefinitely(s, f, d = {}, pay) {
  check(canRescheduleFilm(s, f), "This film cannot be delayed");
  const inspection = inspectReschedule(s, f, { indefinite: true });
  const decision = applyResolution(s, f, inspection, d, pay);
  if (!decision.proceed) return { film: f, inspection, delayed: false, renegotiate: true };
  const kept = clonePreserve(f);
  const booked = f.stage === "Scheduled" || f.release != null || f.heldBooking || f.adsPaid != null;
  f.previousRelease = f.release ?? f.targetWeek ?? f.previousRelease ?? null;
  f.previousIntlRelease = f.intlRelease ?? f.previousIntlRelease ?? null;
  f.release = null;
  f.confirmed = null;
  f.intlRelease = null;
  f.targetWeek = null;
  f.unscheduled = true;
  f.heldBooking = Boolean(booked);
  f.left = 0;
  f.delayed = s.week;
  if (f.stage === "Scheduled") stageHeld(s, f, "Marketing");
  const booking = getBookingForFilm(s, f.id);
  if (booking && booking.status !== "Completed") booking.status = "Held";
  const plan = (s.plans || []).find((r) => r.film === f.id && !r.closed);
  if (plan) plan.status = "Delayed";
  restorePreserve(f, kept);
  news(s, f.title + " · held without a release date");
  return { film: f, inspection, delayed: true };
}

function applyIntlWeek(f, intlWeek, domesticWeek) {
  if (intlWeek != null) f.intlRelease = intlWeek;
  else if (f.intlRelease == null) f.intlRelease = domesticWeek;
}

export function rescheduleFilm(s, f, d = {}, pay) {
  check(canRescheduleFilm(s, f), "Released films keep their original opening date");
  if (d.indefinite === true || d.indefinite === "true" || d.indefinite === "on" || d.mode === "delay")
    return delayReleaseIndefinitely(s, f, d, pay);

  const wait = d.wait ?? d.targetWait;
  const week = d.week != null ? +d.week : future(s, wait);
  const intlWait = d.intlWait;
  const intlWeek =
    d.intlWeek != null
      ? +d.intlWeek
      : intlWait != null && intlWait !== ""
        ? future(s, intlWait)
        : null;
  const inspection = inspectReschedule(s, f, { week, intlWeek });
  const decision = applyResolution(s, f, inspection, d, pay);
  if (!decision.proceed) return { film: f, inspection, moved: false, renegotiate: true };

  const kept = clonePreserve(f);
  const allowConflicts = Boolean(decision.accepted || decision.resolvedWith);
  const booked = f.stage === "Scheduled" || f.heldBooking || (f.release != null && f.adsPaid != null);

  if (f.heldBooking || booked) {
    if (f.release == null) {
      f.release = f.previousRelease ?? week;
      f.stage = "Scheduled";
    }
    moveDate(s, f, week, false, { allowConflicts, intlRelease: intlWeek ?? week });
    f.stage = "Scheduled";
    f.heldBooking = false;
    f.unscheduled = false;
    updateBookingReleaseWeek(s, f.id, week, "Booked");
  } else if (f.release) {
    moveDate(s, f, week, false, { allowConflicts, intlRelease: intlWeek ?? week });
  } else {
    planDate(s, f, week, !!d.announce, d.theme, { allowConflicts, intlRelease: intlWeek ?? week });
  }
  applyIntlWeek(f, intlWeek, week);
  restorePreserve(f, kept);
  if (f.stage === "Scheduled") f.estimate = f.estimate;
  news(
    s,
    f.title +
      " · opening moved to " +
      date(s, week) +
      (f.intlRelease != null && f.intlRelease !== week
        ? " · international " + date(s, f.intlRelease)
        : ""),
  );
  return { film: f, inspection, moved: true, week };
}

export function restoreUnscheduledFilm(s, f, d = {}, pay) {
  check(f && (f.unscheduled || f.release == null), "Choose an unscheduled film");
  check(canRescheduleFilm(s, f), "This film cannot return to the calendar");
  return rescheduleFilm(s, f, { ...d, announce: d.announce ?? true }, pay);
}

export function migrateReleaseSchedule(s) {
  if (!s) return s;
  initDistribution(s);
  return s;
}

function partnerName(s, f) {
  if (isSoldStudioFilm(f)) return soldFilmBuyerName(f);
  const a = attachedAgreement(s, f);
  if (a?.counterparty?.name) return a.counterparty.name;
  const booking = getBookingForFilm(s, f.id);
  if (booking?.legacy) return "Existing arrangement";
  return "";
}

function franchiseLabel(s, f) {
  return (f.brands || [])
    .map((i) => s.brands?.[i]?.title)
    .filter(Boolean)
    .join(", ");
}

function matchesFilters(entry, filters = {}) {
  if (filters.studio === "player" && entry.side !== "player") return false;
  if (filters.studio === "rivals" && entry.side !== "rival") return false;
  if (filters.subsidiary && filters.subsidiary !== "all") {
    if (!filmMatchesLabelFilter(entry, filters.subsidiary)) return false;
  }
  if (filters.genre && filters.genre !== "all" && entry.genre !== filters.genre) return false;
  if (filters.franchise && filters.franchise !== "all") {
    if (!(entry.brandIds || []).includes(+filters.franchise) && String(entry.franchiseId ?? "") !== String(filters.franchise))
      return false;
  }
  if (filters.partner && filters.partner !== "all") {
    if (String(entry.partner || "") !== String(filters.partner) && String(entry.partnerId || "") !== String(filters.partner))
      return false;
  }
  if (filters.status && filters.status !== "all") {
    if (filters.status === "commitment") return entry.kind === "commitment";
    if (entry.status !== filters.status) return false;
  }
  return true;
}

export function listCalendarEntries(s, filters = {}) {
  initDistribution(s);
  migrateReleaseSchedule(s);
  const entries = [];
  for (const f of s.films || []) {
    if (!f || f.stage === "Cancelled" || f.indieSale || f.stage === "Sold") continue;
    const domestic = filmDomesticWeek(f);
    const intl = filmIntlWeek(f);
    const status = filmReleaseStatus(s, f);
    const base = {
      id: f.id,
      title: f.title,
      genre: f.genre,
      stage: f.stage,
      side: "player",
      studio: filmDisplayLabel(s, f),
      subsidiaryId: f.subsidiaryId ?? null,
      coLabels: filmCoLabelIds(f),
      brandIds: f.brands || [],
      franchise: franchiseLabel(s, f),
      partner: partnerName(s, f),
      partnerId: attachedAgreement(s, f)?.counterparty?.id || "",
      festival: Boolean(f.distributionOnly || f.premiere),
      heldBooking: Boolean(f.heldBooking),
      status,
      formats: f.releaseFormats || getBookingForFilm(s, f.id)?.formats || [],
    };
    if (domestic != null) {
      entries.push({
        ...base,
        kind: "domestic",
        week: domestic,
        window: "Domestic",
      });
    }
    if (intl != null && intl !== domestic) {
      entries.push({
        ...base,
        kind: "international",
        week: intl,
        window: "International",
      });
    }
    if (domestic == null && f.stage !== "Shelved") {
      entries.push({
        ...base,
        kind: "unscheduled",
        week: null,
        window: "Unscheduled",
        status: f.stage === "Marketing" || f.heldBooking || f.unscheduled ? "unscheduled" : status,
      });
    }
  }
  if (!s.rules?.noStudios) {
    for (const x of s.competition || []) {
      if (x.release == null) continue;
      entries.push({
        id: x.id,
        title: x.title,
        genre: x.genre,
        stage: x.stage || "Scheduled",
        side: "rival",
        studio: resolveBuyer(s, x.company)?.label
          ? studioDisplayNameAt(s, resolveBuyer(s, x.company).label, x.release)
          : "Rival studio",
        subsidiaryId: null,
        brandIds: [],
        franchise: "",
        partner: x.indieAuctionFilmId != null
          ? soldFilmBuyerName((s.films || []).find((f) => f.id === x.indieAuctionFilmId)) ||
            (resolveBuyer(s, x.company)?.label
              ? studioDisplayNameAt(s, resolveBuyer(s, x.company).label, x.release)
              : "")
          : "",
        partnerId: "",
        festival: false,
        kind: "rival",
        week: x.release,
        window: "Domestic",
        status: x.release <= s.week ? "released" : "scheduled",
      });
    }
  }
  for (const a of listAgreements(s, { status: "Active" })) {
    entries.push({
      id: "agr-" + a.id,
      title: a.title,
      genre: "",
      stage: a.status,
      side: "player",
      studio: a.entityId != null ? subsidiaryNameFor(s, a.entityId) || s.studio : s.studio,
      subsidiaryId: a.entityId ?? null,
      brandIds: [],
      franchise: "",
      partner: a.counterparty?.name || "",
      partnerId: a.counterparty?.id || "",
      festival: false,
      kind: "commitment",
      week: a.startWeek,
      endWeek: a.endWeek,
      window: "Contract window",
      status: "commitment",
      formats: a.terms?.formatTerms?.formats || [],
      formatSummary: a.terms?.formatTerms?.active
        ? [
            (a.terms.formatTerms.formats || []).filter((fmt) => fmt !== "Standard 2D").join(" + "),
            Object.entries(a.terms.formatTerms.guaranteedScreens || {})
              .filter(([, n]) => n > 0)
              .map(([fmt, n]) => n + " " + fmt)
              .join(", "),
          ]
            .filter(Boolean)
            .join(" · ")
        : "",
    });
  }
  for (const plan of s.plans || []) {
    if (plan.closed || plan.film) continue;
    entries.push({
      id: "plan-" + plan.id,
      title: plan.title,
      genre: "",
      stage: plan.status || "Planned",
      side: "player",
      studio: s.studio,
      subsidiaryId: null,
      brandIds: plan.brand != null ? [plan.brand] : [],
      franchise: plan.brand != null ? s.brands?.[plan.brand]?.title || "" : "",
      franchiseId: plan.brand,
      partner: "",
      partnerId: "",
      festival: false,
      kind: "franchise",
      week: plan.due,
      window: "Franchise plan",
      status: "scheduled",
    });
  }
  return entries.filter((entry) => matchesFilters(entry, filters));
}

export function calendarConflictsForWeek(s, week, film = null) {
  const entries = listCalendarEntries(s).filter((e) => e.week != null && Math.abs(e.week - week) <= 1);
  const conflicts = [];
  const player = entries.filter((e) => e.side === "player" && e.kind !== "commitment");
  if (player.length >= 2) {
    conflicts.push({
      type: "cannibalization",
      text: player.map((e) => e.title).join(", ") + " share this window",
    });
  }
  const rivals = entries.filter((e) => e.side === "rival");
  if (player.length && rivals.length) {
    conflicts.push({
      type: "competitive",
      text: rivals.length + " rival opening(s) within a week",
    });
  }
  if (film) {
    const inspection = inspectReschedule(s, film, { week });
    for (const reason of inspection.reasons || [])
      conflicts.push({ type: "contractual", text: reason });
  }
  return conflicts;
}

export function releaseScheduleAction(s, action, d, pay) {
  if (!String(action || "").match(/^(rescheduleRelease|delayRelease|restoreRelease|resolveReleaseConflict)$/))
    return false;
  initDistribution(s);
  const f = (s.films || []).find((x) => x.id === +(d.filmId || d.id));
  check(f, "Choose a film");
  if (action === "delayRelease") {
    delayReleaseIndefinitely(s, f, d, pay);
    return true;
  }
  if (action === "restoreRelease") {
    restoreUnscheduledFilm(s, f, d, pay);
    return true;
  }
  rescheduleFilm(s, f, d, pay);
  return true;
}

export function unscheduledCompletedFilms(s) {
  return (s.films || []).filter(
    (f) =>
      f &&
      !isReleasedFilm(f) &&
      f.stage !== "Cancelled" &&
      f.stage !== "Shelved" &&
      f.stage !== "Sold" &&
      !f.indieSale &&
      (f.unscheduled || ((f.stage === "Marketing" || f.heldBooking) && f.release == null)),
  );
}

export function calendarFilterOptions(s) {
  const genres = [...new Set((s.films || []).map((f) => f.genre).filter(Boolean))].sort();
  const franchises = (s.brands || [])
    .map((b, i) => [i, b.title])
    .filter(([, title]) => title);
  const subsidiaries = [
    ["all", "All labels"],
    ["parent", s.studio + " (parent)"],
    ...(s.corporate?.subsidiaries || [])
      .filter((sub) => sub && sub.active !== false)
      .map((sub) => [String(sub.id), sub.name]),
  ];
  const partners = [
    ["all", "All partners"],
    ...listAgreements(s)
      .map((a) => [a.counterparty?.id || a.counterparty?.name, a.counterparty?.name])
      .filter(([, name]) => name),
  ];
  return { genres, franchises, subsidiaries, partners };
}

export { target };
