import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, gross, profit } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  primaryBrandOf,
  participatingBrandsOf,
  filmUniverse,
  universeStats,
  franchiseStats,
  studioFinancialSummary,
  universePowerModifier,
  getUniverse,
  getPhase,
} from "../work/studio-empire/universes.js";
import { inspectDeal } from "../work/studio-empire/agreements.js";
import { authorize } from "../work/studio-empire/empire.js";

function setupStudio(seed = 2026) {
  let s = create({ studio: "Apex Studios", producer: "Austin Buhl", year: 2020, level: 1, cash: 200000 }, seed);
  s.cash = 2_000_000;
  const act = (a, d = {}) => {
    s = command(s, a, d);
    return s;
  };
  const state = () => s;
  const findTalent = (role, skip = 0) =>
    s.people.filter((p) => p.role === role && !p.retired && !(p.debutWeek > s.week))[skip];
  return { act, state, findTalent };
}

function produceAndRelease(act, state, findTalent, opts) {
  const {
    title,
    brand,
    other,
    crossoverBrands = [],
    kind = "Original",
    universe,
    sagaId,
    phaseId,
    castChars = [],
    budget = 15000,
    ads = 4000,
    audienceScore,
    domGross,
    intGross,
  } = opts;
  const createPayload = {
    title,
    genre: "Action",
    premise: title + " premise",
    budget,
    kind,
    brand: brand ?? "",
    other: other ?? "",
    universe: universe ?? "",
    sagaId: sagaId ?? "",
    phaseId: phaseId ?? "",
  };
  for (const cb of crossoverBrands) createPayload["crossover_" + cb] = "on";
  act("create", createPayload);
  const film = () => state().films.find((f) => f.title === title);
  const writer = findTalent("Writer", 0);
  const director = findTalent("Director", 0);
  act("write", { id: film().id, writer: writer.id, weeks: 6, price: Math.max(500, writer.fee * 2) });
  for (let i = 0; i < 20 && film().stage === "Writing"; i++) act("advance", { weeks: 1 });
  act("approve", { id: film().id });

  const actors = [];
  for (let i = 0; i < Math.max(2, castChars.length); i++) {
    actors.push(findTalent("Actor", i));
  }
  const shootPayload = {
    id: film().id,
    director: director.id,
    budget,
    weeks: 3,
  };
  actors.forEach((a, idx) => {
    const slot = idx + 1;
    shootPayload["actor_" + slot] = a.id;
    shootPayload["role_" + slot] = idx === 0 ? "Lead" : "Supporting";
    if (castChars[idx]) {
      shootPayload["charId_" + slot] = castChars[idx].id;
      shootPayload["char_" + slot] = castChars[idx].name;
    }
  });
  act("shoot", shootPayload);
  for (let i = 0; i < 20 && film().stage !== "Post"; i++) {
    if (film().event) act("resolve", { id: film().id, choice: "cut" });
    act("advance", { weeks: 1 });
  }
  act("post", {
    id: film().id,
    effects: 100,
    editing: 100,
    reshoots: 0,
    testing: 0,
    sound: 50,
  });
  for (let i = 0; i < 20 && film().stage !== "Marketing"; i++) {
    if (film().event) act("resolve", { id: film().id, choice: "cut" });
    act("advance", { weeks: 1 });
  }
  act("market", { id: film().id, strategy: "Wide", ads, wait: 2 });
  // Advance until film enters Library
  for (let i = 0; i < 40; i++) {
    if (film().stage === "Library") break;
    act("advance", { weeks: 1 });
  }
  if (audienceScore != null) film().audienceScore = audienceScore;
  if (domGross != null) film().dom = domGross;
  if (intGross != null) film().int = intGross;
  return film();
}

