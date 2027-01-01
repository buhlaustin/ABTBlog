import { assertBrandTargetable } from "./franchises.js";
import { check, num, news, sum, roll, date, genres, isDocumentary } from "./world.js";
const clamp = (x, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, x));
import { money } from "./currency.js";
import { CREATIVE_ROLES, recordShowCredit, recordFounderAward, presidentTalents } from "./career.js";
import { settlePresidentShowComp } from "./president-comp.js";
import { eventModifiers } from "./events.js";
import { realEstateBonuses } from "./realestate.js";
import { initIpPortfolio, ipDemandModifier, syncIpPortfolio } from "./ip.js";
import {
  LEGACY_TV_PARTNERS,
  TV_LINEAR_NETWORKS,
  TV_EXTRA_STREAMERS,
  tvLinearPartners,
  tvStreamingPartners,
  tvPartnerOptions,
  defaultTvPartner,
  resolveTvPartner,
  allTvPartnerNames,
} from "./tv-partners.js";
import { getUniverse, allPhases, filmUniverse, primaryBrandOf } from "./universes.js";
import { subsidiaryCanBeTvLabel, stampSubsidiaryLabelFlags } from "./corporate.js";
import { tvStudioProductionCharge, tvStudioQualityBonus } from "./operating-division-benefits.js";

// All 7 Television & Episodic Formats
export const TV_FORMATS = {
  "Limited Series": {
    id: "Limited Series",
    defaultEpisodes: 6,
    minEpisodes: 1,
    defaultBudgetPerEp: 6000,
    minBudgetPerEp: 800,
    maxBudgetPerEp: 25000,
    devWeeks: 4,
    writersWeeks: 4,
    prodWeeksBase: 8,
    postWeeks: 4,
    awardCategory: "Outstanding Limited or Anthology Series",
    renewable: false,
  },
  "Ongoing Series": {
    id: "Ongoing Series",
    defaultEpisodes: 10,
    minEpisodes: 1,
    defaultBudgetPerEp: 5000,
    minBudgetPerEp: 600,
    maxBudgetPerEp: 22000,
    devWeeks: 4,
    writersWeeks: 5,
    prodWeeksBase: 10,
    postWeeks: 4,
    awardCategory: null, // Drama or Comedy by genre
    renewable: true,
  },
  "Animated Series": {
    id: "Animated Series",
    defaultEpisodes: 12,
    minEpisodes: 1,
    defaultBudgetPerEp: 1800,
    minBudgetPerEp: 300,
    maxBudgetPerEp: 10000,
    devWeeks: 4,
    writersWeeks: 4,
    prodWeeksBase: 12,
    postWeeks: 4,
    awardCategory: "Outstanding Animated Program",
    renewable: true,
  },
  "Streaming Original": {
    id: "Streaming Original",
    defaultEpisodes: 8,
    minEpisodes: 1,
    defaultBudgetPerEp: 7500,
    minBudgetPerEp: 1000,
    maxBudgetPerEp: 30000,
    devWeeks: 4,
    writersWeeks: 5,
    prodWeeksBase: 9,
    postWeeks: 4,
    awardCategory: null,
    renewable: true,
  },
  "Anthology Series": {
    id: "Anthology Series",
    defaultEpisodes: 8,
    minEpisodes: 1,
    defaultBudgetPerEp: 4500,
    minBudgetPerEp: 600,
    maxBudgetPerEp: 20000,
    devWeeks: 4,
    writersWeeks: 5,
    prodWeeksBase: 8,
    postWeeks: 4,
    awardCategory: "Outstanding Limited or Anthology Series",
    renewable: true,
  },
  "Spin-Off": {
    id: "Spin-Off",
    defaultEpisodes: 8,
    minEpisodes: 1,
    defaultBudgetPerEp: 5500,
    minBudgetPerEp: 800,
    maxBudgetPerEp: 25000,
    devWeeks: 3,
    writersWeeks: 4,
    prodWeeksBase: 9,
    postWeeks: 4,
    awardCategory: null,
    renewable: true,
  },
  Special: {
    id: "Special",
    defaultEpisodes: 1,
    minEpisodes: 1,
    defaultBudgetPerEp: 4000,
    minBudgetPerEp: 400,
    maxBudgetPerEp: 18000,
    devWeeks: 2,
    writersWeeks: 2,
    prodWeeksBase: 4,
    postWeeks: 2,
    awardCategory: "Outstanding Television Special",
    renewable: false,
  },
};

export const TV_FORMAT_LIST = Object.keys(TV_FORMATS);
export const TV_CADENCES = ["Weekly", "Binge"];
export const TV_DISTRIBUTIONS = ["Third-Party License", "Own Streaming", "Broadcast/Cable"];
// Real TV partner catalog lives in tv-partners.js (shared with IP licensing).
export {
  LEGACY_TV_PARTNERS,
  TV_LINEAR_NETWORKS,
  TV_EXTRA_STREAMERS,
  tvLinearPartners,
  tvStreamingPartners,
  tvPartnerOptions,
  defaultTvPartner,
  resolveTvPartner,
  allTvPartnerNames,
};

export const RIVAL_TV_SHOWS = [
  { title: "Crown of Glass", studio: "HBO / WBD", genre: "Drama", format: "Ongoing Series", quality: 84 },
  { title: "The Night Desk", studio: "Apple TV+", genre: "Comedy", format: "Ongoing Series", quality: 81 },
  { title: "Iron Meridian", studio: "Netflix", genre: "Sci-Fi", format: "Limited Series", quality: 82 },
  { title: "Starbound Kids", studio: "Disney Television", genre: "Animation", format: "Animated Series", quality: 79 },
  { title: "Midnight at the Apollo", studio: "NBCUniversal", genre: "Drama", format: "Special", quality: 78 },
  { title: "Paper Kingdoms", studio: "FX / Disney", genre: "Drama", format: "Ongoing Series", quality: 85 },
  { title: "Park & Recess", studio: "Sony Pictures TV", genre: "Comedy", format: "Ongoing Series", quality: 79 },
  { title: "Ashes of Rome", studio: "Paramount+", genre: "Drama", format: "Anthology Series", quality: 80 },
];

export function initTelevision(s) {
  if (!s.television || typeof s.television !== "object") {
    s.television = {
      series: [],
      nextId: 1,
      awards: [],
      totalRevenue: 0,
      totalCost: 0,
    };
  }
  const tv = s.television;
  if (!Array.isArray(tv.series)) tv.series = [];
  if (typeof tv.nextId !== "number" || tv.nextId < 1) {
    tv.nextId = tv.series.length + 1;
  }
  if (!Array.isArray(tv.awards)) tv.awards = [];
  if (typeof tv.totalRevenue !== "number") tv.totalRevenue = 0;
  if (typeof tv.totalCost !== "number") tv.totalCost = 0;
  for (const show of tv.series) {
    normalizeTvLinks(s, show);
    if (show.autoRelease == null) show.autoRelease = false;
    for (const season of show.seasons || []) {
      if (season.scheduledPremiereWeek === undefined) season.scheduledPremiereWeek = null;
      if (season.licensePaid == null) {
        season.licensePaid =
          (season.distribution === "Third-Party License" || season.distribution === "Broadcast/Cable") &&
          (season.revenue || 0) > 0;
      }
    }
  }
  return tv;
}

export function getTvSeries(s, seriesId) {
  const tv = initTelevision(s);
  return tv.series.find((x) => x.id === seriesId) || null;
}

function parseIdList(val, people) {
  if (!val) return [];
  const arr = Array.isArray(val)
    ? val
    : String(val)
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
  const out = [];
  for (const item of arr) {
    const id = Number(item);
    if (Number.isInteger(id) && id >= 0 && people?.[id] && !out.includes(id)) {
      out.push(id);
    }
  }
  return out;
}

function seasonQualityEstimate(s, show, season) {
  const people = s.people || [];
  let showrunnerSkill = 68;
  if (season.showrunnerId === "PLAYER") {
    showrunnerSkill = presidentTalents(s).showrunning;
  } else if (season.showrunnerId != null && people[season.showrunnerId]) {
    const p = people[season.showrunnerId];
    showrunnerSkill = clamp(Math.round((p.skill || p.craft || 68) * 1.0), 40, 96);
  }

  const writerAvg = season.writersRoomIds.length
    ? sum(season.writersRoomIds, (id) => people[id]?.skill || people[id]?.craft || 65) /
      season.writersRoomIds.length
    : 64;
  const castAvg = season.castIds.length
    ? sum(season.castIds, (id) => people[id]?.skill || people[id]?.craft || 66) /
      season.castIds.length
    : 65;
  const budgetFactor = clamp(Math.log10(Math.max(500, season.budgetPerEpisode)) * 4.5 - 12, -5, 10);
  const reBonus = realEstateBonuses(s);
  const facilityLift = (reBonus.qualityBonus || 0) * 0.8;
  const seasonDecay = season.seasonNumber > 4 ? -(season.seasonNumber - 4) * 1.8 : 0;
  const variance = roll(s, -7, 8);

  return clamp(
    Math.round(
      showrunnerSkill * 0.38 +
        writerAvg * 0.28 +
        castAvg * 0.24 +
        budgetFactor +
        facilityLift +
        seasonDecay +
        variance +
        tvStudioQualityBonus(s, show),
    ),
    28,
    98,
  );
}

