import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import {
  command,
  free,
  gross,
  quote,
  scheduleRivals,
} from "../work/studio-empire/engine.js";
import { value, offers } from "../work/studio-empire/commerce.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { encode } from "../work/studio-empire/saves.js";
import {
  VIRTUAL_STAGES,
  filmingCapacity,
  postCapacity,
  activeFilming,
  facilityWeeklyUpkeep,
  studioValuation,
  eraConditions,
  actorAvailability,
  checkSchedulingConflicts,
} from "../work/studio-empire/production.js";

const start = (options = {}, seed = 42) =>
  create(
    {
      studio: "Apex",
      producer: "Austin",
      year: 2026,
      cash: 200000,
      level: 1,
      ...options,
    },
    seed,
  );

function pickFree(s, role, count = 1) {
  return s.people
    .filter((p) => p.role === role && free(s, p))
    .sort((a, b) => a.fee - b.fee)
    .slice(0, count);
}

function developToCasting(s, title = "Test Film") {
  const w = pickFree(s, "Writer", 1)[0];
  s = command(s, "create", {
    title,
    genre: w.genre,
    premise: "A studio test premise",
    budget: 2000,
  });
  const filmId = s.films.at(-1).id;
  s = command(s, "write", { id: filmId, writer: w.id, price: w.fee, weeks: 5 });
  while (s.films.find((f) => f.id === filmId).stage === "Writing") {
    s = command(s, "advance", { weeks: 1 });
  }
  s = command(s, "approve", { id: filmId });
  return { s, filmId };
}

function shootToMarketing(s, filmId, extraShoot = {}) {
  const dir = pickFree(s, "Director", 1)[0];
  const [a1, a2] = pickFree(s, "Actor", 2);
  s = command(s, "shoot", {
    id: filmId,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    budget: 5000,
    weeks: 4,
    ...extraShoot,
  });
  while (true) {
    const f = s.films.find((x) => x.id === filmId);
    if (f.event) {
      s = command(s, "resolve", { id: filmId, choice: "pay" });
      continue;
    }
    if (f.stage === "Post") break;
    s = command(s, "advance", { weeks: 1 });
  }
  s = command(s, "post", {
    id: filmId,
    editing: 400,
    effects: 400,
    sound: 300,
    testing: 100,
    reshoots: 0,
  });
  while (s.films.find((x) => x.id === filmId).stage === "Finishing") {
    s = command(s, "advance", { weeks: 1 });
  }
  return s;
}

test("1.1 Box office inflation ceiling prevents $8.9B runaway while preserving mega-hit scale", () => {
  let s = start({ cash: 2000000, mode: "Sandbox", unlimited: true }, 99);
  s.rep = 100;
  s.trust = 100;
  s.exhibitors = 100;
  // Create 3 maxed-out brands to stress-test stacking
  for (let i = 0; i < 3; i++) {
    s.brands.push({
      title: "Mega " + i,
      recognition: 100,
      loyalty: 100,
      fatigue: 0,
      confidence: 100,
      consistency: 100,
    });
  }
  let { s: s1, filmId } = developToCasting(s, "All or Nothing");
  s = shootToMarketing(s1, filmId, { budget: 350000 });
  const f = s.films.find((x) => x.id === filmId);
  f.quality = 100;
  f.script = 100;
  f.chemistry = 30;
  f.brands = [0, 1, 2];
  f.buzz = 100;
  f.anticipation = 100;
  f.tickets = 100;
  f.override = { critics: 100, audienceScore: 100 };
  s = command(s, "market", { id: filmId, strategy: "Wide", ads: 100000, wait: 2 });
  while (s.films.find((x) => x.id === filmId).stage !== "Library") {
    s = command(s, "advance", { weeks: 1 });
  }
  const finalGross = gross(s.films.find((x) => x.id === filmId));
  assert.ok(finalGross > 2000000, "Maxed blockbuster should still be a $2B+ phenomenon");
  assert.ok(
    finalGross < 5500000,
    "Maxed blockbuster should stay capped well below $8.9B (got $" +
      (finalGross / 1e6).toFixed(2) +
      "B)",
  );
});

