import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, quote, fee, free } from "../work/studio-empire/engine.js";
import {
  MAX_CAST,
  POP_WEIGHTS,
  castActingScore,
  castEntries,
  castPopularity,
  castPerson,
  parseCastInput,
} from "../work/studio-empire/casting.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { filmRolesForPerson, genreFit } from "../work/studio-empire/talent.js";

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


const previousWeights = [
  1.0, 1.0, 0.4, 0.25, 0.16, 0.1, 0.07, 0.05, 0.03, 0.02,
  0.02, 0.015, 0.015, 0.01, 0.01, 0.01, 0.008, 0.008, 0.005, 0.005,
];

function cap(raw, n) {
  if (n === 1) return raw;
  if (n === 2) return raw;
  return Math.min(245, raw <= 200 ? raw : 200 + (raw - 200) * 0.4);
}

function setup() {
  const { s, filmId } = developToCasting(freshStudio(2000000), { title: "Thirty Strong" });
  s.rules = { ...(s.rules || {}), noCapacity: true };
  const dir = getByRole(s, "Director", 1)[0];
  const actors = getByRole(s, "Actor", 31);
  const cast = actors.map((a, i) => ({
    actor: a.id,
    role: i === 0 ? "Lead" : "Supporting",
    character: "Ensemble " + (i + 1),
  }));
  return { s, filmId, dir, actors, cast };
}

function indexed(filmId, dir, cast, n) {
  const d = { id: filmId, director: String(dir.id), budget: "20000", weeks: "4" };
  for (let i = 0; i < n; i++) {
    d["actor_" + (i + 1)] = String(cast[i].actor);
    d["role_" + (i + 1)] = cast[i].role;
    d["character_" + (i + 1)] = cast[i].character;
  }
  return d;
}

function roundTrip(state) {
  const s = structuredClone(state);
  delete s.rules;
  return parseSaveFile(serializeSaveFile(s)).state;
}

function close(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 1e-9, (message || "") + " expected " + expected + ", got " + actual);
}

test("30 cast slots are accepted, billed, credited, recast, released and saved", () => {
  assert.equal(MAX_CAST, 30);
  let { s, filmId, dir, actors, cast } = setup();
  const form = indexed(filmId, dir, cast, 30);
  const parsed = parseCastInput(form);
  assert.equal(parsed.length, 30);
  assert.deepEqual(parsed.map((e) => e.slot), Array.from({ length: 30 }, (_, i) => i + 1));

  const q = quote(s, form);
  const structured = quote(s, { id: filmId, director: dir.id, cast: cast.slice(0, 30), budget: 20000, weeks: 4 });
  assert.equal(q.cast.length, 31);
  assert.equal(q.fees.length, 31);
  assert.deepEqual(structured.cast.map((p) => p.id), q.cast.map((p) => p.id));
  assert.ok(q.fees.every((x) => x > 0), "every cast member is charged");

  s = command(s, "shoot", form);
  let f = s.films.find((x) => x.id === filmId);
  assert.deepEqual(f.cast, [dir.id, ...actors.slice(0, 30).map((a) => a.id)]);
  assert.equal(f.castMeta.length, 30);
  assert.equal(f.castMeta[29].character, "Ensemble 30");
  for (let i = 0; i < 30; i++) {
    const contract = f.contracts.find((t) => t.id === actors[i].id);
    assert.ok(contract, "contract for slot " + (i + 1));
    assert.ok(filmRolesForPerson(f, actors[i].id).includes("Actor"));
  }

  s = command(s, "replaceActor", { id: filmId, slot: 30, actor: actors[30].id });
  f = s.films.find((x) => x.id === filmId);
  assert.equal(f.cast[30], actors[30].id);
  assert.deepEqual(f.cast.slice(1, 30), actors.slice(0, 29).map((a) => a.id));

  s = roundTrip(s);
  f = s.films.find((x) => x.id === filmId);
  assert.equal(castEntries(f).length, 30);
  assert.equal(f.castMeta[29].character, "Ensemble 30");

  s = releaseFilm(s, filmId);
  const done = roundTrip(s).films.find((x) => x.id === filmId);
  assert.equal(done.stage, "Library");
  assert.deepEqual(done.cast, [dir.id, ...actors.slice(0, 29).map((a) => a.id), actors[30].id]);
  assert.equal(done.castMeta.length, 30);
});

test("a 31st cast member is rejected without changing the game", () => {
  const { s, filmId, dir, cast } = setup();
  const before = structuredClone(s);
  for (const value of [cast, JSON.stringify(cast)]) {
    const d = { id: filmId, director: dir.id, cast: value, budget: 20000, weeks: 4 };
    assert.throws(() => quote(s, d), /between 1 and 30/);
    assert.throws(() => command(s, "shoot", d), /between 1 and 30/);
  }
  assert.deepEqual(s, before);
  const parsed = parseCastInput(indexed(filmId, dir, cast, 31));
  assert.equal(parsed.length, 30);
  assert.ok(!parsed.some((e) => e.actor === cast[30].actor));
});

