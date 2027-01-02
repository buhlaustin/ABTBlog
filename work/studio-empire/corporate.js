import { renderMemo, renderCacheGeneration , renderCacheActive } from "./render-cache.js";
import { check, clamp, num, news, sum, date, genres } from "./world.js";
import { normalizeName } from "./roster.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { studioValuation, activeBondPrincipalOf, initFacilities, initProducers, facilityWeeklyUpkeep } from "./production.js";
import { recordPersonalEarning } from "./career.js";
import {
  historicalStudioLibrary,
  historicalValuationScale,
  parentAtDate,
  simDate,
  studioDisplayName,
} from "./history.js";
import {
  initOwnership,
  capTable,
  issueNewShares,
  payOwnershipDividend,
  financeAcquisition,
} from "./ownership.js";
import { loans, interest, installment } from "./finance.js";
import { commitment } from "./agreements.js";
import { money } from "./currency.js";
import { honorExistingStreamingContracts, syncStreamingPlatforms } from "./streamers.js";
import { initDistribution, agreementFormatTerms, selfDistributionReach, isStreamingLicenseAgreement } from "./distribution.js";
import { computeRivalStudioValuation } from "./ma-valuation.js";
import { ownedMarketplaceIpForPublisher } from "./ma-owned-ip.js";
import { normalizeFranchiseName, franchiseKey, fillBrandProfileDefaults } from "./franchise-names.js";
import { publish } from "./editor.js";
import { syncAcquiredLibrary } from "./acquired-library.js";
import { rememberDepartingProducerPresident, syncProducerPresidentTenures } from "./producer-presidents.js";
import { assetBookValue } from "./realestate.js";
import { NOVUX_TECHS, PREMIUM_FORMATS } from "./novux.js";
import { studioIpAssetValue } from "./ip.js";
import {
  DISTRIBUTION_ARM_KIND,
  POST_HOUSE_KIND,
  POST_HOUSE_LEDGER_LABEL,
  MARKETING_AGENCY_KIND,
  MUSIC_LABEL_KIND,
  HOME_ENTERTAINMENT_KIND,
  INTERNATIONAL_SALES_KIND,
  TALENT_AGENCY_KIND,
  FILM_FINANCE_KIND,
  MARKETING_AGENCY_LEDGER_LABEL,
  MARKETING_AGENCY_COST_LABEL,
  SOUNDTRACK_LEDGER_LABEL,
  ensurePostHouseState,
  postHouseWeeklyQuote,
  marketingAgencyWeeklyQuote,
  soundtrackRoyaltyTotal,
  tickOperatingDivisionBenefits,
} from "./operating-division-benefits.js";

const floatNum = (x, lo, hi) => {
  const n = Number(x);
  check(Number.isFinite(n) && n >= lo && n <= hi, "Enter a number from " + lo + " to " + hi);
  return n;
};

export const STUDIO_NAME_MAX = 60;
export const SUBSIDIARY_NAME_MAX = 60;

export function ensureStudioIdentity(s) {
  if (!s) return s;
  if (!Array.isArray(s.studioNameHistory)) s.studioNameHistory = [];
  s.studioNameHistory = s.studioNameHistory.filter(
    (row) => row && typeof row.from === "string" && typeof row.to === "string",
  );
  return s;
}

export function studioNameAt(s, week = s?.week ?? 0) {
  ensureStudioIdentity(s);
  const history = s.studioNameHistory || [];
  if (!history.length) return s.studio;
  let name = history[0].from || s.studio;
  for (const row of history) {
    if ((row.week ?? 0) <= week) name = row.to || name;
    else break;
  }
  return name || s.studio;
}

export function isPlayerStudioName(s, name) {
  if (!name) return false;
  if (name === s.studio) return true;
  ensureStudioIdentity(s);
  return (s.studioNameHistory || []).some((row) => row.from === name || row.to === name);
}

function studioNameTaken(s, next) {
  const needle = next.toLowerCase();
  if ((s.companies || []).some((c) => String(c.label || "").toLowerCase() === needle)) return true;
  if ((s.corporate?.subsidiaries || []).some((sub) => String(sub.name || "").toLowerCase() === needle)) return true;
  return false;
}

export function ensureSubsidiaryIdentity(sub) {
  if (!sub) return sub;
  if (!Array.isArray(sub.nameHistory)) sub.nameHistory = [];
  sub.nameHistory = sub.nameHistory.filter(
    (row) => row && typeof row.from === "string" && typeof row.to === "string",
  );
  return sub;
}

export function subsidiaryKnownNames(sub) {
  const names = [];
  const seen = new Set();
  const add = (name) => {
    const text = String(name || "").trim();
    if (!text || seen.has(text)) return;
    seen.add(text);
    names.push(text);
  };
  add(sub?.name);
  for (const row of Array.isArray(sub?.nameHistory) ? sub.nameHistory : []) {
    add(row?.from);
    add(row?.to);
  }
  for (const absorbed of Array.isArray(sub?.absorbedNames) ? sub.absorbedNames : []) add(absorbed);
  return names;
}

export function subsidiaryNameMatches(sub, name) {
  const key = normalizeName(
    String(name || "")
      .replace(/\s+\((?:divested|folded)\)\s*$/i, "")
      .replace(/\s+\(merged into .+\)\s*$/i, ""),
  );
  if (!key || !sub) return false;
  return subsidiaryKnownNames(sub).some((known) => normalizeName(known) === key);
}

export function subsidiaryForName(s, name) {
  const text = String(name || "").trim();
  if (!text) return null;
  const matches = (s?.corporate?.subsidiaries || []).filter((sub) => sub && subsidiaryNameMatches(sub, text));
  if (!matches.length) return null;
  // A merged subsidiary's name lives on in the subsidiary it was merged into.
  const live = matches.find((sub) => sub.mergedInto == null) || matches[0];
  return resolveMergedSubsidiary(s, live);
}

// Follow mergedInto links to the subsidiary that ultimately survives (cycle-safe).
export function resolveMergedSubsidiary(s, sub) {
  let cur = sub;
  const seen = new Set();
  while (cur && cur.mergedInto != null && !seen.has(String(cur.id))) {
    seen.add(String(cur.id));
    const next = (s?.corporate?.subsidiaries || []).find((x) => x && String(x.id) === String(cur.mergedInto));
    if (!next) break;
    cur = next;
  }
  return cur || null;
}

// Subsidiaries merged into "sub" (directly or through an earlier merge).
export function mergedIntoSubsidiaries(s, sub) {
  if (!sub) return [];
  return (s?.corporate?.subsidiaries || []).filter(
    (x) => x && x.mergedInto != null && String(x.id) !== String(sub.id) && String(resolveMergedSubsidiary(s, x)?.id) === String(sub.id),
  );
}

function subsidiaryNameTaken(s, next, exceptSub) {
  const key = normalizeName(next);
  if (!key) return false;
  if (normalizeName(s.studio || "") === key) return true;
  for (const [index, company] of (s.companies || []).entries()) {
    if (exceptSub?.companyIndex != null && Number(exceptSub.companyIndex) === index) continue;
    if (normalizeName(company?.label || "") === key) return true;
  }
  for (const sub of s.corporate?.subsidiaries || []) {
    if (!sub) continue;
    if (exceptSub && String(sub.id) === String(exceptSub.id)) continue;
    if (subsidiaryKnownNames(sub).some((known) => normalizeName(known) === key)) return true;
  }
  return false;
}

const SUBSIDIARY_LEDGER_PREFIXES = [
  "Subsidiary catalog · ",
  "Subsidiary formation · ",
  "Subsidiary Divestiture · ",
];

function rewriteSubsidiaryLedgerNames(s, oldNames, next) {
  const old = new Set((oldNames || []).map((name) => String(name || "")));
  if (!old.size) return;
  for (const row of s.ledger || []) {
    if (!row) continue;
    const type = String(row[1] || "");
    for (const prefix of SUBSIDIARY_LEDGER_PREFIXES) {
      if (!type.startsWith(prefix)) continue;
      const current = type.slice(prefix.length);
      if (old.has(current)) row[1] = prefix + next;
    }
  }
}

function retargetSubsidiaryDisplayName(s, sub, from, to) {
  const absorbed = new Set((Array.isArray(sub.absorbedNames) ? sub.absorbedNames : []).map((n) => String(n || "")));
  const oldNames = new Set(subsidiaryKnownNames(sub).filter((n) => !absorbed.has(n)));
  oldNames.add(from);
  const ledgerOldNames = new Set([...oldNames, ...absorbed]);
  const sameId = (value) => value != null && String(value) === String(sub.id);
  const rewriteLabel = (value) => (oldNames.has(String(value || "")) ? to : value);

  rewriteSubsidiaryLedgerNames(s, [...ledgerOldNames], to);

  for (const film of s.films || []) {
    if (!film || !sameId(film.subsidiaryId)) continue;
    if (typeof film.releaseLabel === "string") film.releaseLabel = rewriteLabel(film.releaseLabel);
  }
  for (const rec of s.corporate?.acquiredLibrary || []) {
    if (!rec || !sameId(rec.subsidiaryId)) continue;
    if (typeof rec.releaseLabel === "string") rec.releaseLabel = rewriteLabel(rec.releaseLabel);
    if (typeof rec.acquiredFrom === "string") rec.acquiredFrom = rewriteLabel(rec.acquiredFrom);
  }
  for (const cat of s.corporate?.ipCatalogs || []) {
    if (!cat || !sameId(cat.subsidiaryId)) continue;
    if (typeof cat.name === "string") cat.name = rewriteLabel(cat.name);
  }
  for (const link of s.sandboxWorld?.subsidiaryLinks || []) {
    if (link && oldNames.has(String(link.childName || ""))) link.childName = to;
  }
}

function retargetLiveStudioPointers(s, from, to) {
  for (const ip of s.empire?.ips || []) {
    if (ip.holder === from) ip.holder = to;
  }
  for (const company of s.companies || []) {
    if (company.parent === from) company.parent = to;
  }
  for (const link of s.sandboxWorld?.subsidiaryLinks || []) {
    if (link.parentName === from) link.parentName = to;
  }
  for (const co of s.sandboxWorld?.customCompanies || []) {
    if (co.parentCompany === from) co.parentCompany = to;
  }
}

export function renameStudio(s, newName) {
  initCorporate(s);
  ensureStudioIdentity(s);
  const next = String(newName ?? "").trim();
  check(next, "Enter a studio name");
  check(next.length <= STUDIO_NAME_MAX, "Studio name must be " + STUDIO_NAME_MAX + " characters or fewer");
  check(next !== s.studio, "That is already the studio name");
  check(!studioNameTaken(s, next), "That name is already used by another studio or label");
  const from = s.studio;
  const year = (s.year || 2026) + Math.floor((s.week || 0) / 52);
  for (const film of s.films || []) stampFilmReleaseLabel(s, film);
  for (const rec of s.corporate?.acquiredLibrary || []) stampFilmReleaseLabel(s, rec);
  s.studioNameHistory.push({ from, to: next, week: s.week || 0, year });
  retargetLiveStudioPointers(s, from, next);
  s.studio = next;
  const headline = from + " officially rebrands as " + next;
  news(s, headline);
  publish(s, {
    source: ["empire", "rebrand", s.week, next].join("/"),
    section: "Business",
    angle: "rebrand",
    score: 84,
    refs: ["s-1"],
    heads: [headline, next + " unveils a new studio name"],
    body: [
      from + " is now operating as " + next + ".",
      next + " · Week " + ((s.week || 0) + 1),
    ],
  });
  return { from, to: next, headline };
}

// Acquirable external IP publishers / catalogs (Top Cow Comics-style multi-property libraries)
export const EXTERNAL_IP_CATALOGS = [
  {
    id: "apex-comics",
    name: "Apex Comics Group",
    category: "Comic Publisher",
    askPrice: 18500,
    annualCatalogRevenue: 1400,
    description:
      "Independent comic powerhouse with supernatural anti-heroes, sci-fi vigilantes, and mythic ensembles.",
    properties: [
      {
        title: "Nightblade",
        hero: "Kira Vance",
        type: "Comic",
        genre: "Action",
        pop: 78,
        value: 5200,
        description: "Supernatural relic-wielding detective caught between ancient orders.",
      },
      {
        title: "Shadowcrest",
        hero: "Dante Reyes",
        type: "Comic",
        genre: "Sci-Fi",
        pop: 74,
        value: 4600,
        description: "Darkness-powered syndicate heir battling cosmic warlords.",
      },
      {
        title: "Cyberforce Prime",
        hero: "Commander Steele",
        type: "Comic",
        genre: "Sci-Fi",
        pop: 70,
        value: 4100,
        description: "Bionic strike team rebelling against the megacorp that built them.",
      },
      {
        title: "Aphrodite IX",
        hero: "Unit Nine",
        type: "Comic",
        genre: "Thriller",
        pop: 66,
        value: 3400,
        description: "Rogue android assassin uncovering the truth of a fractured future.",
      },
    ],
  },
  {
    id: "vanguard-pulp",
    name: "Vanguard Pulp & Genre Press",
    category: "Literary & Pulp Library",
    askPrice: 12000,
    annualCatalogRevenue: 920,
    description:
      "Decades of bestselling thrillers, espionage serials, and cult horror novels.",
    properties: [
      {
        title: "The Obsidian Protocol",
        hero: "Elena Rostova",
        type: "Novel",
        genre: "Thriller",
        pop: 73,
        value: 3800,
        description: "Cold-case intelligence analyst chasing a shadow arms network.",
      },
      {
        title: "Hollow Pines",
        hero: "Sheriff Boone",
        type: "Novel",
        genre: "Horror",
        pop: 71,
        value: 3200,
        description: "Pacific Northwest logging town haunted by a century-old pact.",
      },
      {
        title: "Red Meridian",
        hero: "Captain Hale",
        type: "Novel",
        genre: "Adventure",
        pop: 67,
        value: 2900,
        description: "Deep-sea salvage crew racing rival navies to an uncharted trench.",
      },
    ],
  },
  {
    id: "starlight-interactive",
    name: "Starlight Interactive IP Vault",
    category: "Video Game Catalog",
    askPrice: 24000,
    annualCatalogRevenue: 1950,
    description:
      "High-recognition gaming franchises ready for theatrical and streaming adaptation.",
    properties: [
      {
        title: "Aetherfall",
        hero: "Lyra Thorne",
        type: "Video game",
        genre: "Fantasy",
        pop: 84,
        value: 7400,
        description: "Sky-island kingdoms colliding over the last living starforge.",
      },
      {
        title: "Neon Drift",
        hero: "Kaito Sato",
        type: "Video game",
        genre: "Action",
        pop: 79,
        value: 6200,
        description: "Underground cyber-racing syndicate in a rain-soaked megacity.",
      },
      {
        title: "Starbound Protocol",
        hero: "Vex Mercer",
        type: "Video game",
        genre: "Sci-Fi",
        pop: 76,
        value: 5600,
        description: "Frontier colony rangers defending an interstellar wormhole.",
      },
    ],
  },
  {
    id: "inkwell-indie-comics",
    name: "Inkwell Indie Comics",
    category: "Independent Comics",
    askPrice: 2200,
    annualCatalogRevenue: 180,
    description: "Independent Comics on the market: Paper Lantern Kids, Rust & Rain, The Cartographer's Daughter.",
    properties: [
      {
        title: "Paper Lantern Kids",
        hero: "Mika Sato",
        type: "Comic",
        genre: "Comedy",
        pop: 58,
        value: 616,
        description: "Paper Lantern Kids is a comedy comic with theatrical and streaming adaptation potential.",
      },
      {
        title: "Rust & Rain",
        hero: "Jo Avery",
        type: "Comic",
        genre: "Drama",
        pop: 55,
        value: 616,
        description: "Rust & Rain is a drama comic with theatrical and streaming adaptation potential.",
      },
      {
        title: "The Cartographer's Daughter",
        hero: "Elena Voss",
        type: "Comic",
        genre: "Action",
        pop: 61,
        value: 616,
        description: "The Cartographer's Daughter is a adventure comic with theatrical and streaming adaptation potential.",
      },
    ],
  },
  {
    id: "blackbriar-horror",
    name: "Blackbriar Horror Imprint",
    category: "Horror & Thriller Imprint",
    askPrice: 3400,
    annualCatalogRevenue: 260,
    description: "Horror & Thriller Imprint on the market: The Salt House, Night Shift at St. Brigid's, Copper Veins.",
    properties: [
      {
        title: "The Salt House",
        hero: "Mara Quinn",
        type: "Novel",
        genre: "Horror",
        pop: 64,
        value: 952,
        description: "The Salt House is a horror novel with theatrical and streaming adaptation potential.",
      },
      {
        title: "Night Shift at St. Brigid's",
        hero: "Dr. Owen Pace",
        type: "Novel",
        genre: "Horror",
        pop: 60,
        value: 952,
        description: "Night Shift at St. Brigid's is a horror novel with theatrical and streaming adaptation potential.",
      },
      {
        title: "Copper Veins",
        hero: "Detective Ruiz",
        type: "Novel",
        genre: "Thriller",
        pop: 57,
        value: 952,
        description: "Copper Veins is a thriller novel with theatrical and streaming adaptation potential.",
      },
    ],
  },
  {
    id: "lantern-tabletop",
    name: "Lantern Tabletop & RPG Guild",
    category: "Tabletop & RPG",
    askPrice: 2800,
    annualCatalogRevenue: 210,
    description: "Tabletop & RPG on the market: Realms of Emberfall, Starlane Freight, Hollow Crown Tactics.",
    properties: [
      {
        title: "Realms of Emberfall",
        hero: "The Ember Court",
        type: "Tabletop RPG",
        genre: "Fantasy",
        pop: 62,
        value: 784,
        description: "Realms of Emberfall is a fantasy tabletop rpg with theatrical and streaming adaptation potential.",
      },
      {
        title: "Starlane Freight",
        hero: "Captain Idris",
        type: "Board Game",
        genre: "Sci-Fi",
        pop: 56,
        value: 784,
        description: "Starlane Freight is a sci-fi board game with theatrical and streaming adaptation potential.",
      },
      {
        title: "Hollow Crown Tactics",
        hero: "Queen Maelis",
        type: "Board Game",
        genre: "Fantasy",
        pop: 54,
        value: 784,
        description: "Hollow Crown Tactics is a fantasy board game with theatrical and streaming adaptation potential.",
      },
    ],
  },
  {
    id: "gutterlight-noir",
    name: "Gutterlight Classic Pulp & Noir Library",
    category: "Classic Pulp & Noir",
    askPrice: 1800,
    annualCatalogRevenue: 140,
    description: "Classic Pulp & Noir on the market: The Velvet Alibi, Smoke on Delancey, The Brass Mask.",
    properties: [
      {
        title: "The Velvet Alibi",
        hero: "Nick Calder",
        type: "Pulp Novel",
        genre: "Mystery",
        pop: 52,
        value: 504,
        description: "The Velvet Alibi is a mystery pulp novel with theatrical and streaming adaptation potential.",
      },
      {
        title: "Smoke on Delancey",
        hero: "Vivian Cross",
        type: "Pulp Novel",
        genre: "Thriller",
        pop: 50,
        value: 504,
        description: "Smoke on Delancey is a thriller pulp novel with theatrical and streaming adaptation potential.",
      },
      {
        title: "The Brass Mask",
        hero: "The Mask",
        type: "Pulp Serial",
        genre: "Action",
        pop: 55,
        value: 504,
        description: "The Brass Mask is a action pulp serial with theatrical and streaming adaptation potential.",
      },
    ],
  },
  {
    id: "little-comet-kids",
    name: "Little Comet Kids & Animation Library",
    category: "Kids & Animation",
    askPrice: 5200,
    annualCatalogRevenue: 430,
    description: "Kids & Animation on the market: Pip and the Pebble Patrol, Moonberry Meadow, Captain Puddle.",
    properties: [
      {
        title: "Pip and the Pebble Patrol",
        hero: "Pip",
        type: "Animated Series",
        genre: "Animation",
        pop: 68,
        value: 1456,
        description: "Pip and the Pebble Patrol is a animation animated series with theatrical and streaming adaptation potential.",
      },
      {
        title: "Moonberry Meadow",
        hero: "Lulu Moonberry",
        type: "Picture Book",
        genre: "Animation",
        pop: 63,
        value: 1456,
        description: "Moonberry Meadow is a animation picture book with theatrical and streaming adaptation potential.",
      },
      {
        title: "Captain Puddle",
        hero: "Captain Puddle",
        type: "Animated Series",
        genre: "Comedy",
        pop: 60,
        value: 1456,
        description: "Captain Puddle is a comedy animated series with theatrical and streaming adaptation potential.",
      },
    ],
  },
  {
    id: "clockwork-toys",
    name: "Clockwork Toys & Board Games",
    category: "Toys & Board Games",
    askPrice: 4600,
    annualCatalogRevenue: 390,
    description: "Toys & Board Games on the market: Gearbots, Dragonkeep, Pocket Racers.",
    properties: [
      {
        title: "Gearbots",
        hero: "Bolt-7",
        type: "Toy Line",
        genre: "Action",
        pop: 66,
        value: 1288,
        description: "Gearbots is a action toy line with theatrical and streaming adaptation potential.",
      },
      {
        title: "Dragonkeep",
        hero: "Sir Aldric",
        type: "Board Game",
        genre: "Fantasy",
        pop: 59,
        value: 1288,
        description: "Dragonkeep is a fantasy board game with theatrical and streaming adaptation potential.",
      },
      {
        title: "Pocket Racers",
        hero: "Rex Turbo",
        type: "Toy Line",
        genre: "Action",
        pop: 57,
        value: 1288,
        description: "Pocket Racers is a action toy line with theatrical and streaming adaptation potential.",
      },
    ],
  },
  {
    id: "meridian-literary",
    name: "Meridian Literary House",
    category: "Literary Fiction & Novels",
    askPrice: 5800,
    annualCatalogRevenue: 410,
    description: "Literary Fiction & Novels on the market: The Glass Orchard, Wintering, A Map of Small Hours.",
    properties: [
      {
        title: "The Glass Orchard",
        hero: "Ana Beltran",
        type: "Novel",
        genre: "Drama",
        pop: 65,
        value: 1624,
        description: "The Glass Orchard is a drama novel with theatrical and streaming adaptation potential.",
      },
      {
        title: "Wintering",
        hero: "Tomas Reeve",
        type: "Novel",
        genre: "Drama",
        pop: 62,
        value: 1624,
        description: "Wintering is a drama novel with theatrical and streaming adaptation potential.",
      },
      {
        title: "A Map of Small Hours",
        hero: "June Harlow",
        type: "Novel",
        genre: "Drama",
        pop: 58,
        value: 1624,
        description: "A Map of Small Hours is a drama novel with theatrical and streaming adaptation potential.",
      },
    ],
  },
  {
    id: "orion-scifi-fantasy",
    name: "Orion Reach Sci-Fi & Fantasy Press",
    category: "Sci-Fi & Fantasy Novels",
    askPrice: 9500,
    annualCatalogRevenue: 760,
    description: "Sci-Fi & Fantasy Novels on the market: The Ninth Meridian, Crown of Cinders, The Quiet Engines.",
    properties: [
      {
        title: "The Ninth Meridian",
        hero: "Sera Lune",
        type: "Novel",
        genre: "Sci-Fi",
        pop: 72,
        value: 2660,
        description: "The Ninth Meridian is a sci-fi novel with theatrical and streaming adaptation potential.",
      },
      {
        title: "Crown of Cinders",
        hero: "Kael Durn",
        type: "Novel",
        genre: "Fantasy",
        pop: 75,
        value: 2660,
        description: "Crown of Cinders is a fantasy novel with theatrical and streaming adaptation potential.",
      },
      {
        title: "The Quiet Engines",
        hero: "Ivo Marsh",
        type: "Novel",
        genre: "Sci-Fi",
        pop: 68,
        value: 2660,
        description: "The Quiet Engines is a sci-fi novel with theatrical and streaming adaptation potential.",
      },
    ],
  },
  {
    id: "sakura-manga",
    name: "Sakura Gate Manga & Anime",
    category: "Anime & Manga",
    askPrice: 18000,
    annualCatalogRevenue: 1500,
    description: "Anime & Manga on the market: Blade of the Falling Star, Spirit Tram, Mecha Harbor.",
    properties: [
      {
        title: "Blade of the Falling Star",
        hero: "Renji Kuro",
        type: "Manga",
        genre: "Action",
        pop: 80,
        value: 5040,
        description: "Blade of the Falling Star is a action manga with theatrical and streaming adaptation potential.",
      },
      {
        title: "Spirit Tram",
        hero: "Hana Ito",
        type: "Anime",
        genre: "Fantasy",
        pop: 76,
        value: 5040,
        description: "Spirit Tram is a fantasy anime with theatrical and streaming adaptation potential.",
      },
      {
        title: "Mecha Harbor",
        hero: "Unit 04",
        type: "Anime",
        genre: "Sci-Fi",
        pop: 73,
        value: 5040,
        description: "Mecha Harbor is a sci-fi anime with theatrical and streaming adaptation potential.",
      },
    ],
  },
  {
    id: "ironwood-comics",
    name: "Ironwood Comics Universe",
    category: "Major Comics",
    askPrice: 42000,
    annualCatalogRevenue: 3200,
    description: "Major Comics on the market: Valkyr Prime, The Lantern Society, Ironwood Knights, Nova Circuit.",
    properties: [
      {
        title: "Valkyr Prime",
        hero: "Valkyr",
        type: "Comic",
        genre: "Superhero",
        pop: 86,
        value: 11760,
        description: "Valkyr Prime is a superhero comic with theatrical and streaming adaptation potential.",
      },
      {
        title: "The Lantern Society",
        hero: "Doctor Lumen",
        type: "Comic",
        genre: "Superhero",
        pop: 82,
        value: 11760,
        description: "The Lantern Society is a superhero comic with theatrical and streaming adaptation potential.",
      },
      {
        title: "Ironwood Knights",
        hero: "Sir Garrick",
        type: "Comic",
        genre: "Fantasy",
        pop: 78,
        value: 11760,
        description: "Ironwood Knights is a fantasy comic with theatrical and streaming adaptation potential.",
      },
      {
        title: "Nova Circuit",
        hero: "Circuit",
        type: "Comic",
        genre: "Sci-Fi",
        pop: 75,
        value: 11760,
        description: "Nova Circuit is a sci-fi comic with theatrical and streaming adaptation potential.",
      },
    ],
  },
  {
    id: "atlas-game-vault",
    name: "Atlas Interactive Game Vault",
    category: "Major Video Game Vault",
    askPrice: 65000,
    annualCatalogRevenue: 5100,
    description: "Major Video Game Vault on the market: Kingdoms of Vael, Iron Horizon, Deep Signal.",
    properties: [
      {
        title: "Kingdoms of Vael",
        hero: "Queen Seraphine",
        type: "Video game",
        genre: "Fantasy",
        pop: 88,
        value: 18200,
        description: "Kingdoms of Vael is a fantasy video game with theatrical and streaming adaptation potential.",
      },
      {
        title: "Iron Horizon",
        hero: "Major Cole Voss",
        type: "Video game",
        genre: "Action",
        pop: 84,
        value: 18200,
        description: "Iron Horizon is a action video game with theatrical and streaming adaptation potential.",
      },
      {
        title: "Deep Signal",
        hero: "Dr. Nadia Ferro",
        type: "Video game",
        genre: "Sci-Fi",
        pop: 80,
        value: 18200,
        description: "Deep Signal is a sci-fi video game with theatrical and streaming adaptation potential.",
      },
    ],
  },
  {
    id: "crown-literary-estate",
    name: "Crown Literary Estates",
    category: "Major Literary & Genre Estate",
    askPrice: 24000,
    annualCatalogRevenue: 1900,
    description: "Major Literary & Genre Estate on the market: The Silver Coast Saga, House of Larkspur, The Ember Detective.",
    properties: [
      {
        title: "The Silver Coast Saga",
        hero: "Captain Adair",
        type: "Novel Series",
        genre: "Action",
        pop: 81,
        value: 6720,
        description: "The Silver Coast Saga is a adventure novel series with theatrical and streaming adaptation potential.",
      },
      {
        title: "House of Larkspur",
        hero: "Imogen Lark",
        type: "Novel Series",
        genre: "Drama",
        pop: 77,
        value: 6720,
        description: "House of Larkspur is a drama novel series with theatrical and streaming adaptation potential.",
      },
      {
        title: "The Ember Detective",
        hero: "Inspector Lark",
        type: "Novel Series",
        genre: "Mystery",
        pop: 74,
        value: 6720,
        description: "The Ember Detective is a mystery novel series with theatrical and streaming adaptation potential.",
      },
    ],
  }
];