test("1.2 Audience Choice nominates 100-satisfaction blockbuster without requiring paid FYC", () => {
  let s = start({ cash: 200000 }, 17);
  let { s: s1, filmId } = developToCasting(s, "Crowd Pleaser");
  s = shootToMarketing(s1, filmId);
  const f = s.films.find((x) => x.id === filmId);
  // Simulate a completed year-0 blockbuster with 100 audience score and $2.5B gross, NOT entered for FYC
  f.stage = "Library";
  f.release = 25;
  f.dom = 1000000;
  f.int = 1500000;
  f.audienceScore = 100;
  f.critics = 85;
  f.quality = 95;
  f.entered = false;
  // Advance to People's Choice nominations week (year 1, week 5 -> showWeek(1, 2) - 1 = 5 -> s.week = 57)
  while (s.week < 58) {
    s = command(s, "advance", { weeks: 1 });
  }
  const peoplesChoice = s.ceremonies.find((c) => c.index === 2);
  assert.ok(peoplesChoice, "People's Choice ceremony should be scheduled");
  const audCat = peoplesChoice.categories.find((c) => c.cat === "Audience Choice");
  assert.ok(audCat, "Audience Choice category should exist");
  assert.ok(
    audCat.nominees.includes(filmId),
    "100-satisfaction record blockbuster must be nominated for Audience Choice without paid FYC",
  );
});

test("1.3 Rival franchise fatigue retires or hiatuses aging AI studio franchises", () => {
  let s = start({ cash: 200000 }, 21);
  // Seed a rival studio with an aging franchise on its 6th sequel
  s.companies[0].brands.push({
    title: "Glass County",
    n: 6,
    fatigue: 75,
    peakGross: 400000,
    misses: 2,
  });
  // Push a rival sequel that finishes soon
  s.competition.push({
    id: -999,
    company: 0,
    title: "Glass County 7",
    rivalBrand: "Glass County",
    release: s.week + 1,
    genre: "Drama",
    crew: [0, 16, 32, 33],
    dom: 0,
    int: 0,
    weekly: [],
    power: 150,
    revenue: 0,
    cost: 1000,
    budget: 1000,
    quality: 40,
    critics: 40,
    audienceScore: 42,
  });
  s.companies[0].brands[0].n = 7;
  s = command(s, "advance", { weeks: 5 });
  const brand = s.companies[0].brands.find((b) => b.title === "Glass County");
  assert.equal(brand.retired, true, "Aging rival franchise should retire instead of making #16");
  // Ensure scheduleRivals never picks a retired brand
  s.competition = s.competition.filter((x) => x.company !== 0);
  scheduleRivals(s);
  const nextFilm = s.competition.find((x) => x.company === 0 && x.release > s.week);
  assert.ok(
    !nextFilm || !nextFilm.title.startsWith("Glass County"),
    "Retired rival franchise must not generate new sequels",
  );
});

test("1.4 Marketing saturation prevents cheap spots from hitting 100 reach / 35 lift", () => {
  let s = start({ cash: 200000 }, 31);
  let { s: s1, filmId } = developToCasting(s, "Ad Test");
  s = shootToMarketing(s1, filmId);
  s = command(s, "market", { id: filmId, strategy: "Wide", ads: 5000, wait: 6 });
  // Cheap $1.6M spot (previously hit 100 reach and 35 gain!)
  s = command(s, "spot", {
    id: filmId,
    kind: "Social media",
    cost: 1600,
    before: 2,
    target: "Adults",
  });
  const cheapSpot = s.films.find((f) => f.id === filmId).spots[0];
  assert.ok(cheapSpot.reach < 45, "Cheap $1.6M social spot should not saturate reach (got " + cheapSpot.reach + ")");
  assert.ok(cheapSpot.gain < 15, "Cheap $1.6M social spot should not give 35 lift (got " + cheapSpot.gain + ")");
  // Large $15M TV spot gets much higher reach than cheap spot
  s = command(s, "spot", {
    id: filmId,
    kind: "TV advertising",
    cost: 15000,
    before: 1,
    target: "Adults",
  });
  const bigSpot = s.films.find((f) => f.id === filmId).spots[1];
  assert.ok(bigSpot.reach > cheapSpot.reach + 30, "Higher spend should scale reach meaningfully");
});

test("1.5 Licensing valuations scale realistically for billion-dollar blockbusters", () => {
  const s = start({ cash: 200000 }, 33);
  const indie = {
    id: 1,
    title: "Small Indie",
    stage: "Library",
    release: 0,
    dom: 3000,
    int: 2000,
    audienceScore: 72,
    critics: 75,
    brands: [],
  };
  const blockbuster = {
    id: 2,
    title: "Billion Dollar Hit",
    stage: "Library",
    release: 0,
    dom: 450000,
    int: 650000,
    audienceScore: 88,
    critics: 84,
    honors: 2,
    brands: [],
  };
  s.films.push(indie, blockbuster);
  const indieVal = value(s, indie);
  const blockVal = value(s, blockbuster);
  assert.ok(
    blockVal > 40000,
    "$1.1B blockbuster base licensing value should be $40M+ (got " + blockVal + "K)",
  );
  assert.ok(blockVal > indieVal * 30, "Blockbuster licensing should dwarf small indie");
  offers(s, blockbuster);
  const excl = blockbuster.offers.find((o) => o.exclusive);
  assert.ok(excl && excl.upfront > 50000, "Exclusive streaming offer for $1.1B hit should exceed $50M");
});