test("1-5 & 9: MCU + Star Wars + Standalone hierarchy, crossover primary vs participating separation, and ZERO double-counting", () => {
  const { act, state, findTalent } = setupStudio(42);

  // 1. Create MCU with Iron Man, Thor, Captain America, and Avengers
  act("createUniverse", { title: "Marvel Cinematic Universe", description: "Earth-616 film universe" });
  const mcuId = state().universes[0].id;
  act("createBrandInUniverse", { universe: mcuId, title: "Iron Man", description: "Armored genius", characters: "Tony Stark", canon: "MCU" });
  act("createBrandInUniverse", { universe: mcuId, title: "Thor", description: "God of Thunder", characters: "Thor Odinson", canon: "MCU" });
  act("createBrandInUniverse", { universe: mcuId, title: "Captain America", description: "Super soldier", characters: "Steve Rogers", canon: "MCU" });
  act("createBrandInUniverse", { universe: mcuId, title: "Avengers", description: "Earth's Mightiest Heroes", characters: "Ensemble", canon: "MCU" });

  const ironManId = state().brands.find((b) => b.title === "Iron Man").id;
  const thorId = state().brands.find((b) => b.title === "Thor").id;
  const capId = state().brands.find((b) => b.title === "Captain America").id;
  const avengersId = state().brands.find((b) => b.title === "Avengers").id;

  // 2. Organize into multiple Sagas & Phases independently of franchise ownership
  act("createSaga", { universe: mcuId, title: "Infinity Saga", description: "Phases 1-3" });
  act("createSaga", { universe: mcuId, title: "Multiverse Saga", description: "Phases 4-6" });
  const infSagaId = state().universes[0].sagas[0].id;
  const multiSagaId = state().universes[0].sagas[1].id;
  act("createPhase", { universe: mcuId, saga: infSagaId, title: "Phase One", description: "Origins & Assembly" });
  act("createPhase", { universe: mcuId, saga: infSagaId, title: "Phase Two", description: "Expansion" });
  act("createPhase", { universe: mcuId, saga: multiSagaId, title: "Phase Four", description: "New Era" });
  const phase1Id = state().universes[0].sagas[0].phases[0].id;

  // Register characters originating in their respective franchises
  act("character", { brand: ironManId, title: "Tony Stark", description: "Billionaire inventor" });
  act("character", { brand: thorId, title: "Thor Odinson", description: "Asgardian prince" });
  act("character", { brand: capId, title: "Steve Rogers", description: "First Avenger" });
  const tony = state().characters.find((c) => c.name === "Tony Stark");
  const thor = state().characters.find((c) => c.name === "Thor Odinson");
  const steve = state().characters.find((c) => c.name === "Steve Rogers");

  // 4. Create a second independent Shared Universe (Star Wars)
  act("createUniverse", { title: "Star Wars", description: "Galaxy far, far away" });
  const swId = state().universes[1].id;
  act("createBrandInUniverse", { universe: swId, title: "Mainline Star Wars", description: "Skywalker Saga", characters: "Luke", canon: "Canon" });
  const swBrandId = state().brands.find((b) => b.title === "Mainline Star Wars").id;

  // 5. Create a Standalone franchise & a Standalone film outside either universe
  act("brand", { title: "James Bond", description: "007", characters: "James Bond", canon: "Standalone" });
  const bondId = state().brands.find((b) => b.title === "James Bond").id;
  assert.equal(state().brands[bondId].universe, null);

  // Produce films: Iron Man (MCU Phase 1), The Avengers Crossover (Primary: Avengers, Participating: Iron Man + Thor + Cap), Star Wars, Bond, and Standalone Original
  const fIron = produceAndRelease(act, state, findTalent, {
    title: "Iron Man",
    brand: ironManId,
    universe: mcuId,
    sagaId: infSagaId,
    phaseId: phase1Id,
    castChars: [tony],
  });
  const fAvengers = produceAndRelease(act, state, findTalent, {
    title: "The Avengers",
    brand: avengersId,
    crossoverBrands: [ironManId, thorId, capId],
    kind: "Crossover",
    universe: mcuId,
    sagaId: infSagaId,
    phaseId: phase1Id,
    castChars: [tony, thor, steve],
  });
  const fSW = produceAndRelease(act, state, findTalent, {
    title: "Star Wars: New Dawn",
    brand: swBrandId,
    universe: swId,
  });
  const fBond = produceAndRelease(act, state, findTalent, {
    title: "Bond: Zero Hour",
    brand: bondId,
  });
  const fSolo = produceAndRelease(act, state, findTalent, {
    title: "Original Prestige",
  });

  // 3. Verify primary franchise vs participating crossover franchises vs parent universe
  assert.equal(primaryBrandOf(fAvengers), avengersId);
  assert.deepEqual(participatingBrandsOf(fAvengers).sort((a, b) => a - b), [ironManId, thorId, capId].sort((a, b) => a - b));
  assert.equal(filmUniverse(state(), fAvengers), mcuId);
  // Characters must keep their originating franchise!
  assert.equal(state().characters.find((c) => c.name === "Tony Stark").brand, ironManId);
  assert.equal(state().characters.find((c) => c.name === "Thor Odinson").brand, thorId);
  assert.equal(state().characters.find((c) => c.name === "Steve Rogers").brand, capId);

  // 9. Verify ZERO double-counting at Franchise, Universe, and Studio levels!
  const ironStats = franchiseStats(state(), ironManId);
  const thorStats = franchiseStats(state(), thorId);
  const capStats = franchiseStats(state(), capId);
  const avengStats = franchiseStats(state(), avengersId);
  const mcuStats = universeStats(state(), mcuId);
  const swStats = universeStats(state(), swId);
  const bondStats = franchiseStats(state(), bondId);
  const studioSum = studioFinancialSummary(state());

  // Iron Man franchise stats include ONLY Iron Man (NOT Avengers!), while listing Avengers as crossover appearance
  assert.equal(ironStats.worldwide, gross(fIron));
  assert.equal(ironStats.crossoverAppearances.length, 1);
  assert.equal(ironStats.crossoverAppearances[0].id, fAvengers.id);
  // Thor & Cap had 0 primary films, 1 crossover appearance each
  assert.equal(thorStats.worldwide, 0);
  assert.equal(thorStats.crossoverAppearances.length, 1);
  assert.equal(capStats.worldwide, 0);
  // Avengers owns The Avengers financials
  assert.equal(avengStats.worldwide, gross(fAvengers));
  // MCU aggregates Iron Man + Avengers ONCE (never double-counting Avengers across Iron Man/Thor/Cap!)
  assert.equal(mcuStats.worldwide, gross(fIron) + gross(fAvengers));
  assert.equal(mcuStats.releasedCount, 2);
  // Star Wars is completely independent
  assert.equal(swStats.worldwide, gross(fSW));
  assert.equal(swStats.releasedCount, 1);
  // Sum of ALL franchises + standalone films === studio total (ZERO double-counting!)
  const sumAllFranchiseWW = state().brands.reduce((acc, b) => acc + franchiseStats(state(), b.id).worldwide, 0);
  const standaloneWW = gross(fSolo);
  assert.equal(sumAllFranchiseWW + standaloneWW, studioSum.worldwide);
  assert.equal(
    mcuStats.worldwide + swStats.worldwide + bondStats.worldwide + standaloneWW,
    studioSum.worldwide,
  );
});

