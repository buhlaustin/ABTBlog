import { producerPresidentBlocker } from "./producer-presidents.js";
// Live Historical Film Releases, Studio Genre Affinity, and Genre-Aware Unique Title Generator.
import { benchmarks } from "./benchmarks.js";
import { credits as benchmarkStudios } from "./studios.js";
import { HISTORICAL_CAREER_RECORDS } from "./talent-history.js";

// ── Deterministic Hash / PRNG Helpers ────────────────────────────────────────
function hashStr(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function normTitle(t) {
  return String(t || "")
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const clampVal = (x, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, Math.round(x)));

// ── 1. Studio Genre Affinity (Weighted, NOT 100% Lock-In) ────────────────────
export const STUDIO_GENRE_AFFINITY = {
  "Walt Disney Pictures": {
    primary: ["Fantasy", "Animation", "Musical", "Action"],
    secondary: ["Comedy", "Drama", "Sports", "Sci-Fi"],
  },
  "Marvel Studios": {
    primary: ["Superhero", "Action", "Sci-Fi"],
    secondary: ["Fantasy", "Thriller", "Comedy"],
  },
  "Pixar Animation Studios": {
    primary: ["Animation", "Fantasy", "Comedy"],
    secondary: ["Sci-Fi", "Drama", "Musical"],
  },
  "Lucasfilm": {
    primary: ["Sci-Fi", "Action", "Fantasy"],
    secondary: ["Historical Epic", "Drama", "Thriller"],
  },
  "20th Century Studios": {
    primary: ["Sci-Fi", "Action", "Thriller", "Drama"],
    secondary: ["Comedy", "Horror", "Historical Epic", "Fantasy"],
  },
  "Searchlight Pictures": {
    primary: ["Drama", "Biopic", "Comedy", "Satire"],
    secondary: ["Thriller", "Mystery", "Historical Epic", "Horror", "Romance"],
  },
  "Universal Pictures": {
    primary: ["Action", "Sci-Fi", "Thriller", "Comedy", "Horror"],
    secondary: ["Drama", "Fantasy", "Biopic", "Disaster", "Musical", "Romance"],
  },
  "Illumination": {
    primary: ["Animation", "Comedy", "Fantasy"],
    secondary: ["Musical", "Action", "Sci-Fi"],
  },
  "DreamWorks Animation": {
    primary: ["Animation", "Fantasy", "Comedy"],
    secondary: ["Action", "Musical", "Sci-Fi"],
  },
  "Focus Features": {
    primary: ["Drama", "Biopic", "Historical Epic", "Mystery"],
    secondary: ["Thriller", "Comedy", "Satire", "Crime", "Romance"],
  },
  "Warner Bros. Pictures": {
    primary: ["Action", "Superhero", "Sci-Fi", "Fantasy", "Drama"],
    secondary: ["Thriller", "Horror", "Comedy", "Biopic", "Crime"],
  },
  "New Line Cinema": {
    primary: ["Horror", "Fantasy", "Thriller", "Comedy"],
    secondary: ["Action", "Drama", "Crime", "Mystery"],
  },
  "Columbia Pictures": {
    primary: ["Action", "Superhero", "Comedy", "Sci-Fi"],
    secondary: ["Thriller", "Drama", "Horror", "Crime", "Romance"],
  },
  "Sony Pictures Animation": {
    primary: ["Animation", "Comedy", "Fantasy", "Superhero"],
    secondary: ["Sci-Fi", "Musical", "Action"],
  },
  "Paramount Pictures": {
    primary: ["Action", "Sci-Fi", "Thriller", "Horror", "Comedy"],
    secondary: ["Drama", "War", "Animation", "Biopic"],
  },
  "Lionsgate": {
    primary: ["Action", "Thriller", "Horror", "Crime"],
    secondary: ["Sci-Fi", "Drama", "Comedy", "Mystery"],
  },
  "A24": {
    primary: ["Drama", "Horror", "Thriller", "Satire", "Comedy"],
    secondary: ["Sci-Fi", "Mystery", "Biopic", "Crime", "Romance"],
  },
  "Metro-Goldwyn-Mayer": {
    primary: ["Action", "Drama", "Thriller", "Sports"],
    secondary: ["Crime", "Comedy", "Biopic", "War"],
  },
  "Blumhouse Productions": {
    primary: ["Horror", "Thriller", "Mystery"],
    secondary: ["Sci-Fi", "Drama", "Crime"],
  },
  "Neon": {
    primary: ["Drama", "Thriller", "Horror", "Satire", "Mystery"],
    secondary: ["Crime", "Biopic", "Comedy", "Romance"],
  },
};

const FOCUS_GENRE_FALLBACK = {
  Blockbusters: ["Action", "Sci-Fi", "Fantasy", "Superhero", "Thriller"],
  Franchises: ["Action", "Sci-Fi", "Fantasy", "Animation", "Superhero"],
  Prestige: ["Drama", "Biopic", "Historical Epic", "Thriller", "Satire", "Romance"],
  Horror: ["Horror", "Thriller", "Mystery"],
  Action: ["Action", "Thriller", "Crime", "Sci-Fi"],
  Variety: ["Drama", "Comedy", "Action", "Thriller", "Sci-Fi", "Romance"],
};

function makeLocalRoll(seedInit) {
  let state = (seedInit >>> 0) || 1;
  return (n) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * n);
  };
}

export function pickStudioGenre(s, company, rollFn, randomFn, allGenres) {
  void randomFn;
  const localSeed = rollFn
    ? rollFn(s, 0x7fffffff)
    : ((s?.seed ?? 1) ^ Math.imul((s?.week ?? 0) + 1, 2654435761)) >>> 0;
  if (company?.genre && allGenres.includes(company.genre)) return company.genre;
  const lRoll = makeLocalRoll(localSeed ^ hashStr(company?.label || "studio"));
  const pct = lRoll(100);
  const affinity = STUDIO_GENRE_AFFINITY[company?.label];
  if (affinity) {
    // 84% primary studio identity, 12% adjacent secondary, 4% full-slate diversification
    if (pct < 84) {
      const pool = affinity.primary.filter((g) => allGenres.includes(g));
      if (pool.length) return pool[lRoll(pool.length)];
    } else if (pct < 96) {
      const pool = affinity.secondary.filter((g) => allGenres.includes(g));
      if (pool.length) return pool[lRoll(pool.length)];
    }
    return allGenres[lRoll(allGenres.length)];
  }
  const focusKey = Object.keys(FOCUS_GENRE_FALLBACK).find((k) =>
    String(company?.focus || "").includes(k),
  );
  if (focusKey && pct < 82) {
    const pool = FOCUS_GENRE_FALLBACK[focusKey].filter((g) => allGenres.includes(g));
    if (pool.length) return pool[lRoll(pool.length)];
  }
  return allGenres[lRoll(allGenres.length)];
}

// ── 2. Genre-Aware Title Generation with Uniqueness & Repetition Guard ───────
const STOP_WORDS = new Set([
  "the", "and", "for", "from", "with", "into", "over", "under", "that", "this",
  "your", "our", "her", "his", "its", "all", "one", "two", "out", "off", "not",
  "how", "who", "why", "what", "when", "where", "day", "night", "new", "old",
]);

function significantWords(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
}

function leadingSignificantWord(str) {
  const words = significantWords(str);
  return words[0] || "";
}

