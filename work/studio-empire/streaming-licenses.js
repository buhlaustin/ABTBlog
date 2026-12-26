// Streaming content licenses live on s.distribution.agreements as kind
// "streaming-license". They grant the right to stream existing titles for the
// contract term only: never IP ownership, never sequels, never s.films / s.brands.
//
// Dollar amounts are $K ($1M = 1_000, $1B = 1_000_000).

import { check, num } from "./world.js";
import { initDistribution } from "./distribution.js";
import { acquiredLibraryFilms } from "./acquired-library.js";
import { platformForStudio } from "./streamers.js";
import { eligibleHistoricalFilms } from "./history.js";
import { detectHistoricalFranchise } from "./film-database.js";
import { RIVAL_TV_SHOWS } from "./tv.js";

export const STREAMING_LICENSE_KIND = "streaming-license";
export const LICENSE_TERRITORIES = ["domestic", "international", "worldwide"];
export const LICENSE_PAYMENTS = ["upfront", "recurring", "revshare"];
export const LICENSE_PACKAGES = ["title", "franchise", "studio"];

const TERRITORY_MULT = { domestic: 0.58, international: 0.62, worldwide: 1 };
const PACKAGE_DISCOUNT = { title: 1, franchise: 0.85, studio: 0.75 };

const ownLibrary = (s) =>
  (s.films || []).filter((f) => f.stage === "Library" && !f.distributionOnly);

function playerOwnedCompetitionIds(s) {
  const ids = new Set();
  for (const f of acquiredLibraryFilms(s)) {
    if (f.competitionId != null) ids.add(f.competitionId);
  }
  for (const x of s.competition || []) {
    if (x.acquiredByPlayer) ids.add(x.id);
  }
  return ids;
}

function playerOwnedStudios(s) {
  const names = new Set();
  for (const sub of s.corporate?.subsidiaries || []) {
    if (!sub || sub.active === false) continue;
    names.add(sub.name);
    const c = s.companies?.[sub.companyIndex];
    if (c?.label) names.add(c.label);
  }
  return names;
}

export function listStreamingLicenses(s, filter = {}) {
  initDistribution(s);
  return (s.distribution.agreements || []).filter((a) => {
    if (a.kind !== STREAMING_LICENSE_KIND) return false;
    if (filter.status && a.status !== filter.status) return false;
    if (filter.active && !(a.status === "Active" && s.week <= a.endWeek)) return false;
    return true;
  });
}

export function activeStreamingLicenses(s) {
  return listStreamingLicenses(s, { active: true });
}

function licensedTitleKeys(s) {
  const keys = new Set();
  for (const a of activeStreamingLicenses(s)) {
    for (const t of a.streaming?.titles || []) keys.add(t.key);
  }
  return keys;
}

function titleKey(kind, id) {
  return kind + ":" + id;
}

function franchiseOf(film) {
  if (film.rivalBrand) return film.rivalBrand;
  if (film.franchise) return film.franchise;
  return detectHistoricalFranchise(film.title) || null;
}

function competitionAvailable(s, film, ownedIds) {
  if (!film || !film.done) return false;
  if (ownedIds.has(film.id) || film.acquiredByPlayer) return false;
  if ((film.rightsEnd || 0) > s.week && film.streamingExclusiveLock) return false;
  return true;
}

function historicalAvailable(s, row, ownedStudios) {
  if (!row) return false;
  if (ownedStudios.has(row.studio)) return false;
  return true;
}

