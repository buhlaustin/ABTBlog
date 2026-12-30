import { baseline, rebaseTalent, ensureAllPersonRoles, askingFee, rescaleStoredFees, FEE_SCALE_VERSION } from "./talent.js";
import { genericActors } from "./generic-actors.js";
import { roster, normalizeName } from "./roster.js";
import { configure } from "./sandbox.js";
import { migrate } from "./calendar.js";
import { applyStartPreset, START_PRESETS } from "./startup-finance.js";
import { generateGenreTitle } from "./live-historical.js";
import { resolveAudience } from "./audience.js";
import { applyFounderBirth, resolveSetupBirth } from "./founder-age.js";
export const genres = [
  "Drama",
  "Horror",
  "Comedy",
  "Thriller",
  "Action",
  "Fantasy",
  "Sci-Fi",
  "Superhero",
  "Animation",
  "Musical",
  "Western",
  "Sports",
  "Biopic",
  "Mystery",
  "Crime",
  "War",
  "Historical Epic",
  "Disaster",
  "Satire",
  "Documentary",
  "Romance",
];
const GENRE_BUDGET_TIER = {
  Drama: 0, Horror: 1, Comedy: 1, Satire: 1, Mystery: 2, Biopic: 2, Sports: 2,
  Thriller: 3, Crime: 3, Western: 3, Musical: 3, Animation: 4, War: 4,
  Action: 4, "Historical Epic": 5, Disaster: 5, "Sci-Fi": 5, Fantasy: 5, Superhero: 5,
  Documentary: 0, Romance: 1,
};
// Documentary economics: low-cost production, niche theatrical openings, strong critics/festival
// prestige, strong streaming value and longer awards/streaming legs.
export const DOCUMENTARY = "Documentary";
// Procedural generation (script market, rivals, retirements, events, IP) skips Documentary
// so that later specialty genre does not reshuffle seeded simulations. Romance is a
// mainstream genre and is included in generation.
export const generatedGenres = genres.filter((g) => g !== DOCUMENTARY);
export const ROMANCE = "Romance";
export const documentaryProfile = {
  theatricalOpening: 0.5,
  streamingValue: 1.35,
  criticBonus: 6,
  legsBonus: 0.06,
  festivalBonus: 14,
  prestigeBonus: 4,
};
const DOCUMENTARY_LEGACY_SECONDARY = {
  "Morgan Freeman": "Thriller", "Samuel L. Jackson": "Drama", "Laurence Fishburne": "Drama",
  "Helen Mirren": "Comedy", "Susan Sarandon": "Comedy", "Alec Baldwin": "Comedy",
  "Danny Glover": "Comedy", "Sigourney Weaver": "Comedy", "Ian McKellen": "Drama",
  "Edward Norton": "Thriller", "Whoopi Goldberg": "Drama", "Jeremy Irons": "Action",
  "Liev Schreiber": "Comedy", "Werner Herzog": "Fantasy", "Martin Sheen": "Crime",
  "James Earl Jones": "Drama",
};
// Existing saves keep stored specialties; give Romance-affinity talent their Romance
// secondary unless the player changed that specialty in Sandbox.
const ROMANCE_LEGACY_SECONDARY = {
  "Julia Roberts": "Comedy", "Meg Ryan": "Comedy", "Rachel McAdams": "Comedy",
  "Ryan Gosling": "Comedy", "Emma Stone": "Comedy", "Reese Witherspoon": "Drama",
  "Sandra Bullock": "Drama", "Jennifer Aniston": "Drama", "Kate Hudson": "Drama",
  "Colin Firth": "Comedy", "Renee Zellweger": "Comedy", "Lily Collins": "Comedy",
  "Lana Condor": "Drama", "Noah Centineo": "Drama", "Henry Golding": "Drama",
  "Richard Gere": "Musical", "Diane Keaton": "Crime", "Audrey Hepburn": "Drama",
  "Katharine Hepburn": "Comedy", "Cary Grant": "Mystery", "Richard Curtis": "Drama",
  "Nancy Meyers": "Drama", "Joe Wright": "Fantasy", "Glen Powell": "Comedy",
};
export const isDocumentary = (f) => !!f && f.genre === DOCUMENTARY;
import { studios as rivals } from "./studios.js";
export { rivals };
export const clamp = (x) => Math.min(100, Math.max(0, Math.round(x)));
export const sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
export const random = (s) =>
  (s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0) / 4294967296;