const GENRE_POOLS = {
  Horror: {
    adj: ["Hollow", "Pale", "Wicked", "Sunken", "Rotting", "Black", "Cursed", "Buried", "Cold", "Blind", "Bitter", "Silent", "Forsaken", "Grim", "Haunted", "Bleak"],
    noun: ["Chapel", "Cellar", "Orchard", "Ward", "Attic", "Hollow", "Marrow", "Coven", "Shrine", "Cradle", "Veil", "Lantern", "Belfry", "Hearth", "Moth", "Wraith", "Choir", "Bell"],
    place: ["Blackwood", "Briar Creek", "Ashford", "Marrow Hill", "Ravenscroft", "Saint Jude", "Coldwater", "Hollow Pines", "Redmire", "Alder House", "Sable Ridge", "Gallow’s End"],
    verb: ["Look Back", "Open the Door", "Answer the Bell", "Wake the Dead", "Cross the Creek", "Speak Its Name", "Turn Out the Light", "Enter the Ward", "Stay After Dark"],
    single: ["Nightfall", "Marrow", "Belfry", "Possession", "Seance", "Hexwood", "Husk", "Shroud", "Covenant", "Omen", "Wither", "Eulogy"],
  },
  Comedy: {
    adj: ["Awkward", "Broke", "Chaotic", "Accidental", "Desperate", "Overbooked", "Runaway", "Uninvited", "Clueless", "Fabulous", "Terrible", "Shameless"],
    noun: ["Wedding", "Reunion", "Vacation", "Roommates", "Alibi", "Promotion", "Internship", "Caravan", "Bridesmaids", "Neighbors", "In-Laws", "Bake-Off", "Roadtrip"],
    person: ["Uncle Gary", "The Best Man", "Two Exes", "Three Cousins", "My Boss", "The Intern", "Sunday League", "The Landlady", "The Backup Band", "Four Dad Friends"],
    thing: ["The HOA", "Suburbia", "Tax Season", "Summer Camp", "Book Club", "The Cruise Ship", "Thanksgiving", "The Alumni Gala", "City Hall", "The Ski Lodge"],
    verb: ["Survive", "Crash", "Fake", "Ruin", "Steal", "Win", "Escape", "Cancel"],
    obj: ["a Destination Wedding", "the Company Retreat", "a Royal Gala", "Your Own Funeral", "High School Again", "the Family Business", "Parent-Teacher Night", "a Millionaire’s Yacht"],
  },
  Satire: {
    adj: ["Disruptive", "Synergistic", "Artisanal", "Mandatory", "Curated", "Privileged", "Verified", "Algorithmic", "Organic", "Luxury"],
    noun: ["Bunker", "Summit", "Keynote", "Retreat", "Manifesto", "Influencer", "Boardroom", "Algorithm", "Wellness", "Gala", "Startup", "Billionaire"],
    place: ["Davos", "Malibu", "Silicon Valley", "The Hamptons", "Manhattan", "Aspen", "Beverly Hills", "The Compound"],
    single: ["Optics", "Pivot", "Cancelable", "Leverage", "Unicorn", "Downsize", "Vanguard", "Brandscape", "Monetize"],
  },
  Superhero: {
    hero: ["Solaris", "Valkyrie", "Nightwing", "Apex", "Cobalt", "Aegis", "Tempest", "Vanguard", "Hyperion", "Sentinel", "Nova", "Specter", "Paragon", "Zephyr", "Kestrel", "Obsidian"],
    subtitle: ["Zero Hour", "Genesis", "First Strike", "Fractured Skies", "Dark Horizon", "Awakening", "Reckoning", "Iron Dawn", "Eclipse", "Ascension", "Shattered Crown", "New Order"],
    order: ["Guardians", "Defenders", "Titans", "Heralds", "Champions", "Keepers", "Watchers", "Knights"],
    place: ["Meridian", "the Citadel", "Olympus", "the Astral Rift", "Valhalla", "the Iron Spire", "New Eden", "the Ninth Realm"],
  },
  Drama: {
    role: ["Tailor", "Violinist", "Architect", "Judge", "Painter", "Watchmaker", "Surgeon", "Translator", "Novelist", "Pianist", "Baker", "Librarian", "Diplomat", "Conductor"],
    obj: ["Daughter", "Confession", "Promise", "Alibi", "Notebook", "Testimony", "Secret", "Inheritance", "Portrait", "Sonata", "Verdict", "Farewell"],
    season: ["Autumn", "Winter", "October", "November", "Summer", "April", "Sundays", "Mornings", "Evenings"],
    place: ["Lisbon", "Vienna", "Kyoto", "Savannah", "Dublin", "Naples", "Montreal", "Prague", "Venice", "Bordeaux", "Edinburgh", "Charleston", "Genoa"],
    adj: ["Fragile", "Distant", "Tender", "Fading", "Borrowed", "Unspoken", "Restless", "Golden", "Ordinary", "Honest", "Private", "Lingering"],
    life: ["Grace", "Mercy", "Hours", "Distance", "Weather", "Seasons", "Memory", "Devotion", "Harbor", "Silence", "Truth", "Belonging"],
    single: ["Afterglow", "Stillness", "Tidewater", "Keepsake", "Solitude", "Passage", "Remnant", "Grace", "Lullaby", "Elegy", "Interlude", "Verdict"],
  },
  "Sci-Fi": {
    station: ["Orbital", "Station", "Sector", "Helios", "Kepler", "Aether", "Vesper", "Chronos", "Meridian", "Solstice", "Cygnus", "Ceres"],
    code: ["Nine", "Zero", "Prime", "Omega", "Delta", "Seven", "Echo", "Vanguard", "Vector", "Drift"],
    adj: ["Synthetic", "Quantum", "Astral", "Binary", "Cryo", "Solar", "Orbital", "Parallel", "Terminal", "Luminous", "Kinetic", "Deep"],
    noun: ["Horizon", "Protocol", "Continuum", "Paradox", "Singularity", "Telemetry", "Expanse", "Archive", "Threshold", "Beacon", "Colony", "Drift"],
    event: ["the Collapse", "Earthfall", "the Signal", "Zero Day", "the Eclipse", "the Crossing", "the Long Sleep", "Contact"],
    single: ["Exoplanet", "Parallax", "Chronicle", "Stardrift", "Automata", "Terra", "Heliosphere", "Synapse", "Voidwalker", "Aether"],
  },
  Animation: {
    creature: ["Fox", "Dragon", "Owl", "Badger", "Sparrow", "Bear", "Firefly", "Turtle", "Griffin", "Kitten", "Penguin", "Otter", "Cloudmaker", "Clockmaker"],
    realm: ["Cloudhaven", "Starfall", "Willowbrook", "Emberwood", "Sunspire", "Tinker Town", "Moonbay", "Bramblewood", "Pebble Creek", "Skyreach", "Lantern Valley"],
    name: ["Milo", "Pip", "Juniper", "Bramble", "Lumi", "Clover", "Toby", "Zuzu", "Barnaby", "Wren", "Kiko", "Nora"],
    artifact: ["Starlight Compass", "Clockwork Bird", "Whispering Map", "Singing Bell", "Paper Dragon", "Golden Acorn", "Cloudship", "Moonstone", "Painted Kite"],
    adj: ["Little", "Brave", "Clever", "Wandering", "Curious", "Flying", "Painted", "Mighty", "Hidden", "Bright"],
  },
  Fantasy: {
    adj: ["Ashen", "Shattered", "Gilded", "Sunken", "Emerald", "Silver", "Thorn", "Ivory", "Crowned", "Starborn", "Runic", "Ancient"],
    noun: ["Throne", "Citadel", "Blade", "Covenant", "Labyrinth", "Crown", "Grimoire", "Spire", "Scepter", "Oath", "Sanctum", "Kingdom"],
    realm: ["Valen", "Eldoria", "Oakhaven", "Frosthold", "Aurelia", "Dunmore", "Vaelor", "Myr", "Kaelen", "Sablemere", "Highwatch"],
    role: ["Sorcerer", "Ranger", "Alchemist", "Blacksmith", "Oracle", "Heir", "Cartographer", "Scribe"],
  },
  Action: {
    adj: ["Iron", "Lethal", "Rogue", "Shattered", "Terminal", "Apex", "Red", "Black", "Rapid", "Savage", "Steel", "Vigilant"],
    noun: ["Extraction", "Protocol", "Convoy", "Vendetta", "Interceptor", "Outpost", "Perimeter", "Crossfire", "Reckoning", "Velocity", "Payload", "Run"],
    place: ["Tangier", "Marseille", "Bangkok", "Istanbul", "Vladivostok", "Cairo", "Bucharest", "Macau", "Casablanca", "Panama"],
    single: ["Overdrive", "Detonation", "Flashpoint", "Ricochet", "Deadlock", "Killswitch", "Afterburn", "Lockdown", "Firebreak", "Hammerfall"],
  },
  Thriller: {
    adj: ["Cold", "Double", "Blind", "Silent", "Dead", "Fractured", "Missing", "Redacted", "Unseen", "Narrow", "Dark", "Final"],
    noun: ["Witness", "Alibi", "Dossier", "Informant", "Cipher", "Verdict", "Suspect", "Wiretap", "Decoy", "Ransom", "Leverage", "Corridor"],
    place: ["the 14th Floor", "Room 408", "the Night Train", "Pier Seven", "the Embassy", "the Safe House", "the Border", "Terminal C"],
    single: ["Subterfuge", "Counterfeit", "Redacted", "Complicit", "Alibi", "Blackmail", "Crosshair", "Surveillance", "Deception", "Tightrope"],
  },
  Crime: {
    adj: ["Dirty", "Gilded", "Crooked", "Clean", "Southside", "Uptown", "Bitter", "Heavy", "Velvet", "Slick"],
    noun: ["Syndicate", "Heist", "Ledger", "Racket", "Vault", "Cartel", "Fixer", "Score", "Alley", "Payoff", "Crew", "Kingpin"],
    place: ["Atlantic City", "South Boston", "Newark", "Detroit", "Chicago", "Miami", "Antwerp", "Marseille", "Las Vegas", "Baltimore"],
    single: ["Contraband", "Kingpin", "Skim", "Racket", "Payoff", "Heist", "Grifter", "Bookmaker", "Wire", "Launder"],
  },
  Mystery: {
    adj: ["Vanishing", "Locked", "Missing", "Unfinished", "Forgotten", "Stranded", "Poisoned", "Anonymous", "Secret", "Curious"],
    noun: ["Heir", "Manor", "Letter", "Guest", "Alibi", "Portrait", "Key", "Diaries", "Testament", "Passenger", "Clock", "Mansion"],
    place: ["Ravenswood", "the Orient Express", "Clifftop Hall", "Glass Island", "Whitby Manor", "St. Ives", "the Grand Hotel", "Bramble Hall"],
  },
  Biopic: {
    noun: ["Visionary", "Maestro", "Architect", "Rebel", "Champion", "Pioneer", "Maverick", "Icon", "Composer", "Aviator", "Statesman"],
    first: ["Eleanor", "Arthur", "Clara", "Julian", "Beatrice", "Marcus", "Helena", "Theodore", "Nadia", "Samuel", "Vivian", "Frederick"],
    last: ["Vance", "Caldwell", "Sinclair", "Mercer", "Keller", "Ashworth", "Delgado", "Sterling", "Whitmore", "Prescott", "Harrow", "Bramwell"],
    place: ["Fleet Street", "Tin Pan Alley", "Abbey Road", "Beacon Hill", "Harlem", "Montmartre", "Greenwich Village", "Bletchley"],
  },
  "Historical Epic": {
    adj: ["Imperial", "Gilded", "Sovereign", "Fallen", "Eternal", "Crimson", "Golden", "Unbroken", "Conquered", "Sacred"],
    noun: ["Empire", "Dynasty", "Siege", "Armada", "Republic", "Legion", "Crown", "Voyage", "Treaty", "Citadel", "Rebellion", "Banner"],
    place: ["Carthage", "Byzantium", "Alexandria", "Constantinople", "Thebes", "Babylon", "Sparta", "Samarkand", "Florence", "Troy"],
  },
  War: {
    adj: ["Forgotten", "Broken", "Last", "Forward", "Northern", "Shattered", "Long", "Bitter", "Iron", "Silent"],
    noun: ["Battalion", "Bridge", "Outpost", "Trench", "Convoy", "Squadron", "Salient", "Front", "Garrison", "Patrol", "Beachhead", "Ridge"],
    place: ["Ardennes", "Dunkirk", "Monte Cassino", "Anzio", "Gallipoli", "Guadalcanal", "Bastogne", "Normandy", "Tobruk", "Kasserine"],
  },
  Western: {
    adj: ["Dusty", "Bitter", "Red", "Hollow", "Lonesome", "Deadwood", "Iron", "Pale", "Dry", "Wild"],
    noun: ["Canyon", "Marshal", "Bounty", "Outlaw", "Ridge", "Stagecoach", "Frontier", "Drifter", "Ranch", "Crossing", "Saloon", "Trail"],
    place: ["Brimstone", "Red Rock", "Cimarron", "Abilene", "Laredo", "Silver Creek", "Mesa Verde", "Copper Basin", "Tombstone"],
  },
  Sports: {
    adj: ["Underdog", "Final", "Ninth-Inning", "Championship", "Overtime", "Unbeaten", "Relentless", "Golden", "Rookie", "Varsity"],
    noun: ["Season", "Rival", "Comeback", "Dynasty", "Match", "Cup", "Title", "Derby", "Sprint", "Ring", "Playoff", "Glory"],
    place: ["Friday Night", "Center Court", "The Ninth", "The Final Lap", "The Podium", "Home Plate", "The Bell", "Overtime"],
  },
  Musical: {
    adj: ["Midnight", "Velvet", "Electric", "Golden", "Starlight", "Broadway", "Silver", "Neon", "Rhythm", "Encore"],
    noun: ["Encore", "Cabaret", "Symphony", "Ballroom", "Chorus", "Spotlight", "Serenade", "Overture", "Matinee", "Harmony", "Melody", "Revue"],
    place: ["42nd Street", "The Savoy", "Harlem", "Montmartre", "The Rialto", "Sunset Strip", "The Apollo", "The Palace"],
  },
  Documentary: {
    adj: ["Untold", "Hidden", "Forgotten", "Quiet", "Unseen", "Last", "Secret", "True", "Lost", "American"],
    noun: ["Truth", "Story", "Witness", "Record", "Archive", "Testimony", "Investigation", "Portrait", "Chronicle", "Confession", "Voyage", "Experiment"],
    place: ["Main Street", "the Rust Belt", "the Arctic", "Death Valley", "the Newsroom", "Appalachia", "the Open Ocean", "Silicon Valley"],
  },
  Romance: {
    adj: ["Quiet", "Unexpected", "Second", "Summer", "Midnight", "Borrowed", "Almost", "Written", "Parisian", "Last"],
    noun: ["Letter", "Kiss", "Promise", "Wedding", "Valentine", "Postcard", "Serenade", "Proposal", "Reunion", "Affair"],
    place: ["Paris", "Notting Hill", "Verona", "Brooklyn", "the Riviera", "Savannah", "Rome", "the Lake House"],
    single: ["Ever After", "Two Tickets", "The Long Way Home", "Meet Me at Noon", "Yours", "Always, Almost", "Hold the Light", "Second First Kiss"],
  },
  Disaster: {
    adj: ["Tectonic", "Supercell", "Category Five", "Subzero", "Volcanic", "Solar", "Seismic", "Abyssal", "Shattered", "Critical"],
    noun: ["Faultline", "Impact", "Blackout", "Meltdown", "Tsunami", "Quake", "Inferno", "Vortex", "Avalanche", "Landfall", "Tremor", "Storm"],
    place: ["San Andreas", "Yellowstone", "The Atlantic", "Pacific Rim", "Mount Rainier", "The Grid", "The Dam", "Sector Nine"],
  },
};