export function marketplaceTitles(s) {
  initDistribution(s);
  const ownedIds = playerOwnedCompetitionIds(s);
  const ownedStudios = playerOwnedStudios(s);
  const taken = licensedTitleKeys(s);
  const titles = [];

  for (const film of s.competition || []) {
    if (!competitionAvailable(s, film, ownedIds)) continue;
    const key = titleKey("film", film.id);
    if (taken.has(key)) continue;
    const studio = s.companies?.[film.company]?.label || "Independent";
    if (ownedStudios.has(studio)) continue;
    titles.push({
      key,
      media: "film",
      id: film.id,
      title: film.title,
      studio,
      company: film.company,
      genre: film.genre || "Drama",
      quality: film.quality ?? film.audienceScore ?? 60,
      audienceScore: film.audienceScore ?? film.quality ?? 60,
      power: film.power || 0,
      gross: (film.dom || 0) + (film.int || 0),
      franchise: franchiseOf(film),
      year: null,
    });
  }

  if (s.timeline !== "fictional") {
    for (const row of eligibleHistoricalFilms(s)) {
      if (!historicalAvailable(s, row, ownedStudios)) continue;
      const key = titleKey("hist", row.key);
      if (taken.has(key)) continue;
      titles.push({
        key,
        media: "film",
        id: row.key,
        title: row.title,
        studio: row.studio,
        company: (s.companies || []).findIndex((c) => c.label === row.studio),
        genre: "Drama",
        quality: 72,
        audienceScore: 72,
        power: Math.round((row.gross || 0) * 0.4),
        gross: row.gross || 0,
        franchise: detectHistoricalFranchise(row.title),
        year: row.year,
        historical: true,
      });
    }
  }

  for (const show of RIVAL_TV_SHOWS) {
    const key = titleKey("tv", show.title);
    if (taken.has(key)) continue;
    if (ownedStudios.has(show.studio)) continue;
    titles.push({
      key,
      media: "series",
      id: show.title,
      title: show.title,
      studio: show.studio,
      company: null,
      genre: show.genre || "Drama",
      quality: show.quality ?? 70,
      audienceScore: show.quality ?? 70,
      power: 4000,
      gross: 0,
      franchise: null,
      format: show.format,
    });
  }

  return titles;
}

export function marketplaceOffers(s, filters = {}) {
  const titles = marketplaceTitles(s);
  const q = String(filters.query || "")
    .trim()
    .toLowerCase();
  const media = filters.media || "all";
  const studio = filters.studio || "all";
  const genre = filters.genre || "all";
  const matched = titles.filter((t) => {
    if (media !== "all" && t.media !== media) return false;
    if (studio !== "all" && t.studio !== studio) return false;
    if (genre !== "all" && t.genre !== genre) return false;
    if (q && !(t.title + " " + t.studio + " " + (t.franchise || "")).toLowerCase().includes(q))
      return false;
    return true;
  });

  const offers = matched.map((t) => ({
    id: t.key,
    packageType: "title",
    title: t.title,
    studio: t.studio,
    media: t.media,
    genre: t.genre,
    quality: t.quality,
    franchise: t.franchise,
    titles: [t],
  }));

  const byFranchise = new Map();
  for (const t of titles) {
    if (!t.franchise) continue;
    if (studio !== "all" && t.studio !== studio) continue;
    const list = byFranchise.get(t.franchise) || [];
    list.push(t);
    byFranchise.set(t.franchise, list);
  }
  for (const [name, list] of byFranchise) {
    if (list.length < 2) continue;
    if (q && !name.toLowerCase().includes(q) && !list.some((t) => t.title.toLowerCase().includes(q)))
      continue;
    offers.push({
      id: "franchise:" + name,
      packageType: "franchise",
      title: name + " franchise",
      studio: list[0].studio,
      media: "film",
      genre: list[0].genre,
      quality: Math.round(list.reduce((n, t) => n + t.quality, 0) / list.length),
      franchise: name,
      titles: list,
    });
  }

  const byStudio = new Map();
  for (const t of titles) {
    const list = byStudio.get(t.studio) || [];
    list.push(t);
    byStudio.set(t.studio, list);
  }
  for (const [name, list] of byStudio) {
    if (list.length < 3) continue;
    if (studio !== "all" && name !== studio) continue;
    if (q && !name.toLowerCase().includes(q)) continue;
    offers.push({
      id: "studio:" + name,
      packageType: "studio",
      title: name + " library package",
      studio: name,
      media: "film",
      genre: "Library",
      quality: Math.round(list.reduce((n, t) => n + t.quality, 0) / list.length),
      franchise: null,
      titles: list,
    });
  }

  const packageType = filters.packageType || "all";
  return offers.filter((o) => packageType === "all" || o.packageType === packageType);
}

