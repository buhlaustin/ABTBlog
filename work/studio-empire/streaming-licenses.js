import { renderCacheActive, renderMemo } from "./render-cache.js";
// Streaming content licenses live on s.distribution.agreements as kind
// "streaming-license". They grant the right to stream existing titles for the
// contract term only: never IP ownership, never sequels, never s.films / s.brands.
//
// Dollar amounts are $K ($1M = 1_000, $1B = 1_000_000).

import { check, num } from "./world.js";
import { initDistribution, STREAMING_LICENSE_KIND } from "./distribution.js";
import { acquiredLibraryFilms } from "./acquired-library.js";
import { platformForStudio } from "./streamers.js";
import { eligibleHistoricalFilms } from "./history.js";
import { detectHistoricalFranchise, inferHistoricalGenre } from "./film-database.js";
import { RIVAL_TV_SHOWS } from "./tv.js";
import {
  LIBRARY_FILMS,
  LIBRARY_SERIES,
  STUDIO_LIBRARY_PACKS,
  GENRE_PACKS,
  generatedLibrary,
  uniqueByTitleYear,
} from "./streaming-catalog.js";

export { STREAMING_LICENSE_KIND };
export const LICENSE_TERRITORIES = ["domestic", "international", "worldwide"];
export const LICENSE_PAYMENTS = ["upfront", "recurring", "revshare"];
export const LICENSE_PACKAGES = ["title", "franchise", "studio", "pack"];
export const MARKET_PAGE_SIZE = 12;
export const MARKET_SORTS = ["recommended", "priceAsc", "priceDesc", "titles", "quality", "newest"];
export const STREAMING_LICENSE_MIN_WEEKS = 52;
export const STREAMING_LICENSE_MAX_WEEKS = 1040;
export const STREAMING_LICENSE_DEFAULT_WEEKS = 52;

export function clampLicenseWeeks(v) {
  const n = Math.round(Number(v) || STREAMING_LICENSE_DEFAULT_WEEKS);
  if (!Number.isFinite(n)) return STREAMING_LICENSE_DEFAULT_WEEKS;
  return Math.max(STREAMING_LICENSE_MIN_WEEKS, Math.min(STREAMING_LICENSE_MAX_WEEKS, n));
}

const TERRITORY_MULT = { domestic: 0.58, international: 0.62, worldwide: 1 };
const PACKAGE_DISCOUNT = { title: 1, franchise: 0.92, studio: 0.9, pack: 0.88 };

const clampFee = (n, lo, hi) => Math.max(lo, Math.min(hi, Math.round(n)));
const normTitle = (title) =>
  String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function simYear(s) {
  return (s.year || 2016) + Math.floor((s.week || 0) / 52);
}

export function titleCountLabel(titles) {
  const list = titles || [];
  const n = list.length;
  const seriesOnly = n > 0 && list.every((t) => t.media === "series");
  if (seriesOnly) return n === 1 ? "1 series" : n + " series";
  return n === 1 ? "1 title" : n + " titles";
}

export function packageTypeLabel(type) {
  if (type === "studio") return "Studio library";
  if (type === "franchise") return "Franchise bundle";
  if (type === "pack") return "Genre pack";
  return "Individual title";
}

export function paymentLabel(payment) {
  if (payment === "recurring") return "Weekly payments";
  if (payment === "revshare") return "Revenue share";
  return "Pay upfront";
}

export function territoryLabel(territory) {
  if (territory === "domestic") return "Domestic";
  if (territory === "international") return "International";
  return "Worldwide";
}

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
    if (!sub || (sub.active === false && sub.mergedInto == null)) continue;
    names.add(sub.name);
    for (const absorbed of sub.absorbedNames || []) if (absorbed) names.add(absorbed);
    for (const row of sub.nameHistory || []) {
      if (row?.from) names.add(row.from);
      if (row?.to) names.add(row.to);
    }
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

function playerOwnedTitleNames(s) {
  const names = new Set();
  for (const f of s.films || []) names.add(normTitle(f.title));
  for (const f of acquiredLibraryFilms(s)) names.add(normTitle(f.title));
  return names;
}

