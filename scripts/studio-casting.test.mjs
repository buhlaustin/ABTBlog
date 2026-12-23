import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, quote, fee, gross, free } from "../work/studio-empire/engine.js";
import {
  castEntries,
  castPopularity,
  MAX_CAST,
} from "../work/studio-empire/casting.js";
import {
  salary,
  remaining,
  inspectDeal,
} from "../work/studio-empire/agreements.js";
import { actingCandidates, eligible, seasonWeek } from "../work/studio-empire/season.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { encode } from "../work/studio-empire/saves.js";

function freshStudio(cash = 500000) {
  const s = create(
    {
      studio: "Ensemble Pictures",
      producer: "Austin",
      level: 0,
      year: 2026,
      cash: 50000,
    },
    42,
  );
  s.cash = cash;
  return s;
}

function getByRole(s, role, count = 1, predicate = () => true) {
  const list = s.people.filter(
    (p) => p.role === role && free(s, p) && predicate(p),
  );
  assert.ok(list.length >= count, "Need at least " + count + " " + role + "s");
  return list.slice(0, count);
}

function developToCasting(s, opts = {}) {
  const writer = getByRole(s, "Writer", 1)[0];
  s = command(s, "create", {
    title: opts.title || "Test Film",
    genre: opts.genre || "Action",
    premise: opts.premise || "High stakes test",
    budget: opts.budget || 2000,
    brand: opts.brand ?? "",
    other: opts.other ?? "",
    brands: opts.brands,
    kind: opts.kind || "Original",
  });
  const film = s.films.at(-1);
  s = command(s, "write", {
    id: film.id,
    writer: writer.id,
    price: fee(writer) * 2,
    weeks: 4,
  });
  s = command(s, "advance", { weeks: 4 });
  s = command(s, "approve", { id: film.id });
  return { s, filmId: film.id };
}

function releaseFilm(s, filmId) {
  const f = () => s.films.find((x) => x.id === filmId);
  while (f().stage === "Filming") {
    if (f().event) s = command(s, "resolve", { id: filmId, choice: "pay" });
    s = command(s, "advance", { weeks: 1 });
  }
  assert.equal(f().stage, "Post");
  s = command(s, "post", {
    id: filmId,
    editing: 100,
    effects: 100,
    sound: 80,
    testing: 40,
    reshoots: 0,
  });
  while (f().stage === "Finishing") s = command(s, "advance", { weeks: 1 });
  assert.equal(f().stage, "Marketing");
  s = command(s, "market", {
    id: filmId,
    strategy: "Wide",
    ads: 1000,
    wait: 2,
  });
  while (f().stage === "Scheduled" || f().stage === "In theaters") {
    s = command(s, "advance", { weeks: 1 });
  }
  assert.equal(f().stage, "Library");
  return s;
}

test("traditional two-actor film works via legacy API and new cast API", () => {
  let s = freshStudio();
  const dir = getByRole(s, "Director", 1)[0];
  const [a1, a2] = getByRole(s, "Actor", 2);
  let res = developToCasting(s, { title: "Classic Duo" });
  s = res.s;
  s = command(s, "shoot", {
    id: res.filmId,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    budget: 2000,
    weeks: 4,
  });
  const f = s.films.find((x) => x.id === res.filmId);
  assert.deepEqual(f.cast, [dir.id, a1.id, a2.id]);
  assert.equal(f.castMeta.length, 2);
  assert.equal(f.castMeta[0].role, "Lead");
  assert.equal(f.castMeta[1].role, "Supporting");
  s = releaseFilm(s, res.filmId);
  assert.ok(gross(s.films.find((x) => x.id === res.filmId)) > 0);
});

test("single-actor solo film shoots, wraps, publishes press and releases cleanly", () => {
  let s = freshStudio();
  const dir = getByRole(s, "Director", 1)[0];
  const [solo] = getByRole(s, "Actor", 1);
  let res = developToCasting(s, { title: "One Woman Show", genre: "Drama" });
  s = res.s;
  s = command(s, "shoot", {
    id: res.filmId,
    director: dir.id,
    cast: [
      { actor: solo.id, role: "Lead", character: "Elena Vance" },
      { actor: "", role: "Supporting", character: "" }, // empty optional slot ignored
    ],
    budget: 1500,
    weeks: 4,
  });
  const f = s.films.find((x) => x.id === res.filmId);
  assert.deepEqual(f.cast, [dir.id, solo.id]);
  assert.deepEqual(f.castMeta, [{ role: "Lead", character: "Elena Vance" }]);
  s = releaseFilm(s, res.filmId);
  const done = s.films.find((x) => x.id === res.filmId);
  assert.equal(done.stage, "Library");
  assert.ok(done.quality >= 1 && done.quality <= 100);
});