function buildCandidateTitle(s, genre, rollFn) {
  const g = GENRE_POOLS[genre] ? genre : "Drama";
  const p = GENRE_POOLS[g];
  const pick = (arr) => arr[rollFn(s, arr.length)];
  const pattern = rollFn(s, 6);

  switch (g) {
    case "Horror":
      if (pattern === 0) return "The " + pick(p.noun) + " at " + pick(p.place);
      if (pattern === 1) return "Don’t " + pick(p.verb);
      if (pattern === 2) return pick(p.place) + " " + pick(p.noun);
      if (pattern === 3) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 4) return "Beneath " + pick(p.place);
      return pick(p.single);
    case "Comedy":
      if (pattern === 0) return pick(p.person) + " vs. " + pick(p.thing);
      if (pattern === 1) return "How to " + pick(p.verb) + " " + pick(p.obj);
      if (pattern === 2) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 3) return pick(p.person) + "’s " + pick(p.noun);
      if (pattern === 4) return "Surviving " + pick(p.thing);
      return pick(p.adj) + " " + pick(p.noun);
    case "Satire":
      if (pattern === 0) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 1) return pick(p.noun) + " in " + pick(p.place);
      if (pattern === 2) return "Exit from " + pick(p.place);
      if (pattern === 3) return pick(p.adj) + " " + pick(p.place);
      if (pattern === 4) return "The " + pick(p.place) + " " + pick(p.noun);
      return pick(p.single);
    case "Superhero":
      if (pattern === 0) return pick(p.hero) + ": " + pick(p.subtitle);
      if (pattern === 1) return "The " + pick(p.order) + " of " + pick(p.place);
      if (pattern === 2) return "Rise of " + pick(p.hero);
      if (pattern === 3) return pick(p.hero) + " of " + pick(p.place);
      if (pattern === 4) return pick(p.order) + ": " + pick(p.subtitle);
      return pick(p.hero);
    case "Sci-Fi":
      if (pattern === 0) return pick(p.station) + " " + pick(p.code);
      if (pattern === 1) return "After " + pick(p.event);
      if (pattern === 2) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 3) return pick(p.noun) + " " + pick(p.code);
      if (pattern === 4) return "Beyond " + pick(p.station);
      return pick(p.single);
    case "Animation":
      if (pattern === 0) return pick(p.name) + " and the " + pick(p.artifact);
      if (pattern === 1) return "The " + pick(p.creature) + " of " + pick(p.realm);
      if (pattern === 2) return "Journey to " + pick(p.realm);
      if (pattern === 3) return "The " + pick(p.adj) + " " + pick(p.creature);
      if (pattern === 4) return pick(p.realm) + " Chronicles";
      return "The " + pick(p.artifact);
    case "Fantasy":
      if (pattern === 0) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 1) return "The " + pick(p.role) + " of " + pick(p.realm);
      if (pattern === 2) return pick(p.noun) + " of " + pick(p.realm);
      if (pattern === 3) return "Crown of " + pick(p.realm);
      if (pattern === 4) return "The " + pick(p.realm) + " " + pick(p.noun);
      return pick(p.adj) + " " + pick(p.realm);
    case "Action":
      if (pattern === 0) return pick(p.place) + " " + pick(p.noun);
      if (pattern === 1) return pick(p.adj) + " " + pick(p.noun);
      if (pattern === 2) return "Escape from " + pick(p.place);
      if (pattern === 3) return "The " + pick(p.place) + " Job";
      if (pattern === 4) return "Target: " + pick(p.place);
      return pick(p.single);
    case "Thriller":
      if (pattern === 0) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 1) return "Inside " + pick(p.place);
      if (pattern === 2) return pick(p.noun) + " at " + pick(p.place);
      if (pattern === 3) return pick(p.adj) + " " + pick(p.noun);
      if (pattern === 4) return "No Way Out of " + pick(p.place);
      return pick(p.single);
    case "Crime":
      if (pattern === 0) return pick(p.place) + " " + pick(p.noun);
      if (pattern === 1) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 2) return "Kings of " + pick(p.place);
      if (pattern === 3) return pick(p.adj) + " " + pick(p.noun);
      if (pattern === 4) return "The " + pick(p.place) + " " + pick(p.noun);
      return pick(p.single);
    case "Mystery":
      if (pattern === 0) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 1) return "Murder at " + pick(p.place);
      if (pattern === 2) return "The Secret of " + pick(p.place);
      if (pattern === 3) return "The " + pick(p.noun) + " of " + pick(p.place);
      if (pattern === 4) { const a = pick(p.adj); return (/^[aeiou]/i.test(a) ? "An " : "A ") + a + " " + pick(p.noun); }
      return "Visitors to " + pick(p.place);
    case "Biopic":
      if (pattern === 0) return pick(p.first) + " " + pick(p.last);
      if (pattern === 1) return "The " + pick(p.noun) + " of " + pick(p.place);
      if (pattern === 2) return pick(p.last) + ": A Life";
      if (pattern === 3) return "Becoming " + pick(p.first);
      if (pattern === 4) return "The Ballad of " + pick(p.first) + " " + pick(p.last);
      return "Citizen " + pick(p.last);
    case "Historical Epic":
      if (pattern === 0) return "The Fall of " + pick(p.place);
      if (pattern === 1) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 2) return pick(p.noun) + " of " + pick(p.place);
      if (pattern === 3) return "Gates of " + pick(p.place);
      if (pattern === 4) return "The " + pick(p.place) + " " + pick(p.noun);
      return pick(p.adj) + " " + pick(p.place);
    case "War":
      if (pattern === 0) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 1) return "Road to " + pick(p.place);
      if (pattern === 2) return pick(p.place) + " " + pick(p.noun);
      if (pattern === 3) return "Hold " + pick(p.place);
      if (pattern === 4) return "Letters from " + pick(p.place);
      return pick(p.adj) + " " + pick(p.noun);
    case "Western":
      if (pattern === 0) return "The " + pick(p.noun) + " of " + pick(p.place);
      if (pattern === 1) return pick(p.adj) + " " + pick(p.noun);
      if (pattern === 2) return "Ride to " + pick(p.place);
      if (pattern === 3) return "Sundown in " + pick(p.place);
      if (pattern === 4) return "The " + pick(p.place) + " " + pick(p.noun);
      return "No Law in " + pick(p.place);
    case "Sports":
      if (pattern === 0) return pick(p.adj) + " " + pick(p.noun);
      if (pattern === 1) return "Win at " + pick(p.place);
      if (pattern === 2) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 3) return "Chasing " + pick(p.place);
      if (pattern === 4) return "Beyond " + pick(p.place);
      return pick(p.place) + " " + pick(p.noun);
    case "Musical":
      if (pattern === 0) return "Lights of " + pick(p.place);
      if (pattern === 1) return pick(p.adj) + " " + pick(p.noun);
      if (pattern === 2) return "The " + pick(p.place) + " " + pick(p.noun);
      if (pattern === 3) return "One Night at " + pick(p.place);
      if (pattern === 4) return "The " + pick(p.adj) + " " + pick(p.noun);
      return pick(p.noun) + " on " + pick(p.place);
    case "Disaster":
      if (pattern === 0) return pick(p.place) + ": " + pick(p.noun);
      if (pattern === 1) return pick(p.adj) + " " + pick(p.noun);
      if (pattern === 2) return "Collapse at " + pick(p.place);
      if (pattern === 3) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 4) return "After " + pick(p.noun);
      return pick(p.noun) + " Zero";
    case "Documentary":
      if (pattern === 0) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 1) return pick(p.noun) + " from " + pick(p.place);
      if (pattern === 2) return "In Search of the " + pick(p.noun);
      if (pattern === 3) return pick(p.adj) + " " + pick(p.place);
      if (pattern === 4) return "Notes on the " + pick(p.noun);
      return "Inside " + pick(p.place);
    case "Romance":
      if (pattern === 0) return "The " + pick(p.adj) + " " + pick(p.noun);
      if (pattern === 1) return pick(p.noun) + " from " + pick(p.place);
      if (pattern === 2) return "Meet Me in " + pick(p.place);
      if (pattern === 3) return pick(p.adj) + " " + pick(p.noun);
      if (pattern === 4) return "Letters from " + pick(p.place);
      return pick(p.single);
    default: // Drama
      if (pattern === 0) return "The " + pick(p.role) + "’s " + pick(p.obj);
      if (pattern === 1) return pick(p.season) + " in " + pick(p.place);
      if (pattern === 2) return "Letters from " + pick(p.place);
      if (pattern === 3) { const a = pick(p.adj); return (/^[aeiou]/i.test(a) ? "An " : "A ") + a + " " + pick(p.life); }
      if (pattern === 4) return "The Weight of " + pick(p.life);
      return pick(p.single);
  }
}

