import { save, load } from "../work/studio-empire/saves.js";
import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { agenda, migrate } from "../work/studio-empire/calendar.js";
import { command } from "../work/studio-empire/engine.js";
const start = () =>
  create(
    { studio: "Mint", producer: "June", year: 1990, cash: 200000, level: 1 },
    42,
  );
test("old slots migrate without consuming the seed or dropping history", () => {
  const s = start();
  s.version = 1;
  delete s.archive;
  const old = structuredClone(s);
  migrate(s);
  assert.deepEqual(s.ledger, old.ledger);
  assert.equal(s.seed, old.seed);
  assert.equal(s.version, 2);
  assert.equal(agenda(s).filter((x) => x.type === "Festival").length, 18);
});
function sample() {
  const s = start();
  s.films.push({
    id: ++s.seq,
    title: "Frost",
    stage: "Marketing",
    cast: [16, 32, 33],
    writer: 0,
    script: 90,
    genre: "Drama",
    budget: 1500,
    quality: 95,
    chemistry: 3,
    weekly: [],
    dom: 0,
    int: 0,
    revenue: 0,
    cost: 0,
    brands: [],
    contracts: [],
    history: [],
  });
  return s;
}
const act = (s, a, d = {}) => command(s, a, { id: s.films[0]?.id, ...d });
function until(s, w) {
  while (s.week < w)
    s = act(s, "advance", { weeks: Math.min(104, w - s.week) });
  return s;
}
test("spots precede opening and exclusive licenses block conflicts", () => {
  let s = act(sample(), "market", { wait: 4, ads: 100, strategy: "Wide" });
  s = act(s, "spot", {
    kind: "Official trailer",
    cost: 200,
    before: 2,
    target: "Adults",
  });
  s = until(s, 3);
  assert.ok(s.films[0].buzz);
  s = until(s, 40);
  s = act(s, "accept", { index: 0 });
  assert.ok(!s.films[0].offers.some((o) => o.channel.includes("streaming")));
  assert.throws(() => act(s, "license"));
});
test("festival sale, acquisition, release and recurring awards", () => {
  let s = until(act(sample(), "submit", { fest: 0 }), 3);
  assert.ok(s.films[0].reviews.length);
  s = act(s, "acquire", { id: s.markets.find((m) => !m.sold).id, rights: "Ownership" });
  assert.equal(s.films[1].stage, "Marketing");
  s = until(act(s, "market", { wait: 1, ads: 100, strategy: "Limited" }), 5);
  s = act(s, "consider", { cost: 500 });
  s = until(s, 115);
  assert.equal(s.ceremonies.length, 12);
  assert.ok(s.films[0].awards.length);
  s = act(s, "reveal", { id: 0 });
  assert.equal(s.ceremonies[0].visible, 1);
});
test("public roadmaps, continuity conflicts and conventions", () => {
  let s = act(sample(), "brand", {
    title: "F",
    description: "Snow",
    characters: "Lead",
    canon: "One",
  });
  s = act(s, "plan", {
    brand: 0,
    title: "Snow",
    group: "Phase",
    arc: "Ice",
    kind: "Original",
    wait: 30,
  });
  const id = s.plans[0].id;
  s = act(s, "link", { id, film: s.films[0].id });
  s = act(s, "character", { brand: 0, title: "Gina", description: "Lead" });
  s = act(s, "part", {
    id: s.characters[0].id,
    slot: 1,
    plan: id,
    role: "Lead",
  });
  s = act(s, "canon", {
    id: s.characters[0].id,
    status: "Dead",
    text: "Avalanche",
  });
  s = until(s, 14);
  s = act(s, "present", { ["p" + id]: true, a0: true });
  assert.ok(s.plans[0].public);
  assert.equal(s.characters[0].parts[0].actor, 32);
  assert.throws(() => act(s, "present", { ["p" + id]: true, a0: true }));
});
test("performance and backend paid once from a common profit pool", () => {
  let s = sample();
  s.films[0].contracts = [{ id: 32, bonus: 5, backend: 5 }];
  s = until(act(s, "market", { wait: 1, ads: 0, strategy: "Streaming" }), 3);
  assert.equal(s.ledger.filter((x) => x[1].startsWith("Backend")).length, 1);
  assert.ok(s.people[32].loyalty);
});
test("twenty seasons retain records and can resume", () => {
  let s = start();
  for (let i = 0; i < 20; i++) {
    // Advance complete years while still observing intermediate stops.
    s = until(s, (i + 1) * 52);
  }
  assert.equal(s.ceremonies.length, 115);
  assert.ok(s.milestones.length > 10);
  assert.ok(s.competition.some((x) => x.licenseRevenue));
  const slots = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => slots.get(k), setItem: (k, v) => slots.set(k, v) },
  });
  s.studio = "星 🎬";
  for (let i = 0; i < 4; i++) save(i, s);
  assert.equal(JSON.stringify(load(3)), JSON.stringify(s));
  assert.ok(
    [...slots.values()].reduce((n, x) => n + x.length * 2, 0) < 5 * 1024 * 1024,
  );
  console.log("20 years, JSON bytes", JSON.stringify(s).length);
});
test("creative control, exclusivity and the ledger survive concurrent rival bookings", () => {
  let s = start();
  s = act(s, "buy", { id: s.market[0].id });
  s = act(s, "approve");
  s = act(s, "shoot", {
    director: 16,
    lead: 32,
    support: 33,
    control: true,
    exclusive: true,
    backend: 3,
    bonus: 15,
    box: 25,
    budget: 1700,
    weeks: 5,
  });
  s = act(s, "advance", { weeks: 4 });
  assert.throws(() => act(s, "resolve", { choice: "cut" }), /Creative control/);
  s = act(s, "resolve", { choice: "delay" });
  s = until(s, 30);
  assert.ok(
    s.competition.every((x) => !x.crew.some((id) => [16, 32, 33].includes(id))),
  );
  assert.equal(
    s.cash,
    s.ledger.reduce((n, x) => n + x[2], 0),
  );
  assert.equal(s.films[0].contracts[0].backend, 3);
});
test("distribution-only rights remit every week and exclude ownership privileges", () => {
  let s = until(start(), 3);
  s = act(s, "acquire", { id: s.markets.find((m) => !m.sold).id, rights: "Distribution" });
  s = act(s, "brand", {
    title: "House",
    description: "Stories",
    characters: "Jo",
    canon: "Linear",
  });
  assert.throws(() => act(s, "attach", { brand: 0 }));
  s = until(act(s, "market", { strategy: "Wide", wait: 1, ads: 100 }), 4);
  assert.equal(s.films[0].remitted, Math.round(s.films[0].revenue / 2));
  s = until(s, 40);
  assert.ok(s.films[0].offers.every((o) => o.channel.startsWith("Digital")));
  assert.equal(
    s.films[0].revenue - s.films[0].cost,
    s.ledger
      .filter((x) => x[3] === s.films[0].id)
      .reduce((n, x) => n + x[2], 0),
  );
});