function buildSeason(s, show, d, seasonNumber) {
  const fmt = TV_FORMATS[show.format] || TV_FORMATS["Ongoing Series"];
  const episodes = num(d?.episodes ?? fmt.defaultEpisodes, fmt.minEpisodes ?? 1);
  const budgetPerEpisode = num(
    d?.budgetPerEpisode ?? fmt.defaultBudgetPerEp,
    fmt.minBudgetPerEp,
    fmt.maxBudgetPerEp,
  );
  const reBonus = realEstateBonuses(s);
  const costMult = clamp(1 - (reBonus.costDiscount || 0) * 0.65, 0.72, 1.0);
  const totalBudget = Math.round(episodes * budgetPerEpisode * costMult);

  const releaseCadence = TV_CADENCES.includes(d?.releaseCadence)
    ? d.releaseCadence
    : show.format === "Streaming Original"
      ? "Binge"
      : "Weekly";

  let distribution = TV_DISTRIBUTIONS.includes(d?.distribution)
    ? d.distribution
    : s.empire?.service
      ? "Own Streaming"
      : "Third-Party License";
  if (distribution === "Own Streaming" && !s.empire?.service) {
    distribution = "Third-Party License";
  }

  const partner = resolveTvPartner(s, distribution, d?.partner);

  const showrunnerIsPlayer =
    d?.showrunnerId === "PLAYER" ||
    d?.playerShowrunner === true ||
    d?.playerShowrunner === "true" ||
    d?.playerShowrunner === "on";
  const showrunnerId = showrunnerIsPlayer
    ? "PLAYER"
    : d?.showrunnerId != null && d.showrunnerId !== "" && s.people?.[+d.showrunnerId]
      ? +d.showrunnerId
      : null;

  const founderRolesRaw = Array.isArray(d?.founderRoles)
    ? d.founderRoles
    : typeof d?.founderRoles === "string"
      ? d.founderRoles.split(",").map((x) => x.trim())
      : [];
  const founderRoles = [
    ...new Set(
      [
        ...founderRolesRaw.filter((r) => CREATIVE_ROLES.includes(r)),
        ...(showrunnerIsPlayer ? ["Showrunner"] : []),
      ],
    ),
  ];

  const writersRoomIds = parseIdList(d?.writersRoomIds, s.people);
  const castIds = parseIdList(d?.castIds, s.people);
  const guestIds = parseIdList(d?.guestIds, s.people);

  const speedMult = clamp(1 - (reBonus.speedBonus || 0) * 0.5, 0.75, 1.0);
  const devWeeks = Math.max(1, Math.round(fmt.devWeeks * speedMult));
  const writersWeeks = Math.max(1, Math.round(fmt.writersWeeks * speedMult));
  const prodWeeks = Math.max(2, Math.round((fmt.prodWeeksBase + Math.floor(episodes / 6)) * speedMult));
  const postWeeks = Math.max(1, Math.round(fmt.postWeeks * speedMult));

  const season = {
    seasonNumber,
    episodes,
    budgetPerEpisode,
    totalBudget,
    spent: 0,
    revenue: 0,
    stage: "Development",
    stageWeeksLeft: devWeeks,
    schedule: { devWeeks, writersWeeks, prodWeeks, postWeeks },
    startWeek: s.week || 0,
    premiereWeek: null,
    completedWeek: null,
    releaseCadence,
    distribution,
    partner,
    showrunnerId,
    founderRoles,
    writersRoomIds,
    castIds,
    guestIds,
    quality: null,
    viewership: 0, // average viewers in millions
    peakViewership: 0,
    weeklyViewers: [],
    buzz: 0,
    subImpact: 0,
    episodesAired: 0,
    airingWeeksLeft: 0,
    awardsEntered: false,
    careerSettled: false,
    scheduledPremiereWeek: null,
    licensePaid: false,
    licenseFee: 0,
  };
  return season;
}


// ---------------------------------------------------------------------------
// TV <-> Franchise / Shared Universe / Phase links + cross-media momentum
// ---------------------------------------------------------------------------
const toId = (v) => {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : null;
};
const brandAt = (s, id) => (id == null ? null : (s.brands || [])[id] || null);

// Resolve a consistent { brandId, universeId, phaseId, sagaId } from raw input.
// A franchise that belongs to a Shared Universe always carries its universe onto the show.
export function resolveTvLinks(s, input = {}, current = {}) {
  const has = (k) => Object.prototype.hasOwnProperty.call(input, k) && input[k] !== undefined;
  let brandId = has("brandId") ? toId(input.brandId) : has("brand") ? toId(input.brand) : toId(current.brandId);
  if (brandId != null && !brandAt(s, brandId)) brandId = null;
  let universeId = has("universeId") ? toId(input.universeId) : toId(current.universeId);
  let phaseId = has("phaseId") ? toId(input.phaseId) : toId(current.phaseId);

  // Phase implies its universe.
  if (phaseId != null) {
    let owner = null;
    for (const u of s.universes || []) {
      if (allPhases(u).some((x) => x.phase.id === phaseId)) owner = u;
    }
    if (!owner) phaseId = null;
    else universeId = owner.id;
  }

  const brand = brandAt(s, brandId);
  if (brand && brand.universe != null && getUniverse(s, brand.universe)) {
    universeId = +brand.universe;
  }
  if (universeId != null && !getUniverse(s, universeId)) universeId = null;
  if (universeId == null) phaseId = null;
  let sagaId = null;
  if (phaseId != null) {
    const u = getUniverse(s, universeId);
    const found = u ? allPhases(u).find((x) => x.phase.id === phaseId) : null;
    if (!found) phaseId = null;
    else sagaId = found.saga ? found.saga.id : null;
  }
  return { brandId, universeId, phaseId, sagaId };
}

function normalizeTvLinks(s, show) {
  if (!show || typeof show !== "object") return;
  const links = resolveTvLinks(s, {}, show);
  show.brandId = links.brandId;
  show.universeId = links.universeId;
  show.phaseId = links.phaseId;
  show.sagaId = links.sagaId;
}

export function tvSeriesUniverse(s, show) {
  if (!show) return null;
  const b = brandAt(s, toId(show.brandId));
  if (b && b.universe != null && getUniverse(s, b.universe)) return +b.universe;
  const uid = toId(show.universeId);
  return uid != null && getUniverse(s, uid) ? uid : null;
}

export function tvSeriesBrand(s, show) {
  const id = toId(show?.brandId);
  return brandAt(s, id) ? id : null;
}

export function franchiseTvSeries(s, brandId) {
  const id = +brandId;
  const tv = s.television;
  if (!tv || !Array.isArray(tv.series)) return [];
  return tv.series.filter((show) => show && tvSeriesBrand(s, show) === id);
}

// TV series in a Shared Universe: tagged directly or via a member franchise, counted once.
export function universeTvSeries(s, universeId) {
  const uid = +universeId;
  const tv = s.television;
  if (!tv || !Array.isArray(tv.series)) return [];
  return tv.series.filter((show) => show && tvSeriesUniverse(s, show) === uid);
}

const RECENT_TV_WEEKS = 52;
const RECENT_FILM_WEEKS = 78;

function seasonActivity(s, season) {
  if (!season) return 0;
  const week = s.week || 0;
  if (season.stage === "Airing") return 1;
  if (season.stage === "Completed" && season.completedWeek != null) {
    const age = week - season.completedWeek;
    if (age < 0 || age > RECENT_TV_WEEKS) return 0;
    return 1 - 0.5 * (age / RECENT_TV_WEEKS);
  }
  return 0;
}

// Strength of one show as a cross-media driver (0 = none). Hits and acclaimed seasons only.
export function tvShowCrossMediaStrength(s, show) {
  if (!show || show.status === "Cancelled") return 0;
  let best = 0;
  for (const season of show.seasons || []) {
    const act = seasonActivity(s, season);
    if (!act || season.quality == null) continue;
    const q = season.quality;
    const viewers = season.viewership || 0;
    let score = 0;
    if (q >= 70) score = (q - 66) / 30 + Math.min(0.25, viewers / 40);
    else if (viewers >= 6 && q >= 60) score = 0.12;
    best = Math.max(best, Math.max(0, score) * act);
  }
  return Math.min(1.2, best);
}

function filmInScope(s, f, brandId, universeId) {
  if (!f || f.stage === "Cancelled") return false;
  if (brandId != null && (primaryBrandOf(f) === brandId || (f.brands || []).includes(brandId))) return true;
  if (universeId != null && filmUniverse(s, f) === universeId) return true;
  return false;
}

function showInScope(s, show, brandId, universeId) {
  if (brandId != null && tvSeriesBrand(s, show) === brandId) return true;
  if (universeId != null && tvSeriesUniverse(s, show) === universeId) return true;
  return false;
}

// TV -> Film: hype / awareness / opening momentum for films in the same franchise or universe.
export function tvBoostForFilm(s, f) {
  const none = { boost: 0, sources: [] };
  if (!f || !s.television?.series?.length) return none;
  const brandId = primaryBrandOf(f);
  const universeId = filmUniverse(s, f);
  if (brandId == null && universeId == null) return none;
  const sources = [];
  let total = 0;
  for (const show of s.television.series) {
    if (!showInScope(s, show, brandId, universeId)) continue;
    const strength = tvShowCrossMediaStrength(s, show);
    if (strength <= 0) continue;
    const sameFranchise = brandId != null && tvSeriesBrand(s, show) === brandId;
    const contribution = strength * (sameFranchise ? 0.07 : 0.045);
    total += contribution;
    sources.push({ seriesId: show.id, title: show.title, sameFranchise, boost: contribution });
  }
  return { boost: Math.min(0.12, total), sources };
}

// Film -> TV: recent successful films in the same franchise/universe lift viewership & renewal leverage.
export function filmBoostForTv(s, show) {
  const none = { boost: 0, sources: [] };
  if (!show) return none;
  const brandId = tvSeriesBrand(s, show);
  const universeId = tvSeriesUniverse(s, show);
  if (brandId == null && universeId == null) return none;
  const week = s.week || 0;
  const sources = [];
  let total = 0;
  for (const f of s.films || []) {
    if (f.release == null || f.release > week) continue;
    const age = week - f.release;
    if (age > RECENT_FILM_WEEKS) continue;
    if (!filmInScope(s, f, brandId, universeId)) continue;
    const score = f.audienceScore ?? 0;
    if (score < 65) continue;
    const sameFranchise = brandId != null && (primaryBrandOf(f) === brandId || (f.brands || []).includes(brandId));
    const recency = 1 - 0.5 * (age / RECENT_FILM_WEEKS);
    const contribution = Math.min(0.08, ((score - 60) / 40) * 0.06) * recency * (sameFranchise ? 1 : 0.65);
    total += contribution;
    sources.push({ filmId: f.id, title: f.title, sameFranchise, boost: contribution });
  }
  return { boost: Math.min(0.15, total), sources };
}

// Weekly: acclaimed TV keeps franchise / universe heat alive and fatigue recovering between films.
export function tvCrossMediaWeek(s) {
  const tv = s.television;
  if (!tv || !Array.isArray(tv.series) || !tv.series.length) return;
  const week = s.week || 0;
  for (const show of tv.series) {
    const strength = tvShowCrossMediaStrength(s, show);
    if (strength <= 0) continue;
    const airing = (show.seasons || []).some((x) => x.stage === "Airing");
    if (!airing && week % 4 !== 0) continue; // post-run tail applies monthly
    const b = brandAt(s, tvSeriesBrand(s, show));
    if (b) {
      b.fatigue = Math.max(0, (b.fatigue || 0) - (airing ? 0.6 : 0.8) * strength);
      b.momentum = clamp((b.momentum ?? 50) + (airing ? 0.25 : 0.3) * strength, 0, 100);
    }
    const uid = tvSeriesUniverse(s, show);
    const u = uid != null ? getUniverse(s, uid) : null;
    if (u && u.status !== "Retired") {
      u.fatigue = Math.max(0, (u.fatigue || 0) - (airing ? 0.3 : 0.4) * strength);
      u.momentum = Math.max(-40, Math.min(100, (u.momentum || 0) + 0.15 * strength));
    }
  }
}

