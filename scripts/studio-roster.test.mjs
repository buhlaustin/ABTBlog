import { genericActors } from "../work/studio-empire/generic-actors.js";
import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { presets } from "../work/studio-empire/sandbox.js";
import { normalizeName, roster } from "../work/studio-empire/roster.js";
const EXPECTED_TALENT = roster.Writer.length + roster.Director.length + roster.Actor.length + genericActors.length;

const start = (options = {}) =>
  create(
    {
      studio: "North",
      producer: "Bo",
      year: 2026,
      level: 1,
      cash: 100000,
      ...options,
    },
    37,
  );
test("all founding modes include the complete real talent pool, even with old preset sizes", () => {
  for (const s of [
    start(),
    ...Object.values(presets).map((data) =>
      start({ mode: "Sandbox", ...data, population: 4 }),
    ),
  ]) {
    assert.equal(s.people.length, EXPECTED_TALENT);
    assert.equal(
      new Set(s.people.map((p) => normalizeName(p.name))).size,
      EXPECTED_TALENT,
    );
    for (const [role, total, example] of [
      ["Actor", roster.Actor.length + genericActors.length, "Zendaya"],
      ["Director", roster.Director.length, "Christopher Nolan"],
      ["Writer", roster.Writer.length, "Aaron Sorkin"],
    ]) {
      const group = s.people.filter((p) => p.role === role);
      assert.equal(group.length, total);
      assert.ok(group.some((p) => p.name === example));
    }
    assert.ok(s.people.every((p, i) => p.id === i));
    assert.ok(
      s.market.every((item) => s.people[item.writer].role === "Writer"),
    );
  }
});
test("existing tiny saves gain every missing name once without breaking contracts or advancing RNG", () => {
  const s = start({ mode: "Sandbox", rivals: 0 });
  delete s.rosterVersion;
  s.people.length = 4;
  s.people[0].name = "My writer";
  s.market = [];
  s.agreements.push({ person: 2, status: "Active" });
  const before = structuredClone(s.people),
    seed = s.seed;
  migrate(s);
  assert.deepEqual(s.people.slice(0, 4), before);
  assert.equal(s.people[s.agreements[0].person].name, before[2].name);
  assert.equal(s.seed, seed);
  assert.equal(s.people.length, EXPECTED_TALENT + 1);
  assert.equal(migrate(s).people.length, EXPECTED_TALENT + 1);
});
test("late roster entries can write, direct and star together", () => {
  let s = start({ mode: "Sandbox", instantScript: true, accept: true });
  const ids = (role) =>
    s.people
      .filter((p) => p.role === role)
      .slice(-2)
      .map((p) => p.id);
  const [writer] = ids("Writer"),
    [director] = ids("Director"),
    [lead, support] = ids("Actor");
  const act = (a, d) => (s = command(s, a, { id: s.films[0]?.id, ...d }));
  act("create", {
    title: "Dawn",
    genre: "Drama",
    budget: 1000,
    premise: "An early train",
  });
  act("write", { writer, price: 500, weeks: 8 });
  act("approve");
  act("shoot", { director, lead, support, weeks: 5, budget: 1000 });
  assert.equal(s.films[0].writer, writer);
  assert.deepEqual(s.films[0].cast, [director, lead, support]);
  assert.ok(s.films[0].cast.every((id) => s.people[id].job === s.films[0].id));
});