function historicalQuality(row) {
  const gross = row.gross || 0;
  if (gross >= 1000000) return 90;
  if (gross >= 500000) return 84;
  if (gross >= 200000) return 78;
  if (gross >= 80000) return 74;
  return 70;
}

function pushTitle(titles, seenTitles, taken, ownedNames, ownedStudios, row) {
  if (!row?.title) return;
  if (ownedStudios.has(row.studio)) return;
  if (taken.has(row.key)) return;
  const norm = normTitle(row.title);
  if (ownedNames.has(norm)) return;
  const nameKey = norm + "::" + (row.media || "film");
  if (seenTitles.has(nameKey)) return;
  seenTitles.add(nameKey);
  titles.push(row);
}

export function marketplaceTitles(s) {
  if (renderCacheActive()) {
    return renderMemo("streaming:marketplaceTitles", () => marketplaceTitlesUncached(s));
  }
  return marketplaceTitlesUncached(s);
}

function marketplaceTitlesUncached(s) {
  initDistribution(s);
  const ownedIds = playerOwnedCompetitionIds(s);
  const ownedStudios = playerOwnedStudios(s);
  const ownedNames = playerOwnedTitleNames(s);
  const taken = licensedTitleKeys(s);
  const titles = [];
  const seenTitles = new Set();
  const yearNow = simYear(s);

  for (const film of s.competition || []) {
    if (!competitionAvailable(s, film, ownedIds)) continue;
    const studio = s.companies?.[film.company]?.label || "Independent";
    const year = (s.year || 2016) + Math.floor((film.release || 0) / 52);
    pushTitle(titles, seenTitles, taken, ownedNames, ownedStudios, {
      key: titleKey("film", film.id),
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
      year,
    });
  }

  if (s.timeline !== "fictional") {
    for (const row of eligibleHistoricalFilms(s)) {
      if (!historicalAvailable(s, row, ownedStudios)) continue;
      const quality = historicalQuality(row);
      pushTitle(titles, seenTitles, taken, ownedNames, ownedStudios, {
        key: titleKey("hist", row.key),
        media: "film",
        id: row.key,
        title: row.title,
        studio: row.studio,
        company: (s.companies || []).findIndex((c) => c.label === row.studio),
        genre: inferHistoricalGenre(row.title),
        quality,
        audienceScore: quality,
        power: Math.round((row.gross || 0) * 0.4),
        gross: row.gross || 0,
        franchise: detectHistoricalFranchise(row.title),
        year: row.year,
        historical: true,
      });
    }
  }

  const libraryFilms = uniqueByTitleYear(LIBRARY_FILMS, (row) => normTitle(row[0]) + "::" + row[1]);
  for (const [title, year, studio, genre, quality, gross] of libraryFilms) {
    if (year >= yearNow) continue;
    const mappedGenre = genre === "Family" ? "Animation" : genre;
    pushTitle(titles, seenTitles, taken, ownedNames, ownedStudios, {
      key: titleKey("lib", normTitle(title).replace(/\s+/g, "-") + ":" + year),
      media: "film",
      id: title,
      title,
      studio,
      company: (s.companies || []).findIndex((c) => c.label === studio),
      genre: mappedGenre,
      quality,
      audienceScore: quality,
      power: Math.round((gross || 0) * 0.35),
      gross: gross || 0,
      franchise: detectHistoricalFranchise(title),
      year,
      library: true,
    });
  }

  const generated = generatedLibrary(yearNow, s.timeline === "fictional");
  for (const film of generated.films) {
    pushTitle(titles, seenTitles, taken, ownedNames, ownedStudios, {
      key: titleKey("gen", normTitle(film.title).replace(/\s+/g, "-") + ":" + film.year),
      media: "film",
      id: film.title,
      title: film.title,
      studio: film.studio,
      company: -1,
      genre: film.genre,
      quality: film.quality,
      audienceScore: film.quality,
      power: Math.round((film.gross || 0) * 0.3),
      gross: film.gross || 0,
      franchise: null,
      year: film.year,
      generated: true,
    });
  }

  const seriesRows = uniqueByTitleYear(LIBRARY_SERIES, (row) => normTitle(row[0]));
  for (const [title, year, studio, genre, quality, seasons, format] of seriesRows) {
    if (year >= yearNow) continue;
    pushTitle(titles, seenTitles, taken, ownedNames, ownedStudios, {
      key: titleKey("tv", title),
      media: "series",
      id: title,
      title,
      studio,
      company: null,
      genre: genre || "Drama",
      quality: quality ?? 70,
      audienceScore: quality ?? 70,
      power: 1200 + (seasons || 1) * 400,
      gross: 0,
      franchise: null,
      format,
      seasons: seasons || 1,
      year,
    });
  }

  for (const show of generated.series) {
    pushTitle(titles, seenTitles, taken, ownedNames, ownedStudios, {
      key: titleKey("tv", show.title),
      media: "series",
      id: show.title,
      title: show.title,
      studio: show.studio,
      company: null,
      genre: show.genre || "Drama",
      quality: show.quality ?? 70,
      audienceScore: show.quality ?? 70,
      power: 1000 + (show.seasons || 1) * 300,
      gross: 0,
      franchise: null,
      format: show.format,
      seasons: show.seasons || 1,
      year: show.year,
      generated: true,
    });
  }

  for (const show of RIVAL_TV_SHOWS) {
    pushTitle(titles, seenTitles, taken, ownedNames, ownedStudios, {
      key: titleKey("tv", show.title),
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
      seasons: 2,
      year: 2018,
    });
  }

  return titles;
}

