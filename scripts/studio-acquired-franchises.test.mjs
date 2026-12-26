import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { quoteRivalStudio, acquireRivalStudio } from "../work/studio-empire/corporate.js";
import { normalizeFranchiseName } from "../work/studio-empire/franchise-names.js";
import { listedBrands } from "../work/studio-empire/franchises.js";

const start = (opts = {}) => {
  const s = migrate(create({ studio: "Novux Studios", producer: "Austin", mode: "Career", year: 2026, cash: 1000000, level: 1, ...opts }, 4242));
  s.mode = "Sandbox";
  s.rules = { ...(s.rules || {}), unlimited: true };
  s.cash = 90000000;
  return s;
};
const idx = (s, label) => s.companies.findIndex((c) => c.label === label);
function payNoCheck(s, f, type, n) {
  s.cash += n;
  s.ledger ??= [];
}

function acquire(s, label) {
  const i = idx(s, label);
  s.companies[i].acquired = false;
  acquireRivalStudio(s, i, payNoCheck);
  return s.corporate.subsidiaries.at(-1);
}

test("franchise-name normalizer maps installment titles to the parent franchise", () => {
  const cases = {
    "Now You See Me 2": "Now You See Me",
    "Now You See Me: Now You Don't": "Now You See Me",
    "John Wick: Chapter 2": "John Wick",
    "Saw II": "Saw",
    "The Hunger Games: Catching Fire": "The Hunger Games",
    "Fast & Furious 6": "Fast & Furious",
    "Despicable Me 2": "Despicable Me / Minions",
    "Toy Story 3": "Toy Story",
    "Terminator 2: Judgment Day": "Terminator",
    "The Twilight Saga: New Moon": "Twilight",
  };
  for (const [input, want] of Object.entries(cases)) assert.equal(normalizeFranchiseName(input), want, input);
  for (const keep of ["Now You See Me", "Apollo 13", "District 9", "Super 8", "Big Hero 6", "Mission: Impossible", "John Wick"])
    assert.equal(normalizeFranchiseName(keep), keep, keep);
});

test("acquiring Lionsgate yields the Now You See Me franchise, not Now You See Me 2, with no duplicates", () => {
  const s = start();
  const lg = s.companies[idx(s, "Lionsgate")];
  lg.brands = [{ title: "Now You See Me 2", n: 1 }, { title: "John Wick: Chapter 2", n: 2 }, { title: "Saw II", n: 1 }];
  const q = quoteRivalStudio(s, idx(s, "Lionsgate"));
  assert.ok(q.franchises.includes("Now You See Me"));
  assert.ok(!q.franchises.some((t) => /Now You See Me 2|Chapter 2|Saw II/.test(t)));
  assert.equal(new Set(q.franchises.map((t) => t.toLowerCase())).size, q.franchises.length);
  s.rules = { ...(s.rules || {}), unlimited: true };
  const sub = acquire(s, "Lionsgate");
  const titles = listedBrands(s).map((b) => b.title);
  assert.ok(titles.includes("Now You See Me"), titles.join(", "));
  assert.ok(titles.includes("John Wick"));
  assert.ok(titles.includes("Saw"));
  assert.ok(!titles.some((t) => /Now You See Me 2|Chapter 2|Saw II/.test(t)), titles.join(", "));
  assert.equal(titles.filter((t) => t === "Now You See Me").length, 1);
  assert.equal(new Set(titles.map((t) => t.toLowerCase())).size, titles.length, "no duplicate franchises");
  assert.equal(new Set(sub.brandIds).size, sub.brandIds.length);
});

test("other rival studios with sequel-titled brands transfer parent franchises only", () => {
  const seeds = {
    "Universal Pictures": [["Fast & Furious 6", "Fast & Furious"], ["Jason Bourne", "Jason Bourne"]],
    "Illumination": [["Despicable Me 2", "Despicable Me / Minions"]],
    "Pixar Animation Studios": [["Toy Story 3", "Toy Story"]],
    "Warner Bros. Pictures": [["The Hobbit: An Unexpected Journey", "The Hobbit"]],
  };
  for (const [label, pairs] of Object.entries(seeds)) {
    const s = start();
    s.rules = { ...(s.rules || {}), unlimited: true };
    s.companies[idx(s, label)].brands = pairs.map(([t]) => ({ title: t, n: 1 }));
    acquire(s, label);
    const titles = listedBrands(s).map((b) => b.title);
    for (const [from, want] of pairs) {
      assert.ok(titles.includes(want), label + ": " + from + " -> " + want + " in " + titles.join(", "));
      if (from !== want) assert.ok(!titles.includes(from), label + " should not keep " + from);
    }
    assert.equal(new Set(titles.map((t) => t.toLowerCase())).size, titles.length);
  }
});