test("cast contribution for every size from 1 to 20 matches the previous values", () => {
  assert.deepEqual(POP_WEIGHTS.slice(0, 20), previousWeights);
  const s = freshStudio();
  const dir = getByRole(s, "Director")[0];
  const actors = getByRole(s, "Actor", 30);
  actors.forEach((a, i) => {
    a.pop = 40 + (i % 5);
    a.skill = 90;
    if (a.roleSkills) a.roleSkills.Actor = 90;
  });
  const film = (n) => ({
    genre: "Action",
    cast: [dir.id, ...actors.slice(0, n).map((a) => a.id)],
    castMeta: actors.slice(0, n).map((_, i) => ({ role: i === 0 ? "Lead" : "Supporting", character: "" })),
  });

  for (let n = 1; n <= 20; n++) {
    const f = film(n);
    const pops = actors.slice(0, n).map((a) => a.pop).sort((a, b) => b - a);
    let expected = 0;
    if (n === 1) expected = pops[0] * 1.45;
    else {
      let raw = 0;
      for (let i = 0; i < n; i++) raw += pops[i] * previousWeights[i];
      expected = cap(raw, n);
    }
    close(castPopularity(s, f), expected, "popularity for " + n + " actors:");
    const acting = castActingScore(s, f, genreFit);
    const expectedSkill = n === 2 ? 0.16 * (90 + 90) : 0.32 * 90 + (n > 2 ? Math.min(2.5, Math.log2(n - 1)) : 0);
    close(acting.skillScore, expectedSkill, "acting quality for " + n + " actors:");
  }
});

test("slots 21 through 30 add small, strictly decreasing amounts", () => {
  assert.equal(POP_WEIGHTS.length, 30);
  const s = freshStudio();
  const dir = getByRole(s, "Director")[0];
  const actors = getByRole(s, "Actor", 30);
  for (const a of actors) {
    a.pop = 40;
    a.skill = 55;
    if (a.roleSkills) a.roleSkills.Actor = 55;
  }
  const film = (n) => ({
    genre: "Action",
    cast: [dir.id, ...actors.slice(0, n).map((a) => a.id)],
    castMeta: actors.slice(0, n).map((_, i) => ({ role: i === 0 ? "Lead" : "Supporting", character: "" })),
  });

  let previousPop = castPopularity(s, film(20));
  let previousSkill = castActingScore(s, film(20), genreFit).skillScore;
  let previousPopGain = previousPop - castPopularity(s, film(19));
  let previousSkillGain = previousSkill - castActingScore(s, film(19), genreFit).skillScore;
  const start20 = previousPop;
  for (let n = 21; n <= 30; n++) {
    const pop = castPopularity(s, film(n));
    const skill = castActingScore(s, film(n), genreFit).skillScore;
    const popGain = pop - previousPop;
    const skillGain = skill - previousSkill;
    assert.ok(popGain > 0 && popGain < 40 * 0.005, "small popularity gain at slot " + n + ": " + popGain);
    assert.ok(popGain < previousPopGain, "decreasing popularity gain at slot " + n);
    assert.ok(skillGain > 0 && skillGain < 0.01, "small acting gain at slot " + n + ": " + skillGain);
    assert.ok(skillGain < previousSkillGain, "decreasing acting gain at slot " + n);
    previousPop = pop;
    previousSkill = skill;
    previousPopGain = popGain;
    previousSkillGain = skillGain;
  }
  assert.ok(previousPop - start20 < 40 * 0.025);

  for (const a of actors) a.pop = 100;
  assert.ok(castPopularity(s, film(30)) <= 245);
});

test("existing saves with 0 to 20 cast members load unchanged", () => {
  let { s, filmId, dir, cast } = setup();
  const uncast = s.films.find((f) => f.id === filmId);
  const uncastBefore = { cast: structuredClone(uncast.cast), castMeta: structuredClone(uncast.castMeta) };
  const loadedUncast = roundTrip(s).films.find((f) => f.id === filmId);
  assert.deepEqual(
    { cast: loadedUncast.cast, castMeta: loadedUncast.castMeta },
    uncastBefore,
  );

  s = command(s, "shoot", { id: filmId, director: dir.id, cast: cast.slice(0, 20), budget: 20000, weeks: 4 });
  for (const n of [1, 2, 10, 11, 19, 20]) {
    const saved = structuredClone(s);
    const f = saved.films.find((x) => x.id === filmId);
    f.cast = [dir.id, ...cast.slice(0, n).map((e) => e.actor)];
    f.castMeta = cast.slice(0, n).map((e) => ({ role: e.role, character: e.character }));
    for (const loaded of [migrate(structuredClone(saved)), roundTrip(saved)]) {
      const lf = loaded.films.find((x) => x.id === filmId);
      assert.deepEqual(lf.cast, f.cast, n + " cast ids");
      assert.deepEqual(lf.castMeta, f.castMeta, n + " cast metadata");
      assert.deepEqual(lf.contracts, f.contracts, n + " contracts");
      assert.deepEqual(castEntries(lf), castEntries(f));
      close(castPopularity(loaded, lf), castPopularity(saved, f));
    }
  }
});

