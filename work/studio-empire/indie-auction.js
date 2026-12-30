// Early-indie festival entries and the post-premiere Indie Auction.
// Dollar amounts are $K, matching the rest of Studio Empire.
import { check, clamp, news } from "./world.js";
import { money } from "./currency.js";
import { recordPersonalEarning, filmFounderRoles, initCareer } from "./career.js";
import { festivalByLabel } from "./calendar.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { clearFestivalAcquisitionFilmmakerCredit, isFestivalAcquisition } from "./festival-acquisition.js";
import { stampFilmReleaseLabel } from "./corporate.js";
import {
  SPECIALTY_ACQUISITION_BUYERS,
  ensureAcquisitionBuyers,
  isSpecialtyAcquisitionBuyer,
  migrateAcquisitionBuyers,
  resolveBuyer,
} from "./acquisition-buyers.js";

export { SPECIALTY_ACQUISITION_BUYERS, resolveBuyer };
export const INDIE_AUCTION_VERSION = 3;
export const INDIE_AUCTION_WEEKS = 4;
export const PRESIDENT_SALE_SHARE = 0.1;
export const STUDIO_SALE_SHARE = 0.9;
export const ROYALTY_MIN = 8;
export const ROYALTY_MAX = 14;

function bound(n, lo, hi) {
  return Math.min(hi, Math.max(lo, Math.round(Number(n) || 0)));
}

export const EXCLUDED_FESTIVAL_BUYERS = [
  "Walt Disney Pictures",
  "Marvel Studios",
  "Lucasfilm",
  "Pixar Animation Studios",
  "Illumination",
  "DreamWorks Animation",
  "Sony Pictures Animation",
];

export const CORE_INDIE_BUYERS = [
  "A24",
  "Neon",
  "Searchlight Pictures",
  "Focus Features",
];

export const GENRE_INDIE_BUYERS = ["Blumhouse Productions", "New Line Cinema"];

export const COMMERCIAL_INDIE_BUYERS = [
  "Lionsgate",
  "20th Century Studios",
  "Universal Pictures",
  "Warner Bros. Pictures",
  "Columbia Pictures",
  "Paramount Pictures",
  "Metro-Goldwyn-Mayer",
];

const INDIE_BUYERS = [
  ...CORE_INDIE_BUYERS,
  ...GENRE_INDIE_BUYERS,
  "Lionsgate",
  ...SPECIALTY_ACQUISITION_BUYERS.map((row) => row.label),
];

const HORROR_THRILLER = new Set(["Horror", "Thriller"]);
const SPECIALTY_GENRES = new Set([
  "Drama",
  "Documentary",
  "Comedy",
  "Thriller",
  "Romance",
  "Biopic",
  "Mystery",
  "Horror",
  "Crime",
  "Satire",
]);

export function releasedPlayerFilmCount(s) {
  return (s.films || []).filter(
    (f) => f && f.company == null && !f.series && f.release != null && f.release <= (s.week || 0),
  ).length;
}

export function originalPlayerFilms(s) {
  return (s.films || []).filter(
    (f) =>
      f &&
      f.company == null &&
      !f.series &&
      !f.distributionOnly &&
      !isFestivalAcquisition(f) &&
      f.stage !== "Cancelled",
  );
}

export function isEarlyIndiePlayer(s) {
  if (!s) return false;
  const released = releasedPlayerFilmCount(s);
  if (released < 3) return true;
  if (["indie", "bootstrapped"].includes(s.startPreset) && released < 6) return true;
  return false;
}

export function isEarlyIndieFilm(s, f) {
  if (!f || f.company != null || f.series || f.distributionOnly || isFestivalAcquisition(f)) return false;
  if (f.indieEntry || f.indieFilmmaker) return true;
  const originals = originalPlayerFilms(s);
  const index = originals.findIndex((x) => x.id === f.id);
  if (index >= 0 && index < 3) return true;
  return isEarlyIndiePlayer(s);
}

export function filmmakerName(s, f) {
  if (isFestivalAcquisition(f)) return f?.seller || f?.filmmaker || "Independent filmmaker";
  return f?.filmmaker || s?.producer || "Independent filmmaker";
}

