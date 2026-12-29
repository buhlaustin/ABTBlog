import test from "node:test";
import assert from "node:assert/strict";
import { create, genres } from "../work/studio-empire/world.js";
import {
  PRODUCER_ROSTER,
  REMOVED_FICTIONAL_PRODUCERS,
  initProducers,
  findProducer,
  producerLeaderboard,
} from "../work/studio-empire/production.js";
import { filmCreditsHtml } from "../work/studio-empire/film-detail-ui.js";

const REAL_WORLD_IDS_12_23 = [
  "Kevin Feige",
  "Kathleen Kennedy",
  "Jason Blum",
  "Emma Thomas",
  "Jerry Bruckheimer",
  "David Heyman",
  "Chris Meledandri",
  "Amy Pascal",
  "Jon Landau",
  "Barbara Broccoli",
  "Frank Marshall",
  "Peter Safran",
];

const FICTIONAL_NAMES = REMOVED_FICTIONAL_PRODUCERS.map((p) => p.name);

const makeWorld = (opts = {}, seed = 91) =>
  create(
    {
      studio: "Roster Pictures",
      producer: "Austin Buhl",
      cash: 100000,
      year: 2026,
      level: 1,
      ...opts,
    },
    seed,
  );

test("PRODUCER_ROSTER is 50+ real-world producers with stable IDs 12–23", () => {
  assert.ok(PRODUCER_ROSTER.length >= 50, "expected at least 50 real-world producers, got " + PRODUCER_ROSTER.length);

  const ids = PRODUCER_ROSTER.map((p) => p.id);
  const names = PRODUCER_ROSTER.map((p) => p.name);
  assert.equal(new Set(ids).size, ids.length, "producer IDs must be unique");
  assert.equal(new Set(names).size, names.length, "producer names must be unique");
  assert.deepEqual(
    ids,
    ids.map((_, i) => i + 12),
    "producer IDs must stay sequential starting at 12",
  );

  const genreSet = new Set(genres);
  for (const p of PRODUCER_ROSTER) {
    assert.ok(p.id >= 12, p.name + " must not reuse a removed fictional ID");
    assert.ok(!FICTIONAL_NAMES.includes(p.name), p.name + " is a removed fictional producer");
    assert.ok(genreSet.has(p.genre), p.name + " has invalid genre " + p.genre);
    assert.ok(genreSet.has(p.secondary), p.name + " has invalid secondary " + p.secondary);
  }

  for (let i = 0; i < REAL_WORLD_IDS_12_23.length; i++) {
    const id = i + 12;
    const hit = PRODUCER_ROSTER.find((p) => p.id === id);
    assert.ok(hit, "missing real-world producer id " + id);
    assert.equal(hit.name, REAL_WORLD_IDS_12_23[i], "id " + id + " must stay " + REAL_WORLD_IDS_12_23[i]);
  }
});

test("PRODUCER_ROSTER contains only real-world producers, including Dave Filoni, Jon Favreau, and George Lucas", () => {
  const names = new Set(PRODUCER_ROSTER.map((p) => p.name));
  for (const fictional of FICTIONAL_NAMES) {
    assert.equal(names.has(fictional), false, fictional + " must not remain on PRODUCER_ROSTER");
  }
  for (const required of ["Dave Filoni", "Jon Favreau", "George Lucas", "Kevin Feige", "Steven Spielberg"]) {
    assert.ok(names.has(required), required + " must be a selectable real-world producer");
  }
  assert.equal(PRODUCER_ROSTER.every((p) => p.id >= 12 && !FICTIONAL_NAMES.includes(p.name)), true);
});

test("Dave Filoni, Jon Favreau, and George Lucas are present and selectable", () => {
  const required = [
    { name: "Dave Filoni", genre: "Sci-Fi", secondary: "Fantasy" },
    { name: "Jon Favreau", genre: "Sci-Fi", secondary: "Action" },
    { name: "George Lucas", genre: "Sci-Fi", secondary: "Fantasy" },
  ];
  const s = makeWorld();
  const producers = initProducers(s);
  const board = producerLeaderboard(s, "name");

  for (const want of required) {
    const rosterHit = PRODUCER_ROSTER.find((p) => p.name === want.name);
    assert.ok(rosterHit, want.name + " must be on PRODUCER_ROSTER");
    assert.ok(rosterHit.id >= 24, want.name + " must be appended after the original real-world roster");
    assert.equal(rosterHit.genre, want.genre);
    assert.equal(rosterHit.secondary, want.secondary);

    const live = producers.find((p) => p.name === want.name);
    assert.ok(live, want.name + " must be initialized into a new studio");
    assert.equal(live.job, null, want.name + " must be free to hire");
    assert.ok(board.some((row) => row.name === want.name), want.name + " must appear on the Producers Leaderboard");
  }
});