function titleBaseFee(t) {
  const quality = t.quality || 60;
  const power = Math.max(t.power || 0, t.gross || 0, 800);
  const franchise = t.franchise ? 1.4 : 1;
  const series = t.media === "series" ? 1.15 : 1;
  return Math.round((900 + quality * 48 + Math.sqrt(power) * 16) * franchise * series);
}

export function quoteStreamingLicense(s, spec = {}) {
  const offers = marketplaceOffers(s);
  const offer =
    offers.find((o) => o.id === spec.offerId) ||
    offers.find((o) => o.packageType === "title" && o.titles[0]?.key === spec.offerId);
  check(offer, "That title is not available to license");
  const exclusive = spec.exclusive === true || spec.exclusive === "Yes" || spec.exclusive === "exclusive";
  const territory = LICENSE_TERRITORIES.includes(spec.territory) ? spec.territory : "worldwide";
  const weeks = clampWeeks(spec.weeks ?? spec.duration ?? 52);
  const payment = LICENSE_PAYMENTS.includes(spec.payment) ? spec.payment : "upfront";
  const renewalOption = spec.renewalOption !== false && spec.renewalOption !== "No";
  const raw = offer.titles.reduce((n, t) => n + titleBaseFee(t), 0);
  const packageMult = PACKAGE_DISCOUNT[offer.packageType] || 1;
  const exclusiveMult = exclusive ? 1.55 : 0.68;
  const territoryMult = TERRITORY_MULT[territory] || 1;
  const durationMult = weeks / 52;
  let total = Math.max(200, Math.round(raw * packageMult * exclusiveMult * territoryMult * durationMult));
  if (spec.fee != null && spec.fee !== "") total = Math.max(1, Math.round(Number(spec.fee)));
  const weekly = Math.max(1, Math.ceil(total / weeks));
  const upfront =
    payment === "upfront" ? total : payment === "revshare" ? Math.round(total * 0.18) : 0;
  const revShare = payment === "revshare" ? (exclusive ? 0.14 : 0.09) : 0;
  return {
    offer,
    exclusive,
    territory,
    weeks,
    payment,
    renewalOption,
    total,
    weekly: payment === "recurring" ? weekly : 0,
    upfront,
    revShare,
  };
}

function clampWeeks(v) {
  const n = Math.round(Number(v) || 52);
  return Math.max(52, Math.min(260, n));
}

function territoryFlags(territory) {
  return {
    domestic: territory === "domestic" || territory === "worldwide",
    international: territory === "international" || territory === "worldwide",
    worldwide: territory === "worldwide",
  };
}

function lockTitles(s, titles, end, exclusive) {
  for (const t of titles) {
    if (t.media !== "film" || t.historical) continue;
    const film = (s.competition || []).find((x) => x.id === t.id);
    if (!film) continue;
    if (exclusive) {
      film.rightsEnd = Math.max(film.rightsEnd || 0, end);
      film.streamingExclusiveLock = true;
      film.streamingPlatform = s.empire?.service?.name || "Licensed streaming window";
      film.streamingContract = {
        platform: film.streamingPlatform,
        exclusive: true,
        end,
        playerLicense: true,
      };
    } else {
      film.playerNonExclusiveUntil = Math.max(film.playerNonExclusiveUntil || 0, end);
    }
  }
}