export function creditFestivalSubmissionToPlayer(s, f) {
  if (!f || f.company != null || f.series || isFestivalAcquisition(f)) return false;
  f.attributedTo = "player";
  f.filmmaker = s.producer || "President";
  if (!Array.isArray(f.founderRoles) || !f.founderRoles.length) {
    f.founderRoles = filmFounderRoles(f).length ? filmFounderRoles(f) : ["Producer"];
  }
  return true;
}

export function markIndieFestivalEntry(s, f) {
  if (isFestivalAcquisition(f)) return false;
  creditFestivalSubmissionToPlayer(s, f);
  if (!isEarlyIndieFilm(s, f)) return false;
  f.indieEntry = true;
  f.indieFilmmaker = true;
  return true;
}

export function isPlayerAttributedFestivalFilm(f) {
  return Boolean(
    f &&
      f.company == null &&
      !isFestivalAcquisition(f) &&
      (f.attributedTo === "player" || f.filmmaker || f.indieEntry || f.indieFilmmaker),
  );
}

export function isIndieAuctionFilm(f) {
  return Boolean(f && !isFestivalAcquisition(f) && (f.indieEntry || f.indieFilmmaker));
}

export function splitSaleProceeds(amount) {
  const total = Math.max(0, Math.round(Number(amount) || 0));
  const presidentShare = Math.round(total * PRESIDENT_SALE_SHARE);
  const studioShare = total - presidentShare;
  return { total, studioShare, presidentShare };
}

function hashSalt(parts) {
  let h = 2166136261;
  for (const part of parts) {
    const text = String(part ?? "");
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    h = Math.imul(h ^ 124, 16777619);
  }
  return h >>> 0;
}

