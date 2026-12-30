// 300 generic (fictional) actors appended after the real roster so existing save
// IDs never shift. Generated deterministically from fixed name pools and a private
// PRNG, so every save and timeline sees the same people with the same ratings.
// Tuple: [name, category, genre, secondary, pop, skill, rep, age, cohort]
import { roster, normalizeName } from "./roster.js";
const genres = [
  "Drama", "Horror", "Comedy", "Thriller", "Action", "Fantasy", "Sci-Fi",
  "Superhero", "Animation", "Musical", "Western", "Sports", "Biopic", "Mystery",
  "Crime", "War", "Historical Epic", "Disaster", "Satire",
];

export const GENERIC_ACTOR_COUNTS = { prospect: 110, mid: 120, veteran: 70 };

const FIRST_M = [
  "Adrian", "Bennett", "Callum", "Desmond", "Elliot", "Felix", "Gideon", "Holden",
  "Isaiah", "Julian", "Kieran", "Lachlan", "Marcus", "Nolan", "Owen", "Preston",
  "Quentin", "Rhys", "Silas", "Tristan", "Wesley", "Xavier", "Dominic", "Emmett",
  "Grant", "Hugo", "Jasper", "Levi", "Miles", "Reid", "Simon", "Theo",
  "Andre", "Caleb", "Darius", "Elias", "Gabriel", "Jonah", "Malik", "Rafael",
];
const FIRST_F = [
  "Adeline", "Bianca", "Camille", "Delia", "Elena", "Freya", "Greta", "Hazel",
  "Imogen", "Josie", "Keira", "Lena", "Maeve", "Nora", "Ophelia", "Paige",
  "Quinn", "Rosalie", "Sienna", "Tessa", "Vera", "Willa", "Audrey", "Clara",
  "Daphne", "Esme", "Fiona", "Harlow", "Iris", "June", "Lila", "Maren",
  "Amara", "Celeste", "Imani", "Lucia", "Naomi", "Priya", "Simone", "Zara",
];
const LAST = [
  "Ashford", "Bellamy", "Carver", "Danvers", "Ellison", "Fairfax", "Granger", "Hollis",
  "Iverson", "Jessup", "Kingsley", "Langford", "Mercer", "Norwood", "Oakley", "Prescott",
  "Radcliffe", "Sinclair", "Thatcher", "Underhill", "Vaughn", "Whitaker", "Yardley", "Zeller",
  "Brennan", "Calloway", "Drummond", "Eastwood", "Fenwick", "Galloway", "Hargrove", "Kensington",
  "Lockhart", "Marlowe", "Northcott", "Pemberton", "Quinlan", "Rutherford", "Sterling", "Townsend",
  "Alvarez", "Castillo", "Delgado", "Herrera", "Morales", "Navarro", "Ortega", "Reyes",
  "Okafor", "Adeyemi", "Mensah", "Osei", "Nakamura", "Takahashi", "Chen", "Watanabe",
  "Kowalski", "Novak", "Petrov", "Lindqvist", "Moreau", "Laurent", "Bianchi", "Rossi",
];

function makeRng(seed) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function build() {
  const taken = new Set(
    [...roster.Writer, ...roster.Director, ...roster.Actor.map((a) => a[0])].map(normalizeName),
  );
  const rng = makeRng(0x5eed2026);
  const ri = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const out = [];
  const cohorts = [
    ["prospect", GENERIC_ACTOR_COUNTS.prospect],
    ["mid", GENERIC_ACTOR_COUNTS.mid],
    ["veteran", GENERIC_ACTOR_COUNTS.veteran],
  ];
  let genreCursor = 0;
  for (const [cohort, count] of cohorts) {
    for (let i = 0; i < count; i++) {
      const female = i % 2 === 1;
      const firsts = female ? FIRST_F : FIRST_M;
      let name = "";
      for (let tries = 0; tries < 5000 && !name; tries++) {
        const candidate = firsts[ri(0, firsts.length - 1)] + " " + LAST[ri(0, LAST.length - 1)];
        const key = normalizeName(candidate);
        if (!taken.has(key)) {
          taken.add(key);
          name = candidate;
        }
      }
      if (!name) throw Error("Generic actor name pool exhausted");
      // Spread every cohort evenly across all 19 genres.
      const genre = genres[genreCursor % genres.length];
      let secondary = genres[(genreCursor * 7 + 3 + Math.floor(genreCursor / genres.length)) % genres.length];
      if (secondary === genre) secondary = genres[(genres.indexOf(genre) + 1) % genres.length];
      genreCursor++;
      // Documentary was appended as the 20th genre after this pool was built.
      // Overlay it on every 20th actor instead of widening the 19-genre cycle,
      // so every other generic actor keeps the genre it was generated with.
      let docPrimary = false;
      if ((genreCursor - 1) % 20 === 0) {
        docPrimary = true;
      }
      // Romance was appended after Documentary. Overlay it on a different stride
      // so the original 19-genre cycle and Documentary assignments stay stable.
      let romancePrimary = false;
      if (!docPrimary && (genreCursor - 1) % 21 === 7) {
        romancePrimary = true;
      }
      let age, skill, pop, rep;
      if (cohort === "prospect") {
        age = ri(18, 26);
        skill = ri(68, 88);
        pop = ri(6, 28);
        rep = ri(20, 48);
      } else if (cohort === "mid") {
        age = ri(27, 49);
        skill = ri(50, 80);
        pop = ri(15, 55);
        rep = ri(30, 70);
      } else {
        age = ri(50, 72);
        skill = ri(65, 86);
        pop = ri(20, 50);
        rep = ri(45, 80);
      }
      out.push([
        name,
        female ? "Actress" : "Actor",
        docPrimary ? "Documentary" : romancePrimary ? "Romance" : genre,
        (docPrimary && secondary === "Documentary") || (romancePrimary && secondary === "Romance")
          ? genre
          : secondary,
        pop, skill, rep, age, cohort,
      ]);
    }
  }
  return out;
}

export const genericActors = build();
export const genericActorByName = new Map(genericActors.map((g) => [g[0], g]));