function unlockTitles(s, agreement) {
  const end = agreement.endWeek;
  for (const t of agreement.streaming?.titles || []) {
    if (t.media !== "film" || t.historical) continue;
    const film = (s.competition || []).find((x) => x.id === t.id);
    if (!film) continue;
    const stillExclusive = activeStreamingLicenses(s).some(
      (a) =>
        a.id !== agreement.id &&
        a.streaming?.exclusive &&
        (a.streaming.titles || []).some((x) => x.key === t.key),
    );
    if (!stillExclusive && film.streamingContract?.playerLicense && (film.rightsEnd || 0) <= end) {
      if (film.streamingExclusiveLock) {
        film.rightsEnd = s.week;
        film.streamingExclusiveLock = false;
      }
      if (film.streamingContract?.playerLicense) delete film.streamingContract;
    }
  }
}

function snapshotIpState(s) {
  return {
    films: (s.films || []).length,
    brands: (s.brands || []).length,
    franchises: Array.isArray(s.franchises) ? s.franchises.length : 0,
    ips: (s.empire?.ips || []).length,
  };
}

function assertNoIpTransfer(s, before) {
  check((s.films || []).length === before.films, "Streaming licenses cannot add player films");
  check((s.brands || []).length === before.brands, "Streaming licenses cannot add player franchises");
  if (Array.isArray(s.franchises))
    check(s.franchises.length === before.franchises, "Streaming licenses cannot add player franchises");
}

export function signStreamingLicense(s, spec, pay) {
  initDistribution(s);
  const quote = quoteStreamingLicense(s, spec);
  const before = snapshotIpState(s);
  const start = s.week;
  const end = s.week + quote.weeks;
  const id = s.distribution.nextAgreementId++;
  const serviceName = s.empire?.service?.name || s.studio + " streaming";
  const agreement = {
    id,
    kind: STREAMING_LICENSE_KIND,
    title: quote.offer.title + " · streaming license",
    status: "Active",
    entityId: null,
    counterparty: { id: quote.offer.studio, name: quote.offer.studio },
    signedWeek: start,
    startWeek: start,
    endWeek: end,
    territories: territoryFlags(quote.territory),
    guaranteedFilms: 0,
    optionFilms: 0,
    optionalFilms: 0,
    slots: [],
    terms: {
      exclusivity: quote.exclusive ? "term" : "none",
      studioShare: 0,
    },
    performanceOptions: [],
    financing: {
      grant: { amount: 0, disbursed: true, ledgerKey: null },
      advance: { amount: 0, disbursed: true, recouped: 0, ledgerKey: null },
      revolver: { limit: 0, drawn: 0, facilityId: null, years: 0, repayByWeek: null, opened: false },
    },
    filmIds: [],
    fulfillment: [],
    custom: false,
    legacy: Boolean(spec.legacy),
    notes: "Streaming rights only. No IP ownership, sequels, remakes, or merchandising.",
    history: [{ week: start, text: "Signed streaming license with " + quote.offer.studio }],
    streaming: {
      packageType: quote.offer.packageType,
      exclusive: quote.exclusive,
      territory: quote.territory,
      payment: quote.payment,
      total: quote.total,
      weekly: quote.weekly,
      upfront: quote.upfront,
      revShare: quote.revShare,
      renewalOption: quote.renewalOption,
      titles: quote.offer.titles.map((t) => ({ ...t })),
      viewership: 0,
      spend: 0,
      serviceName,
      preLaunch: !s.empire?.service,
    },
  };
  s.distribution.agreements.push(agreement);
  if (quote.upfront > 0) {
    pay(s, null, "Streaming rights", -quote.upfront);
    agreement.streaming.spend += quote.upfront;
  }
  lockTitles(s, agreement.streaming.titles, end, quote.exclusive);
  syncServiceLeases(s);
  assertNoIpTransfer(s, before);
  return agreement;
}