test("cast size enforces 1..10 cap and rejects duplicates or 11 actors", () => {
  let s = freshStudio();
  const dir = getByRole(s, "Director", 1)[0];
  const actors = getByRole(s, "Actor", 11);
  let res = developToCasting(s, { title: "Cap Check" });
  s = res.s;

  assert.throws(
    () =>
      quote(s, {
        id: res.filmId,
        director: dir.id,
        cast: [],
        budget: 2000,
      }),
    /between 1 and 10/,
  );

  assert.throws(
    () =>
      quote(s, {
        id: res.filmId,
        director: dir.id,
        cast: actors.map((a) => ({ actor: a.id, role: "Supporting" })),
        budget: 2000,
      }),
    /between 1 and 10/,
  );

  assert.throws(
    () =>
      quote(s, {
        id: res.filmId,
        director: dir.id,
        cast: [
          { actor: actors[0].id, role: "Lead" },
          { actor: actors[0].id, role: "Supporting" },
        ],
        budget: 2000,
      }),
    /different actors/,
  );

  // Exactly 10 actors succeeds
  const q10 = quote(s, {
    id: res.filmId,
    director: dir.id,
    cast: actors.slice(0, MAX_CAST).map((a, i) => ({
      actor: a.id,
      role: i < 2 ? "Lead" : i < 8 ? "Supporting" : "Cameo",
      character: "Hero " + (i + 1),
    })),
    budget: 5000,
  });
  assert.equal(q10.cast.length, 11); // 1 director + 10 actors
  assert.equal(q10.castMeta.length, 10);
});

test("diminishing returns prevent 10 popular actors from scaling popularity linearly", () => {
  const s = freshStudio();
  const dir = getByRole(s, "Director", 1)[0];
  const actors = getByRole(s, "Actor", 10);
  for (const a of actors) a.pop = 90;

  const f1 = {
    cast: [dir.id, actors[0].id],
    castMeta: [{ role: "Lead", character: "" }],
  };
  const f2 = {
    cast: [dir.id, actors[0].id, actors[1].id],
    castMeta: [
      { role: "Lead", character: "" },
      { role: "Supporting", character: "" },
    ],
  };
  const f8 = {
    cast: [dir.id, ...actors.slice(0, 8).map((a) => a.id)],
    castMeta: actors.slice(0, 8).map((_, i) => ({
      role: i < 2 ? "Lead" : "Supporting",
      character: "",
    })),
  };
  const f10 = {
    cast: [dir.id, ...actors.map((a) => a.id)],
    castMeta: actors.map((_, i) => ({
      role: i < 2 ? "Lead" : "Supporting",
      character: "",
    })),
  };

  const p1 = castPopularity(s, f1);
  const p2 = castPopularity(s, f2);
  const p8 = castPopularity(s, f8);
  const p10 = castPopularity(s, f10);

  assert.equal(p2, 180); // exact legacy parity: 90 + 90
  assert.ok(p1 > 90 && p1 < p2, "solo star should be viable but below dual-star");
  assert.ok(p8 > p2 && p8 <= 245, "8-actor ensemble gets moderate capped lift");
  assert.ok(p10 >= p8 && p10 <= 245, "10-actor ensemble is capped");
  assert.ok(
    p10 - p8 < (p2 - p1) / 3,
    "adding actors 9 and 10 yields strong diminishing returns",
  );
});