// Aggregate linked TV for franchise / universe stats (kept separate from film financials).
export function tvAggregateFor(s, shows) {
  const awards = s.television?.awards || [];
  const ids = new Set(shows.map((x) => x.id));
  let seasons = 0;
  let completedSeasons = 0;
  let revenue = 0;
  let cost = 0;
  let viewers = 0;
  let viewerSeasons = 0;
  let qualitySum = 0;
  let qualityCount = 0;
  let wins = 0;
  let noms = 0;
  for (const show of shows) {
    revenue += show.totalRevenue || 0;
    cost += show.totalCost || 0;
    for (const season of show.seasons || []) {
      if (season.stage === "Cancelled") continue;
      seasons += 1;
      if (season.stage === "Completed") completedSeasons += 1;
      if (season.viewership) {
        viewers += season.viewership;
        viewerSeasons += 1;
      }
      if (season.quality != null) {
        qualitySum += season.quality;
        qualityCount += 1;
      }
    }
  }
  for (const ceremony of awards) {
    for (const cat of ceremony.categories || []) {
      for (const n of cat.nominees || []) {
        if (n?.isPlayer && ids.has(n.seriesId)) noms += 1;
      }
      if (cat.winner?.isPlayer && ids.has(cat.winner.seriesId)) wins += 1;
    }
  }
  const libraryValue = shows.reduce(
    (acc, show) =>
      acc +
      (show.seasons || []).reduce(
        (a, season) =>
          a + (season.stage === "Completed" ? Math.round((season.revenue || season.totalBudget * 0.6) * 0.25) : 0),
        0,
      ),
    0,
  );
  return {
    series: shows,
    seriesCount: shows.length,
    seasons,
    completedSeasons,
    revenue: Math.round(revenue),
    cost: Math.round(cost),
    avgViewership: viewerSeasons ? Number((viewers / viewerSeasons).toFixed(2)) : 0,
    avgQuality: qualityCount ? Math.round(qualitySum / qualityCount) : null,
    awards: wins,
    nominations: noms,
    libraryValue,
  };
}

export function linkTvSeries(s, d) {
  initTelevision(s);
  const show = getTvSeries(s, d?.seriesId ?? d?.id);
  check(show, "TV series not found");
  const input = {};
  for (const k of ["brandId", "brand", "universeId", "phaseId"]) {
    if (d && Object.prototype.hasOwnProperty.call(d, k)) input[k] = d[k];
  }
  // Choosing a franchise without an explicit universe lets the franchise's universe sync in.
  if ((input.brandId !== undefined || input.brand !== undefined) && input.universeId === undefined) {
    input.universeId = "";
  }
  if (input.brandId != null && input.brandId !== "" && !brandAt(s, toId(input.brandId))) check(false, "Franchise not found");
  // Linking from a universe keeps an existing franchise tag when that franchise lives in the same universe.
  const base = {};
  if (input.brandId === undefined && input.brand === undefined && input.universeId) {
    const cur = tvSeriesBrand(s, show);
    if (cur != null && s.brands[cur].universe != null && +s.brands[cur].universe === toId(input.universeId)) base.brandId = cur;
  }
  const links = resolveTvLinks(s, input, base);
  if (links.brandId != null && links.brandId !== tvSeriesBrand(s, show)) assertBrandTargetable(s, links.brandId);
  show.brandId = links.brandId;
  show.universeId = links.universeId;
  show.phaseId = links.phaseId;
  show.sagaId = links.sagaId;
  syncIpPortfolio(s);
  const b = brandAt(s, show.brandId);
  const u = show.universeId != null ? getUniverse(s, show.universeId) : null;
  news(
    s,
    b || u
      ? "'" + show.title + "' is now linked to " + [b ? "franchise " + b.title : null, u ? u.title : null].filter(Boolean).join(" · ")
      : "'" + show.title + "' is now a standalone series",
  );
  return show;
}

export function createTvSeries(s, d, pay, availableCash) {
  const tv = initTelevision(s);
  const rawTitle = String(d?.title || "").trim();
  check(rawTitle.length >= 2, "Enter a TV series title (at least 2 characters)");

  const format = TV_FORMATS[d?.format] ? d.format : "Ongoing Series";
  const genre = genres.includes(d?.genre) ? d.genre : "Drama";

  const id = "tv_" + tv.nextId++;
  const { brandId, universeId, phaseId, sagaId } = resolveTvLinks(s, d || {}, {});
  if (brandId != null) assertBrandTargetable(s, brandId);
  const ipId = d?.ipId || null;
  const parentFilmId = d?.parentFilmId != null && d.parentFilmId !== "" ? +d.parentFilmId : null;
  const parentSeriesId = d?.parentSeriesId || null;

  const show = {
    id,
    title: rawTitle,
    format,
    genre,
    brandId,
    universeId,
    phaseId,
    sagaId,
    ipId,
    parentFilmId,
    parentSeriesId,
    createdWeek: s.week || 0,
    status: "In Production",
    multiSeasonOrder: num(d?.multiSeasonOrder ?? 1, 1, 3),
    avgQuality: 0,
    totalRevenue: 0,
    totalCost: 0,
    syndication: null,
    seasons: [],
    subsidiaryId: null,
  };
  if (d?.subsidiaryId != null && d.subsidiaryId !== "" && d.subsidiaryId !== "parent") {
    const sub = (s.corporate?.subsidiaries || []).find((x) => x && String(x.id) === String(d.subsidiaryId));
    check(sub, "Invalid subsidiary");
    check(sub.active !== false, "That subsidiary has been divested");
    stampSubsidiaryLabelFlags(sub);
    check(subsidiaryCanBeTvLabel(sub), "That subsidiary cannot be used as a TV label");
    show.subsidiaryId = sub.id;
  }

  const s1 = buildSeason(s, show, d, 1);
  // Upfront greenlight deposit (15% of Season 1 budget)
  const deposit = Math.max(100, Math.round(s1.totalBudget * 0.15));
  const depositPaid = tvStudioProductionCharge(s, show, deposit);
  check(
    s.rules?.unlimited || (availableCash ?? s.cash) >= depositPaid,
    "Insufficient cash for Season 1 greenlight deposit (" + money(depositPaid) + ")",
  );

  pay(s, null, "TV Greenlight · " + rawTitle + " S1", -depositPaid);
  s1.spent += deposit;
  show.totalCost += deposit;
  tv.totalCost += deposit;

  // Third-party upfront licensing fee on greenlight (40% of deal value upfront, rest during airing)
  if (s1.distribution === "Third-Party License" || s1.distribution === "Broadcast/Cable") {
    const upfrontLic = Math.round(s1.totalBudget * (s1.distribution === "Third-Party License" ? 0.55 : 0.45));
    pay(s, null, "TV License Upfront · " + rawTitle + " S1 (" + s1.partner + ")", upfrontLic);
    s1.revenue += upfrontLic;
    s1.licenseFee = upfrontLic;
    s1.licensePaid = true;
    show.totalRevenue += upfrontLic;
    tv.totalRevenue += upfrontLic;
  }

  show.seasons.push(s1);
  tv.series.push(show);
  syncIpPortfolio(s);

  news(
    s,
    s.studio +
      " greenlights " +
      format.toLowerCase() +
      " '" +
      rawTitle +
      "' (" +
      s1.episodes +
      " eps, " +
      s1.releaseCadence +
      " rollout on " +
      s1.partner +
      ")" +
      (s1.showrunnerId === "PLAYER" ? " with " + s.producer + " as Showrunner" : ""),
  );
  return show;
}