test("acquired rival franchises carry every profile field (no undefined)", () => {
  const s = start();
  s.rules = { ...(s.rules || {}), unlimited: true };
  s.companies[idx(s, "Lionsgate")].brands = [{ title: "Now You See Me 2", n: 1 }];
  acquire(s, "Lionsgate");
  const acquired = s.brands.filter((b) => b.acquiredFrom === "Lionsgate");
  assert.ok(acquired.length >= 4);
  for (const b of acquired) {
    for (const k of ["description", "characters", "canon", "loyalty", "recognition", "fatigue", "confidence"]) {
      assert.notEqual(b[k], undefined, b.title + "." + k);
      assert.notEqual(b[k], null, b.title + "." + k);
    }
    const html = "Owned by " + s.studio + " · " + b.description + " Characters · " + b.characters + " / Canon · " + b.canon + " LOYALTY " + b.loyalty;
    assert.ok(!html.includes("undefined"), html);
  }
});

test("save migration renames/merges acquired sequel-named franchises and backfills fields", () => {
  let s = start();
  // Simulate an existing save created before the fix.
  s.brands.push({ id: s.brands.length, title: "Now You See Me 2", genre: "Action", recognition: 55, fatigue: 0, entries: 0, gross: 0, subsidiaryId: 1, acquiredFrom: "Lionsgate" });
  s.brands.push({ id: s.brands.length, title: "John Wick: Chapter 2", genre: "Action", recognition: 60, fatigue: 0, entries: 0, gross: 0, subsidiaryId: 1, acquiredFrom: "Lionsgate" });
  s.brands.push({ id: s.brands.length, title: "John Wick", genre: "Action", recognition: 70, fatigue: 0, entries: 0, gross: 0, description: "", characters: "", canon: "", loyalty: 0 });
  s.brands.push({ id: s.brands.length, title: "Toy Story 3", genre: "Animation", recognition: 10, fatigue: 0, entries: 0, gross: 0, description: "mine", characters: "", canon: "", loyalty: 0 });
  const sequelId = s.brands.find((b) => b.title === "John Wick: Chapter 2").id;
  s.corporate ??= {};
  s.corporate.subsidiaries ??= [];
  s.corporate.subsidiaries.push({ id: 1, name: "Lionsgate", kind: "Rival Studio", brandIds: [s.brands.find((b) => b.title === "Now You See Me 2").id, sequelId], ipIds: [], libraryFilmIds: [] });
  const round = parseSaveFile(serializeSaveFile(s, 4)).state;
  const m = migrate(round);
  const listed = listedBrands(m).map((b) => b.title);
  assert.ok(listed.includes("Now You See Me"), listed.join(", "));
  assert.ok(!listed.includes("Now You See Me 2"));
  assert.ok(!listed.includes("John Wick: Chapter 2"));
  assert.equal(listed.filter((t) => t === "John Wick").length, 1);
  assert.ok(listed.includes("Toy Story 3"), "player-created franchises are not renamed");
  const nysm = m.brands.find((b) => b.title === "Now You See Me");
  for (const k of ["description", "characters", "canon", "loyalty"]) assert.notEqual(nysm[k], undefined, k);
  assert.equal(nysm.description, "Acquired from Lionsgate");
  const sub = m.corporate.subsidiaries.find((x) => x.id === 1);
  assert.ok(!sub.brandIds.includes(sequelId), "subsidiary brandIds point at the merged franchise");
  const again = migrate(parseSaveFile(serializeSaveFile(m, 4)).state);
  assert.deepEqual(listedBrands(again).map((b) => b.title), listed, "migration is idempotent");
});