test("6 & 7: Announce 7-film Phase at Comic-Con without funding production, surprise hype, per-film reactions & schedule edits without duplication", () => {
  const { act, state } = setupStudio(77);
  const cashStart = state().cash;

  act("createUniverse", { title: "MCU", description: "Shared universe" });
  const mcuId = state().universes[0].id;
  act("createBrandInUniverse", { universe: mcuId, title: "Iron Man", description: "", characters: "", canon: "" });
  const ironId = state().brands[0].id;
  act("createSaga", { universe: mcuId, title: "Infinity Saga", description: "" });
  const sagaId = state().universes[0].sagas[0].id;
  act("createPhase", { universe: mcuId, saga: sagaId, title: "Phase One", description: "" });
  const phase1Id = state().universes[0].sagas[0].phases[0].id;
  act("createPhase", { universe: mcuId, saga: sagaId, title: "Phase Two", description: "" });
  const phase2Id = state().universes[0].sagas[0].phases[1].id;

  // Create 7 conceptual roadmap entries (zero production funding committed!)
  const titles = [
    "Iron Man",
    "Incredible Hulk",
    "Iron Man 2",
    "Thor",
    "Captain America",
    "The Avengers",
    "Secret Project X",
  ];
  titles.forEach((t, i) => {
    act("plan", {
      brand: ironId,
      universe: mcuId,
      phaseId: phase1Id,
      title: t,
      kind: i === 5 ? "Crossover" : "Original",
      group: "Phase",
      arc: "Phase One",
      wait: 40 + i * 20,
      secret: i === 6,
    });
  });

  // No production budgets committed; all 7 are internal studio plans (not public)
  assert.equal(state().films.length, 0);
  assert.equal(state().cash, cashStart);
  assert.equal(state().plans.filter((r) => !r.public).length, 7);
  assert.equal(state().plans[6].secret, true);

  // Advance to San Diego Comic-Con (week % 52 === 28)
  for (let i = 0; i < 60 && state().week % 52 !== 28; i++) act("advance", { weeks: 1 });
  assert.equal(state().week % 52, 28);

  // Present entire Phase One at Comic-Con with Phase reveal + Surprise announcement
  act("present", {
    eventWeek: state().week,
    phaseId: phase1Id,
    a11: "on", // Phase reveal
    a13: "on", // Surprise announcement
  });

  // All 7 plans are now public, secret cleared, zero films funded, and per-film reactions recorded!
  assert.equal(state().films.length, 0);
  assert.equal(state().plans.filter((r) => r.public).length, 7);
  assert.equal(state().plans[6].secret, false);
  const pres = state().presentations.at(-1);
  assert.equal(pres.perFilmReactions.length, 7);
  assert.equal(pres.perFilmReactions[6].surprise, true);

  // 7. Edit release schedule and move entry to Phase Two without duplicating projects
  const p7 = state().plans[6];
  const oldDue = p7.due;
  act("revisePlan", { id: p7.id, wait: 180 });
  assert.ok(state().plans.find((r) => r.id === p7.id).due > oldDue);
  act("moveToPhase", { targetType: "plan", targetId: p7.id, universe: mcuId, phaseId: phase2Id });
  assert.equal(state().plans.find((r) => r.id === p7.id).phaseId, phase2Id);
  assert.equal(state().plans.length, 7);
});