function franchiseBundleTitle(name) {
  if (name === "Wizarding World / Harry Potter") return "Harry Potter Collection";
  if (name === "Middle-earth / Lord of the Rings") return "Lord of the Rings Collection";
  if (name === "Jurassic Park / World") return "Jurassic Park Collection";
  if (name === "Finding Nemo / Dory") return "Finding Nemo Collection";
  if (name === "Batman / Dark Knight") return "Batman Collection";
  if (name === "James Bond (007)") return "James Bond Collection";
  if (name === "Despicable Me / Minions") return "Despicable Me Collection";
  if (name === "Marvel Cinematic Universe") return "Marvel Collection";
  return name + " Collection";
}

function offerQuality(list) {
  if (!list.length) return 0;
  return Math.round(list.reduce((n, t) => n + (t.quality || 0), 0) / list.length);
}

function offerYear(list) {
  return list.reduce((n, t) => Math.max(n, t.year || 0), 0);
}

function makeOffer(id, packageType, title, studio, list, extra = {}) {
  const media = list.every((t) => t.media === "series")
    ? "series"
    : list.every((t) => t.media === "film")
      ? "film"
      : "mixed";
  return {
    id,
    packageType,
    title,
    studio,
    media,
    genre: extra.genre || list[0]?.genre || "Library",
    quality: offerQuality(list),
    franchise: extra.franchise || null,
    year: offerYear(list),
    titles: list,
    countLabel: titleCountLabel(list),
  };
}

function pickPackTitles(titles, match, max) {
  const out = [];
  for (let i = 0; i < titles.length; i++) {
    if (match(titles[i])) {
      out.push(titles[i]);
      if (out.length >= max) break;
    }
  }
  return out;
}

function titleMatchesFilters(t, filters, q) {
  const media = filters.media || "all";
  const studio = filters.studio || "all";
  const genre = filters.genre || "all";
  if (media !== "all" && t.media !== media) return false;
  if (studio !== "all" && t.studio !== studio) return false;
  if (genre !== "all" && t.genre !== genre) return false;
  if (q && !(t.title + " " + t.studio + " " + (t.franchise || "")).toLowerCase().includes(q)) return false;
  return true;
}

function offerMatchesQuery(offer, q) {
  if (!q) return true;
  const hay = (
    offer.title +
    " " +
    offer.studio +
    " " +
    (offer.franchise || "") +
    " " +
    offer.titles.map((t) => t.title).join(" ")
  ).toLowerCase();
  return hay.includes(q);
}