const RECENT_TITLES_BY_STATE = new WeakMap();
function recentTitleBuffer(s) {
  if (!s || typeof s !== "object") return [];
  if (!Array.isArray(s.recentGeneratedTitles)) {
    const existing = RECENT_TITLES_BY_STATE.get(s);
    s.recentGeneratedTitles = existing ? existing.slice() : [];
  }
  RECENT_TITLES_BY_STATE.set(s, s.recentGeneratedTitles);
  return s.recentGeneratedTitles;
}

export function generateGenreTitle(s, genre, rollFn) {
  // Consume exactly 2 rolls from s.seed (matching legacy title(s)) and derive a local PRNG
  const seedA = rollFn(s, 0x7fffffff);
  const seedB = rollFn(s, 0x7fffffff);
  const lRoll = makeLocalRoll((seedA ^ Math.imul(seedB, 2654435761)) >>> 0);
  const localRollFn = (_s, n) => lRoll(n);
  const existing = new Set();
  const recentTitles = [];

  for (const f of s?.films || []) {
    if (f?.title) existing.add(normTitle(f.title));
  }
  for (const m of s?.market || []) {
    if (m?.title) existing.add(normTitle(m.title));
  }
  const comp = s?.competition || [];
  for (const x of comp) {
    if (x?.title) existing.add(normTitle(x.title));
  }
  // Recent/upcoming rival + player + generated titles for repetition penalty
  for (let i = Math.max(0, comp.length - 30); i < comp.length; i++) {
    if (comp[i]?.title) recentTitles.push(comp[i].title);
  }
  const recentBuf = recentTitleBuffer(s);
  if (Array.isArray(recentBuf)) {
    for (const t of recentBuf) {
      existing.add(normTitle(t));
      recentTitles.push(t);
    }
  }

  const recentWindow = recentTitles.slice(-28);
  const recentLeadCounts = new Map();
  const recentWordCounts = new Map();
  for (const t of recentWindow) {
    const lead = leadingSignificantWord(t);
    if (lead) recentLeadCounts.set(lead, (recentLeadCounts.get(lead) || 0) + 1);
    for (const w of significantWords(t)) {
      recentWordCounts.set(w, (recentWordCounts.get(w) || 0) + 1);
    }
  }

  const effectiveGenre = genre && GENRE_POOLS[genre] ? genre : (() => { const keys = Object.keys(GENRE_POOLS).filter((k) => k !== "Documentary"); return keys[lRoll(keys.length)]; })();

  let chosen = null;
  for (let attempt = 0; attempt < 36; attempt++) {
    const cand = buildCandidateTitle(s, effectiveGenre, localRollFn);
    const norm = normTitle(cand);
    if (existing.has(norm)) continue;

    const lead = leadingSignificantWord(cand);
    const words = significantWords(cand);
    const leadClustered = lead && (recentLeadCounts.get(lead) || 0) >= 1;
    const wordOverused = words.some((w) => (recentWordCounts.get(w) || 0) >= 2);

    if (!leadClustered && !wordOverused) {
      chosen = cand;
      break;
    }
    if (attempt >= 22 && !leadClustered) {
      chosen = cand;
      break;
    }
    if (!chosen) chosen = cand;
  }

  if (!chosen || existing.has(normTitle(chosen))) {
    // Guaranteed unique fallback
    const fallbackGenres = Object.keys(GENRE_POOLS);
    for (let i = 0; i < 20; i++) {
      const g2 = fallbackGenres[lRoll(fallbackGenres.length)];
      const cand = buildCandidateTitle(s, g2, localRollFn);
      if (!existing.has(normTitle(cand))) {
        chosen = cand;
        break;
      }
    }
  }

  if (s && typeof s === "object") {
    const buf = recentTitleBuffer(s);
    buf.push(chosen);
    if (buf.length > 60) buf.splice(0, buf.length - 60);
  }
  return chosen;
}