export function rivalRenewalDecision(s, agreement) {
  const st = agreement?.streaming || {};
  if (st.renewalOption === false) {
    return { ok: false, reason: "This license has no renewal option." };
  }
  const studio = agreement.counterparty?.name;
  const idx = (s.companies || []).findIndex((c) => c.label === studio);
  const platform = idx >= 0 ? platformForStudio(s, idx) : null;
  const titles = st.titles || [];
  const peak = titles.reduce((n, t) => Math.max(n, t.quality || 0), 0);
  const franchise = titles.some((t) => t.franchise) || st.packageType === "franchise";
  const valuable = peak >= 82 || franchise || st.packageType === "studio";
  if (platform && !platform.player && valuable && (st.exclusive || peak >= 88)) {
    return {
      ok: false,
      reason:
        studio +
        " declined to renew. They want " +
        (titles[0]?.title || "this catalog") +
        " for " +
        platform.name +
        ".",
    };
  }
  return { ok: true };
}

export function renewStreamingLicense(s, id, pay, extra = {}) {
  initDistribution(s);
  const a = s.distribution.agreements.find((x) => x.id === +id && x.kind === STREAMING_LICENSE_KIND);
  check(a && (a.status === "Active" || a.status === "Expired"), "Choose a streaming license to renew");
  const decision = rivalRenewalDecision(s, a);
  check(decision.ok, decision.reason);
  const weeks = clampWeeks(extra.weeks ?? a.streaming?.weeks ?? 52);
  const quoteFee =
    extra.fee != null && extra.fee !== ""
      ? Math.max(1, Math.round(Number(extra.fee)))
      : Math.max(200, Math.round((a.streaming?.total || 1000) * (weeks / Math.max(52, a.endWeek - a.startWeek))));
  a.endWeek = Math.max(a.endWeek, s.week) + weeks;
  a.status = "Active";
  a.streaming.renewedWeek = s.week;
  a.history.push({ week: s.week, text: "Renewed through week " + a.endWeek });
  if ((a.streaming.payment || "upfront") === "upfront") {
    pay(s, null, "Streaming rights", -quoteFee);
    a.streaming.spend = (a.streaming.spend || 0) + quoteFee;
  } else {
    a.streaming.weekly = Math.max(1, Math.ceil(quoteFee / weeks));
    a.streaming.total = quoteFee;
  }
  lockTitles(s, a.streaming.titles, a.endWeek, a.streaming.exclusive);
  syncServiceLeases(s);
  return a;
}

export function declineStreamingRenewal(s, id) {
  initDistribution(s);
  const a = s.distribution.agreements.find((x) => x.id === +id && x.kind === STREAMING_LICENSE_KIND);
  check(a, "Choose a streaming license");
  a.streaming.renewalDeclined = true;
  a.streaming.renewalOption = false;
  a.history.push({ week: s.week, text: "Renewal declined" });
  return a;
}

export function expireStreamingLicenses(s) {
  initDistribution(s);
  for (const a of s.distribution.agreements || []) {
    if (a.kind !== STREAMING_LICENSE_KIND) continue;
    if (a.streaming?.catalogCleared) continue;
    if (a.status === "Active" && s.week > a.endWeek) {
      a.status = "Expired";
      a.history.push({ week: s.week, text: "Expired" });
    }
    if (a.status === "Expired" || a.status === "Terminated" || s.week > a.endWeek) {
      a.status = a.status === "Terminated" ? "Terminated" : "Expired";
      unlockTitles(s, a);
      a.streaming ??= {};
      a.streaming.catalogCleared = true;
    }
  }
  syncServiceLeases(s);
}

export function chargeStreamingLicenses(s, pay, weeklyIncome) {
  expireStreamingLicenses(s);
  let spend = 0;
  for (const a of activeStreamingLicenses(s)) {
    const st = a.streaming || {};
    let due = 0;
    if (st.payment === "recurring") due = st.weekly || 0;
    if (st.payment === "revshare") due = Math.round((weeklyIncome || 0) * (st.revShare || 0));
    if (due > 0) {
      pay(s, null, st.payment === "revshare" ? "Streaming license revenue share" : "Streaming license payment", -due);
      st.spend = (st.spend || 0) + due;
      spend += due;
    }
  }
  return spend;
}