test("previous scores remain for separate President credits on casts up to 20 and for rival crews", () => {
  const s = freshStudio();
  const dir = getByRole(s, "Director")[0];
  const actors = getByRole(s, "Actor", 30);
  for (const a of actors) a.pop = 30;
  const f = {
    company: null,
    cast: [dir.id, ...actors.slice(0, 20).map((a) => a.id)],
    castMeta: actors.slice(0, 20).map((_, i) => ({ role: i === 0 ? "Lead" : "Supporting", character: "" })),
    founderCastEntry: { id: "PLAYER", role: "Supporting", character: "" },
  };
  const entries = castEntries(f);
  assert.equal(entries.length, 21);
  const values = entries.map((e) => {
    const p = castPerson(s, e.id);
    return (p?.pop ?? 50) * (e.role === "Cameo" ? 0.35 : 1);
  }).sort((a, b) => b - a);
  const previous = values.reduce((total, v, i) => total + v * (previousWeights[i] ?? 0.02), 0);
  close(castPopularity(s, f), cap(previous, values.length));

  const rival = { company: 0, crew: [null, dir.id, ...actors.map((a) => a.id)] };
  const rivalPrevious = actors.reduce((total, a, i) => total + a.pop * (previousWeights[i] ?? 0.02), 0);
  close(castPopularity(s, rival), cap(rivalPrevious, 30));

  const full = {
    ...f,
    cast: [dir.id, ...actors.map((a) => a.id)],
    castMeta: actors.map((_, i) => ({ role: i === 0 ? "Lead" : "Supporting", character: "" })),
  };
  const withoutFounder = { ...full, founderCastEntry: undefined };
  assert.ok(castPopularity(s, full) - castPopularity(s, withoutFounder) < 100 * 0.0012);
});

test("adding actors never lowers popularity from 1 to 30, with or without a separate President credit", () => {
  const s = freshStudio();
  const dir = getByRole(s, "Director")[0];
  const actors = getByRole(s, "Actor", 30);
  s.career ??= {};
  const patterns = [
    { name: "low", pop: (i) => 20 + ((i * 7) % 25) },
    { name: "middle", pop: (i) => 45 + ((i * 11) % 30) },
    { name: "high", pop: (i) => 70 + ((i * 3) % 15) },
    { name: "equal", pop: () => 40 },
  ];
  const presidents = [
    { name: "low", pop: 5 },
    { name: "middle", pop: 44 },
    { name: "high", pop: 99 },
  ];

  for (const pattern of patterns) {
    actors.forEach((a, i) => { a.pop = pattern.pop(i); });
    for (const president of presidents) {
      s.career.talents = { ...(s.career.talents || {}), popularity: president.pop };
      assert.equal(castPerson(s, "PLAYER").pop, president.pop);
      for (const founder of [false, true]) {
        const label = pattern.name + " actors, " + president.name + " President, " + (founder ? "with" : "without") + " founder credit";
        let previous = null;
        for (let n = 0; n <= MAX_CAST; n++) {
          const f = {
            company: null,
            cast: [dir.id, ...actors.slice(0, n).map((a) => a.id)],
            castMeta: actors.slice(0, n).map((_, i) => ({ role: i === 0 ? "Lead" : "Supporting", character: "" })),
            ...(founder ? { founderRoles: ["Actor"], founderCastEntry: { id: "PLAYER", role: "Supporting", character: "" } } : {}),
          };
          const entries = castEntries(f);
          assert.equal(entries.length, n + (founder ? 1 : 0));
          const value = castPopularity(s, f);

          if (n <= 20) {
            const sorted = [
              ...actors.slice(0, n).map((a) => a.pop),
              ...(founder ? [president.pop] : []),
            ].sort((a, b) => b - a);
            let expected = 100;
            if (sorted.length === 1) expected = sorted[0] * 1.45;
            else if (sorted.length > 1) {
              const raw = sorted.reduce((total, v, i) => total + v * (i < 20 ? previousWeights[i] : 0.02), 0);
              expected = cap(raw, sorted.length);
            }
            close(value, expected, label + ", unchanged score at " + n + ":");
          }

          if (previous !== null) {
            assert.ok(value + 1e-9 >= previous, label + ": popularity dropped from " + (n - 1) + " (" + previous + ") to " + n + " (" + value + ")");
          }
          // Start at one actor; an empty cast keeps its existing default score.
          if (n >= 1) previous = value;
        }
      }

      const rival = { company: 0, crew: [null, dir.id, ...actors.map((a) => a.id)] };
      const rivalRaw = actors.map((a) => a.pop).sort((a, b) => b - a)
        .reduce((total, v, i) => total + v * (i < 20 ? previousWeights[i] : 0.02), 0);
      close(castPopularity(s, rival), cap(rivalRaw, 30), "rival crew:");
    }
  }
});