// ── 3. Curated Historical Release Dates (Month 1-12, Week-of-Year 0-51) ──────
const MONTH_NAME_TO_NUM = {
  january: 1, jan: 1, february: 2, feb: 2, march: 3, mar: 3, april: 4, apr: 4,
  may: 5, june: 6, jun: 6, july: 7, jul: 7, august: 8, aug: 8, september: 9, sep: 9,
  october: 10, oct: 10, november: 11, nov: 11, december: 12, dec: 12,
};

// Accurate release weeks (0-based week of year, 0=Jan W1 .. 51=Dec W4) for major 2016-2026 releases
const CURATED_RELEASE_WEEK = {
  // 2016
  "deadpool::2016": 6,
  "zootopia::2016": 9,
  "batman v superman: dawn of justice::2016": 12,
  "the jungle book::2016": 15,
  "captain america: civil war::2016": 18,
  "x-men: apocalypse::2016": 21,
  "finding dory::2016": 24,
  "the secret life of pets::2016": 27,
  "suicide squad::2016": 31,
  "doctor strange::2016": 44,
  "fantastic beasts and where to find them::2016": 46,
  "moana::2016": 47,
  "la la land::2016": 49,
  "rogue one: a star wars story::2016": 50,
  "sing::2016": 50,
  // 2017
  "get out::2017": 8,
  "logan::2017": 9,
  "beauty and the beast::2017": 11,
  "the fate of the furious::2017": 15,
  "guardians of the galaxy vol. 2::2017": 18,
  "wonder woman::2017": 22,
  "despicable me 3::2017": 26,
  "spider-man: homecoming::2017": 27,
  "dunkirk::2017": 29,
  "it::2017": 36,
  "thor: ragnarok::2017": 44,
  "coco::2017": 47,
  "star wars: episode viii - the last jedi::2017": 50,
  "jumanji: welcome to the jungle::2017": 50,
  // 2018
  "black panther::2018": 7,
  "a quiet place::2018": 14,
  "avengers: infinity war::2018": 17,
  "deadpool 2::2018": 20,
  "incredibles 2::2018": 24,
  "jurassic world: fallen kingdom::2018": 25,
  "mission: impossible - fallout::2018": 30,
  "venom::2018": 40,
  "bohemian rhapsody::2018": 44,
  "spider-man: into the spider-verse::2018": 50,
  "aquaman::2018": 51,
  // 2019
  "captain marvel::2019": 10,
  "us::2019": 12,
  "avengers: endgame::2019": 17,
  "aladdin::2019": 21,
  "toy story 4::2019": 25,
  "spider-man: far from home::2019": 27,
  "the lion king::2019": 29,
  "joker::2019": 40,
  "parasite::2019": 41,
  "frozen ii::2019": 47,
  "knives out::2019": 47,
  "star wars: episode ix - the rise of skywalker::2019": 50,
  // 2020-2021
  "bad boys for life::2020": 2,
  "sonic the hedgehog::2020": 6,
  "tenet::2020": 35,
  "godzilla vs. kong::2021": 13,
  "f9::2021": 25,
  "shang-chi and the legend of the ten rings::2021": 35,
  "no time to die::2021": 40,
  "dune::2021": 42,
  "spider-man: no way home::2021": 50,
  // 2022
  "the batman::2022": 9,
  "everything everywhere all at once::2022": 12,
  "doctor strange in the multiverse of madness::2022": 18,
  "top gun: maverick::2022": 21,
  "jurassic world: dominion::2022": 23,
  "minions: the rise of gru::2022": 26,
  "thor: love and thunder::2022": 27,
  "black panther: wakanda forever::2022": 45,
  "avatar: the way of water::2022": 50,
  // 2023
  "the super mario bros. movie::2023": 14,
  "guardians of the galaxy vol. 3::2023": 18,
  "spider-man: across the spider-verse::2023": 22,
  "barbie::2023": 29,
  "oppenheimer::2023": 29,
  "five nights at freddy's::2023": 43,
  "wonka::2023": 50,
  // 2024
  "dune: part two::2024": 9,
  "godzilla x kong: the new empire::2024": 13,
  "inside out 2::2024": 24,
  "despicable me 4::2024": 27,
  "deadpool & wolverine::2024": 30,
  "wicked::2024": 47,
  "moana 2::2024": 47,
  // 2025-2026
  "ne zha 2::2025": 5,
  "minecraft::2025": 14,
  "a minecraft movie::2025": 14,
  "lilo & stitch::2025": 21,
  "mission: impossible - the final reckoning::2025": 21,
  "superman::2025": 28,
  "jurassic world rebirth::2025": 27,
  "zootopia 2::2025": 47,
  "avatar: fire and ash::2025": 50,
  "michael::2026": 16,
  "toy story 5::2026": 25,
  "the odyssey::2026": 29,
};

