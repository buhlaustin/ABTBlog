import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, fee } from "../work/studio-empire/engine.js";
import { roster, normalizeName } from "../work/studio-empire/roster.js";
import { profiles } from "../work/studio-empire/talent-profiles.js";
import { TALENT_LIFESPAN } from "../work/studio-empire/talent-lifespan.js";
import { hasRole } from "../work/studio-empire/talent.js";
import { isTalentEligibleForNewWork } from "../work/studio-empire/talent-eligibility.js";

test("every roster actor has profile and lifespan data", () => {
  for (const [name, category] of roster.Actor) {
    assert.ok(["Actor", "Actress"].includes(category), "category for " + name);
    const profile = profiles[name];
    assert.ok(Array.isArray(profile) && profile.length === 6, "profile for " + name);
    const span = TALENT_LIFESPAN[name];
    assert.ok(span && Number.isInteger(span.b) && span.b >= 1850 && span.b <= 2020, "lifespan for " + name);
  }
});

test("roster names stay unique under normalizeName", () => {
  const names = [
    ...roster.Writer,
    ...roster.Director,
    ...roster.Actor.map((a) => a[0]),
  ];
  const keys = names.map(normalizeName);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(roster.Actor[1309][0], "Lashana Lynch");
  assert.equal(roster.Actor[1310][0], "Blake Lively");
  assert.equal(roster.Actor.at(-1)[0], "Cameron Monaghan");
});

test("Blake Lively is castable", () => {
  let s = create(
    { studio: "North", producer: "Bo", year: 2026, level: 1, cash: 500000 },
    37,
  );
  const blake = s.people.find((p) => p.name === "Blake Lively");
  assert.ok(blake, "Blake Lively is on the roster");
  assert.equal(blake.role, "Actor");
  assert.equal(blake.category, "Actress");
  assert.ok(hasRole(blake, "Actor", s));
  assert.ok(isTalentEligibleForNewWork(s, blake, { requireFree: true }));

  const writer = s.people.find((p) => p.role === "Writer");
  const director = s.people.find((p) => p.role === "Director");
  const support = s.people.find((p) => p.role === "Actor" && p.id !== blake.id);
  s = command(s, "create", {
    title: "Simple Favor Two",
    genre: "Thriller",
    premise: "A reunion goes wrong",
    budget: 80000,
  });
  const film = s.films.at(-1);
  s = command(s, "write", {
    id: film.id,
    writer: writer.id,
    price: Math.max(500, fee(writer) * 2),
    weeks: 4,
  });
  s = command(s, "advance", { weeks: 4 });
  s = command(s, "approve", { id: film.id });
  s = command(s, "shoot", {
    id: film.id,
    director: director.id,
    cast: [
      { actor: blake.id, role: "Lead", character: "Emily" },
      { actor: support.id, role: "Supporting", character: "Friend" },
    ],
    budget: 80000,
    weeks: 4,
  });
  const shot = s.films.find((f) => f.id === film.id);
  assert.equal(shot.stage, "Filming");
  assert.ok(shot.cast.includes(blake.id), "Blake Lively is in the cast");
});

test("corrected birth years keep living stars eligible", () => {
  assert.equal(TALENT_LIFESPAN["Ryan Reynolds"].b, 1976);
  assert.equal(TALENT_LIFESPAN["Dwayne Johnson"].b, 1972);
  assert.equal(TALENT_LIFESPAN["Simu Liu"].d, undefined);
  assert.equal(TALENT_LIFESPAN["Emma Roberts"].d, undefined);
  const s = create(
    { studio: "North", producer: "Bo", year: 2026, level: 1, cash: 100000 },
    11,
  );
  for (const name of ["Ryan Reynolds", "Dwayne Johnson", "Simu Liu", "Emma Roberts", "Jim Parsons", "Andy García"]) {
    const person = s.people.find((p) => p.name === name);
    assert.ok(person, name);
    assert.ok(isTalentEligibleForNewWork(s, person), name + " should be eligible in 2026");
  }
});
