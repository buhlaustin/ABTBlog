import { profiles } from "./talent-profiles.js";
import { roster, normalizeName } from "./roster.js";
import {
  multiRoleSpec,
  historicalCutoffYear,
  historicalSummaryAsOf,
  historicalEntriesAsOf,
} from "./talent-history.js";

export const ALL_TALENT_ROLES = [
  "Actor",
  "Director",
  "Writer",
  "Producer",
  "Showrunner",
];

const roles = new Map(
  Object.entries(roster).flatMap(([role, items]) =>
    items.map((item) => [role === "Actor" ? item[0] : item, role]),
  ),
);
const rating = (n) => Math.max(0, Math.min(100, Math.round(n)));

// Quotes use game dollars in thousands. Public recognition carries more
// weight for performers, industry standing for writers, directors, and producers.
// Legacy curve (pre star-fee recalibration). Kept so existing saves can be
// remapped onto the new curve in proportion to their career-driven fee changes.
export function legacyAskingFee(role, pop, skill, rep) {
  const draw =
    role === "Actor"
      ? pop * 0.65 + skill * 0.15 + rep * 0.2
      : pop * 0.25 + skill * 0.35 + rep * 0.4;
  const ceiling = {
    Actor: 5800,
    Director: 3900,
    Writer: 560,
    Producer: 1400,
    Showrunner: 1600,
  }[role] ?? 1200;
  return 20 + Math.round(ceiling * (draw / 100) ** 5);
}

// Star-fee curve: fame drives the quote, and the top of the market is steep.
// Anchors are [fame score, fee in $K]; values between anchors are log-interpolated.
// Actors: unknowns ~$50K-$400K, working pros ~$500K-$4M, established stars
// ~$5M-$15M, A-list ~$15M-$30M, megastars ~$30M-$65M+.
const FEE_CURVES = {
  Actor: [
    [0, 30], [10, 55], [20, 110], [28, 190], [32, 270], [36, 540], [45, 1100], [55, 2200],
    [65, 4000], [70, 5500], [77, 9500], [84, 15000], [88, 22000], [92, 30000],
    [93, 34000], [96, 46000], [98, 54000], [100, 68000],
  ],
  Director: [
    [0, 60], [45, 110], [55, 250], [63, 500], [67, 700], [75, 1600], [82, 3500],
    [88, 7000], [93, 12000], [97, 17000], [100, 22000],
  ],
  Writer: [
    [0, 25], [45, 50], [55, 90], [62, 140], [68, 250], [75, 450], [85, 1100],
    [92, 2000], [100, 3500],
  ],
  Producer: [
    [0, 30], [35, 150], [50, 400], [65, 900], [80, 2000], [90, 3500], [100, 5500],
  ],
  Showrunner: [
    [0, 30], [35, 150], [50, 450], [65, 1000], [80, 2400], [90, 4200], [100, 6500],
  ],
};

function curveFee(curve, x) {
  if (x <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    const [x1, y1] = curve[i];
    if (x <= x1) {
      const [x0, y0] = curve[i - 1];
      const t = (x - x0) / (x1 - x0);
      return Math.exp(Math.log(y0) + t * (Math.log(y1) - Math.log(y0)));
    }
  }
  return curve[curve.length - 1][1];
}

export function fameScore(role, pop, skill, rep) {
  return role === "Actor"
    ? pop * 0.9 + skill * 0.04 + rep * 0.06
    : pop * 0.3 + skill * 0.3 + rep * 0.4;
}

export function askingFee(role, pop, skill, rep) {
  const curve = FEE_CURVES[role] ?? FEE_CURVES.Producer;
  return Math.max(20, Math.round(curveFee(curve, fameScore(role, pop, skill, rep))));
}

// Hard ceiling for career-driven fee growth ($150M in game dollars).
export const FEE_CAP = 150000;

export const FEE_SCALE_VERSION = 2;

// Remap fees stored under the legacy curve onto the star-fee curve, preserving
// each person's career-driven deviation from their market quote. Signed deal
// salaries (agreements) are left untouched; sequel option prices follow the quote.
const realRosterNames = new Set(
  [...roster.Writer, ...roster.Director, ...roster.Actor.map((a) => a[0])].map(normalizeName),
);