test("eight-actor superhero crossover unites recurring characters from 4 standalone franchises and utilizes multi-film contracts", () => {
  let s = freshStudio(1500000);
  // Create 4 standalone franchises and 4 recurring characters
  const brandIds = [];
  const charIds = [];
  for (let i = 0; i < 4; i++) {
    s = command(s, "brand", {
      title: "Hero Universe " + (i + 1),
      description: "Standalone hero franchise " + (i + 1),
      characters: "Hero " + (i + 1),
      canon: "Phase 1",
    });
    const bId = s.brands.at(-1).id;
    brandIds.push(bId);
    s = command(s, "character", {
      brand: bId,
      title: "Avenger " + (i + 1),
      description: "Established hero",
    });
    charIds.push(s.characters.at(-1).id);
  }

  // Create the 8-actor crossover uniting all 4 franchises first so talent pool is fresh at Casting
  const res = developToCasting(s, {
    title: "Heroes Assemble",
    genre: "Action",
    kind: "Crossover",
    brands: brandIds,
    budget: 8000,
  });
  s = res.s;
  const dir = getByRole(s, "Director", 1)[0];
  const actors = getByRole(s, "Actor", 8);

  // Sign multi-film agreements for 3 of the actors:
  // actor 0: character-bound 4-film Lead deal with 20% compounding raise + 3% backend
  // actor 1: studio-wide 3-film Lead/Supporting deal with 10% raise + 2% backend
  // actor 7: studio-wide 3-film Lead/Supporting ONLY (no Cameo!) to verify cameo eligibility
  const signDeal = (personId, opts) => {
    const p = s.people[personId];
    s = command(s, "proposeDeal", {
      person: personId,
      count: opts.count || 3,
      options: 0,
      base: Math.max(p.fee * 2, 100),
      signing: 0,
      raise: opts.raise || 0,
      bonus: opts.bonus || 0,
      backend: opts.backend || 0,
      penalty: 25,
      start: 0,
      end: 520,
      brand: opts.brand ?? "",
      character: opts.character || "",
      exclusive: !!opts.exclusive,
      priority: !!opts.priority,
      Lead: opts.Lead ?? true,
      Supporting: opts.Supporting ?? true,
      Cameo: opts.Cameo ?? false,
      Ensemble: opts.Ensemble ?? false,
    });
    const deal = s.agreements.at(-1);
    s = command(s, "submitDeal", { id: deal.id });
    assert.equal(
      s.agreements.find((a) => a.id === deal.id).status,
      "Active",
    );
    return deal.id;
  };

  const d0 = signDeal(actors[0].id, {
    count: 4,
    raise: 20,
    backend: 3,
    brand: brandIds[0],
    character: charIds[0],
    exclusive: true,
    Lead: true,
    Supporting: false,
  });
  const d1 = signDeal(actors[1].id, {
    count: 3,
    raise: 10,
    backend: 2,
    bonus: 50,
    Lead: true,
    Supporting: true,
  });
  const d7 = signDeal(actors[7].id, {
    count: 3,
    Lead: true,
    Supporting: true,
    Cameo: false,
  });



  // Verify cameo actor's Lead/Supporting-only deal is NOT matched for a Cameo role
  const cameoCheck = inspectDeal(
    s,
    s.films.find((x) => x.id === res.filmId),
    s.people[actors[7].id],
    8,
    { role: "Cameo" },
  );
  assert.equal(cameoCheck.match, null, "Cameo must not consume Lead/Supporting-only deal");

  // Authorize 8-actor crossover shoot (3 Leads, 4 Supporting, 1 Cameo)
  s = command(s, "shoot", {
    id: res.filmId,
    director: dir.id,
    cast: [
      { actor: actors[0].id, role: "Lead", character: "Avenger 1", characterId: charIds[0] },
      { actor: actors[1].id, role: "Lead", character: "Avenger 2", characterId: charIds[1] },
      { actor: actors[2].id, role: "Lead", character: "Avenger 3", characterId: charIds[2] },
      { actor: actors[3].id, role: "Supporting", character: "Avenger 4", characterId: charIds[3] },
      { actor: actors[4].id, role: "Supporting", character: "Commander Reyes" },
      { actor: actors[5].id, role: "Supporting", character: "Dr. Chen" },
      { actor: actors[6].id, role: "Supporting", character: "Agent Voss" },
      { actor: actors[7].id, role: "Cameo", character: "Mysterious Stranger" },
    ],
    budget: 8000,
    weeks: 4,
    backend: 0,
    bonus: 0,
  });

  const film = s.films.find((x) => x.id === res.filmId);
  assert.equal(film.cast.length, 9); // 1 director + 8 actors
  assert.equal(film.castMeta.length, 8);
  assert.deepEqual(film.brands, brandIds);
  // Original standalone characters keep their original franchise brand intact!
  for (let i = 0; i < 4; i++) {
    assert.equal(s.characters.find((c) => c.id === charIds[i]).brand, brandIds[i]);
  }
  // Agreements d0 and d1 consumed appearance #1 with exact negotiated salary; d7 was NOT consumed by Cameo
  const a0 = s.agreements.find((a) => a.id === d0);
  const a1 = s.agreements.find((a) => a.id === d1);
  const a7 = s.agreements.find((a) => a.id === d7);
  assert.equal(remaining(a0), 3);
  assert.equal(remaining(a1), 2);
  assert.equal(remaining(a7), 3);
  assert.equal(film.contracts.find((t) => t.id === actors[0].id).price, salary(a0, 1));
  assert.equal(film.contracts.find((t) => t.id === actors[0].id).backend, 3);
  assert.equal(film.contracts.find((t) => t.id === actors[1].id).backend, 2);

  // Release and settle multiple backend agreements
  s = releaseFilm(s, res.filmId);
  const released = s.films.find((x) => x.id === res.filmId);
  // Force profitable revenue if needed to verify multi-backend settlement cleanly
  released.revenue = released.cost + 10000;
  released.critics = 85;
  s = command(s, "advance", { weeks: 1 });
  const finalFilm = s.films.find((x) => x.id === res.filmId);
  const c0 = finalFilm.contracts.find((t) => t.id === actors[0].id);
  const c1 = finalFilm.contracts.find((t) => t.id === actors[1].id);
  assert.ok(c0.paid > 0, "first backend agreement settled");
  assert.ok(c1.paid > 0, "second backend agreement settled");
  assert.equal(s.agreements.find((a) => a.id === d0).slots[0].done, true);
  assert.equal(s.agreements.find((a) => a.id === d1).slots[0].done, true);
});