test("initProducers backfills new roster IDs onto a legacy save and prunes unused fictional producers", () => {
  const s = makeWorld();
  initProducers(s);
  const realLegacy = s.producers.filter((p) => p.id >= 12 && p.id <= 23).map((p) => structuredClone(p));
  s.producers = [
    ...REMOVED_FICTIONAL_PRODUCERS.map((p) => ({
      id: p.id,
      name: p.name,
      genre: "Drama",
      secondary: "Thriller",
      skill: 80,
      budgetControl: 80,
      fee: 500,
      rep: 75,
      until: 0,
      job: null,
      credits: p.id === 0 ? [{ title: "Vance Picture", year: 2025 }] : [],
      awards: [],
      milestones: [],
    })),
    ...realLegacy,
  ];

  const feige = s.producers.find((p) => p.id === 12);
  feige.credits = [{ title: "Legacy Credit", year: 2024 }];
  feige.job = 77;
  feige.until = 12;

  s.films.push({
    id: 501,
    title: "Old Vance Film",
    stage: "Library",
    producer: 0,
    release: 2,
  });

  initProducers(s);

  assert.equal(s.producers.some((p) => FICTIONAL_NAMES.includes(p.name)), false, "unused fictional producers must be pruned");
  assert.equal(s.producers.length, PRODUCER_ROSTER.length);
  const keptFeige = s.producers.find((p) => p.id === 12);
  assert.deepEqual(keptFeige.credits, [{ title: "Legacy Credit", year: 2024 }]);
  assert.equal(keptFeige.job, 77);
  assert.equal(keptFeige.until, 12);

  for (const base of PRODUCER_ROSTER) {
    if (base.id <= 23) continue;
    const added = s.producers.find((p) => p.id === base.id);
    assert.ok(added, "missing backfilled producer " + base.name);
    assert.equal(added.name, base.name);
    assert.deepEqual(added.credits, []);
    assert.equal(added.job, null);
  }

  const stub = findProducer(s, 0);
  assert.equal(stub?.name, "Elena Vance");
  const html = filmCreditsHtml(s, s.films.find((f) => f.id === 501), {
    esc: (x) => String(x ?? ""),
    person: (id) => String(id),
  });
  assert.match(html, /Elena Vance/);

  initProducers(s);
  assert.equal(s.producers.length, PRODUCER_ROSTER.length, "second init must stay idempotent");
  assert.deepEqual(s.producers.find((p) => p.id === 12).credits, [{ title: "Legacy Credit", year: 2024 }]);
});

test("initProducers keeps a fictional producer who is locked on an active filming job", () => {
  const s = makeWorld();
  initProducers(s);
  s.producers.push({
    id: 0,
    name: "Elena Vance",
    genre: "Action",
    secondary: "Fantasy",
    skill: 92,
    budgetControl: 90,
    fee: 1400,
    rep: 91,
    until: 8,
    job: 88,
    credits: [],
    awards: [],
    milestones: [],
  });
  s.films.push({
    id: 88,
    title: "Locked Shoot",
    stage: "Filming",
    producer: 0,
  });

  initProducers(s);
  const locked = s.producers.find((p) => p.id === 0);
  assert.ok(locked, "fictional producer on an active filming job must be kept");
  assert.equal(locked.job, 88);
  assert.equal(findProducer(s, 0).name, "Elena Vance");

  locked.job = null;
  s.films.find((f) => f.id === 88).stage = "Library";
  initProducers(s);
  assert.equal(s.producers.some((p) => p.id === 0), false, "fictional producer is pruned after the job ends");
  assert.equal(findProducer(s, 0).name, "Elena Vance");
});