export function rescaleStoredFees(s) {
  if (!s || s.feeScaleVersion === FEE_SCALE_VERSION) return s;
  for (const p of s.people || []) {
    // Real talent can carry editorial bios, so identify custom sandbox talent by
    // not belonging to the real roster (generic actors are new-curve already).
    if (!p || p.generic || p.isPlayer || typeof p.fee !== "number") continue;
    if (!realRosterNames.has(normalizeName(p.name || ""))) continue;
    const args = [p.role || "Actor", p.pop ?? 50, p.skill ?? 50, p.rep ?? 50];
    const before = legacyAskingFee(...args);
    if (!(before > 0)) continue;
    const ratio = askingFee(...args) / before;
    p.fee = Math.max(20, Math.min(FEE_CAP, Math.round(p.fee * ratio)));
    if (typeof p.lock === "number")
      p.lock = Math.max(20, Math.min(FEE_CAP, Math.round(p.lock * ratio)));
    if (p.option && typeof p.option.price === "number")
      p.option.price = Math.max(20, Math.min(FEE_CAP, Math.round(p.option.price * ratio)));
  }
  s.feeScaleVersion = FEE_SCALE_VERSION;
  return s;
}

// Megastars and A-listers charge a premium for franchise sequels and tentpole
// productions. Unknowns and working actors do not.
export function tentpolePremium(p, film, d = {}) {
  if (!p || !film) return 1;
  const franchise = Array.isArray(film.brands) && film.brands.length > 0;
  const sequel = !!d?.sequel;
  const budget = Number(d?.budget ?? film.budget ?? 0);
  const tentpole = budget >= 100000;
  if (!franchise && !sequel && !tentpole) return 1;
  const pop = p.pop ?? 0;
  let premium = 1;
  if (pop >= 93) premium = sequel || franchise ? 1.7 : 1.45;
  else if (pop >= 85) premium = sequel || franchise ? 1.4 : 1.25;
  else if (pop >= 70) premium = sequel || franchise ? 1.15 : 1.08;
  if (tentpole && pop >= 85) premium += 0.05;
  return premium;
}

export function baseline(name, role) {
  if (roles.get(name) !== role) return null;
  const [genre, secondary, pop, skill, rep, age] = profiles[name];
  return {
    genre,
    secondary,
    pop,
    skill,
    rep,
    age,
    retireAt: Math.max(72, age + 6),
    fee: askingFee(role, pop, skill, rep),
  };
}

// Populate historically grounded multi-role eligibility and independent per-role
// skills on an existing person record without duplicating s.people entries.
export function ensurePersonRoles(s, p) {
  if (!p) return p;
  const primary = p.role || "Actor";
  if (p.customRoles && Array.isArray(p.roles) && p.roles.length) {
    if (!p.roles.includes(primary)) p.roles = [primary, ...p.roles];
    p.roleSkills ??= {};
    for (const r of p.roles) {
      if (typeof p.roleSkills[r] !== "number") p.roleSkills[r] = p.skill ?? 60;
    }
    return p;
  }
  if (Array.isArray(p.roles) && p.roles.length > 1 && p.roleSkills && typeof p.roleSkills[primary] === "number") {
    return p;
  }

  const startYear = s?.timeline === "fictional" ? 9999 : (s?.year || 2026);
  const spec = s?.timeline === "fictional" ? null : multiRoleSpec(p.name);
  if (!spec) return p;

  const eligible = [primary];
  const skills = { ...(p.roleSkills || {}) };
  if (typeof skills[primary] !== "number") skills[primary] = p.skill ?? 60;

  for (const entry of spec.roles) {
    if (entry.since <= startYear) {
      if (!eligible.includes(entry.role)) eligible.push(entry.role);
      if (typeof skills[entry.role] !== "number") {
        skills[entry.role] = entry.role === primary ? (p.skill ?? entry.skill) : entry.skill;
      }
    }
  }
  if (!p.bio && spec.bio) p.bio = spec.bio;
  if (eligible.length > 1) {
    p.roles = eligible;
    p.roleSkills = skills;
  }
  return p;
}

export function ensureAllPersonRoles(s) {
  if (!s?.people) return s;
  for (const p of s.people) ensurePersonRoles(s, p);
  return s;
}

export function personRoles(p, s = null) {
  if (!p) return [];
  if (s && (!Array.isArray(p.roles) || !p.roles.length)) ensurePersonRoles(s, p);
  if (Array.isArray(p.roles) && p.roles.length) return p.roles;
  return p.role ? [p.role] : [];
}

