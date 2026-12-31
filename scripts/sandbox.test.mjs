import { genericActors } from "../work/studio-empire/generic-actors.js";
import { roster } from "../work/studio-empire/roster.js";
import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { convert, presets } from "../work/studio-empire/sandbox.js";
import { save, load } from "../work/studio-empire/saves.js";
const EXPECTED_TALENT = roster.Writer.length + roster.Director.length + roster.Actor.length + genericActors.length;
const setup = {
  studio: "Sun",
  producer: "Jo",
  year: 2008,
  level: 1,
  cash: 5000,
};
const start = (d) => create({ ...setup, mode: "Sandbox", ...d }, 190);
const act = (s, a, d = {}) => command(s, a, { id: s.films[0]?.id, ...d });
const project = {
  title: "Heat",
  genre: "Action",
  premise: "The sun rises",
  budget: 500000,
};
function until(s, w) {
  while (s.week < w)
    s = act(s, "advance", { weeks: Math.min(104, w - s.week) });
  return s;
}
test("career slots and copy never overlap", () => {
  const store = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    value: { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) },
  });
  const s = create(setup, 7);
  save(0, s);
  const x = convert(load(0));
  assert.throws(() => save(0, x));
  save(4, x);
  assert.deepEqual(load(0), s);
  assert.equal(load(4).mode, "Sandbox");
  assert.throws(() => act(s, "sbMoney", { amount: 800 }));
  assert.throws(() => convert(x));
});
test("unlimited funds finance a $500M flop without guaranteeing returns", () => {
  let s = act(start(presets["Unlimited Hollywood"]), "create", project);
  s = act(s, "sbSkip", { target: "Marketing" });
  assert.equal(s.films[0].cast.length, 3);
  assert.ok(s.films[0].cost >= 430000); // $500M-scale shoot after Sphere discount, completion bond, and Culture discipline
  s = until(act(s, "market", { ads: 0, strategy: "Wide", wait: 1 }), 34);
  assert.ok(s.films[0].revenue < s.films[0].cost);
  assert.equal(
    s.cash,
    s.ledger.reduce((n, x) => n + x[2], 0),
  );
});
test("blank slate can run multiple seasons and direct a theatrical and award outcome", () => {
  let s = start({ ...presets["Blank Slate"], unlimited: true });
  assert.equal(s.people.length, EXPECTED_TALENT);
  s = act(s, "create", project);
  s = act(s, "sbSkip", { target: "Marketing" });
  s = act(s, "sbOutcome", {
    enable: true,
    critics: 99,
    audienceScore: 80,
    opening: 2000,
    weekly: "2000,500",
    total: 3000,
    selection: "Accept",
  });
  s = until(act(s, "submit", { fest: 2 }), 20);
  assert.ok(s.films[0].premiere);
  s = until(act(s, "market", { wait: 2, strategy: "Wide", ads: 100 }), 28);
  assert.equal(s.films[0].dom + s.films[0].int, 3000);
  assert.equal(s.people[s.films[0].cast[1]].gross, 3000);
  s = act(s, "consider", { cost: 0 });
  s = act(s, "sbBallot", {
    enable: true,
    show: 5,
    category: "Best Picture",
    result: "Win",
  });
  s = until(s, 115);
  assert.equal(s.competition.length, 0);
  assert.ok(s.awards.some((a) => a.manual && a.win));
});