export const roll = (s, n) => Math.floor(random(s) * n);
const pick = (s, a) => a[roll(s, a.length)];
const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
// Match the 52-week release calendar, including dates before the studio opened.
const weekOfYear = (w) => ((w % 52) + 52) % 52;
export const monthIndex = (w) => Math.floor((weekOfYear(w) * 12) / 52);
export function date(s, w = s.week) {
  const year = s.year + Math.floor(w / 52);
  return `${months[monthIndex(w)]} ${year} · W${String(weekOfYear(w) + 1).padStart(2, "0")}`;
}
export function check(ok, message = "Unavailable at this stage") {
  if (!ok) throw Error(message);
}
export function num(x, min = 0, max = 100000) {
  x = Number(x);
  check(
    Number.isInteger(x) && x >= min && x <= max,
    "Enter a whole number from " + min + " to " + max,
  );
  return x;
}
export function name(x, max = 300) {
  check(
    typeof x === "string" && x.trim() && x.length <= max,
    "Please complete the text fields",
  );
  return x.trim();
}
export function news(s, text) {
  // Preserve pre-publication archives. New private notices stay on the rolling wire.
  s.news.unshift({ week: s.week, text });
  s.news.length = Math.min(s.news.length, 150);
}
export function refresh(s) {
  const writers = s.people.filter((p) => p.role === "Writer" && !p.retired && !(p.debutWeek > s.week));
  s.market = Array.from({ length: writers.length ? 7 : 0 }, () => {
    const writer = writers[roll(s, writers.length)].id,
      genre = pick(s, generatedGenres),
      budget = 500 + roll(s, 8) * 500 + (GENRE_BUDGET_TIER[genre] ?? 2) ** 2 * 200;
    const script = clamp(s.people[writer].skill * 0.6 + roll(s, 48));
    return {
      id: ++s.seq,
      title: title(s, genre),
      writer,
      genre,
      audience: resolveAudience({ genre }),
      rating: genre === "Animation" ? "PG" : "PG-13",
      budget,
      script,
      price: 40 + script * 2 + roll(s, 95),
      potential: clamp(script + roll(s, 41) - 20),
      premise:
        pick(s, [
          "A runaway juror",
          "A double agent",
          "A widowed pilot",
          "A washed-up musician",
          "A small-town mayor",
        ]) +
        " " +
        pick(s, [
          "finds a letter from tomorrow.",
          "must vanish before sunrise.",
          "inherits a haunted hotel.",
          "tries to stop a wedding.",
          "wakes up on a missing ship.",
        ]),
    };
  });
}
export const title = (s, genre = null) => generateGenreTitle(s, genre, roll);
export function create(o, seed = Date.now() >>> 0) {
  const level = num(o.level, 0, 2),
    presetSpec = o.startPreset ? START_PRESETS[o.startPreset] : null,
    cash = presetSpec
      ? presetSpec.cash
      : o.mode === "Sandbox"
        ? num(o.cash, 0, 100000000)
        : Number(o.cash) === 0
          ? 0
          : Math.round(num(o.cash, 0, 1000000) * [1.25, 1, 0.75][level]);
  const s = {
    version: 1,
    seed,
    studio: name(o.studio),
    producer: name(o.producer),
    timeline: ["historical", "fictional"].includes(o.timeline)
      ? o.timeline
      : "foundation",
    year: num(o.year, 1900, 2200),
    cash,
    level,
    week: 0,
    seq: 0,
    rep: 0,
    debt: 0,
    films: [],
    brands: [],
    news: [],
    ledger: [[0, "Capital", cash, 0]],
    people: [],
    competition: [],
    demand: genres.map((_, i) => i < 6 ? 80 + ((seed >>> (i * 4)) % 41) : 80 + (((seed + i * 2654435761) >>> ((i % 7) * 4)) % 41)),
    companies: rivals.map((label) => ({ label, gross: 0, brands: [] })),
  };
  populate(s, o.mode === "Sandbox");
  refresh(s);
  news(s, "Rights market open. New scripts every eight weeks.");
  s.mode = "Career";
  if (presetSpec) s.startPreset = presetSpec.id;
  // New studios begin with zero owned facilities and rely on rented stages / freelance crews.
  s.facilities = { soundstages: 0, crews: 0, postFacilities: 0, virtualStage: 0, invested: 0, modelVersion: 3, unifiedMigrated: true, _syncedSoundstages: 0, _syncedPostFacilities: 0, _syncedVirtualStage: 0 };
  migrate(s);
  if (presetSpec) applyStartPreset(s, presetSpec.id);
  const birth = resolveSetupBirth(o, s.year);
  applyFounderBirth(s, birth.birthMonth, birth.birthYear);
  return o.mode === "Sandbox" ? configure(s, o) : s;
}