export function licensedCatalog(s) {
  const rows = [];
  for (const a of activeStreamingLicenses(s)) {
    for (const t of a.streaming?.titles || []) {
      rows.push({
        ...t,
        badge: "Licensed",
        exclusive: Boolean(a.streaming.exclusive),
        territory: a.streaming.territory,
        expires: a.endWeek,
        agreementId: a.id,
        counterparty: a.counterparty?.name,
        payment: a.streaming.payment,
      });
    }
  }
  return rows;
}

export function ownedCatalog(s) {
  const rows = [];
  for (const f of ownLibrary(s)) {
    rows.push({
      key: "owned:" + f.id,
      media: f.series ? "series" : "film",
      id: f.id,
      title: f.title,
      studio: s.studio,
      genre: f.genre,
      quality: f.audienceScore ?? f.quality ?? 60,
      audienceScore: f.audienceScore ?? 60,
      franchise: (f.brands || []).map((i) => s.brands[i]?.title).filter(Boolean)[0] || null,
      badge: f.original ? "Original" : "Owned",
      exclusive: Boolean(f.exclusiveHome || f.original),
      expires: null,
      original: Boolean(f.original),
      acquiredCatalog: false,
      onAir: f.onAir,
    });
  }
  for (const f of acquiredLibraryFilms(s)) {
    rows.push({
      key: "acq:" + f.id,
      media: "film",
      id: f.id,
      title: f.title,
      studio: f.acquiredFrom,
      genre: f.genre,
      quality: f.audienceScore ?? f.quality ?? 60,
      audienceScore: f.audienceScore ?? 60,
      franchise: detectHistoricalFranchise(f.title),
      badge: "Owned",
      exclusive: Boolean(f.exclusiveHome),
      expires: f.legacyUntil > s.week ? f.legacyUntil : null,
      original: false,
      acquiredCatalog: true,
      onAir: f.onAir,
      rightsLocked: (f.legacyUntil || 0) > s.week,
    });
  }
  for (const show of s.television?.series || []) {
    const aired = (show.seasons || []).some((se) => se.stage === "Completed" || se.stage === "Airing");
    if (!aired) continue;
    const ownStream = (show.seasons || []).some((se) => se.distribution === "Own Streaming");
    rows.push({
      key: "tv:" + show.id,
      media: "series",
      id: show.id,
      title: show.title,
      studio: s.studio,
      genre: show.genre,
      quality: show.avgQuality || 60,
      audienceScore: show.avgQuality || 60,
      franchise: show.brandId != null ? s.brands[show.brandId]?.title : null,
      badge: ownStream ? "Original" : "Owned",
      exclusive: ownStream,
      expires: null,
      original: ownStream,
    });
  }
  return rows;
}

export function fullCatalog(s) {
  return [...ownedCatalog(s), ...licensedCatalog(s)];
}

export function catalogMetrics(s) {
  const week = s.week || 0;
  const liveOwned = ownedCatalog(s).filter((t) => {
    if (t.rightsLocked) return false;
    if (t.media === "series") return true;
    return t.onAir != null && t.onAir <= week;
  });
  const catalog = [...liveOwned, ...licensedCatalog(s)];
  const count = catalog.length;
  const quality = count ? catalog.reduce((n, t) => n + (t.quality || 0), 0) / count : 0;
  const genres = new Set(catalog.map((t) => t.genre).filter(Boolean));
  const franchises = new Set(catalog.map((t) => t.franchise).filter(Boolean));
  const exclusives = catalog.filter((t) => t.exclusive).length;
  const originals = catalog.filter((t) => t.badge === "Original");
  const originalQuality = originals.length
    ? originals.reduce((n, t) => n + (t.quality || 0), 0) / originals.length
    : 0;
  const licensed = catalog.filter((t) => t.badge === "Licensed").length;
  return {
    count,
    quality,
    genres: genres.size,
    franchises: franchises.size,
    exclusives,
    originals: originals.length,
    originalQuality,
    licensed,
    catalog,
  };
}

