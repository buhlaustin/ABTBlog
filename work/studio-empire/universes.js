import { renderCacheActive, renderMemo } from "./render-cache.js";
import { check, clamp, name, news, num, sum } from "./world.js";
import {
  assertBrandTargetable,
  archiveBrand,
  deleteBrand,
  isDeletedBrand,
  renameBrand,
  restoreBrand,
} from "./franchises.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { rolledUniverseRecognition, syncIpPortfolio } from "./ip.js";
const optText = (v) => String(v ?? "").trim().slice(0, 240);

export const UNIVERSE_STATUSES = ["Active", "Concluded", "Retired"];
export const CROSSOVER_TYPES = ["None", "Ensemble", "Major", "Minor", "Shared"];
export const CROSSOVER_LABELS = {
  None: "Standalone / Standard",
  Ensemble: "Ensemble Crossover (Universe-level event, e.g. Avengers)",
  Major: "Major Crossover (Host franchise + major guest, e.g. Hulk in Ragnarok)",
  Minor: "Minor Crossover / Cameo (Host franchise + cameo, e.g. Stark in Hulk)",
  Shared: "Shared Crossover (Co-owned by all tagged franchises, e.g. Alien vs. Predator)",
};
export const CHARACTER_STATUSES = ["Active", "Retired", "Deceased", "Alternate"];
export const FYC_FOCUSES = [
  "General",
  "Best Picture",
  "Acting",
  "Directing & Writing",
  "Craft & Technical",
  "Audience Choice",
];

export const primaryBrandOf = (f) => {
  if (!f) return null;
  if (f.primaryBrand != null) return f.primaryBrand;
  return Array.isArray(f.brands) && f.brands.length ? f.brands[0] : null;
};

export const participatingBrandsOf = (f) => {
  if (!f) return [];
  const primary = primaryBrandOf(f);
  const list = Array.isArray(f.participatingBrands)
    ? f.participatingBrands
    : Array.isArray(f.brands)
      ? f.brands.slice(1)
      : [];
  return [...new Set(list.filter((id) => id != null && id !== primary))];
};

export function syncFilmBrands(f) {
  if (!f) return;
  const primary =
    f.primaryBrand != null
      ? f.primaryBrand
      : Array.isArray(f.brands) && f.brands.length
        ? f.brands[0]
        : null;
  f.primaryBrand = primary;
  const extras = Array.isArray(f.participatingBrands)
    ? f.participatingBrands
    : Array.isArray(f.brands)
      ? f.brands.slice(1)
      : [];
  const uniqueExtras = [
    ...new Set(extras.filter((id) => id != null && id !== primary)),
  ];
  f.participatingBrands = uniqueExtras;
  f.brands = primary != null ? [primary, ...uniqueExtras] : [];
}

export function initUniverses(s) {
  if (!s) return s;
  if (!Array.isArray(s.universes)) s.universes = [];
  for (const u of s.universes) {
    u.status ??= "Active";
    u.recognition ??= 10;
    u.momentum ??= 0;
    u.fatigue ??= 0;
    u.continuity ??= 100;
    u.rebootCount ??= 0;
    if (!Array.isArray(u.sagas)) u.sagas = [];
    if (!Array.isArray(u.phases)) u.phases = [];
    for (const sg of u.sagas) {
      sg.status ??= "Active";
      if (!Array.isArray(sg.phases)) sg.phases = [];
      for (const ph of sg.phases) ph.status ??= "Planned";
    }
    for (const ph of u.phases) ph.status ??= "Planned";
  }
  for (const b of s.brands || []) {
    if (b.universe === undefined) b.universe = null;
    if (b.hiatus === undefined) b.hiatus = false;
    if (b.hiatusSince === undefined) b.hiatusSince = null;
    if (b.rebootCount === undefined) b.rebootCount = 0;
    if (b.deleted === undefined) b.deleted = false;
    if (b.archived === undefined) b.archived = false;
  }
  for (const f of s.films || []) {
    if (f.primaryBrand === undefined) {
      f.primaryBrand = Array.isArray(f.brands) && f.brands.length ? f.brands[0] : null;
    }
    if (!Array.isArray(f.participatingBrands)) {
      f.participatingBrands =
        Array.isArray(f.brands) && f.brands.length > 1
          ? f.brands.slice(1).filter((id) => id !== f.primaryBrand)
          : [];
    }
    syncFilmBrands(f);
    if (f.universe === undefined) f.universe = null;
    if (f.sagaId === undefined) f.sagaId = null;
    if (f.phaseId === undefined) f.phaseId = null;
    if (!CROSSOVER_TYPES.includes(f.crossoverType)) {
      f.crossoverType = f.kind === "Crossover" ? "Ensemble" : "None";
    }
    if (!Array.isArray(f.postCredits)) f.postCredits = [];
  }
  for (const r of s.plans || []) {
    if (!Array.isArray(r.participatingBrands)) r.participatingBrands = [];
    if (r.universe === undefined) r.universe = null;
    if (r.sagaId === undefined) r.sagaId = null;
    if (r.phaseId === undefined) r.phaseId = null;
    if (r.secret === undefined) r.secret = false;
  }
  for (const c of s.characters || []) {
    if (c.primaryActor === undefined) c.primaryActor = null;
    if (!Array.isArray(c.recastHistory)) c.recastHistory = [];
    if (c.variantOf === undefined) c.variantOf = null;
    if (c.variantLabel === undefined) c.variantLabel = "";
  }
  return s;
}

