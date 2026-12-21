import test from "node:test";
import assert from "node:assert/strict";
import { create, sum } from "../work/studio-empire/world.js";
import {
  command,
  free,
  scheduleRivals,
  forecast,
} from "../work/studio-empire/engine.js";
import { presets } from "../work/studio-empire/sandbox.js";
import { agenda } from "../work/studio-empire/calendar.js";
const start = (settings = {}, seed = 8) =>
  create(
    {
      studio: "Indigo",
      producer: "Kim",
      year: 2026,
      level: 1,
      cash: 100000,
      mode: "Sandbox",
      ...settings,
    },
    seed,
  );
const project = {
  title: "Pilot",
  genre: "Action",
  premise: "A long flight",
  budget: 1500,
};
const act = (s, a, d = {}) => command(s, a, { id: s.films[0]?.id, ...d });
const film = (s) =>
  act(act(s, "create", project), "sbSkip", { target: "Marketing" });
function advance(s, n) {
  const goal = s.week + n;
  for (let i = 0; i < n && s.week < goal; i++)
    s = act(s, "advance", { weeks: Math.min(104, goal - s.week) });
  assert.equal(s.week, goal);
  return s;
}
function verify(s) {
  assert.equal(
    s.cash,
    sum(s.ledger, (x) => x[2]),
  );
  for (const f of s.films) {
    assert.equal(
      f.revenue - f.cost,
      sum(
        s.ledger.filter((x) => x[3] === f.id),
        (x) => x[2],
      ),
    );
    assert.equal(
      f.dom + f.int,
      sum(f.weekly, (w) => w.total),
    );
  }
  for (const p of s.people) assert.ok(Number.isFinite(p.fee) && p.fee >= 0);
  for (const c of s.companies)
    assert.equal(
      c.gross,
      sum(
        s.competition.filter((x) => x.company === s.companies.indexOf(c)),
        (x) => x.dom + x.int,
      ),
    );
}
test("auto-cast honors preferred actors and parallel work stays booked when switched off", () => {
  let s = start({ parallel: true, noIncident: true, rivals: 0 });
  s = act(s, "brand", {
    title: "Flights",
    description: "Stories",
    characters: "Sam",
    canon: "A",
  });
  s = act(s, "plan", {
    brand: 0,
    title: "Pilot",
    group: "Phase",
    arc: "First",
    kind: "Original",
    wait: 1900,
  });
  s = act(s, "create", project);
  const plan = s.plans[0].id,
    id = s.films[0].id;
  s = act(s, "link", { id: plan, film: id });
  s = act(s, "character", { brand: 0, title: "Sam", description: "Pilot" });
  const who = s.characters[0].id;
  s = act(s, "part", { id: who, plan, slot: 1, role: "Lead" });
  s = act(s, "sbCharacter", {
    id: who,
    title: "Sam",
    description: "Pilot",
    actor: 4,
    status: "Active",
  });
  s = act(s, "sbSkip", { target: "Filming" });
  assert.equal(s.films[0].cast[1], 4);
  s = act(s, "create", project);
  const other = s.films[1].id;
  s = act(s, "sbSkip", { id: other, target: "Casting" });
  const [director, lead, support] = s.films[0].cast;
  s = act(s, "shoot", {
    id: other,
    director,
    lead,
    support,
    budget: 200,
    weeks: 10,
  });
  s = act(s, "sbSettings", {
    level: 1,
    rep: 10,
    trust: 50,
    prestige: 0,
    noIncident: true,
  });
  s = advance(s, 7);
  assert.equal(free(s, s.people[4]), false);
});
test("a paused rival cannot depress a release forecast", () => {
  let s = film(start({ noReleases: true }));
  scheduleRivals(s);
  const d = { wait: 2, strategy: "Wide", ads: 80 };
  assert.equal(
    forecast(s, s.films[0], d).estimate,
    forecast({ ...s, competition: [] }, s.films[0], d).estimate,
  );
  assert.ok(!agenda(s).some((x) => x.type === "Release"));
});
test("retiring the only writer leaves the market empty instead of breaking the clock", () => {
  let s = start(presets["Blank Slate"]);
  s = act(s, "sbTalent", {
    ...s.people[0],
    person: 0,
    title: "Rae",
    retired: true,
  });
  s = advance(s, 8);
  assert.equal(s.market.length, 0);
});
test("waived compensation never compounds against fictitious payments", () => {
  let s = film(start({ noPenalties: true }));
  s.films[0].contracts[0].backend = 5;
  s = act(s, "sbOutcome", { enable: true, total: 100000 });
  s = advance(act(s, "market", { wait: 1, strategy: "Wide", ads: 100 }), 20);
  assert.equal(s.films[0].paid || 0, 0);
  verify(s);
});
test("ineligible categories and conflicting gross overrides fail atomically", () => {
  let s = film(start());
  assert.throws(() =>
    act(s, "sbOutcome", { enable: true, weekly: "200,700", total: 500 }),
  );
  s = advance(act(s, "market", { wait: 1, strategy: "Streaming", ads: 30 }), 1);
  s = act(s, "consider", { cost: 0 });
  assert.throws(() =>
    act(s, "sbBallot", {
      enable: true,
      show: 5,
      category: "Best Picture",
      result: "Win",
    }),
  );
  assert.throws(() =>
    act(s, "sbBallot", {
      enable: true,
      show: 0,
      category: "Missing",
      result: "Win",
    }),
  );
});
test("presets across 36 worlds preserve ledgers, receipts, seeded replay and market share", () => {
  for (const preset of Object.values(presets))
    for (let seed = 1; seed <= 6; seed++) {
      let s = start({ ...preset, cash: 100000 }, seed);
      s = film(s);
      s = act(s, "market", {
        wait: 2,
        ads: 1000,
        strategy: ["Wide", "Limited", "Streaming"][seed % 3],
      });
      const a = advance(s, 3),
        b = advance(JSON.parse(JSON.stringify(s)), 3);
      assert.deepEqual(a.films, b.films);
      s = advance(a, 60);
      verify(s);
    }
});