// Build fast lookup from HISTORICAL_CAREER_RECORDS keyed by normTitle::year
let _talentHistoryByFilm = null;
function getTalentHistoryByFilm() {
  if (_talentHistoryByFilm) return _talentHistoryByFilm;
  const map = new Map();
  for (const [talentName, rec] of Object.entries(HISTORICAL_CAREER_RECORDS)) {
    for (const f of rec.films || []) {
      const key = normTitle(f.title) + "::" + f.year;
      let entry = map.get(key);
      if (!entry) {
        entry = {
          month: f.month || null,
          critics: f.critics ?? null,
          audience: f.audience ?? null,
          wins: f.wins || 0,
          nominations: f.nominations || 0,
          credits: [],
        };
        map.set(key, entry);
      } else {
        if (!entry.month && f.month) entry.month = f.month;
        if (entry.critics == null && f.critics != null) entry.critics = f.critics;
        if (entry.audience == null && f.audience != null) entry.audience = f.audience;
      }
      const existingCredit = entry.credits.find((c) => c.name === talentName);
      if (existingCredit) {
        for (const r of f.roles || []) {
          if (!existingCredit.roles.includes(r)) existingCredit.roles.push(r);
        }
      } else {
        entry.credits.push({ name: talentName, roles: [...(f.roles || [])] });
      }
    }
  }
  _talentHistoryByFilm = map;
  return map;
}

function inferGenreLight(title, studioLabel) {
  const t = String(title || "").toLowerCase();
  if (/avengers|spider-man|iron man|thor|captain america|black panther|guardians of the galaxy|doctor strange|ant-man|deadpool|batman|superman|aquaman|wonder woman|venom|joker|justice league|suicide squad|x-men|logan|shazam|black adam|shang-chi|eternals|captain marvel|black widow/.test(t)) return "Superhero";
  if (/toy story|frozen|incredibles|finding |zootopia|inside out|minions|despicable me|shrek|moana|coco|kung fu panda|how to train|super mario|spider-verse|ne zha|encanto|tangled|brave|cars|monsters|ratatouille|up$|wall-e|sing|trolls|secret life of pets|hotel transylvania|ice age|madagascar|elemental|luca|turning red|soul|onward|migration|puss in boots|wild robot/.test(t)) return "Animation";
  if (/conjuring|insidious|annabelle|it$|it chapter|halloween|scream|quiet place|get out|us$|nope|hereditary|midsommar|five nights|nun|smile|m3gan|megan|exorcist|saw|purge|paranormal|terrifier|longlegs|nosferatu|sinners/.test(t)) return "Horror";
  if (/star wars|rogue one|solo:|avatar|dune|interstellar|inception|matrix|blade runner|arrival|martian|gravity|tenet|jurassic|transformers|planet of the apes|alien|predator|terminator|star trek|ready player|alita|tron|district 9|pacific rim|godzilla|kong/.test(t)) return "Sci-Fi";
  if (/harry potter|fantastic beasts|lord of the rings|hobbit|pirates of the caribbean|wicked|aladdin|beauty and the beast|lion king|jungle book|maleficent|alice in wonderland|wonka|narnia|barbie|little mermaid|cinderella|snow white|mufasa|minecraft/.test(t)) return "Fantasy";
  if (/mission: impossible|fast|furious|f9|john wick|top gun|james bond|skyfall|spectre|no time to die|skyfall|bad boys|jumanji|bourne|equalizer|bullet train|fall guy|mad max|twisters|gladiator|uncharted|kingsman|meg|rampage|skyscraper/.test(t)) return "Action";
  if (/oppenheimer|bohemian rhapsody|elvis|michael|napoleon|lincoln|green book|hidden figures|king richard|rocketman|straight outta|american sniper|imitation game|theory of everything|social network|wolf of wall street|killers of the flower/.test(t)) return "Biopic";
  if (/dunkirk|1917|all quiet|hacksaw ridge|fury|saving private|midway/.test(t)) return "War";
  if (/la la land|greatest showman|mamma mia|les miserables|west side story|in the heights|a star is born/.test(t)) return "Musical";
  if (/knives out|glass onion|murder on the orient|death on the nile|gone girl|prisoners/.test(t)) return "Mystery";
  if (/parasite|everything everywhere|anora|poor things|banshees|tár|tar$|fabelmans|moonlight|nomadland|coda|shape of water|birdman|spotlight|parasite|challengers|past lives|anatomy of a fall|holdovers|conclave|brutalist|marty supreme/.test(t)) return "Drama";
  if (studioLabel === "Blumhouse Productions") return "Horror";
  if (studioLabel === "Pixar Animation Studios" || studioLabel === "Illumination" || studioLabel === "DreamWorks Animation" || studioLabel === "Sony Pictures Animation") return "Animation";
  if (studioLabel === "Marvel Studios") return "Superhero";
  if (studioLabel === "A24" || studioLabel === "Searchlight Pictures" || studioLabel === "Focus Features" || studioLabel === "Neon") return "Drama";
  return "Action";
}