test("1.6 & 2.1 Production concurrency governed by expandable soundstages, crews and post facilities", () => {
  let s = start({ cash: 200000 }, 41);
  Object.assign(s.facilities, { soundstages: 2, crews: 2, postFacilities: 2 }); // owned facilities for parallel-shoot checks (new studios start at 0)
  assert.equal(filmingCapacity(s), 2);
  assert.equal(postCapacity(s), 2);
  assert.equal(facilityWeeklyUpkeep(s), 0);

  let r1 = developToCasting(s, "Shoot One");
  let r2 = developToCasting(r1.s, "Shoot Two");
  let r3 = developToCasting(r2.s, "Shoot Three");
  s = r3.s;

  // Start 2 concurrent shoots
  for (const id of [r1.filmId, r2.filmId]) {
    const dir = pickFree(s, "Director", 1)[0];
    const [a1, a2] = pickFree(s, "Actor", 2);
    s = command(s, "shoot", {
      id,
      director: dir.id,
      lead: a1.id,
      support: a2.id,
      budget: 2000,
      weeks: 6,
    });
  }
  assert.equal(activeFilming(s), 2);

  // 3rd simultaneous shoot blocked by capacity
  const dir3 = pickFree(s, "Director", 1)[0];
  const [b1, b2] = pickFree(s, "Actor", 2);
  assert.throws(
    () =>
      command(s, "shoot", {
        id: r3.filmId,
        director: dir3.id,
        lead: b1.id,
        support: b2.id,
        budget: 2000,
        weeks: 6,
      }),
    /capacity full/i,
  );

  // Upgrade soundstages and crews -> capacity becomes 3 -> 3rd shoot succeeds
  s = command(s, "upgradeFacility", { kind: "soundstages" });
  s = command(s, "upgradeFacility", { kind: "crews" });
  assert.equal(filmingCapacity(s), 3);
  assert.ok(facilityWeeklyUpkeep(s) > 0);
  s = command(s, "shoot", {
    id: r3.filmId,
    director: dir3.id,
    lead: b1.id,
    support: b2.id,
    budget: 2000,
    weeks: 6,
  });
  assert.equal(activeFilming(s), 3);

  // Upgrade post-production facilities
  s = command(s, "upgradeFacility", { kind: "postFacilities" });
  assert.equal(postCapacity(s), 3);
});

test("1.7 Studio valuation credits work-in-progress productions so investing cash does not tank valuation", () => {
  let s = start({ cash: 200000 }, 51);
  const before = studioValuation(s);
  let { s: s1, filmId } = developToCasting(s, "WIP Asset");
  s = shootToMarketing(s1, filmId, { budget: 80000 });
  const after = studioValuation(s);
  assert.ok(after.cash < before.cash - 70000, "Cash dropped significantly from production spend");
  assert.ok(after.wip >= 70000, "WIP asset should credit production spend (got " + after.wip + ")");
  assert.ok(
    after.total >= before.total - 5000,
    "Studio valuation should not collapse when cash converts into WIP film assets",
  );
});

test("1.8 Historical realism: 2016 start affects industry conditions, talent ages, debuts and early-career fees", () => {
  const s2016 = start({ year: 2016 }, 61);
  const s2026 = start({ year: 2026 }, 61);
  const era16 = eraConditions(s2016);
  const era26 = eraConditions(s2026);

  assert.ok(era16.ticketPrice < era26.ticketPrice, "2016 ticket price should be lower than 2026");
  assert.ok(era16.streamingShare < era26.streamingShare, "2016 streaming share should be lower than 2026");
  assert.ok(era16.marketMultiplier < era26.marketMultiplier);

  const preDebut = s2016.people.filter((p) => p.debutWeek > 0);
  assert.ok(preDebut.length > 0, "2016 start should have young modern talent not yet debuted");
  assert.equal(free(s2016, preDebut[0]), false, "Pre-debut talent cannot be hired in 2016");

  const rising = s2016.people.find((p) => p.careerStatus === "Rising");
  assert.ok(rising, "2016 start should classify young adult talent as Rising");
  const sameIn2026 = s2026.people[rising.id];
  assert.equal(rising.age, sameIn2026.age - 10);
  assert.ok(rising.pop <= sameIn2026.pop, "Rising talent starts with moderated 2016 popularity");
});