// Old saves retain their IDs, contracts, custom talent and historical names.
// Use an independent stream when adding missing professionals on load.
// Mirror of calibrateHistoricalRoster for professionals topped up onto a save
// whose era calibration already ran (e.g. a 2016 start loading a roster expansion).
function calibrateToppedUpTalent(s, from) {
  const y = s.year || 2026;
  if (!s.eraCalibrated || y >= 2026) return;
  const shift = Math.min(20, 2026 - y);
  const modernHistorical = y >= 2005;
  for (const p of s.people.slice(from)) {
    if (p.bio != null || p.generic) continue;
    if (!modernHistorical) {
      p.fee = Math.max(20, Math.round(p.fee * 0.72));
      continue;
    }
    const adjustedAge = p.age - shift;
    p.age = Math.max(12, adjustedAge);
    p.retireAt = Math.max(72, p.age + 6);
    if (adjustedAge < 18) {
      p.debutWeek = (18 - adjustedAge) * 52;
      p.careerStatus = "Pre-debut";
      p.pop = Math.max(12, Math.round(p.pop * 0.55));
      p.rep = Math.max(15, Math.round(p.rep * 0.6));
      p.fee = Math.max(20, Math.round(p.fee * 0.35));
    } else if (adjustedAge < 27) {
      const factor = 0.68 + ((adjustedAge - 18) / 9) * 0.27;
      p.careerStatus = "Rising";
      p.pop = clamp(Math.round(p.pop * factor));
      p.rep = clamp(Math.round(p.rep * (0.75 + ((adjustedAge - 18) / 9) * 0.2)));
      p.fee = Math.max(20, Math.round(p.fee * Math.pow(factor, 1.8)));
    } else {
      p.careerStatus = adjustedAge >= 55 ? "Veteran" : "Established";
    }
  }
}

export function populate(s, sandbox = false) {
  // Saves created before the star-fee curve keep their career history but move
  // onto the new market quotes (once).
  const legacyFees = Array.isArray(s.people) && s.people.length > 0 && s.feeScaleVersion !== FEE_SCALE_VERSION;
  if (legacyFees) rescaleStoredFees(s);
  if (s.rosterVersion === 1) rebaseTalent(s);
  for (const p of s.people)
    if (!p.secondary || p.secondary === p.genre)
      p.secondary = p.genre === "Drama" ? "Thriller" : "Drama";
  // Existing saves keep stored specialties; give the Documentary-affinity talent their
  // Documentary secondary unless the player changed that specialty in Sandbox.
  for (const p of s.people) {
    const legacy = DOCUMENTARY_LEGACY_SECONDARY[p.name];
    if (legacy && p.secondary === legacy && p.genre !== DOCUMENTARY) p.secondary = DOCUMENTARY;
  }
  for (const p of s.people) {
    const legacy = ROMANCE_LEGACY_SECONDARY[p.name];
    if (legacy && p.secondary === legacy && p.genre !== ROMANCE && p.genre !== DOCUMENTARY)
      p.secondary = ROMANCE;
  }
  if (s.rosterVersion === 1) {
    s.rosterVersion = 3;
  }
  const names = new Set(s.people.map((p) => normalizeName(p.name)));
  const countBefore = s.people.length;
  const randomSource = s.people.length ? { seed: s.seed ^ 9173 } : s;
  const extSource = { seed: (s.seed ^ 0x51a7) >>> 0 };
  const next = { Writer: 0, Director: 0, Actor: 0 };
  function add(role) {
    const id = s.people.length,
      entry = roster[role][next[role]++],
      [name, category] = role === "Actor" ? entry : [entry];
    if (names.has(normalizeName(name))) return;
    // Keep the existing seeded schedule and market sequence independent of ratings.
    const rng = id >= 1500 ? extSource : randomSource;
    for (let i = 0; i < 4; i++) random(rng);
    const reliable = 75 + roll(rng, 26);
    random(rng);
    s.people.push({
      id,
      role,
      name,
      ...(category ? { category } : {}),
      ...baseline(name, role),
      reliable,
      until: 0,
      credits: [],
      awards: [],
      gross: 0,
      options: 0,
    });
  }

  // Keep the established starting role order for both modes.
  if (!s.people.length) {
    for (let i = 0; i < 80; i++)
      add(
        sandbox
          ? ["Writer", "Director", "Actor", "Actor", "Actor"][i % 5]
          : i < 16
            ? "Writer"
            : i < 32
              ? "Director"
              : "Actor",
      );
  }
  const baseCounts = { Writer: 300, Director: 400, Actor: 800 };
  for (const role of Object.keys(roster))
    while (next[role] < Math.min(baseCounts[role] ?? roster[role].length, roster[role].length)) add(role);
  for (const role of Object.keys(roster))
    while (next[role] < roster[role].length) add(role);
  s.rosterVersion = 2;
  // Generic actors are appended last so every real-roster ID stays stable.
  for (const [gName, category, genre, secondary, pop, skill, rep, age, cohort] of genericActors) {
    if (names.has(normalizeName(gName))) continue;
    names.add(normalizeName(gName));
    s.people.push({
      id: s.people.length,
      role: "Actor",
      name: gName,
      category,
      genre,
      secondary,
      pop,
      skill,
      rep,
      age,
      retireAt: Math.max(72, age + 6),
      fee: askingFee("Actor", pop, skill, rep),
      generic: true,
      cohort,
      reliable: 75 + ((s.people.length * 7919) % 26),
      until: 0,
      credits: [],
      awards: [],
      gross: 0,
      options: 0,
    });
  }
  s.feeScaleVersion = FEE_SCALE_VERSION;
  if (countBefore > 0 && s.people.length > countBefore)
    calibrateToppedUpTalent(s, countBefore);
  ensureAllPersonRoles(s);
}