export function catalogDemandScore(metrics) {
  if (!metrics.count) return 0;
  const size = Math.sqrt(metrics.count) * 42;
  const quality = Math.max(0, metrics.quality - 40) * 1.35;
  const diversity = Math.min(8, metrics.genres) * 7;
  const franchise = Math.min(6, metrics.franchises) * 14;
  const exclusive = Math.min(12, metrics.exclusives) * 5;
  const originals =
    metrics.originals > 0 ? metrics.originals * 10 + Math.max(0, metrics.originalQuality - 70) * 2.4 : 0;
  return size + quality + diversity + franchise + exclusive + originals;
}

export function syncServiceLeases(s) {
  const p = s.empire?.service;
  if (!p) return [];
  p.leases = licensedCatalog(s)
    .filter((t) => t.media === "film" && typeof t.id === "number")
    .map((t) => ({
      id: t.id,
      title: t.title,
      quality: t.quality,
      end: t.expires,
      agreementId: t.agreementId,
    }));
  return p.leases;
}

export function migrateStreamingLicenses(s) {
  if (!s) return s;
  initDistribution(s);
  const p = s.empire?.service;
  if (p) {
    if (!p.tiers) {
      const price = p.price || 11;
      p.tiers = {
        ads: { enabled: true, price: Math.max(5, price - 4), mix: 0.35 },
        standard: { enabled: true, price, mix: 0.5 },
        premium: { enabled: true, price: price + 6, mix: 0.15 },
      };
    }
    if (!p.ads) p.ads = { enabled: true, load: 40 };
    p.adIncome ??= 0;
    p.licenseSpend ??= 0;
    const existing = new Set(
      listStreamingLicenses(s)
        .flatMap((a) => (a.streaming?.titles || []).map((t) => t.key)),
    );
    for (const lease of p.leases || []) {
      if (lease.end <= s.week) continue;
      const key = titleKey("film", lease.id);
      if (existing.has(key)) continue;
      const film = (s.competition || []).find((x) => x.id === lease.id);
      const id = s.distribution.nextAgreementId++;
      s.distribution.agreements.push({
        id,
        kind: STREAMING_LICENSE_KIND,
        title: (lease.title || film?.title || "Catalog title") + " · streaming license",
        status: "Active",
        entityId: null,
        counterparty: {
          id: s.companies?.[film?.company]?.label || "Third-party studio",
          name: s.companies?.[film?.company]?.label || "Third-party studio",
        },
        signedWeek: Math.max(0, (lease.end || s.week) - 52),
        startWeek: Math.max(0, (lease.end || s.week) - 52),
        endWeek: lease.end,
        territories: territoryFlags("worldwide"),
        slots: [],
        terms: { exclusivity: "term", studioShare: 0 },
        financing: {
          grant: { amount: 0, disbursed: true },
          advance: { amount: 0, disbursed: true, recouped: 0 },
          revolver: { limit: 0, drawn: 0 },
        },
        filmIds: [],
        fulfillment: [],
        legacy: true,
        notes: "Migrated from a 52-week streaming lease.",
        history: [{ week: s.week, text: "Migrated existing streaming lease" }],
        streaming: {
          packageType: "title",
          exclusive: true,
          territory: "worldwide",
          payment: "upfront",
          total: 0,
          weekly: 0,
          upfront: 0,
          revShare: 0,
          renewalOption: true,
          titles: [
            {
              key,
              media: "film",
              id: lease.id,
              title: lease.title || film?.title,
              studio: s.companies?.[film?.company]?.label || "Third-party studio",
              genre: film?.genre || "Drama",
              quality: lease.quality ?? film?.quality ?? 60,
              franchise: film ? franchiseOf(film) : null,
            },
          ],
          viewership: 0,
          spend: 0,
        },
      });
    }
    syncServiceLeases(s);
  }
  expireStreamingLicenses(s);
  return s;
}

export function recordLicenseViewership(s, adds) {
  const licenses = activeStreamingLicenses(s);
  if (!licenses.length || !adds) return;
  const share = Math.floor(adds / licenses.length);
  for (const a of licenses) {
    a.streaming.viewership = (a.streaming.viewership || 0) + share;
  }
}