function estimateReleaseWeekOfYear(title, year, reported, thEntry, genre) {
  const key = normTitle(title) + "::" + year;
  if (Object.hasOwn(CURATED_RELEASE_WEEK, key)) {
    return CURATED_RELEASE_WEEK[key];
  }
  if (thEntry?.month) {
    const baseW = Math.floor(((thEntry.month - 1) * 52) / 12);
    return Math.min(51, baseW + (hashStr(key + ":wk") % 4));
  }
  if (reported) {
    const firstWord = String(reported).trim().toLowerCase().split(/\s+/)[0];
    const m = MONTH_NAME_TO_NUM[firstWord];
    if (m) {
      const baseW = Math.floor(((m - 1) * 52) / 12);
      return Math.min(51, baseW + (hashStr(key + ":rep") % 4));
    }
  }
  // Genre-aware seasonal slot fallback (deterministic)
  const h = hashStr(key + ":slot");
  const slotsByGenre = {
    Horror: [40, 41, 42, 43, 35, 36, 12, 18],
    Superhero: [7, 17, 18, 22, 27, 30, 44, 50],
    Animation: [10, 24, 25, 26, 27, 46, 47, 50],
    Fantasy: [11, 21, 24, 46, 47, 50, 51],
    "Sci-Fi": [9, 17, 21, 25, 29, 42, 50],
    Action: [15, 20, 21, 25, 28, 30, 40, 49],
    Drama: [38, 41, 45, 47, 48, 49, 50, 12],
    Biopic: [41, 44, 46, 48, 49, 50, 29],
    Romance: [5, 6, 7, 24, 25, 46, 50, 51],
  };
  const slots = slotsByGenre[genre] || [6, 11, 16, 21, 25, 29, 36, 41, 46, 50];
  return slots[h % slots.length];
}

function estimateHistoricalBudgetK(grossK, genre, studioLabel, title) {
  const h = hashStr(title + ":budget");
  const jitter = 0.88 + ((h % 25) / 100); // 0.88..1.12
  if (studioLabel === "Blumhouse Productions") {
    return Math.max(4000, Math.min(35000, Math.round(grossK * 0.08 * jitter)));
  }
  if (studioLabel === "A24" || studioLabel === "Neon" || studioLabel === "Searchlight Pictures" || studioLabel === "Focus Features") {
    return Math.max(6000, Math.min(55000, Math.round(grossK * 0.16 * jitter)));
  }
  if (genre === "Horror") {
    return Math.max(8000, Math.min(65000, Math.round(grossK * 0.12 * jitter)));
  }
  if (genre === "Superhero" || genre === "Sci-Fi" || genre === "Fantasy") {
    const base = grossK >= 1500000 ? 280000 : grossK >= 900000 ? 200000 : Math.round(grossK * 0.24);
    return Math.max(45000, Math.min(360000, Math.round(base * jitter)));
  }
  if (genre === "Animation") {
    const base = studioLabel === "Illumination" ? 85000 : Math.max(75000, Math.min(200000, Math.round(grossK * 0.19)));
    return Math.max(50000, Math.min(220000, Math.round(base * jitter)));
  }
  return Math.max(15000, Math.min(240000, Math.round(grossK * 0.22 * jitter)));
}

// ── 4. Rival Working Capital & Pre-Release Production Spending ───────────────
export function initRivalCapital(s, valuationScale = 1) {
  if (!s?.companies) return s;
  const tierBase = {
    "Walt Disney Pictures": 1200000,
    "Marvel Studios": 1100000,
    "Pixar Animation Studios": 750000,
    "Lucasfilm": 850000,
    "20th Century Studios": 800000,
    "Searchlight Pictures": 180000,
    "Universal Pictures": 1100000,
    "Illumination": 500000,
    "DreamWorks Animation": 480000,
    "Focus Features": 160000,
    "Warner Bros. Pictures": 1100000,
    "New Line Cinema": 380000,
    "Columbia Pictures": 950000,
    "Sony Pictures Animation": 320000,
    "Paramount Pictures": 820000,
    "Lionsgate": 360000,
    "A24": 160000,
    "Metro-Goldwyn-Mayer": 420000,
    "Blumhouse Productions": 140000,
    "Neon": 90000,
    "Sony Pictures Classics": 150000,
    "IFC Films": 70000,
    "Magnolia Pictures": 65000,
    "Roadside Attractions": 72000,
  };
  for (const c of s.companies) {
    if (typeof c.workingCapital !== "number") {
      const base = c.capital != null ? c.capital : (tierBase[c.label] ?? 300000);
      c.workingCapital = Math.round(base * (c.capital != null ? 1 : valuationScale));
    }
    if (typeof c.totalProductionSpend !== "number") c.totalProductionSpend = 0;
    if (typeof c.totalStudioRevenue !== "number") c.totalStudioRevenue = 0;
  }
  return s;
}

export function chargeRivalProductionTick(s, film, company) {
  if (!film || !company || company.acquired) return 0;
  const target = film.productionCostTarget ?? film.budget ?? 0;
  if (target <= 0) return 0;
  const already = film.productionSpendCharged || 0;
  const remaining = target - already;
  if (remaining <= 0) return 0;
  if (s.week > film.release) return 0;

  // Charge smoothly over the ~20 weeks leading up to release (finishing on release week)
  const weeksLeft = Math.max(1, film.release - s.week + 1);
  if (weeksLeft > 22) return 0; // Production hasn't ramped into principal spend yet

  const installment = weeksLeft === 1 ? remaining : Math.min(remaining, Math.ceil(remaining / weeksLeft));
  if (installment <= 0) return 0;

  film.productionSpendCharged = already + installment;
  company.totalProductionSpend = (company.totalProductionSpend || 0) + installment;
  if (typeof company.workingCapital === "number") {
    company.workingCapital -= installment;
  }
  if (typeof company.capital === "number") {
    company.capital -= installment;
  }
  return installment;
}

