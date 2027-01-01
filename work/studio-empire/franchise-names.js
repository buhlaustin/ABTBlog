// Franchise-name normalization for rival-studio franchises.
//
// Rival studios establish a franchise from whichever hit lands first, and the
// brand is named after that film's title (engine.js pushes x.title). When the
// hit is a sequel ("Now You See Me 2", "John Wick: Chapter 2", "Saw II"),
// acquiring the studio handed the player a franchise named after one
// installment. These helpers map installment titles back to the franchise.

import { benchmarks } from "./benchmarks.js";
import { STUDIO_GROUNDING_MAP } from "./history.js";

const NUM_WORDS = "one|two|three|four|five|six|seven|eight|nine|ten";
const ROMAN = "ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii";

export const franchiseKey = (t) =>
  String(t ?? "")
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9']+/g, " ")
    .trim();

const CANONICAL = new Map(); // key -> display name
for (const g of Object.values(STUDIO_GROUNDING_MAP)) {
  for (const fn of g.franchises || []) CANONICAL.set(franchiseKey(fn), fn);
}

// Installment titles whose franchise name is not a prefix of the title, or
// whose catalog franchise name differs from the series prefix.
const ALIASES = [
  [/^the twilight saga\b/i, "Twilight"],
  [/^jurassic world\b/i, "Jurassic Park"],
  [/^the lost world:? jurassic park/i, "Jurassic Park"],
  [/^(despicable me|minions)\b/i, "Despicable Me / Minions"],
  [/^(the incredibles|incredibles)\b/i, "The Incredibles"],
  [/^(creed|rocky)\b/i, "Rocky / Creed"],
  [/^(batman|the batman|the dark knight)\b/i, "DC / Batman"],
  [/^fantastic beasts\b/i, "Harry Potter"],
  [/^finding (nemo|dory)\b/i, "Finding Nemo"],
  [/^(the fast and the furious|2 fast 2 furious|fast (and|&) furious|fast five|furious 7|the fate of the furious|f9\b|fast x\b)/i, "Fast & Furious"],
  [/^(rogue one|solo: a star wars)/i, "Star Wars"],
  [/spider-verse/i, "Spider-Verse"],
  [/^(godzilla|kong: skull island|godzilla x kong)/i, "MonsterVerse"],
];

const KNOWN_TITLES = new Set(benchmarks.map((b) => franchiseKey(b[0])));

const canonicalFor = (text) => {
  const k = franchiseKey(text);
  if (!k) return null;
  if (CANONICAL.has(k)) return CANONICAL.get(k);
  if (CANONICAL.has("the " + k)) return CANONICAL.get("the " + k);
  if (k.startsWith("the ") && CANONICAL.has(k.slice(4))) return CANONICAL.get(k.slice(4));
  return null;
};

const aliasFor = (text) => {
  for (const [rx, name] of ALIASES) if (rx.test(text)) return name;
  return null;
};

const PREFIXES = (() => {
  const list = [];
  for (const [k, name] of CANONICAL) list.push([k, name]);
  list.push(["the twilight saga", "Twilight"], ["jurassic world", "Jurassic Park"], ["despicable me", "Despicable Me / Minions"], ["minions", "Despicable Me / Minions"], ["incredibles", "The Incredibles"], ["creed", "Rocky / Creed"], ["fantastic beasts", "Harry Potter"]);
  return list.sort((a, b) => b[0].length - a[0].length);
})();

function prefixMatch(title) {
  const k = franchiseKey(title);
  for (const [p, name] of PREFIXES) {
    if (k.length > p.length && k.startsWith(p + " ")) return name;
  }
  return null;
}

