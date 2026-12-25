import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { roster, normalizeName } from "../work/studio-empire/roster.js";
import { profiles } from "../work/studio-empire/talent-profiles.js";
import { TALENT_FILMOGRAPHY } from "../work/studio-empire/talent-credits.js";
import { HISTORICAL_CAREER_RECORDS, historicalEntriesAsOf, historicalCutoffYear } from "../work/studio-empire/talent-history.js";
import { computePersonCareer } from "../work/studio-empire/talent.js";
import { genres } from "../work/studio-empire/world.js";
import { genericActors } from "../work/studio-empire/generic-actors.js";
// Real roster (2,255) plus the 300 generic actors appended after it by #178.
const EXPECTED_PEOPLE = 2255 + genericActors.length;

const GENRES = new Set(["Action", "Animation", "Biopic", "Comedy", "Crime", "Disaster", "Drama", "Fantasy", "Historical Epic", "Horror", "Musical", "Mystery", "Satire", "Sci-Fi", "Sports", "Superhero", "Thriller", "War", "Western"]);
const ROLE_TOKEN = /^(Writer|Director|Actor)(\/(Writer|Director|Actor))*$/;

const entries = Object.entries(roster).flatMap(([role, items]) =>
  items.map((item) => ({ role, name: role === "Actor" ? item[0] : item, item })),
);

test("expanded roster: 2,255 unique real talent with valid profiles", () => {
  assert.equal(roster.Actor.length, 1310);
  assert.equal(roster.Director.length, 529);
  assert.equal(roster.Writer.length, 416);
  assert.equal(entries.length, 2255);
  const seen = new Map();
  for (const e of entries) {
    const key = normalizeName(e.name);
    assert.ok(!seen.has(key), "duplicate talent name: " + e.name + " / " + seen.get(key));
    seen.set(key, e.name);
    if (e.role === "Actor") {
      assert.ok(Array.isArray(e.item) && e.item.length === 2, "actor tuple shape " + e.name);
      assert.ok(["Actor", "Actress"].includes(e.item[1]), "actor category " + e.name);
    } else {
      assert.equal(typeof e.item, "string");
    }
    const p = profiles[e.name];
    assert.ok(Array.isArray(p) && p.length === 6, "profile for " + e.name);
    assert.ok(GENRES.has(p[0]) && GENRES.has(p[1]), "genres for " + e.name + ": " + p[0] + "/" + p[1]);
    assert.notEqual(p[0], p[1], "primary and secondary genre differ for " + e.name);
    for (const [i, label] of [[2, "popularity"], [3, "skill"], [4, "reputation"]]) {
      assert.ok(Number.isFinite(p[i]) && p[i] >= 0 && p[i] <= 100, label + " range for " + e.name);
    }
    assert.ok(Number.isFinite(p[5]) && p[5] >= 12 && p[5] <= 95, "age range for " + e.name);
  }
  assert.equal(Object.keys(profiles).length, 2255);
  if (Array.isArray(genres)) for (const g of GENRES) assert.ok(genres.includes(g), "genre taxonomy includes " + g);
});

test("new talent is appended after the previous roster so existing save IDs stay stable", () => {
  assert.equal(roster.Writer[329], "Rebecca Lenkiewicz");
  assert.equal(roster.Director[439], "Nida Manzoor");
  assert.equal(roster.Actor[1132][0], "Julie Kavner");
  for (const name of ["Humphrey Bogart", "Maggie Smith", "Donald Glover", "Walker Scobell"]) {
    assert.ok(roster.Actor.slice(1133).some((a) => a[0] === name), name + " appended to actors");
  }
  assert.ok(roster.Director.slice(440).includes("Alfred Hitchcock"));
  assert.ok(roster.Writer.slice(330).includes("William Goldman"));
});

test("filmography table is well formed and only references roster talent", () => {
  const names = new Set(entries.map((e) => e.name));
  for (const [name, list] of Object.entries(TALENT_FILMOGRAPHY)) {
    assert.ok(names.has(name), "filmography for unknown talent " + name);
    assert.ok(Array.isArray(list) && list.length > 0 && list.length <= 8, "credit count for " + name);
    const keys = new Set();
    for (const c of list) {
      assert.ok(Array.isArray(c) && (c.length === 4 || c.length === 5), "credit tuple for " + name);
      assert.ok(typeof c[0] === "string" && c[0].trim() && !/^Q\d+$/.test(c[0]), "credit title for " + name);
      assert.ok(Number.isInteger(c[1]) && c[1] >= 1900 && c[1] <= 2026, "credit year for " + name + ": " + c[1]);
      assert.match(c[2], ROLE_TOKEN, "credit roles for " + name);
      assert.ok(Number.isFinite(c[3]) && c[3] >= 0, "credit gross for " + name);
      if (c.length === 5) assert.ok(["Film", "Series"].includes(c[4]), "credit kind for " + name);
      const key = normalizeName(c[0]) + "::" + c[1];
      assert.ok(!keys.has(key), "duplicate credit " + c[0] + " for " + name);
      keys.add(key);
    }
  }
});

