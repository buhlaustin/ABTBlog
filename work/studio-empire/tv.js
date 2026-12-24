import { check, num, news, sum, roll, date, genres } from "./world.js";
const clamp = (x, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, x));
import { money } from "./currency.js";
import { CREATIVE_ROLES, recordShowCredit, recordFounderAward, presidentTalents } from "./career.js";
import { settlePresidentShowComp } from "./president-comp.js";
import { eventModifiers } from "./events.js";
import { realEstateBonuses } from "./realestate.js";
import { initIpPortfolio, ipDemandModifier, syncIpPortfolio } from "./ip.js";

// All 7 Television & Episodic Formats
export const TV_FORMATS = {
  "Limited Series": {
    id: "Limited Series",
    defaultEpisodes: 6,
    minEpisodes: 4,
    maxEpisodes: 10,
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
    minEpisodes: 6,
    maxEpisodes: 22,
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
    minEpisodes: 6,
    maxEpisodes: 26,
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
    minEpisodes: 6,
    maxEpisodes: 13,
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
    minEpisodes: 4,
    maxEpisodes: 12,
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
    minEpisodes: 6,
    maxEpisodes: 16,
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
    maxEpisodes: 3,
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
export const TV_PARTNERS = [
  "Prime Meridian Streaming",
  "Apex Network",
  "Starlight Cable",
  "GlobalStream",
  "Continental Broadcasting",
];

const RIVAL_TV_SHOWS = [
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
        variance,
    ),
    28,
    98,
  );
}

function buildSeason(s, show, d, seasonNumber) {
  const fmt = TV_FORMATS[show.format] || TV_FORMATS["Ongoing Series"];
  const episodes = num(d?.episodes ?? fmt.defaultEpisodes, fmt.minEpisodes, fmt.maxEpisodes);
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

  const partner =
    distribution === "Own Streaming"
      ? s.empire.service.name
      : String(d?.partner || "").trim() || TV_PARTNERS[0];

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
  };
  return season;
}

