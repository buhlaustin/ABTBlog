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
  inspectDeal,
  payments,
  remaining,
  rivalBlocked,
  salary,
  salarySchedule,
} from "../work/studio-empire/agreements.js";
import { windowInfo, seasonal, target } from "../work/studio-empire/windows.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { save, load } from "../work/studio-empire/saves.js";
import { cultureAdjustedProductionCost } from "../work/studio-empire/corporate-life.js";
const start = (opts = {}) => {
  const s = create(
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
  // Keep negotiation and payment scenarios independent of celebrity pricing.
  // These quotes leave room for the option and exclusivity premiums.
  s.people[32].fee = 650;
  s.people[16].fee = 1200;
  s.people[0].fee = 500;
  // Other early-roster hires used by these scenarios are top stars under the
  // recalibrated star-fee curve; pin them like the quotes above.
  for (const id of [33, 34, 35, 36]) if (s.people[id]) s.people[id].fee = Math.min(s.people[id].fee, 900);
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
  let s = sign(start());
  assert.equal(s.films.length, 0);
  assert.equal(s.cash, 99950);
  assert.equal(commitment(s.agreements[0]), 11437);
  s.people[32].fee = 6000;
  s = prep(s);
  assert.equal(remaining(s.agreements[0]), 7);
  assert.equal(commitment(s.agreements[0]), 11437);
  assert.equal(quote(s, { ...cast, id: s.films[0].id }).fees[1], 1000);
  s = run(s, "shoot", cast);
  assert.equal(commitment(s.agreements[0]), 10437);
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
  const s = run(sign(start()), "create", project);
  assert.throws(() => reserve(s, { role: "Cameo" }));
  let t = reserve(run(sign(start(), { Cameo: true }), "create", project), {
    role: "Cameo",
  });
  assert.throws(() => reserve(t));
  Object.assign(t.facilities, { soundstages: 2, crews: 2, postFacilities: 2 }); // parallel shoots need owned facilities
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
  let s = sign(start());
  const id = s.agreements[0].id;
  s = run(s, "exerciseDeal", { id });
  assert.equal(s.agreements[0].count, 9);
  assert.throws(() => run(s, "exerciseDeal", { id }));
  s = run(s, "amendDeal", { id, count: 10, end: 600, base: 1100 });
  assert.equal(commitment(s.agreements[0]), 17533);
  s = run(s, "endDeal", { id, method: "Terminate" });
  assert.equal(s.cash, 99950 - 4384);
  assert.throws(() => run(s, "endDeal", { id }));
  s = run(sign(start(), { end: 2 }), "advance", { weeks: 3 });
  assert.equal(s.agreements[0].status, "Expired");
  assert.equal(
    s.ledger.filter((x) => x[1].includes("Unused guarantee")).length,
    1,
  );
});
test("waived salary, signing and termination do not create phantom expenses", () => {
  let s = sign(start({ freeCast: true, accept: true, noPenalties: true }), {
    base: 1,
  });
  s = run(prep(s), "shoot", cast);
  assert.equal(payments(s, s.agreements[0]).paid, 0);
  s = run(run(s, "cancel"), "endDeal", { id: s.agreements[0].id });
  assert.equal(s.cash, 100000 - cultureAdjustedProductionCost(s, 230)); // rented stages & freelance crew, adjusted by Execution Discipline
});
test("counteroffer, rejection and future commencement", () => {
  let s = start({ mode: "Career" });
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
    () => run(prep(sign(start(), { start: 5 })), "shoot", cast),
    /dates/,
  );
});
test("seasonal weighting, holiday peaks, overlapping audiences and sandbox toggles", () => {
  const s = start(),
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
  let s = run(start(), "create", project);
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
  let s = start();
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
  const s = sign(start({ rivals: 4, accept: true }), { exclusive: true });
  scheduleRivals(s);
  assert.ok(s.people.some((p) => p.rivalDeal?.left));
  assert.ok(s.competition.every((f) => !f.crew.includes(32)));
});
test("franchise and character agreements follow linked roadmap dates and casting slots", () => {
  let s = run(start(), "brand", {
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
  let s = sign(start(), { person: 0, count: 1, options: 0 });
  s = sign(s, { person: 16, count: 1, options: 0, base: 2000 });
  s = run(s, "create", project);
  s = reserve(s, { slot: -1 });
  s = reserve(s, { slot: 0, deal: s.agreements[1].id });
  s = run(s, "sbSkip", { target: "Post" });
  assert.ok(s.agreements.every((a) => a.status === "Fulfilled"));
  s = run(s, "cancel");
  assert.ok(
    s.agreements.every((a) => a.status === "Fulfilled" && remaining(a) === 0),
  );
  assert.ok(
    s.films[0].contracts.every((t) => t.bonus === 0 && t.backend === 0),
  );
  s = sign(start(), { count: 1 });
  s = run(prep(s), "sbSkip", { target: "Post" });
  s = run(s, "exerciseDeal", { id: s.agreements[0].id });
  s = run(prep(s), "shoot", cast);
  assert.ok(
    s.ledger.some((x) => x[1].startsWith("Exercised option") && x[2] === -1100),
  );
});
test("two films can open together and compete without changing creative scores", () => {
  let s = start();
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

test("10-film exclusive director deal auto-binds on shoot, locks salary/terms, preserves exclusivity and completes at 10/10", () => {
  let s = sign(start({ rivals: 4, accept: true }), {
    person: 16,
    base: 1200,
    count: 10,
    options: 0,
    raise: 10,
    bonus: 50,
    backend: 3,
    exclusive: true,
    signing: 0,
    end: 520,
  });
  const dealId = s.agreements[0].id;
  assert.equal(s.people[16].exclusive, s.agreements[0].end);
  // Inflate market fee well above contracted salary
  s.people[16].fee = 8000;
  // Film 1 without manual reserveRole
  s = run(s, "create", { ...project, title: "Dir Film 1" });
  s = run(s, "sbSkip", { target: "Casting" });
  // quote() must be read-only and return negotiated salary
  const q1 = quote(s, {
    id: s.films[0].id,
    director: 16,
    lead: 32,
    support: 33,
    budget: 1500,
    weeks: 4,
    multi: true,
    exclusive: false,
    bonus: 0,
    backend: 0,
  });
  assert.equal(q1.fees[0], 1200);
  assert.equal(s.agreements[0].slots.length, 0);
  // Shoot with conflicting manual offer inputs — contract must win
  s = run(s, "shoot", {
    director: 16,
    lead: 32,
    support: 33,
    budget: 1500,
    weeks: 4,
    multi: true,
    exclusive: false,
    bonus: 0,
    backend: 0,
  });
  const dirContract = s.films[0].contracts.find((t) => t.id === 16);
  assert.equal(dirContract.deal, dealId);
  assert.equal(dirContract.appearance, 1);
  assert.equal(dirContract.price, 1200);
  assert.equal(dirContract.bonus, 50);
  assert.equal(dirContract.backend, 3);
  assert.equal(dirContract.exclusive, true);
  assert.equal(dirContract.multi, false);
  assert.equal(s.people[16].options, 0);
  assert.equal(remaining(s.agreements[0]), 9);
  assert.equal(s.people[16].exclusive, s.agreements[0].end);
  // Complete film 1 and verify rival exclusivity holds
  s = run(s, "advance", { weeks: 4 });
  assert.ok(s.agreements[0].slots[0].done);
  assert.equal(rivalBlocked(s, s.people[16]), true);
  scheduleRivals(s);
  assert.ok(s.competition.every((f) => !f.crew.includes(16)));
  // Complete remaining 9 films and verify compounded escalation (Film 2 = 1320, Film 3 = 1452) and fulfillment at 10/10
  const expectedFees = [];
  for (let n = 2; n <= 10; n++) {
    s = run(s, "create", { ...project, title: "Dir Film " + n });
    s = run(s, "sbSkip", { target: "Casting" });
    s = run(s, "shoot", {
      director: 16,
      lead: 32,
      support: 33,
      budget: 1500,
      weeks: 3,
    });
    expectedFees.push(s.films.at(-1).contracts.find((t) => t.id === 16).price);
    s = run(s, "advance", { weeks: 3 });
  }
  assert.equal(expectedFees[0], 1320);
  assert.equal(expectedFees[1], 1452);
  assert.equal(s.agreements[0].status, "Fulfilled");
  assert.equal(remaining(s.agreements[0]), 0);
  assert.equal(commitment(s.agreements[0]), 0);
  assert.equal(rivalBlocked(s, s.people[16]), false);
});

test("writer auto-bind, revision does not consume extra film, writer replacement and sequel casting auto-bind", () => {
  let s = sign(start({ accept: true }), {
    person: 0,
    base: 400,
    count: 5,
    options: 0,
    raise: 10,
    bonus: 25,
    backend: 2,
    exclusive: true,
    signing: 0,
  });
  s = sign(s, {
    person: 5,
    base: 450,
    count: 3,
    options: 0,
    raise: 5,
    signing: 0,
  });
  s = sign(s, {
    person: 32,
    base: 900,
    count: 4,
    options: 0,
    raise: 10,
    Lead: true,
    Supporting: true,
    signing: 0,
  });
  s = run(s, "create", { ...project, title: "Franchise 1" });
  // Direct write with bogus manual price 99999 — contract salary 400 must win
  s = run(s, "write", {
    writer: 0,
    price: 99999,
    weeks: 3,
    bonus: 0,
    backend: 0,
  });
  assert.equal(s.films[0].contracts[0].price, 400);
  assert.equal(s.films[0].contracts[0].deal, s.agreements[0].id);
  assert.equal(s.films[0].contracts[0].bonus, 25);
  assert.equal(s.films[0].contracts[0].backend, 2);
  assert.equal(s.films[0].contracts[0].exclusive, true);
  assert.equal(remaining(s.agreements[0]), 4);
  s = run(s, "advance", { weeks: 3 });
  assert.equal(s.films[0].stage, "Review");
  assert.ok(s.agreements[0].slots[0].done);
  // Revision with same contracted writer must NOT consume another film or double-charge
  const cashBeforeRev = s.cash;
  s = run(s, "write", { writer: 0, price: 50000, weeks: 2 });
  assert.equal(s.cash, cashBeforeRev);
  assert.equal(remaining(s.agreements[0]), 4);
  assert.equal(s.agreements[0].slots.length, 1);
  assert.equal(s.films[0].contracts.at(-1).revision, true);
  assert.equal(s.films[0].contracts.at(-1).backend, 0);
  s = run(s, "advance", { weeks: 2 });
  assert.ok(s.agreements[0].slots[0].done);
  // Replacing writer on Review with a different contracted writer consumes 1 on writer 1 and preserves writer 0
  s = run(s, "write", { writer: 5, price: 50000, weeks: 2 });
  assert.equal(remaining(s.agreements[0]), 4);
  assert.equal(remaining(s.agreements[1]), 2);
  assert.equal(s.films[0].contracts.at(-1).price, 450);
  assert.equal(s.films[0].contracts.at(-1).deal, s.agreements[1].id);
  // Sequel casting auto-binds contracted actor without manual reservation
  s = run(s, "advance", { weeks: 2 });
  s = run(s, "approve");
  s = run(s, "shoot", {
    director: 16,
    lead: 32,
    support: 33,
    budget: 1500,
    weeks: 3,
  });
  assert.equal(remaining(s.agreements[2]), 3);
  assert.equal(s.films[0].contracts.find((t) => t.id === 32).price, 900);
  s = run(s, "advance", { weeks: 3 });
  // Sequel production uses Film 2 compounded rate (990)
  s = run(s, "create", { ...project, title: "Franchise 2", kind: "Sequel" });
  s = run(s, "sbSkip", { target: "Casting" });
  s = run(s, "shoot", {
    director: 16,
    lead: 32,
    support: 33,
    budget: 1500,
    weeks: 3,
  });
  assert.equal(remaining(s.agreements[2]), 2);
  assert.equal(s.films[1].contracts.find((t) => t.id === 32).price, 990);
});

test("director replacement and emergency lead recast reconcile outgoing and incoming studio agreements", () => {
  let s = start({ accept: true });
  s.people[16].fee = 1200;
  s.people[21].fee = 1400;
  s.people[32].fee = 800;
  s.people[34].fee = 900;
  s = sign(s, {
    person: 16,
    base: 1100,
    count: 4,
    options: 0,
    raise: 10,
    bonus: 40,
    backend: 2,
    signing: 0,
  });
  s = sign(s, {
    person: 21,
    base: 1300,
    count: 3,
    options: 0,
    raise: 10,
    bonus: 30,
    backend: 3,
    exclusive: true,
    signing: 0,
  });
  s = sign(s, {
    person: 32,
    base: 750,
    count: 4,
    options: 0,
    raise: 10,
    Lead: true,
    bonus: 20,
    backend: 2,
    signing: 0,
  });
  s = sign(s, {
    person: 34,
    base: 850,
    count: 3,
    options: 0,
    raise: 10,
    Lead: true,
    bonus: 35,
    backend: 3,
    exclusive: true,
    signing: 0,
  });
  s = run(s, "create", project);
  s = run(s, "sbSkip", { target: "Casting" });
  s = run(s, "shoot", {
    director: 16,
    lead: 32,
    support: 33,
    budget: 1500,
    weeks: 6,
  });
  assert.equal(remaining(s.agreements[0]), 3);
  assert.equal(remaining(s.agreements[2]), 3);
  // Replace director 16 with contracted director 17
  s.people[21].fee = 9000;
  s = run(s, "replaceDirector", { director: 21, bonus: 0, backend: 0 });
  // Outgoing director 16 gets uncompleted slot restored; unpaid bonus/backend zeroed; paid fee preserved
  assert.equal(remaining(s.agreements[0]), 4);
  assert.equal(payments(s, s.agreements[0]).paid, 1100);
  const oldDir = s.films[0].contracts.find((t) => t.id === 16);
  assert.equal(oldDir.bonus, 0);
  assert.equal(oldDir.backend, 0);
  // Incoming director 17 auto-binds to their contract at 1300
  assert.equal(remaining(s.agreements[1]), 2);
  const newDir = s.films[0].contracts.find((t) => t.id === 21);
  assert.equal(newDir.deal, s.agreements[1].id);
  assert.equal(newDir.price, 1300);
  assert.equal(newDir.bonus, 30);
  assert.equal(newDir.backend, 3);
  assert.equal(newDir.exclusive, true);
  // Trigger lead exit event and recast with contracted actor 34
  s.films[0].event = { text: "Lead threatens to walk", price: 500 };
  s.people[34].fee = 9000;
  s = run(s, "resolve", { choice: "replace", actor: 34 });
  assert.equal(remaining(s.agreements[2]), 4);
  assert.equal(payments(s, s.agreements[2]).paid, 750);
  assert.equal(remaining(s.agreements[3]), 2);
  const newLead = s.films[0].contracts.find((t) => t.id === 34);
  assert.equal(newLead.deal, s.agreements[3].id);
  assert.equal(newLead.price, 850);
  assert.equal(newLead.bonus, 35);
  assert.equal(newLead.backend, 3);
  assert.equal(newLead.exclusive, true);
});

test("compounding salary schedule, safe-integer overflow guard, nonexclusive rival eligibility, and idempotent save repair", () => {
  // 1. Compounded schedule verification
  const sched = salarySchedule({ base: 1000, raise: 10, count: 5, slots: [] });
  assert.deepEqual(
    sched.map((r) => r.salary),
    [1000, 1100, 1210, 1331, 1464],
  );
  // Overflow guard for extreme Sandbox values
  assert.equal(
    salary({ base: 1e6, raise: 100, count: 200, slots: [] }, 200),
    Number.MAX_SAFE_INTEGER,
  );
  // 2. Nonexclusive future reservation must not block rivals
  let s = sign(start({ rivals: 4, accept: true }), {
    person: 32,
    exclusive: false,
    priority: false,
    Lead: true,
  });
  s = run(s, "create", project);
  s = reserve(s);
  assert.equal(rivalBlocked(s, s.people[32]), false);
  // 3. Existing save repair: broken unlinked film contract under active agreement
  let broken = sign(start({ accept: true }), {
    person: 16,
    base: 1200,
    count: 10,
    options: 0,
    raise: 10,
    bonus: 40,
    backend: 2,
    exclusive: true,
    signing: 0,
  });
  delete broken.people[16].exclusive;
  broken = run(broken, "create", project);
  broken = run(broken, "sbSkip", { target: "Casting" });
  // Simulate pre-fix save where director 16 was hired onto film 0 without deal link or slot
  broken.films[0].cast = [16, 32, 33];
  broken.films[0].stage = "Post";
  broken.films[0].contracts.push({
    id: 16,
    price: 1500,
    multi: false,
    week: broken.week,
    bonus: 0,
    backend: 0,
    box: 0,
  });
  const cashBefore = broken.cash;
  const ledgerBefore = structuredClone(broken.ledger);
  migrate(broken);
  migrate(broken); // idempotent
  assert.equal(broken.cash, cashBefore);
  assert.deepEqual(broken.ledger, ledgerBefore);
  assert.equal(broken.agreements[0].slots.length, 1);
  assert.equal(broken.agreements[0].slots[0].done, true);
  assert.equal(broken.agreements[0].slots[0].price, 1500);
  assert.equal(remaining(broken.agreements[0]), 9);
  assert.equal(broken.films[0].contracts.at(-1).deal, broken.agreements[0].id);
  assert.equal(broken.films[0].contracts.at(-1).exclusive, true);
  assert.equal(broken.films[0].contracts.at(-1).bonus, 40);
  assert.equal(broken.films[0].contracts.at(-1).backend, 2);
  assert.equal(broken.people[16].exclusive, broken.agreements[0].end);
  // 4. inspectDeal explains why an ineligible agreement doesn't apply
  const futureDeal = sign(start({ accept: true }), {
    person: 32,
    start: 20,
    end: 100,
  });
  const info = inspectDeal(futureDeal, null, futureDeal.people[32], 1);
  assert.equal(info.match, null);
  assert.match(info.reason, /Agreement starts/);
});
