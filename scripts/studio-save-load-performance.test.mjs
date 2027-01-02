import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { save, load, remove, slotSummary, encode } from "../work/studio-empire/saves.js";
import { repairClosedAnnualReports } from "../work/studio-empire/archives.js";
import { beginRenderCache, endRenderCache } from "../work/studio-empire/render-cache.js";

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
    return fn(mem);
  } finally {
    globalThis.localStorage = prevLocal;
    globalThis.indexedDB = prevIdb;
  }
}

test("saves.js LZW pack/unpack round-trips large non-Latin saves losslessly", () => {
  withMockStorage(() => {
    const s = create({
      studio: "Étoile Cinéma 日本語 Studio",
      producer: "Austin Buhl",
      level: "1",
      cash: "50000",
      seed: 1337,
      year: 2020,
    });
    // Advance 60 weeks so we have >100KB JSON, closed annual report, and rich ledger
    let cur = command(s, "advance", { weeks: 60 });
    const raw = save(0, cur);
    assert.ok(raw.startsWith("~2"), "Expected LZW ~2 compressed payload for >100KB save");
    const loaded = load(0);
    assert.equal(loaded.studio, cur.studio);
    assert.equal(loaded.week, cur.week);
    assert.equal(loaded.year, cur.year);
    assert.equal(loaded.cash, cur.cash);
    assert.equal(loaded.ledger.length, cur.ledger.length);
    assert.deepEqual(loaded, load(0), "Repeated loads must be deterministic and deepEqual");

    // slotSummary matches and tracks save/remove
    assert.deepEqual(slotSummary(0), { studio: cur.studio, week: cur.week, year: cur.year });
    cur = command(cur, "advance", { weeks: 4 });
    save(0, cur);
    assert.deepEqual(slotSummary(0), { studio: cur.studio, week: cur.week, year: cur.year });
    remove(0);
    assert.equal(slotSummary(0), null);
  });
});

test("repairClosedAnnualReports is identical with and without outer render cache", () => {
  const s = create({
    studio: "Archive Equivalence Pictures",
    producer: "Austin",
    level: "1",
    cash: "80000",
    seed: 2027,
    year: 2022,
  });
  const after2Years = command(command(s, "advance", { weeks: 54 }), "advance", { weeks: 54 });
  assert.ok((after2Years.empire?.reports?.length || 0) >= 2, "Expected at least 2 closed annual reports");

  const a = structuredClone(after2Years);
  const b = structuredClone(after2Years);
  // Clear cached stamps so both paths perform full repair
  for (const r of a.empire.reports) delete r.financials;
  for (const r of b.empire.reports) delete r.financials;

  repairClosedAnnualReports(a);
  beginRenderCache();
  try {
    repairClosedAnnualReports(b);
  } finally {
    endRenderCache();
  }
  assert.deepEqual(a.empire.reports, b.empire.reports);
  assert.deepEqual(a.archives.years, b.archives.years);
});

test("28-week simulation plus save/load round-trip is deterministic and lossless", () => {
  withMockStorage(() => {
    const base = create({
      studio: "Sim Roundtrip Studio",
      producer: "Austin",
      level: "1",
      cash: "60000",
      seed: 9001,
      year: 2024,
    });
    const a = command(structuredClone(base), "advance", { weeks: 28 });
    const bMid = command(structuredClone(base), "advance", { weeks: 14 });
    save(0, bMid);
    const bLoaded = load(0);
    const b = command(bLoaded, "advance", { weeks: 14 });
    assert.equal(b.week, a.week);
    assert.equal(b.cash, a.cash);
    assert.equal(b.ledger.length, a.ledger.length);
    assert.deepEqual(encode(b, false), encode(a, false));
  });
});