// Strip one trailing installment marker. Returns null when nothing strips.
function stripInstallment(title) {
  const t = title.trim();
  const patterns = [
    [new RegExp("\\s*[:\\-–—,]?\\s*\\b(part|chapter|episode|ep\\.?|vol\\.?|volume)\\s+(\\d+|" + ROMAN + "|" + NUM_WORDS + ")\\b.*$", "i"), true],
    [/\s*[:\-–—]\s+.+$/, false], // subtitle
    [new RegExp("\\s+(" + ROMAN + ")$", "i"), true],
    [/\s+\d{1,2}$/, true],
  ];
  for (const [rx, installment] of patterns) {
    const m = t.match(rx);
    if (m && m.index > 0) {
      const base = t.slice(0, m.index).replace(/[\s:\-–—,]+$/, "").trim();
      if (base) return { base, installment };
    }
  }
  return null;
}

const isKnownBase = (base) =>
  Boolean(canonicalFor(base) || aliasFor(base) || KNOWN_TITLES.has(franchiseKey(base)));

// Titles whose trailing number is part of the name, not an installment.
const NUMBERED_STANDALONES = new Set(
  ["Apollo 13", "District 9", "Super 8", "Big Hero 6", "Ocean's 8", "Ocean's Eleven", "Catch 22", "Fahrenheit 451", "Apollo 18", "Area 51", "Patient Zero", "Agent 47", "Hitman: Agent 47"].map(franchiseKey),
);

/**
 * Map a film/brand title to its parent franchise name.
 * Returns the input unchanged when it is already a franchise name or no
 * confident parent can be determined.
 */
export function normalizeFranchiseName(title) {
  const original = String(title ?? "").trim();
  if (!original) return original;
  if (NUMBERED_STANDALONES.has(franchiseKey(original))) return original;
  const exact = canonicalFor(original);
  if (exact) return exact;
  const alias = aliasFor(original);
  if (alias) return alias;
  const prefix = prefixMatch(original);
  if (prefix) return prefix;

  // Unknown series: peel installment markers / subtitles. A reduced base is
  // accepted when it is a known film or franchise, or when an explicit
  // installment marker (number, Roman numeral, Part/Chapter) was peeled.
  // A plain subtitle alone only collapses onto a known base, so titles like
  // "ET: The Extra-Terrestrial" are left intact.
  let cur = original;
  let sawInstallment = false;
  let candidate = null;
  for (let i = 0; i < 5; i++) {
    const step = stripInstallment(cur);
    if (!step || step.base === cur) break;
    const base = step.base;
    const c = canonicalFor(base) || aliasFor(base) || prefixMatch(base);
    if (c) return c;
    if (step.installment) sawInstallment = true;
    const known = isKnownBase(base);
    if (!known && !sawInstallment) {
      // Subtitle peeled first ("Terminator 2: Judgment Day" -> "Terminator 2"):
      // keep going only if the base itself carries an installment marker.
      const next = stripInstallment(base);
      if (!next || !next.installment) break;
    }
    cur = base;
    if (known || step.installment) candidate = base;
  }
  return candidate ?? original;
}

const keyOf = (t) => franchiseKey(normalizeFranchiseName(t));

// Normalize rival-studio franchise names in place and merge duplicates that
// collapse onto the same franchise (keeps the earliest entry).
export function normalizeRivalBrands(s) {
  for (const c of s?.companies || []) {
    if (!c || !Array.isArray(c.brands)) continue;
    const seen = new Map();
    const out = [];
    for (const b of c.brands) {
      if (!b || !b.title) { out.push(b); continue; }
      if (!b.renamed) b.title = normalizeFranchiseName(b.title);
      const k = franchiseKey(b.title);
      const prev = seen.get(k);
      if (prev) {
        prev.n = Math.max(prev.n || 1, b.n || 1);
        continue;
      }
      seen.set(k, b);
      out.push(b);
    }
    c.brands = out;
  }
  return s;
}

export { keyOf as franchiseFamilyKey };

