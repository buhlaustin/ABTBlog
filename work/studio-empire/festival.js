import { producerPresidentBlocker } from "./producer-presidents.js";
// Festival acquisition marketplace built on the existing s.markets slate
// and Phase 1 s.distribution rights records. Dollar amounts are $K.
import { check, clamp, roll, title, generatedGenres, DOCUMENTARY } from "./world.js";
import { simDate } from "./history.js";
import { festivals, festivalCatalog, festivalByLabel, festivalsOpenInYear } from "./calendar.js";
import { eligibleTalentPool, calendarYear, feeFitsBudget } from "./talent-eligibility.js";
import { recordFestivalAcquisitionRights } from "./distribution.js";
import { resolveAudience } from "./audience.js";
import { migrateIndieAuction, pickRivalFestivalBuyer } from "./indie-auction.js";
import { isFestivalAcquisition } from "./festival-acquisition.js";

export { isFestivalAcquisition };

export const FESTIVAL_MARKET_VERSION = 1;
export const FESTIVAL_PAGE_SIZE = 12;

export const INVENTORY_RANGES = {
  major: [25, 60],
  mid: [15, 35],
  small: [8, 20],
};

export const INDIE_SELLERS = [
  "Independent",
  "Northline Pictures",
  "Harbor & Pine",
  "Red Lantern Films",
  "Field Notes Cinema",
  "Bluebird Features",
  "Kite & Key",
  "Second Unit Releasing",
  "Atlas Documentary Co.",
  "Mothlight Pictures",
  "Copper Street Films",
  "Juneau & Co.",
  "Paper City Pictures",
  "Low Tide Films",
  "Saffron Gate",
  "West Window Cinema",
  "Kinfolk Pictures",
  "Nightjar Films",
  "Orchard Lane",
  "Silver Thread Pictures",
];

export const RIGHTS_PACKAGES = {
  "Domestic theatrical": {
    id: "domestic-theatrical",
    label: "Domestic theatrical",
    priceMult: 0.72,
    distributionOnly: true,
    theatrical: true,
    streaming: false,
    home: false,
    ownership: false,
    territories: { domestic: true, international: false },
    producerShare: 0.5,
    marketingFactor: 0.18,
    termWeeks: 416,
  },
  "International theatrical": {
    id: "international-theatrical",
    label: "International theatrical",
    priceMult: 0.68,
    distributionOnly: true,
    theatrical: true,
    streaming: false,
    home: false,
    ownership: false,
    territories: { domestic: false, international: true },
    producerShare: 0.5,
    marketingFactor: 0.16,
    termWeeks: 416,
  },
  "Worldwide theatrical": {
    id: "worldwide-theatrical",
    label: "Worldwide theatrical",
    priceMult: 1,
    distributionOnly: true,
    theatrical: true,
    streaming: false,
    home: false,
    ownership: false,
    territories: { domestic: true, international: true },
    producerShare: 0.5,
    marketingFactor: 0.22,
    termWeeks: 416,
  },
  "Streaming rights": {
    id: "streaming",
    label: "Streaming rights",
    priceMult: 0.58,
    distributionOnly: true,
    theatrical: false,
    streaming: true,
    home: false,
    ownership: false,
    territories: { domestic: true, international: true },
    producerShare: 0.45,
    marketingFactor: 0.08,
    termWeeks: 364,
  },
  "Home entertainment rights": {
    id: "home-entertainment",
    label: "Home entertainment rights",
    priceMult: 0.42,
    distributionOnly: true,
    theatrical: false,
    streaming: false,
    home: true,
    ownership: false,
    territories: { domestic: true, international: true },
    producerShare: 0.4,
    marketingFactor: 0.05,
    termWeeks: 364,
  },
  "All distribution rights": {
    id: "all-distribution",
    label: "All distribution rights",
    priceMult: 1.38,
    distributionOnly: true,
    theatrical: true,
    streaming: true,
    home: true,
    ownership: false,
    territories: { domestic: true, international: true },
    producerShare: 0.4,
    marketingFactor: 0.24,
    termWeeks: 520,
  },
  "Full film ownership": {
    id: "full-ownership",
    label: "Full film ownership",
    priceMult: 2,
    distributionOnly: false,
    theatrical: true,
    streaming: true,
    home: true,
    ownership: true,
    territories: { domestic: true, international: true },
    producerShare: 0,
    marketingFactor: 0.2,
    termWeeks: 0,
  },
};

// Legacy command values used by existing saves, tests, and the previous two-option form.
RIGHTS_PACKAGES.Distribution = RIGHTS_PACKAGES["Worldwide theatrical"];
RIGHTS_PACKAGES.Ownership = RIGHTS_PACKAGES["Full film ownership"];