test("replacing an individual actor during filming preserves all other cast slots and metadata", () => {
  let s = freshStudio(500000);
  const res = developToCasting(s, { title: "Recast Ensemble" });
  s = res.s;
  const dir = getByRole(s, "Director", 1)[0];
  const actors = getByRole(s, "Actor", 5);

  s = command(s, "shoot", {
    id: res.filmId,
    director: dir.id,
    cast: [
      { actor: actors[0].id, role: "Lead", character: "Alpha" },
      { actor: actors[1].id, role: "Lead", character: "Beta" },
      { actor: actors[2].id, role: "Supporting", character: "Gamma" },
      { actor: actors[3].id, role: "Cameo", character: "Delta" },
    ],
    budget: 2000,
    weeks: 6,
  });

  // Replace slot 3 (Supporting Gamma) with actors[4]
  s = command(s, "replaceActor", {
    id: res.filmId,
    slot: 3,
    actor: actors[4].id,
  });

  const f = s.films.find((x) => x.id === res.filmId);
  assert.deepEqual(f.cast, [dir.id, actors[0].id, actors[1].id, actors[4].id, actors[3].id]);
  assert.deepEqual(
    f.castMeta.map((m) => [m.role, m.character]),
    [
      ["Lead", "Alpha"],
      ["Lead", "Beta"],
      ["Supporting", "Gamma"],
      ["Cameo", "Delta"],
    ],
  );
  assert.equal(s.people[actors[2].id].job, 0, "departed actor released");
  assert.equal(s.people[actors[4].id].job, res.filmId, "replacement actor booked");
});

test("awards honor role classifications (Lead vs Supporting, Cameo excluded) and support multiple acting nominations from one film", () => {
  let s = freshStudio(1000000);
  const res = developToCasting(s, { title: "Prestige Ensemble", genre: "Drama" });
  s = res.s;
  const dir = getByRole(s, "Director", 1)[0];
  const maleActors = getByRole(s, "Actor", 4, (p) => p.category !== "Actress");
  const femaleActors = getByRole(s, "Actor", 2, (p) => p.category === "Actress");
  for (const p of [...maleActors, ...femaleActors]) p.skill = 98;
  s = command(s, "shoot", {
    id: res.filmId,
    director: dir.id,
    cast: [
      { actor: maleActors[0].id, role: "Lead", character: "King" },
      { actor: maleActors[1].id, role: "Lead", character: "Rival King" },
      { actor: maleActors[2].id, role: "Supporting", character: "Chancellor" },
      { actor: maleActors[3].id, role: "Cameo", character: "Messenger" },
      { actor: femaleActors[0].id, role: "Lead", character: "Queen" },
      { actor: femaleActors[1].id, role: "Supporting", character: "Duchess" },
    ],
    budget: 5000,
    weeks: 4,
  });

  const f = s.films.find((x) => x.id === res.filmId);
  // Check actingCandidates directly
  assert.deepEqual(
    actingCandidates(s, f, "Best Actor").map((e) => e.id),
    [maleActors[0].id, maleActors[1].id],
  );
  assert.deepEqual(
    actingCandidates(s, f, "Best Supporting Actor").map((e) => e.id),
    [maleActors[2].id],
  );
  assert.equal(
    actingCandidates(s, f, "Best Supporting Actor").some((e) => e.id === maleActors[3].id),
    false,
    "Cameo must not qualify for acting awards",
  );
  assert.deepEqual(
    actingCandidates(s, f, "Best Actress").map((e) => e.id),
    [femaleActors[0].id],
  );
  assert.deepEqual(
    actingCandidates(s, f, "Best Supporting Actress").map((e) => e.id),
    [femaleActors[1].id],
  );
  assert.equal(eligible(s, f, "Best Actor", 5), true);

  // Release in year 0, enter for awards, advance through year 1 awards season
  f.quality = 98;
  f.critics = 96;
  f.audienceScore = 94;
  f.release = 10;
  f.stage = "Library";
  f.strategy = "Wide";
  f.entered = true;
  f.campaign = 500;
  // Clear rival competition to deterministically verify both Lead Actors get nominated for Best Actor
  s.competition = [];
  s.week = 52;
  for (let w = 0; w < 14; w++) {
    s.week++;
    seasonWeek(s, () => {});
  }
  const academy = s.ceremonies.find((c) => c.index === 5);
  assert.ok(academy, "Academy ceremony ran");
  const bestActor = academy.categories.find((c) => c.cat === "Best Actor");
  assert.ok(bestActor, "Best Actor category present");
  assert.equal(bestActor.nominees.length, 2, "Both Lead Actors nominated from same film");
  assert.deepEqual(
    [...bestActor.nomineePeople].sort((a, b) => a - b),
    [maleActors[0].id, maleActors[1].id].sort((a, b) => a - b),
  );
  // Cameo actor received zero nominations
  assert.equal(s.people[maleActors[3].id].awards.length, 0);
});