// Every field the franchise card renders, with safe defaults.
export function fillBrandProfileDefaults(b) {
  if (!b) return b;
  if (b.description == null) b.description = b.acquiredFrom ? "Acquired from " + b.acquiredFrom : "";
  if (b.characters == null) b.characters = "";
  if (b.canon == null) b.canon = "";
  if (!Number.isFinite(Number(b.loyalty)) || b.loyalty == null) b.loyalty = 0;
  if (b.confidence == null) b.confidence = 50;
  if (b.recognition == null) b.recognition = 0;
  if (b.fatigue == null) b.fatigue = 0;
  if (b.universe === undefined) b.universe = null;
  if (b.hiatus == null) b.hiatus = false;
  return b;
}

const sameId = (a, b) => a != null && a !== "" && Number(a) === Number(b);

function remapBrandRefs(node, from, to, depth = 0) {
  if (!node || typeof node !== "object" || depth > 8) return;
  if (Array.isArray(node)) {
    for (const x of node) remapBrandRefs(x, from, to, depth + 1);
    return;
  }
  for (const k of Object.keys(node)) {
    const v = node[k];
    if ((k === "brand" || k === "brandId" || k === "primaryBrand") && sameId(v, from) && typeof v !== "object") {
      node[k] = typeof v === "string" ? String(to) : to;
    } else if ((k === "brands" || k === "participatingBrands" || k === "guestBrands") && Array.isArray(v)) {
      node[k] = v.map((x) => (typeof x !== "object" && sameId(x, from) ? (typeof x === "string" ? String(to) : to) : x));
      for (const x of node[k]) if (x && typeof x === "object") remapBrandRefs(x, from, to, depth + 1);
    } else if (v && typeof v === "object") {
      remapBrandRefs(v, from, to, depth + 1);
    }
  }
}

const isAcquiredBrand = (b) => Boolean(b && (b.acquiredFrom || b.subsidiaryId != null));

/**
 * Save migration: acquired rival franchises named after a sequel installment
 * ("Now You See Me 2") are renamed to the franchise, or merged into an
 * existing franchise of that name. Also backfills missing profile fields so
 * franchise cards never render "undefined". Idempotent.
 */
export function migrateAcquiredFranchises(s) {
  if (!s || !Array.isArray(s.brands)) return s;
  normalizeRivalBrands(s);
  for (const b of s.brands) fillBrandProfileDefaults(b);
  for (const b of s.brands) {
    if (!b || b.deleted || b.renamed || !isAcquiredBrand(b) || !b.title) continue;
    const target = normalizeFranchiseName(b.title);
    if (!target || franchiseKey(target) === franchiseKey(b.title)) continue;
    const keeper = s.brands.find(
      (o) => o && o !== b && !o.deleted && franchiseKey(o.title) === franchiseKey(target),
    );
    if (!keeper) {
      b.legacyInstallmentTitle ??= b.title;
      b.title = target;
      continue;
    }
    // Merge b into keeper, keeping b's index slot (references are by index).
    remapBrandRefs(s, b.id, keeper.id);
    keeper.recognition = Math.max(keeper.recognition || 0, b.recognition || 0);
    keeper.subsidiaryId ??= b.subsidiaryId;
    keeper.acquiredFrom ??= b.acquiredFrom;
    for (const sub of s.corporate?.subsidiaries || []) {
      if (!sub || !Array.isArray(sub.brandIds)) continue;
      sub.brandIds = [...new Set(sub.brandIds.map((id) => (sameId(id, b.id) ? keeper.id : id)))];
    }
    b.deleted = true;
    b.deletedWeek = s.week ?? 0;
    b.archived = false;
    b.mergedInto = keeper.id;
    b.legacyInstallmentTitle ??= b.title;
  }
  return s;
}

// Renderer guard: never let null/undefined leak into franchise card text.
export function franchiseDisplay(v) {
  if (v == null) return "";
  const t = String(v).trim();
  return t === "undefined" || t === "null" || t === "NaN" ? "" : t;
}
