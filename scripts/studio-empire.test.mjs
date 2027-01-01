import test from "node:test";
import assert from "node:assert/strict";
import { create, sum } from "../work/studio-empire/world.js";
import {
  command,
  credit,
  free,
  profit,
  gross,
  reserve,
  scheduleRivals,
} from "../work/studio-empire/engine.js";
import { load, save, remove } from "../work/studio-empire/saves.js";
function start(seed = 345) {
  // Two simultaneous shoots each buy options on three top-billed hires.
  const s = create(
    { studio: "Quartz", producer: "Rae", year: 2000, cash: 50000, level: 1 },
    seed,
  );
  scheduleRivals(s);
  return s;
}
const original = {
  title: "Wake",
  genre: "Drama",
  premise: "A last voyage",
  budget: 1500,
};
const next = (s) => command(s, "advance", { weeks: 104 });
function cast(s) {
  const ids = (role) =>
    s.people
      .filter((p) => p.role === role && free(s, p))
      .sort((x, y) => x.fee - y.fee)
      .map((p) => p.id);
  const [lead, support] = ids("Actor");
  return {
    director: ids("Director")[0],
    lead,
    support,
    budget: 1600,
    weeks: 6,
    multi: true,
  };
}
test("concurrent shoots, reservation, event pause, cancellation and contracts", () => {
  let s = start();
  Object.assign(s.facilities, { soundstages: 2, crews: 2, postFacilities: 2 }); // owned facilities for parallel-shoot checks (new studios start at 0)
  for (const x of s.market.slice(0, 2)) {
    s = command(s, "buy", { id: x.id });
    s = command(s, "approve", { id: s.films.at(-1).id });
    assert.throws(() => command(s, "buy", { id: x.id }));
  }
  const [a, b] = s.films,
    crew = cast(s);
  assert.throws(() =>
    command(s, "shoot", { ...crew, id: a.id, budget: 100000 }),
  );
  assert.throws(() =>
    command(s, "shoot", { ...crew, id: a.id, lead: crew.support }),
  );
  s = command(s, "shoot", { ...crew, id: a.id });
  assert.throws(() => command(s, "shoot", { ...crew, id: b.id }));
  s = command(s, "shoot", { ...cast(s), id: b.id });
  assert.ok(reserve(s) <= 2850 && reserve(s) >= 2720, "Two concurrent shoots reserve photography remaining after Culture discipline");
  s = next(s);
  assert.ok(s.week <= 3 && s.films.every((f) => f.left < 6));
  assert.throws(() => next(s));
  s = command(s, "cancel", { id: a.id });
  assert.ok(free(s, s.people[crew.lead]));
  assert.equal(s.people[crew.lead].options, 2);
  assert.equal(reserve(s), s.films[1].remaining);
});
function produce(seed, strategy) {
  let s = command(start(seed), "create", original);
  const id = s.films[0].id,
    act = (a, d = {}) => (s = command(s, a, { id, ...d }));
  assert.throws(() => act("approve"));
  act("write", {
    writer: s.people.find((p) => free(s, p)).id,
    price: s.people.find((p) => free(s, p)).fee,
    weeks: 7,
  });
  s = next(s);
  act("hold");
  assert.throws(() => act("approve"));
  act("hold");
  act("approve");
  act("shoot", cast(s));
  s = next(s);
  if (s.films[0].event) {
    act("resolve", { choice: "pay" });
    s = next(s);
  }
  act("post", {
    editing: 120,
    sound: 60,
    testing: 50,
    effects: 60,
    reshoots: 0,
  });
  s = next(s);
  act("market", { strategy, wait: 3, ads: 500 });
  const restored = JSON.parse(JSON.stringify(s));
  assert.deepEqual(next(restored), next(s));
  s = next(s);
  if (strategy !== "Streaming") s = next(s);
  return s;
}
test("worldwide gross, studio rentals, library rights and sequel", () => {
  let s = produce(448, "Wide");
  const f = s.films[0];
  assert.equal(f.stage, "Library");
  assert.equal(
    gross(f),
    sum(f.weekly, (w) => w.total),
  );
  assert.equal(
    f.revenue,
    sum(f.weekly, (w) => Math.round(w.total * 0.45)),
  );
  assert.equal(
    s.cash,
    sum(s.ledger, (x) => x[2]),
  );
  assert.equal(
    profit(f),
    sum(
      s.ledger.filter((x) => x[3] === f.id),
      (x) => x[2],
    ),
  );
  assert.ok(s.people[f.cast[0]].credits.includes(f.title));
  s = command(s, "brand", {
    title: "River",
    description: "Stories",
    characters: "Lee",
    canon: "Sequential",
  });
  s = command(s, "attach", { id: f.id, brand: 0 });
  s = command(s, "create", {
    ...original,
    title: "Wake II",
    kind: "Sequel",
    brand: 0,
  });
  assert.deepEqual(s.films[1].brands, [0]);
  assert.throws(() => command(s, "license", { id: f.id }));
  s = command(s, "advance", { weeks: 8 });
  assert.ok(command(s, "license", { id: f.id }).cash > s.cash);
  for (let i = 0; i < 20 && s.companies.some((c) => !(c.gross > 0)); i++)
    s = command(s, "advance", { weeks: 4 });
  assert.ok(s.companies.every((x) => x.gross > 0));
});
test("streaming sale and storage round trip", () => {
  const s = produce(448, "Streaming");
  assert.equal(gross(s.films[0]), 0);
  assert.ok(s.films[0].revenue > 0);
  const slots = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => slots.get(k) ?? null,
      setItem: (k, v) => slots.set(k, v),
      removeItem: (k) => slots.delete(k),
    },
  });
  save(1, s);
  save(0, next(s));
  assert.deepEqual(load(1), s);
  remove(1);
  assert.equal(load(1), null);
});

test("limited release and replayable outcomes", () => {
  const a = produce(256, "Limited");
  const b = produce(256, "Limited");
  assert.deepEqual(a, b);
  assert.equal(a.films[0].stage, "Library");
  assert.ok(a.films[0].weekly.length > 1);
});
test("debt limits, emergency financing and bankruptcy", () => {
  let s = create(
    { studio: "North", producer: "Li", year: 1990, cash: 1000, level: 2 },
    2,
  );
  assert.throws(() => command(s, "borrow", { amount: 1001 }));
  for (let n = 0; n < 10; n++) s = command(s, "advance", { weeks: 4 });
  assert.ok(s.cash < 0);
  assert.throws(() => next(s));
  s = command(s, "borrow", { amount: 1000 });
  s = command(s, "drawCredit", { amount: 1000 });
  for (let n = 0; n < 55 && !s.bankrupt; n++) {
    if (s.cash < 0) s = command(s, "borrow", { amount: credit(s) });
    s = command(s, "advance", { weeks: 4 });
  }
  assert.ok(s.bankrupt);
  assert.throws(() => command(s, "create", original));
});