export function hasRole(p, role, s = null) {
  if (!p || !role) return false;
  return personRoles(p, s).includes(role);
}

export function roleSkill(p, role) {
  if (!p) return 50;
  const r = role || p.role;
  if (p.roleSkills && typeof p.roleSkills[r] === "number") {
    return p.roleSkills[r];
  }
  return p.skill ?? 50;
}

export function roleAskingFee(p, role) {
  if (!p) return 20;
  const r = role || p.role;
  if (p.options) return p.lock;
  if (r === p.role && typeof p.fee === "number") return p.fee;
  return askingFee(r, p.pop ?? 50, roleSkill(p, r), p.rep ?? 50);
}

export function setPersonMultiRoles(s, p, { roles: nextRoles, roleSkills: nextSkills } = {}) {
  if (!s || s.mode !== "Sandbox") {
    throw Error("Talent multi-role customization is only available in Sandbox Mode");
  }
  if (!p) throw Error("Choose a talent profile");
  const primary = p.role || "Actor";
  const cleaned = Array.isArray(nextRoles)
    ? [...new Set(nextRoles.filter((r) => ALL_TALENT_ROLES.includes(r)))]
    : personRoles(p, s);
  if (!cleaned.includes(primary)) cleaned.unshift(primary);
  p.roles = cleaned;
  p.customRoles = true;
  p.roleSkills ??= {};
  for (const r of cleaned) {
    if (nextSkills && nextSkills[r] != null && nextSkills[r] !== "") {
      const v = Number(nextSkills[r]);
      if (Number.isFinite(v)) p.roleSkills[r] = rating(v);
    }
    if (typeof p.roleSkills[r] !== "number") p.roleSkills[r] = p.skill ?? 60;
  }
  if (typeof p.roleSkills[primary] === "number") p.skill = p.roleSkills[primary];
  return p;
}

// Genre affinity is a positive-only bonus. A match with the person's primary,
// secondary, or career-earned genre returns 1; anything else returns 0 — never a
// penalty. Callers scale it so the bonus tops out at GENRE_AFFINITY_BOOST (+3%).
export const GENRE_AFFINITY_BOOST = 0.03;

export function genreFit(p, f) {
  if (!p || !f) return 0;
  const targets = [f.genre, f.secondary].filter(Boolean);
  if (!targets.length) return 0;
  const strengths = [p.genre, p.secondary];
  if (Array.isArray(p.earnedGenres)) strengths.push(...p.earnedGenres);
  return strengths.some((g) => g && targets.includes(g)) ? 1 : 0;
}

// Positive-only genre bonus in quality points: at most +3% of the craft
// contribution it is attached to, and never below 0.
export function genreAffinityBonus(contribution, fit) {
  const c = Number(contribution);
  const m = Math.max(0, Math.min(1, Number(fit) || 0));
  if (!Number.isFinite(c) || c <= 0) return 0;
  return c * GENRE_AFFINITY_BOOST * m;
}

// Starring actors on a film (player cast excluding the director slot and cameos,
// or rival crew actors).
function starringActorIds(f) {
  const ids = [];
  if (Array.isArray(f?.cast) && f.cast.length > 1) {
    for (let i = 1; i < f.cast.length; i++) {
      if (f.castMeta?.[i - 1]?.role === "Cameo") continue;
      if (typeof f.cast[i] === "number") ids.push(f.cast[i]);
    }
  } else if (Array.isArray(f?.crew) && f.crew.length > 2) {
    for (let i = 2; i < f.crew.length; i++)
      if (typeof f.crew[i] === "number") ids.push(f.crew[i]);
  }
  return [...new Set(ids)];
}

const filmKey = (f) =>
  (f.company != null ? "rival:" : "film:") + (f.id ?? f.title ?? "");

function filmWasAwarded(f) {
  if ((f.honors || 0) > 0) return true;
  return (
    Array.isArray(f.awards) &&
    f.awards.some((a) => a && a.win && a.show !== "Golden Raspberry Awards")
  );
}

