import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { save, load, encode } from "../work/studio-empire/saves.js";
import { reconcileFounderAwardWins } from "../work/studio-empire/career.js";
import { isMoonshotUnlocked, moonshotProvenCount, initMoonshots } from "../work/studio-empire/moonshots.js";
import { initExecSuite, reconcileExecutiveRoster } from "../work/studio-empire/executives-p4c.js";
import { rankings } from "../work/studio-empire/records.js";

function withMockStorage(fn) {
  const prevLocal = globalThis.localStorage;
  const prevIdb = globalThis.indexedDB;
  const mem = new Map();
  globalThis.indexedDB = undefined;
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, v),
    removeItem: (k) => mem.delete(k),
  };
  try {
    return fn();
  } finally {
    globalThis.localStorage = prevLocal;
    globalThis.indexedDB = prevIdb;
  }
}

test("28-week simulation plus save/load round-trip is deterministic and state-identical", () => {
  withMockStorage(() => {
    const base = create({
      studio: "Weekly Tick Perf Studio",
      producer: "Austin Buhl",
      level: "1",
      cash: "75000",
      seed: 4242,
      year: 2024,
    });
    const continuous = command(structuredClone(base), "advance", { weeks: 28 });

    let stepped = structuredClone(base);
    stepped = command(stepped, "advance", { weeks: 14 });
    save(0, stepped);
    stepped = load(0);
    stepped = command(stepped, "advance", { weeks: 14 });

    assert.equal(stepped.week, continuous.week);
    assert.equal(stepped.cash, continuous.cash);
    assert.equal(stepped.ledger.length, continuous.ledger.length);
    assert.deepEqual(encode(stepped, false), encode(continuous, false));
  });
});

test("moonshot fast-path helpers match initialized state", () => {
  const s = create({
    studio: "Moonshot Fast Path",
    producer: "Austin",
    level: "1",
    cash: "50000",
    seed: 101,
    year: 2026,
  });
  const m = initMoonshots(s);
  const ids = Object.keys(m.projects);
  assert.ok(ids.length > 0);
  for (const id of ids) {
    assert.equal(isMoonshotUnlocked(s, id), Boolean(m.projects[id].unlocked));
    assert.equal(moonshotProvenCount(s, id), Math.max(0, m.provenFilms[id] || 0));
  }
  m.projects[ids[0]].unlocked = true;
  m.provenFilms[ids[0]] = 3;
  assert.equal(isMoonshotUnlocked(s, ids[0]), true);
  assert.equal(moonshotProvenCount(s, ids[0]), 3);
});

test("reconcileExecutiveRoster and rankings preserve expected structure across multi-year run", () => {
  const s = create({
    studio: "Exec & Records Studio",
    producer: "Austin",
    level: "1",
    cash: "60000",
    seed: 777,
    year: 2025,
  });
  const after = command(s, "advance", { weeks: 60 });
  const ex = initExecSuite(after);
  reconcileExecutiveRoster(after);
  assert.ok(ex.candidates.length >= 22);
  reconcileFounderAwardWins(after);
  const r = rankings(after);
  assert.ok(r && typeof r === "object");
});