test("nearly every actor, writer and director now has real associated credits", () => {
  const cov = {};
  for (const e of entries) {
    cov[e.role] ??= { with: 0, total: 0 };
    cov[e.role].total++;
    if (historicalEntriesAsOf(e.name, 2026).length) cov[e.role].with++;
  }
  assert.equal(cov.Actor.with, cov.Actor.total, "every actor has credits");
  assert.ok(cov.Director.with / cov.Director.total >= 0.99, "directors with credits " + JSON.stringify(cov.Director));
  assert.ok(cov.Writer.with / cov.Writer.total >= 0.97, "writers with credits " + JSON.stringify(cov.Writer));
  const bogart = historicalEntriesAsOf("Humphrey Bogart", 2026);
  assert.ok(bogart.some((e) => e.title === "Casablanca" && e.year === 1942 && e.roles.includes("Actor")));
  assert.ok(bogart.every((e) => e.source === "Historical"));
  const goldman = historicalEntriesAsOf("William Goldman", 2026);
  assert.ok(goldman.length >= 5 && goldman.every((e) => e.roles.includes("Writer")));
  // Curated records still take precedence.
  const nolan = historicalEntriesAsOf("Christopher Nolan", 2026);
  assert.equal(nolan.length, HISTORICAL_CAREER_RECORDS["Christopher Nolan"].films.length);
});

test("historical credits respect the start-year cutoff and fictional mode", () => {
  const h2016 = create({ studio: "North", producer: "Bo", year: 2016, timeline: "historical", level: 1, cash: 100000 }, 11);
  const cutoff = historicalCutoffYear(h2016);
  assert.equal(cutoff, 2015);
  for (const name of ["Humphrey Bogart", "Donald Glover", "Alfred Hitchcock", "William Goldman", "Christopher Nolan"]) {
    const person = h2016.people.find((p) => p.name === name);
    assert.ok(person, name + " exists in 2016 start");
    const career = computePersonCareer(h2016, person);
    assert.ok(career.historicalEntries.every((e) => e.year <= cutoff), name + " leaked a post-start credit into 2016");
  }
  const glover = computePersonCareer(h2016, h2016.people.find((p) => p.name === "Donald Glover"));
  assert.ok(glover.historicalEntries.some((e) => e.title === "The Martian"), "2015 credit visible in 2016 start");
  assert.ok(!glover.historicalEntries.some((e) => e.year >= 2016), "no 2016+ credit in 2016 start");

  const f = create({ studio: "North", producer: "Bo", year: 2026, timeline: "foundation", level: 1, cash: 100000 }, 11);
  const bogart = computePersonCareer(f, f.people.find((p) => p.name === "Humphrey Bogart"));
  assert.ok(bogart.historicalEntries.length >= 5, "foundation start shows Bogart credits");

  const fic = create({ studio: "North", producer: "Bo", year: 2026, timeline: "fictional", level: 1, cash: 100000 }, 11);
  const ficBogart = computePersonCareer(fic, fic.people.find((p) => p.name === "Humphrey Bogart"));
  assert.equal(ficBogart.historicalEntries.length, 0, "fictional timeline excludes historical credits");
});

test("credits stay out of saves and old saves top up the new talent once", () => {
  const s = create({ studio: "North", producer: "Bo", year: 2026, timeline: "foundation", level: 1, cash: 100000 }, 5);
  assert.equal(s.people.length, EXPECTED_PEOPLE);
  const json = JSON.stringify(s);
  assert.ok(!json.includes("TALENT_FILMOGRAPHY"), "filmography table is not serialized into saves");
  const bogart = s.people.find((p) => p.name === "Humphrey Bogart");
  assert.deepEqual(bogart.credits, [], "static credits are not copied onto person records");

  const old = structuredClone(s);
  const newNames = new Set([
    ...roster.Actor.slice(1133).map((a) => normalizeName(a[0])),
    ...roster.Director.slice(440).map(normalizeName),
    ...roster.Writer.slice(330).map(normalizeName),
  ]);
  old.people = old.people.filter((p) => !newNames.has(normalizeName(p.name))).map((p, i) => ({ ...p, id: i }));
  const kept = old.people.length;
  assert.equal(kept, 1903 + genericActors.length);
  migrate(old);
  assert.equal(old.people.length, EXPECTED_PEOPLE);
  assert.ok(old.people.every((p, i) => p.id === i));
  migrate(old);
  assert.equal(old.people.length, EXPECTED_PEOPLE, "top-up is idempotent");
});