function creditGenre(p, genre, key, standout) {
  if (!genre || genre === p.genre || genre === p.secondary) return;
  if (Array.isArray(p.earnedGenres) && p.earnedGenres.includes(genre)) return;
  p.genreProgress ??= {};
  const prog = (p.genreProgress[genre] ??= { strong: [], standout: false });
  if (!Array.isArray(prog.strong)) prog.strong = [];
  if (!prog.strong.includes(key)) prog.strong.push(key);
  if (standout) prog.standout = true;
  if (prog.standout || prog.strong.length >= 2) {
    p.earnedGenres = [...new Set([...(p.earnedGenres || []), genre])];
    delete p.genreProgress[genre];
    if (!Object.keys(p.genreProgress).length) delete p.genreProgress;
  }
}

// Career genre evolution: an actor who stars in acclaimed or successful films in a
// genre outside their starting strengths earns that genre affinity — after two
// strong films (critics >= 72 or a profitable hit) or one acclaimed standout
// (critics >= 82) or an award-winning film in that genre.
export function recordActorGenreAffinities(s, f, { award = false } = {}) {
  if (!s || !f || !Array.isArray(s.people)) return;
  const genresOnFilm = [...new Set([f.genre, f.secondary].filter(Boolean))];
  if (!genresOnFilm.length) return;
  const critics = Number(f.critics) || 0;
  const revenue = Number(f.revenue) || 0;
  const cost = Number(f.cost ?? f.budget) || 0;
  const profitable = cost > 0 && revenue > cost;
  const awarded = award || filmWasAwarded(f);
  const standout = critics >= 82 || awarded;
  const strong = standout || critics >= 72 || profitable;
  if (!strong) return;
  const key = filmKey(f);
  for (const id of starringActorIds(f)) {
    const p = s.people[id];
    if (!p) continue;
    for (const g of genresOnFilm) creditGenre(p, g, key, standout);
  }
}

export function earnedGenreAffinities(p) {
  return Array.isArray(p?.earnedGenres) ? p.earnedGenres.filter(Boolean) : [];
}

export function releaseDelta(f) {
  if (f.original)
    return Math.max(
      -4,
      Math.round((0.75 * f.audienceScore + 0.25 * f.critics - 55) / 2),
    );
  const gain = f.revenue - f.cost;
  return gain > 0 ? Math.min(30, 8 + gain / 800) : -4;
}

// Compute the distinct roles a person held on a simulated film.
export function filmRolesForPerson(f, personId) {
  const found = [];
  if (!f || personId == null) return found;
  if (Array.isArray(f.historicalCredits)) {
    const hc = f.historicalCredits.find((c) => c.personId === personId);
    if (hc && Array.isArray(hc.roles) && hc.roles.length) {
      return [...hc.roles];
    }
    return found;
  }
  if (f.writer === personId || f.coWriter === personId) found.push("Writer");
  if (Array.isArray(f.cast)) {
    if (f.cast[0] === personId) found.push("Director");
    if (f.cast.slice(1).includes(personId)) found.push("Actor");
  }
  if (f.coDirector === personId && !found.includes("Director")) found.push("Director");
  if (Array.isArray(f.crew)) {
    if (f.crew[0] === personId && !found.includes("Writer")) found.push("Writer");
    if (f.crew[1] === personId && !found.includes("Director")) found.push("Director");
    if (f.crew.slice(2).includes(personId) && !found.includes("Actor")) found.push("Actor");
  }
  if (f.producerId === personId && !found.includes("Producer")) found.push("Producer");
  if (f.showrunner === personId && !found.includes("Showrunner")) found.push("Showrunner");
  return found;
}

// Unified career history for any NPC in s.people: combines start-year-bounded
// pre-start historical records with simulated in-game productions without
// double-counting multi-role films in aggregate box office or credits.
// Index of simulated films (player + rival) by every person id credited on them,
// so a leaderboard over thousands of people doesn't rescan every film per person.
// Candidates are a superset of the ids filmRolesForPerson can match; the exact
// role check below filters them, and films keep their original order.
export function indexPersonCareerFilms(s) {
  const player = new Map();
  const rival = new Map();
  const addTo = (map, id, f) => {
    if (id == null || typeof id === "object") return;
    let list = map.get(id);
    if (!list) {
      list = [];
      map.set(id, list);
    }
    if (list.length && list[list.length - 1] === f) return;
    list.push(f);
  };
  const indexFilm = (map, f) => {
    if (!f) return;
    if (Array.isArray(f.historicalCredits)) {
      for (const c of f.historicalCredits) if (c) addTo(map, c.personId, f);
      return;
    }
    addTo(map, f.writer, f);
    addTo(map, f.coWriter, f);
    if (Array.isArray(f.cast)) for (const id of f.cast) addTo(map, id, f);
    addTo(map, f.coDirector, f);
    if (Array.isArray(f.crew)) for (const id of f.crew) addTo(map, id, f);
    addTo(map, f.producerId, f);
    addTo(map, f.showrunner, f);
  };
  for (const f of s.films || []) indexFilm(player, f);
  for (const f of s.competition || []) indexFilm(rival, f);
  return { player, rival };
}

