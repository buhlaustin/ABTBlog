import test from "node:test";
import assert from "node:assert/strict";
import { TALENT_FILMOGRAPHY } from "../work/studio-empire/talent-credits.js";
import { historicalEntriesAsOf } from "../work/studio-empire/talent-history.js";
import { LIBRARY_FILMS } from "../work/studio-empire/streaming-catalog.js";
import { money } from "../work/studio-empire/currency.js";

// Worldwide theatrical, $K. ¥31.68 billion was entered as USD ($31.68B);
// the real worldwide figure is $396M.
const SPIRITED_AWAY_WW_K = 396000;
const JPY_AS_USD_K = 31680000;

function spiritedAwayCredits() {
  const hits = [];
  for (const [name, list] of Object.entries(TALENT_FILMOGRAPHY)) {
    for (const credit of list) {
      if (credit[0] === "Spirited Away") hits.push({ name, credit });
    }
  }
  return hits;
}

test("Spirited Away worldwide box office is $396M, not ¥31.68B stored as USD", () => {
  const hits = spiritedAwayCredits();
  assert.ok(hits.length >= 2, "Spirited Away should appear on talent filmographies");
  for (const { name, credit } of hits) {
    assert.equal(credit[1], 2001, name + " Spirited Away year");
    assert.equal(
      credit[3],
      SPIRITED_AWAY_WW_K,
      name + " Spirited Away gross must be $396M ($K), not the yen figure treated as USD",
    );
    assert.notEqual(credit[3], JPY_AS_USD_K, name + " still has the ¥31.68B-as-USD gross");
    assert.equal(money(credit[3]), "$396M");
  }

  for (const name of ["Hayao Miyazaki", "Ryunosuke Kamiki"]) {
    const entry = historicalEntriesAsOf(name, 2026).find((e) => e.title === "Spirited Away");
    assert.ok(entry, name + " historical filmography includes Spirited Away");
    assert.equal(entry.gross, SPIRITED_AWAY_WW_K);
    assert.equal(money(entry.gross), "$396M");
  }

  const streaming = LIBRARY_FILMS.find((row) => row[0] === "Spirited Away");
  assert.ok(streaming, "streaming catalog includes Spirited Away");
  assert.equal(streaming[5], SPIRITED_AWAY_WW_K);
  assert.equal(money(streaming[5]), "$396M");
});

test("other films on Spirited Away talent credits keep their existing grosses", () => {
  const miyazaki = Object.fromEntries(TALENT_FILMOGRAPHY["Hayao Miyazaki"].map((c) => [c[0], c[3]]));
  assert.equal(miyazaki["Ponyo"], 15500000);
  assert.equal(miyazaki["Howl's Moving Castle"], 19600000);
  assert.equal(miyazaki["Princess Mononoke"], 20180000);
  assert.equal(miyazaki["Porco Rosso"], 0);
  assert.equal(miyazaki["My Neighbor Totoro"], 30575);
  assert.equal(miyazaki["Castle in the Sky"], 16066);
  assert.equal(miyazaki["Nausicaä of the Valley of the Wind"], 8737);

  const kamiki = Object.fromEntries(TALENT_FILMOGRAPHY["Ryunosuke Kamiki"].map((c) => [c[0], c[3]]));
  assert.equal(kamiki["Godzilla Minus One"], 58464);
  assert.equal(kamiki["Suzume"], 323000);
  assert.equal(kamiki["Mary and the Witch's Flower"], 42170);
  assert.equal(kamiki["Your Name"], 357986);
  assert.equal(kamiki["Arrietty"], 9250000);
  assert.equal(kamiki["Summer Wars"], 0);
  assert.equal(kamiki["Howl's Moving Castle"], 19600000);
});