test("all spending waivers remain independent of the movie's audience", () => {
  let s = start({
    freeCast: true,
    freeAds: true,
    noPenalties: true,
    noIncident: true,
    costs: 50,
    duration: 200,
  });
  s = act(s, "create", project);
  s = act(s, "write", { writer: 0, price: 250, weeks: 6, backend: 5 });
  assert.equal(s.films[0].left, 12);
  assert.equal(s.films[0].cost, 0);
  s = act(s, "sbSkip", { target: "Marketing" });
  assert.equal(s.films[0].cost, 920);
  s = act(s, "market", { wait: 6, ads: 3000, strategy: "Wide" });
  s = act(s, "spot", {
    before: 1,
    kind: "Super Bowl",
    target: "Adults",
    cost: 500,
  });
  assert.equal(s.films[0].cost, 1420);
  assert.throws(() =>
    act(s, "sbFilm", { ...project, brand: "keep", anticipation: 50, wait: 7 }),
  );
  s = advance(s, 42);
  assert.equal(s.films[0].cost, 1420);
  verify(s);
});
test("each numbered weekly override posts exactly one set of receipts and awards", () => {
  let s = film(start());
  s = act(s, "sbOutcome", {
    enable: true,
    weekly: "800,0,400",
    total: 1350,
    quality: 40,
    critics: 95,
    audienceScore: 14,
  });
  s = advance(act(s, "market", { wait: 1, ads: 10, strategy: "Limited" }), 6);
  assert.deepEqual(
    s.films[0].weekly.map((w) => w.total),
    [800, 0, 400, 150],
  );
  assert.equal(s.films[0].revenue, 360 + 180 + 68);
  s = act(s, "consider", { cost: 20 });
  s = act(s, "sbBallot", {
    show: 5,
    category: "Best Director",
    enable: true,
    result: "Win",
  });
  s = advance(s, 60);
  const awards = s.people[s.films[0].cast[0]].awards.filter(
    (a) => a.film === s.films[0].id && a.win && a.manual,
  );
  assert.equal(awards.length, 1);
  const count = s.awards.length;
  s = act(s, "results", { id: 5 });
  s = act(s, "results", { id: 5 });
  assert.equal(s.awards.length, count);
  verify(s);
});
test("retiring or changing booked talent cannot corrupt saved casting", () => {
  let s = act(start(), "create", project);
  s = act(s, "write", { writer: 0, weeks: 7, price: 300 });
  assert.throws(() =>
    act(s, "sbTalent", {
      ...s.people[0],
      person: 0,
      title: "J",
      role: "Actor",
    }),
  );
  assert.throws(() =>
    act(s, "sbTalent", {
      ...s.people[0],
      person: 0,
      title: "J",
      retired: true,
    }),
  );
});
test("exclusive licenses expire and subsequent renewals do not overlap", () => {
  let s = advance(
    act(film(start()), "market", { wait: 1, ads: 100, strategy: "Streaming" }),
    2,
  );
  s = act(s, "accept", { index: 0 });
  s = advance(s, 51);
  assert.ok(!s.films[0].offers.some((x) => x.channel.includes("streaming")));
  s = advance(s, 1);
  assert.ok(s.films[0].offers.some((x) => x.channel.includes("streaming")));
  verify(s);
});