export function computePersonCareer(s, p, filmIndex = null, { includeAwardsList = true } = {}) {
  ensurePersonRoles(s, p);
  const cutoff = historicalCutoffYear(s);
  const histSummary = historicalSummaryAsOf(p.name, cutoff, "All");
  const historicalEntries = historicalEntriesAsOf(p.name, cutoff, "All");

  // Collect simulated films (player + rival) without duplicate film IDs
  const simMap = new Map();
  const addSimFilm = (f, isRival) => {
    if (!f || f.stage === "Cancelled") return;
    const rolesOnFilm = filmRolesForPerson(f, p.id);
    if (!rolesOnFilm.length) return;
    const released = isRival
      ? Boolean(f.done || (f.release != null && f.release <= s.week))
      : Boolean(f.release != null && f.release <= s.week);
    if (!released) return;
    const key = (isRival ? "rival:" : "film:") + f.id;
    if (simMap.has(key)) return;
    const relWeek = f.actualRelease ?? f.release ?? s.week;
    const year = (s.year || 2026) + Math.floor(Math.max(0, relWeek) / 52);
    const gross = (f.dom || 0) + (f.int || 0);
    const awardsForFilm = (p.awards || []).filter((a) => a.film === f.id);
    simMap.set(key, {
      id: f.id,
      title: f.title,
      year,
      week: relWeek,
      kind: f.series ? "Series" : "Film",
      roles: rolesOnFilm,
      gross,
      critics: f.critics ?? f.quality ?? null,
      audience: f.audienceScore ?? f.quality ?? null,
      wins: awardsForFilm.filter((a) => a.win).length,
      nominations: awardsForFilm.length,
      estimated: false,
      source: "Simulated",
      studio: isRival ? f.company : s.studio,
    });
  };

  if (filmIndex) {
    for (const f of filmIndex.player.get(p.id) || []) addSimFilm(f, false);
    for (const f of filmIndex.rival.get(p.id) || []) addSimFilm(f, true);
  } else {
    for (const f of s.films || []) addSimFilm(f, false);
    for (const f of s.competition || []) addSimFilm(f, true);
  }

  const simulatedEntries = [...simMap.values()].sort((a, b) => b.year - a.year || (b.week || 0) - (a.week || 0));
  const simTitleYears = new Set(
    simulatedEntries.map((e) => String(e.title || "").toLowerCase().trim() + "::" + e.year),
  );
  const dedupedHistorical = historicalEntries.filter(
    (e) => !simTitleYears.has(String(e.title || "").toLowerCase().trim() + "::" + e.year),
  );
  const entries = [...simulatedEntries, ...dedupedHistorical].sort((a, b) => b.year - a.year);

  const simCredits = simulatedEntries.length;
  const simGross = simulatedEntries.reduce((n, e) => n + (e.gross || 0), 0);
  const simWins = (p.awards || []).filter((a) => a.win).length;
  const simNods = (p.awards || []).length;

  const totalCredits = histSummary.credits + simCredits;
  const totalGross = histSummary.totalGross + simGross;
  const wins = histSummary.wins + simWins;
  const nominations = histSummary.nominations + simNods;

  // Quality average across simulated + historical
  const simQualitySum = simulatedEntries.reduce((n, e) => n + (e.critics ?? 70), 0);
  const qualityCount = histSummary.credits + simCredits;
  const avgQuality = qualityCount
    ? Math.round((histSummary.avgQuality * histSummary.credits + simQualitySum) / qualityCount)
    : 0;

  // Per-role breakdown (multi-role films contribute to each role's stats,
  // while aggregate totalGross above counts each film only ONCE!)
  const allRoles = [...new Set([...personRoles(p, s), ...histSummary.roles])];
  const byRole = {};
  for (const role of allRoles) {
    const hRole = historicalSummaryAsOf(p.name, cutoff, role);
    const sRole = simulatedEntries.filter((e) => e.roles.includes(role));
    const rCredits = hRole.credits + sRole.length;
    const rGross = hRole.totalGross + sRole.reduce((n, e) => n + (e.gross || 0), 0);
    const rQualSum = hRole.avgQuality * hRole.credits + sRole.reduce((n, e) => n + (e.critics ?? 70), 0);
    const rWins = hRole.wins + sRole.reduce((n, e) => n + (e.wins || 0), 0);
    const rNods = hRole.nominations + sRole.reduce((n, e) => n + (e.nominations || 0), 0);
    byRole[role] = {
      role,
      skill: roleSkill(p, role),
      fee: roleAskingFee(p, role),
      credits: rCredits,
      totalGross: rGross,
      avgQuality: rCredits ? Math.round(rQualSum / rCredits) : 0,
      wins: rWins,
      nominations: rNods,
    };
  }

  // Combined awards list (simulated + dated historical awards). Callers that
  // only need the totals (the career leaderboard) can skip building it.
  const awardsList = [];
  if (includeAwardsList) {
  for (const a of p.awards || []) {
    const film = (s.films || []).find((f) => f.id === a.film) || (s.competition || []).find((f) => f.id === a.film);
    awardsList.push({
      source: "Simulated",
      year: (s.year || 2026) + Math.floor((a.week || 0) / 52),
      title: film?.title || "Film #" + a.film,
      show: a.show || "Academy Awards",
      category: a.category || p.role,
      win: Boolean(a.win),
    });
  }
  for (const h of historicalEntries) {
    if (h.wins > 0 || h.nominations > 0) {
      awardsList.push({
        source: "Historical",
        year: h.year,
        title: h.title,
        show: "Major Industry Awards",
        category: h.roles.join(" / "),
        win: h.wins > 0,
        detail: h.wins + " win(s) · " + h.nominations + " nomination(s)",
      });
    }
  }
  }
  awardsList.sort((a, b) => b.year - a.year);

  return {
    roles: allRoles,
    entries,
    historicalEntries,
    simulatedEntries,
    totalCredits,
    totalGross,
    avgQuality,
    wins,
    nominations,
    awardsList,
    byRole,
    estimated: histSummary.estimated,
    hallOfFame: histSummary.hallOfFame || (totalCredits >= 20 && (totalGross >= 4000000 || wins >= 5)),
    lifetimeAchievement: histSummary.lifetimeAchievement || (totalCredits >= 16 && (wins >= 3 || totalGross >= 2500000)),
  };
}