export const INVESTOR_ROUNDS = [
  {
    id: "angel",
    round: "Angel",
    name: "Westside Media Angels",
    equityPct: 8,
    valuationMult: 1.0,
    minRaise: 1500,
    expectation: "Release at least 2 profitable films over the next 2 years.",
  },
  {
    id: "vc",
    round: "Venture Capital",
    name: "Catalyst Entertainment Ventures",
    equityPct: 15,
    valuationMult: 1.1,
    minRaise: 5000,
    expectation: "Grow studio valuation by 25%+ within 24 months.",
  },
  {
    id: "strategic",
    round: "Strategic Equity",
    name: "Pacific Global Media Partners",
    equityPct: 20,
    valuationMult: 1.2,
    minRaise: 10000,
    expectation: "Expand franchise & international distribution footprint.",
  },
];

// Idempotent initializer — safe for existing saves; never advances RNG or mutates historical films.
export function autoLicenseFlag(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}

export function filmAutoLicenseEnabled(s, f) {
  if (f && f.autoLicense != null && f.autoLicense !== "")
    return autoLicenseFlag(f.autoLicense);
  return autoLicenseFlag(s?.corporate?.autoLicenseDefault);
}

export function initCorporate(s) {
  if (!s) return null;
  ensureStudioIdentity(s);
  if (!s.corporate) {
    s.corporate = {
      subsidiaries: [],
      ipCatalogs: EXTERNAL_IP_CATALOGS.map((c) => ({
        ...c,
        properties: c.properties.map((p) => ({ ...p })),
        acquired: false,
        acquiredWeek: null,
        subsidiaryId: null,
      })),
      investors: [],
      founderEquityPct: 100,
      dividends: [],
      execComp: {
        ceoSalary: 0,
        bonusPoolPct: 5,
        equityGrantPct: 0,
        totalPaid: 0,
        lastPaidWeek: 0,
      },
      autoLicenseDefault: false,
      autoLicenseLog: [],
      seq: 0,
    };
  }
  const c = s.corporate;
  c.subsidiaries ??= [];
  c.investors ??= [];
  c.dividends ??= [];
  c.autoLicenseLog ??= [];
  c.autoLicenseDefault = autoLicenseFlag(c.autoLicenseDefault);
  c.seq ??= c.subsidiaries.length + c.investors.length;
  ensurePostHouseState(s);
  if (typeof c.founderEquityPct !== "number") {
    const ext = sum(c.investors, (inv) => inv.equityPct || 0);
    c.founderEquityPct = Math.max(10, 100 - ext);
  }
  c.execComp ??= {
    ceoSalary: 0,
    bonusPoolPct: 5,
    equityGrantPct: 0,
    totalPaid: 0,
    lastPaidWeek: 0,
  };
  if (!Array.isArray(c.ipCatalogs) || !c.ipCatalogs.length) {
    c.ipCatalogs = EXTERNAL_IP_CATALOGS.map((cat) => ({
      ...cat,
      properties: cat.properties.map((p) => ({ ...p })),
      acquired: false,
      acquiredWeek: null,
      subsidiaryId: null,
    }));
  } else {
    for (const def of EXTERNAL_IP_CATALOGS) {
      if (!c.ipCatalogs.some((x) => x.id === def.id)) {
        c.ipCatalogs.push({
          ...def,
          properties: def.properties.map((p) => ({ ...p })),
          acquired: false,
          acquiredWeek: null,
          subsidiaryId: null,
        });
      }
    }
  }
  return c;
}

export function quoteRivalStudio(s, companyIndex) {
  const company = s.companies?.[companyIndex];
  if (!company) return null;
  const simFilms = (s.competition || []).filter(
    (x) => x.company === companyIndex && x.release <= s.week,
  );
  const simGross = sum(simFilms, (x) => (x.dom || 0) + (x.int || 0));
  const hist = historicalStudioLibrary(s, company.label);

  const filmCount = simFilms.length + hist.count;
  const libraryGross = simGross + hist.lifetimeGross;

  // Sequel titles that broke out for a rival ("Now You See Me 2") are listed
  // under their parent franchise, deduplicated.
  const franchiseNames = new Map();
  for (const t of [...(company.brands || []).map((b) => b.title), ...hist.franchises]) {
    const name = normalizeFranchiseName(t);
    const k = franchiseKey(name);
    if (name && !franchiseNames.has(k)) franchiseNames.set(k, name);
  }
  const franchises = [...franchiseNames.values()];
  const brandCount = franchises.length;

  const { year, month } = simDate(s);
  const parentCompany = company.acquired
    ? s.studio
    : parentAtDate(company.label, year, month) || "Independent";
  const isIndependent =
    !parentCompany ||
    parentCompany === "Independent" ||
    parentCompany.includes("Independent") ||
    parentCompany === company.label;
  const requiresParentApproval = !isIndependent && !company.acquired;

  // Dynamic fundamentals-based valuation (operating + library/IP + streaming + cash - debt + control premium).
  const dyn = computeRivalStudioValuation(s, companyIndex, { requiresParentApproval });
  const price = dyn.equityBuyoutPrice;
  // Catalog licensing revenue follows library fundamentals, not the buyout price, so a
  // $100B+ mega-studio purchase never turns into a multi-billion quarterly cash faucet.
  const annualCatalogRevenue = Math.max(
    1800,
    Math.round((dyn.licensingRevenue + hist.count * 420 + brandCount * 650) / 100) * 100,
  );

  const val = studioValuation(s);
  const acquirerScale = Math.max(val.total || 0, s.cash || 0);
  const minRep = requiresParentApproval ? 65 : 25;
  const minScale = requiresParentApproval ? Math.round(price * 0.45) : Math.round(price * 0.2);
  const isSandboxFree = s.mode === "Sandbox" && Boolean(s.rules?.unlimited);
  let eligible = true;
  let eligibilityReason = requiresParentApproval
    ? "Parent approval ready (" + parentCompany + ")"
    : "Independent · Open to acquisition";
  if (company.acquired) {
    eligible = false;
    eligibilityReason = "Owned Subsidiary";
  } else if (!isSandboxFree) {
    if ((s.rep || 0) < minRep) {
      eligible = false;
      eligibilityReason = requiresParentApproval
        ? "Requires " + parentCompany + " divestiture approval (Rep " + minRep + "+)"
        : "Requires Studio Reputation " + minRep + "+";
    } else if (acquirerScale < minScale && (s.cash || 0) < price) {
      eligible = false;
      eligibilityReason = requiresParentApproval
        ? parentCompany + " requires acquirer scale >= " + money(minScale)
        : "Requires acquirer scale >= " + money(minScale);
    }
  }

  return {
    companyIndex,
    label: company.label,
    displayName: studioDisplayName(company.label, year, month),
    focus: hist.focus || company.focus || "General",
    tier: hist.tier,
    parentCompany,
    requiresParentApproval,
    eligible,
    eligibilityReason,
    prestige: company.prestige || 30,
    filmCount,
    historicalFilmCount: hist.count,
    simulatedFilmCount: simFilms.length,
    libraryGross,
    brandCount,
    franchises,
    price,
    valuation: dyn,
    valuationBadge: dyn.badge,
    annualCatalogRevenue,
    acquired: !!company.acquired,
  };
}

export function effectiveIpCatalogPrice(s, cat) {
  const { year } = simDate(s || { year: 2026, week: 0 });
  const scaled = Math.round((cat.askPrice * historicalValuationScale(year)) / 100) * 100;
  const eraPrice = Math.max(500, scaled);
  const ownedIp = ownedMarketplaceIpForPublisher(s, cat).totalK;
  return Math.max(eraPrice, ownedIp);
}

export function acquireIpCatalog(s, catalogId, pay, financing = null) {
  const c = initCorporate(s);
  const cat = c.ipCatalogs.find((x) => x.id === catalogId);
  check(cat && !cat.acquired, "IP catalog unavailable or already acquired");
  const price = effectiveIpCatalogPrice(s, cat);
  const useStructured =
    financing &&
    ((Number(financing.debtPct) || 0) > 0 || (Number(financing.equityPct) || 0) > 0);
  let financingRecord = null;
  if (useStructured) {
    financingRecord = financeAcquisition(
      s,
      {
        targetName: cat.name,
        price,
        cashPct: Number(financing.cashPct) || 0,
        debtPct: Number(financing.debtPct) || 0,
        equityPct: Number(financing.equityPct) || 0,
      },
      pay,
      s.cash,
    );
  } else {
    pay(s, null, "IP Acquisition · " + cat.name, -price);
  }

  const subId = ++c.seq;
  const ipIds = [];
  const brandIds = [];
  s.empire ??= { ips: [], networks: [], staff: [], reports: [] };
  const nextIpId = () =>
    s.empire.ips.reduce((m, x) => Math.max(m, x.id || 0), 0) + 1;

  for (const prop of cat.properties) {
    let brand = s.brands.find(
      (b) => !b.deleted && b.title.toLowerCase() === prop.title.toLowerCase(),
    );
    if (!brand) {
      brand = {
        id: s.brands.length,
        title: prop.title,
        genre: genres.includes(prop.genre) ? prop.genre : "Action",
        recognition: clamp(Math.round(prop.pop * 0.7)),
        fatigue: 0,
        entries: 0,
        gross: 0,
        subsidiaryId: subId,
      };
      fillBrandProfileDefaults(brand);
      s.brands.push(brand);
    } else {
      brand.subsidiaryId ??= subId;
    }
    brandIds.push(brand.id);

    const ipId = nextIpId();
    s.empire.ips.push({
      id: ipId,
      title: prop.title,
      hero: prop.hero,
      description: prop.description,
      type: prop.type,
      genre: brand.genre,
      holder: s.studio,
      pop: prop.pop,
      value: prop.value,
      deal: "Purchase",
      rightsScope: "Full IP Ownership",
      brand: brand.id,
      subsidiaryId: subId,
      end: 0,
      deadline: 0,
    });
    ipIds.push(ipId);
  }

  const sub = {
    id: subId,
    name: cat.name,
    kind: "IP Publisher",
    canBeFilmLabel: true,
    canBeTvLabel: true,
    acquiredWeek: s.week,
    purchasePrice: price,
    companyIndex: null,
    libraryFilmIds: [],
    ipIds,
    brandIds,
    annualCatalogRevenue: cat.annualCatalogRevenue,
    valuation: Math.round(price * 0.85),
    active: true,
    totalRevenue: 0,
    totalCosts: price,
    financingId: financingRecord?.id || null,
    nameHistory: [],
  };
  c.subsidiaries.push(sub);
  cat.acquired = true;
  cat.acquiredWeek = s.week;
  cat.subsidiaryId = subId;
  s.rep = clamp((s.rep || 0) + 3);
  news(
    s,
    s.studio +
      " acquires " +
      cat.name +
      " (" +
      cat.properties.length +
      " properties) for " +
      money(price),
  );
  return sub;
}

export function acquireRivalStudio(s, companyIndex, pay, financing = null) {
  const c = initCorporate(s);
  const idx = +companyIndex;
  const company = s.companies?.[idx];
  check(company && !company.acquired, "Rival studio unavailable or already acquired");
  const q = quoteRivalStudio(s, idx);
  check(q.eligible, q.eligibilityReason || "Acquisition not approved");
  const useStructured =
    financing &&
    ((Number(financing.debtPct) || 0) > 0 || (Number(financing.equityPct) || 0) > 0);
  let financingRecord = null;
  if (useStructured) {
    financingRecord = financeAcquisition(
      s,
      {
        targetName: q.displayName || company.label,
        price: q.price,
        cashPct: Number(financing.cashPct) || 0,
        debtPct: Number(financing.debtPct) || 0,
        equityPct: Number(financing.equityPct) || 0,
      },
      pay,
      s.cash,
    );
  } else {
    pay(s, null, "Studio Acquisition · " + company.label, -q.price);
  }

  const subId = ++c.seq;
  company.acquired = true;
  company.parent = s.studio;
  company.acquiredWeek = s.week;
  company.subsidiaryId = subId;

  // Link historical rival films as acquired catalog WITHOUT copying into s.films
  // and WITHOUT double-counting historical box office as new cash receipts.
  const libraryFilmIds = [];
  for (const x of s.competition || []) {
    if (x.company === idx) {
      x.acquiredByPlayer = true;
      x.subsidiaryId = subId;
      libraryFilmIds.push(x.id);
    }
  }

  // Transfer rival franchises (simulated + historical IP) into player brands tagged with subsidiaryId
  const brandIds = [];
  const allRivalBrands = [
    ...(company.brands || []),
    ...q.franchises
      .filter((t) => !(company.brands || []).some((b) => franchiseKey(normalizeFranchiseName(b.title)) === franchiseKey(t)))
      .map((t) => ({ title: t, genre: "Action", recognition: 72 })),
  ];
  const transferred = new Set();
  for (const raw of allRivalBrands) {
    const rb = { ...raw, title: raw.renamed ? raw.title : normalizeFranchiseName(raw.title) };
    const familyKey = franchiseKey(rb.title);
    if (!rb.title || transferred.has(familyKey)) continue;
    transferred.add(familyKey);
    let existing = s.brands.find(
      (b) => !b.deleted && franchiseKey(normalizeFranchiseName(b.title)) === familyKey,
    );
    if (!existing) {
      existing = {
        id: s.brands.length,
        title: rb.title,
        genre: genres.includes(rb.genre) ? rb.genre : "Action",
        recognition: clamp(rb.recognition || 55),
        fatigue: 0,
        entries: 0,
        gross: 0,
        subsidiaryId: subId,
        acquiredFrom: company.label,
        description: "Acquired from " + company.label,
        characters: "",
        canon: "",
        loyalty: 0,
        confidence: 50,
        universe: null,
        hiatus: false,
        hiatusSince: null,
        rebootCount: 0,
      };
      s.brands.push(existing);
    } else {
      existing.subsidiaryId ??= subId;
      fillBrandProfileDefaults(existing);
    }
    brandIds.push(existing.id);
  }

  // Transfer any IP held by the rival studio to the player's parent studio
  const ipIds = [];
  for (const ip of s.empire?.ips || []) {
    if (ip.holder === company.label) {
      ip.holder = s.studio;
      ip.deal = "Purchase";
      ip.subsidiaryId = subId;
      ipIds.push(ip.id);
    }
  }

  const sub = {
    id: subId,
    name: company.label,
    kind: "Rival Studio",
    canBeFilmLabel: true,
    canBeTvLabel: true,
    acquiredWeek: s.week,
    purchasePrice: q.price,
    companyIndex: idx,
    libraryFilmIds,
    historicalFilmCount: q.historicalFilmCount || 0,
    ipIds,
    brandIds,
    annualCatalogRevenue: q.annualCatalogRevenue,
    valuation: Math.round(q.price * 0.9),
    active: true,
    totalRevenue: 0,
    totalCosts: q.price,
    financingId: financingRecord?.id || null,
    nameHistory: [],
  };
  // Existing exclusive third-party streaming contracts stay honoured until they expire;
  // only future releases follow the new owner.
  sub.honoredStreamingContracts = honorExistingStreamingContracts(s, idx);
  c.subsidiaries.push(sub);
  if (s.empire) syncStreamingPlatforms(s);
  s.rep = clamp((s.rep || 0) + 5);
  news(
    s,
    s.studio +
      " acquires " +
      company.label +
      " (" +
      libraryFilmIds.length +
      " library films, " +
      brandIds.length +
      " franchises) for " +
      money(q.price),
  );
  return sub;
}

// Founded-label kinds. Legacy IDs stay valid so existing saves keep loading.
export const LEGACY_FOUNDED_SUBSIDIARY_KINDS = [
  "Imprint",
  "Specialty Label",
  "Animation Division",
  "Genre Label",
];
export const FILM_LABEL_SUBSIDIARY_KINDS = [
  ...LEGACY_FOUNDED_SUBSIDIARY_KINDS,
  "Distribution Arm",
  "Animation Studio",
  "Prestige / Arthouse Label",
  "Genre / Horror Label",
  "Documentary & Non-Fiction Label",
  "International / Co-Production Arm",
  "Streaming & Digital Studio",
];
export const OPERATING_DIVISION_SUBSIDIARY_KINDS = [
  "Television Studio",
  "IP, Licensing & Consumer Products Arm",
  "Entertainment & Venues Division",
  "Technology & R&D Division",
  "Studio Facilities & Lots Division",
  "Interactive & Gaming Division",
  POST_HOUSE_KIND,
  MARKETING_AGENCY_KIND,
  MUSIC_LABEL_KIND,
  HOME_ENTERTAINMENT_KIND,
  INTERNATIONAL_SALES_KIND,
  TALENT_AGENCY_KIND,
  FILM_FINANCE_KIND,
];
export const FOUNDED_SUBSIDIARY_KINDS = [
  ...FILM_LABEL_SUBSIDIARY_KINDS,
  ...OPERATING_DIVISION_SUBSIDIARY_KINDS,
];
export const SUBSIDIARY_TYPE_DEFS = Object.fromEntries([
  ...FILM_LABEL_SUBSIDIARY_KINDS.filter((kind) => kind !== DISTRIBUTION_ARM_KIND).map((kind) => [kind, { kind, canBeFilmLabel: true, canBeTvLabel: true }]),
  [DISTRIBUTION_ARM_KIND, { kind: DISTRIBUTION_ARM_KIND, canBeFilmLabel: false, canBeTvLabel: false }],
  ["Television Studio", { kind: "Television Studio", canBeFilmLabel: false, canBeTvLabel: true }],
  ...OPERATING_DIVISION_SUBSIDIARY_KINDS.filter((kind) => kind !== "Television Studio").map((kind) => [
    kind,
    { kind, canBeFilmLabel: false, canBeTvLabel: false },
  ]),
  ["Animation", { kind: "Animation", canBeFilmLabel: true, canBeTvLabel: true }],
  ["Rival Studio", { kind: "Rival Studio", canBeFilmLabel: true, canBeTvLabel: true }],
  ["IP Publisher", { kind: "IP Publisher", canBeFilmLabel: true, canBeTvLabel: true }],
]);
const FOUNDED_SUBSIDIARY_KIND_SET = new Set([...FOUNDED_SUBSIDIARY_KINDS, "Animation"]);