export function createTvSeries(s, d, pay, availableCash) {
  const tv = initTelevision(s);
  const rawTitle = String(d?.title || "").trim();
  check(rawTitle.length >= 2, "Enter a TV series title (at least 2 characters)");

  const format = TV_FORMATS[d?.format] ? d.format : "Ongoing Series";
  const genre = genres.includes(d?.genre) ? d.genre : "Drama";

  const id = "tv_" + tv.nextId++;
  const brandId =
    d?.brandId != null && d.brandId !== "" && s.brands?.[+d.brandId]
      ? +d.brandId
      : null;
  const universeId = d?.universeId || (brandId != null ? s.brands[brandId]?.universeId ?? null : null);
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
  };

  const s1 = buildSeason(s, show, d, 1);
  // Upfront greenlight deposit (15% of Season 1 budget)
  const deposit = Math.max(100, Math.round(s1.totalBudget * 0.15));
  check(
    s.rules?.unlimited || (availableCash ?? s.cash) >= deposit,
    "Insufficient cash for Season 1 greenlight deposit (" + money(deposit) + ")",
  );

  pay(s, null, "TV Greenlight · " + rawTitle + " S1", -deposit);
  s1.spent += deposit;
  show.totalCost += deposit;
  tv.totalCost += deposit;

  // Third-party upfront licensing fee on greenlight (40% of deal value upfront, rest during airing)
  if (s1.distribution === "Third-Party License" || s1.distribution === "Broadcast/Cable") {
    const upfrontLic = Math.round(s1.totalBudget * (s1.distribution === "Third-Party License" ? 0.55 : 0.45));
    pay(s, null, "TV License Upfront · " + rawTitle + " S1 (" + s1.partner + ")", upfrontLic);
    s1.revenue += upfrontLic;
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

export function renewTvSeries(s, d, pay, availableCash) {
  const tv = initTelevision(s);
  const show = getTvSeries(s, d?.seriesId);
  check(show, "TV series not found");
  check(show.status !== "Cancelled", "Cannot renew a cancelled series");
  const fmt = TV_FORMATS[show.format] || TV_FORMATS["Ongoing Series"];
  check(fmt.renewable, show.format + " cannot be renewed for additional seasons");

  const activeSeason = show.seasons.find((x) => !["Completed", "Cancelled"].includes(x.stage));
  check(!activeSeason, "Wait until the current season completes before starting renewal production");

  const prev = show.seasons[show.seasons.length - 1];
  const orderCount = num(d?.seasonsOrdered ?? 1, 1, 3);
  const nextNum = show.seasons.length + 1;
  const nextSeason = buildSeason(
    s,
    show,
    {
      episodes: d?.episodes ?? prev?.episodes,
      budgetPerEpisode: d?.budgetPerEpisode ?? prev?.budgetPerEpisode,
      releaseCadence: d?.releaseCadence ?? prev?.releaseCadence,
      distribution: d?.distribution ?? prev?.distribution,
      partner: d?.partner ?? prev?.partner,
      showrunnerId: d?.showrunnerId ?? prev?.showrunnerId,
      founderRoles: d?.founderRoles ?? prev?.founderRoles,
      writersRoomIds: d?.writersRoomIds ?? prev?.writersRoomIds,
      castIds: d?.castIds ?? prev?.castIds,
      guestIds: d?.guestIds ?? [],
    },
    nextNum,
  );

  const deposit = Math.max(100, Math.round(nextSeason.totalBudget * 0.15));
  check(
    s.rules?.unlimited || (availableCash ?? s.cash) >= deposit,
    "Insufficient cash for Season " + nextNum + " greenlight deposit (" + money(deposit) + ")",
  );

  pay(s, null, "TV Renewal · " + show.title + " S" + nextNum, -deposit);
  nextSeason.spent += deposit;
  show.totalCost += deposit;
  tv.totalCost += deposit;

  if (nextSeason.distribution === "Third-Party License" || nextSeason.distribution === "Broadcast/Cable") {
    const qualityMult = clamp((show.avgQuality || 70) / 68, 0.75, 1.45);
    const upfrontLic = Math.round(nextSeason.totalBudget * 0.58 * qualityMult);
    pay(s, null, "TV Renewal License · " + show.title + " S" + nextNum, upfrontLic);
    nextSeason.revenue += upfrontLic;
    show.totalRevenue += upfrontLic;
    tv.totalRevenue += upfrontLic;
  }

  show.multiSeasonOrder = Math.max(show.multiSeasonOrder || 1, show.seasons.length + orderCount);
  show.status = "In Production";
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
  const partner = String(d?.partner || "").trim() || TV_PARTNERS[4];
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
  const baseAudience =
    (1.8 + (season.quality || 68) / 22 + Math.min(4, season.budgetPerEpisode / 4500)) *
    ipMult *
    clamp(evFx.streamingMult || 1, 0.75, 1.35);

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

      // Strikes can pause Writers Room / Production on alternate weeks
      if (strikeDelay && (season.stage === "Writers Room" || season.stage === "Production")) {
        continue;
      }

      // Spread remaining 85% of season budget across production weeks (zero double-counting)
      const remainingBudget = Math.max(0, season.totalBudget - season.spent);
      if (season.stage === "Production" && remainingBudget > 0) {
        const weeklyCost = Math.min(
          remainingBudget,
          Math.max(50, Math.ceil(remainingBudget / Math.max(1, season.stageWeeksLeft))),
        );
        pay(s, null, "TV Production · " + show.title + " S" + season.seasonNumber, -weeklyCost, true);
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
          pay(s, null, "TV Production Wrap · " + show.title + " S" + season.seasonNumber, -residual, true);
          season.spent += residual;
          show.totalCost += residual;
          tv.totalCost += residual;
        }
        season.stage = "Post-Production";
        season.stageWeeksLeft = season.schedule.postWeeks;
      } else if (season.stage === "Post-Production") {
        season.quality = seasonQualityEstimate(s, show, season);
        season.stage = "Airing";
        season.premiereWeek = week;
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
    }
  }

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
    if (universeId != null && show.universeId !== universeId) continue;
    if (brandId != null && show.brandId !== brandId) continue;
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
        universeId: show.universeId,
        brandId: show.brandId,
      });
    }
  }
  return out.sort((a, b) => (a.releaseWeek || 0) - (b.releaseWeek || 0));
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
    case "syndicateTvSeries":
      syndicateTvSeries(s, d, pay);
      return true;
    case "runTelevisionAwards":
      runTelevisionAwards(s);
      return true;
    default:
      return false;
  }
}