export function titleAnnualFee(t, yearNow = 2024) {
  const quality = t.quality || 60;
  const gross = t.gross || 0;
  const age = t.year ? Math.max(0, yearNow - t.year) : 10;
  if (t.media === "series") {
    const seasons = t.seasons || 1;
    let fee = 220 + seasons * 160 + Math.max(0, quality - 60) * 38;
    if (quality >= 88) fee *= 1.45;
    else if (quality >= 82) fee *= 1.2;
    if (age <= 3 && quality >= 84) fee *= 1.25;
    return clampFee(fee, 250, 6000);
  }
  const recentTentpole = age <= 6 && (gross >= 700000 || quality >= 90);
  const libraryHit = gross >= 250000 || quality >= 84 || Boolean(t.franchise);
  if (recentTentpole) {
    const fee = 2800 + Math.max(0, quality - 82) * 180 + Math.min(4200, gross / 350) - age * 180;
    return clampFee(fee, 2500, 10000);
  }
  if (libraryHit) {
    const fee = 700 + Math.max(0, quality - 70) * 45 + Math.min(1100, gross / 900) - Math.min(age, 28) * 12;
    return clampFee(fee, 600, 2500);
  }
  const fee = 60 + Math.max(0, quality - 50) * 9 + Math.min(380, gross / 180) - Math.min(age, 30);
  return clampFee(fee, 50, 600);
}

export function packageAnnualFee(offer, yearNow = 2024) {
  const list = offer.titles || [];
  const n = list.length;
  const quality = offer.quality || offerQuality(list);
  const peakGross = list.reduce((m, t) => Math.max(m, t.gross || 0), 0);
  if (offer.packageType === "title") return titleAnnualFee(list[0] || {}, yearNow);
  if (offer.packageType === "pack") {
    const fee = 1400 + n * 160 + Math.max(0, quality - 62) * 35;
    return clampFee(fee, 1500, 8000);
  }
  if (offer.packageType === "franchise") {
    const tentpole = peakGross >= 700000 || quality >= 86 || n >= 6;
    const fee = (tentpole ? 9000 : 3200) + n * 850 + Math.max(0, quality - 74) * 90;
    return clampFee(fee, tentpole ? 8000 : 2500, 45000);
  }
  const prestige = /disney|warner|universal|paramount|sony|columbia|marvel|pixar|lucasfilm|hbo/i.test(
    offer.studio + " " + offer.title,
  );
  const fee = (prestige ? 12000 : 8000) + n * 380 + Math.max(0, quality - 72) * 110;
  return clampFee(fee, 8000, 45000);
}

function defaultQuoteTotal(s, offer) {
  const yearNow = simYear(s);
  const raw = packageAnnualFee(offer, yearNow);
  const packageMult = PACKAGE_DISCOUNT[offer.packageType] || 1;
  return Math.max(50, Math.round(raw * packageMult));
}

function sortOffers(offers, sort, quotes) {
  const rows = offers.slice();
  const priceOf = (o) => quotes.get(o.id) ?? 0;
  const packageRank = (o) => {
    if (String(o.id).startsWith("studio-lib:")) return 0;
    if (o.packageType === "pack") return 1;
    if (o.packageType === "franchise") return 2;
    if (o.packageType === "studio") return 3;
    return 4;
  };
  if (sort === "priceAsc") rows.sort((a, b) => priceOf(a) - priceOf(b) || a.title.localeCompare(b.title));
  else if (sort === "priceDesc") rows.sort((a, b) => priceOf(b) - priceOf(a) || a.title.localeCompare(b.title));
  else if (sort === "titles") rows.sort((a, b) => b.titles.length - a.titles.length || priceOf(b) - priceOf(a));
  else if (sort === "quality") rows.sort((a, b) => b.quality - a.quality || priceOf(b) - priceOf(a));
  else if (sort === "newest") rows.sort((a, b) => (b.year || 0) - (a.year || 0) || b.quality - a.quality);
  else
    rows.sort(
      (a, b) =>
        packageRank(a) - packageRank(b) ||
        b.quality - a.quality ||
        b.titles.length - a.titles.length ||
        a.title.localeCompare(b.title),
    );
  return rows;
}

