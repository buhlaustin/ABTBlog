import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, free, scheduleRivals } from "../work/studio-empire/engine.js";
import { board, track } from "../work/studio-empire/legacy.js";
const start = (options = {}, seed = 42) =>
  create(
    {
      studio: "Signal",
      producer: "Lee",
      year: 2026,
      cash: 300000,
      level: 1,
      ...options,
    },
    seed,
  );

function produce(seed) {
  let s = start({}, seed);
  scheduleRivals(s);
  const act = (a, d = {}) => (s = command(s, a, { id: s.films[0]?.id, ...d }));
  // Megastar quotes ($30M-$60M) exceed what this scenario's cash leaves after
  // its $110M shoot and $60M campaign, so hire the strongest talent under $12M
  // (established stars on the recalibrated star-fee curve).
  const best = (role) =>
    s.people
      .filter((p) => p.role === role && free(s, p) && p.fee <= 12000)
      .sort((a, b) => b.skill + b.pop - a.skill - a.pop);
  const next = () => act("advance", { weeks: 104 });
  const writer = best("Writer")[0];
  act("create", {
    title: "Blue Horizon",
    genre: writer.genre,
    premise: "An ocean expedition",
    budget: 5000,
  });
  act("write", { writer: writer.id, price: writer.fee, weeks: 14 });
  next();
  act("approve");
  const [a, b] = best("Actor");
  act("shoot", {
    director: best("Director")[0].id,
    lead: a.id,
    support: b.id,
    budget: 110000,
    weeks: 12,
  });
  next();
  if (s.films[0].event) {
    act("resolve", { choice: "pay" });
    next();
  }
  act("post", {
    editing: 1000,
    sound: 1000,
    testing: 1000,
    effects: 1000,
    reshoots: 0,
  });
  next();
  act("distNegotiate", {
    kind: "third-party",
    distributor: "universal-pictures",
    guaranteedFilms: 1,
    domestic: true,
    international: true,
  });
  const agreement = s.distribution.agreements.find((a) => a.status === "Active");
  act("market", {
    strategy: "Wide",
    ads: 60000,
    wait: Math.max(12, 46 - s.week),
    agreementId: agreement ? String(agreement.id) : "",
  });
  while (s.week < 80) act("advance", { weeks: 80 - s.week });
  return s;
}
test("Career can beat Avatar through normal production and keep playing", () => {
  // Seed 21 still beats Avatar after festival buyers shifted from a fixed Disney pickup.
  const s = produce(21);
  assert.equal(board(s)[0].title, "Blue Horizon");
  assert.ok(s.legacy.wins["World record"] < s.week);
  assert.equal(s.legacy.history[0].title, "Avatar");
  assert.equal(s.legacy.history.at(-1).title, "Blue Horizon");
  // Seed 7 now clears Avatar after the actor-pool expansion; seed 8 still leaves Avatar on top.
  assert.equal(board(produce(8))[0].title, "Avatar");
});
test("historical releases, foundation, fictional and old saves", () => {
  const s = start({ year: 2009 });
  delete s.timeline;
  assert.equal(board(s)[0].title, "Titanic");
  // In historical mode, pre-start archive stops at 2008 (Titanic #1), while 2009+ films
  // enter as live scheduled releases via scheduleRivals() instead of passive Jan 1 injection.
  s.timeline = "historical";
  assert.equal(board(s)[0].title, "Titanic");
  assert.ok(!board(s).some((x) => x.title === "Avengers: Endgame"));
  scheduleRivals(s);
  assert.ok(s.competition.some((x) => x.historicalLive && x.title === "Avatar"), "Avatar scheduled live in 2009");
  s.timeline = "fictional";
  assert.deepEqual(board(s), []);
  const rows = board(start());
  assert.equal(rows.length, 838);
  assert.equal(new Set(rows.map((x) => x.title + x.year)).size, 838);
  assert.ok(rows.every((x) => x.gross >= x.dom && x.dom >= 0));
});
test("top ten achievements survive a rival passing the studio", () => {
  const s = start();
  s.films = Array.from({ length: 10 }, (_, i) => ({
    id: i + 1,
    title: "Film " + i,
    release: 0,
    dom: 3000000 + i,
    int: 0,
    weekly: [{}],
    brands: [1],
  }));
  track(s);
  assert.equal(s.legacy.wins["10 in the top 10"], 0);
  assert.equal(s.legacy.wins["$10B franchise"], 0);
  s.week++;
  s.competition.push({ ...s.films[0], company: 0, id: -1, int: 500000 });
  track(s);
  assert.equal(s.legacy.history.at(-1).origin, "Rivals");
  assert.equal(s.legacy.wins["10 in the top 10"], 0);
});
test("custom benchmarks require Sandbox and valid receipts", () => {
  const data = { title: "Summit", year: 2026, gross: 3200000, dom: 1000000 };
  assert.throws(() => command(start(), "sbBenchmark", data));
  const s = start({ mode: "Sandbox" });
  assert.throws(() => command(s, "sbBenchmark", { ...data, dom: 4000000 }));
  const updated = command(s, "sbBenchmark", data);
  const international = board(updated, "International");
  assert.equal(international[0].title, "Ne Zha 2");
  assert.equal(international[1].value, 2200000);
  assert.equal(board(updated)[0].origin, "Custom");
});
test("a century passes without an end date", () => {
  let s = start({
    mode: "Sandbox",
    rivals: 0,
    unlimited: true,
    noRetire: true,
  });
  while (s.week < 5201)
    s = command(s, "advance", { weeks: Math.min(103, 5201 - s.week) });
  assert.equal(s.legacy.wins["100 years in business"], 5200);
  assert.equal(s.week, 5201);
});

test("July 2026 archive preserves saved identities and calendar boundaries", () => {
  const s2025 = start({ year: 2025, timeline: "foundation" });
  const find25 = (title) => board(s2025).find((x) => x.title === title);
  assert.equal(find25("Inside Out 2").gross, 1698864);
  assert.equal(find25("Ne Zha 2"), undefined);

  const s2026 = start({ year: 2026, timeline: "foundation" });
  const find26 = (title) => board(s2026).find((x) => x.title === title);
  assert.equal(find26("Ne Zha 2").gross, 2267446);
  assert.equal(find26("Toy Story 5"), undefined);

  const s2027 = start({ year: 2027, timeline: "foundation" });
  const find = (title) => board(s2027).find((x) => x.title === title);
  const rows = board(s2027);
  assert.equal(rows.length, 860);
  assert.equal(new Set(rows.map((x) => x.title + x.year)).size, 860);
  assert.equal(find("Toy Story 5").gross, 1032404);
  assert.equal(find("Toy Story 5").dom, 457196);
  assert.equal(find("The Odyssey").gross, 652000);
  assert.equal(find("Michael").reported, "May 2026");
  assert.equal(find("Titanic").id, "history3");
  assert.deepEqual(board(s2027, "Worldwide", 10), rows.slice(0, 10));
  assert.ok(
    rows.every(
      (x, i) =>
        x.year <= 2026 &&
        x.dom >= 0 &&
        x.dom <= x.gross &&
        (!i || rows[i - 1].gross >= x.gross),
    ),
  );
});
