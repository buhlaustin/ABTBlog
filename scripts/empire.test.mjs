import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { summary, eligibility } from "../work/studio-empire/network.js";
import { blocked } from "../work/studio-empire/commerce.js";
import { save, load } from "../work/studio-empire/saves.js";
const launch = {
  title: "Signal Play",
  price: 10,
  wait: 1,
  territories: 1,
  marketing: 0,
  content: 0,
};
function game(opts = {}) {
  let s = create(
    {
      studio: "Signal",
      producer: "Kim",
      cash: 1000000,
      year: 2026,
      level: 1,
      mode: "Sandbox",
      openStreaming: true,
      available: true,
      noIncident: true,
      ...opts,
    },
    42,
  );
  const act = (a, d = {}) =>
    (s = command(s, a, { id: s.films.at(-1)?.id, ...d }));
  const wait = (n) => {
    const end = s.week + n;
    while (s.week < end) {
      assert.ok(!s.bankrupt);
      act("advance", { weeks: Math.min(103, end - s.week) });
    }
  };
  const buy = () => act("buy", { id: s.market[0].id });
  return { act, wait, buy, state: () => s };
}
test("rights lapse, prohibit new use and allow character sharing only", () => {
  const { act, state, wait } = game({ noStudios: true });
  act("secure", { id: 0, term: "Option" });
  const film = {
    title: "Adaptation",
    premise: "A journey",
    genre: "Drama",
    budget: 300,
    brand: 0,
  };
  act("create", film);
  act("character", { title: "Stranger", brand: 0, description: "Other" });
  wait(52);
  assert.throws(() => act("create", film), /rights/);
  act("secure", { id: 0, term: "Sharing" });
  assert.throws(() => act("create", film), /rights/);
  act("plan", {
    title: "Team",
    kind: "Crossover",
    group: "Series",
    brand: "",
    arc: "Team",
    wait: 10,
  });
  const cast = (id) =>
    act("part", { id, plan: state().plans[0].id, role: "Hero", slot: 1 });
  cast(state().characters[0].id);
  assert.throws(() => cast(state().characters[1].id), /rights/);
  assert.ok(state().press.items.some((x) => x.angle === "rights"));
});
test("launch gates, subscription accounting, losses, migration and immutable annual reports", () => {
  const career = game({ mode: "Career", cash: 100000 });
  assert.throws(() => career.act("launch", launch));
  assert.throws(() => career.act("directExec", { role: "Finance" }));
  const { act, state, wait } = game();
  act("launch", launch);
  act("directStream", { subs: 100001, price: 10, base: 5000, fixed: "Yes" });
  act("goal", { metric: "Revenue", target: 12000 });
  wait(52);
  const s = state(),
    r = s.empire.reports[0];
  assert.equal(summary(s).ARR, 12000.12);
  assert.equal(r.values.Subscriptions, 12000);
  assert.ok(r.values["Platform net"] < 0);
  assert.equal(r.goals.Revenue, 12000);
  assert.equal(
    s.cash,
    s.ledger.reduce((v, x) => v + x[2], 0),
  );
  assert.ok(s.empire.networks[0].originals);
  const snap = structuredClone(r);
  wait(104);
  assert.deepEqual(state().empire.reports[0], snap);
  assert.equal(state().empire.reports.length, 3);
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    value: {
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => data.set(k, v),
    },
  });
  save(4, state());
  assert.deepEqual(
    load(4).empire.reports,
    JSON.parse(JSON.stringify(state().empire.reports)),
  );
  const old = structuredClone(s);
  delete old.empire;
  assert.deepEqual(migrate(old).empire.reports, []);
  assert.deepEqual(old.ledger, s.ledger);
});
test("executive bonus and salary expire exactly once", () => {
  const { act, state, wait } = game();
  act("appoint", { id: 0, years: 1 });
  const x = state().empire.staff[0];
  wait(53);
  assert.equal(
    state()
      .ledger.filter((r) => r[1] === "Executive · Finance")
      .reduce((v, r) => v - r[2], 0),
    x.salary,
  );
  assert.ok(
    state().ledger.find((r) => r[1] === "Overhead & interest")[2] > -15,
  );
  assert.equal(state().empire.staff[0].end, 0);
});
test("originals use the production pipeline, respect windows and never receive box office", () => {
  const { act, state, wait, buy } = game();
  act("launch", { ...launch, marketing: 100 });
  act("secure", { id: 0, term: "Royalty" });
  const film = () => state().films.at(-1);
  for (const format of ["Film", "Series"]) {
    buy();
    act("attach", { brand: 0 });
    act("format", { format });
    act("approve");
    act("shoot", {
      director: 1,
      lead: 2,
      support: 3,
      budget: 500,
      episodes: 4,
      weeks: 3,
      cadence: "Weekly",
    });
    const cost = film().cost;
    act("cutChoice", { authority: "Studio" });
    assert.ok(film().cost > cost);
    wait(4);
    act("post", {
      effects: 0,
      editing: 100,
      reshoots: 0,
      testing: 0,
      sound: 20,
    });
    wait(4);
    assert.throws(() => act("market", { strategy: "Wide", ads: 100, wait: 1 }));
    act("market", { strategy: "Streaming", ads: 100, wait: 1 });
    wait(2);
    assert.equal(film().weekly.length, 0);
    assert.equal(film().revenue, 0);
    assert.ok(blocked(state(), film(), "Exclusive streaming"));
    assert.ok(
      state().empire.service.adds > 0 && state().empire.service.drops > 0,
    );
  }
  assert.equal(film().budget, 2000);
  assert.equal(eligibility(state()).features, 1);
  act("renew");
  assert.equal(film().season, 2);
  assert.deepEqual(film().brands, [0]);
});
test("third-party exclusive windows survive launch and prevent conflicting additions", () => {
  const { act, state, buy } = game();
  buy();
  const f = state().films[0];
  Object.assign(f, {
    stage: "Library",
    deals: [{ channel: "Exclusive streaming", exclusive: true, end: 52 }],
  });
  act("launch", { ...launch, initial: "All" });
  assert.equal(state().films[0].onAir, undefined);
  assert.throws(() => act("window", { wait: 3 }));
  act("window", { wait: 52 });
  assert.equal(state().films[0].onAir, 52);
});
test("no cash from paper franchises or repeated rights sales", () => {
  const { act, state } = game();
  act("brand", {
    title: "Blank",
    description: "Paper",
    characters: "Sam",
    canon: "Modern",
  });
  assert.throws(() => act("sellBrand", { id: 0 }));
  const cash = state().cash;
  act("bargain", { id: 2 });
  assert.throws(() => act("bargain", { id: 2 }));
  act("secure", { id: 2, term: "Purchase" });
  act("sellBrand", { id: 1 });
  assert.ok(state().cash < cash);
  assert.throws(() => act("sellBrand", { id: 1 }));
});
test("empty service loses money without directed results", () => {
  const { act, state, wait } = game();
  act("launch", { ...launch, price: 39 });
  wait(52);
  assert.equal(state().empire.service.subs, 0);
  assert.equal(
    state().empire.reports[0].values["Platform net"],
    -25000 - 220 * 52,
  );
});