// ── 5. Schedule Live Historical Releases (Post-Start, Rolling 52-Week Horizon)
export function scheduleLiveHistoricalReleases(s, deps) {
  if (!s || s.timeline !== "historical" || s.rules?.noStudios) return [];
  const producerPresidents = producerPresidentBlocker(s);
  const { seasonalFn, detectFranchiseFn, rivalPlanFn, datedFn, newsFn, dateFn, displayNameFn } = deps;

  const startYear = s.year || 2026;
  const horizonEnd = s.week + 52;
  const thMap = getTalentHistoryByFilm();

  // Map canonical studio label -> company index
  const companyIndexByLabel = new Map();
  (s.companies || []).forEach((c, idx) => {
    companyIndexByLabel.set(c.label, idx);
  });

  // Track already-scheduled benchmark indices to guarantee ZERO duplicates
  const scheduledIdx = new Set();
  for (const x of s.competition || []) {
    if (x.benchmarkIndex != null) scheduledIdx.add(x.benchmarkIndex);
  }
  const skippedIdx = new Set(s._skippedHistoricalIndices || []);

  // Player-owned brand titles (normalized) to respect IP acquisitions
  const playerBrandNorms = new Set((s.brands || []).map((b) => normTitle(b.title)));
  const peopleByName = new Map((s.people || []).map((p) => [p.name.toLowerCase(), p]));

  const added = [];

  for (let i = 0; i < benchmarks.length; i++) {
    if (scheduledIdx.has(i) || skippedIdx.has(i)) continue;
    const [title, year, gross, dom, reported, estimated] = benchmarks[i];
    // STRICT pre-start vs post-start split: only year >= s.year enter live simulation
    if (year < startYear) continue;

    const studioLabel = benchmarkStudios[i];
    const companyIdx = companyIndexByLabel.get(studioLabel);
    if (companyIdx == null) continue;
    const company = s.companies[companyIdx];
    if (!company) continue;

    const key = normTitle(title) + "::" + year;
    const thEntry = thMap.get(key) || null;
    const genre = inferGenreLight(title, studioLabel);
    const weekOfYear = estimateReleaseWeekOfYear(title, year, reported, thEntry, genre);
    const rawReleaseWeek = (year - startYear) * 52 + weekOfYear;
    const releaseWeek = Math.max(1, rawReleaseWeek);

    // Rolling 52-week horizon: don't schedule films > 52 weeks out or already past
    if (releaseWeek > horizonEnd) continue;
    if (releaseWeek < s.week) {
      // Already in the past (e.g. migrated mid-save); don't inject late
      continue;
    }

    // Ownership respect: if player acquired this studio OR owns this franchise, do NOT attribute to former rival!
    const franchise = detectFranchiseFn ? detectFranchiseFn(title) : null;
    const franchiseOwnedByPlayer = franchise && playerBrandNorms.has(normTitle(franchise));
    if (company.acquired || franchiseOwnedByPlayer) {
      if (!Array.isArray(s._skippedHistoricalIndices)) s._skippedHistoricalIndices = [];
      s._skippedHistoricalIndices.push(i);
      skippedIdx.add(i);
      continue;
    }

    // Verified available talent credits ONLY — NEVER fabricate cast lists!
    const historicalCredits = [];
    const crew = [];
    if (thEntry?.credits?.length) {
      for (const c of thEntry.credits) {
        const person = peopleByName.get(c.name.toLowerCase());
        if (!person) continue;
        if (producerPresidents?.person(person)) continue;
        if (person.retired || (person.debutWeek != null && person.debutWeek > releaseWeek)) continue;
        // If player currently has this person on set, don't force them onto a competing shoot
        if (person.job != null && releaseWeek <= s.week + 12) continue;
        historicalCredits.push({
          personId: person.id,
          name: person.name,
          roles: [...c.roles],
        });
        if (!crew.includes(person.id)) crew.push(person.id);
      }
    }

    const budgetK = estimateHistoricalBudgetK(gross, genre, studioLabel, title);
    const h = hashStr("hist-q:" + key);
    const prestigeBoost = gross >= 900000 ? 8 : gross >= 400000 ? 4 : 0;
    const critics = thEntry?.critics ?? clampVal(62 + prestigeBoost + ((h % 33) - 12), 28, 96);
    const audienceScore = thEntry?.audience ?? clampVal(68 + prestigeBoost + (((h >>> 8) % 27) - 9), 34, 96);
    const quality = clampVal(Math.round(critics * 0.5 + audienceScore * 0.5), 30, 97);

    // Retention calibrated by genre & audience reception (0.56..0.72)
    const leggyGenre = ["Animation", "Family", "Drama", "Biopic", "Musical"].includes(genre);
    const retention = Math.min(
      0.74,
      Math.max(
        0.54,
        (leggyGenre ? 0.63 : 0.57) + ((audienceScore - 70) / 100) * 0.14 + (gross >= 1500000 ? 0.04 : 0),
      ),
    );

    // Calibrate baseline opening power so uncrowded run tracks historical gross H,
    // while windowInfo(s, film, release).score dynamically dents opening & legs under competition!
    const neutralSeason = seasonalFn ? seasonalFn(s, { genre }, releaseWeek).season : 1;
    const baselineOpening = Math.max(
      1200,
      Math.round((gross * (1 - retention)) / Math.max(0.75, neutralSeason)),
    );

    // Smooth mid-production cost handling for films already near release at start week 0
    const midProductionFraction =
      s.week === 0 && releaseWeek < 24 ? Math.max(0.25, releaseWeek / 24) : 1;
    const productionCostTarget = Math.round(budgetK * midProductionFraction);

    const month = Math.min(12, Math.floor((weekOfYear / 52) * 12) + 1);

    const film = {
      id: -1 - (s.competition?.length || 0),
      company: companyIdx,
      title,
      genre,
      release: releaseWeek,
      crew,
      historicalCredits,
      historicalLive: true,
      benchmarkIndex: i,
      historicalYear: year,
      historicalMonth: month,
      historicalBaselineGross: gross,
      historicalDomRatio: gross > 0 ? Math.min(0.85, Math.max(0.15, dom / gross)) : 0.42,
      ...(franchise ? { rivalBrand: franchise } : {}),
      ...(reported ? { reported } : {}),
      ...(estimated ? { estimated: true } : {}),
      dom: 0,
      int: 0,
      weekly: [],
      power: baselineOpening,
      retention,
      budget: budgetK,
      cost: budgetK,
      productionCostTarget,
      productionSpendCharged: 0,
      revenue: 0,
      quality,
      critics,
      audienceScore,
    };

    if (rivalPlanFn) rivalPlanFn(s, film, company);
    s.competition.push(film);
    scheduledIdx.add(i);
    if (datedFn) datedFn(s, film);
    if (s.week > 0 && newsFn && dateFn) {
      const studioDisplay = displayNameFn ? displayNameFn(s, company.label, releaseWeek) : company.label;
      newsFn(s, studioDisplay + " dates " + film.title + " for " + dateFn(s, film.release));
    }
    added.push(film);
  }

  return added;
}

// Helper: does a studio have an upcoming historical film still in the dataset?
export function studioHasUpcomingHistoricalFilm(s, companyIndex) {
  if (!s || s.timeline !== "historical") return false;
  return (s.competition || []).some(
    (x) => x.company === companyIndex && x.historicalLive && x.release > s.week,
  );
}