export const RIGHTS_LABELS = [
  "Domestic theatrical",
  "International theatrical",
  "Worldwide theatrical",
  "Streaming rights",
  "Home entertainment rights",
  "All distribution rights",
  "Full film ownership",
];

const GENRE_WEIGHTS = [
  ["Drama", 18],
  ["Documentary", 12],
  ["Thriller", 10],
  ["Comedy", 9],
  ["Horror", 8],
  ["Mystery", 6],
  ["Crime", 6],
  ["Biopic", 5],
  ["Romance", 5],
  ["Satire", 4],
  ["Sci-Fi", 4],
  ["Animation", 3],
  ["War", 3],
  ["Western", 2],
  ["Sports", 2],
  ["Musical", 2],
  ["Action", 3],
  ["Fantasy", 2],
  ["Historical Epic", 2],
];

export function rightsPackage(name) {
  return RIGHTS_PACKAGES[name] || RIGHTS_PACKAGES["Worldwide theatrical"];
}

export function askingPriceFor(listing, rightsName) {
  const pack = rightsPackage(rightsName);
  return Math.max(20, Math.round((listing.price || 0) * pack.priceMult));
}

export function festivalWindowKey(label, year) {
  return label + ":" + year;
}

function hashLabel(label) {
  let h = 2166136261;
  for (const ch of String(label || "")) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function marketRng(s, label) {
  return { seed: ((s.seed ^ hashLabel(label) ^ Math.imul((s.week || 0) + 3, 1597334677)) >>> 0) || 1 };
}

function nextMarketId(s) {
  s.festivalMarketSeq = Math.max(1000000, s.festivalMarketSeq || 1000000);
  return ++s.festivalMarketSeq;
}

function marketTitle(s, rng, genre) {
  const bag = {
    seed: rng.seed,
    films: s.films,
    market: s.market,
    competition: s.competition,
  };
  const value = title(bag, genre);
  rng.seed = bag.seed;
  return value;
}

export function inventoryTarget(s, fest, rng = s) {
  const meta = festivalByLabel(fest[0] || fest.label) || {};
  const [lo, hi] = INVENTORY_RANGES[meta.tier] || INVENTORY_RANGES.small;
  return lo + roll(rng, hi - lo + 1);
}

function pickWeightedGenre(s, preferred, rng = s) {
  if (preferred && roll(rng, 100) < 28) return preferred;
  if (roll(rng, 100) < 12) return DOCUMENTARY;
  const pool = GENRE_WEIGHTS.filter(([g]) => g === DOCUMENTARY || generatedGenres.includes(g) || g === "Drama");
  const total = pool.reduce((n, [, w]) => n + w, 0);
  let ticket = roll(rng, total);
  for (const [genre, weight] of pool) {
    ticket -= weight;
    if (ticket < 0) return genre;
  }
  return preferred || "Drama";
}

function pickSeller(s, genre, rng = s) {
  if (genre === DOCUMENTARY && roll(rng, 100) < 40) return "Atlas Documentary Co.";
  return INDIE_SELLERS[roll(rng, INDIE_SELLERS.length)];
}

function originFor(seller, genre) {
  if (genre === DOCUMENTARY) return "Documentary";
  if (/Saffron|Mothlight|Red Lantern|Bluebird/.test(seller)) return "International";
  return "Independent";
}

function availableRightsFor(s, listing, rng = s) {
  const rights = ["Worldwide theatrical", "Full film ownership", "Domestic theatrical"];
  if (roll(rng, 100) < 78) rights.push("International theatrical");
  if (roll(rng, 100) < 70) rights.push("Streaming rights");
  if (roll(rng, 100) < 62) rights.push("Home entertainment rights");
  if (roll(rng, 100) < 55) rights.push("All distribution rights");
  return [...new Set(rights)];
}

const talentPoolCache = { week: -1, seed: 0, pools: null };
function talentPools(s) {
  if (talentPoolCache.week !== s.week || talentPoolCache.seed !== s.seed || !talentPoolCache.pools) {
    talentPoolCache.week = s.week;
    talentPoolCache.seed = s.seed;
    talentPoolCache.pools = {
      directors: eligibleTalentPool(s, "Director", { requireFree: false }).filter(
        (p) => !p.options && !(p.exclusive > s.week),
      ),
      writers: eligibleTalentPool(s, "Writer", { requireFree: false }).filter(
        (p) => !p.options && !(p.exclusive > s.week),
      ),
      actors: eligibleTalentPool(s, "Actor", { requireFree: false }).filter(
        (p) => !p.options && !(p.exclusive > s.week),
      ),
    };
  }
  return talentPoolCache.pools;
}

function pickCast(s, budget, rng = s) {
  const base = talentPools(s);
  const blocked = producerPresidentBlocker(s);
  if (blocked) {
    return pickFestivalCast(s, budget, rng, {
      directors: base.directors.filter((p) => !blocked.person(p)),
      writers: base.writers.filter((p) => !blocked.person(p)),
      actors: base.actors.filter((p) => !blocked.person(p)),
    });
  }
  return pickFestivalCast(s, budget, rng, base);
}

function pickFestivalCast(s, budget, rng, base) {
  const directors = base.directors.filter((p) => feeFitsBudget(p, budget, "Director"));
  const writers = base.writers.filter((p) => feeFitsBudget(p, budget, "Writer"));
  const actors = base.actors.filter((p) => feeFitsBudget(p, budget, "Actor"));
  if (directors.length < 1 || writers.length < 1 || actors.length < 2) return null;
  const director = directors[roll(rng, directors.length)];
  const lead = actors[roll(rng, actors.length)];
  const supportPool = actors.filter((p) => p.id !== lead.id);
  const support = supportPool[roll(rng, supportPool.length)];
  const writer = writers[roll(rng, writers.length)];
  if (!director || !lead || !support || !writer) return null;
  return { director, lead, support, writer };
}

function slateProfile(s, prestige, maxBudget, rng = s) {
  const band = roll(rng, 100);
  if (band < 18) {
    return {
      kind: "discovery",
      budget: 180 + roll(rng, 700),
      quality: 48 + roll(rng, 40),
      priceBias: 0.7,
    };
  }
  if (band < 38) {
    return {
      kind: "prestige",
      budget: 900 + roll(rng, Math.min(maxBudget === Infinity ? 9000 : maxBudget, 12000)),
      quality: 62 + roll(rng, 32),
      priceBias: 1.05,
    };
  }
  if (band < 52) {
    return {
      kind: "risky",
      budget: 400 + roll(rng, 3500),
      quality: 38 + roll(rng, 36),
      priceBias: 0.85,
    };
  }
  if (band < 64) {
    return {
      kind: "breakout",
      budget: 600 + roll(rng, 5000),
      quality: 70 + roll(rng, 26),
      priceBias: 1.2,
    };
  }
  return {
    kind: "standard",
    budget: 250 + roll(rng, Math.min(maxBudget === Infinity ? 4800 : maxBudget, 4800) - 249),
    quality: 42 + roll(rng, 50),
    priceBias: 1,
  };
}

export function generateFestivalListing(s, fest, prestige, genre, maxBudget, rng = s) {
  const profile = slateProfile(s, prestige, maxBudget, rng);
  const filmGenre = pickWeightedGenre(s, genre, rng);
  const budget = Math.max(120, Math.round(profile.budget));
  const cast = pickCast(s, budget, rng);
  if (!cast) return null;
  const quality = clamp(profile.quality);
  const review = clamp(quality + roll(rng, 35) - 17);
  const honors = review > 90 ? 1 : review > 82 && roll(rng, 100) < 35 ? 1 : 0;
  const seller = pickSeller(s, filmGenre, rng);
  const listing = {
    id: nextMarketId(s),
    label: fest[0],
    end: s.week + 4,
    title: marketTitle(s, rng, filmGenre),
    genre: filmGenre,
    audience: resolveAudience({ genre: filmGenre }),
    rating: filmGenre === "Animation" ? "PG" : "PG-13",
    seller,
    origin: originFor(seller, filmGenre),
    indie: true,
    budget,
    quality,
    review,
    festival: Math.round(prestige / 12) + (honors ? 4 : 0),
    honors,
    cast: [cast.director.id, cast.lead.id, cast.support.id],
    writer: cast.writer.id,
    price: Math.max(40, Math.round((review + roll(rng, 35)) * 16 * profile.priceBias)),
    potential: clamp(quality + roll(rng, 41) - 20 + (profile.kind === "breakout" ? 8 : 0) - (profile.kind === "risky" ? 10 : 0)),
    profile: profile.kind,
    generatedWeek: s.week,
    windowYear: calendarYear(s),
    marketVersion: FESTIVAL_MARKET_VERSION,
  };
  listing.availableRights = availableRightsFor(s, listing, rng);
  listing.deadline = listing.end;
  listing.premise = listingPremise(listing);
  return listing;
}

const PROFILE_BLURBS = {
  discovery: "A discovery title drawing first-look interest from programmers.",
  prestige: "A prestige drama positioned for awards conversation.",
  risky: "A high-variance swing with a distinctive point of view.",
  breakout: "Early audience heat suggests breakout potential.",
  standard: "A festival title looking for the right distribution home.",
};

export function listingPremise(listing) {
  if (listing?.premise) return listing.premise;
  const genre = String(listing?.genre || "drama").toLowerCase();
  const origin = listing?.origin || "Independent";
  const seller = listing?.seller || "an independent seller";
  const fest = listing?.label || "the festival";
  const blurb = PROFILE_BLURBS[listing?.profile] || PROFILE_BLURBS.standard;
  const originWord = String(origin).toLowerCase();
  const article = /^[aeiou]/.test(originWord) ? "an" : "a";
  return (
    (listing?.title || "This film") +
    " is " +
    article +
    " " +
    originWord +
    " " +
    genre +
    " from " +
    seller +
    ", premiering at " +
    fest +
    ". " +
    blurb
  );
}

export function openFestivalMarket(s, fest) {
  const [label, , prestige, genre, max] = fest;
  const year = calendarYear(s);
  if (!festivalsOpenInYear(year).some((f) => f[0] === label)) return [];
  s.festivalWindows ??= {};
  const key = festivalWindowKey(label, year);
  if (s.festivalWindows[key]) {
    return s.markets.filter((m) => m.label === label && m.windowYear === year);
  }
  const rng = marketRng(s, label);
  const target = inventoryTarget(s, fest, rng);
  const created = [];
  let guard = 0;
  while (created.length < target && guard < target * 4) {
    guard++;
    const listing = generateFestivalListing(s, fest, prestige, genre, max, rng);
    if (!listing) continue;
    s.markets.push(listing);
    created.push(listing);
  }
  s.festivalWindows[key] = {
    label,
    year,
    week: s.week,
    count: created.length,
    ids: created.map((x) => x.id),
  };
  return created;
}

export function rivalBuyFestivalFilm(s, created, label) {
  if (s.rules?.noStudios || s.rules?.noReleases) return null;
  const open = (created || []).filter((x) => !x.sold);
  if (!open.length) return null;
  const ranked = open.slice().sort((a, b) => (b.potential + b.review) - (a.potential + a.review));
  const x = ranked[0];
  const festPrestige = festivalByLabel(label || x.label)?.prestige ?? 70;
  const pick = pickRivalFestivalBuyer(s, x, festPrestige);
  if (!pick?.company) return null;
  x.sold = pick.company.label;
  x.soldCompany = pick.index;
  return x;
}

export function acquireFestivalFilm(s, listing, rightsName, pay) {
  check(listing && !listing.sold && s.week < listing.end, "Market closed");
  const pack = rightsPackage(rightsName);
  const offered = listing.availableRights || ["Worldwide theatrical", "Full film ownership"];
  const allowed =
    offered.includes(pack.label) ||
    (rightsName === "Distribution" && offered.includes("Worldwide theatrical")) ||
    (rightsName === "Ownership" && offered.includes("Full film ownership"));
  check(allowed, "Those rights are not on offer for this film");
  const price = askingPriceFor(listing, rightsName);
  const film = {
    ...listing,
    id: ++s.seq,
    distributionOnly: pack.distributionOnly,
    rightsPackage: pack.label,
    rightsPackageId: pack.id,
    ipRights: pack.ownership
      ? { sequel: true, remake: true, television: true, merchandise: true, ownership: true }
      : { sequel: false, remake: false, television: false, merchandise: false, ownership: false },
    rightsTerritories: { ...pack.territories },
    theatricalRights: pack.theatrical,
    streamingRights: pack.streaming,
    homeEntertainmentRights: pack.home,
    producerShare: pack.producerShare,
    marketingObligation: Math.round(price * pack.marketingFactor),
    rightsExpireWeek: pack.termWeeks ? s.week + pack.termWeeks : null,
    acquisitionCost: price,
    festivalAcquisition: true,
    stage: "Marketing",
    history: [listing.label + " acquisition · " + pack.label],
    contracts: [],
    brands: [],
    weekly: [],
    dom: 0,
    int: 0,
    cost: 0,
    revenue: 0,
    script: listing.quality,
    chemistry: 0,
    rating: listing.rating || (listing.genre === "Animation" ? "PG" : "PG-13"),
    audience: resolveAudience(listing),
    kind: "Original",
    premise: listing.genre === DOCUMENTARY ? "Festival documentary" : "Festival premiere",
    premiere: listing.label,
  };
  pay(s, film, pack.ownership ? "Ownership" : pack.label, -price);
  s.films.push(film);
  listing.sold = s.studio;
  listing.soldRights = pack.label;
  listing.soldPrice = price;
  recordFestivalAcquisitionRights(s, film);
  return film;
}

export function filmHasIpRights(f) {
  if (!f) return false;
  if (f.ipRights?.ownership) return true;
  return !f.distributionOnly && f.rightsPackage !== "Worldwide theatrical";
}

export function filmProducerShare(f) {
  if (!f) return 0;
  if (typeof f.producerShare === "number") return f.producerShare;
  if (f.distributionOnly) return 0.5;
  if (f.partner) return 0.25;
  return 0;
}

export function theatricalReceiptsForRights(f, weekGross, weekDom, weekInt, rentalShare) {
  const terr = f?.rightsTerritories;
  if (!terr || (terr.domestic && terr.international) || f?.ipRights?.ownership || !f?.distributionOnly)
    return Math.round(weekGross * rentalShare);
  if (terr.domestic && !terr.international) return Math.round((weekDom || 0) * rentalShare);
  if (terr.international && !terr.domestic) return Math.round((weekInt || 0) * rentalShare);
  return 0;
}

export function canCollectChannel(f, channel) {
  if (!f?.distributionOnly) return true;
  const streaming = /streaming/i.test(channel);
  const digital = /Digital/i.test(channel);
  const physical = /Physical|Airline/i.test(channel);
  const merch = /Merchandise/i.test(channel);
  const intl = channel === "International";
  if (merch) return Boolean(f.ipRights?.merchandise);
  if (streaming) return Boolean(f.streamingRights || f.ipRights?.ownership);
  if (f.rightsPackage === "Worldwide theatrical" || (f.distributionOnly && !f.rightsPackage))
    return digital;
  if (digital) return Boolean(f.homeEntertainmentRights || f.ipRights?.ownership);
  if (physical) return Boolean(f.homeEntertainmentRights || f.ipRights?.ownership);
  if (intl) return Boolean(f.rightsTerritories?.international || f.ipRights?.ownership);
  return Boolean(f.theatricalRights || f.ipRights?.ownership);
}

export function migrateFestival(s) {
  if (!s) return s;
  s.markets = Array.isArray(s.markets) ? s.markets : [];
  s.festivalWindows ??= {};
  s.festivalMarketVersion = FESTIVAL_MARKET_VERSION;
  for (const m of s.markets) {
    if (!m || typeof m !== "object") continue;
    m.indie ??= true;
    m.origin ??= m.seller && m.seller !== "Independent" && !INDIE_SELLERS.includes(m.seller) ? "Independent" : m.origin || "Independent";
    if (m.seller && s.companies?.some((c) => c.label === m.seller)) {
      m.seller = "Independent";
      m.origin = "Independent";
    }
    m.availableRights ??= ["Worldwide theatrical", "Full film ownership"];
    m.deadline ??= m.end;
    m.premise ??= listingPremise(m);
    m.windowYear ??= s.year + Math.floor(Math.max(0, (m.generatedWeek ?? (m.end - 4) ?? s.week) ) / 52);
    m.marketVersion ??= 0;
    const key = festivalWindowKey(m.label, m.windowYear);
    if (!s.festivalWindows[key]) {
      s.festivalWindows[key] = { label: m.label, year: m.windowYear, week: m.generatedWeek ?? s.week, count: 0, ids: [] };
    }
    const win = s.festivalWindows[key];
    if (!win.ids.includes(m.id)) {
      win.ids.push(m.id);
      win.count = win.ids.length;
    }
  }
  for (const f of s.films || []) {
    if (isFestivalAcquisition(f)) f.festivalAcquisition = true;
    if (!f?.premiere) continue;
    if (f.rightsPackage) continue;
    if (f.distributionOnly) {
      f.rightsPackage = "Worldwide theatrical";
      f.rightsPackageId = "worldwide-theatrical";
      f.producerShare ??= 0.5;
      f.theatricalRights ??= true;
      f.streamingRights ??= false;
      f.homeEntertainmentRights ??= true;
      f.rightsTerritories ??= { domestic: true, international: true };
      f.ipRights ??= { sequel: false, remake: false, television: false, merchandise: false, ownership: false };
    } else if (f.history?.some((h) => /acquisition/i.test(h))) {
      f.rightsPackage = "Full film ownership";
      f.rightsPackageId = "full-ownership";
      f.producerShare ??= 0;
      f.ipRights ??= { sequel: true, remake: true, television: true, merchandise: true, ownership: true };
    }
  }
  migrateIndieAuction(s);
  return s;
}

export function openMarkets(s) {
  return (s.markets || []).filter((m) => s.week < m.end);
}

export { festivals, festivalCatalog, festivalsOpenInYear };
