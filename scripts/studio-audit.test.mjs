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
  // Preferred lead is Tom Cruise, a megastar under the recalibrated star-fee curve.
  s.cash += 200000;
  s.ledger.push([s.week, "Sandbox capital", 200000, 0]);
  Object.assign(s.facilities, { soundstages: 2, crews: 2, postFacilities: 2 }); // owned facilities for parallel-shoot checks (new studios start at 0)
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
  // Explicit minimal fixture for the empty market edge case.
  s.people.length = 4;
  s.market = [];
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
  assert.equal(s.films[0].cost, 1143); // photography + filming rental + outside post + completion bond, after Sphere and Execution Discipline
  s = act(s, "market", { wait: 6, ads: 3000, strategy: "Wide" });
  s = act(s, "spot", {
    before: 1,
    kind: "Super Bowl",
    target: "Adults",
    cost: 500,
  });
  assert.equal(s.films[0].cost, 1643);
  assert.throws(() =>
    act(s, "sbFilm", { ...project, brand: "keep", anticipation: 50, wait: 7 }),
  );
  s = advance(s, 42);
  assert.equal(s.films[0].cost, 1643);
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
  s = act(s, "write", { writer: 0, weeks: 7, price: s.people[0].fee });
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

test("cancelling overlapping commissions releases the writer in either order", () => {
  for (const order of [
    [0, 1],
    [1, 0],
  ]) {
    let s = start({ parallel: true, rivals: 0 });
    for (const weeks of [12, 6]) {
      s = act(s, "create", project);
      s = act(s, "write", {
        id: s.films.at(-1).id,
        writer: 0,
        weeks,
        price: s.people[0].fee,
      });
    }
    for (const i of order) s = act(s, "cancel", { id: s.films[i].id });
    assert.equal(s.people[0].until, s.week);
  }
});
test("festival advances cannot be pocketed by cancelling before distribution", () => {
  let s = film(start({ festivals: true, rivals: 0 }));
  s = advance(act(s, "submit", { fest: 0 }), 3);
  const before = s.cash;
  s = act(s, "partner");
  assert.ok(s.cash > before);
  s = act(s, "cancel");
  assert.equal(s.cash, before);
  verify(s);
});
test("release delays update the forecast and do not count the film as its own rival", () => {
  const s = film(start({ rivals: 0 }));
  const d = { wait: 18, strategy: "Wide", ads: 500 };
  const booked = act(s, "market", d);
  assert.equal(
    forecast(booked, booked.films[0], d).estimate,
    booked.films[0].estimate,
  );
  const later = act(booked, "press", {
    type: "Delay release",
    text: "Moving to summer",
  });
  assert.equal(
    later.films[0].estimate,
    forecast({ ...later, films: [] }, later.films[0], { ...d, wait: 22 })
      .estimate,
  );
});
test("shelving an unproduced plan clears character appearances and continuity warnings", () => {
  let s = act(start(), "brand", {
    title: "Arc",
    description: "A",
    characters: "Alex",
    canon: "One",
  });
  s = act(s, "plan", {
    title: "A",
    group: "Phase",
    kind: "Original",
    arc: "One",
    brand: 0,
    wait: 20,
  });
  const plan = s.plans[0].id;
  s = act(s, "character", { title: "Alex", description: "Pilot", brand: 0 });
  s = act(s, "part", { id: s.characters[0].id, plan, role: "Lead", slot: 1 });
  s = act(s, "shelve", { id: plan });
  assert.equal(s.characters[0].parts[0].cancelled, true);
});
test("parallel bookings cannot put the same actor in both slots during recasting", () => {
  let s = act(start({ parallel: true, rivals: 0 }), "create", project);
  s = act(s, "sbSkip", { target: "Filming" });
  s.films[0].event = { text: "Lead threatens to walk", price: 100 };
  for (const actor of s.films[0].cast.slice(1))
    assert.throws(() => act(s, "resolve", { choice: "replace", actor }));
});
test("a film cannot be entered in two incompatible festival pipelines", () => {
  let s = film(start({ rivals: 0 }));
  s = act(s, "submit", { fest: 0 });
  assert.throws(() =>
    act(s, "market", { strategy: "Wide", wait: 2, ads: 300 }),
  );
  assert.throws(() => act(s, "submit", { fest: 1 }));
});
test("next event stops at the first open festival market when no production is running", () => {
  const s = act(start(), "advance", { weeks: 104 });
  assert.equal(s.week, 3);
  assert.ok(s.markets.some((x) => !x.sold && x.end > s.week));
});
test("a newly registered franchise receives confidence protection on its first delay", () => {
  let s = act(start({ confidence: true }), "brand", {
    title: "Sky",
    description: "Airlines",
    characters: "Alex",
    canon: "A",
  });
  s = act(s, "plan", {
    brand: 0,
    title: "Pilot",
    group: "Phase",
    kind: "Original",
    arc: "One",
    wait: 5,
  });
  const id = s.plans[0].id;
  s = act(s, "announce", { id });
  s = act(s, "revisePlan", { id, wait: 10 });
  assert.equal(s.brands[0].confidence, 50);
  assert.equal(s.trust, 50);
});
test("a film cannot enter a two-franchise crossover by linking an unrelated single-brand plan", () => {
  let s = start();
  for (const title of ["First", "Second"])
    s = act(s, "brand", {
      title,
      description: "Air",
      characters: "Jo",
      canon: "One",
    });
  s = act(s, "create", { ...project, brand: 0 });
  s = act(s, "plan", {
    brand: 1,
    title: "Pilot",
    group: "Phase",
    kind: "Original",
    arc: "One",
    wait: 10,
  });
  assert.throws(() =>
    act(s, "link", { id: s.plans[0].id, film: s.films[0].id }),
  );
});
test("campaign accounting distinguishes waived charges from marketing reach", () => {
  let s = act(film(start({ freeAds: true })), "market", {
    wait: 3,
    ads: 200,
    strategy: "Wide",
  });
  s = act(s, "spot", {
    kind: "Teaser trailer",
    target: "Adults",
    before: 1,
    cost: 140,
  });
  assert.equal(s.films[0].adsPaid, 0);
  assert.equal(s.films[0].spots[0].paid, 0);
  assert.ok(s.films[0].spots[0].reach > 0);
});