export function resolveFoundedSubsidiaryKind(kindInput) {
  const raw = String(kindInput || "").trim();
  return FOUNDED_SUBSIDIARY_KIND_SET.has(raw) ? raw : "Imprint";
}

export function subsidiaryTypeDef(kind) {
  return SUBSIDIARY_TYPE_DEFS[kind] || { kind: kind || "Imprint", canBeFilmLabel: true, canBeTvLabel: true };
}

export function subsidiaryCanBeFilmLabel(sub) {
  if (!sub) return false;
  if (sub.kind === DISTRIBUTION_ARM_KIND) return false;
  if (typeof sub.canBeFilmLabel === "boolean") return sub.canBeFilmLabel;
  return subsidiaryTypeDef(sub.kind).canBeFilmLabel;
}

export function subsidiaryCanBeTvLabel(sub) {
  if (!sub) return false;
  if (sub.kind === DISTRIBUTION_ARM_KIND) return false;
  if (typeof sub.canBeTvLabel === "boolean") return sub.canBeTvLabel;
  return subsidiaryTypeDef(sub.kind).canBeTvLabel;
}

export function stampSubsidiaryLabelFlags(sub) {
  if (!sub) return sub;
  const def = subsidiaryTypeDef(sub.kind);
  if (sub.kind === DISTRIBUTION_ARM_KIND) {
    sub.canBeFilmLabel = false;
    sub.canBeTvLabel = false;
    return sub;
  }
  if (typeof sub.canBeFilmLabel !== "boolean") sub.canBeFilmLabel = def.canBeFilmLabel;
  if (typeof sub.canBeTvLabel !== "boolean") sub.canBeTvLabel = def.canBeTvLabel;
  return sub;
}

export function createSubsidiary(s, nameInput, kindInput, pay) {
  const c = initCorporate(s);
  const label = String(nameInput || "").trim();
  check(label.length >= 2 && label.length <= 50, "Enter a subsidiary name (2-50 chars)");
  check(
    !c.subsidiaries.some((x) => x.name.toLowerCase() === label.toLowerCase()),
    "Subsidiary already exists",
  );
  const kind = resolveFoundedSubsidiaryKind(kindInput);
  const setupCost = 250;
  pay(s, null, "Subsidiary formation · " + label, -setupCost);
  const def = subsidiaryTypeDef(kind);
  const sub = {
    id: ++c.seq,
    name: label,
    kind,
    canBeFilmLabel: def.canBeFilmLabel,
    canBeTvLabel: def.canBeTvLabel,
    acquiredWeek: s.week,
    purchasePrice: setupCost,
    companyIndex: null,
    libraryFilmIds: [],
    ipIds: [],
    brandIds: [],
    annualCatalogRevenue: 0,
    valuation: setupCost,
    active: true,
    totalRevenue: 0,
    totalCosts: setupCost,
    nameHistory: [],
  };
  c.subsidiaries.push(sub);
  if (kind === "Distribution Arm") initDistribution(s);
  news(s, s.studio + " launches subsidiary label " + label + " (" + kind + ")");
  return sub;
}

function rollSubsidiaryTitlesToParent(s, sub) {
  const id = String(sub.id);
  for (const film of s.films || []) {
    if (film && film.subsidiaryId != null && String(film.subsidiaryId) === id) {
      if (filmHasReleased(s, film)) stampFilmReleaseLabel(s, film);
      delete film.subsidiaryId;
    }
    removeLabelFromFilmCoLabels(film, id);
  }
  for (const show of s.television?.series || []) {
    if (show && show.subsidiaryId != null && String(show.subsidiaryId) === id) show.subsidiaryId = null;
  }
  for (const rec of s.corporate?.acquiredLibrary || []) {
    if (rec && rec.subsidiaryId != null && String(rec.subsidiaryId) === id) {
      if (!rec.releaseLabel) rec.releaseLabel = rec.acquiredFrom || sub.name;
      rec.subsidiaryId = null;
    }
  }
  for (const film of s.competition || []) {
    if (film && film.subsidiaryId != null && String(film.subsidiaryId) === id) film.subsidiaryId = null;
  }
  for (const brand of s.brands || []) {
    if (brand && brand.subsidiaryId != null && String(brand.subsidiaryId) === id) brand.subsidiaryId = null;
  }
  for (const ip of s.empire?.ips || []) {
    if (ip && ip.subsidiaryId != null && String(ip.subsidiaryId) === id) ip.subsidiaryId = null;
  }
}

export function foldSubsidiary(s, subsidiaryId) {
  const c = initCorporate(s);
  const sub = (c.subsidiaries || []).find((x) => x && String(x.id) === String(subsidiaryId) && x.active !== false);
  check(sub, "Active subsidiary not found");
  syncAcquiredLibrary(s);
  rollSubsidiaryTitlesToParent(s, sub);
  sub.active = false;
  sub.foldedWeek = s.week || 0;
  news(s, s.studio + " folded subsidiary " + sub.name + ". Its films, series, and catalog titles returned to the main studio.");
  return sub;
}

export function renameSubsidiary(s, subsidiaryId, nameInput) {
  const c = initCorporate(s);
  const sub = (c.subsidiaries || []).find((x) => x && String(x.id) === String(subsidiaryId) && x.active !== false);
  check(sub, "Active subsidiary not found");
  ensureSubsidiaryIdentity(sub);
  const next = String(nameInput ?? "").trim();
  check(next, "Enter a subsidiary name");
  check(next.length <= SUBSIDIARY_NAME_MAX, "Subsidiary name must be " + SUBSIDIARY_NAME_MAX + " characters or fewer");
  if (next === sub.name) return { id: sub.id, from: sub.name, to: next };
  check(
    !subsidiaryNameTaken(s, next, sub),
    "That name is already used by your studio, another subsidiary, or a rival studio",
  );
  const from = sub.name;
  retargetSubsidiaryDisplayName(s, sub, from, next);
  sub.nameHistory.push({ from, to: next, week: s.week || 0 });
  sub.name = next;
  news(s, s.studio + " renamed " + from + " to " + next);
  return { id: sub.id, from, to: next };
}

// Merge one subsidiary into another. Everything the merged subsidiary owns moves to the
// survivor; the merged subsidiary stays in the list, inactive, as "merged into <survivor>".
// Free: no cost and no severance.
const isLabelSubsidiary = (sub) => subsidiaryCanBeFilmLabel(sub) || subsidiaryCanBeTvLabel(sub);

export function subsidiariesCanMerge(a, b) {
  if (!a || !b || String(a.id) === String(b.id)) return false;
  if (a.active === false || b.active === false) return false;
  const aLabel = isLabelSubsidiary(a);
  const bLabel = isLabelSubsidiary(b);
  if (aLabel || bLabel) return aLabel && bLabel;
  return String(a.kind || "") === String(b.kind || "");
}

export function mergeTargetsFor(s, subsidiaryId) {
  const sub = subsidiaryFor(s, subsidiaryId);
  if (!sub || sub.active === false) return [];
  return (s.corporate?.subsidiaries || []).filter((x) => subsidiariesCanMerge(sub, x));
}

function subsidiarySeatOf(s, id) {
  const seats = s.execSuite?.subsidiarySeats;
  if (!seats) return null;
  return seats[String(id)] ?? seats[id] ?? null;
}

export function mergeSubsidiary(s, d = {}, pay = null) {
  const c = initCorporate(s);
  const sourceId = d.subsidiaryId ?? d.id;
  const source = (c.subsidiaries || []).find((x) => x && String(x.id) === String(sourceId) && x.active !== false);
  check(source, "Active subsidiary not found");
  const targetId = d.targetId ?? d.into ?? d.survivorId;
  check(targetId != null && targetId !== "", "Choose the subsidiary to merge into");
  const target = (c.subsidiaries || []).find((x) => x && String(x.id) === String(targetId) && x.active !== false);
  check(target, "Choose an active subsidiary to merge into");
  check(String(target.id) !== String(source.id), "A subsidiary cannot merge into itself");
  if (isLabelSubsidiary(source) !== isLabelSubsidiary(target)) {
    check(false, "Film and TV labels can only merge with film and TV labels, and operating divisions only with the same kind of division");
  }
  check(
    subsidiariesCanMerge(source, target),
    "Operating divisions can only merge with the same kind of division",
  );

  // Optional new name for the combined company, validated like renameSubsidiary.
  const requested = String(d.name ?? d.newName ?? "").trim();
  const wantsRename = Boolean(requested) && requested !== target.name;
  if (wantsRename) {
    check(requested.length <= SUBSIDIARY_NAME_MAX, "Subsidiary name must be " + SUBSIDIARY_NAME_MAX + " characters or fewer");
    const key = normalizeName(requested);
    const ownNames = new Set([...subsidiaryKnownNames(source), ...subsidiaryKnownNames(target)].map((n) => normalizeName(n)));
    if (!ownNames.has(key)) {
      check(!subsidiaryNameTaken(s, requested, target), "That name is already used by your studio, another subsidiary, or a rival studio");
    }
  }

  // Leadership choice: which president stays.
  const sourceSeat = subsidiarySeatOf(s, source.id);
  const targetSeat = subsidiarySeatOf(s, target.id);
  let keep = String(d.keepPresident ?? "").trim();
  if (keep === String(source.id) || keep === "source" || keep === "merged") keep = "source";
  else if (keep === String(target.id) || keep === "survivor" || keep === "target") keep = "target";
  else if (keep === "none" || keep === "vacant") keep = "none";
  else if (!keep) keep = targetSeat || !sourceSeat ? "target" : "source";
  check(keep === "source" || keep === "target" || keep === "none", "Choose which president stays");

  syncAcquiredLibrary(s);
  const from = String(source.id);
  const to = target.id;
  const same = (v) => v != null && v !== "" && String(v) === from;
  const moved = { films: 0, coLabels: 0, series: 0, ips: 0, brands: 0, library: 0, agreements: 0 };

  for (const film of s.films || []) {
    if (!film) continue;
    if (filmHasReleased(s, film) && (same(film.subsidiaryId) || (Array.isArray(film.coLabels) && film.coLabels.some(same)))) {
      stampFilmReleaseLabel(s, film);
    }
    if (same(film.subsidiaryId)) {
      film.subsidiaryId = to;
      moved.films++;
    }
    const coHasSource = Array.isArray(film.coLabels) && film.coLabels.some(same);
    const coHasTarget = Array.isArray(film.coLabels) && film.coLabels.some((id) => id != null && String(id) === String(to));
    if (coHasSource || coHasTarget) {
      const leadIsTarget = film.subsidiaryId != null && String(film.subsidiaryId) === String(to);
      const next = [];
      for (const id of film.coLabels) {
        const mapped = same(id) ? to : id;
        if (mapped == null || mapped === "") continue;
        if (film.subsidiaryId != null && film.subsidiaryId !== "" && String(mapped) === String(film.subsidiaryId)) continue;
        if (leadIsTarget && String(mapped) === String(to)) continue;
        if (next.some((x) => String(x) === String(mapped))) continue;
        next.push(mapped);
      }
      film.coLabels = next;
      moved.coLabels++;
    }
  }
  for (const show of s.television?.series || []) {
    if (show && same(show.subsidiaryId)) {
      show.subsidiaryId = to;
      moved.series++;
    }
  }
  for (const ip of s.empire?.ips || []) {
    if (ip && same(ip.subsidiaryId)) {
      ip.subsidiaryId = to;
      moved.ips++;
    }
  }
  for (const brand of s.brands || []) {
    if (brand && same(brand.subsidiaryId)) {
      brand.subsidiaryId = to;
      moved.brands++;
    }
  }
  for (const rec of c.acquiredLibrary || []) {
    if (rec && same(rec.subsidiaryId)) {
      rec.subsidiaryId = to;
      moved.library++;
    }
  }
  for (const x of s.competition || []) {
    if (x && same(x.subsidiaryId)) x.subsidiaryId = to;
  }
  for (const company of s.companies || []) {
    if (company && same(company.subsidiaryId)) company.subsidiaryId = to;
  }
  for (const cat of c.ipCatalogs || []) {
    if (cat && same(cat.subsidiaryId)) cat.subsidiaryId = to;
  }
  const dist = s.distribution;
  if (dist && typeof dist === "object") {
    for (const list of [dist.agreements, dist.bookings, dist.settlements, dist.facilities, dist.rights]) {
      for (const rec of Array.isArray(list) ? list : []) {
        if (rec && same(rec.entityId)) {
          rec.entityId = to;
          if (list === dist.agreements) moved.agreements++;
        }
      }
    }
  }

  const union = (a, b) => {
    const out = Array.isArray(a) ? [...a] : [];
    for (const id of Array.isArray(b) ? b : []) if (!out.some((x) => String(x) === String(id))) out.push(id);
    return out;
  };
  target.ipIds = union(target.ipIds, source.ipIds);
  target.brandIds = union(target.brandIds, source.brandIds);

  // Names: the merged subsidiary's names resolve to the survivor from now on.
  ensureSubsidiaryIdentity(source);
  ensureSubsidiaryIdentity(target);
  const absorbed = new Set(Array.isArray(target.absorbedNames) ? target.absorbedNames : []);
  for (const n of [...subsidiaryKnownNames(source), ...(Array.isArray(source.absorbedNames) ? source.absorbedNames : [])]) {
    if (n && n !== target.name) absorbed.add(n);
  }
  target.absorbedNames = [...absorbed];

  const sourceName = source.name;
  const targetNameBefore = target.name;
  if (wantsRename) {
    retargetSubsidiaryDisplayName(s, target, target.name, requested);
    target.nameHistory.push({ from: target.name, to: requested, week: s.week || 0 });
    target.name = requested;
    target.absorbedNames = target.absorbedNames.filter((n) => n !== requested);
  }

  source.active = false;
  source.mergedWeek = s.week || 0;
  source.mergedInto = to;

  // Leadership
  let departed = null;
  let kept = null;
  if (s.execSuite) {
    const ex = s.execSuite;
    ex.subsidiarySeats ??= {};
    ex.history = Array.isArray(ex.history) ? ex.history : [];
    const sourceRole = "sub:" + source.id;
    const targetRole = "sub:" + target.id;
    const depart = (seat, subName) => {
      if (!seat) return;
      departed = seat;
      rememberDepartingProducerPresident(s, seat, seat === sourceSeat ? source.id : target.id);
      ex.history.push({
        week: s.week || 0,
        type: "Departed",
        name: seat.name,
        role: seat.title || "President, " + subName,
        severance: 0,
        reason: "Merged into " + target.name,
      });
    };
    if (keep === "source") {
      depart(targetSeat, targetNameBefore);
      if (sourceSeat) {
        sourceSeat.role = targetRole;
        sourceSeat.subsidiaryId = to;
        sourceSeat.title = "President, " + target.name;
        ex.subsidiarySeats[String(to)] = sourceSeat;
        kept = sourceSeat;
      } else {
        ex.subsidiarySeats[String(to)] = null;
      }
    } else if (keep === "none") {
      depart(targetSeat, targetNameBefore);
      depart(sourceSeat, sourceName);
      ex.subsidiarySeats[String(to)] = null;
    } else {
      depart(sourceSeat, sourceName);
      kept = targetSeat;
      if (targetSeat) {
        targetSeat.role = targetRole;
        targetSeat.subsidiaryId = to;
        if (wantsRename) targetSeat.title = "President, " + target.name;
      }
    }
    delete ex.subsidiarySeats[String(source.id)];
    if (source.id in ex.subsidiarySeats) delete ex.subsidiarySeats[source.id];
    syncProducerPresidentTenures(s);
    if (ex.seats && sourceRole in ex.seats) delete ex.seats[sourceRole];
    const extras = Array.isArray(ex.playerExtraRoles) ? ex.playerExtraRoles : [];
    const playerKept = kept && kept.holderType === "player";
    let nextExtras = extras.filter((r) => r !== sourceRole);
    if (keep === "source" || keep === "none") {
      nextExtras = nextExtras.filter((r) => r !== targetRole);
      if (keep === "source" && playerKept) nextExtras.push(targetRole);
    }
    ex.playerExtraRoles = nextExtras;
  }

  if (!s.opex || typeof s.opex !== "object") s.opex = {};
  if (!Array.isArray(s.opex.restructuringLog)) s.opex.restructuringLog = [];
  s.opex.restructuringLog.push({
    week: s.week || 0,
    type: "Merger",
    detail: "Merged " + sourceName + " into " + target.name + (wantsRename && targetNameBefore !== target.name ? " (combined as " + target.name + ")" : ""),
    cost: 0,
  });
  news(
    s,
    s.studio + " merged subsidiary " + sourceName + " into " + targetNameBefore +
      (wantsRename ? ", now operating as " + target.name : "") +
      ". Its films, series, IP, library titles, and agreements moved to " + target.name + ".",
  );
  return { source, target, moved, kept, departed, renamed: wantsRename };
}

// Subsidiary / label tagging shared by films (film.subsidiaryId) and TV series (show.subsidiaryId).
// null/undefined = Main Studio (parent). Cash always stays in the main studio balance (s.cash).
export function subsidiaryChoices(s, { includeInactive = false } = {}) {
  return (s.corporate?.subsidiaries || []).filter((x) => x && (includeInactive || x.active !== false));
}

export function subsidiaryFor(s, subsidiaryId) {
  if (subsidiaryId == null || subsidiaryId === "") return null;
  return (s.corporate?.subsidiaries || []).find((x) => x && String(x.id) === String(subsidiaryId)) || null;
}

export function subsidiaryNameFor(s, subsidiaryId) {
  const sub = subsidiaryFor(s, subsidiaryId);
  if (!sub) return null;
  if (sub.active === false && sub.mergedInto != null) {
    const survivor = resolveMergedSubsidiary(s, sub);
    return sub.name + " (merged into " + (survivor && survivor !== sub ? survivor.name : "another subsidiary") + ")";
  }
  return sub.name + (sub.active === false ? (sub.foldedWeek != null ? " (folded)" : " (divested)") : "");
}

// Multiple internal production labels: film.subsidiaryId is the lead label (null/undefined =
// Main Studio) and film.coLabels lists the other internal labels that co-produced the film.
const hasLabelId = (v) => v != null && v !== "";

export function filmCoLabelIds(f) {
  if (!f || !Array.isArray(f.coLabels)) return [];
  const out = [];
  for (const id of f.coLabels) {
    if (!hasLabelId(id)) continue;
    if (hasLabelId(f.subsidiaryId) && String(id) === String(f.subsidiaryId)) continue;
    if (out.some((x) => String(x) === String(id))) continue;
    out.push(id);
  }
  return out;
}

// Lead label first, then co-labels. Main Studio (null lead) is not listed.
export function filmLabelIds(f) {
  const lead = hasLabelId(f?.subsidiaryId) ? [f.subsidiaryId] : [];
  return [...lead, ...filmCoLabelIds(f)];
}

export function filmHasLabel(f, subsidiaryId) {
  if (!hasLabelId(subsidiaryId)) return false;
  return filmLabelIds(f).some((id) => String(id) === String(subsidiaryId));
}

// Entities the film's results are split across: the lead (null = Main Studio) plus co-labels.
export function filmAttributionEntities(f) {
  return [hasLabelId(f?.subsidiaryId) ? f.subsidiaryId : null, ...filmCoLabelIds(f)];
}

// Share (0..1) of the film attributed to one entity. subsidiaryId null/"" = Main Studio.
export function filmLabelShare(f, subsidiaryId) {
  const entities = filmAttributionEntities(f);
  const wantParent = !hasLabelId(subsidiaryId);
  const hit = entities.some((id) => (wantParent ? id == null : id != null && String(id) === String(subsidiaryId)));
  return hit ? 1 / entities.length : 0;
}

export function filmMatchesLabelFilter(f, filter) {
  if (!filter || filter === "all") return true;
  if (filter === "parent") return !hasLabelId(f?.subsidiaryId);
  return filmHasLabel(f, filter);
}

