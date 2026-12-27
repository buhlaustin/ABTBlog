import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, free, scheduleRivals } from "../work/studio-empire/engine.js";
test("Twenty years of ordinary Career releases with and without subscriptions", () => {
  let s = create(
    { studio: "Paper", producer: "Kim", year: 2026, cash: 15000, level: 1 },
    42,
  );
  scheduleRivals(s);
  let id;
  const act = (a, d = {}) => {
    s = command(s, a, { id, ...d });
  };
  const advance = (weeks = 104) => act("advance", { weeks });
  // Reserve cash for post, advertising and the next production.
  const best = (role) =>
    s.people
      .filter((p) => free(s, p) && p.role === role && p.fee <= 1000)
      .sort((a, b) => b.skill + b.pop - a.skill - a.pop);
  const film = () => s.films.at(-1);
  function produce() {
    const item = s.market.slice().sort((a, b) => b.script - a.script)[0];
    act("buy", { id: item.id });
    id = film().id;
    act("approve");
    const [a, b] = best("Actor");
    act("shoot", {
      budget: 2200,
      weeks: 6,
      director: best("Director")[0].id,
      lead: a.id,
      support: b.id,
    });
    while (film().stage === "Filming") {
      if (film().event) act("resolve", { choice: "pay" });
      advance();
    }
    act("post", {
      editing: 200,
      effects: 200,
      sound: 200,
      testing: 0,
      reshoots: 100,
    });
    while (film().stage !== "Marketing") advance();
    if (!s.distribution?.agreements?.some((a) => a.status === "Active" && a.kind === "third-party" && s.week + 12 <= a.endWeek)) {
      act("distNegotiate", {
        kind: "third-party",
        distributor: "universal-pictures",
        guaranteedFilms: 8,
        optionFilms: 20,
        domestic: true,
        international: true,
      });
    }
    const agreement = s.distribution.agreements.find((a) => a.status === "Active" && a.kind === "third-party" && s.week + 12 <= a.endWeek);
    act("market", {
      strategy: "Wide",
      ads: 1400,
      wait: 12,
      agreementId: agreement ? String(agreement.id) : "",
    });
    while (!film().weekly.length) advance();
  }
  for (let i = 0; i < 26; i++) produce();
  while (s.films.some((f) => f.stage !== "Library")) advance();
  console.log("Launch point", s.week, s.cash, s.rep);
  const split = s;
  for (const stream of [true, false]) {
    s = split;
    if (stream)
      act("launch", {
        title: "Paper Play",
        price: 11,
        marketing: 80,
        content: 60,
        territories: 2,
        wait: 1,
        initial: "All",
      });
    for (let year = 8; year < 20; year++) {
      while (s.week < year * 52) advance(year * 52 - s.week);
      produce();
    }
    while (s.week < 1040) {
      assert.ok(!s.bankrupt);
      advance(Math.min(103, 1040 - s.week));
    }
    assert.equal(s.empire.reports.length, 20);
    assert.equal(
      s.cash,
      s.ledger.reduce((v, x) => v + x[2], 0),
    );
    const last = s.empire.reports.at(-1).values;
    console.log({
      stream,
      cash: s.cash,
      subs: last.Subscribers,
      net: last["Platform net"],
    });
    assert.ok(s.cash > split.cash - (stream ? 25000 : 0));
    if (stream) assert.ok(last["Platform net"] > 0);
  }
});