export const getUniverse = (s, id) =>
  id == null || id === ""
    ? null
    : (s.universes || []).find((u) => u.id === +id) || null;

export const getSaga = (u, sagaId) =>
  !u || sagaId == null || sagaId === ""
    ? null
    : (u.sagas || []).find((sg) => sg.id === +sagaId) || null;

export function getPhase(u, phaseId) {
  if (!u || phaseId == null || phaseId === "") return null;
  const pid = +phaseId;
  for (const sg of u.sagas || []) {
    const ph = (sg.phases || []).find((p) => p.id === pid);
    if (ph) return { phase: ph, saga: sg };
  }
  const direct = (u.phases || []).find((p) => p.id === pid);
  if (direct) return { phase: direct, saga: null };
  return null;
}

export function allPhases(u) {
  if (!u) return [];
  const out = [];
  for (const sg of u.sagas || []) {
    for (const ph of sg.phases || []) out.push({ phase: ph, saga: sg });
  }
  for (const ph of u.phases || []) out.push({ phase: ph, saga: null });
  return out;
}

export function filmUniverse(s, f) {
  if (!f) return null;
  if (f.universe != null) return f.universe;
  const pb = primaryBrandOf(f);
  if (pb != null && s.brands[pb]?.universe != null) return s.brands[pb].universe;
  return null;
}

export function planUniverse(s, r) {
  if (!r) return null;
  if (r.universe != null) return r.universe;
  if (r.brand != null && s.brands[r.brand]?.universe != null)
    return s.brands[r.brand].universe;
  return null;
}

export function characterUniverse(s, c) {
  if (!c) return null;
  if (c.brand != null && s.brands[c.brand]?.universe != null)
    return s.brands[c.brand].universe;
  return c.universe ?? null;
}

export const universeBrands = (s, universeId) =>
  (s.brands || []).filter((b) => b.universe === +universeId && !isDeletedBrand(b));

export function universeFilms(s, universeId) {
  const uid = +universeId;
  const seen = new Set();
  const out = [];
  for (const f of s.films || []) {
    if (f.stage === "Cancelled") continue;
    if (filmUniverse(s, f) === uid && !seen.has(f.id)) {
      seen.add(f.id);
      out.push(f);
    }
  }
  return out;
}

export function universePlans(s, universeId) {
  const uid = +universeId;
  return (s.plans || []).filter((r) => planUniverse(s, r) === uid);
}

export function universeCharacters(s, universeId) {
  const uid = +universeId;
  return (s.characters || []).filter((c) => characterUniverse(s, c) === uid);
}

function filmMarketingSpend(f) {
  return (
    (f.adsPaid ?? f.ads ?? 0) +
    sum(f.spots || [], (x) => x.paid ?? x.cost ?? 0) +
    (f.fycSpend || 0)
  );
}

function isFilmLicensingLabel(label) {
  return (
    label.includes("royalties") ||
    label === "Catalogue residuals" ||
    label.includes("streaming · ") ||
    label.includes("Digital rental · ") ||
    label.includes("Digital purchase · ") ||
    label.includes("Physical media · ") ||
    label.includes("International · ") ||
    label.includes("Merchandise · ") ||
    label.includes("Airline & hotel · ")
  );
}

function filmLicensingRevenue(s, f) {
  if (renderCacheActive()) {
    const byFilm = renderMemo("universes:filmLicensingById", () => {
      const map = new Map();
      const ledger = s.ledger || [];
      for (let i = 0; i < ledger.length; i++) {
        const row = ledger[i];
        const amt = row[2];
        const id = row[3];
        if (id == null || !(amt > 0)) continue;
        const label = String(row[1] || "");
        if (!isFilmLicensingLabel(label)) continue;
        map.set(id, (map.get(id) || 0) + amt);
      }
      return map;
    });
    return byFilm.get(f.id) || 0;
  }
  let total = 0;
  for (const row of s.ledger || []) {
    if (row[3] !== f.id || row[2] <= 0) continue;
    const label = String(row[1] || "");
    if (isFilmLicensingLabel(label)) {
      total += row[2];
    }
  }
  return total;
}

function aggregateFilms(s, films) {
  const domestic = sum(films, (f) => f.dom || 0);
  const international = sum(films, (f) => f.int || 0);
  const worldwide = domestic + international;
  const revenue = sum(films, (f) => f.revenue || 0);
  const totalSpend = sum(films, (f) => f.cost || 0);
  const marketingSpend = sum(films, filmMarketingSpend);
  const productionSpend = Math.max(0, totalSpend - marketingSpend);
  const profit = revenue - totalSpend;
  const licensingRevenue = sum(films, (f) => filmLicensingRevenue(s, f));
  const released = films.filter((f) => f.release != null && f.release <= s.week);
  const upcoming = films.filter(
    (f) =>
      f.stage !== "Cancelled" &&
      (f.release == null || f.release > s.week),
  );
  const audienceSatisfaction = released.length
    ? Math.round(
        sum(released, (f) => f.audienceScore || 0) / released.length,
      )
    : null;
  const awards = sum(films, (f) => f.honors || 0);
  const nominations = sum(films, (f) => f.nods || 0);
  return {
    films,
    released,
    upcoming,
    domestic,
    international,
    worldwide,
    revenue,
    totalSpend,
    productionSpend,
    marketingSpend,
    profit,
    licensingRevenue,
    audienceSatisfaction,
    awards,
    nominations,
    releasedCount: released.length,
    upcomingCount: upcoming.length,
  };
}

