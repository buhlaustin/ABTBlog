import test from "node:test";
import assert from "node:assert/strict";
import { create, populate, genres } from "../work/studio-empire/world.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { quote } from "../work/studio-empire/engine.js";
import { askingFee, legacyAskingFee } from "../work/studio-empire/talent.js";
import { genericActors } from "../work/studio-empire/generic-actors.js";
import { roster, normalizeName } from "../work/studio-empire/roster.js";

const start = (options = {}, seed = 42) =>
  migrate(
    create(
      { studio: "Novux", producer: "Austin", year: 2026, cash: 1000000, level: 1, mode: "Sandbox", noIncident: true, rivals: 0, ...options },
      seed,
    ),
  );
const byName = (s, name) => s.people.find((p) => p.name === name);

test("megastars quote like megastars: RDJ and peers are >= $25M, never ~$4M", () => {
  const s = start();
  const rdj = byName(s, "Robert Downey Jr.");
  assert.ok(rdj, "RDJ on roster");
  assert.ok(rdj.fee >= 30000, "RDJ upfront quote should be >= $30M, got " + rdj.fee);
  for (const name of ["Tom Cruise", "Leonardo DiCaprio", "Scarlett Johansson", "Dwayne Johnson", "Tom Hanks"]) {
    const p = byName(s, name);
    if (!p) continue;
    assert.ok(p.fee >= 25000, name + " should quote >= $25M, got " + p.fee);
    assert.ok(p.fee <= 80000, name + " quote stays sane, got " + p.fee);
  }
  // Legacy curve really did price RDJ around $4M-$5M.
  assert.ok(legacyAskingFee("Actor", rdj.pop, rdj.skill, rdj.rep) < 6000);
});

test("star-fee curve by tier: unknowns cheap, mid-tier moderate, A-list high", () => {
  const s = start();
  const actors = s.people.filter((p) => p.role === "Actor" && !p.retired);
  const median = (arr) => arr.slice().sort((a, b) => a - b)[Math.floor(arr.length / 2)];
  const low = actors.filter((p) => p.pop <= 30).map((p) => p.fee);
  const mid = actors.filter((p) => p.pop >= 35 && p.pop <= 65).map((p) => p.fee);
  const established = actors.filter((p) => p.pop >= 70 && p.pop <= 84).map((p) => p.fee);
  const alist = actors.filter((p) => p.pop >= 85 && p.pop <= 92).map((p) => p.fee);
  assert.ok(Math.max(...low) <= 500, "unknowns stay affordable");
  assert.ok(median(mid) >= 500 && median(mid) <= 4000, "mid-tier median " + median(mid));
  assert.ok(median(established) >= 5000 && median(established) <= 15000, "established median " + median(established));
  assert.ok(median(alist) >= 15000 && median(alist) <= 32000, "A-list median " + median(alist));
  // High skill alone never makes an unknown expensive.
  assert.ok(askingFee("Actor", 15, 90, 40) <= 400);
  // Directors and writers: top of market up, entry level still affordable.
  const dirs = s.people.filter((p) => p.role === "Director").map((p) => p.fee).sort((a, b) => a - b);
  assert.ok(dirs[0] < 500, "entry directors affordable");
  assert.ok(byName(s, "Christopher Nolan").fee >= 10000, "top directors command eight figures");
  const writers = s.people.filter((p) => p.role === "Writer").map((p) => p.fee).sort((a, b) => a - b);
  assert.ok(writers[0] < 300, "entry writers affordable");
});

test("franchise sequels and tentpoles push megastar demand toward $60M-$100M", () => {
  let s = start();
  const rdj = byName(s, "Robert Downey Jr.");
  const director = s.people.filter((p) => p.role === "Director").sort((a, b) => a.fee - b.fee)[0];
  const run = (a, d = {}) => (s = migrate(command_(s, a, d)));
  void run;
  const { command } = engineModule;
  s = command(s, "brand", { title: "Armored Hero", description: "Saga", characters: "Hero", canon: "Start" });
  s = command(s, "create", { title: "Armored Hero Returns", genre: "Superhero", budget: 150000, premise: "x", brand: 0 });
  s = command(s, "sbSkip", { id: s.films.at(-1).id, target: "Casting" });
  const f = s.films.at(-1);
  const q = quote(s, { id: f.id, director: director.id, actor_1: rdj.id, role_1: "Lead", budget: 150000, weeks: 8, sequel: true });
  assert.ok(q.fees[1] >= 60000, "RDJ franchise sequel demand >= $60M, got " + q.fees[1]);
  // Unknowns get no star premium on the same film.
  const prospect = s.people.find((p) => p.cohort === "prospect");
  const q2 = quote(s, { id: f.id, director: director.id, actor_1: prospect.id, role_1: "Lead", budget: 150000, weeks: 8, sequel: true });
  assert.ok(q2.fees[1] < 500, "prospect stays affordable on a tentpole, got " + q2.fees[1]);
});

import * as engineModule from "../work/studio-empire/engine.js";
const command_ = engineModule.command;