// Older saves store cumulative ratings but no initial rolls. Rebuild the
// career changes from finished credits, keeping earned highs and awards.
export function rebaseTalent(s) {
  const changes = new Map();
  function record(ids, delta) {
    for (const id of new Set(ids)) {
      if (!changes.has(id)) changes.set(id, []);
      changes.get(id).push(delta);
    }
  }
  for (const f of s.films)
    if (f.stage === "Library")
      record([f.writer, f.coWriter, ...(f.cast || []), f.coDirector].filter((id) => typeof id === "number"), releaseDelta(f));
  for (const f of s.competition)
    if (f.done && f.crew) record(f.crew, f.power > 6500 ? 4 : -1);
  for (const p of s.people) {
    if (p.bio != null || p.retired || p.secondary) continue;
    const base = baseline(p.name, p.role);
    if (!base) continue;
    const deltas = changes.get(p.id) || [];
    const credits = p.credits.length;
    base.skill = rating(base.skill + credits);
    for (const delta of deltas) {
      base.pop = rating(base.pop + delta);
      base.rep = rating(base.rep + delta * 0.8);
      base.fee = Math.max(
        20,
        Math.min(FEE_CAP, Math.round(base.fee * (1 + delta / 90))),
      );
    }
    for (const a of p.awards) {
      const delta =
        (a.show === "Golden Raspberry Awards" ? -1 : 1) * (a.win ? 3 : 1);
      base.rep = rating(base.rep + delta);
      base.fee = Math.max(20, Math.round(base.fee * (1 + delta * 0.02)));
    }
    if (credits || p.awards.length) {
      for (const field of ["skill", "pop", "rep", "fee"])
        base[field] = Math.max(p[field], base[field]);
    }
    // Preserve the existing retirement timeline and signed terms.
    for (const field of ["genre", "secondary", "skill", "pop", "rep", "fee"])
      p[field] = base[field];
  }
  ensureAllPersonRoles(s);
}
