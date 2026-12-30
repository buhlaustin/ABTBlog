import test from "node:test";
import assert from "node:assert/strict";
import { TALENT_FILMOGRAPHY } from "../work/studio-empire/talent-credits.js";
import { HISTORICAL_CAREER_RECORDS } from "../work/studio-empire/talent-history.js";
import { LIBRARY_FILMS } from "../work/studio-empire/streaming-catalog.js";
import { benchmarks } from "../work/studio-empire/benchmarks.js";
import { money } from "../work/studio-empire/currency.js";

// Worldwide theatrical grosses are stored in $K. $3B is 3,000,000.
const GROSS_CAP_K = 3_000_000;

// Real films that have actually cleared $3B worldwide. Include a title here
// only when it is present in the historical datasets and the figure is USD.
const KNOWN_OVER_3B = new Set([
  "Avatar",
  "Avengers: Endgame",
  "Avatar: The Way of Water",
  "Titanic",
]);

function overCap(title, gross) {
  return Number(gross) > GROSS_CAP_K && !KNOWN_OVER_3B.has(title);
}

test("no historical credit gross exceeds $3B except known real films", () => {
  const hits = [];

  for (const [name, list] of Object.entries(TALENT_FILMOGRAPHY)) {
    for (const credit of list) {
      if (overCap(credit[0], credit[3])) {
        hits.push(name + " / " + credit[0] + " (" + credit[1] + ") = " + credit[3]);
      }
    }
  }

  for (const [name, rec] of Object.entries(HISTORICAL_CAREER_RECORDS)) {
    for (const film of rec.films || []) {
      if (overCap(film.title, film.gross)) {
        hits.push(name + " curated / " + film.title + " (" + film.year + ") = " + film.gross);
      }
    }
  }

  for (const row of LIBRARY_FILMS) {
    if (overCap(row[0], row[5])) {
      hits.push("streaming / " + row[0] + " (" + row[1] + ") = " + row[5]);
    }
  }

  for (const row of benchmarks) {
    if (overCap(row[0], row[2])) {
      hits.push("benchmarks / " + row[0] + " (" + row[1] + ") = " + row[2]);
    }
  }

  assert.deepEqual(hits, [], "historical grosses above $3B must be known real films:\n" + hits.join("\n"));
});

test("corrected foreign-currency credits use USD worldwide grosses", () => {
  const expected = {
    Ponyo: 207277,
    "Howl's Moving Castle": 236000,
    "Princess Mononoke": 170000,
    "Evangelion: 3.0+1.0 Thrice Upon a Time": 96213,
    "Pom Poko": 27276,
    "Weathering with You": 193712,
    "Detective Conan: The Scarlet Bullet": 102729,
    "Ramayana: Rise of a Legend": 200000,
    Arrietty: 154860,
    "Ek Tha Tiger": 62348,
    "My Neighbors the Yamadas": 11910,
    "Grave of the Fireflies": 0,
    "Goliyon Ki Rasleela Ram-Leela": 24980,
    "Talaash: The Answer Lies Within": 25522,
    Drishyam: 13076,
    "7 Khoon Maaf": 3925,
    "The Founding of a Republic": 62500,
    Yojimbo: 2500,
    "The Hidden Fortress": 0,
    "Seven Samurai": 0,
    "High and Low": 0,
    "The Wedding Party": 0,
    "King of Boys": 0,
    Mokalik: 0,
    "October 1": 610,
    "The Figurine": 0,
    "Raman Raghav 2.0": 1100,
    Ugly: 670,
    "The Cat o' Nine Tails": 0,
    Ulysses: 0,
    "Spirited Away": 396000,
    "My Neighbor Totoro": 30575,
    "Castle in the Sky": 16066,
    "Nausicaä of the Valley of the Wind": 8737,
  };

  const seen = new Set();
  for (const [name, list] of Object.entries(TALENT_FILMOGRAPHY)) {
    for (const credit of list) {
      if (!Object.hasOwn(expected, credit[0])) continue;
      // Drishyam 2015 is a different film and stays at 0.
      if (credit[0] === "Drishyam" && credit[1] !== 2013) continue;
      seen.add(credit[0]);
      assert.equal(
        credit[3],
        expected[credit[0]],
        name + " " + credit[0] + " gross must be the USD worldwide figure in $K",
      );
    }
  }

  for (const title of Object.keys(expected)) {
    assert.ok(seen.has(title), title + " should appear on at least one talent filmography");
  }

  const miyazaki = Object.fromEntries(TALENT_FILMOGRAPHY["Hayao Miyazaki"].map((c) => [c[0], c[3]]));
  assert.equal(money(miyazaki["Ponyo"]), "$207.28M");
  assert.equal(money(miyazaki["Howl's Moving Castle"]), "$236M");
  assert.equal(money(miyazaki["Princess Mononoke"]), "$170M");
  assert.equal(money(miyazaki["Spirited Away"]), "$396M");

  const streamingMononoke = LIBRARY_FILMS.find((row) => row[0] === "Princess Mononoke");
  const streamingHowl = LIBRARY_FILMS.find((row) => row[0] === "Howl's Moving Castle");
  assert.equal(streamingMononoke[5], 170000);
  assert.equal(streamingHowl[5], 236000);
  assert.equal(miyazaki["Princess Mononoke"], streamingMononoke[5]);
  assert.equal(miyazaki["Howl's Moving Castle"], streamingHowl[5]);
});