test("exactly 300 generic actors, no duplicate names, valid genres, strong young prospect cohort", () => {
  const s = start();
  const generics = s.people.filter((p) => p.generic);
  assert.equal(genericActors.length, 300);
  assert.equal(generics.length, 300);
  const keys = s.people.map((p) => normalizeName(p.name));
  assert.equal(new Set(keys).size, keys.length, "no duplicate names across the roster");
  const real = new Set([...roster.Writer, ...roster.Director, ...roster.Actor.map((a) => a[0])].map(normalizeName));
  assert.ok(generics.every((p) => !real.has(normalizeName(p.name))), "no collisions with real talent");
  assert.ok(s.people.every((p, i) => p.id === i), "IDs align with indexes");
  // Generics are appended after the real roster.
  const firstGeneric = s.people.findIndex((p) => p.generic);
  assert.ok(s.people.slice(firstGeneric).every((p) => p.generic));
  for (const p of generics) {
    assert.equal(p.role, "Actor");
    assert.ok(["Actor", "Actress"].includes(p.category));
    assert.ok(genres.includes(p.genre) && genres.includes(p.secondary) && p.genre !== p.secondary, p.name);
    assert.ok(p.age >= 18 && p.age <= 72);
    assert.ok(p.skill > 0 && p.pop > 0 && p.rep > 0 && p.fee > 0);
  }
  for (const g of genres) assert.ok(generics.some((p) => p.genre === g), "genre covered: " + g);
  const prospects = generics.filter((p) => p.cohort === "prospect");
  assert.ok(prospects.length >= 100 && prospects.length <= 120, "prospect count " + prospects.length);
  for (const p of prospects) {
    assert.ok(p.age >= 18 && p.age <= 26, p.name + " age " + p.age);
    assert.ok(p.skill >= 68 && p.skill <= 88, p.name + " skill " + p.skill);
    assert.ok(p.pop >= 6 && p.pop <= 28, p.name + " pop " + p.pop);
    assert.ok(p.fee < 500, p.name + " fee " + p.fee);
  }
  const mid = generics.filter((p) => p.cohort === "mid");
  assert.ok(mid.length >= 110 && mid.length <= 130);
  assert.ok(mid.every((p) => p.age >= 27 && p.age <= 49));
  const vets = generics.filter((p) => p.cohort === "veteran");
  assert.ok(vets.length >= 60 && vets.length <= 80);
  assert.ok(vets.every((p) => p.age >= 50 && p.age <= 72 && p.skill >= 65));
  // Deterministic across seeds.
  const t = start({}, 7);
  assert.deepEqual(t.people.filter((p) => p.generic).map((p) => [p.name, p.skill, p.fee]), generics.map((p) => [p.name, p.skill, p.fee]));
});

test("young prospects stay available and affordable in a 2016 start", () => {
  const s = start({ year: 2016, timeline: "historical" });
  const prospects = s.people.filter((p) => p.cohort === "prospect");
  assert.equal(prospects.length, 110);
  assert.ok(prospects.every((p) => !(p.debutWeek > s.week)), "prospects are not pre-debut in 2016");
  assert.ok(prospects.every((p) => p.fee < 500));
});

test("existing saves adopt star fees once and gain the generic actors without shifting IDs", () => {
  const s = start();
  const rdj = byName(s, "Robert Downey Jr.");
  const newFee = rdj.fee;
  // Simulate a pre-update save: legacy curve fees, no generic actors, no version flag.
  const legacy = structuredClone(s);
  legacy.people = legacy.people.filter((p) => !p.generic);
  delete legacy.feeScaleVersion;
  for (const p of legacy.people) p.fee = legacyAskingFee(p.role, p.pop, p.skill, p.rep);
  const idsBefore = legacy.people.map((p) => p.id);
  assert.ok(legacy.people.find((p) => p.name === "Robert Downey Jr.").fee < 6000);
  const m = migrate(legacy);
  assert.deepEqual(m.people.slice(0, idsBefore.length).map((p) => p.id), idsBefore);
  assert.equal(m.people.find((p) => p.name === "Robert Downey Jr.").fee, newFee);
  assert.equal(m.people.filter((p) => p.generic).length, 300);
  const again = migrate(structuredClone(m));
  assert.equal(again.people.find((p) => p.name === "Robert Downey Jr.").fee, newFee, "rescale is idempotent");
  assert.equal(again.people.length, m.people.length);
  // Signed contract salaries are preserved.
  const signed = structuredClone(s);
  signed.people = signed.people.filter((p) => !p.generic);
  delete signed.feeScaleVersion;
  signed.agreements = [{ id: 1, person: rdj.id, status: "Active", base: 4962, count: 2, slots: [] }];
  const ms = migrate(signed);
  assert.equal(ms.agreements[0].base, 4962);
});

test("save/load round trip keeps recalibrated fees and generic actors", () => {
  const s = start();
  const raw = JSON.stringify(s);
  const loaded = migrate(JSON.parse(raw));
  assert.equal(loaded.people.length, s.people.length);
  assert.equal(loaded.people.filter((p) => p.generic).length, 300);
  assert.equal(byName(loaded, "Robert Downey Jr.").fee, byName(s, "Robert Downey Jr.").fee);
  populate(loaded);
  assert.equal(loaded.people.length, s.people.length, "populate is idempotent");
});