test("8: Conclude saga while continuing universe, franchise hiatus fatigue recovery, and universe/franchise reboot", () => {
  const { act, state } = setupStudio(99);
  act("createUniverse", { title: "Cosmic Verse", description: "Sci-fi universe" });
  const uId = state().universes[0].id;
  act("createBrandInUniverse", { universe: uId, title: "Star Knights", description: "", characters: "", canon: "" });
  const bId = state().brands[0].id;
  act("createSaga", { universe: uId, title: "Dark Star Saga", description: "" });
  const sagaId = state().universes[0].sagas[0].id;
  act("createPhase", { universe: uId, saga: sagaId, title: "Chapter 1", description: "" });

  // Conclude saga — universe stays Active and gets momentum/recognition bump
  act("concludeSaga", { universe: uId, saga: sagaId });
  assert.equal(state().universes[0].sagas[0].status, "Concluded");
  assert.equal(state().universes[0].status, "Active");

  // Franchise hiatus accelerates fatigue recovery
  state().brands[bId].fatigue = 60;
  act("franchiseHiatus", { brand: bId, active: true });
  assert.equal(state().brands[bId].hiatus, true);
  act("advance", { weeks: 12 });
  assert.ok(state().brands[bId].fatigue <= 42, "Hiatus should significantly reduce fatigue");

  // Reboot franchise retains ~72% recognition and resets fatigue
  state().brands[bId].recognition = 80;
  state().brands[bId].fatigue = 55;
  act("rebootFranchise", { brand: bId });
  assert.equal(state().brands[bId].fatigue, 0);
  assert.equal(state().brands[bId].recognition, Math.round(80 * 0.72));
  assert.equal(state().brands[bId].rebootCount, 1);

  // Reboot universe retains ~72% recognition and resets universe fatigue
  state().universes[0].recognition = 90;
  state().universes[0].fatigue = 70;
  act("rebootUniverse", { id: uId });
  assert.equal(state().universes[0].fatigue, 0);
  assert.equal(state().universes[0].recognition, Math.round(90 * 0.72));
  assert.equal(state().universes[0].status, "Active");
});

test("10: Pre-Phase-2 save migrates idempotently without losing data or auto-merging franchises", () => {
  let s = create({ studio: "Legacy Studio", producer: "Austin", year: 2020, level: 1, cash: 200000 }, 123);
  s.cash = 1_000_000;
  s = command(s, "brand", { title: "Standalone A", description: "A", characters: "Hero A", canon: "A" });
  s = command(s, "brand", { title: "Standalone B", description: "B", characters: "Hero B", canon: "B" });
  // Simulate pre-Phase-2 save snapshot by stripping new fields
  delete s.universes;
  for (const b of s.brands) {
    delete b.universe;
    delete b.hiatus;
    delete b.hiatusSince;
    delete b.rebootCount;
  }
  const seedBefore = s.seed;
  const m1 = migrate(structuredClone(s));
  const m2 = migrate(structuredClone(m1));
  assert.deepEqual(m1.universes, []);
  assert.equal(m1.brands[0].universe, null);
  assert.equal(m1.brands[1].universe, null);
  assert.equal(m1.seed, seedBefore, "Migration must not advance RNG");
  assert.deepEqual(m1, m2, "Migration must be strictly idempotent");
});