function normalizeBuyerLabel(label) {
  return String(label || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const EXCLUDED_BUYER_ALIASES = [
  "walt disney pictures",
  "walt disney studios",
  "walt disney",
  "disney",
  "marvel studios",
  "marvel",
  "lucasfilm",
  "lucas film",
  "pixar animation studios",
  "pixar animation",
  "pixar",
  "illumination",
  "dreamworks animation",
  "dreamworks",
  "dream works",
  "sony pictures animation",
  "sony animation",
];

export function isExcludedFestivalBuyer(label) {
  const normalized = normalizeBuyerLabel(label);
  if (!normalized) return false;
  if (EXCLUDED_FESTIVAL_BUYERS.includes(label)) return true;
  return EXCLUDED_BUYER_ALIASES.some((alias) => {
    if (normalized === alias) return true;
    if (!normalized.startsWith(alias + " ")) return false;
    const rest = normalized.slice(alias.length + 1);
    return /^(pictures|studios|animation|films|pictures animation)$/.test(rest);
  });
}

export { isSpecialtyAcquisitionBuyer };

function buyerTier(label) {
  if (CORE_INDIE_BUYERS.includes(label)) return "core";
  if (isSpecialtyAcquisitionBuyer(label)) return "specialty";
  if (GENRE_INDIE_BUYERS.includes(label)) return "genre";
  if (COMMERCIAL_INDIE_BUYERS.includes(label)) return "commercial";
  return "other";
}

function isHorrorOrThriller(genre) {
  return HORROR_THRILLER.has(genre);
}

export function isHotCommercialFilm(f, review, award, prestige) {
  const score = premiereScore(f, review);
  const prize = Boolean(award || f?.honors);
  const festPrestige = Number(prestige) || 0;
  const majorFestival = festPrestige >= MAJOR_FESTIVAL;
  if (prize && majorFestival) return true;
  if (score >= 90 && majorFestival) return true;
  if (score >= 92) return true;
  if (prize && score >= 85) return true;
  return false;
}

export function commercialGuestBuyers(f, review, award, prestige) {
  if (isHotCommercialFilm(f, review, award, prestige)) return [];
  const score = premiereScore(f, review);
  if (score < 80 || score >= 90) return [];
  const salt = hashSalt([f?.id, f?.title, f?.premiere, "commercial-guest"]);
  if (salt % 3 !== 0) return [];
  const others = COMMERCIAL_INDIE_BUYERS.filter((label) => label !== "Lionsgate");
  if (salt % 2 === 0) return ["Lionsgate", others[salt % others.length]];
  return ["Lionsgate"];
}

export function isEligibleFestivalBuyer(company, f, review, award, prestige) {
  if (!company || company.acquired || company.active === false) return false;
  const label = company.label || "";
  if (!label || isExcludedFestivalBuyer(label)) return false;
  const tier = buyerTier(label);
  if (tier === "genre") return isHorrorOrThriller(f?.genre);
  if (tier === "commercial") {
    return isHotCommercialFilm(f, review, award, prestige) || commercialGuestBuyers(f, review, award, prestige).includes(label);
  }
  if (tier === "core" || tier === "specialty") return true;
  // Unknown or later-added distributors can still bid on ordinary titles.
  return true;
}

function companyGenreFit(company, genre) {
  const label = company?.label || "";
  const known = typeof genre === "string" && genre.length > 0;
  if (GENRE_INDIE_BUYERS.includes(label)) return isHorrorOrThriller(genre) ? 18 : 2;
  if (CORE_INDIE_BUYERS.includes(label) || isSpecialtyAcquisitionBuyer(label)) {
    if (!known) return 10;
    return SPECIALTY_GENRES.has(genre) ? 16 : 8;
  }
  if (COMMERCIAL_INDIE_BUYERS.includes(label)) {
    if (!known) return 6;
    return ["Action", "Comedy", "Horror", "Thriller", "Sci-Fi", "Fantasy", "Crime"].includes(genre) ? 10 : 6;
  }
  return known ? 6 : 5;
}

function buyerInterest(s, company, f, review, award, prestige) {
  if (!isEligibleFestivalBuyer(company, f, review, award, prestige)) return -Infinity;
  const quality = f.quality || 50;
  const genreFit = companyGenreFit(company, f.genre);
  const prestigePull = (company.prestige || 40) / 12;
  const prize = award || f.honors ? 14 : 0;
  const buzz = (f.buzz || 0) / 8;
  const tier = buyerTier(company.label);
  const tierBoost =
    tier === "core" ? 18 : tier === "specialty" ? 16 : tier === "genre" && isHorrorOrThriller(f?.genre) ? 20 : 0;
  const jitter = (hashSalt([f?.id, f?.title, f?.premiere, company.label, "interest"]) % 9) - 4;
  return quality * 0.45 + (review || 50) * 0.4 + genreFit + prestigePull + prize + buzz + prestige / 20 + tierBoost + jitter;
}

function companyBuyerRows(s) {
  return (s.companies || []).map((company, index) => ({ company, index }));
}

function fallbackBuyerRows(s) {
  return ensureAcquisitionBuyers(s).map((company) => ({ company, index: company.id }));
}

function eligibleBuyerCount(s, f, review, award, prestige, includeFallback = false) {
  const rows = includeFallback ? [...companyBuyerRows(s), ...fallbackBuyerRows(s)] : companyBuyerRows(s);
  return rows.filter((row) => isEligibleFestivalBuyer(row.company, f, review, award, prestige)).length;
}

function royaltyPercent(f, review, award, salt) {
  const quality = f.quality || 50;
  const raw = 8 + Math.round(((quality + (review || 50)) / 2 - 55) / 8) + (award || f.honors ? 1 : 0) + (salt % 2);
  return bound(raw, ROYALTY_MIN, ROYALTY_MAX);
}

const HIGH_PRESTIGE_FESTIVAL = 85;
const MAJOR_FESTIVAL = 75;

function premiereScore(f, review) {
  const quality = Number(f?.quality);
  const festReview = Number(review);
  const qualityScore = Number.isFinite(quality) ? quality : 50;
  const reviewScore = Number.isFinite(festReview) ? festReview : qualityScore;
  return Math.max(qualityScore, reviewScore);
}

function auctionBidderTarget(f, review, award, prestige) {
  const score = premiereScore(f, review);
  const prize = Boolean(award || f?.honors);
  const festPrestige = Number(prestige) || 0;
  const buzz = Number(f?.buzz) || 0;
  const highPrestige = festPrestige >= HIGH_PRESTIGE_FESTIVAL;
  const majorFestival = festPrestige >= MAJOR_FESTIVAL;

  // Jury winners and top-rated films at major festivals draw a real bidding war.
  if ((score >= 90 || prize) && majorFestival) {
    let n = 6;
    if (score >= 94 || (prize && score >= 88) || (prize && highPrestige)) n = 7;
    if (score >= 98 || (prize && score >= 96 && highPrestige) || (prize && score >= 99)) n = 8;
    return n;
  }

  // Strong premieres: solid reviews, a prize, or a major-festival slot.
  if (score >= 70 || prize || majorFestival) {
    if (score >= 82 || (prize && majorFestival) || buzz >= 40) return 4;
    return 3;
  }

  // Modest premieres still attract a couple of buyers.
  if (score >= 62 || buzz >= 20 || festPrestige >= 70) return 3;
  return 2;
}

function auctionBidderCount(rankedLength, f, review, award, prestige) {
  const available = Math.max(0, rankedLength);
  if (available <= 0) return 0;
  const floor = available >= 2 ? 2 : available;
  return Math.min(available, Math.max(floor, auctionBidderTarget(f, review, award, prestige)));
}

export function highRatedPriceFactor(f, review) {
  const score = premiereScore(f, review);
  if (score <= 80) return 1;
  const t = Math.min(1, (score - 80) / 10);
  return 1 + 0.18 * t;
}

function offerAmounts(s, company, f, review, award, prestige, index) {
  const quality = f.quality || 50;
  const budget = Math.max(80, f.budget || 400);
  const prize = award || f.honors ? 1.28 : 1;
  const genreBoost = 1 + companyGenreFit(company, f.genre) / 80;
  const prestigeBoost = 1 + prestige / 220;
  const buyerBoost = INDIE_BUYERS.includes(company.label) ? 1.12 : 0.94;
  const capital = typeof company.workingCapital === "number" ? company.workingCapital : typeof company.capital === "number" ? company.capital : 80000;
  const priceFactor = highRatedPriceFactor(f, review);
  const capitalCap = Math.max(180, Math.round(Math.min(capital * 0.08, 18000) * priceFactor));
  const base = Math.round(
    (budget * 0.85 + quality * 22 + (review || 50) * 28 + prestige * 9 + (f.festival || 0) * 40) *
      prize *
      genreBoost *
      prestigeBoost *
      buyerBoost *
      priceFactor *
      (0.92 + (index % 3) * 0.05),
  );
  const upfront = bound(base, 120, capitalCap);
  const royaltyPct = royaltyPercent(f, review, award, index + (f.id || 0));
  const royaltyUpfront = Math.max(80, Math.round(upfront * (0.58 + (ROYALTY_MAX - royaltyPct) * 0.012)));
  return { upfront, royaltyUpfront, royaltyPct };
}

function rankBuyerRows(s, rows, f, review, award, prestige) {
  return rows
    .map((row) => ({
      company: row.company,
      index: row.index,
      score: buyerInterest(s, row.company, f, review, award, prestige),
    }))
    .filter((row) => Number.isFinite(row.score) && row.score > 28)
    .sort((a, b) => b.score - a.score || a.company.label.localeCompare(b.company.label));
}

function rankEligibleBuyers(s, f, review, award, prestige) {
  const target = auctionBidderTarget(f, review, award, prestige);
  const existing = rankBuyerRows(s, companyBuyerRows(s), f, review, award, prestige);
  if (existing.length >= target) return existing;
  const fallback = rankBuyerRows(s, fallbackBuyerRows(s), f, review, award, prestige);
  return [...existing, ...fallback];
}

function selectAuctionSlate(ranked, f, review, award, prestige) {
  const count = auctionBidderCount(ranked.length, f, review, award, prestige);
  const guests = commercialGuestBuyers(f, review, award, prestige);
  if (!guests.length) return ranked.slice(0, count);
  const guestRows = ranked.filter((row) => guests.includes(row.company.label));
  const coreRows = ranked.filter((row) => CORE_INDIE_BUYERS.includes(row.company.label));
  const rest = ranked.filter((row) => !guests.includes(row.company.label) && !CORE_INDIE_BUYERS.includes(row.company.label));
  const guestSlots = Math.min(guestRows.length, Math.max(0, count - Math.min(3, coreRows.length)));
  const coreSlots = Math.min(coreRows.length, count - guestSlots);
  return [...coreRows.slice(0, coreSlots), ...guestRows.slice(0, guestSlots), ...rest].slice(0, count);
}

export function interestedAuctionStudios(s, f, review, award, prestige) {
  const ranked = rankEligibleBuyers(s, f, review, award, prestige);
  return selectAuctionSlate(ranked, f, review, award, prestige);
}

export function pickRivalFestivalBuyer(s, listing, prestige) {
  if (!listing || s.rules?.noStudios || !(s.companies || []).length) return null;
  const review = listing.review ?? listing.quality ?? 60;
  const award = Boolean(listing.honors);
  const festPrestige = prestige ?? festivalByLabel(listing.label)?.prestige ?? 70;
  const ranked = rankEligibleBuyers(s, listing, review, award, festPrestige);
  if (!ranked.length) return null;
  const salt = hashSalt([listing.id, listing.title, listing.label, "rival-buy"]);
  const window = ranked.slice(0, Math.min(ranked.length, 4));
  return window[salt % window.length];
}

export function buildIndieAuctionBids(s, f, { review, award, prestige } = {}) {
  const fest = festivalByLabel(f.premiere) || {};
  const festPrestige = prestige ?? fest.prestige ?? 70;
  const festReview = review ?? f.festivalReview ?? f.quality ?? 60;
  const wonPrize = award ?? Boolean(f.honors);
  const picks = interestedAuctionStudios(s, f, festReview, wonPrize, festPrestige);
  const fallback = rankEligibleBuyers(s, f, festReview, wonPrize, festPrestige);
  const studios = picks.length >= 2 ? picks : fallback.slice(0, Math.min(fallback.length, Math.max(2, auctionBidderTarget(f, festReview, wonPrize, festPrestige))));
  return studios
    .filter((row) => row.company && !isExcludedFestivalBuyer(row.company.label) && !row.company.acquired)
    .map((row, i) => {
      const amounts = offerAmounts(s, row.company, f, festReview, wonPrize, festPrestige, i);
      return {
        company: row.index,
        studio: row.company.label,
        upfront: amounts.upfront,
        royaltyUpfront: amounts.royaltyUpfront,
        royaltyPct: amounts.royaltyPct,
        interest: Math.round(row.score || 0),
      };
    });
}

function auctionHasExcludedOrMissingBids(s, auction) {
  const bids = Array.isArray(auction?.bids) ? auction.bids : [];
  if (bids.length < 2) return true;
  return bids.some((bid) => {
    const company = resolveBuyer(s, bid.company);
    const label = bid.studio || company?.label;
    if (isExcludedFestivalBuyer(label)) return true;
    if (!company || company.acquired) return true;
    if (company.label && bid.studio && company.label !== bid.studio) return true;
    return false;
  });
}

export function repairOpenIndieAuction(s, f, { force = false } = {}) {
  if (!f?.indieAuction?.open || f.indieAuction.status !== "open" || f.indieSale) return false;
  const current = (f.indieAuction.rulesVersion || 0) >= INDIE_AUCTION_VERSION;
  if (!force && current && !auctionHasExcludedOrMissingBids(s, f.indieAuction)) return false;
  const bids = buildIndieAuctionBids(s, f, {
    review: f.indieAuction.review ?? f.festivalReview,
    award: f.indieAuction.award ?? Boolean(f.honors),
    prestige: festivalByLabel(f.premiere || f.indieAuction.festival)?.prestige,
  });
  if (bids.length < 2) {
    f.indieAuction.open = false;
    f.indieAuction.status = "expired";
    f.indieAuction.closedWeek = s.week;
    return true;
  }
  f.indieAuction.bids = bids;
  f.indieAuction.rulesVersion = INDIE_AUCTION_VERSION;
  return true;
}

export function openIndieAuction(s, f, details = {}) {
  if (!f || !isIndieAuctionFilm(f) || f.indieSale) return null;
  const bids = buildIndieAuctionBids(s, f, details);
  if (bids.length < 2) return null;
  f.indieAuction = {
    open: true,
    status: "open",
    festival: f.premiere,
    review: details.review ?? f.festivalReview ?? null,
    award: Boolean(details.award || f.honors),
    openedWeek: s.week,
    closesWeek: s.week + INDIE_AUCTION_WEEKS,
    bids,
    rulesVersion: INDIE_AUCTION_VERSION,
  };
  s.indieAuctions ??= [];
  s.indieAuctions.push({
    filmId: f.id,
    title: f.title,
    festival: f.premiere,
    openedWeek: s.week,
    closesWeek: f.indieAuction.closesWeek,
    status: "open",
  });
  news(
    s,
    "Indie Auction opens for " +
      filmmakerName(s, f) +
      "’s " +
      f.title +
      " · " +
      bids.length +
      " studios bidding for full film rights",
  );
  return f.indieAuction;
}

export function openIndieAuctions(s) {
  return (s.films || []).filter((f) => f?.indieAuction?.open && f.indieAuction.status === "open" && s.week < f.indieAuction.closesWeek);
}

export function indieAuctionIsActive(s) {
  return openIndieAuctions(s).length > 0;
}

function auctionRecord(s, filmId) {
  return (s.indieAuctions || []).find((x) => x.filmId === filmId && x.status === "open");
}

function closeAuction(s, f, status) {
  if (!f?.indieAuction) return;
  f.indieAuction.open = false;
  f.indieAuction.status = status;
  f.indieAuction.closedWeek = s.week;
  const rec = auctionRecord(s, f.id);
  if (rec) {
    rec.status = status;
    rec.closedWeek = s.week;
  }
}

export function closeExpiredIndieAuctions(s) {
  for (const f of s.films || []) {
    if (!f?.indieAuction?.open) continue;
    if (s.week < f.indieAuction.closesWeek) continue;
    closeAuction(s, f, "expired");
    news(s, "Indie Auction closed for " + f.title + " · the film stays with " + filmmakerName(s, f));
  }
}

function indieAuctionCompLabel(kind, studio) {
  return "Indie Auction " + kind + (studio ? " (" + studio + ")" : "");
}

function creditPresidentShare(s, f, amount, { kind, studio, bucket }) {
  if (amount <= 0) return 0;
  initCareer(s);
  const label = indieAuctionCompLabel(kind, studio);
  recordPersonalEarning(s, {
    amount,
    role: filmFounderRoles(f)[0] || "Producer",
    source: (f.title ? f.title + " · " : "") + label,
    filmId: f.id,
    bucket,
    projectTitle: f.title || null,
  });
  return amount;
}

function scheduleBuyerRelease(s, f, bid, deal) {
  const company = resolveBuyer(s, bid.company);
  const review = f.festivalReview || f.quality || 60;
  const quality = f.quality || 60;
  const release = s.week + 5 + (Math.abs((f.id || 1) + bid.company) % 4);
  const power = Math.round(
    (900 + quality * 28 + review * 22 + (f.honors ? 800 : 0) + (f.buzz || 0) * 12) *
      (INDIE_BUYERS.includes(company?.label) ? 1.05 : 1.18),
  );
  const film = {
    id: -1 - (s.competition || []).length,
    title: f.title,
    company: bid.company,
    crew: [f.writer, ...(f.cast || [])].filter((id) => id != null),
    writer: f.writer,
    cast: f.cast,
    release,
    weekly: [],
    spots: [{ week: Math.max(s.week, release - 1), kind: "Festival pickup" }],
    dom: 0,
    int: 0,
    cost: deal === "royalty" ? bid.royaltyUpfront : bid.upfront,
    budget: f.budget,
    revenue: 0,
    power,
    genre: f.genre,
    quality,
    critics: review,
    audienceScore: clamp(quality + 4),
    festival: f.festival,
    honors: f.honors || 0,
    premiere: f.premiere,
    indieAuctionFilmId: f.id,
    acquiredIndie: true,
    royaltyPct: deal === "royalty" ? bid.royaltyPct : 0,
    filmmaker: filmmakerName(s, f),
    productionCostTarget: 0,
    productionSpendCharged: 0,
  };
  s.competition.push(film);
  f.buyerReleaseWeek = release;
  f.buyerCompetitionId = film.id;
  return film;
}

export function acceptIndieAuction(s, f, d, pay) {
  check(f && f.company == null, "Choose one of your films");
  check(f.indieAuction?.open && f.indieAuction.status === "open", "This Indie Auction is closed");
  check(s.week < f.indieAuction.closesWeek, "This Indie Auction has closed");
  check(!f.indieSale, "Full rights to this film have already been sold");
  const companyIndex = Number(d.company);
  const bid = (f.indieAuction.bids || []).find((b) => b.company === companyIndex);
  check(bid, "Choose a bidding studio");
  const deal = d.deal === "royalty" || d.deal === "upfront-royalty" ? "royalty" : "upfront";
  const upfront = deal === "royalty" ? bid.royaltyUpfront : bid.upfront;
  const royaltyPct = deal === "royalty" ? bid.royaltyPct : 0;
  check(deal !== "royalty" || (royaltyPct >= ROYALTY_MIN && royaltyPct <= ROYALTY_MAX), "Royalty must be between 8% and 14%");
  const split = splitSaleProceeds(upfront);
  pay(s, f, "Indie Auction sale · " + bid.studio, split.studioShare);
  creditPresidentShare(s, f, split.presidentShare, { kind: "sale", studio: bid.studio });
  const buyer = resolveBuyer(s, bid.company);
  if (buyer) {
    if (typeof buyer.workingCapital === "number") buyer.workingCapital -= upfront;
    if (typeof buyer.capital === "number") buyer.capital -= upfront;
  }
  f.indieSale = {
    buyer: bid.studio,
    company: bid.company,
    deal,
    rights: "Full film rights",
    upfront,
    royaltyPct,
    studioShare: split.studioShare,
    presidentShare: split.presidentShare,
    week: s.week,
    festival: f.premiere,
  };
  f.soldViaIndieAuction = true;
  delete f.offer;
  f.distributionOnly = false;
  f.ipRights = { sequel: false, remake: false, television: false, merchandise: false, ownership: false };
  f.rightsPackage = "Sold · full film rights";
  f.stage = "Sold";
  f.left = 0;
  closeAuction(s, f, "sold");
  const booked = scheduleBuyerRelease(s, f, bid, deal);
  news(
    s,
    bid.studio +
      " buys full rights to " +
      f.title +
      " for " +
      money(upfront) +
      (royaltyPct ? " plus " + royaltyPct + "% royalty" : " cash") +
      " · studio " +
      money(split.studioShare) +
      " / " +
      filmmakerName(s, f) +
      " " +
      money(split.presidentShare),
  );
  news(
    s,
    bid.studio + " will release " + f.title + " · creative credit stays with " + filmmakerName(s, f),
  );
  return { sale: f.indieSale, release: booked };
}

export function declineIndieAuction(s, f) {
  check(f && f.company == null, "Choose one of your films");
  check(f.indieAuction?.open && f.indieAuction.status === "open", "This Indie Auction is closed");
  closeAuction(s, f, "declined");
  news(s, filmmakerName(s, f) + " keeps " + f.title + " and will release it independently");
  return f;
}

export function settleIndieAuctionRoyalty(s, competitionFilm, weekGross, pay) {
  if (!competitionFilm?.indieAuctionFilmId || !competitionFilm.royaltyPct) return null;
  const f = (s.films || []).find((x) => x.id === competitionFilm.indieAuctionFilmId);
  if (!f?.indieSale || f.indieSale.deal !== "royalty") return null;
  const royalty = Math.round((Math.max(0, weekGross) * competitionFilm.royaltyPct) / 100);
  if (royalty <= 0) {
    syncSoldFilmGross(f, competitionFilm, s);
    return { royalty: 0 };
  }
  const split = splitSaleProceeds(royalty);
  const buyer = competitionFilm.company != null ? resolveBuyer(s, competitionFilm.company)?.label : f.indieSale.buyer;
  pay(s, f, "Indie Auction royalty · " + buyer, split.studioShare);
  creditPresidentShare(s, f, split.presidentShare, { kind: "royalty", studio: buyer, bucket: "backend" });
  f.indieSale.royaltyPaid = (f.indieSale.royaltyPaid || 0) + royalty;
  f.indieSale.royaltyStudio = (f.indieSale.royaltyStudio || 0) + split.studioShare;
  f.indieSale.royaltyPresident = (f.indieSale.royaltyPresident || 0) + split.presidentShare;
  syncSoldFilmGross(f, competitionFilm, s);
  news(
    s,
      "Royalty on " +
      f.title +
      " · " +
      money(royalty) +
      " (" +
      competitionFilm.royaltyPct +
      "%) · studio " +
      money(split.studioShare) +
      " / " +
      filmmakerName(s, f) +
      " " +
      money(split.presidentShare),
  );
  return { royalty, ...split };
}

export function syncSoldFilmGross(f, competitionFilm, s) {
  if (!f || !competitionFilm) return f;
  f.dom = competitionFilm.dom || 0;
  f.int = competitionFilm.int || 0;
  if (competitionFilm.release != null && s && competitionFilm.release <= s.week) {
    f.release = competitionFilm.release;
    f.actualRelease = competitionFilm.release;
    f.critics = competitionFilm.critics ?? f.critics;
    f.audienceScore = competitionFilm.audienceScore ?? f.audienceScore;
    if (s) stampFilmReleaseLabel(s, f);
  }
  return f;
}

export function finishSoldIndieFilm(s, competitionFilm) {
  if (!competitionFilm?.indieAuctionFilmId) return null;
  const f = (s.films || []).find((x) => x.id === competitionFilm.indieAuctionFilmId);
  if (!f) return null;
  syncSoldFilmGross(f, competitionFilm, s);
  f.buyerRunComplete = true;
  return f;
}

export function isSoldIndieFilm(f) {
  return isSoldStudioFilm(f);
}

export function soldIndieBuyerRelease(s, f) {
  if (!f) return null;
  const films = s?.competition || [];
  if (f.buyerCompetitionId != null) {
    const byId = films.find((x) => x.id === f.buyerCompetitionId);
    if (byId) return byId;
  }
  return films.find((x) => x.indieAuctionFilmId === f.id) || null;
}

export function linkedPlayerFilm(s, x) {
  if (!x) return null;
  if (x.indieAuctionFilmId != null) {
    return (s?.films || []).find((f) => f.id === x.indieAuctionFilmId) || null;
  }
  if (x.company == null) return x;
  return null;
}

export function recordIndieFestivalCareer(s, f, label, award, review) {
  if (!f || f.company != null || isFestivalAcquisition(f)) return;
  creditFestivalSubmissionToPlayer(s, f);
  const c = initCareer(s);
  f.festivalReview = review;
  f.festivalHonors = f.festivalHonors || [];
  const honor = {
    week: s.week,
    festival: label,
    review,
    award: Boolean(award),
    prize: award ? "Jury prize" : null,
  };
  f.festivalHonors.push(honor);
  if (award) {
    const already = c.awards.some(
      (a) => a.filmId === f.id && a.show === label && a.category === "Jury prize",
    );
    if (!already) {
      c.awards.push({
        week: s.week,
        year: (s.year || 2026) + Math.floor(s.week / 52),
        filmId: f.id,
        filmTitle: f.title,
        show: label,
        category: "Jury prize",
        role: filmFounderRoles(f)[0] || "Producer",
        won: true,
      });
    }
  }
}

export function migrateIndieAuction(s) {
  if (!s) return s;
  migrateAcquisitionBuyers(s);
  const previousVersion = Number(s.indieAuctionVersion) || 1;
  s.indieAuctions = Array.isArray(s.indieAuctions) ? s.indieAuctions : [];
  s.indieAuctionVersion = INDIE_AUCTION_VERSION;
  for (const f of s.films || []) {
    if (!f || typeof f !== "object") continue;
    if (isFestivalAcquisition(f)) {
      clearFestivalAcquisitionFilmmakerCredit(f);
    } else if (f.company == null && !f.series && (f.entry || f.premiere || f.indieEntry || f.attributedTo === "player")) {
      f.attributedTo ??= "player";
      f.filmmaker ??= s.producer || "President";
    }
    if (f.indieEntry) {
      f.attributedTo ??= "player";
      f.filmmaker ??= s.producer || "President";
      f.indieFilmmaker = true;
    }
    if (f.indieAuction && typeof f.indieAuction === "object") {
      f.indieAuction.bids = Array.isArray(f.indieAuction.bids) ? f.indieAuction.bids : [];
      if (f.indieAuction.open && s.week >= (f.indieAuction.closesWeek || 0) && f.indieAuction.status === "open") {
        f.indieAuction.open = false;
        f.indieAuction.status = "expired";
      } else if (f.indieAuction.open && f.indieAuction.status === "open") {
        const stale = previousVersion < INDIE_AUCTION_VERSION || (f.indieAuction.rulesVersion || 1) < INDIE_AUCTION_VERSION;
        repairOpenIndieAuction(s, f, { force: stale });
      }
    }
  }
  return s;
}

export function indieAuctionCommand(s, f, action, d, pay) {
  switch (action) {
    case "indieAuctionAccept":
      acceptIndieAuction(s, f, d, pay);
      return true;
    case "indieAuctionDecline":
      declineIndieAuction(s, f);
      return true;
    default:
      return false;
  }
}
