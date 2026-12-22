import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import {
  command,
  quote,
  scheduleRivals,
} from "../work/studio-empire/engine.js";
import {
  commitment,
  payments,
  remaining,
} from "../work/studio-empire/agreements.js";
import { windowInfo, seasonal, target } from "../work/studio-empire/windows.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { save, load } from "../work/studio-empire/saves.js";
const start = (opts = {}) =>
  create(
    {
      studio: "Atlas",
      producer: "Jo",
      year: 2026,
      level: 1,
      cash: 100000,
      mode: "Sandbox",
      noIncident: true,
      rivals: 0,
      ...opts,
    },
    42,
  );
// Pin the pre-rebalance asking fees and standing of the fixture talent so the
// negotiated offers below keep testing agreement mechanics, not star pricing.
const fixtureTalent = {
  0: { fee: 37, pop: 7, rep: 13 },
  16: { fee: 906, pop: 71, rep: 23 },
  21: { fee: 168, pop: 2, rep: 32 },
  32: { fee: 692, pop: 67, rep: 16 },
  33: { fee: 165, pop: 30, rep: 46 },
  34: { fee: 486, pop: 62, rep: 21 },
};
const startPinned = (opts = {}) => {
  const s = start(opts);
  for (const [id, v] of Object.entries(fixtureTalent))
    Object.assign(s.people[id], v);
  return s;
};
const offer = {
  person: 32,
  base: 1000,
  signing: 50,
  count: 8,
  options: 1,
  end: 520,
  raise: 10,
  Lead: true,
  bonus: 50,
  backend: 2,
};
const project = {
  title: "Ice",
  genre: "Horror",
  budget: 2000,
  premise: "Ice melts",
};
const run = (s, a, d = {}) => command(s, a, { id: s.films.at(-1)?.id, ...d });
function sign(s, d = {}) {
  s = run(s, "proposeDeal", { ...offer, ...d });
  return run(s, "submitDeal", { id: s.agreements.at(-1).id });
}
function reserve(s, d = {}) {
  return run(s, "reserveRole", {
    deal: s.agreements[0].id,
    slot: 1,
    role: "Lead",
    ...d,
  });
}
const cast = { director: 16, lead: 32, support: 33, budget: 1500, weeks: 4 };
function prep(s) {
  s = run(s, "create", project);
  return reserve(run(s, "sbSkip", { target: "Casting" }));
}
test("eight-picture offer, negotiated fees, production payments and cancellation", () => {
  let s = sign(startPinned());
  assert.equal(s.films.length, 0);
  assert.equal(s.cash, 99950);
  assert.equal(commitment(s.agreements[0]), 10800);
  s.people[32].fee = 6000;
  s = prep(s);
  assert.equal(remaining(s.agreements[0]), 7);
  assert.equal(commitment(s.agreements[0]), 10800);
  assert.equal(quote(s, { ...cast, id: s.films[0].id }).fees[1], 1000);
  s = run(s, "shoot", cast);
  assert.equal(commitment(s.agreements[0]), 9800);
  assert.equal(payments(s, s.agreements[0]).paid, 1050);
  assert.ok(!s.agreements[0].slots[0].done);
  const cancelled = run(s, "cancel");
  assert.equal(remaining(cancelled.agreements[0]), 8);
  assert.equal(payments(cancelled, cancelled.agreements[0]).paid, 1050);
  s = run(s, "advance", { weeks: 4 });
  assert.ok(s.agreements[0].slots[0].done);
  const next = prep(s);
  assert.equal(next.agreements[0].slots[1].price, 1100);
  assert.equal(next.films[0].contracts.find((x) => x.deal).backend, 2);
});
test("cameos require opt-in and concurrent assignments have distinct slots", () => {
  const s = run(sign(startPinned()), "create", project);
  assert.throws(() => reserve(s, { role: "Cameo" }));
  let t = reserve(
    run(sign(startPinned(), { Cameo: true }), "create", project),
    {
      role: "Cameo",
    },
  );
  assert.throws(() => reserve(t));
  t = run(t, "sbSkip", { target: "Casting" });
  t = run(t, "shoot", cast);
  t = prep(t);
  assert.deepEqual(
    t.agreements[0].slots.map((x) => x.n),
    [1, 2],
  );
  assert.throws(
    () => run(t, "shoot", { ...cast, director: 21, support: 34 }),
    /booked/,
  );
});
test("option exercise, amendments, termination and expiry settle once", () => {
  let s = sign(startPinned());
  const id = s.agreements[0].id;
  s = run(s, "exerciseDeal", { id });
  assert.equal(s.agreements[0].count, 9);
  assert.throws(() => run(s, "exerciseDeal", { id }));
  s = run(s, "amendDeal", { id, count: 10, end: 600, base: 1100 });
  assert.equal(commitment(s.agreements[0]), 15950);
  s = run(s, "endDeal", { id, method: "Terminate" });
  assert.equal(s.cash, 99950 - 3988);
  assert.throws(() => run(s, "endDeal", { id }));
  s = run(sign(startPinned(), { end: 2 }), "advance", { weeks: 3 });
  assert.equal(s.agreements[0].status, "Expired");
  assert.equal(
    s.ledger.filter((x) => x[1].includes("Unused guarantee")).length,
    1,
  );
});
test("waived salary, signing and termination do not create phantom expenses", () => {
  let s = sign(
    startPinned({ freeCast: true, accept: true, noPenalties: true }),
    {
      base: 1,
    },
  );
  s = run(prep(s), "shoot", cast);
  assert.equal(payments(s, s.agreements[0]).paid, 0);
  s = run(run(s, "cancel"), "endDeal", { id: s.agreements[0].id });
  assert.equal(s.cash, 100000);
});
test("counteroffer, rejection and future commencement", () => {
  let s = startPinned({ mode: "Career" });
  s.people[32].fee = 1000;
  assert.equal(
    sign(s, { base: 1, bonus: 0, signing: 0 }).agreements[0].status,
    "Rejected",
  );
  let t = sign(s, { base: 650, raise: 0 });
  assert.equal(t.agreements[0].status, "Under negotiation");
  t = run(t, "acceptDeal", { id: t.agreements[0].id });
  assert.equal(t.agreements[0].status, "Active");
  assert.throws(
    () => run(prep(sign(startPinned(), { start: 5 })), "shoot", cast),
    /dates/,
  );
});
test("seasonal weighting, holiday peaks, overlapping audiences and sandbox toggles", () => {
  const s = startPinned(),
    f = { ...project, id: 1, brands: [], audience: "Teens" };
  const demand = (genre, w) => seasonal(s, { genre }, w).season;
  assert.ok(demand("Horror", 42) > demand("Horror", 10));
  assert.equal(seasonal(s, f, 43).event, "Halloween");
  assert.ok(demand("Comedy", 6) > demand("Comedy", 5));
  assert.equal(
    seasonal(s, { ...f, secondary: "Drama" }, 42).season,
    0.7 * demand("Horror", 42) + 0.3 * demand("Drama", 42),
  );
  s.films.push({ ...f, id: 2, release: 42 });
  const crowded = windowInfo(s, f, 42);
  assert.equal(crowded.direct, 1);
  s.films[0].genre = "Drama";
  s.films[0].audience = "Families";
  assert.ok(windowInfo(s, f, 42).score > crowded.score);
  s.rules.noCompetition = s.rules.noSeasons = true;
  assert.equal(windowInfo(s, f, 42).score, 1);
});
test("multi-year plans cannot release unfinished projects, confirmed moves preserve receipts", () => {
  let s = run(startPinned(), "create", project);
  s = run(s, "planDate", { wait: 1040, announce: true });
  assert.equal(target(s, s.films[0]).week, 1040);
  s = run(s, "planDate", { wait: 2 });
  s = run(s, "advance", { weeks: 2 });
  assert.equal(s.films[0].release, undefined);
  assert.ok(s.news.some((x) => x.text.includes("Target missed")));
  s = run(s, "sbSkip", { target: "Marketing" });
  s = run(s, "market", { wait: 780, ads: 200, strategy: "Wide" });
  const cash = s.cash,
    trust = s.trust;
  s = run(s, "planDate", { wait: 800 });
  assert.ok(s.trust < trust);
  s = run(s, "planDate", { wait: 1 });
  assert.equal(s.cash, cash);
  s = run(s, "advance", { weeks: 1 });
  assert.equal(s.films[0].weekly.length, 1);
});
test("old options and new reservations survive migration and compressed reload", () => {
  let s = startPinned();
  delete s.agreements;
  s.people[33].options = 2;
  s.people[33].lock = 17;
  const ledger = structuredClone(s.ledger);
  migrate(s);
  migrate(s);
  assert.deepEqual(s.ledger, ledger);
  assert.equal(s.people[33].lock, 17);
  s = run(prep(sign(s)), "planDate", { wait: 650 });
  const map = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => map.get(k), setItem: (k, v) => map.set(k, v) },
  });
  save(4, s);
  assert.deepEqual(load(4).agreements, s.agreements);
  assert.equal(load(4).films[0].targetWeek, 650);
});
test("rivals sign talent and respect studio exclusivity", () => {
  const s = sign(startPinned({ rivals: 4, accept: true }), { exclusive: true });
  scheduleRivals(s);
  assert.ok(s.people.some((p) => p.rivalDeal?.left));
  assert.ok(s.competition.every((f) => !f.crew.includes(32)));
});
test("franchise and character agreements follow linked roadmap dates and casting slots", () => {
  let s = run(startPinned(), "brand", {
    title: "North",
    description: "Trilogy",
    characters: "Jo",
    canon: "Start",
  });
  s = run(s, "character", { brand: 0, title: "Jo", description: "Hero" });
  const character = s.characters[0].id;
  s = sign(s, { brand: 0, character });
  s = run(s, "create", project);
  assert.throws(() => reserve(s));
  s = run(s, "plan", {
    title: "Ice",
    brand: 0,
    group: "Phase",
    kind: "Original",
    arc: "North",
    wait: 700,
  });
  const id = s.plans[0].id;
  s = run(s, "link", { id, film: s.films[0].id });
  s = run(s, "part", { id: character, slot: 1, plan: id, role: "Lead" });
  assert.throws(() => reserve(s, { slot: 2 }));
  s = reserve(s);
  s = run(s, "planDate", { wait: 720, announce: true });
  assert.equal(s.plans[0].due, 720);
  s = run(s, "sbSkip", { target: "Marketing" });
  s = run(s, "market", { wait: 720, strategy: "Wide", ads: 500 });
  s = run(s, "revisePlan", { id, wait: 750 });
  assert.equal(s.films[0].release, 750);
  assert.equal(s.films[0].left, 750);
});
test("writer and director fulfillment, optional salary and cancellation after photography", () => {
  let s = sign(startPinned(), { person: 0, count: 1, options: 0 });
  s = sign(s, { person: 16, count: 1, options: 0, base: 2000 });
  s = run(s, "create", project);
  s = reserve(s, { slot: -1 });
  s = reserve(s, { slot: 0, deal: s.agreements[1].id });
  s = run(s, "sbSkip", { target: "Post" });
  assert.ok(s.agreements.every((a) => a.status === "Fulfilled"));
  s = run(s, "cancel");
  assert.ok(
    s.agreements.every((a) => a.status === "Active" && remaining(a) === 1),
  );
  s = sign(startPinned(), { count: 1 });
  s = run(prep(s), "sbSkip", { target: "Post" });
  s = run(s, "exerciseDeal", { id: s.agreements[0].id });
  s = run(prep(s), "shoot", cast);
  assert.ok(
    s.ledger.some((x) => x[1].startsWith("Exercised option") && x[2] === -1100),
  );
});
test("two films can open together and compete without changing creative scores", () => {
  let s = startPinned();
  for (let i = 0; i < 2; i++) {
    s = run(s, "create", { ...project, title: "Ice " + i });
    s = run(s, "sbSkip", { target: "Marketing" });
    s = run(s, "market", { wait: 1, strategy: "Wide", ads: 500 });
  }
  const other = structuredClone(s);
  other.rules.noCompetition = true;
  const runBoth = (x) => run(x, "advance", { weeks: 1 }).films;
  const normal = runBoth(s),
    unopposed = runBoth(other);
  normal.forEach((f, i) => {
    assert.equal(f.actualRelease, 1);
    assert.equal(f.critics, unopposed[i].critics);
    assert.ok(f.weekly[0].total < unopposed[i].weekly[0].total);
  });
});