test("2.2 Virtual production (Novux Sphere) cuts shoot cost & weeks, boosts quality and adds stage", () => {
  let s = start({ cash: 200000 }, 71);
  let { s: s1, filmId } = developToCasting(s, "Sphere Sci-Fi");
  s = s1;
  const dir = pickFree(s, "Director", 1)[0];
  const [a1, a2] = pickFree(s, "Actor", 2);
  const baseQuote = quote(s, {
    id: filmId,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    budget: 50000,
    weeks: 10,
  });

  // Upgrade to Tier 3: Novux Sphere
  s = command(s, "upgradeFacility", { kind: "virtualStage" });
  s = command(s, "upgradeFacility", { kind: "virtualStage" });
  s = command(s, "upgradeFacility", { kind: "virtualStage" });
  assert.equal(s.facilities.virtualStage, 3);
  assert.equal(VIRTUAL_STAGES[3].name, "Novux Sphere");

  const sphereQuote = quote(s, {
    id: filmId,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    budget: 50000,
    weeks: 10,
  });
  assert.ok(
    sphereQuote.remaining < baseQuote.remaining * 0.82,
    "Novux Sphere should discount shoot cost by 22%",
  );

  s = command(s, "shoot", {
    id: filmId,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    budget: 50000,
    weeks: 10,
  });
  const filming = s.films.find((f) => f.id === filmId);
  assert.equal(filming.duration, 6, "Novux Sphere stage and owned Sphere R&D should reduce a 10-week shoot to 6 weeks");
  assert.equal(filming.virtualTier, 3);
});

test("2.3 Test screenings diagnose weak areas and targeted/extensive reshoots improve film", () => {
  let s = start({ cash: 200000 }, 81);
  let { s: s1, filmId } = developToCasting(s, "Cut Polish");
  s = shootToMarketing(s1, filmId);
  const beforeQuality = s.films.find((f) => f.id === filmId).quality;

  s = command(s, "testScreen", { id: filmId, cost: 250 });
  const tested = s.films.find((f) => f.id === filmId);
  assert.ok(tested.testScreening, "Test screening diagnostic should be stored");
  assert.equal(tested.testScreening.count, 1);
  assert.ok(["Script", "Performances", "Visuals", "Pacing"].includes(tested.testScreening.weakestArea));

  s = command(s, "reshoot", {
    id: filmId,
    scale: "Targeted",
    focus: tested.testScreening.weakestArea,
  });
  const reshooting = s.films.find((f) => f.id === filmId);
  assert.equal(reshooting.stage, "Finishing");
  assert.equal(reshooting.duration, 2);
  assert.ok(reshooting.quality >= beforeQuality, "Reshoots should improve or preserve cut quality");
  assert.equal(reshooting.reshootHistory.length, 1);
});

test("2.4 Film shelving supports indefinite vaulting + unshelve and permanent tax write-off", () => {
  let s = start({ cash: 200000 }, 91);
  let r1 = developToCasting(s, "Vault Hold");
  s = shootToMarketing(r1.s, r1.filmId);
  s = command(s, "shelveFilm", { id: r1.filmId, writeOff: false });
  assert.equal(s.films.find((f) => f.id === r1.filmId).stage, "Shelved");
  s = command(s, "advance", { weeks: 2 });
  s = command(s, "unshelveFilm", { id: r1.filmId });
  assert.equal(s.films.find((f) => f.id === r1.filmId).stage, "Marketing");

  let r2 = developToCasting(s, "Tax Writeoff");
  s = shootToMarketing(r2.s, r2.filmId);
  const cashBefore = s.cash;
  const repBefore = s.rep;
  s = command(s, "shelveFilm", { id: r2.filmId, writeOff: true });
  const writtenOff = s.films.find((f) => f.id === r2.filmId);
  assert.equal(writtenOff.stage, "Shelved");
  assert.equal(writtenOff.writtenOff, true);
  assert.ok(s.cash > cashBefore, "Tax write-off should credit 22% of production cost");
  assert.ok(s.rep <= repBefore, "Tax write-off should carry reputation impact");
  assert.throws(() => command(s, "unshelveFilm", { id: r2.filmId }), /Written-off/i);
});