test("11: Universe-wide talent agreements, recasting, variants, post-credits, granular IP rights, trailer/social/advance tickets, marketing decay, FYC focus", () => {
  const { act, state, findTalent } = setupStudio(314);
  act("createUniverse", { title: "MCU", description: "" });
  const mcuId = state().universes[0].id;
  act("createBrandInUniverse", { universe: mcuId, title: "Iron Man", description: "", characters: "", canon: "" });
  act("createBrandInUniverse", { universe: mcuId, title: "Spider-Man", description: "", characters: "", canon: "" });
  act("brand", { title: "Outside Franchise", description: "Standalone IP", characters: "Agent X", canon: "Standalone" });
  const ironId = state().brands[0].id;
  const spideyId = state().brands[1].id;
  const outsideId = state().brands[2].id;

  // Character, variant, and recasting
  const actor1 = findTalent("Actor", 0);
  const actor2 = findTalent("Actor", 1);
  act("character", { brand: ironId, title: "Tony Stark", description: "Original", actor: actor1.id });
  const tony = state().characters[0];
  tony.pop = 70;
  act("character", { brand: ironId, title: "Superior Tony", description: "Multiverse", variantOf: tony.id, variantLabel: "Earth-838" });
  const variant = state().characters[1];
  assert.equal(variant.status, "Alternate");
  assert.equal(variant.variantOf, tony.id);
  act("recastCharacter", { id: tony.id, actor: actor2.id, note: "Fresh take" });
  assert.equal(state().characters[0].primaryActor, actor2.id);
  assert.equal(state().characters[0].recastHistory.length, 1);

  // Universe-wide talent agreement: eligible for BOTH Iron Man & Spider-Man, NOT Outside Franchise!
  act("proposeDeal", {
    person: actor1.id,
    universe: mcuId,
    count: 3,
    options: 0,
    base: actor1.fee,
    signing: 0,
    raise: 5,
    bonus: 0,
    backend: 0,
    start: 0,
    end: 300,
    penalty: 25,
    Lead: "on",
    Supporting: "on",
  });
  const dealId = state().agreements.at(-1).id;
  act("submitDeal", { id: dealId });
  // Force accept if negotiated/countered
  const agr = state().agreements.find((a) => a.id === dealId);
  agr.status = "Active";

  const mockSpidey = { id: 9001, brands: [spideyId], primaryBrand: spideyId, participatingBrands: [], universe: mcuId, kind: "Original" };
  const mockOutside = { id: 9002, brands: [outsideId], primaryBrand: outsideId, participatingBrands: [], universe: null, kind: "Original" };
  assert.ok(inspectDeal(state(), mockSpidey, actor1, 1, { role: "Lead" }).match, "Universe deal must apply to Spider-Man in MCU");
  assert.equal(inspectDeal(state(), mockOutside, actor1, 1, { role: "Lead" }).match, null, "Universe deal must NOT apply outside MCU");

  // Granular IP rights: Standalone blocks Sequel until upgraded via upgradeRights!
  const ip = state().empire.ips[0];
  act("secure", { id: ip.id, term: "Exclusive", rightsScope: "Standalone" });
  const ipBrand = state().empire.ips[0].brand;
  assert.equal(state().empire.ips[0].rightsScope, "Standalone");
  // Simulate first film exists, second film as Sequel should fail authorize() until upgraded
  const mockSeq = { id: 9999, brands: [ipBrand], primaryBrand: ipBrand, participatingBrands: [], kind: "Sequel", stage: "Casting", castMeta: [] };
  assert.throws(() => authorize(state(), mockSeq), /Standalone adaptation rights/);
  act("upgradeRights", { id: ip.id, rightsScope: "Sequel" });
  assert.equal(state().empire.ips[0].rightsScope, "Sequel");
  assert.doesNotThrow(() => authorize(state(), mockSeq));

  // Post-credit scene + Marketing timing decay + Trailer views + Social + Advance tickets + FYC focus
  act("plan", { brand: spideyId, universe: mcuId, title: "Spider-Man 2", kind: "Sequel", group: "Phase", arc: "Phase 2", wait: 80 });
  const teasedPlan = state().plans.at(-1);

  act("create", { title: "Iron Man: Dawn", genre: "Action", premise: "Hero rises", budget: 20000, kind: "Original", brand: ironId, universe: mcuId });
  const f = () => state().films.find((x) => x.title === "Iron Man: Dawn");
  act("addPostCredit", { film: f().id, teaseType: "plan", targetId: teasedPlan.id, note: "Spidey cameo tease" });
  assert.equal(f().postCredits.length, 1);

  const w = findTalent("Writer", 0);
  const dir = findTalent("Director", 0);
  act("write", { id: f().id, writer: w.id, weeks: 6, price: Math.max(500, w.fee * 2) });
  for (let i = 0; i < 20 && f().stage === "Writing"; i++) act("advance", { weeks: 1 });
  act("approve", { id: f().id });
  act("shoot", { id: f().id, director: dir.id, actor_1: actor2.id, role_1: "Lead", actor_2: findTalent("Actor", 2).id, role_2: "Supporting", budget: 20000, weeks: 3 });
  assert.ok(f().castingReception?.sentiment, "Casting reception should be evaluated on shoot");
  for (let i = 0; i < 20 && f().stage !== "Post"; i++) {
    if (f().event) act("resolve", { id: f().id, choice: "cut" });
    act("advance", { weeks: 1 });
  }
  act("post", { id: f().id, effects: 100, editing: 100, reshoots: 0, testing: 0, sound: 50 });
  for (let i = 0; i < 20 && f().stage !== "Marketing"; i++) {
    if (f().event) act("resolve", { id: f().id, choice: "cut" });
    act("advance", { weeks: 1 });
  }
  // Schedule 22 weeks out to test premature marketing decay vs optimal window
  act("market", { id: f().id, strategy: "Wide", ads: 4000, wait: 22 });
  // Premature TV spot (18 weeks before release -> decayed) vs optimal TV spot (3 weeks before release)
  act("spot", { id: f().id, kind: "TV advertising", target: "Adults", cost: 1000, before: 18 });
  act("spot", { id: f().id, kind: "TV advertising", target: "Adults", cost: 1000, before: 3 });
  act("spot", { id: f().id, kind: "Official trailer", target: "Adults", cost: 1500, before: 4 });
  act("spot", { id: f().id, kind: "Social media", target: "Adults", cost: 500, before: 2 });
  assert.ok(f().spots[0].timingFactor < 1, "Premature campaign spot should be penalized by timing decay");
  assert.equal(f().spots[0].timingNote, "Too early — decayed");
  assert.equal(f().spots[1].timingFactor, 1, "Optimal window spot should have full timingFactor");

  // Advance to release -> trailerViews, socialEngagement, advanceTickets, and post-credit tease fire!
  const buzzBeforeTease = teasedPlan.buzz || 0;
  for (let i = 0; i < 30 && f().stage === "Scheduled"; i++) act("advance", { weeks: 1 });
  assert.ok((f().trailerViews || 0) > 0, "Trailer views should be recorded");
  assert.ok((f().socialEngagement || 0) > 0, "Social engagement should be recorded");
  assert.ok((f().advanceTickets || 0) > 0, "Advance ticket sales should be recorded");
  assert.ok(state().plans.find((r) => r.id === teasedPlan.id).buzz > buzzBeforeTease, "Post-credit scene should boost teased plan buzz on release");

  // Targeted FYC Awards Campaigning
  if (!f().entered && Math.floor(f().release / 52) === Math.floor(state().week / 52)) {
    act("consider", { id: f().id, cost: 300, fycFocus: "Acting" });
    assert.equal(f().fycFocus, "Acting");
    assert.ok(f().fycSpend >= 300);
  }
});