// Linked TV series aggregated separately from film financials (no double-counting).
function aggregateTv(s, shows) {
  const awards = s.television?.awards || [];
  const ids = new Set(shows.map((x) => x.id));
  let seasons = 0;
  let revenue = 0;
  let viewers = 0;
  let viewerSeasons = 0;
  let qualitySum = 0;
  let qualityCount = 0;
  let wins = 0;
  let noms = 0;
  let libraryValue = 0;
  for (const show of shows) {
    revenue += show.totalRevenue || 0;
    for (const season of show.seasons || []) {
      if (season.stage === "Cancelled") continue;
      seasons += 1;
      if (season.stage === "Completed") {
        libraryValue += Math.round((season.revenue || season.totalBudget * 0.6) * 0.25);
      }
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
  return {
    tvSeries: shows,
    tvSeriesCount: shows.length,
    tvSeasons: seasons,
    tvRevenue: Math.round(revenue),
    tvAvgViewership: viewerSeasons ? Number((viewers / viewerSeasons).toFixed(2)) : 0,
    tvAvgQuality: qualityCount ? Math.round(qualitySum / qualityCount) : null,
    tvAwards: wins,
    tvNominations: noms,
    tvLibraryValue: libraryValue,
  };
}

function tvBrandOf(s, show) {
  if (!show || show.brandId == null || show.brandId === "") return null;
  const id = Number(show.brandId);
  return Number.isInteger(id) && s.brands?.[id] ? id : null;
}

function tvUniverseOf(s, show) {
  if (!show) return null;
  const b = tvBrandOf(s, show);
  if (b != null && s.brands[b].universe != null && getUniverse(s, s.brands[b].universe)) {
    return +s.brands[b].universe;
  }
  if (show.universeId == null || show.universeId === "") return null;
  const uid = Number(show.universeId);
  return Number.isInteger(uid) && getUniverse(s, uid) ? uid : null;
}

export function franchiseTvSeries(s, brandId) {
  const id = +brandId;
  const list = s.television?.series;
  if (!Array.isArray(list)) return [];
  return list.filter((show) => tvBrandOf(s, show) === id);
}

export function universeTvSeries(s, universeId) {
  const uid = +universeId;
  const list = s.television?.series;
  if (!Array.isArray(list)) return [];
  return list.filter((show) => tvUniverseOf(s, show) === uid);
}

// Films listed under a franchise:
// - Always includes films where brandId is the primary/host franchise.
// - Includes Shared Crossovers (e.g. Alien vs. Predator) where brandId is a participating co-owner.
// - NEVER clutters a standalone franchise's list with Ensemble, Major, or Minor guest crossovers.
export function franchiseListedFilms(s, brandId) {
  const id = +brandId;
  return (s.films || []).filter((f) => {
    if (f.stage === "Cancelled") return false;
    if (primaryBrandOf(f) === id) return true;
    return f.crossoverType === "Shared" && participatingBrandsOf(f).includes(id);
  });
}

// Franchise-level totals credit primary films (+ Shared co-owned crossovers in listed films).
// Non-shared participating crossover appearances are kept separate and never clutter the franchise film list.
export function franchiseStats(s, brandId) {
  const id = +brandId;
  const listedFilms = franchiseListedFilms(s, id);
  const crossoverAppearances = (s.films || []).filter(
    (f) =>
      f.stage !== "Cancelled" &&
      f.crossoverType !== "Shared" &&
      participatingBrandsOf(f).includes(id),
  );
  const tv = aggregateTv(s, franchiseTvSeries(s, id));
  return {
    ...aggregateFilms(s, listedFilms),
    crossoverAppearances,
    ...tv,
    crossMediaAwards: sum(listedFilms, (f) => f.honors || 0) + tv.tvAwards,
  };
}

// Universe-level totals aggregate each unique film in the universe exactly once.
export function universeStats(s, universeId) {
  const u = getUniverse(s, universeId);
  const films = universeFilms(s, universeId);
  const agg = aggregateFilms(s, films);
  const brands = universeBrands(s, universeId);
  const chars = universeCharacters(s, universeId);
  const activeCharacters = chars.filter((c) => c.status === "Active");
  const talentSet = new Set();
  for (const f of films) {
    if (f.writer != null) talentSet.add(f.writer);
    for (const id of f.cast || []) if (id != null) talentSet.add(id);
  }
  for (const a of s.agreements || []) {
    if (a.status === "Active" && a.universe === +universeId)
      talentSet.add(a.person);
  }
  return {
    ...agg,
    recognition: rolledUniverseRecognition(s, universeId),
    momentum: u?.momentum ?? 0,
    fatigue: u?.fatigue ?? 0,
    continuity: u?.continuity ?? 100,
    franchisesCount: brands.length,
    activeCharactersCount: activeCharacters.length,
    activeTalentCount: talentSet.size,
    ...aggregateTv(s, universeTvSeries(s, universeId)),
  };
}

export function studioFinancialSummary(s) {
  const nonCancelled = (s.films || []).filter((f) => f.stage !== "Cancelled");
  return aggregateFilms(s, nonCancelled);
}

// Universe + crossover modifier for box office power (capped; never guarantees a hit).
export function universePowerModifier(s, f) {
  const uid = filmUniverse(s, f);
  const u = getUniverse(s, uid);
  let mod = 0;
  if (u && u.status !== "Retired") {
    mod += clamp(u.recognition, 0, 100) * 0.0014; // up to +0.14
    mod += clamp(u.momentum, -40, 60) * 0.0015; // -0.06 to +0.09
    if (u.fatigue > 40) {
      mod -= Math.min(0.2, (u.fatigue - 40) * 0.0035);
    }
  }
  // Crossover anticipation bonus from established characters across 2+ franchises
  const participating = participatingBrandsOf(f);
  const cType = CROSSOVER_TYPES.includes(f.crossoverType)
    ? f.crossoverType
    : f.kind === "Crossover"
      ? "Ensemble"
      : "None";
  if (cType !== "None" || f.kind === "Crossover" || participating.length > 0) {
    const guestRec = sum(participating, (bid) => s.brands?.[bid]?.recognition || 25);
    const guestCount = participating.length;
    if (cType === "Ensemble") {
      mod += Math.min(0.18, 0.05 + guestCount * 0.03 + guestRec * 0.0005);
    } else if (cType === "Shared") {
      mod += Math.min(0.14, 0.04 + guestCount * 0.035 + guestRec * 0.0004);
    } else if (cType === "Major") {
      mod += Math.min(0.12, 0.035 + guestCount * 0.025 + guestRec * 0.00035);
    } else if (cType === "Minor") {
      mod += Math.min(0.05, 0.02 + Math.min(2, guestCount) * 0.015);
    }
  }
  if (f.kind === "Crossover" || participating.length > 0) {
    const plan = (s.plans || []).find((r) => r.film === f.id);
    const involvedCharIds = new Set();
    for (const m of f.castMeta || []) {
      if (m?.characterId != null) involvedCharIds.add(m.characterId);
    }
    if (plan) {
      for (const c of s.characters || []) {
        if (c.parts?.some((p) => p.plan === plan.id && !p.cancelled))
          involvedCharIds.add(c.id);
      }
    }
    const establishedPop = sum(
      [...involvedCharIds],
      (cid) => {
        const c = (s.characters || []).find((x) => x.id === cid);
        return c && c.status !== "Deceased" ? Math.min(35, c.pop || 0) : 0;
      },
    );
    const precedingHits =
      u != null
        ? universeFilms(s, u.id).filter(
            (x) =>
              x !== f &&
              x.release != null &&
              x.release < s.week &&
              (x.audienceScore || 0) >= 70,
          ).length
        : 0;
    const crossBoost = Math.min(
      0.16,
      establishedPop * 0.0012 + Math.min(4, precedingHits) * 0.02,
    );
    mod += crossBoost;
  }
  // Quality gate: low-quality films cannot ride universe affiliation to a guaranteed hit.
  const q = f.quality ?? 60;
  if (q < 45 && mod > 0) mod *= 0.25;
  return Math.max(-0.22, Math.min(0.26, mod));
}

export function updateUniverseOnRelease(s, f) {
  const uid = filmUniverse(s, f);
  const u = getUniverse(s, uid);
  if (!u) return;
  const recentUniverseReleases = universeFilms(s, uid).filter(
    (x) =>
      x !== f &&
      x.release != null &&
      x.release <= s.week &&
      s.week - x.release < 52,
  ).length;
  const score = f.audienceScore ?? 55;
  const grossTotal = (f.dom || 0) + (f.int || 0);
  // Good films boost universe recognition & momentum; poor films have a smaller spillover on universe
  // (primary franchise takes the main hit in engine.js updateBrands).
  if (score >= 65) {
    u.recognition = clamp(
      u.recognition + Math.min(12, 4 + Math.sqrt(grossTotal) / 18),
    );
    u.momentum = Math.max(-40, Math.min(100, (u.momentum || 0) + Math.round((score - 60) * 0.45)));
    // Boost anticipation on upcoming universe films
    for (const other of universeFilms(s, uid)) {
      if (other !== f && (other.release == null || other.release > s.week)) {
        other.anticipation = clamp((other.anticipation || 0) + Math.round((score - 62) * 0.22));
      }
    }
  } else if (score < 55) {
    // Smaller spillover penalty on universe (primary brand takes the brunt)
    const spillover = Math.round((55 - score) * 0.25);
    u.momentum = Math.max(-40, Math.min(100, (u.momentum || 0) - spillover));
    u.recognition = clamp(u.recognition - Math.round(spillover * 0.3));
  }
  // Excessive releases across franchises in a single year create universe-wide fatigue
  const overload = Math.max(0, recentUniverseReleases - 2);
  const fatigueDelta =
    overload * 10 + (score < 55 ? Math.round((55 - score) * 0.25) : 0);
  u.fatigue = clamp((u.fatigue || 0) + fatigueDelta);
  u.lastReleaseWeek = s.week;
}

export function universeRecoveryTick(s) {
  // Franchise hiatus recovery every 4 weeks; regular quarterly recovery stays in engine.js
  if (s.week % 4 === 0) {
    for (const b of s.brands || []) {
      if (b.hiatus) {
        b.fatigue = Math.max(0, (b.fatigue || 0) - 6);
        b.confidence = clamp((b.confidence ?? 50) + 1);
      }
    }
  }
  // Universe fatigue recovery every 13 weeks (faster during hiatus >= 26 weeks)
  if (s.week % 13 === 0) {
    for (const u of s.universes || []) {
      const gap =
        u.lastReleaseWeek != null ? s.week - u.lastReleaseWeek : 999;
      const recovery = gap >= 26 ? 8 : 3;
      u.fatigue = Math.max(0, (u.fatigue || 0) - recovery);
    }
  }
}

export function applyPostCredits(s, f) {
  if (!Array.isArray(f.postCredits) || !f.postCredits.length) return;
  const qualityFactor = Math.max(0.4, (f.audienceScore ?? 60) / 70);
  for (const pc of f.postCredits) {
    if (pc.applied) continue;
    pc.applied = true;
    const boost = Math.round(9 * qualityFactor);
    if (pc.teaseType === "film") {
      const target = (s.films || []).find((x) => x.id === +pc.targetId);
      if (target && (target.release == null || target.release > s.week)) {
        target.anticipation = clamp((target.anticipation || 0) + boost);
        target.buzz = clamp((target.buzz || 0) + Math.round(boost * 0.8));
        news(
          s,
          f.title +
            " post-credits scene teases " +
            target.title +
            " (+" +
            boost +
            " anticipation)",
        );
      }
    } else if (pc.teaseType === "plan") {
      const target = (s.plans || []).find((x) => x.id === +pc.targetId);
      if (target && !target.closed) {
        target.buzz = clamp((target.buzz || 0) + boost + 2);
        news(
          s,
          f.title +
            " post-credits scene teases " +
            target.title +
            " (+" +
            (boost + 2) +
            " buzz)",
        );
      }
    } else if (pc.teaseType === "character") {
      const target = (s.characters || []).find((x) => x.id === +pc.targetId);
      if (target) {
        target.pop = clamp((target.pop || 0) + Math.max(3, Math.round(boost * 0.6)));
        news(
          s,
          f.title +
            " post-credits scene introduces " +
            target.name,
        );
      }
    } else if (pc.teaseType === "phase") {
      for (const u of s.universes || []) {
        const found = getPhase(u, pc.targetId);
        if (found) {
          for (const r of s.plans || []) {
            if (!r.closed && r.phaseId === found.phase.id) {
              r.buzz = clamp((r.buzz || 0) + Math.max(4, Math.round(boost * 0.7)));
            }
          }
          u.momentum = Math.max(-40, Math.min(100, (u.momentum || 0) + 3));
          news(
            s,
            f.title +
              " post-credits scene sets up " +
              found.phase.title +
              " in " +
              u.title,
          );
          break;
        }
      }
    }
  }
}

export function evaluateCastingReception(s, f, recastChar = null) {
  if (!f?.cast?.length) return null;
  const actors = f.cast.slice(1).map((id) => s.people[id]).filter(Boolean);
  if (!actors.length) return null;
  const avgPop = sum(actors, (p) => p.pop || 0) / actors.length;
  const avgSkill = sum(actors, (p) => p.skill || 0) / actors.length;
  const genreMatch = actors.filter(
    (p) => p.genre === f.genre || p.secondary === f.genre,
  ).length;
  let score = avgPop * 0.45 + avgSkill * 0.4 + (genreMatch / actors.length) * 20;
  let controversy = false;
  if (recastChar && (recastChar.pop || 0) >= 45) {
    score -= Math.min(30, recastChar.pop * 0.35);
    controversy = score < 58;
  }
  const sentiment = controversy
    ? "Controversy"
    : score >= 72
      ? "Acclaimed"
      : score >= 52
        ? "Warm"
        : "Mixed";
  const buzzDelta =
    sentiment === "Acclaimed"
      ? 9
      : sentiment === "Warm"
        ? 4
        : sentiment === "Controversy"
          ? -5
          : 1;
  const confDelta =
    sentiment === "Acclaimed"
      ? 6
      : sentiment === "Warm"
        ? 2
        : sentiment === "Controversy"
          ? -8
          : 0;
  f.castingReception = {
    sentiment,
    score: clamp(Math.round(score)),
    week: s.week,
    note:
      sentiment === "Controversy"
        ? "Fans divided over recasting " + (recastChar?.name || "key role")
        : sentiment === "Acclaimed"
          ? "Inspired casting sparks strong fan buzz"
          : sentiment === "Warm"
            ? "Solid fan reception to the cast announcement"
            : "Muted initial fan reaction to casting",
  };
  f.buzz = clamp((f.buzz || 0) + buzzDelta);
  f.confidence = clamp((f.confidence ?? 50) + confDelta);
  news(s, f.title + " casting reception · " + sentiment + " (" + f.castingReception.note + ")");
  return f.castingReception;
}

export function universeAction(s, f, a, d, pay) {
  initUniverses(s);
  switch (a) {
    case "createUniverse": {
      const title = name(d.title);
      check(title, "Enter a shared universe name");
      const u = {
        id: ++s.seq,
        title,
        description: optText(d.description),
        status: "Active",
        recognition: 10,
        momentum: 0,
        fatigue: 0,
        continuity: 100,
        rebootCount: 0,
        lastReleaseWeek: null,
        createdWeek: s.week,
        sagas: [],
        phases: [],
      };
      s.universes.push(u);
      news(s, s.studio + " establishes shared universe: " + u.title);
      return true;
    }
    case "editUniverse": {
      const u = getUniverse(s, d.id);
      check(u, "Select a shared universe");
      if (d.title) u.title = name(d.title);
      if (d.description != null) u.description = optText(d.description);
      return true;
    }
    case "setUniverseStatus": {
      const u = getUniverse(s, d.id);
      check(u && UNIVERSE_STATUSES.includes(d.status), "Choose a valid status");
      u.status = d.status;
      news(s, u.title + " status set to " + u.status);
      return true;
    }
    case "rebootUniverse": {
      const u = getUniverse(s, d.id);
      check(u, "Select a shared universe");
      u.recognition = clamp(Math.round((u.recognition || 0) * 0.72));
      u.fatigue = 0;
      u.continuity = 100;
      u.momentum = 12;
      u.status = "Active";
      u.rebootCount = (u.rebootCount || 0) + 1;
      for (const b of universeBrands(s, u.id)) {
        b.fatigue = Math.round((b.fatigue || 0) * 0.25);
        b.consistency = 100;
      }
      news(
        s,
        s.studio +
          " reboots " +
          u.title +
          " (continuity reset; " +
          u.recognition +
          " recognition retained)",
      );
      return true;
    }
    case "assignBrandUniverse": {
      const b = s.brands[+d.brand];
      check(b, "Select a valid franchise");
      check(!b.deleted, "That franchise was deleted. Choose another franchise.");
      if (d.universe === "" || d.universe == null) {
        b.universe = null;
      } else {
        const u = getUniverse(s, d.universe);
        check(u, "Select a valid shared universe");
        b.universe = u.id;
      }
      return true;
    }
    case "createBrandInUniverse": {
      const u = getUniverse(s, d.universe);
      check(u, "Select a shared universe");
      const b = {
        id: s.brands.length,
        title: name(d.title),
        description: optText(d.description),
        characters: optText(d.characters),
        canon: optText(d.canon),
        confidence: 50,
        recognition: Math.min(25, Math.round((u.recognition || 0) * 0.25)),
        loyalty: 0,
        fatigue: 0,
        universe: u.id,
        hiatus: false,
        hiatusSince: null,
        rebootCount: 0,
      };
      s.brands.push(b);
      news(s, b.title + " franchise launched inside " + u.title);
      return true;
    }
    case "setFilmCrossover": {
      const film = s.films.find((x) => x.id === +(d.film ?? d.id));
      check(film, "Select a valid film");
      const cType = CROSSOVER_TYPES.includes(d.crossoverType) ? d.crossoverType : "None";
      film.crossoverType = cType;
      const prevPrimary = film.primaryBrand ?? null;
      const prevParts = [...(film.participatingBrands || [])];
      if (d.universe !== undefined) {
        const uid = d.universe === "" || d.universe == null ? null : +d.universe;
        check(uid == null || getUniverse(s, uid), "Select a valid shared universe");
        film.universe = uid;
      }
      if (d.primaryBrand !== undefined) {
        const pb = d.primaryBrand === "" || d.primaryBrand == null ? null : +d.primaryBrand;
        check(pb == null || s.brands[pb], "Select a valid primary franchise");
        if (pb != null) assertBrandTargetable(s, pb, { current: prevPrimary });
        film.primaryBrand = pb;
      }
      if (d.participatingBrands !== undefined) {
        const raw = Array.isArray(d.participatingBrands)
          ? d.participatingBrands
          : String(d.participatingBrands || "")
              .split(",")
              .map((v) => v.trim())
              .filter(Boolean);
        film.participatingBrands = raw
          .map((v) => +v)
          .filter((id) => Number.isFinite(id) && s.brands[id] && id !== film.primaryBrand);
        for (const id of film.participatingBrands)
          if (!prevParts.includes(id)) assertBrandTargetable(s, id);
      } else if (d.guestBrand !== undefined && d.guestBrand !== "") {
        const gid = +d.guestBrand;
        if (s.brands[gid] && gid !== film.primaryBrand) {
          if (!prevParts.includes(gid)) assertBrandTargetable(s, gid);
          film.participatingBrands = [...new Set([...(film.participatingBrands || []), gid])];
        }
      }
      if (cType === "None") {
        film.participatingBrands = [];
      } else {
        film.kind = "Crossover";
      }
      syncFilmBrands(film);
      news(
        s,
        film.title +
          " updated: " +
          (cType === "None" ? "Standard release" : cType + " Crossover") +
          (film.universe != null && getUniverse(s, film.universe)
            ? " in " + getUniverse(s, film.universe).title
            : ""),
      );
      return true;
    }
    case "assignFilmUniverse": {
      const film = s.films.find((x) => x.id === +d.film) || f;
      check(film, "Select a valid film");
      if (d.universe === "" || d.universe == null) {
        film.universe = null;
        film.sagaId = null;
        film.phaseId = null;
      } else {
        const u = getUniverse(s, d.universe);
        check(u, "Select a valid shared universe");
        film.universe = u.id;
        film.sagaId = d.sagaId !== "" && d.sagaId != null ? +d.sagaId : null;
        film.phaseId = d.phaseId !== "" && d.phaseId != null ? +d.phaseId : null;
      }
      const plan = s.plans.find((r) => r.film === film.id);
      if (plan) {
        plan.universe = film.universe;
        plan.sagaId = film.sagaId;
        plan.phaseId = film.phaseId;
      }
      return true;
    }
    case "createSaga": {
      const u = getUniverse(s, d.universe);
      check(u, "Select a shared universe");
      const title = name(d.title);
      check(title, "Enter a saga title");
      u.sagas.push({
        id: ++s.seq,
        title,
        description: optText(d.description),
        status: "Active",
        concludedWeek: null,
        phases: [],
      });
      return true;
    }
    case "editSaga": {
      const u = getUniverse(s, d.universe);
      const sg = getSaga(u, d.saga);
      check(sg, "Select a valid saga");
      if (d.title) sg.title = name(d.title);
      if (d.description != null) sg.description = optText(d.description);
      return true;
    }
    case "reorderSaga": {
      const u = getUniverse(s, d.universe);
      check(u, "Select a shared universe");
      const idx = u.sagas.findIndex((sg) => sg.id === +d.saga);
      const next = idx + (d.dir === "up" ? -1 : 1);
      check(idx >= 0 && next >= 0 && next < u.sagas.length, "Cannot reorder");
      const [item] = u.sagas.splice(idx, 1);
      u.sagas.splice(next, 0, item);
      return true;
    }
    case "concludeSaga": {
      const u = getUniverse(s, d.universe);
      const sg = getSaga(u, d.saga);
      check(sg && sg.status !== "Concluded", "Saga already concluded");
      sg.status = "Concluded";
      sg.concludedWeek = s.week;
      for (const ph of sg.phases || []) ph.status = "Concluded";
      // Universe continues active, with a small prestige/momentum bump for sticking the landing
      u.momentum = Math.max(-40, Math.min(100, (u.momentum || 0) + 6));
      u.recognition = clamp((u.recognition || 0) + 3);
      news(
        s,
        s.studio +
          " formally concludes " +
          sg.title +
          " as " +
          u.title +
          " enters its next era",
      );
      return true;
    }
    case "createPhase": {
      const u = getUniverse(s, d.universe);
      check(u, "Select a shared universe");
      const title = name(d.title);
      check(title, "Enter a phase title");
      const ph = {
        id: ++s.seq,
        title,
        description: optText(d.description),
        status: "Planned",
        announcedWeek: null,
      };
      if (d.saga !== "" && d.saga != null) {
        const sg = getSaga(u, d.saga);
        check(sg, "Select a valid saga");
        sg.phases.push(ph);
      } else {
        u.phases.push(ph);
      }
      return true;
    }
    case "editPhase": {
      const u = getUniverse(s, d.universe);
      const found = getPhase(u, d.phase);
      check(found, "Select a valid phase");
      if (d.title) found.phase.title = name(d.title);
      if (d.description != null) found.phase.description = optText(d.description);
      return true;
    }
    case "reorderPhase": {
      const u = getUniverse(s, d.universe);
      const found = getPhase(u, d.phase);
      check(found, "Select a valid phase");
      const list = found.saga ? found.saga.phases : u.phases;
      const idx = list.findIndex((p) => p.id === found.phase.id);
      const next = idx + (d.dir === "up" ? -1 : 1);
      check(idx >= 0 && next >= 0 && next < list.length, "Cannot reorder");
      const [item] = list.splice(idx, 1);
      list.splice(next, 0, item);
      return true;
    }
    case "moveToPhase": {
      const targetType = d.targetType || "plan";
      const uid = d.universe !== "" && d.universe != null ? +d.universe : null;
      const u = uid != null ? getUniverse(s, uid) : null;
      const pid = d.phaseId !== "" && d.phaseId != null ? +d.phaseId : null;
      let sid = d.sagaId !== "" && d.sagaId != null ? +d.sagaId : null;
      if (u && pid != null) {
        const found = getPhase(u, pid);
        check(found, "Select a valid phase");
        sid = found.saga?.id ?? null;
      }
      if (targetType === "plan") {
        const plan = s.plans.find((r) => r.id === +d.targetId);
        check(plan, "Select a roadmap entry");
        plan.universe = uid;
        plan.sagaId = sid;
        plan.phaseId = pid;
        if (plan.film) {
          const linked = s.films.find((x) => x.id === plan.film);
          if (linked) {
            linked.universe = uid;
            linked.sagaId = sid;
            linked.phaseId = pid;
          }
        }
      } else {
        const film = s.films.find((x) => x.id === +d.targetId);
        check(film, "Select a film");
        film.universe = uid;
        film.sagaId = sid;
        film.phaseId = pid;
        const plan = s.plans.find((r) => r.film === film.id);
        if (plan) {
          plan.universe = uid;
          plan.sagaId = sid;
          plan.phaseId = pid;
        }
      }
      return true;
    }
    case "announcePhase": {
      const u = getUniverse(s, d.universe);
      const found = getPhase(u, d.phaseId);
      check(u && found, "Select a valid phase to announce");
      found.phase.status = "Announced";
      found.phase.announcedWeek = s.week;
      const phasePlans = s.plans.filter(
        (r) => !r.closed && r.phaseId === found.phase.id,
      );
      for (const r of phasePlans) {
        const wasSecret = !!r.secret;
        r.public = true;
        r.secret = false;
        r.status = r.film ? "Active" : "Announced";
        if (wasSecret) r.buzz = clamp((r.buzz || 0) + 12);
        const linked = r.film ? s.films.find((x) => x.id === r.film) : null;
        if (linked) linked.announced = r.due;
      }
      news(
        s,
        s.studio +
          " announces " +
          u.title +
          " · " +
          found.phase.title +
          " (" +
          phasePlans.length +
          " titles)",
      );
      return true;
    }
    case "franchiseHiatus": {
      const b = s.brands[+d.brand];
      check(b, "Select a valid franchise");
      check(!b.deleted, "That franchise was deleted.");
      const active = d.active === true || d.active === "true" || d.active === "1";
      b.hiatus = active;
      b.hiatusSince = active ? s.week : null;
      news(
        s,
        b.title + (active ? " enters hiatus to restore audience interest" : " returns from hiatus"),
      );
      return true;
    }
    case "rebootFranchise": {
      const b = s.brands[+d.brand];
      check(b, "Select a valid franchise");
      check(!b.deleted, "That franchise was deleted.");
      b.recognition = clamp(Math.round((b.recognition || 0) * 0.72));
      b.fatigue = 0;
      b.consistency = 100;
      b.hiatus = false;
      b.hiatusSince = null;
      b.rebootCount = (b.rebootCount || 0) + 1;
      news(
        s,
        s.studio +
          " reboots " +
          b.title +
          " (fatigue cleared; " +
          b.recognition +
          " recognition retained)",
      );
      return true;
    }
    case "recastCharacter": {
      const c = s.characters.find((x) => x.id === +d.id);
      const actor = s.people[+d.actor];
      check(c && actor && actor.role === "Actor", "Choose a character and actor");
      const prevActor = c.primaryActor;
      c.primaryActor = actor.id;
      const film = d.filmId ? s.films.find((x) => x.id === +d.filmId) : null;
      let reception = null;
      if (film) {
        reception = evaluateCastingReception(s, film, c);
      } else if ((c.pop || 0) >= 45 && prevActor != null && prevActor !== actor.id) {
        s.trust = clamp(s.trust - Math.ceil(c.pop / 16));
      }
      c.recastHistory.push({
        week: s.week,
        fromActor: prevActor,
        toActor: actor.id,
        filmId: film?.id ?? null,
        note: optText(d.note),
        reception: reception?.sentiment ?? (prevActor != null ? "Mixed" : "Warm"),
      });
      news(
        s,
        c.name +
          (prevActor != null
            ? " recast with " + actor.name
            : " cast with " + actor.name),
      );
      return true;
    }
    case "addPostCredit": {
      const film = s.films.find((x) => x.id === +d.film) || f;
      check(
        film &&
          !isSoldStudioFilm(film) &&
          !["Library", "In theaters", "Streaming", "Cancelled"].includes(
            film.stage,
          ),
        "Attach post-credit scenes before release",
      );
      const teaseType = d.teaseType || "plan";
      check(
        ["film", "plan", "character", "phase"].includes(teaseType),
        "Choose a valid tease target",
      );
      let targetLabel = "";
      if (teaseType === "film") {
        const target = s.films.find((x) => x.id === +d.targetId && x.id !== film.id);
        check(target, "Select an upcoming film to tease");
        targetLabel = target.title;
      } else if (teaseType === "plan") {
        const target = s.plans.find((x) => x.id === +d.targetId && !x.closed);
        check(target, "Select a roadmap entry to tease");
        targetLabel = target.title;
      } else if (teaseType === "character") {
        const target = s.characters.find((x) => x.id === +d.targetId);
        check(target, "Select a character to tease");
        targetLabel = target.name;
      } else if (teaseType === "phase") {
        for (const u of s.universes || []) {
          const found = getPhase(u, d.targetId);
          if (found) {
            targetLabel = u.title + " · " + found.phase.title;
            break;
          }
        }
        check(targetLabel, "Select a valid phase to tease");
      }
      film.postCredits.push({
        id: ++s.seq,
        teaseType,
        targetId: +d.targetId,
        targetLabel,
        note: optText(d.note),
        applied: false,
      });
      return true;
    }
    case "deleteBrand": {
      const b = deleteBrand(s, d.brand ?? d.id);
      news(s, b.title + " franchise removed (unused; owned IP rights kept)");
      return true;
    }
    case "archiveBrand": {
      const b = archiveBrand(s, d.brand ?? d.id);
      news(s, b.title + " franchise archived");
      return true;
    }
    case "restoreBrand": {
      const b = restoreBrand(s, d.brand ?? d.id);
      news(s, b.title + " franchise restored from archive");
      return true;
    }
    case "renameBrand": {
      renameBrand(s, d.brand ?? d.id, d.name ?? d.title);
      return true;
    }
    default:
      return false;
  }
}