test("2.5 Production scheduling detects conflicts and queues shoots to launch when cast frees up", () => {
  let s = start({ cash: 200000 }, 101);
  let r1 = developToCasting(s, "Film Alpha");
  let r2 = developToCasting(r1.s, "Film Beta");
  s = r2.s;

  const dir1 = pickFree(s, "Director", 1)[0];
  const [sharedActor, otherActor] = pickFree(s, "Actor", 2);
  s = command(s, "shoot", {
    id: r1.filmId,
    director: dir1.id,
    lead: sharedActor.id,
    support: otherActor.id,
    budget: 3000,
    weeks: 4,
  });

  const avail = actorAvailability(s, sharedActor.id);
  assert.equal(avail.available, false);
  assert.equal(avail.filmId, r1.filmId);
  const conflicts = checkSchedulingConflicts(s, [sharedActor.id]);
  assert.equal(conflicts.hasConflicts, true);

  // Queue Film Beta using the busy actor for when Film Alpha wraps
  const dir2 = pickFree(s, "Director", 1)[0];
  s = command(s, "queueShoot", {
    id: r2.filmId,
    director: dir2.id,
    lead: sharedActor.id,
    budget: 3000,
    weeks: 4,
    startWeek: conflicts.earliestFreeWeek,
  });
  assert.equal(s.films.find((f) => f.id === r2.filmId).stage, "Queued");

  // Advance until Film Alpha wraps and Film Beta auto-launches into Filming
  for (let i = 0; i < 8; i++) {
    const f1 = s.films.find((f) => f.id === r1.filmId);
    if (f1.event) s = command(s, "resolve", { id: r1.filmId, choice: "pay" });
    if (s.films.find((f) => f.id === r2.filmId).stage === "Filming") break;
    s = command(s, "advance", { weeks: 1 });
  }
  assert.equal(
    s.films.find((f) => f.id === r2.filmId).stage,
    "Filming",
    "Queued film should automatically enter Filming once actor and capacity are free",
  );
});

test("2.6 Creative teams support optional co-writers and producers with craft & budget bonuses", () => {
  let s = start({ cash: 200000 }, 111);
  const [w1, w2] = pickFree(s, "Writer", 2);
  s = command(s, "create", {
    title: "Team Effort",
    genre: w1.genre,
    premise: "Creative team test",
    budget: 5000,
  });
  const filmId = s.films.at(-1).id;
  s = command(s, "write", {
    id: filmId,
    writer: w1.id,
    coWriter: w2.id,
    price: w1.fee,
    weeks: 5,
  });
  assert.equal(s.films.find((f) => f.id === filmId).coWriter, w2.id);
  while (s.films.find((f) => f.id === filmId).stage === "Writing") {
    s = command(s, "advance", { weeks: 1 });
  }
  s = command(s, "approve", { id: filmId });

  const dir = pickFree(s, "Director", 1)[0];
  const [a1, a2] = pickFree(s, "Actor", 2);
  const prod = s.producers.find((p) => p.id === 12) || s.producers[0];
  const withoutProd = quote(s, {
    id: filmId,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    budget: 40000,
    weeks: 6,
  });
  const withProd = quote(s, {
    id: filmId,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    producer: prod.id,
    budget: 40000,
    weeks: 6,
  });
  assert.ok(withProd.remaining < withoutProd.remaining, "Strong producer should tighten shoot budget");
  s = command(s, "shoot", {
    id: filmId,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    producer: prod.id,
    budget: 40000,
    weeks: 4,
  });
  assert.equal(s.films.find((f) => f.id === filmId).producer, prod.id);
  while (true) {
    const f = s.films.find((x) => x.id === filmId);
    if (f.event) {
      s = command(s, "resolve", { id: filmId, choice: "pay" });
      continue;
    }
    if (f.stage === "Post") break;
    s = command(s, "advance", { weeks: 1 });
  }
  assert.ok(
    s.producers.find((p) => p.id === prod.id).credits.includes("Team Effort"),
    "Producer should receive credit and be freed on wrap",
  );
  assert.equal(s.producers.find((p) => p.id === prod.id).job, null);
});

test("Save compatibility: pre-overhaul save migrates idempotently without altering completed films or RNG", () => {
  let s = start({ cash: 200000 }, 121);
  // Simulate a pre-overhaul save missing new fields
  delete s.facilities;
  delete s.producers;
  delete s.eraCalibrated;
  const seedBefore = s.seed;
  const peopleCountBefore = s.people.length;

  const m1 = migrate(structuredClone(s));
  const m2 = migrate(structuredClone(m1));
  assert.deepEqual(m2, m1, "migrate() must be strictly idempotent");
  assert.equal(m2.seed, seedBefore, "migrate() must not advance s.seed");
  assert.equal(m2.people.length, peopleCountBefore, "migrate() must preserve talent roster IDs");
  assert.equal(filmingCapacity(m2), 2);
  assert.ok(Array.isArray(m2.producers) && m2.producers.length >= 10);
  assert.ok(encode(m2).length > 0, "Migrated save must encode cleanly");
});
