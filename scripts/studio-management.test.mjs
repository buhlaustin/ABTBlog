import test from "node:test";
import assert from "node:assert/strict";
import { create, date } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
const game = () =>
  create(
    { studio: "Signal", producer: "Kim", cash: 100000, year: 2026, level: 1 },
    42,
  );
test("retroactive slate corrections preserve released movies", () => {
  let s = command(game(), "plan", {
    title: "Slate",
    brand: "",
    group: "Phase",
    arc: "One",
    kind: "Original",
    wait: 5,
  });
  s.week = 10;
  const id = s.plans[0].id,
    film = ++s.seq;
  s.films.push({
    id: film,
    title: "Film",
    release: 4,
    stage: "Library",
    brands: [],
  });
  s = command(s, "attachHistory", { id, film });
  assert.equal(s.plans[0].status, "Released");
  s = command(s, "detachHistory", { id });
  assert.equal(s.plans[0].film, undefined);
  s = command(s, "deletePlan", { id });
  assert.equal(s.plans.length, 0);
  assert.equal(s.films[0].release, 4);
});
import { licenseBook } from "../work/studio-empire/industry-ui.js";
test("license history pages independently and filtered offers retain their decision index", () => {
  const s = {
    week: 100,
    films: [
      {
        stage: "Library",
        offers: [{ buyer: "A" }, { buyer: "B" }],
        deals: Array.from({ length: 102 }, (_, end) => ({ end })),
      },
    ],
  };
  assert.equal(licenseBook(s, "Offers", "B", 0).items[0].i, 1);
  const book = licenseBook(s, "History", "", 100);
  assert.equal(book.items.length, 1);
  assert.equal(book.groups.Expiring.length, 1);
});
test("four-week installments, early payoff and reusable credit", () => {
  let s = command(game(), "borrow", { amount: 720 });
  s = command(s, "drawCredit", { amount: 200 });
  while (s.week < 4) s = command(s, "advance", { weeks: 4 - s.week });
  assert.equal(s.debt, 910);
  assert.equal(s.drawn, 200);
  s = command(s, "repay", { amount: 710 });
  assert.deepEqual(s.loans, []);
  s = command(s, "payCredit", { amount: 200 });
  assert.equal(s.debt, 0);
  assert.equal(command(s, "drawCredit", { amount: 200 }).debt, 200);
});
import { board } from "../work/studio-empire/legacy.js";
import { benchmarks } from "../work/studio-empire/benchmarks.js";
import { credits } from "../work/studio-empire/studios.js";
test("historical studio credits cover the archive without booking rival revenue", () => {
  const s = game();
  assert.equal(credits.length, benchmarks.length);
  assert.ok(credits.every(Boolean));
  assert.equal(
    board(s).find((x) => x.title === "Avatar").studio,
    "20th Century Studios",
  );
  assert.equal(
    board(s).find((x) => x.title === "Avengers: Endgame").studio,
    "Marvel Studios",
  );
  assert.equal(s.companies.find((c) => c.label === "Marvel Studios").gross, 0);
});
import { roles } from "../work/studio-empire/empire.js";
test("every role has ten qualified applicants including a senior choice", () => {
  const s = game();
  for (const role of Object.keys(roles)) {
    const pool = s.empire.staff.filter((x) => x.role === role);
    assert.equal(pool.length, 10);
    assert.ok(pool.every((x) => x.skill >= 65));
    assert.ok(pool.some((x) => x.skill >= 90));
  }
});
import { credit, lineAvailable } from "../work/studio-empire/engine.js";
test("term and revolving capacity can each be exhausted and restored independently", () => {
  for (const first of ["borrow", "drawCredit"]) {
    let s = game();
    const limit = credit(s),
      line = lineAvailable(s);
    s = command(s, first, { amount: first === "borrow" ? limit : line });
    assert.equal(credit(s), first === "borrow" ? 0 : limit);
    assert.equal(lineAvailable(s), first === "borrow" ? line : 0);
    s =
      first === "borrow"
        ? command(s, "drawCredit", { amount: line })
        : command(s, "borrow", { amount: limit });
    assert.equal(s.debt, limit + line);
    for (const action of ["borrow", "drawCredit"])
      assert.throws(() => command(s, action, { amount: 1 }));
    s = command(s, "payCredit", { amount: 100 });
    assert.equal(credit(s), 0);
    assert.equal(lineAvailable(s), 100);
    s = command(s, "repay", { amount: 50 });
    assert.equal(credit(s), 50);
    assert.equal(lineAvailable(s), 100);
  }
});

test("calendar labels follow seasonal release windows and roll over after week 52", () => {
  const s = { year: 2026, week: 26 };
  assert.equal(date(s), "July 2026 · W27");
  assert.equal(date(s, 5), "February 2026 · W06");
  assert.equal(date(s, 43), "October 2026 · W44");
  assert.equal(date(s, 51), "December 2026 · W52");
  assert.equal(date(s, 52), "January 2027 · W01");
  assert.equal(date(s, -1), "December 2025 · W52");
});

import { campaignList } from "../work/studio-empire/industry-ui.js";
test("campaign desk finds late entries and prioritizes upcoming openings across a long career", () => {
  const s = {
    week: 101,
    films: Array.from({ length: 100 }, (_, i) => ({
      id: i + 1,
      title: "Film " + (i + 1),
      release: i + 1,
      stage: "Library",
    })),
  };
  s.films.push(
    { title: "Late premiere", release: 150, stage: "Scheduled" },
    { title: "Near premiere", release: 102, stage: "Scheduled", spots: [{}] },
    { title: "Draft" },
  );
  assert.deepEqual(
    campaignList(s)
      .slice(0, 3)
      .map((f) => f.release),
    [102, 150, 100],
  );
  assert.equal(campaignList(s, { query: " LATE " })[0].release, 150);
  assert.equal(campaignList(s, { scope: "Released" }).length, 100);
  assert.deepEqual(
    campaignList(s, { scope: "No placements" }).map((f) => f.release),
    [150],
  );
  assert.equal(s.films[0].id, 1);
});

import { catalogPage } from "../work/studio-empire/catalog.js";
test("film library pages long careers, separates cancelled titles and searches film credits", () => {
  const s = game();
  s.films = Array.from({ length: 101 }, (_, i) => ({
    id: i + 1,
    title: "Picture " + i,
    stage: "Library",
    brands: [],
    release: 52 * i,
    dom: 101 - i,
    int: 0,
  }));
  const last = s.films.at(-1);
  Object.assign(last, {
    original: true,
    series: true,
    writer: 0,
    offers: [{}],
    honors: 1,
  });
  s.films.push(
    { title: "Lost", stage: "Cancelled", brands: [] },
    { title: "Next", stage: "Scheduled" },
  );
  assert.equal(catalogPage(s).items.length, 8);
  assert.equal(catalogPage(s, { offset: 96 }).items.length, 5);
  assert.equal(catalogPage(s, { libSort: "Worldwide gross" }).items[0].id, 1);
  for (const libView of ["Series", "Award winners", "Open offers"])
    assert.deepEqual(catalogPage(s, { libView }).items, [last]);
  assert.deepEqual(catalogPage(s, { libQuery: s.people[0].name }).items, [
    last,
  ]);
  assert.equal(catalogPage(s, { libView: "Cancelled" }).items[0].title, "Lost");
  assert.equal(catalogPage(s, { libYear: "2027" }).items[0].id, 2);
  assert.equal(s.films[0].id, 1);
});
