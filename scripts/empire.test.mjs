import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, quote, available } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { summary, eligibility } from "../work/studio-empire/network.js";
import { blocked } from "../work/studio-empire/commerce.js";
import { save, load } from "../work/studio-empire/saves.js";
import { cultureAdjustedTalentFee } from "../work/studio-empire/corporate-life.js";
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
test("executive salary and benefits continue until dismissal", () => {
  const { act, state, wait } = game();
  act("appoint", { id: 0 });
  const x = state().empire.staff[0];
  wait(53);
  assert.equal(
    state()
      .ledger.filter((r) => r[1] === "Executive · Finance")
      .reduce((v, r) => v - r[2], 0),
    x.salary + x.salary / 52,
  );
  assert.ok(
    state().ledger.find((r) => r[1] === "Overhead & interest")[2] > -15,
  );
  assert.ok(state().empire.staff[0].hired);
  act("dismiss", { id: 0 });
  assert.equal(state().empire.staff[0].hired, false);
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
  act("bargain", { id: 2 });
  assert.throws(() => act("bargain", { id: 2 }));
  act("secure", { id: 2, term: "Purchase" });
  const afterBuy = state().cash;
  act("sellBrand", { id: 1 });
  assert.ok(state().cash > afterBuy);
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

const casting = { director: 1, lead: 2, support: 3, weeks: 3, budget: 20000 };
const post = { editing: 0, effects: 0, reshoots: 0, testing: 0, sound: 0 };
function production(format, opts = {}) {
  const g = game({ noStudios: true, festivals: true, ...opts });
  const { act, state, buy } = g;
  if (format) act("launch", launch);
  act("secure", { id: 0, term: "Purchase" });
  buy();
  act("attach", { brand: 0 });
  if (format) act("format", { format });
  act("approve");
  return { ...g, film: () => state().films[0] };
}
test("hit originals reward the writer and cast and lift franchise momentum without ticket revenue", () => {
  const { act, wait, film, state } = production("Film");
  act("shoot", { ...casting, budget: 150000 });
  wait(3);
  act("post", post);
  wait(2);
  film().override = { audienceScore: 98, critics: 90 };
  const crew = [film().writer, ...film().cast];
  for (const id of crew)
    Object.assign(state().people[id], { pop: 40, rep: 40, fee: 500 });
  act("market", { strategy: "Streaming", wait: 1, ads: 0 });
  wait(1);
  assert.equal(film().stage, "Library");
  assert.equal(film().revenue, 0);
  assert.ok(state().brands[0].momentum >= 90);
  for (const id of crew) {
    const p = state().people[id];
    assert.ok(p.pop > 40 && p.rep > 40 && p.fee > 500);
  }
});
for (const freeCast of [false, true])
  test(
    "director replacement settles only the new terms, freeCast=" + freeCast,
    () => {
      const { act, film, state, wait } = production(null, { freeCast });
      Object.assign(state().people[1], { options: 1, lock: 700 });
      act("shoot", { ...casting, bonus: 30, box: 50, backend: 5 });
      const before = state().cash,
        fee = freeCast ? 0 : cultureAdjustedTalentFee(state(), state().people[6], "Director", film(), state().people[6].fee);
      act("replaceDirector", { director: 6, bonus: 15, backend: 4, box: 10 });
      assert.equal(state().cash, before - fee);
      assert.equal(state().people[1].options, 1);
      const old = film().contracts.find((t) => t.id === 1);
      if (freeCast) assert.equal(old.price, 0);
      else assert.ok(old.price > 0 && old.price <= 630, "Original director fee may reflect Culture talent pull");
      assert.deepEqual(
        [old.usedOption, old.bonus, old.box, old.backend],
        [false, 0, 0, 0],
      );
      assert.equal(film().contracts.at(-1).price, fee);
      wait(5);
      act("post", post);
      wait(2);
      // Megastar cast + A-list directors now cost ~$130M in fees, so the hit has
      // to gross more for the replacement director's backend to pay out.
      film().override = { critics: 95, total: 600000, opening: 600000 };
      act("market", { strategy: "Wide", wait: 1, ads: 0 });
      wait(1);
      assert.equal(film().stage, "Library");
      assert.ok(film().contracts.at(-1).paid > 0);
      for (const id of [1, 6]) {
        const name = state().people[id].name;
        const t = film().contracts.find((x) => x.id === id);
        const paid = state()
          .ledger.filter(
            (r) => r[3] === film().id && r[1].endsWith(" · " + name),
          )
          .reduce((a, r) => a - r[2], 0);
        assert.equal(paid, t.price + (id === 6 ? 25 + t.paid : 0));
      }
    },
  );
for (const format of ["Film", "Series"])
  test("festival eligibility and advances for " + format, () => {
    const { act, film, wait, state } = production(format);
    act("shoot", { ...casting, episodes: 3 });
    wait(3);
    act("post", post);
    wait(2);
    if (format === "Series") {
      assert.throws(() => act("submit", { fest: 2 }), /eligible/);
      assert.equal(film().entry, undefined);
    } else {
      act("submit", { fest: 2 });
      wait(film().entry.week - state().week);
      assert.ok(film().premiere);
      assert.equal(film().offer, undefined);
      film().offer = 750; // Outstanding offer from a pre-fix save
      assert.throws(() => act("partner"));
      act("market", { strategy: "Streaming", wait: 1, ads: 0 });
      wait(1);
      assert.equal(film().revenue, 0);
    }
    assert.ok(!state().ledger.some((r) => r[1] === "Festival advance"));
  });
for (const format of ["Film", "Series"])
  test("consultant quote and exact-cash authorization for " + format, () => {
    const { act, film, state } = production(format);
    film().budget = 1000;
    act("adapt", { fidelity: 100 });
    const d = {
      ...casting,
      id: film().id,
      budget: format === "Series" ? 5000 : 20000,
      episodes: 4,
    };
    const q = quote(state(), d);
    assert.ok(q.remaining > 0 && q.remaining <= 20800, "Photography remaining stays positive and may reflect Execution Discipline");
    assert.ok(q.total >= q.remaining + q.fees.reduce((a, b) => a + b, 0), "Quote total covers remaining photography and talent fees");
    assert.ok(q.total <= 20800 + 230 + q.fees.reduce((a, b) => a + b, 0)); // includes rented stages & freelance crew
    state().cash = q.total - 1;
    assert.throws(() => act("shoot", d), /Cannot cover/);
    state().cash++;
    act("shoot", d);
    assert.equal(available(state()), 0);
    assert.equal(
      state().ledger.find((r) => r[1] === "Adaptation consultants")[2],
      -800,
    );
  });