import {
  conventionSeason,
  conventionQuote,
} from "../work/studio-empire/studio.js";
test("convention drafts preserve cash and validate readiness at showtime", () => {
  let s = command(start(), "plan", {
    brand: "",
    title: "Snow",
    group: "Phase",
    arc: "Ice",
    kind: "Original",
    wait: 30,
  });
  const d = { eventWeek: 14, ["p" + s.plans[0].id]: true, a0: true, a7: true };
  const cash = s.cash;
  s = command(s, "saveConvention", d);
  assert.equal(s.cash, cash);
  assert.deepEqual(s.conventionDrafts[14].acts, ["Roadmap", "Artwork"]);
  assert.equal(conventionQuote(s, 14, d).cost, 140);
  assert.throws(() => command(s, "present", d));
  s = until(s, 14);
  assert.equal(conventionSeason(s)[0].week, s.week);
  assert.throws(() => command(s, "present", { ...d, a5: true }), /photography/);
  const before = s.cash;
  s = command(s, "present", d);
  assert.equal(s.cash, before - 140);
  assert.ok(conventionSeason(s)[0].done);
  assert.ok(!s.conventionDrafts[14]);
  assert.throws(() => command(s, "present", d));
  s.week = 41;
  assert.equal(conventionSeason(s)[0].week, 66);
});