test("existing two-actor save migrates idempotently, preserves completed films, and allows expanded casting on unreleased films", () => {
  let s = freshStudio(500000);
  // Produce a completed 2-actor film, then strip castMeta to simulate a pre-expansion legacy save
  let r1 = developToCasting(s, { title: "Legacy Completed" });
  s = r1.s;
  const dir = getByRole(s, "Director", 1)[0];
  const actors = getByRole(s, "Actor", 5);
  s = command(s, "shoot", {
    id: r1.filmId,
    director: dir.id,
    lead: actors[0].id,
    support: actors[1].id,
    budget: 2000,
    weeks: 4,
  });
  s = releaseFilm(s, r1.filmId);

  // Also create an unreleased film in Casting stage
  let r2 = developToCasting(s, { title: "Legacy Unreleased" });
  s = r2.s;

  const completedBefore = s.films.find((x) => x.id === r1.filmId);
  delete completedBefore.castMeta;
  const snapshotBefore = JSON.stringify({
    cast: completedBefore.cast,
    cost: completedBefore.cost,
    revenue: completedBefore.revenue,
    dom: completedBefore.dom,
    int: completedBefore.int,
    contracts: completedBefore.contracts,
  });

  // Run encode + migrate twice to confirm idempotency
  const encoded = encode(s);
  assert.ok(encoded.length > 0);
  const m1 = migrate(structuredClone(s));
  const m2 = migrate(structuredClone(m1));
  assert.deepEqual(m2, m1, "migrate must be idempotent");

  // Completed film untouched and castEntries infers [Lead, Supporting]
  const compAfter = m2.films.find((x) => x.id === r1.filmId);
  assert.equal(
    JSON.stringify({
      cast: compAfter.cast,
      cost: compAfter.cost,
      revenue: compAfter.revenue,
      dom: compAfter.dom,
      int: compAfter.int,
      contracts: compAfter.contracts,
    }),
    snapshotBefore,
  );
  assert.deepEqual(
    castEntries(compAfter).map((e) => [e.id, e.role]),
    [
      [actors[0].id, "Lead"],
      [actors[1].id, "Supporting"],
    ],
  );

  // Unreleased film in Casting stage can immediately use expanded 4-actor cast
  const dir2 = getByRole(m2, "Director", 1)[0];
  const actors2 = getByRole(m2, "Actor", 4);
  const continued = command(m2, "shoot", {
    id: r2.filmId,
    director: dir2.id,
    cast: [
      { actor: actors2[0].id, role: "Lead", character: "One" },
      { actor: actors2[1].id, role: "Lead", character: "Two" },
      { actor: actors2[2].id, role: "Supporting", character: "Three" },
      { actor: actors2[3].id, role: "Cameo", character: "Four" },
    ],
    budget: 2500,
    weeks: 4,
  });
  const unrel = continued.films.find((x) => x.id === r2.filmId);
  assert.equal(unrel.cast.length, 5);
  assert.equal(unrel.castMeta.length, 4);
});