// Display names of every label on the film, lead first ("Lead / Co-label").
export function filmLabelNames(s, f, leadName) {
  const lead = leadName ?? (hasLabelId(f?.subsidiaryId) ? subsidiaryNameFor(s, f.subsidiaryId) : null) ?? s?.studio ?? "";
  const names = [lead];
  for (const id of filmCoLabelIds(f)) {
    const name = subsidiaryNameFor(s, id);
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

export function filmLabelsText(s, f, leadName) {
  return filmLabelNames(s, f, leadName).join(" / ");
}

function coLabelEligible(s, id) {
  const sub = subsidiaryFor(s, id);
  if (!sub || sub.active === false) return false;
  stampSubsidiaryLabelFlags(sub);
  return subsidiaryCanBeFilmLabel(sub);
}

// Replace the co-labels on a film. Keeps only eligible internal film labels, never the lead.
export function setFilmCoLabels(s, f, ids) {
  check(f, "Select a film");
  const list = Array.isArray(ids) ? ids : ids == null || ids === "" ? [] : [ids];
  const out = [];
  for (const raw of list) {
    if (!hasLabelId(raw) || raw === "parent") continue;
    const sub = subsidiaryFor(s, raw);
    check(sub, "Invalid co-label");
    if (hasLabelId(f.subsidiaryId) && String(sub.id) === String(f.subsidiaryId)) continue;
    check(sub.active !== false, "That subsidiary has been divested");
    stampSubsidiaryLabelFlags(sub);
    check(subsidiaryCanBeFilmLabel(sub), "That subsidiary is an operating division, not a film release label");
    if (!out.some((x) => String(x) === String(sub.id))) out.push(sub.id);
  }
  f.coLabels = out;
  return f;
}

// A removed label (folded, divested, or missing) leaves every film's co-labels. If it was the
// lead, the film returns to the Main Studio lead, matching the existing lead-removal behavior;
// its remaining co-labels stay.
export function removeLabelFromFilmCoLabels(f, subsidiaryId) {
  if (!f || !Array.isArray(f.coLabels)) return;
  f.coLabels = f.coLabels.filter((id) => String(id) !== String(subsidiaryId));
}

export function normalizeFilmCoLabels(s, f) {
  if (!f) return;
  // Old saves have no coLabels; readers treat that as none, so leave the field absent
  // rather than rewriting every film.
  if (f.coLabels === undefined) return;
  if (!Array.isArray(f.coLabels)) {
    f.coLabels = [];
    return;
  }
  f.coLabels = filmCoLabelIds(f).filter((id) => coLabelEligible(s, id));
}

function resolveSubsidiaryTarget(s, raw, { filmLabel = false, tvLabel = false } = {}) {
  if (raw === "" || raw == null || raw === "null" || raw === "parent") return null;
  const sub = subsidiaryFor(s, raw);
  check(sub, "Invalid subsidiary");
  check(sub.active !== false, "That subsidiary has been divested");
  stampSubsidiaryLabelFlags(sub);
  if (filmLabel) check(subsidiaryCanBeFilmLabel(sub), "That subsidiary is an operating division, not a film release label");
  if (tvLabel) check(subsidiaryCanBeTvLabel(sub), "That subsidiary cannot be used as a TV label");
  return sub.id;
}

const RELEASED_FILM_STAGES = new Set(["In theaters", "Streaming", "Library"]);

export function filmHasReleased(s, f) {
  if (!f) return false;
  if (RELEASED_FILM_STAGES.has(f.stage)) return true;
  const week = s?.week ?? 0;
  if (f.actualRelease != null && Number(f.actualRelease) <= week) return true;
  if (f.release != null && Array.isArray(f.weekly) && f.weekly.length) return true;
  if ((f.stage === "Sold" || f.indieSale) && f.release != null && f.release <= week) return true;
  return false;
}

function recordedOriginalStudio(f) {
  if (typeof f?.acquiredFrom === "string" && f.acquiredFrom.trim()) return f.acquiredFrom.trim();
  return "";
}

function isAcquiredOrLibraryFilm(f) {
  return Boolean(f?.acquiredCatalog || recordedOriginalStudio(f));
}

export function liveFilmLabelName(s, f) {
  if (f?.subsidiaryId != null && f.subsidiaryId !== "") {
    const sub = subsidiaryFor(s, f.subsidiaryId);
    if (sub?.name) return sub.name;
  }
  return s?.studio || "";
}

export function filmDisplayLabel(s, f) {
  if (!f) return s?.studio || "";
  if (!filmHasReleased(s, f)) return liveFilmLabelName(s, f);
  if (typeof f.releaseLabel === "string" && f.releaseLabel.trim()) return f.releaseLabel.trim();
  const original = recordedOriginalStudio(f);
  if (original && isAcquiredOrLibraryFilm(f)) return original;
  if (f.subsidiaryId != null && f.subsidiaryId !== "") {
    const sub = subsidiaryFor(s, f.subsidiaryId);
    if (sub?.name) return sub.name;
  }
  return studioNameAt(s, f.actualRelease ?? f.release ?? 0);
}

export function stampFilmReleaseLabel(s, f) {
  if (!f || f.company != null || !filmHasReleased(s, f)) return f;
  if (typeof f.releaseLabel === "string" && f.releaseLabel.trim()) return f;
  const original = recordedOriginalStudio(f);
  if (original && isAcquiredOrLibraryFilm(f)) {
    f.releaseLabel = original;
    return f;
  }
  f.releaseLabel = liveFilmLabelName(s, f) || filmDisplayLabel(s, f);
  return f;
}

export function backfillFilmReleaseLabels(s) {
  if (!s) return s;
  ensureStudioIdentity(s);
  const stampOne = (f) => {
    if (!f || !filmHasReleased(s, f)) return;
    if (typeof f.releaseLabel === "string" && f.releaseLabel.trim()) return;
    const original = recordedOriginalStudio(f);
    if (original && isAcquiredOrLibraryFilm(f)) {
      f.releaseLabel = original;
      return;
    }
    if (f.subsidiaryId != null && f.subsidiaryId !== "") {
      const sub = subsidiaryFor(s, f.subsidiaryId);
      if (sub?.name) {
        f.releaseLabel = sub.name;
        return;
      }
    }
    f.releaseLabel = studioNameAt(s, f.actualRelease ?? f.release ?? 0);
  };
  for (const f of s.films || []) {
    if (f?.company != null) continue;
    stampOne(f);
  }
  for (const f of s.corporate?.acquiredLibrary || []) stampOne(f);
  return s;
}

export function canEditFilmReleaseLabel(s, f) {
  if (!f || filmHasReleased(s, f)) return false;
  if (f.stage === "Cancelled" || f.stage === "Sold" || f.indieSale) return false;
  return true;
}

export function canClaimFilmRelease(s, f) {
  if (!f || !filmHasReleased(s, f)) return false;
  if (f.stage === "Sold" || f.indieSale || f.soldViaIndieAuction) return false;
  const label = filmDisplayLabel(s, f);
  return Boolean(label && label !== s.studio && isPlayerStudioName(s, label));
}

export function eligibleFilmLabelSubsidiaries(s) {
  return subsidiaryChoices(s).filter((sub) => subsidiaryCanBeFilmLabel(sub));
}

// The film label form posts one checkbox per co-label (coLabel_<id>) plus a hidden
// coLabelsPresent marker, so an empty selection clears the co-labels. Callers that do not
// send the marker (or send a coLabels array) leave or set them explicitly.
export function coLabelsFromForm(d) {
  if (!d) return undefined;
  if (d.coLabels !== undefined) return d.coLabels;
  if (d.coLabelsPresent !== "1" && d.coLabelsPresent !== 1 && d.coLabelsPresent !== true) return undefined;
  return Object.keys(d)
    .filter((k) => k.startsWith("coLabel_") && d[k] && d[k] !== "false" && d[k] !== "0")
    .map((k) => k.slice("coLabel_".length));
}

export function assignFilmSubsidiary(s, f, subsidiaryId, coLabels) {
  check(f, "Select a film");
  check(canEditFilmReleaseLabel(s, f), "The release label locks when the film is released");
  const id = resolveSubsidiaryTarget(s, subsidiaryId, { filmLabel: true });
  if (id == null) delete f.subsidiaryId;
  else f.subsidiaryId = id;
  if (coLabels !== undefined) setFilmCoLabels(s, f, coLabels);
  else if (Array.isArray(f.coLabels)) f.coLabels = filmCoLabelIds(f);
  return f;
}

export function claimFilmRelease(s, f, subsidiaryId) {
  check(f, "Select a film");
  check(filmHasReleased(s, f), "Only released films can claim a release");
  check(canClaimFilmRelease(s, f), "This film already uses the current studio name");
  const id = resolveSubsidiaryTarget(s, subsidiaryId, { filmLabel: true });
  if (id == null) delete f.subsidiaryId;
  else f.subsidiaryId = id;
  if (Array.isArray(f.coLabels)) f.coLabels = filmCoLabelIds(f);
  f.releaseLabel = liveFilmLabelName(s, f);
  return f;
}

export function assignTvSubsidiary(s, seriesId, subsidiaryId) {
  const show = (s.television?.series || []).find((x) => String(x.id) === String(seriesId));
  check(show, "TV series not found");
  const id = resolveSubsidiaryTarget(s, subsidiaryId, { tvLabel: true });
  show.subsidiaryId = id;
  return show;
}

// Attribute a TV ledger line ("TV Broadcast/License · <title> S2", "TV Greenlight · <title> S1", ...)
// to the subsidiary the series is tagged to. Longest matching title wins; the title must end at a
// season marker, a parenthetical, or the end of the line so "Nova" never matches "Nova Nights".
export function tvSubsidiaryIdForLedgerType(s, type) {
  const t = String(type || "");
  if (!/^TV /i.test(t)) return null;
  let best = null;
  for (const sh of s.television?.series || []) {
    if (!sh || sh.subsidiaryId == null || sh.subsidiaryId === "") continue;
    const title = String(sh.title || "");
    if (!title) continue;
    const needle = " · " + title;
    let idx = t.indexOf(needle);
    let matched = false;
    while (idx >= 0) {
      const rest = t.slice(idx + needle.length);
      if (rest === "" || /^ S\d/.test(rest) || rest.startsWith(" (")) { matched = true; break; }
      idx = t.indexOf(needle, idx + 1);
    }
    if (matched && (!best || title.length > String(best.title || "").length)) best = sh;
  }
  if (!best) return null;
  return subsidiaryFor(s, best.subsidiaryId) ? best.subsidiaryId : null;
}

// Save/load hygiene: clear subsidiary tags that point at a subsidiary that no longer exists,
// and normalize older TV saves where show.subsidiaryId is undefined.
export function sanitizeSubsidiaryTags(s) {
  if (!s) return s;
  for (const sub of s.corporate?.subsidiaries || []) {
    stampSubsidiaryLabelFlags(sub);
    ensureSubsidiaryIdentity(sub);
  }
  const ids = new Set((s.corporate?.subsidiaries || []).filter(Boolean).map((x) => String(x.id)));
  for (const f of s.films || []) {
    if (!f) continue;
    if (f.subsidiaryId != null && !ids.has(String(f.subsidiaryId))) {
      if (filmHasReleased(s, f)) stampFilmReleaseLabel(s, f);
      delete f.subsidiaryId;
    }
    normalizeFilmCoLabels(s, f);
  }
  for (const sh of s.television?.series || []) {
    if (!sh) continue;
    if (sh.subsidiaryId == null || sh.subsidiaryId === "" || !ids.has(String(sh.subsidiaryId))) sh.subsidiaryId = null;
  }
  return s;
}

const OPERATING_DIVISION_FLOOR = 250;
const GAMING_CATALOG_CATEGORY = /video game|tabletop|rpg|toys|board games/i;

function subsidiaryFoundingFloor(sub) {
  return Math.max(Number(sub?.valuation) || OPERATING_DIVISION_FLOOR, OPERATING_DIVISION_FLOOR);
}

function activeSameKindCount(s, kind) {
  return Math.max(
    1,
    (s.corporate?.subsidiaries || []).filter((x) => x && x.active !== false && x.kind === kind).length,
  );
}

function splitAttributedValue(s, sub, attributed) {
  return Math.round(Math.max(0, attributed) / activeSameKindCount(s, sub.kind));
}

function ledgerInflows(s, pattern) {
  return sum(
    (s.ledger || []).filter((row) => (row?.[2] || 0) > 0 && pattern.test(String(row?.[1] || ""))),
    (row) => row[2] || 0,
  );
}

function liveOwnedBrands(s) {
  return (s.brands || []).filter((b) => b && !b.deleted);
}

function liveAgreements(s) {
  return (s.distribution?.agreements || []).filter(
    (a) => a && a.status === "Active" && !isStreamingLicenseAgreement(a),
  );
}

function readIpPortfolioValuation(s) {
  return studioIpAssetValue(s);
}

function facilitiesDivisionPool(s) {
  const re = s.realEstate || {};
  const book = sum(re.assets || [], (a) => assetBookValue(a));
  const weeklyLease = Math.max(0, re.weeklyRentalLast || 0);
  const earnedLease = Math.max(0, re.totalRentalIncome || 0);
  const annualLease = Math.round(weeklyLease * 52);
  // Book value tracks owned lots and upgrades. Capitalize current lease run-rate;
  // earned lease cash already sits in studio cash, so only a residual 10% credit is added.
  const attributed = book + Math.round(annualLease * 3.5) + Math.round(earnedLease * 0.1);
  const driver =
    "Owned lots & upgrades " +
    money(book) +
    " · facility leases " +
    money(weeklyLease) +
    "/wk";
  return { attributed, driver, book, annualLease, earnedLease };
}

function technologyDivisionPool(s) {
  const n = s.novux || {};
  let rdBook = 0;
  let unlocked = 0;
  for (const spec of NOVUX_TECHS) {
    const tech = n.techs?.[spec.id];
    if (!tech) continue;
    if (tech.unlocked && !spec.ownedFromStart) {
      rdBook += Math.round((spec.cost || 0) * 0.65);
      unlocked += 1;
    } else if (tech.researching) {
      const total = Math.max(1, tech.totalWeeks || spec.duration || 1);
      const done = clamp(1 - (tech.weeksLeft || 0) / total, 0.1, 0.95);
      rdBook += Math.round((spec.cost || 0) * 0.65 * done);
    }
    if (spec.id === "novux_sphere" && (tech.level || 0) >= 2) {
      rdBook += Math.round((spec.cost || 0) * 0.65);
    }
  }
  const licensing = Math.max(0, n.totalLicensingRevenue || 0);
  const automationLevel = Math.max(0, Math.min(3, s.opex?.automationLevel || 0));
  const automationValue = automationLevel * (automationLevel + 1) * 200; // L1=400, L2=1,200, L3=2,400
  const attributed = rdBook + Math.round(licensing * 0.5) + automationValue;
  const driver =
    "Novux R&D " +
    unlocked +
    " unlocked · licensing " +
    money(licensing) +
    " · automation L" +
    automationLevel;
  return { attributed, driver, rdBook, licensing, automationLevel };
}

function ipLicensingDivisionPool(s) {
  const portfolio = readIpPortfolioValuation(s);
  const ownedIpValue = portfolio;
  const brandEquity = 0;
  const catalogStreamingInflows = ledgerInflows(
    s,
    /^(Catalogue residuals|Subsidiary catalog)|royalties$|Streaming sale|Streaming original|Streaming license/i,
  );
  const licensingInflows = Math.max(0, s.ipPortfolio?.totalLicensingRevenue || 0) + catalogStreamingInflows;
  const attributed = portfolio + Math.round(licensingInflows * 0.25);
  const driver =
    "Owned IP & franchises " +
    money(portfolio) +
    " · licensing inflows " +
    money(licensingInflows);
  return { attributed, driver, ownedIpValue, brandEquity, portfolio, licensingInflows };
}

const SELF_DIST_VENUE_WINDOW_WEEKS = 52;
const SELF_DIST_PREMIUM_SCREENS_PER_FORMAT = 32;
const SELF_DIST_PREMIUM_SCREEN_CAP = 224;
const SIGNED_PREMIUM_SCREEN_WEIGHT = 8;
const SELF_DIST_PREMIUM_SCREEN_WEIGHT = 5;
const SIGNED_REACH_WEIGHT = 0.15;
const SELF_DIST_REACH_WEIGHT = 0.1;
const SIGNED_PREMIUM_DEAL_CREDIT = 250;
const SELF_DIST_PREMIUM_BOOKING_CREDIT = 80;
const SELF_DIST_PREMIUM_BOOKING_CAP = 3;

function recentVenueWeek(s, week) {
  if (week == null || week === "") return false;
  return (s.week || 0) - Number(week) <= SELF_DIST_VENUE_WINDOW_WEEKS;
}

function isSelfDistributedBooking(s, booking) {
  if (!booking || (booking.agreementId != null && booking.agreementId !== "")) return false;
  const film = (s.films || []).find((f) => f && f.id === booking.filmId);
  return !film || (!isSoldStudioFilm(film) && film.company == null);
}

function isOpenOrRecentBooking(s, booking) {
  if (!booking) return false;
  if (booking.status === "Booked" || booking.status === "Released") return true;
  return recentVenueWeek(s, booking.releaseWeek);
}

function filmHasPartnerDistribution(s, film) {
  if (!film) return false;
  const partnerBooking = (s.distribution?.bookings || []).some(
    (booking) => booking && booking.filmId === film.id && booking.agreementId != null && booking.agreementId !== "",
  );
  if (partnerBooking) return true;
  if (film.distributionAgreementId == null || film.distributionAgreementId === "") return false;
  const agreement = (s.distribution?.agreements || []).find(
    (row) => row && row.id === +film.distributionAgreementId,
  );
  return Boolean(agreement && agreement.kind !== "self" && !isStreamingLicenseAgreement(agreement));
}

function isRecentSelfDistributedFilm(s, film) {
  if (!film || isSoldStudioFilm(film) || film.strategy === "Streaming") return false;
  if (filmHasPartnerDistribution(s, film)) return false;
  if (film.stage === "In theaters") return true;
  if (film.stage === "Library" || film.stage === "Streaming") {
    return recentVenueWeek(s, film.actualRelease ?? film.release);
  }
  return false;
}

function collectPremiumFormats(target, formats) {
  for (const fmt of formats || []) {
    if (PREMIUM_FORMATS.includes(fmt)) target.add(fmt);
  }
}

function selfDistributionVenueSlice(s, signedFormats) {
  const filmsById = new Map((s.films || []).map((film) => [film.id, film]));
  const recentBookings = (s.distribution?.bookings || []).filter(
    (booking) => isSelfDistributedBooking(s, booking) && isOpenOrRecentBooking(s, booking),
  );
  const recentFilms = (s.films || []).filter((film) => isRecentSelfDistributedFilm(s, film));
  const formats = new Set();
  let premiumBookings = 0;
  for (const booking of recentBookings) {
    const film = filmsById.get(booking.filmId);
    const before = formats.size;
    collectPremiumFormats(formats, booking.formats);
    collectPremiumFormats(formats, film?.releaseFormats);
    if (formats.size > before) premiumBookings += 1;
  }
  for (const film of recentFilms) collectPremiumFormats(formats, film.releaseFormats);
  const uniqueSelfFormats = [...formats].filter((fmt) => !signedFormats.has(fmt));
  const hasActivity = recentBookings.length > 0 || recentFilms.length > 0;
  const screens = hasActivity ? Math.max(0, selfDistributionReach(s).worldwideScreens || 0) : 0;
  const premiumScreens = Math.min(
    SELF_DIST_PREMIUM_SCREEN_CAP,
    uniqueSelfFormats.length * SELF_DIST_PREMIUM_SCREENS_PER_FORMAT,
  );
  return {
    screens,
    premiumScreens,
    premiumBookings: Math.min(SELF_DIST_PREMIUM_BOOKING_CAP, premiumBookings),
    hasActivity,
  };
}

function venuesDivisionPool(s) {
  const active = liveAgreements(s);
  let signedPremiumScreens = 0;
  let signedExhibitionReach = 0;
  let premiumDeals = 0;
  const signedFormats = new Set();
  for (const agreement of active) {
    const screens = Math.max(0, agreement.terms?.guaranteedScreens || 0);
    if (agreement.kind === "exhibition" || agreement.kind === "self") signedExhibitionReach += screens;
    const formats = agreementFormatTerms(agreement);
    if (!formats) continue;
    premiumDeals += 1;
    collectPremiumFormats(signedFormats, formats.formats);
    const committed = sum(Object.values(formats.guaranteedScreens || {}), (n) => Math.max(0, n || 0));
    signedPremiumScreens += committed > 0 ? committed : PREMIUM_FORMATS.filter((fmt) => (formats.formats || []).includes(fmt)).length * 40;
  }
  const self = selfDistributionVenueSlice(s, signedFormats);
  const premiumScreens = signedPremiumScreens + self.premiumScreens;
  const exhibitionReach = Math.max(signedExhibitionReach, self.screens);
  const selfReachExtra = Math.max(0, self.screens - signedExhibitionReach);
  const week = s.week || 0;
  const immersionUnlocked = Boolean(s.novux?.techs?.novux_immersion?.unlocked);
  const exhibitorActive = (s.novux?.exhibitorContracts || []).filter(
    (c) => c && c.status === "active" && (c.endWeek || 0) > week,
  );
  const immersionContracts = exhibitorActive.filter((c) => c.techId === "novux_immersion");
  const immersionScreens = sum(immersionContracts, (c) => Math.max(0, c.licensedScreens || 0));
  const otherVenueScreens = sum(
    exhibitorActive.filter((c) => c.techId !== "novux_immersion"),
    (c) => Math.max(0, c.licensedScreens || 0),
  );
  const exhibitorRunRate = sum(exhibitorActive, (c) => Math.max(0, c.annualFee || 0));
  const exhibitorInflows = Math.max(0, s.novux?.totalExhibitorLicensingRevenue || 0);
  const exhibitionValue = Math.round(
    signedPremiumScreens * SIGNED_PREMIUM_SCREEN_WEIGHT +
      signedExhibitionReach * SIGNED_REACH_WEIGHT +
      premiumDeals * SIGNED_PREMIUM_DEAL_CREDIT +
      self.premiumScreens * SELF_DIST_PREMIUM_SCREEN_WEIGHT +
      selfReachExtra * SELF_DIST_REACH_WEIGHT +
      self.premiumBookings * SELF_DIST_PREMIUM_BOOKING_CREDIT,
  );
  const immersionPlatform = immersionUnlocked ? 14000 : 0;
  const immersionVenueValue = Math.round(immersionScreens * 95);
  const otherInstallValue = Math.round(otherVenueScreens * 12);
  const contractValue = Math.round(exhibitorRunRate * 2.4);
  const inflowValue = Math.round(exhibitorInflows * 0.28);
  const attributed = Math.min(
    180000,
    exhibitionValue + immersionPlatform + immersionVenueValue + otherInstallValue + contractValue + inflowValue,
  );
  const parts = [];
  if (immersionUnlocked || immersionContracts.length) {
    parts.push("Novux Immersion " + immersionScreens.toLocaleString("en-US") + " screens");
  }
  if (exhibitorActive.length) {
    parts.push(exhibitorActive.length + (exhibitorActive.length === 1 ? " chain license" : " chain licenses"));
  }
  if (premiumScreens || exhibitionReach || (!immersionUnlocked && !exhibitorActive.length)) {
    parts.push(
      premiumScreens +
        " premium-format screens · " +
        exhibitionReach.toLocaleString("en-US") +
        " exhibition screens",
    );
  }
  const driver = parts.join(" · ");
  return {
    attributed,
    driver,
    premiumScreens,
    exhibitionReach,
    premiumDeals,
    signedPremiumScreens,
    signedExhibitionReach,
    selfPremiumScreens: self.premiumScreens,
    selfScreens: self.screens,
    immersionUnlocked,
    immersionScreens,
    exhibitorContracts: exhibitorActive.length,
    exhibitorRunRate,
    exhibitorInflows,
  };
}

function gamingDivisionPool(s) {
  const brands = liveOwnedBrands(s);
  const ipValue = studioIpAssetValue(s);
  const recognitionValue = Math.round(ipValue * 0.04);
  const highPopFranchises = brands.filter((b) => (b.recognition || 0) >= 40).length;
  const highPopIps = (s.empire?.ips || []).filter(
    (ip) => ip && (ip.deal === "Purchase" || ip.holder === s.studio) && (ip.pop || 0) >= 50,
  ).length;
  const gameLicenses = sum(s.ipPortfolio?.entries || [], (ip) =>
    (ip?.licenses || []).filter((lic) => lic && lic.active !== false && lic.category === "video_game").length,
  );
  const gamingCatalogs = (s.corporate?.subsidiaries || []).filter((sub) => {
    if (!sub || (sub.active === false && sub.mergedInto == null) || sub.kind !== "IP Publisher") return false;
    const catalog = (s.corporate?.ipCatalogs || []).find(
      (cat) => cat.subsidiaryId === sub.id || subsidiaryNameMatches(sub, cat.name),
    );
    return GAMING_CATALOG_CATEGORY.test(String(catalog?.category || sub.name || ""));
  }).length;
  const attributed =
    recognitionValue +
    highPopFranchises * 500 +
    highPopIps * 400 +
    gameLicenses * 350 +
    gamingCatalogs * 2500;
  const driver =
    "Franchise recognition " +
    money(recognitionValue) +
    " · high-pop IP " +
    (highPopFranchises + highPopIps) +
    " · gaming catalogs " +
    (gameLicenses + gamingCatalogs);
  return { attributed, driver, recognitionValue, highPopFranchises, highPopIps, gameLicenses, gamingCatalogs };
}

function distributionDivisionPool(s) {
  const active = liveAgreements(s);
  const screens = sum(active, (a) => Math.max(0, a.terms?.guaranteedScreens || 0));
  const bookings = (s.distribution?.bookings || []).filter((b) => {
    if (!b || (b.status !== "Booked" && b.status !== "Released" && b.status !== "Completed")) return false;
    const film = (s.films || []).find((f) => f && f.id === b.filmId);
    return !film || (!isSoldStudioFilm(film) && film.company == null);
  }).length;
  const theatricalFilms = (s.films || []).filter(
    (f) => f && !isSoldStudioFilm(f) && (f.stage === "In theaters" || f.stage === "Library") && f.strategy !== "Streaming",
  ).length;
  const attributed = active.length * 400 + Math.round(screens * 0.2) + (bookings + theatricalFilms) * 150;
  const driver =
    active.length +
    " active distribution deals · " +
    screens.toLocaleString("en-US") +
    " screens · " +
    (bookings + theatricalFilms) +
    " theatrical titles";
  return { attributed, driver, agreements: active.length, screens, throughput: bookings + theatricalFilms };
}

function postHouseDivisionPool(s) {
  initCorporate(s);
  const quote = postHouseWeeklyQuote(s);
  const house = s.corporate?.postHouse || {};
  const runRateValue = Math.round(quote.net * 52 * 3.5);
  const inHouseWork =
    quote.films * 90 + Math.round(Math.max(0, house.totalInHouseDiscount || 0) * 0.4);
  const attributed = runRateValue + inHouseWork;
  const driver =
    "Outside client work " +
    money(quote.net) +
    "/wk · " +
    quote.films +
    (quote.films === 1 ? " film finished in-house" : " films finished in-house");
  return {
    attributed,
    driver,
    weeklyNet: quote.net,
    filmsFinished: quote.films,
    facilities: quote.facilities,
    runRateValue,
    inHouseWork,
  };
}

export function operatingDivisionMechanics(s, kind) {
  if (kind === "Studio Facilities & Lots Division") return facilitiesDivisionPool(s);
  if (kind === "Technology & R&D Division") return technologyDivisionPool(s);
  if (kind === "IP, Licensing & Consumer Products Arm") return ipLicensingDivisionPool(s);
  if (kind === "Entertainment & Venues Division") return venuesDivisionPool(s);
  if (kind === "Interactive & Gaming Division") return gamingDivisionPool(s);
  if (kind === "Distribution Arm") return distributionDivisionPool(s);
  if (kind === POST_HOUSE_KIND) return postHouseDivisionPool(s);
  if (kind === MARKETING_AGENCY_KIND) return marketingAgencyDivisionPool(s);
  if (kind === MUSIC_LABEL_KIND) return musicLabelDivisionPool(s);
  if (kind === HOME_ENTERTAINMENT_KIND) return homeEntertainmentDivisionPool(s);
  if (kind === INTERNATIONAL_SALES_KIND) return internationalSalesDivisionPool(s);
  if (kind === TALENT_AGENCY_KIND) return talentAgencyDivisionPool(s);
  if (kind === FILM_FINANCE_KIND) return filmFinanceDivisionPool(s);
  return { attributed: 0, driver: "" };
}

function marketingAgencyDivisionPool(s) {
  const quote = marketingAgencyWeeklyQuote(s);
  const agency = s.corporate?.marketingAgency || {};
  const attributed = Math.round(quote.net * 52 * 3.5) + Math.round(Math.max(0, agency.totalOutsideRevenue || 0) * 0.2);
  const driver =
    "Outside client fees " +
    money(quote.net) +
    "/wk · " +
    quote.films +
    (quote.films === 1 ? " released film" : " released films");
  return { attributed, driver, weeklyNet: quote.net, films: quote.films };
}

function musicLabelDivisionPool(s) {
  const weekly = soundtrackRoyaltyTotal(s);
  const earned = ledgerInflows(s, /^Music label · soundtrack royalties/i);
  const attributed = Math.round(weekly * 52 * 3.5) + Math.round(earned * 0.25);
  const driver = "Soundtrack royalties " + money(weekly) + "/wk · collected " + money(earned);
  return { attributed, driver, weeklyNet: weekly, earned };
}

function homeEntertainmentDivisionPool(s) {
  const earned = ledgerInflows(s, /^(Digital rental|Digital purchase|Physical media)/i);
  const attributed = Math.round(earned * 0.35);
  const driver = "Home video and digital receipts " + money(earned);
  return { attributed, driver, earned };
}

function internationalSalesDivisionPool(s) {
  const intl = sum(
    (s.films || []).filter((f) => f && f.company == null),
    (f) => Math.max(0, f.int || 0),
  );
  const attributed = Math.round(intl * 0.04);
  const driver = "International box office " + money(intl);
  return { attributed, driver, internationalGross: intl };
}

function talentAgencyDivisionPool(s) {
  const paid = Math.abs(
    sum(
      (s.ledger || []).filter((row) => (row?.[2] || 0) < 0 && /^(Actor|Director|Contract)/i.test(String(row?.[1] || ""))),
      (row) => row[2] || 0,
    ),
  );
  const attributed = Math.round(paid * 0.2);
  const driver = "Talent fees placed " + money(paid);
  return { attributed, driver, talentFees: paid };
}

function filmFinanceDivisionPool(s) {
  const debt = Math.max(0, Number(s.debt) || 0) + Math.max(0, Number(s.drawn) || 0);
  const bonds = sum(
    (s.ownership?.bonds || []).filter((b) => b && b.status === "Active"),
    (b) => Math.max(0, b.remainingPrincipal || 0),
  );
  const attributed = Math.round((debt + bonds) * 0.08);
  const driver = "Production and acquisition debt " + money(debt + bonds);
  return { attributed, driver, financed: debt + bonds };
}

function filmLabelValuation(sub, playerSubRevenue, playerSubTvRevenue) {
  return Math.max(
    sub.valuation || 0,
    Math.round(
      (sub.purchasePrice || 0) * 0.75 +
        (sub.annualCatalogRevenue || 0) * 3.5 +
        playerSubRevenue * 0.25 +
        playerSubTvRevenue * 0.25,
    ),
  );
}

export function subsidiarySummary(s, sub) {
  const catalogFilms = (s.competition || []).filter(
    (x) => x.subsidiaryId === sub.id || (sub.companyIndex != null && x.company === sub.companyIndex),
  );
  const playerSubFilms = (s.films || []).filter((f) => filmHasLabel(f, sub.id));
  const playerSubTv = (s.television?.series || []).filter((sh) => sh && sh.subsidiaryId != null && String(sh.subsidiaryId) === String(sub.id));
  const playerSubTvRevenue = sum(playerSubTv, (sh) => sh.totalRevenue || 0);
  const activeSlate = playerSubFilms.filter(
    (f) => !isSoldStudioFilm(f) && !["Library", "Cancelled", "Shelved"].includes(f.stage),
  );
  const playerSubGross = sum(playerSubFilms, (f) => ((f.dom || 0) + (f.int || 0)) * filmLabelShare(f, sub.id));
  const historicalCatalogGross = sum(
    catalogFilms,
    (x) => (x.dom || 0) + (x.int || 0),
  );
  const playerSubRevenue = sum(playerSubFilms, (f) => (f.revenue || 0) * filmLabelShare(f, sub.id));
  const canBeFilmLabel = subsidiaryCanBeFilmLabel(sub);
  const canBeTvLabel = subsidiaryCanBeTvLabel(sub);
  const isOperatingDivision = !canBeFilmLabel && !canBeTvLabel;
  // Financial carrying value stays on the original catalog formula so parent
  // studioValuation, balance sheet, and computeAuthoritativeFinancials do not move.
  const currentValuation = filmLabelValuation(sub, playerSubRevenue, playerSubTvRevenue);
  let displayValuation = currentValuation;
  let valuationDriver = "";
  if (isOperatingDivision || sub.kind === "Distribution Arm") {
    const mechanics = operatingDivisionMechanics(s, sub.kind);
    const splitValue = splitAttributedValue(s, sub, mechanics.attributed || 0);
    displayValuation = Math.max(subsidiaryFoundingFloor(sub), currentValuation, splitValue);
    valuationDriver = mechanics.driver || "";
    if (sub.kind === "Distribution Arm" && currentValuation > splitValue && currentValuation >= subsidiaryFoundingFloor(sub)) {
      valuationDriver = "Label catalog & slate · " + (mechanics.driver || "distribution reach");
    }
  }
  return {
    id: sub.id,
    name: sub.name,
    kind: sub.kind,
    canBeFilmLabel,
    canBeTvLabel,
    acquiredWeek: sub.acquiredWeek,
    catalogFilmCount: catalogFilms.length + (sub.historicalFilmCount || 0),
    newFilmCount: playerSubFilms.length,
    tvSeriesCount: playerSubTv.length,
    tvRevenue: playerSubTvRevenue,
    filmTitles: playerSubFilms.map((f) => f.title),
    tvTitles: playerSubTv.map((sh) => sh.title),
    activeSlateCount: activeSlate.length,
    ipCount: (sub.ipIds || []).length,
    brandCount: (sub.brandIds || []).length,
    historicalCatalogGross,
    newFilmsGross: playerSubGross,
    catalogRevenueEarned:
      (sub.totalRevenue || 0) + sum(mergedIntoSubsidiaries(s, sub), (m) => m.totalRevenue || 0),
    annualCatalogRevenue:
      (sub.annualCatalogRevenue || 0) + sum(mergedIntoSubsidiaries(s, sub), (m) => m.annualCatalogRevenue || 0),
    valuation: currentValuation,
    displayValuation,
    valuationDriver,
  };
}

// Consolidated parent roll-up with ZERO double-counting of film grosses or revenues.
// Operating-division displayValuation is a read-only Owned IP attribution and is not
// added into studioValuation(s), the parent balance sheet, or carrying subsidiary totals.
export function consolidatedParentSummary(s) {
  const c = initCorporate(s);
  const subs = c.subsidiaries.filter((sub) => sub && sub.active !== false).map((sub) => subsidiarySummary(s, sub));

  // Deduplicated film set: every player film in s.films appears ONCE (whether parent or subsidiary-tagged).
  // Acquired rival catalog films live in s.competition (distinct IDs < 0) and are tracked separately as historical catalog.
  const parentOwnFilms = (s.films || []).filter((f) => !f.subsidiaryId);
  const subsidiaryNewFilms = (s.films || []).filter((f) => !!f.subsidiaryId);
  const allGroupNewFilms = s.films || [];

  const parentWorldwideGross = sum(
    parentOwnFilms,
    (f) => (f.dom || 0) + (f.int || 0),
  );
  const subsidiaryNewWorldwideGross = sum(
    subsidiaryNewFilms,
    (f) => (f.dom || 0) + (f.int || 0),
  );
  // Consolidated new-release worldwide gross = exact sum across unique films in s.films
  const consolidatedWorldwideGross =
    parentWorldwideGross + subsidiaryNewWorldwideGross;

  const acquiredHistoricalCatalogGross = sum(
    subs,
    (x) => x.historicalCatalogGross,
  );
  const parentFilmRevenue = sum(allGroupNewFilms, (f) => f.revenue || 0);
  const subsidiaryCatalogRevenue = sum(subs, (x) => x.catalogRevenueEarned);
  const consolidatedRevenue = parentFilmRevenue + subsidiaryCatalogRevenue;

  return {
    subsidiaries: subs,
    subsidiaryCount: subs.length,
    parentFilmCount: parentOwnFilms.length,
    subsidiaryNewFilmCount: subsidiaryNewFilms.length,
    acquiredCatalogFilmCount: sum(subs, (x) => x.catalogFilmCount),
    parentWorldwideGross,
    subsidiaryNewWorldwideGross,
    consolidatedWorldwideGross,
    acquiredHistoricalCatalogGross,
    parentFilmRevenue,
    subsidiaryCatalogRevenue,
    consolidatedRevenue,
    totalSubsidiaryValuation: sum(subs, (x) => x.valuation),
  };
}

export function investorOffers(s) {
  const c = initCorporate(s);
  const baseVal = Math.max(5000, studioValuation(s).total);
  return INVESTOR_ROUNDS.map((r) => {
    const preMoney = Math.round(baseVal * r.valuationMult);
    const amount = Math.max(
      r.minRaise,
      Math.round((preMoney * (r.equityPct / 100)) / 100) * 100,
    );
    const available = c.founderEquityPct - r.equityPct >= 10;
    return {
      ...r,
      preMoney,
      amount,
      available,
    };
  });
}

export function raiseInvestment(s, d, pay) {
  const c = initCorporate(s);
  initOwnership(s);
  check(!s.ownership?.publicCompany?.isPublic, "This studio now raises equity through public markets.");
  const ct = capTable(s);
  const offers = investorOffers(s);
  const picked = offers.find((o) => o.id === d.roundId || o.round === d.round);
  check(picked, "Select an investment round");
  const equityPct = d.equityPct != null ? Math.round(floatNum(d.equityPct, 1, 49) * 100) / 100 : picked.equityPct;
  check(
    ct.founderPct - equityPct >= 10,
    "Founder must retain at least 10% equity",
  );
  const amount = d.amount != null ? num(d.amount, 500, 5000000) : picked.amount;
  const investorName = String(d.name || picked.name).trim();
  const category =
    picked.id === "angel" ? "Angel" : picked.id === "pe" ? "Private Equity" : "Venture Capital";

  pay(s, null, "Equity Round · " + picked.round, amount);
  issueNewShares(s, {
    name: investorName,
    category,
    targetPct: equityPct,
    investedAmount: amount,
    round: picked.round,
  });
  const afterCt = capTable(s);
  c.founderEquityPct = afterCt.founderPct;
  const inv = {
    id: ++c.seq,
    name: investorName,
    round: picked.round,
    equityPct,
    investedAmount: amount,
    week: s.week,
    expectation: picked.expectation,
    valuationAtRound: Math.round((amount * 100) / equityPct),
    dividendsPaid: 0,
  };
  c.investors.push(inv);
  news(
    s,
    s.studio +
      " raises " +
      money(amount) +
      " (" +
      picked.round +
      ") from " +
      investorName +
      " for " +
      equityPct +
      "% equity",
  );
  return inv;
}

export function declareDividend(s, amountInput, pay) {
  const c = initCorporate(s);
  initOwnership(s);
  const res = payOwnershipDividend(s, amountInput, pay);
  const founderPct = capTable(s).founderPct;
  c.founderEquityPct = founderPct;
  const entry = c.dividends[c.dividends.length - 1] || {
    week: s.week,
    totalAmount: res.totalAmount,
    founderPayout: res.founderPayout,
    investorPayout: res.totalAmount - res.founderPayout,
    founderPct,
  };
  const totalInvPct = sum(c.investors, (i) => i.equityPct || 0);
  if (totalInvPct > 0 && entry.investorPayout > 0) {
    let distributed = 0;
    c.investors.forEach((inv, idx) => {
      const share =
        idx === c.investors.length - 1
          ? entry.investorPayout - distributed
          : Math.round((entry.investorPayout * inv.equityPct) / totalInvPct);
      inv.dividendsPaid = (inv.dividendsPaid || 0) + share;
      distributed += share;
    });
  }
  return entry;
}

export function configureExecComp(s, d) {
  const c = initCorporate(s);
  if (d.ceoSalary != null && d.ceoSalary !== "") {
    c.execComp.ceoSalary = num(d.ceoSalary, 0, 50000);
    if (s.execSuite?.seats?.President) {
      s.execSuite.seats.President.baseSalary = c.execComp.ceoSalary;
      if (c.execComp.ceoSalary > 0) s.execSuite.seats.President.deferredComp = false;
    }
  }
  if (d.bonusPoolPct != null && d.bonusPoolPct !== "") {
    c.execComp.bonusPoolPct = num(d.bonusPoolPct, 0, 30);
  }
  if (d.equityGrantPct != null && d.equityGrantPct !== "") {
    c.execComp.equityGrantPct = Math.round(floatNum(d.equityGrantPct, 0, 10) * 100) / 100;
  }
  news(
    s,
    "Updated executive compensation: CEO salary " +
      money(c.execComp.ceoSalary) +
      "/yr, bonus pool " +
      c.execComp.bonusPoolPct +
      "%",
  );
  return c.execComp;
}

export function payExecBonus(s, amountInput, pay) {
  const c = initCorporate(s);
  const amount = num(amountInput, 25, 10000000);
  pay(s, null, "Executive compensation", -amount);
  c.execComp.totalPaid = (c.execComp.totalPaid || 0) + amount;
  recordPersonalEarning(s, {
    amount,
    role: "Producer",
    source: "President Performance Bonus",
  });
  c.execComp.lastPaidWeek = s.week;
  news(s, s.studio + " pays " + money(amount) + " in executive compensation");
  return amount;
}

// Weekly corporate tick: quarterly subsidiary catalog licensing revenue
// (Executive base salaries are paid strictly once via opexWeek to guarantee zero double-counting.)
export function corporateWeek(s, pay) {
  const c = initCorporate(s);
  if (!s.execSuite && c.execComp.ceoSalary > 0) {
    const weekly = Math.max(1, Math.round(c.execComp.ceoSalary / 52));
    pay(s, null, "Executive · President Salary", -weekly, true);
    c.execComp.totalPaid = (c.execComp.totalPaid || 0) + weekly;
  }
  // Quarterly catalog licensing revenue for acquired subsidiaries (every 13 weeks since acquisition)
  for (const sub of c.subsidiaries) {
    if ((!sub.active && sub.mergedInto == null) || !sub.annualCatalogRevenue) continue;
    const elapsed = s.week - (sub.acquiredWeek || 0);
    if (elapsed > 0 && elapsed % 13 === 0) {
      const quarterly = Math.max(50, Math.round(sub.annualCatalogRevenue / 4));
      pay(s, null, "Subsidiary catalog · " + sub.name, quarterly, true);
      sub.totalRevenue = (sub.totalRevenue || 0) + quarterly;
    }
  }
  tickOperatingDivisionBenefits(s, pay);
}


// Classify every cash movement in the ledger so equity accounts can be derived
// independently instead of being plugged to force the balance sheet to balance.
const EQUITY_FINANCING = /^(Capital$|Funding Round|Equity Round|IPO Proceeds|Follow-On Equity)/;
const DEBT_FINANCING = /^(Loan$|Repayment$|Credit draw$|Credit payment$|Corporate Card draw$|Corporate Card payment$|Corporate Bond Issuance|Corporate Bond Maturity|Corporate Bond Redemption|Distribution credit draw$|Distribution credit payment$)/;
const DILUTIVE_STARTUP = /Y Combinator|Techstars|Angel|Friends & Family|Local Angel|Indie Film Micro-Fund|Venture Capital|Pre-Seed|Seed VC|Series [A-C]|Growth Equity|Growth Recap|Private Equity|Mezzanine|Strategic|Co-Financing|Slate Equity|Follow-On/i;
const DEFERRED_PROCEEDS = /Pre-Licensing|Distribution Advance|Tax-Credit Advance|Presale Advance/i;
const GRANT_PROCEEDS = /Grant|Crowdfunding/i;

function ownerLoanBalanceOf(s) {
  const loans = s?.career?.personalCredit?.ownerLoans;
  if (!Array.isArray(loans)) return 0;
  return loans.reduce((n, loan) => n + (Number(loan?.balance) || 0), 0);
}

// Prefix sums of ledger amounts, built once per ledger snapshot. Only used when
// the ledger is in non-decreasing week order (the normal case); otherwise the
// original scan runs. The snapshot check compares every row against the copy
// taken when the index was built, so any edit, insertion or removal rebuilds it.
const ledgerCashIndexCache = new WeakMap();

function ledgerSnapshotMatches(ledger, snap) {
  if (snap.length !== ledger.length) return false;
  for (let i = 0; i < ledger.length; i++) {
    const row = ledger[i];
    const c = snap[i];
    if (row === c) continue;
    if (!row || !c || row[0] !== c[0] || row[1] !== c[1] || row[2] !== c[2] || row[3] !== c[3]) return false;
  }
  return true;
}

function ledgerCashIndex(s) {
  const ledger = s.ledger || [];
  const hit = ledgerCashIndexCache.get(s);
  if (hit && hit.ledger === ledger) {
    const gen = renderCacheGeneration();
    if (gen !== 0 && hit.verifiedGen === gen) return hit;
    if (ledgerSnapshotMatches(ledger, hit.snap)) {
      hit.verifiedGen = gen;
      return hit;
    }
  }
  const n = ledger.length;
  const weeks = new Float64Array(n);
  const prefix = new Float64Array(n + 1);
  const snap = new Array(n);
  let sorted = true;
  let prev = -Infinity;
  for (let i = 0; i < n; i++) {
    const row = ledger[i];
    const w = Number(row?.[0]) || 0;
    if (w < prev) sorted = false;
    prev = w;
    weeks[i] = w;
    prefix[i + 1] = prefix[i] + (Number(row?.[2]) || 0);
    snap[i] = Array.isArray(row) ? row.slice(0, 4) : row;
  }
  const built = { ledger, snap, weeks, prefix, sorted };
  ledgerCashIndexCache.set(s, built);
  return built;
}

export function ledgerCashAt(s, week) {
  if (week == null || week === -Infinity || week < 0) return 0;
  const idx = ledgerCashIndex(s);
  if (idx.sorted) {
    // Last index whose week <= week (upper bound).
    let lo = 0;
    let hi = idx.weeks.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (idx.weeks[mid] <= week) lo = mid + 1;
      else hi = mid;
    }
    return idx.prefix[lo];
  }
  let cash = 0;
  for (const row of s.ledger || []) {
    const w = Number(row?.[0]) || 0;
    if (w <= week) cash += Number(row?.[2]) || 0;
  }
  return cash;
}

// Bump when closed-year income, cash-flow, or balance-sheet rules change so
// stamped figures are rebuilt instead of reused.
export const CLOSED_YEAR_CACHE_VERSION = 1;

// Cheap fingerprint of every ledger row that can affect a closed fiscal year
// ending at endWeek. Opening cash depends on earlier rows, so the hash covers
// the ledger through year-end rather than the year window alone.
// While a batch is active, stamps for the requested end weeks are produced by
// one shared pass over the ledger (same hash, same row order) instead of one
// full pass per closed year per validation.
let closedYearStampBatch = null;

// Stamps already computed for this state, reused while the ledger is unchanged
// (verified against a snapshot of every row, once per render).
const closedYearStampMemo = new WeakMap();

function memoizedClosedYearLedgerStamps(s, endWeeks) {
  const ledger = s?.ledger || [];
  const gen = renderCacheGeneration();
  let memo = closedYearStampMemo.get(s);
  if (memo && memo.ledger === ledger) {
    const verified = gen !== 0 && memo.verifiedGen === gen;
    const unchanged = verified || ledgerSnapshotMatches(ledger, memo.snap);
    if (unchanged) memo.verifiedGen = gen;
    if (unchanged) {
      const missing = endWeeks.map((w) => Number(w) || 0).filter((w) => !memo.map.has(w));
      if (missing.length) {
        for (const [k, v] of computeClosedYearLedgerStamps(s, missing)) memo.map.set(k, v);
      }
      return memo.map;
    }
  }
  const snap = new Array(ledger.length);
  for (let i = 0; i < ledger.length; i++) {
    const row = ledger[i];
    snap[i] = Array.isArray(row) ? row.slice(0, 4) : row;
  }
  memo = { ledger, snap, map: computeClosedYearLedgerStamps(s, endWeeks), verifiedGen: gen };
  closedYearStampMemo.set(s, memo);
  return memo.map;
}

export function withClosedYearStampBatch(s, endWeeks, fn) {
  const prev = closedYearStampBatch;
  closedYearStampBatch = { s, map: memoizedClosedYearLedgerStamps(s, endWeeks) };
  try {
    return fn();
  } finally {
    closedYearStampBatch = prev;
  }
}

function computeClosedYearLedgerStamps(s, endWeeks) {
  const ends = [...new Set(endWeeks.map((w) => Number(w) || 0))];
  const map = new Map();
  const k = ends.length;
  if (!k) return map;
  const H = new Int32Array(k);
  const C = new Int32Array(k);
  for (let j = 0; j < k; j++) {
    let h = 2166136261;
    h ^= ends[j] >>> 0;
    h = Math.imul(h, 16777619);
    h ^= CLOSED_YEAR_CACHE_VERSION >>> 0;
    h = Math.imul(h, 16777619);
    H[j] = h;
  }
  const ledger = s?.ledger || [];
  const typeCodes = new Map();
  for (let i = 0; i < ledger.length; i++) {
    const row = ledger[i];
    const week = Number(row?.[0]) || 0;
    const amount = Math.round(Number(row?.[2]) || 0);
    const filmId = Number(row?.[3]) || 0;
    const typeRaw = row?.[1];
    let codes = typeCodes.get(typeRaw);
    if (codes === undefined) {
      const type = String(typeRaw || "");
      codes = new Int32Array(type.length + 1);
      codes[0] = type.length;
      for (let c = 0; c < type.length; c++) codes[c + 1] = type.charCodeAt(c);
      typeCodes.set(typeRaw, codes);
    }
    for (let j = 0; j < k; j++) {
      if (week > ends[j]) continue;
      let h = H[j];
      h ^= week >>> 0;
      h = Math.imul(h, 16777619);
      h ^= amount >>> 0;
      h = Math.imul(h, 16777619);
      h ^= filmId >>> 0;
      h = Math.imul(h, 16777619);
      for (let c = 0; c < codes.length; c++) {
        h ^= codes[c] >>> 0;
        h = Math.imul(h, 16777619);
      }
      H[j] = h;
      C[j] += 1;
    }
  }
  for (let j = 0; j < k; j++) {
    let h = H[j];
    h ^= C[j] >>> 0;
    h = Math.imul(h, 16777619);
    map.set(ends[j], h >>> 0);
  }
  return map;
}

export function closedYearLedgerStamp(s, endWeek) {
  if (closedYearStampBatch && closedYearStampBatch.s === s) {
    const hit = closedYearStampBatch.map.get(Number(endWeek) || 0);
    if (hit !== undefined) return hit;
  }
  let h = 2166136261;
  const mix = (n) => {
    h ^= Number(n) >>> 0;
    h = Math.imul(h, 16777619);
  };
  const ledger = s?.ledger || [];
  mix(endWeek || 0);
  mix(CLOSED_YEAR_CACHE_VERSION);
  let counted = 0;
  for (let i = 0; i < ledger.length; i++) {
    const row = ledger[i];
    const week = Number(row?.[0]) || 0;
    if (week > endWeek) continue;
    counted += 1;
    mix(week);
    mix(Math.round(Number(row?.[2]) || 0));
    mix(Number(row?.[3]) || 0);
    const type = String(row?.[1] || "");
    mix(type.length);
    for (let c = 0; c < type.length; c++) mix(type.charCodeAt(c));
  }
  mix(counted);
  return h >>> 0;
}

export function closedYearFinancialsCacheValid(s, report, afterWeek, endWeek) {
  const fin = report?.financials;
  if (!fin?.incomeStatement || !fin?.cashFlow || !fin?.balanceSheet) return false;
  if (fin.cacheVersion !== CLOSED_YEAR_CACHE_VERSION) return false;
  if (fin.stamp == null) return false;
  if (Number(fin.afterWeek) !== Number(afterWeek) || Number(fin.endWeek) !== Number(endWeek)) return false;
  return fin.stamp === closedYearLedgerStamp(s, endWeek);
}

export function lifetimeLedgerCash(s) {
  return (s.ledger || []).reduce((n, row) => n + (Number(row?.[2]) || 0), 0);
}

export function classifyLedger(s) {
  return renderMemo("classifyLedger", () => computeClassifyLedger(s));
}

function computeClassifyLedger(s) {
  const out = {
    openingCapital: 0,
    equityFinancing: 0,
    debtFinancing: 0,
    grantsAndCrowdfunding: 0,
    deferredProceeds: 0,
    dividends: 0,
    buybacks: 0,
    investing: 0,
    operating: 0,
  };
  for (const [week, typeRaw, amount] of s.ledger || []) {
    const t = String(typeRaw || "");
    const n = amount || 0;
    if (t === "Capital" || t === "Founder capital contribution") out.openingCapital += n;
    else if (EQUITY_FINANCING.test(t)) out.equityFinancing += n;
    else if (t.startsWith("Startup Financing")) {
      if (DEFERRED_PROCEEDS.test(t)) out.grantsAndCrowdfunding += n; // advances recognized as other income
      else if (GRANT_PROCEEDS.test(t)) out.grantsAndCrowdfunding += n;
      else if (DILUTIVE_STARTUP.test(t)) out.equityFinancing += n;
      else out.grantsAndCrowdfunding += n;
    } else if (DEBT_FINANCING.test(t) || t === "Owner loan from founder" || t === "Owner loan repayment") out.debtFinancing += n;
    else if (t === "Dividend distribution") out.dividends += -n;
    else if (t.startsWith("Share Repurchase")) out.buybacks += -n;
    else if (classifyLedgerEntry(t, n).section === "investing") out.investing += n;
    else out.operating += n;
  }
  return out;
}

// Full Balance Sheet reconciling cleanly with studioValuation(s) and Assets = Liabilities + Equity.
export function computeBalanceSheet(s) {
  const c = initCorporate(s);
  const val = studioValuation(s);

  // Assets
  const cash = val.cash;
  const wip = val.wip;
  const libraryAndIp = val.library + val.ip;
  const infrastructure = val.facilities;
  // Subsidiary equity/value counts acquired catalog/goodwill not already in player film library or player IP valuation
  const subsidiaries = sum(c.subsidiaries, (sub) => {
    if (sub.kind === "Rival Studio") {
      return Math.round((sub.annualCatalogRevenue || 0) * 3.5 + (sub.libraryFilmIds?.length || 0) * 180);
    }
    if (sub.kind === "IP Publisher") {
      return Math.round((sub.annualCatalogRevenue || 0) * 2.5);
    }
    return Math.round(sub.valuation || 0);
  });
  const goodwill = val.goodwill;
  const totalAssets =
    cash + wip + libraryAndIp + infrastructure + subsidiaries + goodwill;

  // Liabilities
  // s.debt already includes drawn credit-line balances; bonds are added separately.
  const creditLineDrawn = Math.min(s.debt || 0, s.drawn || 0);
  const corporateCardBalance = Math.min(Math.max(0, (s.debt || 0) - creditLineDrawn), s.creditProfile?.cardBalance || 0);
  const termLoans = Math.max(0, (s.debt || 0) - creditLineDrawn - corporateCardBalance);
  const bondsPayable = activeBondPrincipalOf(s);
  const ownerLoansPayable = ownerLoanBalanceOf(s);
  const debt = (s.debt || 0) + bondsPayable;
  const productionReserves = sum(
    (s.films || []).filter((f) => !isSoldStudioFilm(f)),
    (f) => f.remaining || 0,
  );
  const talentGuarantees = commitment(s) || 0;
  const contractualCommitments = productionReserves + talentGuarantees;
  const upcomingSpots = sum(s.films || [], (f) =>
    sum((f.spots || []).filter((sp) => sp.week >= s.week), (sp) => sp.cost || 0),
  );
  const accruedInterest = interest(s) || 0;
  const deferredObligations = accruedInterest + Math.round(upcomingSpots * 0.25);
  // Unearned advances (tech pre-licensing, distribution advances) are deferred revenue until delivered.
  const flows = classifyLedger(s);
  const deferredRevenue = Math.max(0, Math.round(flows.deferredProceeds));
  const totalLiabilities = debt + ownerLoansPayable + contractualCommitments + deferredObligations + deferredRevenue;

  // Equity — authoritative s.ownership cap table.
  const own = initOwnership(s);
  const ct = capTable(s);
  const netWorth = totalAssets - totalLiabilities;
  const founderContributedCapital = sum(
    own.shareholders.filter((h) => h.category === "Founder"),
    (h) => h.investedAmount || 0,
  );
  const paidInCapital = sum(
    own.shareholders.filter((h) => h.category !== "Founder"),
    (h) => h.investedAmount || 0,
  );
  // Retained earnings are cumulative operating earnings + grants/non-dilutive
  // income minus dividends. Non-cash carrying values sit in Asset Valuation Surplus.
  const nonCashAssets = wip + libraryAndIp + infrastructure + subsidiaries + goodwill;
  const accruedObligations = contractualCommitments + deferredObligations;
  const retainedEarnings =
    Math.round(flows.operating + flows.grantsAndCrowdfunding) -
    Math.round(flows.dividends);
  // Purchases capitalize cash into assets, so surplus is carrying value above
  // net investing spend. flows.investing is negative for purchases.
  const carryingSurplus = nonCashAssets + (flows.investing || 0) - accruedObligations;
  // Capital recorded on the books: opening founder capital, priced equity raises, less buybacks.
  const bookCapital = Math.round(flows.openingCapital + flows.equityFinancing - flows.buybacks);
  const treasuryAdjustments = bookCapital - founderContributedCapital - paidInCapital;
  const founderPct = ct.founderPct;
  const externalPct = Math.round((100 - founderPct) * 100) / 100;
  const founderEquity = Math.round((netWorth * founderPct) / 100);
  const externalInvestorEquity = netWorth - founderEquity;
  const ledgerCash = sum(s.ledger || [], (x) => x[2] || 0);
  // Cash set directly (scenario setup / older tools) without a ledger entry is disclosed, not hidden.
  const cashAdjustments = cash - ledgerCash;
  const contributedCapital = founderContributedCapital + paidInCapital + treasuryAdjustments;
  // Use carrying surplus from the books. When the sheet is otherwise honest this
  // equals the residual that makes Paid-in Capital + Retained Earnings + Surplus === Net Worth.
  const residualSurplus = netWorth - contributedCapital - retainedEarnings - cashAdjustments;
  const assetValuationSurplus =
    residualSurplus === carryingSurplus ? residualSurplus : carryingSurplus;
  const equityFromAccounts =
    contributedCapital + retainedEarnings + assetValuationSurplus;
  const unreconciled = netWorth - equityFromAccounts - cashAdjustments;
  // Studio Valuation reconciliation: studioValuation(s).total + subsidiaries === totalAssets - debt
  const valuationWithSubsidiaries = val.total + subsidiaries;

  return {
    assets: {
      cash,
      wip,
      library: val.library,
      ip: val.ip,
      libraryAndIp,
      infrastructure,
      subsidiaries,
      goodwill,
      total: totalAssets,
    },
    liabilities: {
      debt,
      productionReserves,
      talentGuarantees,
      contractualCommitments,
      deferredObligations,
      deferredRevenue,
      creditLineDrawn,
      corporateCardBalance,
      termLoans,
      bondsPayable,
      ownerLoansPayable,
      total: totalLiabilities,
    },
    equity: {
      founderPct,
      externalPct,
      founderEquity,
      externalInvestorEquity,
      founderContributedCapital,
      paidInCapital,
      retainedEarnings,
      assetValuationSurplus,
      carryingSurplus,
      treasuryAdjustments,
      cashAdjustments,
      bookCapital,
      netWorth,
    },
    bookValue: netWorth,
    marketValuation: val.total + subsidiaries,
    ledger: flows,
    unreconciled,
    studioValuationTotal: val.total,
    valuationWithSubsidiaries,
    // Balanced only when assets equal liabilities plus independently derived equity,
    // and every cash movement is recorded in the ledger.
    reconciles:
      totalAssets === totalLiabilities + equityFromAccounts + cashAdjustments &&
      totalAssets === totalLiabilities + founderEquity + externalInvestorEquity,
  };
}

export function cloneBalanceSheet(bs) {
  if (!bs) return null;
  return {
    reconstructed: Boolean(bs.reconstructed),
    historicalBreakdownRecorded: bs.historicalBreakdownRecorded !== false && bs.assets?.wip != null,
    capturedAtWeek: bs.capturedAtWeek ?? null,
    note: bs.note || "",
    assets: {
      cash: bs.assets?.cash ?? null,
      wip: bs.assets?.wip ?? null,
      library: bs.assets?.library ?? null,
      ip: bs.assets?.ip ?? null,
      libraryAndIp: bs.assets?.libraryAndIp ?? null,
      infrastructure: bs.assets?.infrastructure ?? null,
      subsidiaries: bs.assets?.subsidiaries ?? null,
      goodwill: bs.assets?.goodwill ?? null,
      total: bs.assets?.total ?? null,
    },
    liabilities: {
      debt: bs.liabilities?.debt ?? null,
      contractualCommitments: bs.liabilities?.contractualCommitments ?? null,
      deferredObligations: bs.liabilities?.deferredObligations ?? null,
      deferredRevenue: bs.liabilities?.deferredRevenue ?? null,
      ownerLoansPayable: bs.liabilities?.ownerLoansPayable ?? null,
      total: bs.liabilities?.total ?? null,
    },
    equity: {
      paidInCapital: bs.equity?.paidInCapital ?? null,
      retainedEarnings: bs.equity?.retainedEarnings ?? null,
      assetValuationSurplus: bs.equity?.assetValuationSurplus ?? null,
      founderContributedCapital: bs.equity?.founderContributedCapital ?? null,
      treasuryAdjustments: bs.equity?.treasuryAdjustments ?? null,
      cashAdjustments: bs.equity?.cashAdjustments ?? null,
      founderPct: bs.equity?.founderPct ?? null,
      externalPct: bs.equity?.externalPct ?? null,
      founderEquity: bs.equity?.founderEquity ?? null,
      externalInvestorEquity: bs.equity?.externalInvestorEquity ?? null,
      netWorth: bs.equity?.netWorth ?? null,
    },
    reconciles: bs.reconciles ?? null,
  };
}

export function snapshotYearEndBalanceSheet(s, endWeek = s?.week || 0) {
  const live = computeBalanceSheet(s);
  const cloned = cloneBalanceSheet(live);
  cloned.capturedAtWeek = endWeek;
  cloned.historicalBreakdownRecorded = true;
  cloned.reconstructed = false;
  cloned.note = "";
  return cloned;
}

export function reconstructClosedYearBalanceSheet(s, endWeek, stored = null) {
  const closingCash = ledgerCashAt(s, endWeek);
  const live = computeBalanceSheet(s);
  const storedCash = stored?.assets?.cash;
  const liveCash = s.cash || 0;
  const storedLooksLive =
    stored?.assets?.total != null &&
    stored.assets.total === live.assets.total &&
    stored.equity?.netWorth === live.equity.netWorth &&
    closingCash !== liveCash;
  const storedCashMatchesYearEnd = storedCash == null || storedCash === closingCash;
  const storedLooksYearEnd = Boolean(stored?.assets) && storedCashMatchesYearEnd && !storedLooksLive;

  if (storedLooksYearEnd && stored.assets.wip != null && stored.liabilities?.total != null) {
    const cloned = cloneBalanceSheet(stored);
    cloned.assets.cash = storedCash ?? closingCash;
    cloned.historicalBreakdownRecorded = true;
    cloned.reconstructed = false;
    return cloned;
  }

  if (storedLooksYearEnd && stored.assets.total != null) {
    const cloned = cloneBalanceSheet(stored);
    cloned.assets.cash = storedCash ?? closingCash;
    cloned.historicalBreakdownRecorded = stored.assets.wip != null;
    cloned.reconstructed = stored.assets.wip == null;
    if (!cloned.historicalBreakdownRecorded) {
      cloned.note =
        "Year-end totals were stored, but the individual non-cash asset and liability lines were not recorded.";
    }
    return cloned;
  }

  return {
    reconstructed: true,
    historicalBreakdownRecorded: false,
    capturedAtWeek: endWeek,
    note:
      "This closed year did not store a year-end balance sheet. Cash is the ledger balance at fiscal year close. Non-cash assets, liabilities, and net worth were not recorded and are not estimated.",
    assets: {
      cash: closingCash,
      wip: null,
      library: null,
      ip: null,
      libraryAndIp: null,
      infrastructure: null,
      subsidiaries: null,
      goodwill: null,
      total: null,
    },
    liabilities: {
      debt: null,
      contractualCommitments: null,
      deferredObligations: null,
      deferredRevenue: null,
      ownerLoansPayable: null,
      total: null,
    },
    equity: {
      paidInCapital: null,
      retainedEarnings: null,
      assetValuationSurplus: null,
      founderContributedCapital: null,
      treasuryAdjustments: null,
      cashAdjustments: null,
      founderPct: null,
      externalPct: null,
      founderEquity: null,
      externalInvestorEquity: null,
      netWorth: null,
    },
    reconciles: null,
  };
}

export function balanceSheetReconciles(bs) {
  if (!bs || bs.assets?.total == null || bs.liabilities?.total == null || bs.equity?.netWorth == null) {
    return false;
  }
  return bs.assets.total === bs.liabilities.total + bs.equity.netWorth;
}

// ---- Studio Co-Productions (Sony + Marvel / Spider-Man style) ----

export function eligibleCoProducers(s, f, partnerCompany) {
  const partner = s.companies?.[partnerCompany];
  const partnerLabel = partner?.label || "Partner Studio";
  const producers = initProducers(s);
  const assigned = producers.find((p) => p.id === f.producerId);
  const playerProducers = [
    { name: s.producer || "Studio Founder", studio: s.studio, side: "player" },
  ];
  if (assigned && assigned.name !== s.producer) {
    playerProducers.push({
      name: assigned.name,
      studio: s.studio,
      side: "player",
    });
  }
  const partnerProducers = [
    {
      name: partnerLabel + " Head of Production",
      studio: partnerLabel,
      side: "partner",
    },
  ];
  return {
    playerProducers,
    partnerProducers,
    eligibleProducers: [...playerProducers, ...partnerProducers],
  };
}

export function configureCoProduction(s, f, d) {
  check(f, "Select a film");
  check(
    !isSoldStudioFilm(f) && !["In theaters", "Library", "Cancelled"].includes(f.stage),
    "Co-production terms must be set before theatrical release",
  );
  if (d.remove || d.partnerCompany === "" || d.partnerCompany == null) {
    delete f.coProduction;
    return null;
  }
  const idx = +d.partnerCompany;
  const partner = s.companies?.[idx];
  check(partner && !partner.acquired, "Choose an active rival studio as co-production partner");

  const budgetSplitPct = num(d.budgetSplitPct ?? 50, 20, 80);
  const marketingSplitPct = num(d.marketingSplitPct ?? budgetSplitPct, 20, 80);
  const revenueSplitPct = num(d.revenueSplitPct ?? budgetSplitPct, 20, 80);
  const ipOwner = ["Player", "Partner", "Shared"].includes(d.ipOwner)
    ? d.ipOwner
    : "Shared";

  const { playerProducers, partnerProducers, eligibleProducers } =
    eligibleCoProducers(s, f, idx);

  f.coProduction = {
    partnerCompany: idx,
    partnerName: partner.label,
    budgetSplitPct,
    marketingSplitPct,
    revenueSplitPct,
    ipOwner,
    playerProducers,
    partnerProducers,
    eligibleProducers,
    configuredWeek: s.week,
  };
  news(
    s,
    s.studio +
      " & " +
      partner.label +
      " form co-production on " +
      f.title +
      " (" +
      budgetSplitPct +
      "% budget / " +
      revenueSplitPct +
      "% receipts)",
  );
  return f.coProduction;
}

export const playerBudgetFraction = (f) =>
  f?.coProduction ? (f.coProduction.budgetSplitPct ?? 50) / 100 : 1;

export const playerMarketingFraction = (f) =>
  f?.coProduction ? (f.coProduction.marketingSplitPct ?? 50) / 100 : 1;

export const playerRevenueFraction = (f) =>
  f?.coProduction ? (f.coProduction.revenueSplitPct ?? 50) / 100 : 1;

// Returns a studio's filmography including co-productions (with badge metadata) without duplicating industry records
export function studioFilmography(s, companyIndex) {
  if (companyIndex == null || companyIndex === -1) {
    return (s.films || []).map((f) => ({
      ...f,
      isCoProduction: !!f.coProduction,
      coProdBadge: f.coProduction
        ? "Co-Prod w/ " +
          f.coProduction.partnerName +
          " (" +
          f.coProduction.revenueSplitPct +
          "%)"
        : null,
    }));
  }
  const own = (s.competition || [])
    .filter((x) => x.company === companyIndex)
    .map((x) => ({ ...x, isCoProduction: false, coProdBadge: null }));
  const coProds = (s.films || [])
    .filter((f) => f.coProduction?.partnerCompany === companyIndex)
    .map((f) => ({
      ...f,
      isCoProduction: true,
      coProdBadge:
        "Co-Prod w/ " +
        s.studio +
        " (" +
        (100 - (f.coProduction.revenueSplitPct ?? 50)) +
        "%)",
    }));
  return [...own, ...coProds].sort((a, b) => (b.release || 0) - (a.release || 0));
}


// ---- Single Authoritative Financial Calculation Layer ----
// Shared across Executive Overview, Finances, Annual Reports, and Studio Archives.
// Strictly separates Operating Revenue/Expenses from Investing and Financing Cash Flows
// so debt draws, credit lines, bonds, equity rounds, and IPO proceeds NEVER appear in Operating Revenue.

export const REPORTING_PERIODS = [
  { id: "current_quarter", label: "Current Quarter" },
  { id: "ytd", label: "YTD" },
  { id: "trailing_52w", label: "Trailing 52W" },
  { id: "previous_fy", label: "Previous Fiscal Year" },
  { id: "lifetime", label: "Lifetime" },
];

const NON_OP_FINANCING_EXACT = /^(Capital$|Sandbox capital$|Sandbox adjustment$|Founder capital contribution$|Funding Round|Equity Round|IPO Proceeds|Follow-On Equity|Loan$|Repayment$|Credit draw$|Credit payment$|Credit line|Corporate Card draw$|Corporate Card payment$|Dividend distribution|Share Repurchase|Corporate Bond Issuance|Corporate Bond Maturity|Corporate Bond Redemption|Distribution credit draw$|Distribution credit payment$|Owner loan from founder$|Owner loan repayment$)/i;
const INVESTING_RE = /^(IP Acquisition|IP buyout|IP rights|IP · |IP upgrade|Original IP Commission|Studio Acquisition|Acquisition Cash|Subsidiary formation|Subsidiary Divestiture|Franchise sale|Platform launch|Facility ·|Office Upgrade|Office Consolidation Exit Fee|Virtual Stage|Ownership$|Full film ownership)|^Real estate · (Purchase|Construct|Upgrade|Sale of|Lease deposit)/i;

export function isInvestingLedgerType(typeRaw) {
  return INVESTING_RE.test(String(typeRaw || ""));
}

// classifyLedgerEntry is pure in (type, amount); late-game renders classify the
// same handful of ledger labels tens of thousands of times, so reuse results.
const ledgerClassCache = new Map();

export function classifyLedgerEntry(typeRaw, amount = 0) {
  let byAmount = ledgerClassCache.get(typeRaw);
  if (byAmount !== undefined) {
    const hit = byAmount.get(amount);
    if (hit !== undefined) return { section: hit.section, bucket: hit.bucket, amount: hit.amount };
  }
  const res = computeClassifyLedgerEntry(typeRaw, amount);
  if (byAmount === undefined) {
    if (ledgerClassCache.size > 20000) ledgerClassCache.clear();
    byAmount = new Map();
    ledgerClassCache.set(typeRaw, byAmount);
  }
  if (byAmount.size < 64) byAmount.set(amount, res);
  return { section: res.section, bucket: res.bucket, amount: res.amount };
}

function computeClassifyLedgerEntry(typeRaw, amount = 0) {
  const t = String(typeRaw || "");
  const n = Number(amount) || 0;

  // 1. Financing Cash Flows (NEVER operating revenue or expense)
  if (NON_OP_FINANCING_EXACT.test(t)) {
    let sub = "otherFinancing";
    if (/^(Capital|Sandbox capital|Sandbox adjustment|Founder capital contribution)$/i.test(t)) sub = "capital";
    else if (/^(Loan$|Credit draw$|Credit line draw|Corporate Card draw$|Corporate Bond Issuance|Distribution credit draw$|Owner loan from founder$)/i.test(t)) sub = "debtInflow";
    else if (/^(Repayment$|Credit payment$|Credit line repayment|Corporate Card payment$|Corporate Bond Maturity|Corporate Bond Redemption|Distribution credit payment$|Owner loan repayment$)/i.test(t)) sub = "debtRepayment";
    else if (/^(Funding Round|Equity Round|IPO Proceeds|Follow-On Equity)/i.test(t)) sub = "equityInflow";
    else if (/^Dividend/i.test(t)) sub = "dividends";
    else if (/^Share Repurchase/i.test(t)) sub = "buybacks";
    return { section: "financing", bucket: sub, amount: n };
  }
  if (t.startsWith("Startup Financing")) {
    if (DEFERRED_PROCEEDS.test(t) || GRANT_PROCEEDS.test(t)) {
      return { section: "operatingRevenue", bucket: "grantsAndOther", amount: n };
    }
    if (DILUTIVE_STARTUP.test(t)) {
      return { section: "financing", bucket: "equityInflow", amount: n };
    }
    return { section: "operatingRevenue", bucket: "grantsAndOther", amount: n };
  }

  // 2. Investing Cash Flows (M&A, real estate capex, asset sales — NEVER operating revenue/expense)
  if (INVESTING_RE.test(t)) {
    return { section: "investing", bucket: n >= 0 ? "divestitures" : "acquisitionsAndCapex", amount: n };
  }

  // 3. Operating Revenue (amount > 0)
  if (n > 0) {
    if (/Theatrical|Re-release theatrical/i.test(t)) {
      return { section: "operatingRevenue", bucket: "theatrical", amount: n };
    }
    if (/^Subsidiary catalog/i.test(t)) {
      return { section: "operatingRevenue", bucket: "subsidiaryCatalog", amount: n };
    }
    if (/^Real estate · Rival lease|Excess capacity|Facility rental/i.test(t)) {
      return { section: "operatingRevenue", bucket: "facilityLeasing", amount: n };
    }
    if (t === POST_HOUSE_LEDGER_LABEL || /^Post-production house · outside client work/i.test(t)) {
      return { section: "operatingRevenue", bucket: "postHouseClients", amount: n };
    }
    if (t === MARKETING_AGENCY_LEDGER_LABEL || /^Marketing agency · outside client fees/i.test(t)) {
      return { section: "operatingRevenue", bucket: "grantsAndOther", amount: n };
    }
    if (t === SOUNDTRACK_LEDGER_LABEL || /^Music label · soundtrack royalties/i.test(t)) {
      return { section: "operatingRevenue", bucket: "thirdPartyLicensing", amount: n };
    }
    if (/^Subscriptions$|^Streaming advertising$/i.test(t)) {
      return { section: "operatingRevenue", bucket: "streamingSubscriptions", amount: n };
    }
    if (/^TV /i.test(t)) {
      return { section: "operatingRevenue", bucket: "television", amount: n };
    }
    if (/Streaming|Licensing|Auto-License|Catalogue|Novux licensing|Festival advance|royalties/i.test(t)) {
      return { section: "operatingRevenue", bucket: "thirdPartyLicensing", amount: n };
    }
    return { section: "operatingRevenue", bucket: "grantsAndOther", amount: n };
  }

  // 4. Operating Expenses (amount < 0)
  if (n < 0) {
    const abs = -n;
    if (/Operating Expenses · (Employee Benefits|Culture Initiatives|Corporate Events|Corporate Communications)/i.test(t)) {
      return { section: "operatingExpense", bucket: "corporateLife", amount: abs };
    }
    if (/Real estate upkeep|Early lease termination|Facilities upkeep|Vault storage/i.test(t)) {
      return { section: "operatingExpense", bucket: "facilitiesUpkeep", amount: abs };
    }
    if (/Executive|CEO Salary|President Salary|Signing Bonus|Severance|Profit Participation/i.test(t)) {
      return { section: "operatingExpense", bucket: "payrollAndExec", amount: abs };
    }
    if (/Novux R&D|R&D ·|Workflow Automation/i.test(t)) {
      return { section: "operatingExpense", bucket: "rd", amount: abs };
    }
    if (/Overhead|interest|Corporate Bond Coupon|Operating Expenses|Operating division overhead/i.test(t)) {
      return { section: "operatingExpense", bucket: "overheadAndInterest", amount: abs };
    }
    if (/^Post-production house · client work costs/i.test(t)) {
      return { section: "operatingExpense", bucket: "production", amount: abs };
    }
    if (t === MARKETING_AGENCY_COST_LABEL || /^Marketing agency · client work costs/i.test(t)) {
      return { section: "operatingExpense", bucket: "marketing", amount: abs };
    }
    if (/Marketing|Distribution|Public relations|trailer|TV advertising|Super Bowl|Press tour|Festival|For your consideration|Convention|Comic-Con|FYC/i.test(t)) {
      return { section: "operatingExpense", bucket: "marketing", amount: abs };
    }
    if (/^Streaming operations$/i.test(t)) {
      return { section: "operatingExpense", bucket: "streamingPlatform", amount: abs };
    }
    if (/Production|Photography|Shoot|Screenplay|Script|Post|editing|sound|effects|Actor|Director|Writer|Producer|Co-writer|Rights|Adaptation|Studio cut|Re-edit|Test screening|Additional photography|Rented stages|Outside post-production|Performance · |Box bonus · |Backend · |Streaming rights|Streaming license payment|Streaming license revenue share|TV Greenlight|TV Renewal|TV Production|Re-release · /i.test(t)) {
      return { section: "operatingExpense", bucket: "production", amount: abs };
    }
    return { section: "operatingExpense", bucket: "otherOperating", amount: abs };
  }

  return { section: "zero", bucket: "zero", amount: 0 };
}

export function normalizeReportingPeriod(period = "trailing_52w") {
  const p = String(period || "trailing_52w").trim();
  if (p === "Quarterly" || p === "current_quarter") return "current_quarter";
  if (p === "YTD" || p === "ytd") return "ytd";
  if (p === "Annual" || p === "trailing_52w") return "trailing_52w";
  if (p === "previous_fy" || p === "Previous Fiscal Year") return "previous_fy";
  if (p === "All-Time" || p === "lifetime" || p === "Lifetime") return "lifetime";
  return "trailing_52w";
}

export function resolveReportingWindow(s, opts = {}) {
  const week = s.week || 0;
  if (opts.afterWeek !== undefined || opts.endWeek !== undefined) {
    const afterWeek = opts.afterWeek !== undefined ? opts.afterWeek : -Infinity;
    const endWeek = opts.endWeek !== undefined ? opts.endWeek : week;
    const len = Number.isFinite(afterWeek) ? Math.max(1, endWeek - afterWeek) : 0;
    return {
      period: opts.period ? normalizeReportingPeriod(opts.period) : "custom",
      afterWeek,
      endWeek,
      prevAfterWeek: len > 0 ? afterWeek - len : null,
      prevEndWeek: len > 0 ? afterWeek : null,
    };
  }
  const period = normalizeReportingPeriod(opts.period);
  if (period === "lifetime") {
    return { period, afterWeek: -Infinity, endWeek: week, prevAfterWeek: null, prevEndWeek: null };
  }
  if (period === "current_quarter") {
    if (opts.period === "Quarterly") {
      return { period, afterWeek: week - 13, endWeek: week, prevAfterWeek: week - 26, prevEndWeek: week - 13 };
    }
    const qIdx = week > 0 ? Math.floor((week - 1) / 13) : 0;
    const afterWeek = qIdx * 13;
    const len = Math.max(1, week - afterWeek);
    return {
      period,
      afterWeek,
      endWeek: week,
      prevAfterWeek: qIdx > 0 ? (qIdx - 1) * 13 : null,
      prevEndWeek: qIdx > 0 ? qIdx * 13 : null,
    };
  }
  if (period === "ytd") {
    const fyIdx = week > 0 ? Math.floor((week - 1) / 52) : 0;
    const afterWeek = fyIdx * 52;
    return {
      period,
      afterWeek,
      endWeek: week,
      prevAfterWeek: fyIdx > 0 ? (fyIdx - 1) * 52 : null,
      prevEndWeek: fyIdx > 0 ? fyIdx * 52 : null,
    };
  }
  if (period === "previous_fy") {
    const fyIdx = week > 0 ? Math.floor((week - 1) / 52) : 0;
    if (fyIdx <= 0) {
      return { period, afterWeek: -1, endWeek: -1, prevAfterWeek: null, prevEndWeek: null };
    }
    const prevEnd = fyIdx * 52;
    const prevAfter = (fyIdx - 1) * 52;
    return {
      period,
      afterWeek: prevAfter,
      endWeek: prevEnd,
      prevAfterWeek: fyIdx > 1 ? (fyIdx - 2) * 52 : null,
      prevEndWeek: fyIdx > 1 ? (fyIdx - 1) * 52 : null,
    };
  }
  // trailing_52w (default)
  const afterWeek = week - 52;
  return {
    period: "trailing_52w",
    afterWeek,
    endWeek: week,
    prevAfterWeek: afterWeek - 52,
    prevEndWeek: afterWeek,
  };
}

// Film lookup for ledger attribution, keyed by String(id). Player films win over acquired-library
// records with the same id, matching the previous map overwrite order.
export function ledgerFilmIndex(s) {
  const map = new Map();
  for (const f of s.films || []) if (f) map.set(String(f.id), f);
  for (const f of s.corporate?.acquiredLibrary || []) if (f && f.id != null && f.subsidiaryId != null) map.set(String(f.id), f);
  return map;
}

// Entities a film's ledger lines are attributed to: [{ id, share }]. id null = Main Studio.
// Films with no co-labels keep the previous single-entity attribution exactly.
export function filmLedgerAttribution(f) {
  const co = filmCoLabelIds(f);
  if (!co.length) return [{ id: f?.subsidiaryId ? f.subsidiaryId : null, share: 1 }];
  const entities = filmAttributionEntities(f);
  return entities.map((id) => ({ id, share: 1 / entities.length }));
}

function aggregateLedgerWindow(s, afterWeek, endWeek, scope = "consolidated") {
  const corp = initCorporate(s);
  const subs = corp.subsidiaries || [];
  const filmIndex = ledgerFilmIndex(s);
  const targetSubId = scope.startsWith("subsidiary:") ? scope.slice("subsidiary:".length) : null;

  const rev = {
    theatrical: 0,
    streamingSubscriptions: 0,
    thirdPartyLicensing: 0,
    television: 0,
    streamingAndLicensing: 0,
    subsidiaryCatalog: 0,
    facilityLeasing: 0,
    postHouseClients: 0,
    grantsAndOther: 0,
  };
  const exp = {
    production: 0,
    streamingPlatform: 0,
    marketing: 0,
    payrollAndExec: 0,
    corporateLife: 0,
    facilitiesUpkeep: 0,
    rd: 0,
    overheadAndInterest: 0,
    otherOperating: 0,
  };
  const fin = {
    capital: 0,
    debtInflow: 0,
    debtRepayment: 0,
    equityInflow: 0,
    dividends: 0,
    buybacks: 0,
    otherFinancing: 0,
  };
  let investingCashFlow = 0;
  let investingInflows = 0;
  let investingOutflows = 0;

  const perSubRevenue = new Map(subs.map((sub) => [sub.id, 0]));
  const perSubExpenses = new Map(subs.map((sub) => [sub.id, 0]));
  let parentOnlyRevenue = 0;
  let parentOnlyExpenses = 0;

  let rows;
  if (renderCacheActive()) {
    const byWeek = renderMemo("corporate:ledgerByWeek", () => {
      const buckets = new Map();
      const ledger = s.ledger || [];
      for (let i = 0; i < ledger.length; i++) {
        const row = ledger[i];
        const w = row[0];
        let bucket = buckets.get(w);
        if (!bucket) {
          bucket = [];
          buckets.set(w, bucket);
        }
        bucket.push(row);
      }
      return buckets;
    });
    rows = [];
    if (endWeek > afterWeek) {
      const lo = Math.floor(afterWeek) + 1;
      const hi = Math.floor(endWeek);
      for (let w = lo; w <= hi; w++) {
        const bucket = byWeek.get(w);
        if (bucket) {
          for (let j = 0; j < bucket.length; j++) rows.push(bucket[j]);
        }
      }
    }
  } else {
    rows = (s.ledger || []).filter(([w]) => w > afterWeek && w <= endWeek);
  }

  for (const [, typeRaw, amtRaw, filmId] of rows) {
    const t = String(typeRaw || "");
    const amt = Number(amtRaw) || 0;
    const cls = classifyLedgerEntry(t, amt);

    // Determine entity ownership of this ledger entry (zero double-counting!)
    let attribution;
    if (/^Subsidiary catalog · /i.test(t)) {
      const matched = subsidiaryForName(s, t.replace(/^Subsidiary catalog · /i, "").trim());
      attribution = [{ id: matched ? matched.id : null, share: 1 }];
    } else if (filmId && filmIndex.has(String(filmId)) && (filmIndex.get(String(filmId)).subsidiaryId || filmCoLabelIds(filmIndex.get(String(filmId))).length)) {
      attribution = filmLedgerAttribution(filmIndex.get(String(filmId)));
    } else if (filmId) {
      attribution = [{ id: null, share: 1 }];
    } else {
      attribution = [{ id: tvSubsidiaryIdForLedgerType(s, t), share: 1 }];
    }

    // Track entity-level operating totals for consolidated breakdown
    if (cls.section === "operatingRevenue" || cls.section === "operatingExpense") {
      for (const part of attribution) {
        const portion = attribution.length === 1 ? cls.amount : cls.amount * part.share;
        if (cls.section === "operatingRevenue") {
          if (part.id) perSubRevenue.set(part.id, (perSubRevenue.get(part.id) || 0) + portion);
          else parentOnlyRevenue += portion;
        } else if (part.id) perSubExpenses.set(part.id, (perSubExpenses.get(part.id) || 0) + portion);
        else parentOnlyExpenses += portion;
      }
    }

    // Scope filtering. Consolidated always counts the whole entry once.
    let scopeFactor = 1;
    if (scope !== "consolidated") {
      scopeFactor = 0;
      for (const part of attribution) {
        if (scope === "parent" && !part.id) scopeFactor += part.share;
        if (targetSubId && part.id != null && String(part.id) === String(targetSubId)) scopeFactor += part.share;
      }
      if (scopeFactor <= 0) continue;
    }
    const scopedCls = scopeFactor === 1 ? cls : { ...cls, amount: cls.amount * scopeFactor };

    if (cls.section === "financing") {
      fin[cls.bucket] = (fin[cls.bucket] || 0) + scopedCls.amount;
    } else if (cls.section === "investing") {
      investingCashFlow += scopedCls.amount;
      if (scopedCls.amount >= 0) investingInflows += scopedCls.amount;
      else investingOutflows += -scopedCls.amount;
    } else if (cls.section === "operatingRevenue") {
      rev[cls.bucket] += scopedCls.amount;
      if (cls.bucket === "streamingSubscriptions" || cls.bucket === "thirdPartyLicensing") {
        rev.streamingAndLicensing += scopedCls.amount;
      }
    } else if (cls.section === "operatingExpense") {
      exp[cls.bucket] += scopedCls.amount;
    }
  }

  const totalRevenue =
    rev.theatrical +
    rev.streamingSubscriptions +
    rev.thirdPartyLicensing +
    rev.television +
    rev.subsidiaryCatalog +
    rev.facilityLeasing +
    rev.postHouseClients +
    rev.grantsAndOther;
  const totalExpenses =
    exp.production +
    exp.streamingPlatform +
    exp.marketing +
    exp.payrollAndExec +
    exp.corporateLife +
    exp.facilitiesUpkeep +
    exp.rd +
    exp.overheadAndInterest +
    exp.otherOperating;
  const netOperatingIncome = totalRevenue - totalExpenses;
  const operatingCashFlow = netOperatingIncome;
  const financingCashFlow =
    fin.capital +
    fin.debtInflow +
    fin.debtRepayment +
    fin.equityInflow +
    fin.dividends +
    fin.buybacks +
    fin.otherFinancing;
  const netCashChange = operatingCashFlow + investingCashFlow + financingCashFlow;
  const openingCash = ledgerCashAt(s, afterWeek);
  const ledgerClosingCash = Number.isFinite(endWeek) ? ledgerCashAt(s, endWeek) : lifetimeLedgerCash(s);
  const livePeriod = !Number.isFinite(endWeek) || endWeek >= (s.week || 0);
  // Live statements close on studio cash. Historical periods close on the ledger
  // balance at that week so past years are not overwritten by today's cash.
  const closingCash = livePeriod ? (s.cash || 0) : ledgerClosingCash;
  const studioWindowCashChange = ledgerClosingCash - openingCash;
  // Scoped views share one studio cash pile. Other entities' cash movements are
  // disclosed separately so opening + this statement's flows still equals closing.
  const scopeCashAdjustment =
    scope === "consolidated" ? 0 : studioWindowCashChange - netCashChange;
  const cashReconciliation = closingCash - openingCash - netCashChange - scopeCashAdjustment;

  // Intercompany eliminations recorded in s.opex.intercompanyLedger during window
  const intercompanyEliminations = sum(
    (s.opex?.intercompanyLedger || []).filter((ic) => (ic.week || 0) > afterWeek && (ic.week || 0) <= endWeek),
    (ic) => ic.amount || 0,
  );

  const subsidiaryStatements = subs.map((sub) => {
    const r = perSubRevenue.get(sub.id) || 0;
    const e = perSubExpenses.get(sub.id) || 0;
    return {
      id: sub.id,
      name: sub.name,
      kind: sub.kind || "Subsidiary",
      active: sub.active !== false,
      revenue: r,
      expenses: e,
      intercompanyFee: 0,
      netIncome: r - e,
    };
  });

  return {
    incomeStatement: {
      theatricalRevenue: rev.theatrical,
      streamingSubscriptionsRevenue: rev.streamingSubscriptions,
      thirdPartyLicensingRevenue: rev.thirdPartyLicensing,
      televisionRevenue: rev.television,
      streamingLicensingRevenue: rev.streamingAndLicensing,
      catalogSubsidiaryRevenue: rev.subsidiaryCatalog,
      facilityLeasingRevenue: rev.facilityLeasing,
      postHouseClientsRevenue: rev.postHouseClients,
      otherOperatingRevenue: rev.grantsAndOther,
      totalRevenue,
      productionCosts: exp.production,
      streamingPlatformCosts: exp.streamingPlatform,
      marketingCosts: exp.marketing,
      payrollAndExecCosts: exp.payrollAndExec,
      corporateLifeCosts: exp.corporateLife,
      execFacilitiesCosts: exp.payrollAndExec + exp.facilitiesUpkeep,
      facilitiesUpkeepCosts: exp.facilitiesUpkeep,
      rdCosts: exp.rd,
      overheadInterestCosts: exp.overheadAndInterest,
      otherOperatingCosts: exp.otherOperating,
      totalExpenses,
      netOperatingIncome,
      operatingMarginPct: totalRevenue > 0 ? Number(((netOperatingIncome / totalRevenue) * 100).toFixed(1)) : 0,
    },
    cashFlow: {
      operatingCashFlow,
      investingCashFlow,
      investingInflows,
      investingOutflows,
      financingCashFlow,
      debtInflows: fin.debtInflow,
      debtRepayments: -fin.debtRepayment,
      equityInflows: fin.equityInflow,
      dividendsPaid: -fin.dividends,
      shareBuybacks: -fin.buybacks,
      capitalContributions: fin.capital,
      otherFinancing: fin.otherFinancing,
      scopeCashAdjustment,
      cashReconciliation,
      openingCash,
      closingCash,
      netCashChange,
      endingCash: closingCash,
    },
    entityBreakdown: {
      parent: {
        revenue: parentOnlyRevenue,
        expenses: parentOnlyExpenses,
        netIncome: parentOnlyRevenue - parentOnlyExpenses,
      },
      subsidiaries: subsidiaryStatements,
      intercompanyEliminations,
    },
    ledgerRowCount: rows.length,
  };
}

export function computeAuthoritativeFinancials(s, opts = {}) {
  const scope = opts.scope || "consolidated";
  const win = resolveReportingWindow(s, opts);
  const current = aggregateLedgerWindow(s, win.afterWeek, win.endWeek, scope);
  const prior =
    win.prevAfterWeek != null && win.prevEndWeek != null && win.prevEndWeek > 0
      ? aggregateLedgerWindow(s, win.prevAfterWeek, win.prevEndWeek, scope)
      : null;

  const balanceSheet = computeBalanceSheet(s);
  const consolidated = consolidatedParentSummary(s);

  const revenueDelta = prior
    ? current.incomeStatement.totalRevenue - prior.incomeStatement.totalRevenue
    : null;
  const netIncomeDelta = prior
    ? current.incomeStatement.netOperatingIncome - prior.incomeStatement.netOperatingIncome
    : null;
  const revenueDeltaPct =
    prior && prior.incomeStatement.totalRevenue > 0
      ? Number(((revenueDelta / prior.incomeStatement.totalRevenue) * 100).toFixed(1))
      : null;

  return {
    period: win.period,
    scope,
    window: { afterWeek: win.afterWeek, endWeek: win.endWeek },
    incomeStatement: current.incomeStatement,
    cashFlow: current.cashFlow,
    balanceSheet,
    consolidated,
    entityBreakdown: current.entityBreakdown,
    priorPeriod: prior
      ? {
          window: { afterWeek: win.prevAfterWeek, endWeek: win.prevEndWeek },
          totalRevenue: prior.incomeStatement.totalRevenue,
          totalExpenses: prior.incomeStatement.totalExpenses,
          netOperatingIncome: prior.incomeStatement.netOperatingIncome,
          revenueDelta,
          netIncomeDelta,
          revenueDeltaPct,
        }
      : null,
  };
}

export const STREAMING_SIGNUPS_KEY = "Attributed streaming signups";
export const LEGACY_STREAMING_SIGNUPS_KEY = "Attributed Novux+ signups";

const SERVICE_SNAPSHOT_KEYS = [
  "Subscribers",
  "MRR",
  "ARR",
  "Share %",
  "Growth",
  "Cancellations",
  "Subscriptions",
  "Original spending",
  "Platform costs",
  "Platform net",
  "Top original",
];

const SERVICE_LEDGER_RE = /^(Subscriptions|Streaming advertising|Streaming operations|Platform launch)$/i;

export function streamingServiceName(s) {
  return String(s?.empire?.service?.name || "").trim();
}

export function attributedStreamingSignupsLabel(s) {
  const serviceName = streamingServiceName(s);
  return serviceName ? "Attributed " + serviceName + " signups" : "Attributed streaming signups";
}

export function isStreamingSignupMetric(key) {
  return key === STREAMING_SIGNUPS_KEY || key === LEGACY_STREAMING_SIGNUPS_KEY;
}

export function readAttributedStreamingSignups(values) {
  if (!values) return null;
  if (values[STREAMING_SIGNUPS_KEY] != null) return values[STREAMING_SIGNUPS_KEY];
  if (values[LEGACY_STREAMING_SIGNUPS_KEY] != null) return values[LEGACY_STREAMING_SIGNUPS_KEY];
  return null;
}

function snapshotShowsStreamingService(values) {
  if (!values) return false;
  return SERVICE_SNAPSHOT_KEYS.some((key) => values[key] != null);
}

function streamingServiceStartWeek(s) {
  let start = null;
  const launch = Number(s?.empire?.service?.launch);
  if (Number.isFinite(launch)) start = launch;
  for (const row of s?.ledger || []) {
    if (String(row?.[1] || "") !== "Platform launch") continue;
    const week = Number(row[0]);
    if (!Number.isFinite(week)) continue;
    start = start == null ? week : Math.min(start, week);
  }
  return start;
}

// Weeks of streaming-service ledger rows, indexed once per ledger snapshot so
// per-year checks don't rescan the whole ledger. Falls back to the plain scan
// when the ledger isn't in week order.
const serviceWeekIndexCache = new WeakMap();

function ledgerHasServiceRowInWindow(s, start, end) {
  const ledger = s?.ledger || [];
  let hit = serviceWeekIndexCache.get(ledger);
  const gen = renderCacheGeneration();
  const verified = hit && gen !== 0 && hit.verifiedGen === gen;
  if (!hit || (!verified && !ledgerSnapshotMatches(ledger, hit.snap))) {
    const weeks = [];
    let sorted = true;
    let prev = -Infinity;
    const snap = new Array(ledger.length);
    for (let i = 0; i < ledger.length; i++) {
      const row = ledger[i];
      const raw = Number(row?.[0]);
      const w = Number(row?.[0]) || 0;
      if (w < prev) sorted = false;
      prev = w;
      snap[i] = Array.isArray(row) ? row.slice(0, 4) : row;
      if (SERVICE_LEDGER_RE.test(String(row?.[1] || ""))) weeks.push(raw);
    }
    hit = { snap, weeks, sorted, verifiedGen: gen };
    serviceWeekIndexCache.set(ledger, hit);
  } else {
    hit.verifiedGen = gen;
  }
  if (!hit.sorted) {
    for (const row of ledger) {
      const week = Number(row?.[0]);
      if (!(week > start && week <= end)) continue;
      if (SERVICE_LEDGER_RE.test(String(row?.[1] || ""))) return true;
    }
    return false;
  }
  for (const week of hit.weeks) {
    if (week > start && week <= end) return true;
  }
  return false;
}

export function streamingServiceInPeriod(s, afterWeek, endWeek, snapshotValues = null, inc = null) {
  const start = Number.isFinite(afterWeek) ? afterWeek : -Infinity;
  const end = Number.isFinite(endWeek) ? endWeek : s?.week || 0;
  if (snapshotShowsStreamingService(snapshotValues)) return true;
  if (inc && ((inc.streamingSubscriptionsRevenue || 0) !== 0 || (inc.streamingPlatformCosts || 0) !== 0)) {
    return true;
  }
  if (ledgerHasServiceRowInWindow(s, start, end)) return true;
  // Closed-year snapshots decide from that year's recorded metrics and ledger.
  // Today's service must not rewrite a year that closed before launch.
  if (snapshotValues) return false;
  const serviceStart = streamingServiceStartWeek(s);
  if (s?.empire?.service && serviceStart != null && serviceStart <= end) return true;
  if (s?.empire?.service && serviceStart == null) return true;
  return false;
}

export function streamingReportContext(s, afterWeek, endWeek, snapshotValues = null, inc = null) {
  return {
    inPeriod: streamingServiceInPeriod(s, afterWeek, endWeek, snapshotValues, inc),
    serviceName: streamingServiceName(s),
    signupsLabel: attributedStreamingSignupsLabel(s),
  };
}

function ledgerStreamingSplit(s, afterWeek, endWeek) {
  if (!s?.ledger) return null;
  const start = Number.isFinite(afterWeek) ? afterWeek : -Infinity;
  const end = Number.isFinite(endWeek) ? endWeek : s.week || 0;
  let subscriptions = 0;
  let licensing = 0;
  let saw = false;
  for (const row of s.ledger) {
    const week = Number(row?.[0]);
    if (!(week > start && week <= end)) continue;
    const amount = Number(row?.[2]) || 0;
    if (amount <= 0) continue;
    const cls = classifyLedgerEntry(row?.[1], amount);
    if (cls.section !== "operatingRevenue") continue;
    if (cls.bucket === "streamingSubscriptions") {
      subscriptions += cls.amount;
      saw = true;
    } else if (cls.bucket === "thirdPartyLicensing") {
      licensing += cls.amount;
      saw = true;
    }
  }
  return saw ? { subscriptions, licensing } : null;
}

export function resolveStreamingLicensingSplit(inc, opts = {}) {
  const splitReady = inc?.streamingSubscriptionsRevenue != null || inc?.thirdPartyLicensingRevenue != null;
  if (splitReady) {
    return {
      mode: "split",
      subscriptions: inc.streamingSubscriptionsRevenue || 0,
      licensing: inc.thirdPartyLicensingRevenue || 0,
    };
  }
  const combined = inc?.streamingLicensingRevenue || 0;
  const rebuilt = ledgerStreamingSplit(opts.s, opts.afterWeek, opts.endWeek);
  if (rebuilt && rebuilt.subscriptions + rebuilt.licensing === combined) {
    return { mode: "split", subscriptions: rebuilt.subscriptions, licensing: rebuilt.licensing };
  }
  if (!opts.streamingServiceInPeriod) {
    return { mode: "split", subscriptions: 0, licensing: combined };
  }
  return { mode: "combined", subscriptions: 0, licensing: 0, combined };
}

function showStreamingSubscriptionsLine(inc, opts = {}) {
  const split = resolveStreamingLicensingSplit(inc, opts);
  if (split.mode === "split" && split.subscriptions) return true;
  return Boolean(opts.streamingServiceInPeriod);
}

function showStreamingPlatformLine(inc, opts = {}) {
  if (inc?.streamingPlatformCosts) return true;
  return Boolean(opts.streamingServiceInPeriod);
}

export function incomeStatementLineOptions(s, afterWeek, endWeek, inc, snapshotValues = null) {
  return {
    streamingServiceInPeriod: streamingServiceInPeriod(s, afterWeek, endWeek, snapshotValues, inc),
    s,
    afterWeek,
    endWeek,
  };
}

export function incomeStatementRevenueLines(inc, opts = {}) {
  const split = resolveStreamingLicensingSplit(inc, opts);
  const rows = [
    { key: "theatricalRevenue", label: "Theatrical Rentals", amount: inc.theatricalRevenue || 0 },
  ];
  if (split.mode === "combined") {
    rows.push({
      key: "streamingLicensingRevenue",
      label: "Streaming & Licensing",
      amount: split.combined || 0,
    });
  } else {
    if (showStreamingSubscriptionsLine(inc, opts)) {
      rows.push({
        key: "streamingSubscriptionsRevenue",
        label: "Streaming Subscriptions",
        amount: split.subscriptions || 0,
      });
    }
    rows.push({
      key: "thirdPartyLicensingRevenue",
      label: "Third-Party Licensing",
      amount: split.licensing || 0,
    });
  }
  if (inc?.televisionRevenue) {
    rows.push({
      key: "televisionRevenue",
      label: "Television",
      amount: inc.televisionRevenue || 0,
    });
  }
  rows.push(
    { key: "catalogSubsidiaryRevenue", label: "Catalog & Subsidiaries", amount: inc.catalogSubsidiaryRevenue || 0 },
    { key: "facilityLeasingRevenue", label: "Facility Leasing", amount: inc.facilityLeasingRevenue || 0 },
  );
  if (inc?.postHouseClientsRevenue) {
    rows.push({
      key: "postHouseClientsRevenue",
      label: "Post-Production House",
      amount: inc.postHouseClientsRevenue || 0,
    });
  }
  rows.push({
    key: "otherOperatingRevenue",
    label: "Other Operating Revenue",
    amount: inc.otherOperatingRevenue || 0,
  });
  return rows;
}

export function incomeStatementExpenseLines(inc, opts = {}) {
  const rows = [
    { key: "productionCosts", label: "Production & Talent Costs", amount: inc.productionCosts || 0 },
  ];
  if (showStreamingPlatformLine(inc, opts)) {
    rows.push({
      key: "streamingPlatformCosts",
      label: "Streaming Platform Costs",
      amount: inc.streamingPlatformCosts || 0,
    });
  }
  rows.push(
    { key: "marketingCosts", label: "Marketing & Distribution", amount: inc.marketingCosts || 0 },
    { key: "payrollAndExecCosts", label: "Payroll & Executive Compensation", amount: inc.payrollAndExecCosts || 0 },
    { key: "corporateLifeCosts", label: "Corporate Life", amount: inc.corporateLifeCosts || 0 },
    { key: "facilitiesUpkeepCosts", label: "Facilities Upkeep", amount: inc.facilitiesUpkeepCosts || 0 },
    { key: "rdCosts", label: "Research & Development", amount: inc.rdCosts || 0 },
    { key: "overheadInterestCosts", label: "Overhead & Interest", amount: inc.overheadInterestCosts || 0 },
    { key: "otherOperatingCosts", label: "Other Operating Costs", amount: inc.otherOperatingCosts || 0 },
  );
  return rows;
}

export function cashFlowOperatingLines(cf, inc) {
  return [
    { key: "operatingReceipts", label: "Operating receipts", amount: inc?.totalRevenue || 0 },
    { key: "operatingPayments", label: "Operating payments", amount: -(inc?.totalExpenses || 0) },
  ];
}

export function cashFlowInvestingLines(cf) {
  return [
    { key: "investingInflows", label: "Asset sales & divestitures", amount: cf.investingInflows || 0 },
    { key: "investingOutflows", label: "Acquisitions & capital spending", amount: -(cf.investingOutflows || 0) },
  ];
}

export function cashFlowFinancingLines(cf) {
  return [
    { key: "capitalContributions", label: "Capital contributions", amount: cf.capitalContributions || 0 },
    { key: "debtInflows", label: "Debt draws", amount: cf.debtInflows || 0 },
    { key: "debtRepayments", label: "Debt repayments", amount: -(cf.debtRepayments || 0) },
    { key: "equityInflows", label: "Equity raises", amount: cf.equityInflows || 0 },
    { key: "dividendsPaid", label: "Dividends paid", amount: -(cf.dividendsPaid || 0) },
    { key: "shareBuybacks", label: "Share buybacks", amount: -(cf.shareBuybacks || 0) },
    { key: "otherFinancing", label: "Other financing", amount: cf.otherFinancing || 0 },
  ];
}

export function cashFlowRollforwardLines(cf) {
  const lines = [
    { key: "openingCash", label: "Opening cash", amount: cf.openingCash || 0 },
    { key: "operatingCashFlow", label: "Operating cash flow", amount: cf.operatingCashFlow || 0 },
    { key: "investingCashFlow", label: "Investing cash flow", amount: cf.investingCashFlow || 0 },
    { key: "financingCashFlow", label: "Financing cash flow", amount: cf.financingCashFlow || 0 },
  ];
  if (cf.scopeCashAdjustment) {
    lines.push({ key: "scopeCashAdjustment", label: "Cash movements outside this view", amount: cf.scopeCashAdjustment });
  }
  if (cf.cashReconciliation) {
    lines.push({ key: "cashReconciliation", label: "Cash reconciliation", amount: cf.cashReconciliation });
  }
  lines.push({ key: "closingCash", label: "Closing cash", amount: cf.closingCash ?? cf.endingCash ?? 0 });
  return lines;
}

// ---- Branded Financial Report Generator ----

export function financialReportPeriodLabel(period) {
  if (period === "Annual" || period === "trailing_52w") return "Trailing 52 Weeks (LTM)";
  if (period === "Quarterly" || period === "current_quarter") return "Trailing 13 Weeks";
  if (period === "All-Time" || period === "lifetime") return "All-Time";
  return String(period || "Trailing 13 Weeks");
}

export function filmProfitabilityBreakdown(s, f) {
  const worldwideGross = (f?.dom || 0) + (f?.int || 0);
  const totalReceipts = f?.revenue || 0;
  const cost = f?.cost || 0;
  let theatricalReceipts =
    typeof f?.theatricalReceipts === "number" ? f.theatricalReceipts : null;
  let postTheatricalReceipts =
    typeof f?.postTheatricalReceipts === "number" ? f.postTheatricalReceipts : null;

  if (theatricalReceipts == null || postTheatricalReceipts == null) {
    let theatrical = 0;
    let post = 0;
    let sawFilmRevenue = false;
    for (const row of s?.ledger || []) {
      const filmId = row?.[3] || 0;
      const amount = Number(row?.[2]) || 0;
      if (filmId !== f?.id || amount <= 0) continue;
      sawFilmRevenue = true;
      if (/Theatrical|Re-release theatrical/i.test(String(row?.[1] || ""))) theatrical += amount;
      else post += amount;
    }
    if (sawFilmRevenue) {
      theatricalReceipts = theatrical;
      postTheatricalReceipts = post;
    }
  }

  return {
    worldwideGross,
    theatricalReceipts,
    theatricalNet:
      theatricalReceipts == null ? null : theatricalReceipts - cost,
    postTheatricalReceipts,
    totalReceipts,
    cost,
    lifetimeNet: totalReceipts - cost,
    signups: f?.signups || 0,
    streaming: Boolean(f?.original || f?.strategy === "Streaming"),
  };
}

export function generateFinancialReport(s, period = "Quarterly") {
  const c = initCorporate(s);
  const validPeriod = ["Quarterly", "Annual", "All-Time"].includes(period)
    ? period
    : "Quarterly";
  const auth = computeAuthoritativeFinancials(s, { period: validPeriod, scope: "consolidated" });

  const topFilms = [...(s.films || [])]
    .filter((f) => f.release != null && f.release <= s.week)
    .sort((a, b) => (b.dom || 0) + (b.int || 0) - ((a.dom || 0) + (a.int || 0)))
    .slice(0, 5)
    .map((f) => {
      const profit = filmProfitabilityBreakdown(s, f);
      return {
        id: f.id,
        title: f.title,
        worldwideGross: profit.worldwideGross,
        theatricalReceipts: profit.theatricalReceipts,
        theatricalNet: profit.theatricalNet,
        postTheatricalReceipts: profit.postTheatricalReceipts,
        studioReceipts: profit.totalReceipts,
        cost: profit.cost,
        net: profit.lifetimeNet,
        lifetimeNet: profit.lifetimeNet,
        signups: profit.signups,
        streaming: profit.streaming,
        coProduction: f.coProduction
          ? f.coProduction.partnerName + " (" + f.coProduction.revenueSplitPct + "%)"
          : null,
      };
    });

  const topFranchises = [...(s.brands || [])]
    .filter((b) => (b.entries || 0) > 0 || (b.gross || 0) > 0)
    .sort((a, b) => (b.gross || 0) - (a.gross || 0))
    .slice(0, 5)
    .map((b) => ({
      id: b.id,
      title: b.title,
      entries: b.entries || 0,
      gross: b.gross || 0,
      recognition: b.recognition || 0,
    }));

  const currentYear = (s.year || 2026) + Math.floor((s.week || 0) / 52);
  const quarter = Math.floor(((s.week || 0) % 52) / 13) + 1;
  const streaming = streamingReportContext(
    s,
    auth.window.afterWeek,
    auth.window.endWeek,
    null,
    auth.incomeStatement,
  );

  return {
    branding: {
      studio: s.studio,
      producer: s.producer,
      date: date(s),
      period: validPeriod,
      periodLabel: financialReportPeriodLabel(validPeriod),
      year: currentYear,
      quarter,
      reputation: s.rep || 0,
      founderEquityPct: c.founderEquityPct,
      subsidiaryCount: c.subsidiaries.length,
    },
    incomeStatement: auth.incomeStatement,
    balanceSheet: auth.balanceSheet,
    cashFlow: auth.cashFlow,
    consolidated: auth.consolidated,
    window: auth.window,
    streaming,
    topFilms,
    topFranchises,
  };
}

function reportShowsStreamingRows(report) {
  if (report?.streaming?.inPeriod) return true;
  const inc = report?.incomeStatement || {};
  return Boolean(inc.streamingSubscriptionsRevenue || inc.streamingPlatformCosts);
}

export function formatFinancialReportText(report) {
  const b = report.branding;
  const inc = report.incomeStatement;
  const bs = report.balanceSheet;
  const cf = report.cashFlow;
  const periodLabel = b.periodLabel || financialReportPeriodLabel(b.period);
  const lines = [
    "============================================================",
    b.studio.toUpperCase() + " — " + periodLabel.toUpperCase() + " EXECUTIVE FINANCIAL REPORT",
    "As of " + b.date + " (Q" + b.quarter + " " + b.year + ") | Head of Studio: " + b.producer,
    "Reputation: " + b.reputation + "/100 | Founder Equity: " + b.founderEquityPct + "% | Subsidiaries: " + b.subsidiaryCount,
    "============================================================",
    "",
    "INCOME STATEMENT (" + periodLabel + ")",
    ...incomeStatementRevenueLines(inc, {
      streamingServiceInPeriod: reportShowsStreamingRows(report),
      afterWeek: report.window?.afterWeek,
      endWeek: report.window?.endWeek,
    }).map((row) => "  " + row.label + ": " + money(row.amount)),
    "  TOTAL REVENUE:             " + money(inc.totalRevenue),
    ...incomeStatementExpenseLines(inc, { streamingServiceInPeriod: reportShowsStreamingRows(report) }).map((row) => "  " + row.label + ": " + money(-row.amount)),
    "  TOTAL EXPENSES:            " + money(-inc.totalExpenses),
    "  NET OPERATING INCOME:      " + money(inc.netOperatingIncome),
    "",
    "BALANCE SHEET",
    "  ASSETS",
    "    Cash:                    " + money(bs.assets.cash),
    "    Work-in-Progress:        " + money(bs.assets.wip),
    "    Film Library & IP:       " + money(bs.assets.libraryAndIp),
    "    Studio Infrastructure:   " + money(bs.assets.infrastructure),
    "    Subsidiaries:            " + money(bs.assets.subsidiaries),
    "    Reputation Goodwill:     " + money(bs.assets.goodwill),
    "    TOTAL ASSETS:            " + money(bs.assets.total),
    "  LIABILITIES",
    "    Debt & Credit Line:      " + money(bs.liabilities.debt),
    "    Contractual Commitments: " + money(bs.liabilities.contractualCommitments),
    "    Deferred/Accrued:        " + money(bs.liabilities.deferredObligations),
    "    TOTAL LIABILITIES:       " + money(bs.liabilities.total),
    "  EQUITY",
    "    Founder Contributed Capital: " + money(bs.equity.founderContributedCapital || 0),
    "    Paid-in Investor Capital: " + money(bs.equity.paidInCapital || 0),
    "    Retained Earnings:       " + money(bs.equity.retainedEarnings || 0),
    "    Asset Valuation Surplus: " + money(bs.equity.assetValuationSurplus || 0),
    "    Founder Equity (" + bs.equity.founderPct + "%):  " + money(bs.equity.founderEquity),
    "    Investor Equity (" + bs.equity.externalPct + "%): " + money(bs.equity.externalInvestorEquity),
    "    TOTAL NET WORTH:         " + money(bs.equity.netWorth),
    "",
    "CASH FLOW SUMMARY (" + periodLabel + ")",
    "  Opening Cash:              " + money(cf.openingCash),
    "  Operating Cash Flow:       " + money(cf.operatingCashFlow),
    ...cashFlowOperatingLines(cf, inc).map((row) => "    " + row.label + ": " + money(row.amount)),
    "  Investing Cash Flow:       " + money(cf.investingCashFlow),
    ...cashFlowInvestingLines(cf).map((row) => "    " + row.label + ": " + money(row.amount)),
    "  Financing Cash Flow:       " + money(cf.financingCashFlow),
    ...cashFlowFinancingLines(cf).map((row) => "    " + row.label + ": " + money(row.amount)),
    ...(cf.scopeCashAdjustment ? ["  Cash movements outside this view: " + money(cf.scopeCashAdjustment)] : []),
    ...(cf.cashReconciliation ? ["  Cash reconciliation:       " + money(cf.cashReconciliation)] : []),
    "  Net Cash Change:           " + money(cf.netCashChange),
    "  Closing Cash:              " + money(cf.closingCash ?? cf.endingCash),
  ];
  if (report.topFilms.length) {
    lines.push("", "TOP PERFORMING FILMS");
    for (const f of report.topFilms) {
      lines.push(
        "  - " +
          f.title +
          (f.coProduction ? " [Co-Prod w/ " + f.coProduction + "]" : "") +
          " | WW Gross: " +
          money(f.worldwideGross) +
          " | Theatrical receipts: " +
          (f.theatricalReceipts == null ? "—" : money(f.theatricalReceipts)) +
          " | Theatrical Net: " +
          (f.theatricalNet == null ? "—" : money(f.theatricalNet)) +
          " | Post-Theatrical: " +
          (f.postTheatricalReceipts == null ? "—" : money(f.postTheatricalReceipts)) +
          " | Lifetime Net: " +
          money(f.lifetimeNet ?? f.net) +
          (reportShowsStreamingRows(report) && f.streaming ? " | Attributed signups (memo): " + (f.signups || 0) : ""),
      );
    }
  }
  return lines.join("\n");
}

// Command dispatcher for corporate & co-production actions
export function corporateAction(s, f, a, d, pay) {
  initCorporate(s);
  switch (a) {
    case "acquireIpCatalog": {
      const raw = String(d.catalogId ?? d.id ?? "");
      let catalogId = raw;
      let financing = d.financing || null;
      if (!financing && raw.includes("|")) {
        const [cid, cPct, dPct, ePct] = raw.split("|");
        catalogId = cid;
        financing = { cashPct: +cPct, debtPct: +dPct, equityPct: +ePct };
      }
      acquireIpCatalog(s, catalogId, pay, financing);
      return true;
    }
    case "acquireRivalStudio": {
      const raw = String(d.companyIndex ?? d.id ?? "");
      let companyIndex = d.companyIndex ?? d.id;
      let financing = d.financing || null;
      if (!financing && raw.includes("|")) {
        const [idxStr, cPct, dPct, ePct] = raw.split("|");
        companyIndex = +idxStr;
        financing = { cashPct: +cPct, debtPct: +dPct, equityPct: +ePct };
      }
      acquireRivalStudio(s, companyIndex, pay, financing);
      return true;
    }
    case "createSubsidiary":
      createSubsidiary(s, d.name, d.kind, pay);
      return true;
    case "foldSubsidiary":
      foldSubsidiary(s, d.subsidiaryId ?? d.id);
      return true;
    case "renameSubsidiary":
      renameSubsidiary(s, d.subsidiaryId ?? d.id, d.name ?? d.newName);
      return true;
    case "mergeSubsidiary":
      mergeSubsidiary(s, d, pay);
      return true;
    case "assignFilmSubsidiary":
      assignFilmSubsidiary(s, f, d.subsidiaryId, coLabelsFromForm(d));
      return true;
    case "claimFilmRelease":
      claimFilmRelease(s, f, d.subsidiaryId);
      return true;
    case "assignTvSubsidiary":
      assignTvSubsidiary(s, d.seriesId ?? d.id, d.subsidiaryId);
      return true;
    case "raiseInvestment":
      raiseInvestment(s, d, pay);
      return true;
    case "declareDividend":
      declareDividend(s, d.amount, pay);
      return true;
    case "configureExecComp":
      configureExecComp(s, d);
      return true;
    case "payExecBonus":
      payExecBonus(s, d.amount, pay);
      return true;
    case "configureCoProduction":
      configureCoProduction(s, f, d);
      return true;
    case "setAutoLicenseDefault":
      s.corporate.autoLicenseDefault = autoLicenseFlag(d.enabled);
      news(
        s,
        "Studio-wide automatic licensing renewals " +
          (s.corporate.autoLicenseDefault ? "enabled" : "disabled"),
      );
      return true;
    case "setFilmAutoLicense":
      check(f, "Select a film");
      f.autoLicense = autoLicenseFlag(d.enabled);
      return true;
    case "renameStudio":
      renameStudio(s, d.newName ?? d.studio ?? d.name);
      return true;
    default:
      return false;
  }
}
