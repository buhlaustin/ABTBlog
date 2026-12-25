import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, quote } from "../work/studio-empire/engine.js";
import { inspectDeal, remaining } from "../work/studio-empire/agreements.js";

function setup() {
  let s = create(
    { studio: "Atlas", producer: "Jo", year: 2026, level: 1, cash: 1000000, mode: "Sandbox", noIncident: true, rivals: 0, accept: true },
    42,
  );
  const run = (a, d = {}) => (s = command(s, a, { id: s.films.at(-1)?.id, ...d }));
  run("brand", { title: "North", description: "Trilogy", characters: "Jo", canon: "Start" });
  run("character", { brand: 0, title: "Captain Nova", description: "Hero" });
  const ch = s.characters.at(-1);
  const actor = s.people.find((p) => p.role === "Actor");
  run("proposeDeal", { person: actor.id, base: Math.max(actor.fee * 2, 1000), signing: 0, count: 3, options: 0, end: 520, raise: 0, Lead: true, Supporting: true, brand: 0, character: ch.id });
  run("submitDeal", { id: s.agreements.at(-1).id });
  assert.equal(s.agreements.at(-1).status, "Active");
  run("create", { title: "Nova Begins", genre: "Action", budget: 2000, premise: "x", brand: 0 });
  run("sbSkip", { target: "Casting" });
  const f = s.films.at(-1);
  assert.equal(f.stage, "Casting");
  const director = s.people.find((p) => p.role === "Director");
  return { get s() { return s; }, run, ch, actor, f, director };
}

for (const typed of ["Captain Nova", "captain nova", "  Captain   Nova ", "CAPTAIN NOVA"]) {
  test("character-specific multi-film deal matches typed character " + JSON.stringify(typed), () => {
    const t = setup();
    const info = inspectDeal(t.s, t.f, t.actor, 1, { role: "Lead", characterId: null, character: typed });
    assert.ok(info.match, "expected deal match, got: " + info.reason);
    const d = { id: t.f.id, director: t.director.id, actor_1: t.actor.id, role_1: "Lead", character_1: typed, budget: 1500, weeks: 4 };
    const q = quote(t.s, d);
    assert.ok(q.assigned[1], "quote should price the contracted appearance");
    assert.equal(q.fees[1], t.s.agreements[0].base);
    const before = remaining(t.s.agreements[0]);
    t.run("shoot", d);
    const a = t.s.agreements[0];
    assert.equal(remaining(a), before - 1, "appearance consumed from multi-film deal");
    assert.equal(a.slots.length, 1);
    assert.equal(a.slots[0].film, t.f.id);
    const film = t.s.films.find((x) => x.id === t.f.id);
    const c = film.contracts.find((x) => x.id === t.actor.id);
    assert.equal(c.deal, a.id, "hire recorded against the multi-film deal");
    assert.equal(c.price, a.base);
    assert.equal(film.castMeta[0].characterId, t.ch.id);
  });
}

test("genuine character mismatch does not apply the character-specific deal", () => {
  const t = setup();
  const info = inspectDeal(t.s, t.f, t.actor, 1, { role: "Lead", characterId: null, character: "Other Guy" });
  assert.equal(info.match, null);
  assert.equal(info.reason, "Character assignment does not match agreement");
  const blank = inspectDeal(t.s, t.f, t.actor, 1, { role: "Lead", characterId: null, character: "" });
  assert.equal(blank.match, null);
  t.run("shoot", { id: t.f.id, director: t.director.id, actor_1: t.actor.id, role_1: "Lead", character_1: "Other Guy", budget: 1500, weeks: 4 });
  assert.equal(remaining(t.s.agreements[0]), 3);
  const film = t.s.films.find((x) => x.id === t.f.id);
  const c = film.contracts.find((x) => x.id === t.actor.id);
  assert.equal(c.deal, undefined);
});

test("explicit character id still wins over a typed name", () => {
  const t = setup();
  t.run("character", { brand: 0, title: "Doctor Doom", description: "Villain" });
  const other = t.s.characters.at(-1);
  const info = inspectDeal(t.s, t.f, t.actor, 1, { role: "Lead", characterId: other.id, character: "Captain Nova" });
  assert.equal(info.match, null);
});