export function marketplaceOffers(s, filters = {}) {
  const titles = marketplaceTitles(s);
  const q = String(filters.query || "")
    .trim()
    .toLowerCase();
  const media = filters.media || "all";
  const studio = filters.studio || "all";
  const genre = filters.genre || "all";
  const matched = titles.filter((t) => titleMatchesFilters(t, { media, studio, genre }, q));

  const offers = [];
  const usedPackIds = new Set();

  for (const pack of STUDIO_LIBRARY_PACKS) {
    if (studio !== "all" && pack.studio !== studio && !titles.some((t) => t.studio === studio && pack.match(t)))
      continue;
    const list = pickPackTitles(titles, pack.match, pack.max).filter((t) =>
      media === "all" ? true : t.media === media,
    );
    if (list.length < pack.min) continue;
    const offer = makeOffer(pack.id, "studio", pack.title, pack.studio, list, { genre: "Library" });
    if (studio !== "all" && offer.studio !== studio && !list.some((t) => t.studio === studio)) continue;
    if (genre !== "all" && !list.some((t) => t.genre === genre)) continue;
    if (!offerMatchesQuery(offer, q)) continue;
    offers.push(offer);
    usedPackIds.add(pack.id);
  }

  for (const pack of GENRE_PACKS) {
    const list = pickPackTitles(titles, pack.match, pack.max).filter((t) =>
      media === "all" ? true : t.media === media,
    );
    if (list.length < pack.min) continue;
    if (studio !== "all" && !list.some((t) => t.studio === studio)) continue;
    if (genre !== "all" && !list.some((t) => t.genre === genre) && pack.title.toLowerCase().indexOf(genre.toLowerCase()) < 0)
      continue;
    const offer = makeOffer(pack.id, "pack", pack.title, pack.studio, list, { genre: list[0]?.genre || "Library" });
    if (!offerMatchesQuery(offer, q)) continue;
    offers.push(offer);
  }

  const byFranchise = new Map();
  for (const t of titles) {
    if (!t.franchise) continue;
    if (studio !== "all" && t.studio !== studio) continue;
    if (media !== "all" && t.media !== media) continue;
    const list = byFranchise.get(t.franchise) || [];
    list.push(t);
    byFranchise.set(t.franchise, list);
  }
  for (const [name, list] of byFranchise) {
    if (list.length < 2) continue;
    if (genre !== "all" && !list.some((t) => t.genre === genre)) continue;
    const offer = makeOffer("franchise:" + name, "franchise", franchiseBundleTitle(name), list[0].studio, list, {
      franchise: name,
      genre: list[0].genre,
    });
    if (!offerMatchesQuery(offer, q)) continue;
    offers.push(offer);
  }

  const byStudio = new Map();
  for (const t of titles) {
    const list = byStudio.get(t.studio) || [];
    list.push(t);
    byStudio.set(t.studio, list);
  }
  for (const [name, list] of byStudio) {
    if (list.length < 8) continue;
    if (studio !== "all" && name !== studio) continue;
    if (media !== "all" && !list.some((t) => t.media === media)) continue;
    if (genre !== "all" && !list.some((t) => t.genre === genre)) continue;
    const films = media === "series" ? list.filter((t) => t.media === "series") : list;
    if (films.length < 8) continue;
    const offer = makeOffer("studio:" + name, "studio", name + " library package", name, films.slice(0, 28), {
      genre: "Library",
    });
    if (!offerMatchesQuery(offer, q) && !(q && name.toLowerCase().includes(q))) continue;
    offers.push(offer);
  }

  for (const t of matched) {
    offers.push(makeOffer(t.key, "title", t.title, t.studio, [t], { franchise: t.franchise, genre: t.genre }));
  }

  const packageType = filters.packageType || "all";
  let filtered = offers.filter((o) => {
    if (packageType === "all") return true;
    if (packageType === "packages") return o.packageType !== "title";
    return o.packageType === packageType;
  });

  const quotes = new Map(filtered.map((o) => [o.id, defaultQuoteTotal(s, o)]));
  if (filters.affordable) {
    const cash = s.cash || 0;
    filtered = filtered.filter((o) => (quotes.get(o.id) || 0) <= cash);
  }
  const sort = MARKET_SORTS.includes(filters.sort) ? filters.sort : "recommended";
  return sortOffers(filtered, sort, quotes).map((o) => ({ ...o, annualFee: quotes.get(o.id) || defaultQuoteTotal(s, o) }));
}

export function marketplaceListing(s, filters = {}) {
  const offers = marketplaceOffers(s, filters);
  const pageSize = Math.max(1, Number(filters.pageSize) || MARKET_PAGE_SIZE);
  const pages = Math.max(1, Math.ceil(offers.length / pageSize));
  const page = Math.max(1, Math.min(pages, Number(filters.page) || 1));
  const start = (page - 1) * pageSize;
  return {
    offers: offers.slice(start, start + pageSize),
    all: offers,
    page,
    pages,
    total: offers.length,
    pageSize,
  };
}