export function streamingPnL(s) {
  const p = s.empire?.service;
  const week = s.week || 0;
  const from = Math.max(0, week - 51);
  let licensing = 0;
  let originals = 0;
  let subscriptions = 0;
  let ads = 0;
  let operations = 0;
  const originalIds = new Set((s.films || []).filter((f) => f.original).map((f) => f.id));
  for (const row of s.ledger || []) {
    const [w, type, amount, filmId] = row;
    if (w < from) continue;
    if (amount < 0 && /Streaming rights|Streaming license payment|Streaming license revenue share/.test(type))
      licensing += -amount;
    if (amount < 0 && originalIds.has(filmId)) originals += -amount;
    if (amount > 0 && type === "Subscriptions") subscriptions += amount;
    if (amount > 0 && type === "Streaming advertising") ads += amount;
    if (amount < 0 && type === "Streaming operations") operations += -amount;
  }
  const revenue = subscriptions + ads;
  const spend = licensing + originals + operations;
  return {
    subscriptions,
    ads,
    revenue,
    licensing,
    originals,
    operations,
    spend,
    net: revenue - spend,
    weeklyLicensing: p?.licenseSpend || 0,
  };
}

export function blendedArpu(p) {
  if (!p) return 0;
  const tiers = p.tiers;
  if (!tiers) return p.price || 0;
  let mix = 0;
  let value = 0;
  for (const key of ["ads", "standard", "premium"]) {
    const t = tiers[key];
    if (!t?.enabled) continue;
    mix += t.mix || 0;
    value += (t.mix || 0) * (t.price || 0);
  }
  const sub = mix > 0 ? value / mix : p.price || 0;
  const adLoad = p.ads?.enabled ? (p.ads.load || 0) / 100 : 0;
  const adsOn = tiers.ads?.enabled ? tiers.ads.mix || 0 : 0;
  return Math.round((sub + adsOn * adLoad * 4) * 100) / 100;
}

export function applySubscriptionSettings(p, d) {
  p.tiers ??= {
    ads: { enabled: true, price: 7, mix: 0.35 },
    standard: { enabled: true, price: p.price || 12, mix: 0.5 },
    premium: { enabled: true, price: 18, mix: 0.15 },
  };
  p.ads ??= { enabled: true, load: 40 };
  if (d.adsPrice != null) p.tiers.ads.price = num(d.adsPrice, 1, 100);
  if (d.standardPrice != null) p.tiers.standard.price = num(d.standardPrice, 1, 100);
  if (d.premiumPrice != null) p.tiers.premium.price = num(d.premiumPrice, 1, 100);
  if (d.adsEnabled != null) p.tiers.ads.enabled = d.adsEnabled === "Yes" || d.adsEnabled === true;
  if (d.standardEnabled != null) p.tiers.standard.enabled = d.standardEnabled === "Yes" || d.standardEnabled === true;
  if (d.premiumEnabled != null) p.tiers.premium.enabled = d.premiumEnabled === "Yes" || d.premiumEnabled === true;
  if (d.adsMix != null) p.tiers.ads.mix = num(d.adsMix, 0, 100) / 100;
  if (d.standardMix != null) p.tiers.standard.mix = num(d.standardMix, 0, 100) / 100;
  if (d.premiumMix != null) p.tiers.premium.mix = num(d.premiumMix, 0, 100) / 100;
  if (d.adLoad != null) p.ads.load = num(d.adLoad, 0, 100);
  if (d.adsOn != null) p.ads.enabled = d.adsOn === "Yes" || d.adsOn === true;
  if (d.standardPrice != null) p.price = p.tiers.standard.price;
}

export function canLaunchStreaming(s, requirements) {
  if (s.empire?.service) return false;
  if (s.rules?.openStreaming) return true;
  return (s.cash || 0) >= requirements.cash && (s.rep || 0) >= requirements.rep;
}
