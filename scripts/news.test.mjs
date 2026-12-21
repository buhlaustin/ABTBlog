import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  weeklyCoverage,
  awardStory,
  festivalStory,
} from "../work/studio-empire/coverage.js";
import {
  edition,
  publish,
  normalize,
  similar,
} from "../work/studio-empire/editor.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { track } from "../work/studio-empire/legacy.js";
import { save, load } from "../work/studio-empire/saves.js";

const start = (opts = {}) =>
  create(
    {
      studio: "Silver",
      producer: "Jo",
      year: 2026,
      cash: 200000,
      level: 1,
      mode: "Sandbox",
      rivals: 0,
      ...opts,
    },
    42,
  );
const advance = (s, n) => command(s, "advance", { weeks: n });
function until(s, end, step = 103) {
  while (s.week < end) s = advance(s, Math.min(step, end - s.week));
  return s;
}
function fixture(s, props = {}) {
  const f = {
    title: "Tide",
    id: ++s.seq,
    genre: "Drama",
    cast: [16, 32, 33],
    writer: 0,
    brands: [],
    release: s.week,
    weekly: [{ total: 10000 }],
    dom: 4000,
    int: 6000,
    budget: 2000,
    cost: 3000,
    revenue: 4500,
    stage: "In theaters",
    ...props,
  };
  s.films.push(f);
  return f;
}
test("quiet editions are empty and disclose no private projects or negotiations", () => {
  let s = command(start(), "create", {
    title: "Private",
    genre: "Horror",
    premise: "Hidden",
    budget: 2000,
  });
  s = command(s, "planDate", { id: s.films[0].id, wait: 520 });
  s = command(s, "proposeDeal", {
    person: 32,
    count: 8,
    base: 1,
    end: 520,
    Lead: true,
  });
  s = command(s, "submitDeal", { id: s.agreements[0].id });
  assert.equal(s.agreements[0].status, "Rejected");
  s = advance(s, 2);
  assert.deepEqual(s.press.items, []);
  assert.deepEqual(edition(s, 1), []);
});
test("signed deals break immediately without leaking fees and link to extensions", () => {
  let s = command(start({ accept: true }), "proposeDeal", {
    count: 8,
    person: 32,
    end: 520,
    Lead: true,
    base: 2345,
    signing: 9876,
  });
  const id = s.agreements[0].id;
  assert.equal(s.press.items.length, 0);
  s = command(s, "submitDeal", { id });
  const first = edition(s, 0)[0];
  assert.ok(first.breaking && first.body.length >= 2);
  assert.doesNotMatch(first.body.join(" "), /2345|9876/);
  s = command(advance(s, 1), "amendDeal", {
    id,
    base: 2500,
    end: 600,
    count: 10,
  });
  assert.ok(edition(s, 1)[0].related.includes(first.id));
  assert.deepEqual(edition(s, 0), [first]);
});
test("announced crossover becomes public once, followed by a dated change", () => {
  let s = command(start(), "plan", {
    title: "Night Train",
    brand: "",
    group: "Phase",
    arc: "Hidden things",
    kind: "Crossover",
    wait: 70,
  });
  const id = s.plans[0].id;
  assert.equal(s.press.items.length, 0);
  s = command(s, "announce", { id });
  assert.equal(edition(s, 0)[0].breaking, true);
  s = command(s, "revisePlan", { id, wait: 70 });
  assert.equal(s.press.items.length, 1);
  s = command(advance(s, 1), "revisePlan", { id, wait: 90 });
  assert.equal(s.press.items[1].related[0], 1);
});
test("source keys, near matches, entity cooldowns, lead ranking and grammar rotation", () => {
  const s = start(),
    event = {
      section: "Business",
      source: "one",
      angle: "test",
      refs: ["f1"],
      score: 52,
      heads: ["Tide makes its first big sale", "First big sale for Tide"],
      body: ["A deal closed."],
    };
  const first = publish(s, event);
  assert.ok(first);
  assert.equal(publish(s, { ...event, heads: ["Another version"] }), undefined);
  assert.equal(
    publish(s, { ...event, source: "two", heads: ["New terms"] }),
    undefined,
  );
  assert.ok(
    similar(
      normalize("TIDE makes its first big sale!"),
      normalize("Tide makes its first big sale today"),
    ),
  );
  const second = publish(s, {
    ...event,
    source: "three",
    refs: ["f2"],
    score: 96,
    heads: ["Long Winter breaks through", "A new season for Long Winter"],
  });
  assert.notEqual(first.template, second.template);
  assert.equal(edition(s, 0)[0].id, second.id);
  const near = publish(s, {
    ...event,
    angle: "other",
    source: "four",
    heads: [first.headline + " today"],
  });
  assert.equal(near, undefined);
});
test("equal box office can mean a low-budget hit or a studio loss", () => {
  function close(cost) {
    const s = start();
    s.week = 1;
    fixture(s, {
      release: 0,
      stage: "Library",
      weekly: [{ total: 199000 }, { total: 1000 }],
      dom: 85000,
      int: 115000,
      revenue: 90000,
      cost,
      budget: cost,
    });
    weeklyCoverage(s);
    return s.press.items[0];
  }
  const hit = close(5000),
    loss = close(250000);
  assert.equal(hit.angle, "independent");
  assert.equal(loss.angle, "loss");
  assert.match(loss.body.join(" "), /\$90,000,000 in receipts/);
  assert.match(loss.body.join(" "), /loss of \$160,000,000/);
});
test("directed milestones and a historical record persist once per event after reload", () => {
  const s = start();
  track(s);
  const f = fixture(s, {
    manual: true,
    dom: 500000,
    int: 500000,
    weekly: [{ total: 1000000 }],
  });
  track(s);
  weeklyCoverage(s);
  assert.equal(s.press.items[0].angle, "milestone");
  s.week++;
  f.weekly.push({ total: 2000000 });
  f.int += 2000000;
  track(s);
  weeklyCoverage(s);
  const lead = edition(s, 1)[0];
  assert.ok(lead.manual && lead.breaking);
  assert.match(lead.body.join(" "), /Avatar/);
  assert.deepEqual(lead.related, [1]);
  const store = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) },
  });
  f.history = [];
  f.contracts = [];
  save(4, s);
  const restored = load(4);
  weeklyCoverage(restored);
  assert.deepEqual(restored.press, s.press);
});
test("award shortlists never reveal a later winner, festival prizes and results link back", () => {
  const s = start(),
    a = fixture(s),
    b = fixture(s, { title: "Secret Winner" });
  festivalStory(s, a, "Sundance Film Festival", true, 95);
  const c = {
    label: "Academy Awards",
    index: 5,
    week: 1,
    categories: [{ cat: "Best Picture", nominees: [a.id, b.id], winner: b.id }],
  };
  awardStory(s, c, false, () => null);
  const copy = structuredClone(s.press.items);
  c.categories[0].winner = a.id;
  const alt = start();
  fixture(alt);
  fixture(alt, { title: "Secret Winner" });
  festivalStory(alt, a, "Sundance Film Festival", true, 95);
  awardStory(alt, c, false, () => null);
  assert.deepEqual(alt.press.items, copy);
  s.week++;
  awardStory(s, c, true, () => null);
  assert.equal(edition(s, 1)[0].angle, "results");
  assert.equal(edition(s, 1)[0].related[0], 2);
});
test("legacy public wire conversion is dated, private records remain private", () => {
  const s = start();
  delete s.press;
  fixture(s);
  s.week = 65;
  s.archive = [
    { week: 0, text: "Tide opens to $10000k worldwide" },
    { week: 2, text: "Private offer" },
  ];
  migrate(s);
  migrate(s);
  assert.equal(s.press.items.length, 1);
  assert.equal(s.press.items[0].year, 2026);
  assert.equal(s.archive.length, 2);
});
test("accelerated play produces the same editions as single-week commands", () => {
  const fast = until(start({ rivals: 4 }), 60),
    slow = until(start({ rivals: 4 }), 60, 1);
  assert.equal(fast.seed, slow.seed);
  assert.deepEqual(fast.press, slow.press);
  assert.ok(fast.press.items.some((x) => x.refs.includes("s0")));
});
test("ten years of coverage have diverse headlines, repeatable sources and analysis", () => {
  const s = until(
    create(
      { studio: "Silver", producer: "Jo", year: 2026, cash: 200000, level: 1 },
      42,
    ),
    520,
  );
  const { items } = s.press;
  const repeated = items.filter(
    (x, i) => x.template === items[i - 1]?.template,
  ).length;
  assert.equal(
    new Set(items.map((x) => normalize(x.headline))).size,
    items.length,
  );
  assert.equal(new Set(items.map((x) => x.source)).size, items.length);
  assert.ok(repeated < items.length * 0.04);
  assert.ok(items.some((x) => x.angle === "year"));
  assert.ok(items.some((x) => x.angle === "series"));
  assert.ok(items.some((x) => x.angle === "results"));
  assert.ok(items.every((x) => x.related.every((id) => id < x.id)));
  console.log(
    "Ten seasons",
    items.length,
    "articles,",
    repeated,
    "adjacent template repeats,",
    JSON.stringify(s.press).length,
    "characters",
  );
  for (const kind of [
    "deal",
    "record",
    "year",
    "results",
    "world",
    "race",
    "series",
    "convention",
  ])
    console.log(items.find((x) => x.angle === kind)?.headline);
});
test("a historical top-ten pass earns its own follow-up without overwriting earlier reports", () => {
  const s = start();
  track(s);
  const f = fixture(s, {
    weekly: [{ total: 1500000 }],
    dom: 500000,
    int: 1000000,
  });
  track(s);
  weeklyCoverage(s);
  const original = structuredClone(s.press.items[0]);
  s.week++;
  f.int += 250000;
  f.weekly.push({ total: 250000 });
  track(s);
  weeklyCoverage(s);
  assert.equal(edition(s, 1)[0].angle, "benchmark");
  assert.deepEqual(s.press.items[0], original);
  assert.ok(Object.isFrozen(s.press.items[0].body));
});
test("Hidden Water's $12.568m debut cannot trigger a worldwide opening record", () => {
  for (const opening of [12568, 120000]) {
    const s = start();
    s.press.opening = 12000;
    fixture(s, {
      title: "Hidden Water",
      weekly: [{ total: opening }],
      dom: opening,
      int: 0,
    });
    weeklyCoverage(s);
    const row = s.press.items.find((x) => x.angle === "record");
    assert.equal(Boolean(row), opening >= 100000);
    if (row) assert.match(row.headline, /simulat/);
  }
});
test("old opening headlines load with scope and without breaking alerts", () => {
  const s = start({ mode: "Career" });
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) },
  });
  publish(s, {
    source: "opening/old",
    section: "Box Office",
    angle: "record",
    score: 96,
    heads: ["“Hidden Water” sets a worldwide opening record at $12,568,000"],
    refs: ["s-1"],
    body: ["Previous first week."],
  });
  save(0, s);
  const restored = load(0),
    row = restored.press.items[0];
  assert.match(row.headline, /simulation/);
  assert.doesNotMatch(row.headline, /worldwide opening record/);
  assert.equal(row.breaking, false);
  save(0, restored);
  assert.deepEqual(load(0).press, restored.press);
});
