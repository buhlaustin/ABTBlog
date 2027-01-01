// Industry Film Database, Authoritative Rating & Review System,
// Bayesian Top 250, and Franchise / Cinematic Universe Rankings.
// Builds directly on existing f.critics and f.audienceScore without
// introducing a parallel scoring engine or double-counting reception modifiers.

import { benchmarks } from "./benchmarks.js";
import { studioDisplayName } from "./history.js";
import { credits as benchmarkStudios } from "./studios.js";
import { all as allSimFilms, studio as simStudioName } from "./season.js";
import { HISTORICAL_CAREER_RECORDS } from "./talent-history.js";
import { castEntries } from "./casting.js";
import { displayRuntimeMinutes } from "./runtime.js";
import { filmDisplayLabel } from "./corporate.js";
const bound = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// ── Deterministic PRNG (FNV-1a 32-bit + Mulberry32) ──────────────────────────
export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function normTitle(title) {
  return String(title || "")
    .replace(/\s*†\s*$/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function slugifyFilmKey(title, year) {
  const slug = normTitle(title).replace(/\s+/g, "-").slice(0, 48);
  return "hist:" + slug + ":" + (year || 0);
}

export function filmDbIdForSim(filmId) {
  return "sim:" + filmId;
}

export function filmDbIdForHistorical(title, year) {
  return slugifyFilmKey(title, year);
}

// ── Audience Rating Distribution (10 down to 1, sums strictly to 100) ────────
export function buildRatingDistribution(communityRating, criticsScore, audienceScore, seedKey) {
  const rng = makeRng(hashSeed("dist:" + seedKey));
  const mean = bound(Number(communityRating) || 6.5, 1.2, 9.8);
  const divergence = Math.abs((criticsScore ?? 65) - (audienceScore ?? 65));
  // Higher divergence creates wider/polarized spread
  const sigma = 1.45 + (divergence >= 22 ? 0.65 : divergence >= 14 ? 0.3 : 0) + rng() * 0.2;
  const raw = [];
  let total = 0;
  for (let star = 10; star >= 1; star--) {
    const z = (star - mean) / sigma;
    let w = Math.exp(-0.5 * z * z);
    // Authentic audience behavior: mild 10★ enthusiasm bump for well-liked films and 1★/2★ tail for polarized ones
    if (star === 10 && audienceScore >= 82) w *= 1.32;
    if (star === 1 && (audienceScore <= 42 || divergence >= 25)) w *= 1.35;
    w *= 0.92 + rng() * 0.16;
    raw.push({ star, w });
    total += w;
  }
  const dist = {};
  let sumPct = 0;
  const remainders = [];
  for (const r of raw) {
    const exact = total > 0 ? (r.w / total) * 100 : 10;
    const flo = Math.floor(exact);
    dist[r.star] = flo;
    sumPct += flo;
    remainders.push({ star: r.star, rem: exact - flo });
  }
  let left = 100 - sumPct;
  remainders.sort((a, b) => b.rem - a.rem || b.star - a.star);
  for (let i = 0; i < left; i++) {
    dist[remainders[i % remainders.length].star] += 1;
  }
  return dist;
}

export function distributionWeightedMean(dist) {
  let num = 0;
  let den = 0;
  for (let star = 10; star >= 1; star--) {
    const p = Number(dist?.[star] || 0);
    num += star * p;
    den += p;
  }
  return den > 0 ? Math.round((num / den) * 10) / 10 : 6.5;
}

export function computeCommunityRating(criticsScore, audienceScore, seedKey) {
  const c = bound(Number(criticsScore ?? 65), 1, 100);
  const a = bound(Number(audienceScore ?? 65), 1, 100);
  // Weighted blend: Audience carries 70%, Critics 30%, mapped onto realistic 1.5–9.4 IMDb-style curve
  const blended = a * 0.7 + c * 0.3;
  const rng = makeRng(hashSeed("comm:" + seedKey));
  const jitter = (rng() - 0.5) * 0.24;
  const mapped = 1.6 + (blended / 100) * 7.8 + jitter;
  return Math.round(bound(mapped, 1.0, 9.6) * 10) / 10;
}

// ── Persistent Deterministic Review Generation ───────────────────────────────
const CRITIC_OUTLETS = [
  "The Backlot",
  "Silver Screen Review",
  "Cinema Dispatch",
  "Metropolitan Film Journal",
  "Frame & Focus",
  "Reel Chronicle",
  "Screenplay Quarterly",
  "The Projectionist",
];

const AUDIENCE_HANDLES = [
  "matinee_regular",
  "imax_row_g",
  "cinema_buff_94",
  "friday_opening",
  "popcorn_and_plot",
  "reel_talk_daily",
  "midnight_screening",
  "frame_by_frame",
  "boxoffice_watcher",
  "aisle_seat_critic",
  "classic_film_fan",
  "weekend_doublefeature",
];

function generateCriticExcerpts(entry, criticsScore, audienceScore, rng) {
  const genre = (entry.genre || "Drama").toLowerCase();
  const scriptQ = entry.scriptQuality ?? criticsScore;
  const craftQ = entry.craftQuality ?? criticsScore;
  const chem = entry.chemistry ?? 55;
  const budgetK = entry.budget || 0;
  const crowdPleaser = audienceScore - criticsScore >= 16;
  const prestigeSplit = criticsScore - audienceScore >= 16;

  const strongScript = [
    `Sharp, disciplined writing elevates this ${genre} feature well beyond genre conventions.`,
    `A taut screenplay gives every scene momentum and real thematic weight.`,
    `Witty, character-driven dialogue makes the runtime fly by.`,
  ];
  const weakScript = [
    `The screenplay leans heavily on familiar beats and struggles to stick the landing.`,
    `Thin characterization undercuts an otherwise promising ${genre} premise.`,
    `A cluttered third act exposes structural cracks in the script.`,
  ];
  const strongCraft = [
    `Confident direction and crisp visual storytelling give it unmistakable big-screen authority.`,
    `Impeccable pacing, tactile production design, and assured camera work throughout.`,
    `A standout technical achievement that rewards theatrical viewing.`,
  ];
  const mixedCraft = [
    `Serviceable craftsmanship keeps things moving, even when the staging plays it safe.`,
    `Solid production values, though the direction rarely takes a real creative risk.`,
  ];
  const strongCast = [
    `Magnetic ensemble chemistry anchors the emotional core from start to finish.`,
    `Committed lead performances turn stock setups into genuinely compelling drama.`,
  ];
  const scalePraise =
    budgetK >= 100000
      ? `Every dollar of its blockbuster scale registers on screen without drowning out the story.`
      : budgetK > 0 && budgetK <= 20000
        ? `Proves what focused, economical filmmaking can achieve on a disciplined budget.`
        : `Balances commercial polish with clear creative intent.`;

  const crowdCriticLine = `Audiences will cheer the sheer spectacle, even if the storytelling feels engineered by committee.`;
  const prestigeCriticLine = `Uncompromising, patient filmmaking that favors craft and nuance over easy crowd-pleasing thrills.`;

  const usedOutlets = new Set();
  const count = 3;
  const out = [];
  for (let i = 0; i < count; i++) {
    let outlet = pick(rng, CRITIC_OUTLETS);
    while (usedOutlets.has(outlet)) outlet = pick(rng, CRITIC_OUTLETS);
    usedOutlets.add(outlet);

    const spread = Math.round((rng() - 0.5) * 22);
    const revScore = bound(criticsScore + spread, 12, 99);
    const fresh = revScore >= 60;
    let line;
    if (i === 0) {
      if (crowdPleaser && !fresh) line = crowdCriticLine;
      else if (prestigeSplit && fresh) line = prestigeCriticLine;
      else line = fresh ? pick(rng, strongCraft) : pick(rng, weakScript);
    } else if (i === 1) {
      line = scriptQ >= 72 ? pick(rng, strongScript) : scriptQ < 55 ? pick(rng, weakScript) : pick(rng, mixedCraft);
    } else {
      line = chem >= 70 && fresh ? pick(rng, strongCast) : scalePraise;
    }
    out.push({
      outlet,
      score: revScore,
      fresh,
      excerpt: line,
      era: "Theatrical",
    });
  }
  return out;
}

function generateAudienceExcerpts(entry, criticsScore, audienceScore, communityRating, rng) {
  const genre = (entry.genre || "movie").toLowerCase();
  const crowdPleaser = audienceScore - criticsScore >= 16;
  const prestigeSplit = criticsScore - audienceScore >= 16;

  const raveLines = [
    `Saw this opening weekend with a packed crowd and had an absolute blast.`,
    `Easily one of the most satisfying ${genre} releases in years — already planning a rewatch.`,
    `Great performances, electric energy, and a finale that actually delivers.`,
  ];
  const crowdLines = [
    `Ignore the stuffy critics — pure big-screen entertainment from opening frame to credits.`,
    `Not trying to win film-school essays, just two hours of genuinely fun cinema.`,
  ];
  const mixedLines = [
    `Fun in stretches with a strong cast, though the middle drags a bit.`,
    `Worth a weekend ticket if you like the genre, even if it doesn't reinvent the wheel.`,
  ];
  const prestigeMixedLines = [
    `Beautifully shot and well-acted, though the deliberate pacing won't be for everyone.`,
    `Admired the craft more than I loved the experience — definitely a critic's movie.`,
  ];
  const panLines = [
    `Wanted to love this, but the pacing stalled out and the payoff never landed.`,
    `Great premise on paper, frustrating execution on screen.`,
  ];

  const usedHandles = new Set();
  const out = [];
  for (let i = 0; i < 3; i++) {
    let handle = pick(rng, AUDIENCE_HANDLES);
    while (usedHandles.has(handle)) handle = pick(rng, AUDIENCE_HANDLES);
    usedHandles.add(handle);

    const delta = Math.round((rng() - 0.5) * 3);
    const star = bound(Math.round(communityRating) + delta, 1, 10);
    let excerpt;
    if (i === 0 && crowdPleaser && star >= 7) excerpt = pick(rng, crowdLines);
    else if (i === 0 && prestigeSplit && star <= 7) excerpt = pick(rng, prestigeMixedLines);
    else if (star >= 8) excerpt = pick(rng, raveLines);
    else if (star >= 6) excerpt = pick(rng, mixedLines);
    else excerpt = pick(rng, panLines);

    out.push({
      handle: "@" + handle,
      rating: star,
      excerpt,
      era: "Theatrical",
    });
  }
  return out;
}

function generateStreamingExcerpt(entry, audienceScore, communityRating, seedKey) {
  const rng = makeRng(hashSeed("stream-rev:" + seedKey));
  const star = bound(Math.round(communityRating + (rng() - 0.45) * 2), 1, 10);
  const lines =
    audienceScore >= 75
      ? [
          "Finally caught this on streaming — holds up brilliantly at home and deserved an even bigger run.",
          "Discovered it in the library drop this week and couldn't pause once.",
        ]
      : audienceScore >= 55
        ? [
            "Much easier watch at home on a Friday night than the opening-weekend buzz suggested.",
            "Solid streaming discovery — glad I gave it a shot after missing theaters.",
          ]
        : [
            "Checked it out on streaming out of curiosity; a few good moments, mostly uneven.",
            "Glad I waited for home release on this one.",
          ];
  return {
    handle: "@" + pick(rng, AUDIENCE_HANDLES) + "_home",
    rating: star,
    excerpt: pick(rng, lines),
    era: "Streaming",
  };
}

// ── Ensure & Persist Authoritative Film Rating Record ────────────────────────
export function initFilmRatings(s) {
  if (!s) return s;
  if (!s.filmRatings || typeof s.filmRatings !== "object") {
    s.filmRatings = {};
  }
  return s;
}

function hydrateRecord(raw, entry) {
  if (raw.reviews && raw.distribution) return raw;
  const rng = makeRng(hashSeed("film-db:" + raw.id));
  const dist =
    raw.distribution ||
    buildRatingDistribution(raw.communityRating, raw.criticsScore, raw.audienceScore, raw.id);
  const critics = generateCriticExcerpts(entry, raw.criticsScore, raw.audienceScore, rng);
  const audience = generateAudienceExcerpts(entry, raw.criticsScore, raw.audienceScore, raw.communityRating, rng);
  if (raw.milestones?.streamingEvolved && entry.origin !== "Historical") {
    audience.push(generateStreamingExcerpt(entry, raw.audienceScore, raw.communityRating, raw.id));
  }
  return {
    ...raw,
    distribution: dist,
    reviews: { critics, audience },
  };
}

export function ensureFilmRating(s, entry, opts = {}) {
  const persist = opts.persist !== false;
  if (s) initFilmRatings(s);
  const key = entry.id;
  if (s?.filmRatings?.[key]) {
    return hydrateRecord(s.filmRatings[key], entry);
  }

  const rng = makeRng(hashSeed("film-db:" + key));
  const criticsScore = bound(Math.round(entry.criticsScore ?? 68), 1, 100);
  const audienceScore = bound(Math.round(entry.audienceScore ?? 70), 1, 100);
  const communityRating = computeCommunityRating(criticsScore, audienceScore, key);
  const distribution = buildRatingDistribution(communityRating, criticsScore, audienceScore, key);

  // Realistic review/rating volume scaled by gross, scale, and release strategy
  const grossK = Math.max(0, Number(entry.gross || 0));
  const budgetK = Math.max(0, Number(entry.budget || 0));
  const isHistorical = entry.origin === "Historical";

  let criticsCount;
  let audienceCount;
  if (isHistorical) {
    // Historical classics & hits carry substantial, grounded review/rating volume
    const grossScale = Math.pow(Math.max(10, grossK), 0.56);
    criticsCount = Math.round(bound(45 + grossScale * 0.28 + rng() * 90, 32, 460));
    audienceCount = Math.round(bound(4500 + grossK * 0.22 + rng() * 25000, 3800, 480000));
  } else {
    const stratMult =
      entry.strategy === "Wide" ? 1.15 : entry.strategy === "Limited" ? 0.7 : entry.strategy === "Streaming" ? 0.65 : 1.0;
    const scaleFactor = Math.max(1, Math.sqrt(Math.max(budgetK, grossK, 2000) / 5000));
    criticsCount = Math.round(bound((28 + scaleFactor * 22 + rng() * 35) * stratMult, 18, 340));
    const grossVotes = Math.round(grossK * 0.14);
    audienceCount = Math.round(bound((450 + grossVotes + scaleFactor * 600 + rng() * 900) * stratMult, 180, 320000));
  }

  const record = {
    id: key,
    criticsScore,
    audienceScore,
    criticsCount,
    audienceCount,
    communityRating,
    distribution,
    reviews: {
      critics: generateCriticExcerpts(entry, criticsScore, audienceScore, rng),
      audience: generateAudienceExcerpts(entry, criticsScore, audienceScore, communityRating, rng),
    },
    milestones: {
      openedWeek: entry.releaseWeek ?? null,
      theatricalEvolvedWeeks: 0,
      streamingEvolved: isHistorical,
      libraryEvolved: isHistorical,
      driftApplied: 0,
    },
    lastEvolvedWeek: s?.week ?? 0,
  };

  if (persist && s?.filmRatings) {
    if (entry.isPlayer) {
      s.filmRatings[key] = record;
    } else {
      // Compact persisted state for rival/historical films: keeps 20-year saves lean
      // while deterministic hydration guarantees 100% identical reviews & distribution across save/load.
      s.filmRatings[key] = {
        id: record.id,
        criticsScore: record.criticsScore,
        audienceScore: record.audienceScore,
        criticsCount: record.criticsCount,
        audienceCount: record.audienceCount,
        communityRating: record.communityRating,
        milestones: record.milestones,
        lastEvolvedWeek: record.lastEvolvedWeek,
      };
    }
  }
  return record;
}

// ── Dynamic Weekly Evolution (No Regeneration of Existing Reviews) ───────────
export function evolveFilmRatings(s) {
  if (!s) return;
  initFilmRatings(s);
  const simFilms = allSimFilms(s);
  for (const f of simFilms) {
    if (f.release == null || f.release > s.week) continue;
    const released =
      f.company == null
        ? Boolean(f.weekly?.length || f.stage === "Library" || f.original || (f.revenue || 0) > 0)
        : Boolean((f.dom || 0) + (f.int || 0) > 0 || (f.revenue || 0) > 0 || f.release <= s.week);
    if (!released) continue;

    const entry = normalizeSimFilm(s, f);
    ensureFilmRating(s, entry, { persist: true });
    const rec = s.filmRatings[entry.id];
    if (f.company == null) f.filmDbId = rec.id;

    if (rec.lastEvolvedWeek >= s.week) continue;
    const weeksSince = Math.max(0, s.week - f.release);
    const rng = makeRng(hashSeed("evolve:" + rec.id + ":w" + s.week));

    // 1. Theatrical legs evolution (weeks 1..12)
    if (weeksSince >= 1 && weeksSince <= 12 && rec.milestones.theatricalEvolvedWeeks < weeksSince) {
      const weeklyAdd = f.weekly?.at(-1)?.total || Math.round(((f.dom || 0) + (f.int || 0)) / Math.max(1, weeksSince + 1));
      if (weeksSince <= 4) {
        rec.criticsCount += Math.round(2 + rng() * 8);
      }
      const voteAdd = Math.max(35, Math.round(weeklyAdd * 0.08 + rng() * 140));
      rec.audienceCount += voteAdd;

      // Subtle, bounded word-of-mouth drift (-2..+2 max over entire run)
      if (weeksSince === 2 || weeksSince === 5) {
        const legBias = (f.audienceScore ?? rec.audienceScore) >= 75 ? 1 : (f.audienceScore ?? rec.audienceScore) <= 45 ? -1 : 0;
        const stepDrift = bound(legBias + (rng() > 0.65 ? 1 : rng() < 0.35 ? -1 : 0), -1, 1);
        const nextTotalDrift = bound((rec.milestones.driftApplied || 0) + stepDrift, -2, 2);
        const applied = nextTotalDrift - (rec.milestones.driftApplied || 0);
        if (applied !== 0) {
          rec.milestones.driftApplied = nextTotalDrift;
          rec.audienceScore = bound(rec.audienceScore + applied, 1, 100);
          rec.communityRating = computeCommunityRating(rec.criticsScore, rec.audienceScore, rec.id + ":d" + nextTotalDrift);
          if (rec.distribution) rec.distribution = buildRatingDistribution(rec.communityRating, rec.criticsScore, rec.audienceScore, rec.id);
        }
      }
      rec.milestones.theatricalEvolvedWeeks = weeksSince;
    }

    // 2. Streaming / Library milestone (runs ONCE, appends 1 streaming excerpt, never regenerates theatrical reviews)
    const hitStreaming =
      !rec.milestones.streamingEvolved &&
      (f.stage === "Library" || (f.onAir != null && f.onAir <= s.week) || weeksSince >= 12);
    if (hitStreaming) {
      rec.milestones.streamingEvolved = true;
      rec.milestones.libraryEvolved = f.stage === "Library" || weeksSince >= 16;
      const streamVotes = Math.round(800 + Math.max(0, (f.dom || 0) + (f.int || 0)) * 0.04 + rng() * 1800);
      rec.audienceCount += streamVotes;
      if (rec.reviews?.audience) rec.reviews.audience.push(generateStreamingExcerpt(entry, rec.audienceScore, rec.communityRating, rec.id));
    }

    rec.lastEvolvedWeek = s.week;
  }
}

// ── Historical Cutoff Helper (Matches legacy.js + talent-history.js) ─────────
export function currentSimYearMonth(s) {
  const year = (s?.year || 2016) + Math.floor((s?.week || 0) / 52);
  const month = Math.min(12, Math.floor((((s?.week || 0) % 52) / 52) * 12) + 1);
  return { year, month };
}

export function isHistoricalEntryVisible(s, entryYear, entryMonth = 1) {
  void entryMonth;
  if (!s || s.timeline === "fictional") return false;
  // Strictly pre-start (< s.year) for static historical records in BOTH foundation and
  // historical modes: in historical mode, post-start releases enter live via s.competition
  // so there are ZERO duplicates in Film Database / Top 250.
  return entryYear < (s.year || 2016);
}

// ── Historical Metadata & Franchise Mapping ──────────────────────────────────
const FRANCHISE_PATTERNS = [
  ["Marvel Cinematic Universe", /^(iron man|the incredible hulk|thor|captain america|the avengers|avengers|guardians of the galaxy|ant-man|doctor strange|black panther|captain marvel|black widow|shang-chi|eternals|deadpool & wolverine|spider-man: (homecoming|far from home|no way home))/i],
  ["Star Wars", /^(star wars|rogue one|solo: a star wars)/i],
  ["Avatar", /^avatar/i],
  ["Jurassic Park / World", /^jurassic /i],
  ["Fast & Furious", /^(the fast and the furious|2 fast 2 furious|fast & furious|fast five|furious 7|the fate of the furious|f9|fast x|hobbs & shaw)/i],
  ["Wizarding World / Harry Potter", /^(harry potter|fantastic beasts)/i],
  ["Toy Story", /^toy story/i],
  ["Middle-earth / Lord of the Rings", /^(the lord of the rings|the hobbit)/i],
  ["Batman / Dark Knight", /^(the dark knight|batman|the batman|joker)/i],
  ["Spider-Man", /^spider-man/i],
  ["James Bond (007)", /^(skyfall|spectre|no time to die|casino royale|quantum of solace)/i],
  ["Mission: Impossible", /^mission: impossible/i],
  ["Despicable Me / Minions", /^(despicable me|minions)/i],
  ["Frozen", /^frozen/i],
  ["Transformers", /^transformers/i],
  ["Pirates of the Caribbean", /^pirates of the caribbean/i],
  ["The Hunger Games", /^the hunger games/i],
  ["Dune", /^dune/i],
  ["The Incredibles", /^incredibles/i],
  ["Finding Nemo / Dory", /^finding (nemo|dory)/i],
  ["Shrek", /^shrek/i],
  ["Indiana Jones", /^(raiders of the lost ark|indiana jones)/i],
  ["The Matrix", /^the matrix/i],
  ["Inside Out", /^inside out/i],
  ["Zootopia", /^zootopia/i],
  ["Moana", /^moana/i],
  ["John Wick", /^john wick/i],
  ["Deadpool", /^deadpool/i],
  ["Sonic the Hedgehog", /^sonic the hedgehog/i],
];

export function detectHistoricalFranchise(title) {
  const t = String(title || "").trim();
  for (const [name, rx] of FRANCHISE_PATTERNS) {
    if (rx.test(t)) return name;
  }
  return null;
}

export function inferHistoricalGenre(title) {
  const t = String(title || "");
  if (/avengers|iron man|spider-man|batman|dark knight|black panther|captain|thor|deadpool|joker|guardians|doctor strange|aquaman|wonder woman|superman|x-men/i.test(t)) return "Superhero";
  if (/star wars|avatar|dune|interstellar|inception|matrix|jurassic|transformers|tenet|arrival|blade runner|alien|martian|gravity/i.test(t)) return "Sci-Fi";
  if (/toy story|frozen|inside out|zootopia|moana|minions|despicable|incredibles|finding|shrek|lion king|super mario|ne zha|coco|up$|wall-e|ratatouille|spirited away/i.test(t)) return "Animation";
  if (/harry potter|lord of the rings|hobbit|pirates|wicked|barbie|beauty and the beast|aladdin|alice/i.test(t)) return "Fantasy";
  if (/fast|furious|mission: impossible|top gun|skyfall|spectre|bond|john wick|mad max|gladiator|bourne|indiana jones/i.test(t)) return "Action";
  if (/oppenheimer|schindler|bohemian|elvis|social network|wolf of wall street|lincoln/i.test(t)) return "Biopic";
  if (/get out|us$|nope|hereditary|it$|conjuring|quiet place|exorcist|jaws|shining|sinners/i.test(t)) return "Horror";
  if (/la la land|greatest showman|mamma mia/i.test(t)) return "Musical";
  if (/parasite|gone girl|knives out|se7en|prisoners|shutter island|silence of the lambs/i.test(t)) return "Thriller";
  if (/titanic|forrest gump|godfather|shawshank|anora|everything everywhere|moonlight|nomadland|green book|spotlight|birdman|12 years|argo|king's speech|slumdog|no country|departed/i.test(t)) return "Drama";
  return "Adventure";
}

function inferHistoricalMpaa(genre) {
  if (genre === "Animation") return "PG";
  if (genre === "Horror" || genre === "Thriller" || genre === "Crime") return "R";
  if (genre === "Superhero" || genre === "Sci-Fi" || genre === "Action" || genre === "Fantasy" || genre === "Adventure") return "PG-13";
  return "PG-13";
}

// ── Normalize Simulated Film into Unified Database Entry ─────────────────────
function normalizeSimFilm(s, f) {
  const isPlayer = f.company == null;
  const year = (s.year || 2016) + Math.floor((f.release || 0) / 52);
  const grossK = (f.dom || 0) + (f.int || 0);
  const budgetK = f.cost || f.budget || 0;
  const studioLabel = f.indieSale?.buyer || (isPlayer ? filmDisplayLabel(s, f) : simStudioName(s, f));
  const personById = (id) => s.people?.[id];

  // Collect talent credits with role labels + clickable personIds
  const creditsMap = new Map();
  const addCredit = (id, roleLabel) => {
    if (id == null) return;
    const key = String(id);
    if (!creditsMap.has(key)) {
      const name = id === "PLAYER" ? (s.producer || "President") : personById(id)?.name;
      if (!name) return;
      creditsMap.set(key, {
        personId: id,
        name,
        roles: new Set(),
      });
    }
    if (roleLabel) creditsMap.get(key).roles.add(roleLabel);
  };

  if (f.writer != null) addCredit(f.writer, "Writer");
  if (f.coWriter != null) addCredit(f.coWriter, "Writer");
  if (f.director != null) addCredit(f.director, "Director");
  if (f.coDirector != null) addCredit(f.coDirector, "Director");
  if (f.producer != null) addCredit(f.producer, "Producer");
  if (isPlayer) addCredit("PLAYER", "Executive Producer");

  if (Array.isArray(f.cast)) {
    for (const [idx, c] of f.cast.entries()) {
      if (typeof c === "number" || c === "PLAYER") {
        addCredit(c, c === "PLAYER" ? (idx === 0 ? "Director" : "Actor") : personById(c)?.role || "Cast");
      } else if (c && c.personId != null) {
        addCredit(c.personId, c.roleName || c.role || "Actor");
      }
    }
  }
  if (typeof castEntries === "function" && f.roles) {
    try {
      for (const ce of castEntries(f) || []) {
        if (ce.personId != null) addCredit(ce.personId, ce.roleName || ce.slot || "Actor");
      }
    } catch {
      // ignore if film has no structured casting
    }
  }
  if (Array.isArray(f.historicalCredits)) {
    for (const hc of f.historicalCredits) {
      for (const r of hc.roles || []) addCredit(hc.personId, r);
    }
  } else if (Array.isArray(f.crew)) {
    for (const id of f.crew) {
      addCredit(id, personById(id)?.role || "Key Talent");
    }
  }
  if (Array.isArray(f.contracts)) {
    for (const ct of f.contracts) {
      if (ct.id != null) addCredit(ct.id, ct.role || personById(ct.id)?.role || "Talent");
    }
  }

  const credits = [...creditsMap.values()].map((c) => ({
    personId: c.personId,
    name: c.name,
    roles: [...c.roles],
  }));

  // Franchise / Universe linkage
  const brandIds = Array.isArray(f.brands) ? f.brands : f.brand != null ? [f.brand] : [];
  const brandObj = brandIds.length ? s.brands?.find((b) => b.id === brandIds[0]) : null;
  const uniObj =
    brandObj?.universe != null
      ? s.universes?.find((u) => u.id === brandObj.universe)
      : f.universe != null
        ? s.universes?.find((u) => u.id === f.universe)
        : null;

  return {
    id: filmDbIdForSim(f.id),
    simId: f.id,
    isPlayer,
    origin: isPlayer ? "Your Studio" : "Rival",
    title: String(f.title || "Untitled").replace(/\s*†\s*$/g, ""),
    manual: Boolean(f.manual),
    year,
    releaseWeek: f.release,
    genre: f.genre || "Drama",
    mpaa: f.rating || "PG-13",
    runtime: displayRuntimeMinutes(f),
    format: f.original ? "Streaming Original" : f.strategy || "Theatrical",
    strategy: f.strategy || "Wide",
    studio: isPlayer ? studioLabel : studioDisplayName(studioLabel, year, f.historicalMonth || 6),
    gross: grossK,
    dom: f.dom || 0,
    int: f.int || 0,
    budget: budgetK,
    revenue: f.revenue || grossK,
    roi: budgetK > 0 ? Math.round((((f.revenue || grossK) - budgetK) / budgetK) * 100) : null,
    wins: f.honors || 0,
    nominations: f.nods || 0,
    criticsScore: f.critics ?? f.quality ?? 65,
    audienceScore: f.audienceScore ?? f.quality ?? 65,
    scriptQuality: f.script ?? f.quality ?? 65,
    craftQuality: f.quality ?? 65,
    chemistry: f.chemistry ?? 55,
    stage: f.stage || (isPlayer ? "Release" : "Released"),
    onStreaming: Boolean(f.original || f.stage === "Library" || (f.onAir != null && f.onAir <= s.week)),
    franchise: brandObj?.title || f.franchiseName || f.rivalBrand || null,
    franchiseId: brandObj?.id ?? null,
    universe: uniObj?.title || uniObj?.name || null,
    universeId: uniObj?.id ?? null,
    credits,
    estimated: false,
  };
}

// ── Build Date-Filtered Historical Film Index (Benchmarks + Talent History) ──
let _historicalBaseCache = null;

function getHistoricalBaseCatalog() {
  if (_historicalBaseCache) return _historicalBaseCache;
  const byKey = new Map();

  // 1. Benchmarks (box office classics + studio attribution)
  benchmarks.forEach(([title, year, gross, dom, reported, estimated], idx) => {
    const key = normTitle(title) + "::" + year;
    const genre = inferHistoricalGenre(title);
    const rng = makeRng(hashSeed("hist-base:" + key));
    // Grounded baseline scores for benchmarks without explicit talent-history scores
    const prestigeBoost = gross >= 900000 ? 8 : gross >= 400000 ? 4 : 0;
    const criticsBase = bound(Math.round(62 + prestigeBoost + (rng() - 0.35) * 32), 28, 96);
    const audienceBase = bound(Math.round(68 + prestigeBoost + (rng() - 0.3) * 26), 34, 96);
    byKey.set(key, {
      id: filmDbIdForHistorical(title, year),
      simId: null,
      isPlayer: false,
      origin: "Historical",
      title,
      year,
      month: 6,
      releaseWeek: null,
      genre,
      mpaa: inferHistoricalMpaa(genre),
      runtime: 96 + (hashSeed("hrt:" + key) % 68),
      format: "Theatrical",
      strategy: "Wide",
      studio: benchmarkStudios[idx] || "Major Studio",
      gross,
      dom,
      int: Math.max(0, gross - dom),
      budget: Math.round(gross * (0.14 + rng() * 0.16)),
      revenue: gross,
      roi: null,
      wins: 0,
      nominations: 0,
      criticsScore: criticsBase,
      audienceScore: audienceBase,
      scriptQuality: criticsBase,
      craftQuality: criticsBase,
      chemistry: audienceBase,
      stage: "Library",
      onStreaming: true,
      franchise: detectHistoricalFranchise(title),
      franchiseId: null,
      universe: null,
      universeId: null,
      reported: reported || null,
      estimated: Boolean(estimated),
      rawCredits: [],
    });
  });

  // 2. Merge HISTORICAL_CAREER_RECORDS (exact critics, audience, awards, month, and real talent credits!)
  for (const [talentName, rec] of Object.entries(HISTORICAL_CAREER_RECORDS)) {
    for (const f of rec.films || []) {
      const key = normTitle(f.title) + "::" + f.year;
      let item = byKey.get(key);
      if (!item) {
        const genre = inferHistoricalGenre(f.title);
        const grossK = f.gross || 0;
        item = {
          id: filmDbIdForHistorical(f.title, f.year),
          simId: null,
          isPlayer: false,
          origin: "Historical",
          title: f.title,
          year: f.year,
          month: f.month || 6,
          releaseWeek: null,
          genre,
          mpaa: inferHistoricalMpaa(genre),
          runtime: 100 + (hashSeed("hrt:" + key) % 62),
          format: "Theatrical",
          strategy: "Wide",
          studio: detectHistoricalFranchise(f.title) === "Marvel Cinematic Universe" ? "Marvel Studios" : "Major Studio",
          gross: grossK,
          dom: Math.round(grossK * 0.42),
          int: Math.round(grossK * 0.58),
          budget: Math.round(Math.max(12000, grossK * 0.18)),
          revenue: grossK,
          roi: null,
          wins: f.wins || 0,
          nominations: f.nominations || 0,
          criticsScore: f.critics ?? 76,
          audienceScore: f.audience ?? 78,
          scriptQuality: f.critics ?? 76,
          craftQuality: f.critics ?? 76,
          chemistry: f.audience ?? 78,
          stage: "Library",
          onStreaming: true,
          franchise: detectHistoricalFranchise(f.title),
          franchiseId: null,
          universe: detectHistoricalFranchise(f.title) === "Marvel Cinematic Universe" ? "Marvel Cinematic Universe" : null,
          universeId: null,
          reported: null,
          estimated: false,
          rawCredits: [],
        };
        byKey.set(key, item);
      } else {
        // Override with authoritative critics/audience/month/awards from talent-history
        if (f.critics != null) {
          item.criticsScore = f.critics;
          item.scriptQuality = f.critics;
          item.craftQuality = f.critics;
        }
        if (f.audience != null) {
          item.audienceScore = f.audience;
          item.chemistry = f.audience;
        }
        if (f.month != null) item.month = f.month;
        item.wins = Math.max(item.wins || 0, f.wins || 0);
        item.nominations = Math.max(item.nominations || 0, f.nominations || 0);
        if (item.franchise === "Marvel Cinematic Universe") {
          item.universe = "Marvel Cinematic Universe";
        }
      }
      item.rawCredits.push({ name: talentName, roles: f.roles || ["Talent"] });
    }
  }

  // Compute ROI for historical films
  for (const item of byKey.values()) {
    if (item.budget > 0 && item.gross > 0) {
      item.roi = Math.round(((item.gross - item.budget) / item.budget) * 100);
    }
  }

  _historicalBaseCache = [...byKey.values()];
  return _historicalBaseCache;
}

// ── Public Unified Industry Film Catalog ─────────────────────────────────────
export function getAllDatabaseFilms(s, opts = {}) {
  const persist = opts.persist !== false;
  if (s && persist) initFilmRatings(s);

  const peopleByName = new Map();
  for (const p of s?.people || []) {
    if (p?.name) peopleByName.set(p.name.toLowerCase(), p.id);
  }

  const results = [];
  const seenIds = new Set();

  // 1. Simulated films (Player + Rival)
  if (s) {
    for (const f of allSimFilms(s)) {
      if (f.indieAuctionFilmId) continue;
      if (f.release == null || f.release > s.week) continue;
      const isReleased =
        f.company == null
          ? Boolean(
              f.weekly?.length ||
                f.stage === "Library" ||
                f.original ||
                (f.revenue || 0) > 0 ||
                (f.indieSale && ((f.dom || 0) + (f.int || 0) > 0 || f.release <= s.week)),
            )
          : Boolean((f.dom || 0) + (f.int || 0) > 0 || (f.revenue || 0) > 0 || f.release <= s.week);
      if (!isReleased) continue;
      const entry = normalizeSimFilm(s, f);
      const rating = ensureFilmRating(s, entry, { persist });
      seenIds.add(entry.id);
      results.push({ ...entry, rating });
    }

    // 2. Custom sandbox records
    for (const cr of s.customRecords || []) {
      const id = "custom:" + (cr.id ?? normTitle(cr.title));
      if (seenIds.has(id)) continue;
      const entry = {
        id,
        simId: null,
        isPlayer: false,
        origin: "Custom",
        title: cr.title || "Custom Film",
        year: cr.year || s.year || 2016,
        releaseWeek: null,
        genre: cr.genre || "Drama",
        mpaa: "PG-13",
        runtime: 120,
        format: "Theatrical",
        strategy: "Wide",
        studio: cr.studio || "Custom",
        gross: cr.gross || 0,
        dom: cr.dom || Math.round((cr.gross || 0) * 0.45),
        int: Math.max(0, (cr.gross || 0) - (cr.dom || 0)),
        budget: Math.round((cr.gross || 0) * 0.2),
        revenue: cr.gross || 0,
        roi: 400,
        wins: 0,
        nominations: 0,
        criticsScore: 78,
        audienceScore: 82,
        stage: "Library",
        onStreaming: true,
        franchise: null,
        universe: null,
        credits: [],
        estimated: false,
      };
      const rating = ensureFilmRating(s, entry, { persist });
      seenIds.add(id);
      results.push({ ...entry, rating });
    }
  }

  // Track normalized title::year across simulated films for zero-duplicate guarantee
  const seenTitleYear = new Set(results.map((r) => normTitle(r.title) + "::" + r.year));

  // 3. Date-filtered pre-start historical films
  if (s && s.timeline !== "fictional") {
    for (const h of getHistoricalBaseCatalog()) {
      if (!isHistoricalEntryVisible(s, h.year, h.month)) continue;
      if (seenIds.has(h.id)) continue;
      const tyKey = normTitle(h.title) + "::" + h.year;
      if (seenTitleYear.has(tyKey)) continue;
      const credits = h.rawCredits.map((c) => ({
        personId: peopleByName.get(c.name.toLowerCase()) ?? null,
        name: c.name,
        roles: c.roles,
      }));
      const alreadyPersisted = Boolean(s.filmRatings?.[h.id]);
      const eraStudio = studioDisplayName(h.studio, h.year, h.month || 6);
      const hydrated = { ...h, studio: eraStudio };
      const rating = ensureFilmRating(s, hydrated, { persist: alreadyPersisted });
      seenIds.add(h.id);
      seenTitleYear.add(tyKey);
      results.push({ ...hydrated, credits, rating });
    }
  }

  return results;
}

// ── Lookup Film by Canonical ID, Sim ID, or Title+Year ───────────────────────
export function findDatabaseFilm(s, query) {
  const all = getAllDatabaseFilms(s, { persist: false });
  if (query == null) return null;
  if (typeof query === "number") {
    return all.find((x) => x.simId === query) || null;
  }
  const q = String(query);
  let hit = all.find((x) => x.id === q);
  if (hit) return hit;
  if (/^-?\d+$/.test(q)) {
    const n = Number(q);
    hit = all.find((x) => x.simId === n);
    if (hit) return hit;
  }
  // Fallback: match by normalized title::year if passed as "title::year"
  if (q.includes("::")) {
    const [t, y] = q.split("::");
    const nt = normTitle(t);
    const ny = Number(y);
    return all.find((x) => normTitle(x.title) === nt && (!ny || x.year === ny)) || null;
  }
  return null;
}

// ── IMDb-Style Bayesian Volume-Weighted Top 250 ──────────────────────────────
export const TOP_250_MIN_VOTES = 2500;

export function getTop250(s, opts = {}) {
  const minVotes = opts.minVotes ?? TOP_250_MIN_VOTES;
  const limit = opts.limit ?? 250;
  const films = getAllDatabaseFilms(s, { persist: false });
  if (!films.length) return [];

  const C =
    films.reduce((sum, f) => sum + (f.rating?.communityRating ?? 6.8), 0) / films.length;

  const ranked = films
    .map((f) => {
      const v = Math.max(0, f.rating?.audienceCount ?? 0);
      const R = f.rating?.communityRating ?? 6.5;
      const weightedRating =
        Math.round((((v / (v + minVotes)) * R + (minVotes / (v + minVotes)) * C) * 1000)) / 1000;
      return {
        ...f,
        weightedRating,
        globalMean: Math.round(C * 100) / 100,
      };
    })
    .sort(
      (a, b) =>
        b.weightedRating - a.weightedRating ||
        (b.rating?.audienceCount || 0) - (a.rating?.audienceCount || 0) ||
        (b.gross || 0) - (a.gross || 0),
    )
    .slice(0, limit)
    .map((f, idx) => ({ ...f, top250Rank: idx + 1 }));

  return ranked;
}

// ── Franchise & Cinematic Universe Rankings ──────────────────────────────────
export function getFranchiseRankings(s) {
  const films = getAllDatabaseFilms(s, { persist: false });
  const groups = new Map();

  const addToGroup = (key, name, kind, studioLabel, film) => {
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        name,
        kind,
        studio: studioLabel,
        films: [],
      });
    }
    const g = groups.get(key);
    if (!g.films.some((x) => x.id === film.id)) {
      g.films.push(film);
    }
  };

  for (const f of films) {
    if (f.universe) {
      addToGroup("uni:" + normTitle(f.universe), f.universe, "Cinematic Universe", f.studio, f);
    }
    if (f.franchise && (!f.universe || normTitle(f.franchise) !== normTitle(f.universe))) {
      addToGroup(
        "fr:" + normTitle(f.franchise),
        f.franchise,
        f.isPlayer ? "Your Franchise" : "Franchise",
        f.studio,
        f,
      );
    }
  }

  const ranked = [];
  for (const g of groups.values()) {
    // Include player franchises/universes with >= 1 released film, and historical/rival with >= 2 installments (or MCU/Avatar/etc.)
    const hasPlayer = g.films.some((f) => f.isPlayer);
    if (!hasPlayer && g.films.length < 2) continue;

    const sortedByYear = [...g.films].sort((a, b) => a.year - b.year || b.gross - a.gross);
    const totalGross = g.films.reduce((n, f) => n + (f.gross || 0), 0);
    const avgCritics = Math.round(
      g.films.reduce((n, f) => n + (f.rating?.criticsScore ?? 65), 0) / g.films.length,
    );
    const avgAudience = Math.round(
      g.films.reduce((n, f) => n + (f.rating?.audienceScore ?? 65), 0) / g.films.length,
    );
    const avgCommunity =
      Math.round(
        (g.films.reduce((n, f) => n + (f.rating?.communityRating ?? 6.5), 0) / g.films.length) * 10,
      ) / 10;
    const totalWins = g.films.reduce((n, f) => n + (f.wins || 0), 0);
    const highestRated = [...g.films].sort(
      (a, b) => (b.rating?.communityRating || 0) - (a.rating?.communityRating || 0),
    )[0];
    const highestGrossing = [...g.films].sort((a, b) => (b.gross || 0) - (a.gross || 0))[0];

    ranked.push({
      key: g.key,
      name: g.name,
      kind: g.kind,
      studio: g.studio,
      isPlayer: hasPlayer,
      count: g.films.length,
      totalGross,
      avgGross: Math.round(totalGross / g.films.length),
      avgCritics,
      avgAudience,
      avgCommunity,
      totalWins,
      highestRated,
      highestGrossing,
      installments: sortedByYear,
    });
  }

  return ranked.sort((a, b) => b.totalGross - a.totalGross || b.avgCommunity - a.avgCommunity);
}