export function quoteStreamingLicense(s, spec = {}) {
  const offers = marketplaceOffers(s);
  const offer =
    offers.find((o) => o.id === spec.offerId) ||
    offers.find((o) => o.packageType === "title" && o.titles[0]?.key === spec.offerId);
  check(offer, "That title is not available to license");
  const exclusive = spec.exclusive === true || spec.exclusive === "Yes" || spec.exclusive === "exclusive";
  const territory = LICENSE_TERRITORIES.includes(spec.territory) ? spec.territory : "worldwide";
  const weeks = clampLicenseWeeks(spec.weeks ?? spec.duration ?? STREAMING_LICENSE_DEFAULT_WEEKS);
  const payment = LICENSE_PAYMENTS.includes(spec.payment) ? spec.payment : "upfront";
  const renewalOption = spec.renewalOption !== false && spec.renewalOption !== "No";
  const raw = packageAnnualFee(offer, simYear(s));
  const packageMult = PACKAGE_DISCOUNT[offer.packageType] || 1;
  const exclusiveMult = exclusive ? 1 : 0.62;
  const territoryMult = TERRITORY_MULT[territory] || 1;
  const durationMult = weeks / STREAMING_LICENSE_MIN_WEEKS;
  let total = Math.max(50, Math.round(raw * packageMult * exclusiveMult * territoryMult * durationMult));
  if (spec.fee != null && spec.fee !== "") total = Math.max(1, Math.round(Number(spec.fee)));
  if (!Number.isFinite(total) || total < 1) total = 50;
  const weekly = Math.max(1, Math.ceil(total / weeks));
  const upfront =
    payment === "upfront" ? total : payment === "revshare" ? Math.max(0, Math.round(total * 0.18)) : 0;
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
    annualFee: raw,
  };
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
    if (t.media !== "film" || t.historical || t.library || t.generated) continue;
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
    if (t.media !== "film" || t.historical || t.library || t.generated) continue;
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
      weeks: quote.weeks,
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
  const priorWeeks = clampLicenseWeeks(
    a.streaming?.weeks ?? Math.max(STREAMING_LICENSE_MIN_WEEKS, (a.endWeek || 0) - (a.startWeek || 0)),
  );
  const weeks = clampLicenseWeeks(extra.weeks ?? priorWeeks);
  let quoteFee =
    extra.fee != null && extra.fee !== ""
      ? Math.max(1, Math.round(Number(extra.fee)))
      : Math.max(
          200,
          Math.round((a.streaming?.total || 1000) * (weeks / Math.max(STREAMING_LICENSE_MIN_WEEKS, priorWeeks))),
        );
  if (!Number.isFinite(quoteFee) || quoteFee < 1) quoteFee = 200;
  a.endWeek = Math.max(a.endWeek, s.week) + weeks;
  a.status = "Active";
  a.streaming.weeks = weeks;
  a.streaming.renewedWeek = s.week;
  a.history.push({ week: s.week, text: "Renewed through week " + a.endWeek });
  if ((a.streaming.payment || "upfront") === "upfront") {
    pay(s, null, "Streaming rights", -quoteFee);
    a.streaming.spend = (a.streaming.spend || 0) + quoteFee;
    a.streaming.total = quoteFee;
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
    if (st.payment === "recurring") due = Math.max(0, st.weekly || 0);
    if (st.payment === "revshare") due = Math.max(0, Math.round((weeklyIncome || 0) * (st.revShare || 0)));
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
          weeks: STREAMING_LICENSE_DEFAULT_WEEKS,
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
  for (const a of listStreamingLicenses(s)) {
    if (!a.streaming) continue;
    if (a.streaming.weeks == null) {
      a.streaming.weeks = clampLicenseWeeks(
        Math.max(STREAMING_LICENSE_MIN_WEEKS, (a.endWeek || 0) - (a.startWeek || 0)),
      );
    } else {
      a.streaming.weeks = clampLicenseWeeks(a.streaming.weeks);
    }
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