test("12: Shared universe simulation — affiliation does not guarantee hit on bad film, and universe fatigue penalizes overload", () => {
  const { act, state } = setupStudio(555);
  act("createUniverse", { title: "MegaVerse", description: "Big IP universe" });
  const uId = state().universes[0].id;
  state().universes[0].recognition = 95;
  state().universes[0].momentum = 50;
  state().universes[0].fatigue = 0;
  const goodFilm = { id: 1, brands: [], primaryBrand: null, participatingBrands: [], universe: uId, quality: 85, kind: "Original" };
  const badFilm = { id: 2, brands: [], primaryBrand: null, participatingBrands: [], universe: uId, quality: 25, kind: "Original" };
  const goodMod = universePowerModifier(state(), goodFilm);
  const badMod = universePowerModifier(state(), badFilm);
  assert.ok(goodMod > 0.1, "Strong universe + good film should give meaningful boost");
  assert.ok(badMod < goodMod * 0.4, "Low-quality film must not ride universe affiliation to a guaranteed hit");
  // Universe fatigue drags performance down
  state().universes[0].fatigue = 90;
  state().universes[0].momentum = -20;
  const fatiguedMod = universePowerModifier(state(), goodFilm);
  assert.ok(fatiguedMod < goodMod, "Universe-wide fatigue should reduce universe modifier");
});