function tvStableHash(...parts) {
  const str = parts.join("|");
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function tvCastStrength(s, season) {
  const ids = season?.castIds || [];
  if (!ids.length) return 65;
  const people = s.people || [];
  return Math.round(sum(ids, (id) => people[id]?.skill || people[id]?.craft || 66) / ids.length);
}

function renewalRate(s, show, prev, castIds) {
  const q = show.avgQuality || prev?.quality || 65;
  const viewers = prev?.viewership || 0;
  const cast = tvCastStrength(s, { castIds: castIds ?? prev?.castIds });
  const rate =
    0.52 +
    clamp((q - 50) / 45, 0, 1) * 0.18 +
    clamp(viewers / 20, 0, 1) * 0.16 +
    clamp((cast - 58) / 36, 0, 1) * 0.04 +
    filmBoostForTv(s, show).boost * 0.1;
  return clamp(rate, 0.5, 0.85);
}

function capLicenseFee(fee, seasonCost) {
  return Math.max(0, Math.min(Math.round(fee), Math.round(Math.max(0, seasonCost) * 0.95)));
}

function renewalBuyingBase(s, show, prev, terms) {
  const fmt = TV_FORMATS[show.format] || TV_FORMATS["Ongoing Series"];
  const episodes = num(terms?.episodes ?? prev?.episodes, fmt.minEpisodes ?? 1);
  const nextBudget = num(
    terms?.budgetPerEpisode ?? prev?.budgetPerEpisode,
    fmt.minBudgetPerEp,
    fmt.maxBudgetPerEp,
  );
  const lastBudget = num(prev?.budgetPerEpisode ?? nextBudget, fmt.minBudgetPerEp, fmt.maxBudgetPerEp);
  const paidBudget = Math.min(lastBudget, nextBudget);
  const reBonus = realEstateBonuses(s);
  const costMult = clamp(1 - (reBonus.costDiscount || 0) * 0.65, 0.72, 1.0);
  return Math.round(episodes * paidBudget * costMult);
}

function partnerTalkRates(s, show, seasonNumber, partner, rate) {
  const wobble = 0.97 + (tvStableHash(s.seed ?? 0, show.id, seasonNumber, partner, "offer") % 7) / 100;
  const offerRate = rate * wobble;
  const headroom = 1.06 + (tvStableHash(s.seed ?? 0, show.id, seasonNumber, partner, "limit") % 7) / 100;
  return {
    offerRate,
    limitRate: offerRate * headroom,
    currentRate: offerRate,
    dropPct: 5 + (tvStableHash(s.seed ?? 0, show.id, seasonNumber, partner, "drop") % 6),
    counterUsed: false,
    counterAsk: null,
    acceptedFee: null,
    refused: false,
    walked: false,
    acceptedTermsKey: null,
  };
}

function priceTalk(s, show, partner, terms, row) {
  const prev = show.seasons[show.seasons.length - 1] || {};
  const next = buildSeason(s, show, { ...prev, ...terms, partner }, (show.seasons.length || 0) + 1);
  const base = renewalBuyingBase(s, show, prev, { ...terms, episodes: next.episodes, budgetPerEpisode: next.budgetPerEpisode });
  const offer = capLicenseFee((row.currentRate || 0) * base, next.totalBudget);
  const limit = capLicenseFee((row.limitRate || 0) * base, next.totalBudget);
  return { next, base, offer, limit: Math.max(offer, limit) };
}

function renewalTermsKey(terms) {
  const cast = Array.isArray(terms?.castIds) ? terms.castIds.join(",") : String(terms?.castIds || "");
  return [terms?.episodes, terms?.budgetPerEpisode, terms?.distribution, terms?.partner, cast].join("|");
}

function castIdsFromDraft(d, fallback) {
  if (!d) return fallback || [];
  const slots = [];
  let sawSlot = false;
  for (let i = 0; i < 6; i++) {
    if (d["castSlot" + i] == null) continue;
    sawSlot = true;
    if (d["castSlot" + i] !== "") slots.push(d["castSlot" + i]);
  }
  if (sawSlot) return slots;
  if (d.castIds != null) return d.castIds;
  return fallback || [];
}

export function ensureTvRenewalTalk(s, show, terms) {
  const seasonNumber = (show.seasons?.length || 0) + 1;
  if (show.renewalTalk && show.renewalTalk.seasonNumber === seasonNumber) {
    const sample = Object.values(show.renewalTalk.partners || {})[0];
    if (sample && sample.offerRate != null) return show.renewalTalk;
  }
  const prev = show.seasons[show.seasons.length - 1] || {};
  const draft = { ...prev, ...(terms || {}) };
  const rate = renewalRate(s, show, prev, draft.castIds ?? prev.castIds);
  const partners = {};
  const names = new Set([
    prev.partner,
    draft.partner,
    ...tvPartnerOptions(s, "Broadcast/Cable"),
    ...tvPartnerOptions(s, "Third-Party License"),
  ]);
  for (const partner of names) {
    if (!partner) continue;
    partners[partner] = partnerTalkRates(s, show, seasonNumber, partner, rate);
  }
  show.renewalTalk = { seasonNumber, rate, partners };
  return show.renewalTalk;
}

function talkPartner(s, show, partner, terms) {
  const talk = ensureTvRenewalTalk(s, show, terms);
  if (!talk.partners[partner] || talk.partners[partner].offerRate == null) {
    const prev = show.seasons[show.seasons.length - 1] || {};
    const rate = talk.rate ?? renewalRate(s, show, prev, terms?.castIds ?? prev.castIds);
    talk.partners[partner] = partnerTalkRates(s, show, talk.seasonNumber, partner, rate);
  }
  return talk.partners[partner];
}

export function tvPartnerRenewalOffer(s, show, partner, terms = {}) {
  const prev = show.seasons[show.seasons.length - 1] || {};
  const row = talkPartner(s, show, partner, terms);
  const priced = priceTalk(s, show, partner, terms, row);
  const key = renewalTermsKey({
    ...terms,
    partner: priced.next.partner,
    episodes: priced.next.episodes,
    budgetPerEpisode: priced.next.budgetPerEpisode,
  });
  const accepted = row.acceptedFee != null && row.acceptedTermsKey === key ? row.acceptedFee : null;
  const fee = capLicenseFee(accepted ?? priced.offer, priced.next.totalBudget);
  return {
    partner,
    licenseFee: row.walked ? 0 : fee,
    pctOfCost: priced.next.totalBudget ? fee / priced.next.totalBudget : 0,
    whenPaid: "When this season starts",
    quality: show.avgQuality || prev.quality || null,
    viewership: prev.viewership || 0,
    castStrength: tvCastStrength(s, { castIds: terms.castIds ?? prev.castIds }),
    walked: Boolean(row.walked),
    counterUsed: Boolean(row.counterUsed),
    refused: Boolean(row.refused),
    acceptedFee: accepted,
    limit: priced.limit,
  };
}

export function tvCounterofferResult(s, show, partner, ask, offerFee) {
  const row = talkPartner(s, show, partner, {});
  const asked = Math.round(Number(ask) || 0);
  const limit = priceTalk(s, show, partner, {}, row).limit || offerFee;
  const accepted = asked > 0 && asked <= limit;
  return { accepted, licenseFee: accepted ? asked : offerFee, refused: !accepted, limit };
}

export function counterTvRenewal(s, d) {
  const show = getTvSeries(s, d?.seriesId ?? d?.id);
  check(show, "TV series not found");
  const prev = show.seasons[show.seasons.length - 1];
  check(prev && ["Completed"].includes(prev.stage), "Finish the current season before negotiating");
  const terms = {
    episodes: d.episodes ?? prev.episodes,
    budgetPerEpisode: d.budgetPerEpisode ?? prev.budgetPerEpisode,
    distribution: d.distribution ?? prev.distribution,
    partner: d.partner ?? prev.partner,
    castIds: castIdsFromDraft(d, prev.castIds),
  };
  const partner = terms.partner;
  const row = talkPartner(s, show, partner, terms);
  check(!row.walked, partner + " has left these renewal talks");
  check(!row.counterUsed, "One counteroffer per partner for this renewal");
  const asked = num(d?.counterFee, 0, 100000000);
  check(asked > 0, "Enter a counteroffer");
  const priced = priceTalk(s, show, partner, terms, row);
  row.counterUsed = true;
  row.counterAsk = asked;
  const key = renewalTermsKey({
    ...terms,
    episodes: priced.next.episodes,
    budgetPerEpisode: priced.next.budgetPerEpisode,
    partner,
  });
  if (asked <= priced.limit) {
    row.acceptedFee = capLicenseFee(asked, priced.next.totalBudget);
    row.acceptedTermsKey = key;
    row.refused = false;
    news(s, partner + " accepted a renewal counteroffer for '" + show.title + "'.");
  } else {
    row.refused = true;
    row.acceptedFee = null;
    row.acceptedTermsKey = null;
    const far = asked > Math.round(priced.limit * 1.35);
    if (far) {
      row.walked = true;
      row.currentRate = 0;
      news(s, partner + " walked away from '" + show.title + "' after a counteroffer far above their range.");
    } else {
      row.currentRate = row.currentRate * (1 - row.dropPct / 100);
      news(s, partner + " refused the counteroffer for '" + show.title + "' and lowered their offer.");
    }
  }
  return row;
}

export function beginTvRenewal(s, d) {
  const show = getTvSeries(s, d?.seriesId ?? d?.id);
  check(show, "TV series not found");
  const prev = show.seasons[show.seasons.length - 1];
  ensureTvRenewalTalk(s, show, prev || {});
  return show.renewalTalk;
}

export function tvRenewalPreview(s, d = {}) {
  const show = getTvSeries(s, d.seriesId ?? d.id);
  check(show, "TV series not found");
  const prev = show.seasons[show.seasons.length - 1];
  const lock = show.renewalLock && show.renewalLock.seasonsLeft > 0 ? show.renewalLock : null;
  const terms = lock
    ? { ...lock.terms }
    : {
        episodes: d.episodes ?? prev?.episodes,
        budgetPerEpisode: d.budgetPerEpisode ?? prev?.budgetPerEpisode,
        releaseCadence: d.releaseCadence ?? prev?.releaseCadence,
        distribution: d.distribution ?? prev?.distribution,
        partner: d.partner ?? prev?.partner,
        showrunnerId: d.showrunnerId ?? prev?.showrunnerId,
        castIds: castIdsFromDraft(d, prev?.castIds),
        writersRoomIds: d.writersRoomIds ?? prev?.writersRoomIds,
        founderRoles: d.founderRoles ?? prev?.founderRoles,
      };
  const nextSeason = buildSeason(s, show, terms, show.seasons.length + 1);
  const deposit = Math.max(100, Math.round(nextSeason.totalBudget * 0.15));
  const outside = nextSeason.distribution === "Third-Party License" || nextSeason.distribution === "Broadcast/Cable";
  if (outside && !lock) ensureTvRenewalTalk(s, show, terms);
  const currentOffer = outside ? tvPartnerRenewalOffer(s, show, nextSeason.partner, terms) : null;
  const shop = outside
    ? tvPartnerOptions(s, nextSeason.distribution)
        .filter((name) => name !== nextSeason.partner)
        .slice(0, 8)
        .map((name) => tvPartnerRenewalOffer(s, show, name, { ...terms, partner: name }))
        .filter((row) => !row.walked)
    : [];
  let licenseFee = lock ? capLicenseFee(lock.licenseFee, nextSeason.totalBudget) : currentOffer?.licenseFee || 0;
  const talkRow = outside && !lock ? talkPartner(s, show, nextSeason.partner, terms) : null;
  const counter = talkRow
    ? {
        used: talkRow.counterUsed,
        refused: talkRow.refused,
        walked: talkRow.walked,
        accepted:
          talkRow.acceptedFee != null &&
          talkRow.acceptedTermsKey ===
            renewalTermsKey({
              ...terms,
              episodes: nextSeason.episodes,
              budgetPerEpisode: nextSeason.budgetPerEpisode,
              partner: nextSeason.partner,
            }),
        licenseFee: talkRow.acceptedFee,
        ask: talkRow.counterAsk,
      }
    : null;
  if (talkRow?.walked) licenseFee = 0;
  return {
    show,
    prev,
    locked: Boolean(lock),
    terms: {
      episodes: nextSeason.episodes,
      budgetPerEpisode: nextSeason.budgetPerEpisode,
      releaseCadence: nextSeason.releaseCadence,
      distribution: nextSeason.distribution,
      partner: nextSeason.partner,
      showrunnerId: nextSeason.showrunnerId,
      castIds: nextSeason.castIds,
      seasonsOrdered: lock ? 1 : num(d.seasonsOrdered ?? 1, 1, 3),
    },
    totalCost: nextSeason.totalBudget,
    deposit,
    remainingCost: Math.max(0, nextSeason.totalBudget - deposit),
    licenseFee,
    licenseWhenPaid: licenseFee ? "When this season starts" : "No license fee",
    currentOffer,
    shop,
    counter,
    nextSeasonNumber: show.seasons.length + 1,
  };
}

export function renewTvSeries(s, d, pay, availableCash) {
  const tv = initTelevision(s);
  const show = getTvSeries(s, d?.seriesId);
  check(show, "TV series not found");
  check(show.status !== "Cancelled", "Cannot renew a cancelled series");
  const fmt = TV_FORMATS[show.format] || TV_FORMATS["Ongoing Series"];
  check(fmt.renewable, show.format + " cannot be renewed for additional seasons");

  const activeSeason = show.seasons.find((x) => !["Completed", "Cancelled"].includes(x.stage));
  check(!activeSeason, "Wait until the current season completes before starting renewal production");

  const preview = tvRenewalPreview(s, d || {});
  if (preview.counter?.walked || (preview.currentOffer && preview.currentOffer.walked)) {
    check(false, (preview.terms.partner || "The partner") + " has left these renewal talks");
  }
  const orderCount = preview.locked ? 1 : preview.terms.seasonsOrdered;
  const nextNum = preview.nextSeasonNumber;
  const nextSeason = buildSeason(s, show, preview.terms, nextNum);

  const deposit = preview.deposit;
  const depositPaid = tvStudioProductionCharge(s, show, deposit);
  check(
    s.rules?.unlimited || (availableCash ?? s.cash) >= depositPaid,
    "Insufficient cash for Season " + nextNum + " greenlight deposit (" + money(depositPaid) + ")",
  );

  pay(s, null, "TV Renewal · " + show.title + " S" + nextNum, -depositPaid);
  nextSeason.spent += deposit;
  show.totalCost += deposit;
  tv.totalCost += deposit;

  if (nextSeason.distribution === "Third-Party License" || nextSeason.distribution === "Broadcast/Cable") {
    const upfrontLic = preview.licenseFee;
    if (upfrontLic > 0) {
      pay(s, null, "TV Renewal License · " + show.title + " S" + nextNum, upfrontLic);
      nextSeason.revenue += upfrontLic;
      nextSeason.licenseFee = upfrontLic;
      nextSeason.licensePaid = true;
      show.totalRevenue += upfrontLic;
      tv.totalRevenue += upfrontLic;
    }
  }

  if (preview.locked) {
    show.renewalLock.seasonsLeft -= 1;
    if (show.renewalLock.seasonsLeft <= 0) show.renewalLock = null;
  } else if (orderCount > 1) {
    show.renewalLock = {
      seasonsLeft: orderCount - 1,
      licenseFee: nextSeason.licenseFee || 0,
      terms: { ...preview.terms, seasonsOrdered: 1 },
    };
  }

  show.multiSeasonOrder = Math.max(show.multiSeasonOrder || 1, show.seasons.length + orderCount);
  show.status = "In Production";
  show.renewalTalk = null;
  show.seasons.push(nextSeason);

  news(
    s,
    s.studio +
      " renews '" +
      show.title +
      "' for Season " +
      nextNum +
      (orderCount > 1 ? " (" + orderCount + "-season order)" : ""),
  );
  return nextSeason;
}

function activeTvSeason(show) {
  return (show?.seasons || []).find((x) => !["Completed", "Cancelled"].includes(x.stage)) || null;
}

function tvSeasonIsLicensed(distribution) {
  return distribution === "Third-Party License" || distribution === "Broadcast/Cable";
}

function tvSeasonLicenseUpfront(season) {
  return Math.round((season?.totalBudget || 0) * (season?.distribution === "Third-Party License" ? 0.55 : 0.45));
}

export function tvReleaseSettingsEditable(show) {
  if (!show || show.status === "Cancelled") return false;
  const season = activeTvSeason(show);
  return Boolean(season && !["Airing", "Completed", "Cancelled"].includes(season.stage));
}

function lastTvSeasonTerms(show) {
  const prev = (show?.seasons || [])[show.seasons.length - 1] || {};
  return {
    episodes: prev.episodes,
    budgetPerEpisode: prev.budgetPerEpisode,
    releaseCadence: prev.releaseCadence,
    distribution: prev.distribution,
    partner: prev.partner,
    showrunnerId: prev.showrunnerId,
    castIds: prev.castIds,
    writersRoomIds: prev.writersRoomIds,
    founderRoles: prev.founderRoles,
  };
}

export function tvRevivePreview(s, d = {}) {
  const show = getTvSeries(s, d.seriesId ?? d.id);
  check(show, "TV series not found");
  check(show.status === "Cancelled", "Only a cancelled series can be revived");
  const terms = lastTvSeasonTerms(show);
  const nextSeason = buildSeason(s, show, terms, (show.seasons.length || 0) + 1);
  const deposit = Math.max(100, Math.round(nextSeason.totalBudget * 0.15));
  const depositDue = tvStudioProductionCharge(s, show, deposit);
  const licenseFee = tvSeasonIsLicensed(nextSeason.distribution) ? tvSeasonLicenseUpfront(nextSeason) : 0;
  return {
    show,
    nextSeasonNumber: nextSeason.seasonNumber,
    terms: {
      episodes: nextSeason.episodes,
      budgetPerEpisode: nextSeason.budgetPerEpisode,
      releaseCadence: nextSeason.releaseCadence,
      distribution: nextSeason.distribution,
      partner: nextSeason.partner,
    },
    totalCost: nextSeason.totalBudget,
    deposit,
    depositDue,
    remainingCost: Math.max(0, nextSeason.totalBudget - deposit),
    licenseFee,
    netDue: Math.max(0, depositDue - licenseFee),
  };
}

function premiereTvSeason(s, show, season, pay) {
  const week = s.week || 0;
  season.stage = "Airing";
  season.premiereWeek = week;
  season.scheduledPremiereWeek = week;
  season.airingWeeksLeft = season.releaseCadence === "Binge" ? 4 : season.episodes;
  show.status = "Airing";
  news(
    s,
    "'" +
      show.title +
      "' Season " +
      season.seasonNumber +
      " premieres on " +
      season.partner +
      " (" +
      season.releaseCadence +
      " release)",
  );
  stepSeasonAiring(s, show, season, pay);
}

function holdOrPremiereReadySeason(s, show, season, pay) {
  const week = s.week || 0;
  if (season.scheduledPremiereWeek != null && season.scheduledPremiereWeek < week) {
    news(
      s,
      "'" +
        show.title +
        "' Season " +
        season.seasonNumber +
        " missed its scheduled premiere. The earliest date is now " +
        date(s, week) +
        ".",
    );
    season.scheduledPremiereWeek = week;
  }
  const due =
    show.autoRelease ||
    (season.scheduledPremiereWeek != null && season.scheduledPremiereWeek <= week);
  if (due) {
    premiereTvSeason(s, show, season, pay);
    return;
  }
  season.stage = "Ready to Release";
  show.status = "Ready to Release";
  news(
    s,
    "'" +
      show.title +
      "' Season " +
      season.seasonNumber +
      " is ready to release" +
      (season.scheduledPremiereWeek != null ? " on " + date(s, season.scheduledPremiereWeek) : "") +
      ".",
  );
}

export function scheduleTvPremiere(s, d, pay) {
  const show = getTvSeries(s, d?.seriesId ?? d?.id);
  check(show, "TV series not found");
  const season = activeTvSeason(show);
  check(season, "No season is waiting for a premiere date");
  check(!["Airing", "Completed", "Cancelled"].includes(season.stage), "This season has already premiered");
  if (d?.releaseCadence && TV_CADENCES.includes(d.releaseCadence) && season.stage !== "Airing") {
    season.releaseCadence = d.releaseCadence;
  }
  const week = s.week || 0;
  const earliest = season.stage === "Ready to Release" ? week : tvProjectedCompletionWeek(s, season);
  const premiereWeek = num(d?.premiereWeek ?? d?.week ?? earliest, earliest, week + 156);
  season.scheduledPremiereWeek = premiereWeek;
  news(
    s,
    "'" +
      show.title +
      "' Season " +
      season.seasonNumber +
      " is scheduled to premiere on " +
      date(s, premiereWeek) +
      ".",
  );
  if (season.stage === "Ready to Release" && premiereWeek <= week && pay) {
    premiereTvSeason(s, show, season, pay);
  }
  return season;
}

export function releaseTvSeason(s, d, pay) {
  const show = getTvSeries(s, d?.seriesId ?? d?.id);
  check(show, "TV series not found");
  const season = activeTvSeason(show);
  check(season, "No season is ready to release");
  check(season.stage === "Ready to Release", "Finish production before releasing this season");
  if (d?.releaseCadence && TV_CADENCES.includes(d.releaseCadence)) {
    season.releaseCadence = d.releaseCadence;
  }
  premiereTvSeason(s, show, season, pay);
  return season;
}

export function setTvAutoRelease(s, d) {
  const show = getTvSeries(s, d?.seriesId ?? d?.id);
  check(show, "TV series not found");
  const enabled = d?.enabled === true || d?.enabled === "true" || d?.enabled === "on" || d?.enabled === 1 || d?.enabled === "1";
  show.autoRelease = enabled;
  return show;
}

export function cancelTvSeries(s, d) {
  const show = getTvSeries(s, d?.seriesId);
  check(show, "TV series not found");
  check(show.status !== "Cancelled", "Series is already cancelled");

  show.status = "Cancelled";
  for (const season of show.seasons) {
    if (!["Completed", "Cancelled"].includes(season.stage)) {
      season.stage = "Cancelled";
    }
  }

  // Audience/reputation impact if a beloved show is abruptly cancelled
  const completedCount = show.seasons.filter((x) => x.stage === "Completed").length;
  const fanBacklash = completedCount > 0 && (show.avgQuality || 0) >= 75;
  if (fanBacklash) {
    s.rep = clamp(Math.round((s.rep || 50) - 2), 0, 100);
  }

  news(
    s,
    s.studio +
      " cancels '" +
      show.title +
      "' after " +
      completedCount +
      " season" +
      (completedCount === 1 ? "" : "s") +
      (fanBacklash ? " amid fan backlash" : ""),
  );
  return show;
}

export function reviveTvSeries(s, d, pay, availableCash) {
  const tv = initTelevision(s);
  const preview = tvRevivePreview(s, d || {});
  const show = preview.show;
  check(!activeTvSeason(show), "This series still has a season in progress");

  const nextNum = preview.nextSeasonNumber;
  const nextSeason = buildSeason(s, show, lastTvSeasonTerms(show), nextNum);
  const depositPaid = preview.depositDue;
  check(
    s.rules?.unlimited || (availableCash ?? s.cash) >= depositPaid,
    "Insufficient cash for Season " + nextNum + " greenlight deposit (" + money(depositPaid) + ")",
  );

  pay(s, null, "TV Revival · " + show.title + " S" + nextNum, -depositPaid);
  nextSeason.spent += preview.deposit;
  show.totalCost += preview.deposit;
  tv.totalCost += preview.deposit;

  if (tvSeasonIsLicensed(nextSeason.distribution) && preview.licenseFee > 0) {
    pay(s, null, "TV Revival License · " + show.title + " S" + nextNum + " (" + nextSeason.partner + ")", preview.licenseFee);
    nextSeason.revenue += preview.licenseFee;
    nextSeason.licenseFee = preview.licenseFee;
    nextSeason.licensePaid = true;
    show.totalRevenue += preview.licenseFee;
    tv.totalRevenue += preview.licenseFee;
  }

  show.seasons.push(nextSeason);
  show.status = "In Production";
  show.renewalTalk = null;
  news(
    s,
    s.studio + " revives '" + show.title + "' for Season " + nextNum + " (" + money(preview.totalCost) + " season cost)",
  );
  return nextSeason;
}

export function updateTvReleaseSettings(s, d, pay) {
  const tv = initTelevision(s);
  const show = getTvSeries(s, d?.seriesId ?? d?.id);
  check(show, "TV series not found");
  check(show.status !== "Cancelled", "Revive this series before changing its release settings");
  const season = activeTvSeason(show);
  check(season, "No upcoming season to update");
  check(!["Airing", "Completed", "Cancelled"].includes(season.stage), "Release settings lock once this season starts airing");

  if (d?.releaseCadence != null && d.releaseCadence !== "") {
    check(TV_CADENCES.includes(d.releaseCadence), "Choose Weekly or Binge");
    season.releaseCadence = d.releaseCadence;
  }

  let distribution = season.distribution;
  if (d?.distribution != null && d.distribution !== "") {
    check(TV_DISTRIBUTIONS.includes(d.distribution), "Choose a valid distribution");
    distribution = d.distribution;
  }
  if (distribution === "Own Streaming") {
    check(s.empire?.service, "Own Streaming needs a studio streaming service");
  }

  const options = tvPartnerOptions(s, distribution);
  let partner = season.partner;
  if (d?.partner != null && String(d.partner).trim() !== "") {
    partner = String(d.partner).trim();
    check(options.includes(partner), "Choose a network or platform that matches this distribution");
  } else if (!options.includes(partner)) {
    partner = resolveTvPartner(s, distribution, partner);
  }
  if (distribution === "Own Streaming") partner = s.empire.service.name;
  check(partner, "Choose a network or platform");

  season.distribution = distribution;
  season.partner = partner;

  if (tvSeasonIsLicensed(distribution)) {
    if (!season.licensePaid) {
      const upfront = tvSeasonLicenseUpfront(season);
      if (upfront > 0) {
        pay(s, null, "TV License Upfront · " + show.title + " S" + season.seasonNumber + " (" + partner + ")", upfront);
        season.revenue += upfront;
        season.licenseFee = upfront;
        season.licensePaid = true;
        show.totalRevenue += upfront;
        tv.totalRevenue += upfront;
      }
    }
  } else if (!season.licensePaid) {
    season.licenseFee = 0;
  }

  news(
    s,
    "'" +
      show.title +
      "' Season " +
      season.seasonNumber +
      " will release " +
      season.releaseCadence.toLowerCase() +
      " on " +
      season.partner +
      ".",
  );
  return season;
}

function defaultSyndicationPartner(s) {
  const linear = tvLinearPartners(s);
  return linear.includes("TBS") ? "TBS" : linear[0];
}

export function syndicateTvSeries(s, d, pay) {
  const tv = initTelevision(s);
  const show = getTvSeries(s, d?.seriesId);
  check(show, "TV series not found");
  const completed = show.seasons.filter((x) => x.stage === "Completed");
  check(completed.length >= 1, "At least 1 completed season is required for syndication");
  check(
    !show.syndication || !show.syndication.active || show.syndication.endWeek <= (s.week || 0),
    "Series is already under an active syndication contract",
  );

  const totalEps = sum(completed, (x) => x.episodes);
  const avgQ = sum(completed, (x) => x.quality || 65) / completed.length;
  const avgViewers = sum(completed, (x) => x.viewership || 2) / completed.length;
  // Classic syndication premium for 3+ seasons / 24+ episodes
  const libraryMult = totalEps >= 24 ? 1.55 : completed.length >= 2 ? 1.2 : 0.85;
  const annualFee = Math.max(
    400,
    Math.round(totalEps * 160 * (avgQ / 65) * clamp(avgViewers / 3, 0.6, 2.2) * libraryMult),
  );
  const upfront = Math.round(annualFee * 0.4);
  const partner = String(d?.partner || "").trim() || defaultSyndicationPartner(s);
  const termWeeks = num(d?.termWeeks ?? 104, 52, 208);

  show.syndication = {
    active: true,
    partner,
    annualFee,
    startWeek: s.week || 0,
    endWeek: (s.week || 0) + termWeeks,
    totalRevenue: upfront,
  };
  show.totalRevenue += upfront;
  tv.totalRevenue += upfront;
  pay(s, null, "TV Syndication Upfront · " + show.title + " (" + partner + ")", upfront);
  news(
    s,
    s.studio +
      " syndicates '" +
      show.title +
      "' (" +
      totalEps +
      " episodes) to " +
      partner +
      " for " +
      money(annualFee) +
      "/yr",
  );
  return show.syndication;
}

// Compute realistic weekly viewership & buzz for Weekly vs Binge rollout
function stepSeasonAiring(s, show, season, pay) {
  const tv = initTelevision(s);
  const evFx = eventModifiers(s, { subject: "player", genre: show.genre });
  const ipMult = ipDemandModifier(s, {
    ipId: show.ipId,
    brandId: show.brandId,
    universeId: show.universeId,
    seriesId: show.id,
  });
  const filmTieIn = filmBoostForTv(s, show).boost;
  season.filmTieInBoost = Number(filmTieIn.toFixed(4));
  const baseAudience =
    (1.8 + (season.quality || 68) / 22 + Math.min(4, season.budgetPerEpisode / 4500)) *
    ipMult *
    (1 + filmTieIn) *
    clamp(evFx.streamingMult || 1, 0.75, 1.35) *
    // Docuseries are a streaming staple: modestly stronger viewership.
    (isDocumentary(show) ? 1.12 : 1);

  let weekViewers = 0;
  let buzzDelta = 0;
  let subDelta = 0;

  if (season.releaseCadence === "Binge") {
    const weeksSinceDrop = (s.week || 0) - season.premiereWeek;
    if (weeksSinceDrop === 0) {
      // Full-season binge drop: big Week 1 spike, all episodes released at once
      season.episodesAired = season.episodes;
      weekViewers = Number((baseAudience * 1.78).toFixed(2));
      buzzDelta = Math.round(season.quality * 0.65);
      subDelta = Math.round(weekViewers * 18000);
    } else {
      // Faster decay curve over the 4-week post-drop tail
      const decay = Math.pow(0.56, weeksSinceDrop);
      weekViewers = Number((baseAudience * 1.45 * decay).toFixed(2));
      buzzDelta = -Math.round(10 + weeksSinceDrop * 4);
      subDelta = Math.round(weekViewers * 3500);
    }
  } else {
    // Weekly rollout: 1 episode per week, sustained buzz + finale bump + stronger subscriber retention
    season.episodesAired = Math.min(season.episodes, season.episodesAired + 1);
    const progress = season.episodesAired / Math.max(1, season.episodes);
    const isFinale = season.episodesAired === season.episodes;
    const trajectory =
      (season.quality || 65) >= 72
        ? 0.92 + progress * 0.28 + (isFinale ? 0.22 : 0)
        : 0.96 - progress * 0.16 + (isFinale ? 0.08 : 0);
    weekViewers = Number((baseAudience * trajectory).toFixed(2));
    buzzDelta = isFinale ? 12 : (season.quality || 65) >= 70 ? 4 : -2;
    subDelta = Math.round(weekViewers * 7200);
  }

  season.weeklyViewers.push(weekViewers);
  season.peakViewership = Math.max(season.peakViewership || 0, weekViewers);
  season.viewership = Number(
    (sum(season.weeklyViewers, (v) => v) / season.weeklyViewers.length).toFixed(2),
  );
  season.buzz = clamp(Math.round((season.buzz || 20) + buzzDelta), 0, 100);

  // Own streaming subscriber impact vs Third-Party / Broadcast episode revenue
  if (season.distribution === "Own Streaming" && s.empire?.service) {
    s.empire.service.subs = Math.max(0, (s.empire.service.subs || 0) + subDelta);
    season.subImpact += subDelta;
  } else {
    const revMult = season.distribution === "Third-Party License" ? 1.0 : 0.92;
    const weeklyRev = Math.max(
      80,
      Math.round(weekViewers * 420 * ((season.quality || 65) / 65) * revMult),
    );
    pay(s, null, "TV Broadcast/License · " + show.title + " S" + season.seasonNumber, weeklyRev, true);
    season.revenue += weeklyRev;
    show.totalRevenue += weeklyRev;
    tv.totalRevenue += weeklyRev;
  }

  season.airingWeeksLeft -= 1;
  if (season.airingWeeksLeft <= 0) {
    season.stage = "Completed";
    season.completedWeek = s.week || 0;
    const completed = show.seasons.filter((x) => x.stage === "Completed");
    show.avgQuality = Math.round(sum(completed, (x) => x.quality || 65) / completed.length);
    show.status = show.seasons.length < (show.multiSeasonOrder || 1) ? "Awaiting Next Season" : "Completed";

    // Credit founder creative roles (including Showrunner) in career.js
    if (!season.careerSettled && season.founderRoles?.length) {
      season.careerSettled = true;
      recordShowCredit(s, {
        id: show.id + "_s" + season.seasonNumber,
        title: show.title + " (S" + season.seasonNumber + ")",
        roles: season.founderRoles,
        quality: season.quality,
        gross: Math.round(season.revenue || season.viewership * 12000),
        year: (s.year || 2026) + Math.floor((s.week || 0) / 52),
        compProjectId: "show-" + show.id + "-s" + season.seasonNumber,
      });
      settlePresidentShowComp(s, show, season);
    }

    news(
      s,
      "'" +
        show.title +
        "' Season " +
        season.seasonNumber +
        " wraps run (" +
        season.viewership +
        "M avg viewers, Q" +
        season.quality +
        ")",
    );
  }
}

// Annual Emmy-Style Television Awards Ceremony
export function runTelevisionAwards(s) {
  const tv = initTelevision(s);
  const week = s.week || 0;
  const year = (s.year || 2026) + Math.floor(week / 52);

  // Prevent duplicate ceremony in the same year
  if (tv.awards.some((a) => a.year === year)) return null;

  // Eligible player seasons aired or completed in the last 52 weeks
  const eligiblePlayer = [];
  for (const show of tv.series) {
    for (const season of show.seasons) {
      if (
        !season.awardsEntered &&
        (season.stage === "Completed" || season.stage === "Airing") &&
        season.premiereWeek != null &&
        week - season.premiereWeek <= 52
      ) {
        eligiblePlayer.push({ show, season });
      }
    }
  }

  const pickCategoryWinners = (categoryName, filterFn) => {
    const nominees = [];
    for (const item of eligiblePlayer) {
      if (!filterFn(item.show, item.season)) continue;
      nominees.push({
        isPlayer: true,
        seriesId: item.show.id,
        seasonNumber: item.season.seasonNumber,
        title: item.show.title + " (S" + item.season.seasonNumber + ")",
        studio: s.studio,
        score: (item.season.quality || 65) + Math.min(8, (item.season.viewership || 1) * 0.9) + roll(s, -4, 5),
        show: item.show,
        season: item.season,
      });
    }
    for (const rival of RIVAL_TV_SHOWS) {
      if (!filterFn(rival, { quality: rival.quality })) continue;
      nominees.push({
        isPlayer: false,
        title: rival.title,
        studio: rival.studio,
        score: rival.quality + roll(s, -5, 5),
      });
    }
    nominees.sort((a, b) => b.score - a.score);
    const top = nominees.slice(0, 5);
    const winner = top[0] || null;
    return {
      category: categoryName,
      nominees: top.map((n) => ({
        title: n.title,
        studio: n.studio,
        isPlayer: n.isPlayer,
        seriesId: n.seriesId || null,
        seasonNumber: n.seasonNumber || null,
      })),
      winner: winner
        ? {
            title: winner.title,
            studio: winner.studio,
            isPlayer: winner.isPlayer,
            seriesId: winner.seriesId || null,
            seasonNumber: winner.seasonNumber || null,
          }
        : null,
      _rawTop: top,
    };
  };

  const categoriesRaw = [
    pickCategoryWinners(
      "Outstanding Drama Series",
      (sh) =>
        !["Limited Series", "Anthology Series", "Animated Series", "Special"].includes(sh.format) &&
        sh.genre !== "Comedy",
    ),
    pickCategoryWinners(
      "Outstanding Comedy Series",
      (sh) =>
        !["Limited Series", "Anthology Series", "Animated Series", "Special"].includes(sh.format) &&
        sh.genre === "Comedy",
    ),
    pickCategoryWinners(
      "Outstanding Limited or Anthology Series",
      (sh) => sh.format === "Limited Series" || sh.format === "Anthology Series",
    ),
    pickCategoryWinners(
      "Outstanding Animated Program",
      (sh) => sh.format === "Animated Series",
    ),
    pickCategoryWinners(
      "Outstanding Television Special",
      (sh) => sh.format === "Special",
    ),
    pickCategoryWinners("Outstanding Showrunner & Writing", () => true),
    pickCategoryWinners("Outstanding Directing for a Series", () => true),
    pickCategoryWinners("Outstanding Lead Performance", () => true),
    pickCategoryWinners("Outstanding Supporting Performance", () => true),
  ];

  let playerNominations = 0;
  let playerWins = 0;
  const studioCounts = {};

  for (const cat of categoriesRaw) {
    for (let i = 0; i < cat._rawTop.length; i++) {
      const nom = cat._rawTop[i];
      const won = i === 0;
      studioCounts[nom.studio] = (studioCounts[nom.studio] || 0) + (won ? 3 : 1);
      if (nom.isPlayer) {
        playerNominations += 1;
        if (won) playerWins += 1;

        // Credit player personal career awards if founder participated in a matching role
        if (nom.season?.founderRoles?.length) {
          recordFounderAward(s, {
            film: {
              id: nom.seriesId + "_s" + nom.seasonNumber,
              title: nom.title,
              founderRoles: nom.season.founderRoles,
            },
            show: "Television Academy Awards",
            category: cat.category,
            won,
            week,
          });
        }
        // Credit talent awards on cast/showrunner wins
        if (won && nom.season) {
          if (cat.category.includes("Showrunner") && typeof nom.season.showrunnerId === "number" && s.people?.[nom.season.showrunnerId]) {
            s.people[nom.season.showrunnerId].awards = (s.people[nom.season.showrunnerId].awards || 0) + 1;
          }
          if (cat.category.includes("Lead") && nom.season.castIds?.length && s.people?.[nom.season.castIds[0]]) {
            s.people[nom.season.castIds[0]].awards = (s.people[nom.season.castIds[0]].awards || 0) + 1;
          }
        }
      }
    }
  }

  for (const item of eligiblePlayer) {
    item.season.awardsEntered = true;
  }

  const studioOfTheYear =
    Object.entries(studioCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || s.studio;

  const ceremony = {
    year,
    week,
    label: year + " Television Academy Awards",
    categories: categoriesRaw.map(({ _rawTop, ...clean }) => clean),
    studioOfTheYear,
    playerNominations,
    playerWins,
    attended: true,
  };
  tv.awards.push(ceremony);

  if (playerWins > 0) {
    s.rep = clamp(Math.round((s.rep || 50) + Math.min(6, playerWins * 1.5)), 0, 100);
  }
  news(
    s,
    ceremony.label +
      ": " +
      studioOfTheYear +
      " named Network/Studio of the Year" +
      (playerNominations > 0
        ? " (" + s.studio + ": " + playerWins + " wins / " + playerNominations + " nominations)"
        : ""),
  );
  return ceremony;
}

// Weekly Television Simulation Tick
export function tvWeek(s, pay) {
  const tv = initTelevision(s);
  const week = s.week || 0;
  const evFx = eventModifiers(s, { subject: "player" });
  const strikeDelay = (evFx.filmingSpeedMult || 1) < 0.85 && week % 2 === 0;

  for (const show of tv.series) {
    // Quarterly syndication payout
    if (show.syndication?.active) {
      if (week >= show.syndication.endWeek) {
        show.syndication.active = false;
      } else if (week > show.syndication.startWeek && (week - show.syndication.startWeek) % 13 === 0) {
        const qPay = Math.max(80, Math.round(show.syndication.annualFee / 4));
        pay(s, null, "TV Syndication · " + show.title, qPay, true);
        show.syndication.totalRevenue += qPay;
        show.totalRevenue += qPay;
        tv.totalRevenue += qPay;
      }
    }

    for (const season of show.seasons) {
      if (["Completed", "Cancelled"].includes(season.stage)) continue;

      if (season.stage === "Airing") {
        stepSeasonAiring(s, show, season, pay);
        continue;
      }

      if (season.stage === "Ready to Release") {
        if (season.scheduledPremiereWeek != null && season.scheduledPremiereWeek < week) {
          news(
            s,
            "'" +
              show.title +
              "' Season " +
              season.seasonNumber +
              " missed its scheduled premiere. The earliest date is now " +
              date(s, week) +
              ".",
          );
          season.scheduledPremiereWeek = week;
        }
        if (show.autoRelease || (season.scheduledPremiereWeek != null && season.scheduledPremiereWeek <= week)) {
          premiereTvSeason(s, show, season, pay);
        }
        continue;
      }

      // Strikes can pause Writers Room / Production on alternate weeks
      if (strikeDelay && (season.stage === "Writers Room" || season.stage === "Production")) {
        if (season.scheduledPremiereWeek != null && week > season.scheduledPremiereWeek) {
          const next = Math.max(week + 1, tvProjectedCompletionWeek(s, season));
          news(
            s,
            "'" +
              show.title +
              "' Season " +
              season.seasonNumber +
              " production slipped past " +
              date(s, season.scheduledPremiereWeek) +
              ". Premiere moved to " +
              date(s, next) +
              ".",
          );
          season.scheduledPremiereWeek = next;
        }
        continue;
      }

      if (
        season.scheduledPremiereWeek != null &&
        !["Airing", "Completed", "Cancelled", "Ready to Release"].includes(season.stage)
      ) {
        const earliest = tvProjectedCompletionWeek(s, season);
        if (season.scheduledPremiereWeek < earliest) {
          news(
            s,
            "'" +
              show.title +
              "' Season " +
              season.seasonNumber +
              " production slipped past " +
              date(s, season.scheduledPremiereWeek) +
              ". Premiere moved to " +
              date(s, earliest) +
              ".",
          );
          season.scheduledPremiereWeek = earliest;
        }
      }

      // Spread remaining 85% of season budget across production weeks (zero double-counting)
      const remainingBudget = Math.max(0, season.totalBudget - season.spent);
      if (season.stage === "Production" && remainingBudget > 0) {
        const weeklyCost = Math.min(
          remainingBudget,
          Math.max(50, Math.ceil(remainingBudget / Math.max(1, season.stageWeeksLeft))),
        );
        pay(s, null, "TV Production · " + show.title + " S" + season.seasonNumber, -tvStudioProductionCharge(s, show, weeklyCost), true);
        season.spent += weeklyCost;
        show.totalCost += weeklyCost;
        tv.totalCost += weeklyCost;
      }

      season.stageWeeksLeft -= 1;
      if (season.stageWeeksLeft > 0) continue;

      if (season.stage === "Development") {
        season.stage = "Writers Room";
        season.stageWeeksLeft = season.schedule.writersWeeks;
      } else if (season.stage === "Writers Room") {
        season.stage = "Production";
        season.stageWeeksLeft = season.schedule.prodWeeks;
      } else if (season.stage === "Production") {
        // Pay any residual production budget on wrap
        const residual = Math.max(0, season.totalBudget - season.spent);
        if (residual > 0) {
          pay(s, null, "TV Production Wrap · " + show.title + " S" + season.seasonNumber, -tvStudioProductionCharge(s, show, residual), true);
          season.spent += residual;
          show.totalCost += residual;
          tv.totalCost += residual;
        }
        season.stage = "Post-Production";
        season.stageWeeksLeft = season.schedule.postWeeks;
      } else if (season.stage === "Post-Production") {
        season.quality = seasonQualityEstimate(s, show, season);
        holdOrPremiereReadySeason(s, show, season, pay);
      }
    }
  }

  tvCrossMediaWeek(s);

  // Annual Emmy-style Television Academy Awards (week 37 of each year — September)
  if (week > 0 && week % 52 === 37 && tv.series.length > 0) {
    runTelevisionAwards(s);
  }
}

// Roadmap & Timeline integration for Shared Universes and Franchises (non-double-counted)
export function tvRoadmapEntries(s, { universeId = null, brandId = null } = {}) {
  const tv = initTelevision(s);
  const out = [];
  for (const show of tv.series) {
    if (universeId != null && tvSeriesUniverse(s, show) !== +universeId) continue;
    if (brandId != null && tvSeriesBrand(s, show) !== +brandId) continue;
    for (const season of show.seasons) {
      out.push({
        kind: "TV Series",
        seriesId: show.id,
        title: show.title + " · Season " + season.seasonNumber,
        format: show.format,
        genre: show.genre,
        stage: season.stage,
        releaseWeek: season.premiereWeek ?? season.startWeek + season.schedule.devWeeks + season.schedule.writersWeeks + season.schedule.prodWeeks + season.schedule.postWeeks,
        quality: season.quality,
        episodes: season.episodes,
        cadence: season.releaseCadence,
        universeId: tvSeriesUniverse(s, show),
        brandId: tvSeriesBrand(s, show),
        phaseId: show.phaseId ?? null,
      });
    }
  }
  return out.sort((a, b) => (a.releaseWeek || 0) - (b.releaseWeek || 0));
}

export function tvSeasonRemainingWeeks(season) {
  if (!season || ["Completed", "Cancelled"].includes(season.stage)) return 0;
  if (season.stage === "Airing") return Math.max(0, season.airingWeeksLeft || 0);
  if (season.stage === "Ready to Release") return 0;
  const sch = season.schedule || {};
  let left = Math.max(0, season.stageWeeksLeft || 0);
  if (season.stage === "Development") left += (sch.writersWeeks || 0) + (sch.prodWeeks || 0) + (sch.postWeeks || 0);
  else if (season.stage === "Writers Room") left += (sch.prodWeeks || 0) + (sch.postWeeks || 0);
  else if (season.stage === "Production") left += sch.postWeeks || 0;
  return left;
}

export function tvProjectedCompletionWeek(s, season) {
  if (!season) return s.week || 0;
  if (season.premiereWeek != null && ["Airing", "Completed"].includes(season.stage)) return season.premiereWeek;
  return (s.week || 0) + tvSeasonRemainingWeeks(season);
}

function tvTimelineStatus(s, season) {
  if (!season) return "Projected";
  if (season.stage === "Airing") return "Airing";
  if (season.stage === "Completed" || (season.premiereWeek != null && season.premiereWeek < (s.week || 0) && season.stage !== "Ready to Release")) {
    return "Premiered";
  }
  if (season.stage === "Ready to Release" && season.scheduledPremiereWeek == null) return "Ready to Release";
  if (season.scheduledPremiereWeek != null) return "Scheduled";
  return "Projected";
}

function filmTimelineStatus(s, f) {
  const week = s.week || 0;
  if (f.release != null && f.release < week) return "Premiered";
  if (f.release != null && f.release === week) return "In Theaters";
  if (f.release != null && f.release > week) return "Scheduled";
  if (f.stage === "Scheduled" && f.release != null) return "Scheduled";
  return "Projected";
}

function filmTimelineWeek(s, f) {
  if (f.release != null) return f.release;
  if (f.targetWeek != null) return f.targetWeek;
  if (f.left) return (s.week || 0) + f.left;
  return s.week || 0;
}

// Chronological Television timeline: player seasons plus linked universe / franchise films.
export function tvTimelineEntries(s) {
  const tv = initTelevision(s);
  const out = [];
  const linkedUniverses = new Set();
  const linkedBrands = new Set();
  for (const show of tv.series) {
    const uid = tvSeriesUniverse(s, show);
    const bid = tvSeriesBrand(s, show);
    if (uid != null) linkedUniverses.add(uid);
    if (bid != null) linkedBrands.add(bid);
    for (const season of show.seasons || []) {
      if (season.stage === "Cancelled") continue;
      const status = tvTimelineStatus(s, season);
      const undatedReady = season.stage === "Ready to Release" && season.scheduledPremiereWeek == null && season.premiereWeek == null;
      const week = undatedReady
        ? s.week || 0
        : season.premiereWeek ?? season.scheduledPremiereWeek ?? tvProjectedCompletionWeek(s, season);
      out.push({
        kind: "TV",
        seriesId: show.id,
        seasonNumber: season.seasonNumber,
        title: show.title + " · Season " + season.seasonNumber,
        format: show.format,
        partner: season.partner || "",
        cadence: season.releaseCadence || "",
        stage: season.stage,
        status,
        week,
        dateLabel: undatedReady ? "No date set" : date(s, week),
        quality: season.quality,
        universeId: uid,
        brandId: bid,
      });
    }
  }
  for (const f of s.films || []) {
    if (!f || f.stage === "Cancelled") continue;
    const uid = filmUniverse(s, f);
    const bid = primaryBrandOf(f);
    const linked =
      (uid != null && linkedUniverses.has(uid)) ||
      (bid != null && linkedBrands.has(bid));
    if (!linked) continue;
    const week = filmTimelineWeek(s, f);
    out.push({
      kind: "Film",
      filmId: f.id,
      title: f.title,
      format: "Film",
      partner: "",
      cadence: "",
      stage: f.stage,
      status: filmTimelineStatus(s, f),
      week,
      dateLabel: date(s, week),
      quality: f.audienceScore ?? f.critics ?? null,
      universeId: uid,
      brandId: bid,
    });
  }
  return out.sort((a, b) => (a.week || 0) - (b.week || 0) || String(a.title).localeCompare(String(b.title)));
}

function tvEarningsWindow(s, period) {
  const week = s.week || 0;
  if (period === "all") return { afterWeek: -1, endWeek: week, label: "All time" };
  if (period === "year" || period === "trailing_52w") {
    return { afterWeek: week - 52, endWeek: week, label: "Last 52 weeks" };
  }
  const qIdx = week > 0 ? Math.floor((week - 1) / 13) : 0;
  return { afterWeek: qIdx * 13, endWeek: week, label: "This quarter" };
}

function tvShowTitles(show) {
  const titles = [show.title, ...(show.titleHistory || [])].filter(Boolean);
  return [...new Set(titles)].sort((a, b) => b.length - a.length);
}

function matchTvLedgerShow(s, type) {
  const t = String(type || "");
  if (!/^TV /i.test(t)) return null;
  let best = null;
  let bestTitle = "";
  for (const show of s.television?.series || []) {
    for (const title of tvShowTitles(show)) {
      const needle = " · " + title;
      let idx = t.indexOf(needle);
      let matched = false;
      while (idx >= 0) {
        const rest = t.slice(idx + needle.length);
        if (rest === "" || /^ S\d/.test(rest) || rest.startsWith(" (")) {
          matched = true;
          break;
        }
        idx = t.indexOf(needle, idx + 1);
      }
      if (matched && title.length > bestTitle.length) {
        best = show;
        bestTitle = title;
      }
    }
  }
  if (!best) return null;
  const seasonMatch = t.match(new RegExp(" · " + bestTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + " S(\\d+)"));
  return { show: best, seasonNumber: seasonMatch ? Number(seasonMatch[1]) : null };
}

function emptyEarn() {
  return { license: 0, airing: 0, syndication: 0, cost: 0, income: 0 };
}

function addEarn(bucket, kind, amount) {
  if (kind === "cost") bucket.cost += amount;
  else {
    bucket[kind] += amount;
    bucket.income += amount;
  }
}

export function tvEarningsReport(s, period = "quarter") {
  initTelevision(s);
  const win = tvEarningsWindow(s, period);
  const shows = [];
  const byId = new Map();
  for (const show of s.television.series) {
    const row = {
      id: show.id,
      title: show.title,
      status: show.status,
      cancelled: show.status === "Cancelled",
      ...emptyEarn(),
      seasons: {},
      subImpact: 0,
      remainingCost: 0,
      contractedIncome: 0,
      ownStreaming: false,
    };
    for (const season of show.seasons || []) {
      row.seasons[season.seasonNumber] = {
        seasonNumber: season.seasonNumber,
        partner: season.partner || "",
        ...emptyEarn(),
        subImpact: season.subImpact || 0,
        remainingCost: 0,
        contractedIncome: 0,
        active: !["Completed", "Cancelled"].includes(season.stage),
      };
      row.subImpact += season.subImpact || 0;
      if (season.distribution === "Own Streaming") row.ownStreaming = true;
      if (!["Completed", "Cancelled"].includes(season.stage)) {
        const remain = Math.max(0, (season.totalBudget || 0) - (season.spent || 0));
        row.seasons[season.seasonNumber].remainingCost = remain;
        row.remainingCost += remain;
        if (season.licensePaid) row.seasons[season.seasonNumber].contractedIncome = 0;
        else if (season.licenseFee) {
          row.seasons[season.seasonNumber].contractedIncome = season.licenseFee;
          row.contractedIncome += season.licenseFee;
        }
      }
    }
    if (show.syndication?.active) {
      const left = Math.max(0, Math.ceil(((show.syndication.endWeek || 0) - (s.week || 0)) / 13));
      const qPay = Math.max(80, Math.round((show.syndication.annualFee || 0) / 4));
      row.contractedIncome += left * qPay;
    }
    byId.set(show.id, row);
    shows.push(row);
  }

  const other = { id: "other", title: "Other Television", ...emptyEarn(), seasons: {}, seasonRows: [], subImpact: 0, remainingCost: 0, contractedIncome: 0 };
  const totals = { ...emptyEarn(), ledgerIncome: 0, ledgerCost: 0 };
  for (const row of s.ledger || []) {
    const week = Number(row?.[0]);
    if (!(week > win.afterWeek && week <= win.endWeek)) continue;
    const type = String(row?.[1] || "");
    const amount = Number(row?.[2]) || 0;
    if (!/^TV /i.test(type) || amount === 0) continue;
    if (amount > 0) totals.ledgerIncome += amount;
    else totals.ledgerCost += -amount;

    const matched = matchTvLedgerShow(s, type);
    const showRow = matched ? byId.get(matched.show.id) : null;
    let kind = "airing";
    if (amount < 0) kind = "cost";
    else if (/Syndication/i.test(type)) kind = "syndication";
    else if (/License Upfront|Renewal License/i.test(type)) kind = "license";
    else kind = "airing";
    const abs = Math.abs(amount);
    addEarn(totals, kind, abs);
    if (!showRow) {
      addEarn(other, kind, abs);
      continue;
    }
    addEarn(showRow, kind, abs);
    const seasonNum = matched.seasonNumber;
    if (seasonNum != null && showRow.seasons[seasonNum]) addEarn(showRow.seasons[seasonNum], kind, abs);
    else if (kind === "syndication") {
      showRow.syndicationOnly = (showRow.syndicationOnly || 0) + abs;
    }
  }

  for (const show of shows) {
    show.profit = show.income - show.cost;
    show.margin = show.income > 0 ? show.profit / show.income : 0;
    show.seasonRows = Object.values(show.seasons).map((season) => ({
      ...season,
      profit: season.income - season.cost,
      margin: season.income > 0 ? (season.income - season.cost) / season.income : 0,
    }));
  }
  totals.profit = totals.income - totals.cost;
  totals.margin = totals.income > 0 ? totals.profit / totals.income : 0;
  if (other.income || other.cost) {
    other.profit = other.income - other.cost;
    other.margin = other.income > 0 ? other.profit / other.income : 0;
    shows.push(other);
  }
  const rowIncome = shows.reduce((n, show) => n + show.income, 0);
  const rowCost = shows.reduce((n, show) => n + show.cost, 0);
  return {
    period: win.label,
    afterWeek: win.afterWeek,
    endWeek: win.endWeek,
    shows,
    totals,
    reconciled:
      totals.income === totals.ledgerIncome &&
      totals.cost === totals.ledgerCost &&
      rowIncome === totals.ledgerIncome &&
      rowCost === totals.ledgerCost,
  };
}

// Clean TV WIP & Library valuation for studioValuation() (zero double-counting with films)
export function tvValuation(s) {
  const tv = initTelevision(s);
  let wip = 0;
  let library = 0;
  for (const show of tv.series) {
    for (const season of show.seasons) {
      if (season.stage === "Cancelled") continue;
      if (season.stage === "Completed") {
        library += Math.round((season.revenue || season.totalBudget * 0.6) * 0.25);
      } else {
        wip += Math.round((season.spent || 0) * 0.9);
      }
    }
  }
  return { wip, library };
}

export function tvAction(s, action, d, pay, availableCash) {
  switch (action) {
    case "createTvSeries":
      createTvSeries(s, d, pay, availableCash);
      return true;
    case "renewTvSeries":
      renewTvSeries(s, d, pay, availableCash);
      return true;
    case "cancelTvSeries":
      cancelTvSeries(s, d);
      return true;
    case "reviveTvSeries":
      reviveTvSeries(s, d, pay, availableCash);
      return true;
    case "updateTvReleaseSettings":
      updateTvReleaseSettings(s, d, pay);
      return true;
    case "syndicateTvSeries":
      syndicateTvSeries(s, d, pay);
      return true;
    case "runTelevisionAwards":
      runTelevisionAwards(s);
      return true;
    case "linkTvSeries":
      linkTvSeries(s, d);
      return true;
    case "scheduleTvPremiere":
      scheduleTvPremiere(s, d, pay);
      return true;
    case "releaseTvSeason":
      releaseTvSeason(s, d, pay);
      return true;
    case "setTvAutoRelease":
      setTvAutoRelease(s, d);
      return true;
    case "beginTvRenewal":
      beginTvRenewal(s, d);
      return true;
    case "counterTvRenewal":
      counterTvRenewal(s, d);
      return true;
    default:
      return false;
  }
}
