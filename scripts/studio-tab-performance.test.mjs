import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  ledgerCashAt,
  closedYearLedgerStamp,
  withClosedYearStampBatch,
  classifyLedgerEntry,
  classifyLedger,
  computeBalanceSheet,
} from "../work/studio-empire/corporate.js";
import { studioValuation } from "../work/studio-empire/production.js";
import { careerLeaderboard } from "../work/studio-empire/career.js";
import { computePersonCareer } from "../work/studio-empire/talent.js";
import { beginRenderCache, endRenderCache } from "../work/studio-empire/render-cache.js";

function studio(seed = 7) {
  return migrate(
    create(
      { studio: "Perf Pictures", producer: "Austin Buhl", year: 2000, cash: "100000000", level: 1, mode: "Sandbox", timeline: "historical" },
      seed,
    ),
  );
}

const TYPES = [
  "Capital", "Overhead & interest", "Catalogue residuals", "Theatrical rentals", "Photography", "Marketing",
  "Distribution", "Credit draw", "Credit payment", "Loan", "Repayment", "IP Acquisition", "Facility · Sound stage",
  "Subscriptions", "Streaming advertising", "Dividend distribution", "Share Repurchase", "Startup Financing · Seed VC",
  "Startup Financing · Grant", "Actor · Someone", "editing", "Subsidiary catalog · Perf Label 1", "Real estate · Purchase",
];

// Deterministic pseudo-random large ledger.
function fillLedger(s, rows, { shuffle = false } = {}) {
  let x = 12345;
  const rnd = () => ((x = (x * 1103515245 + 12345) >>> 0) / 4294967296);
  const out = [[0, "Capital", 100000, 0]];
  for (let i = 1; i < rows; i++) {
    const week = Math.floor((i / rows) * (s.week || 1));
    const type = TYPES[Math.floor(rnd() * TYPES.length)];
    const amt = Math.round((rnd() - 0.45) * 5000);
    out.push([week, type, amt, rnd() < 0.3 ? 1 + Math.floor(rnd() * 20) : 0]);
  }
  if (shuffle) {
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
  }
  s.ledger = out;
  return s;
}

function aged(years, rows, opts) {
  let s = studio();
  for (let i = 0; i < years; i++) s = command(s, "advance", { weeks: 52 });
  return fillLedger(s, rows, opts);
}

const naiveCashAt = (s, week) => {
  if (week == null || week === -Infinity || week < 0) return 0;
  let cash = 0;
  for (const row of s.ledger || []) if ((Number(row?.[0]) || 0) <= week) cash += Number(row?.[2]) || 0;
  return cash;
};

function naiveStamp(s, endWeek) {
  let h = 2166136261;
  const mix = (n) => {
    h ^= Number(n) >>> 0;
    h = Math.imul(h, 16777619);
  };
  const ledger = s?.ledger || [];
  mix(endWeek || 0);
  mix(1);
  let counted = 0;
  for (let i = 0; i < ledger.length; i++) {
    const row = ledger[i];
    const week = Number(row?.[0]) || 0;
    if (week > endWeek) continue;
    counted += 1;
    mix(week);
    mix(Math.round(Number(row?.[2]) || 0));
    mix(Number(row?.[3]) || 0);
    const type = String(row?.[1] || "");
    mix(type.length);
    for (let c = 0; c < type.length; c++) mix(type.charCodeAt(c));
  }
  mix(counted);
  return h >>> 0;
}

for (const shuffle of [false, true]) {
  test(`ledgerCashAt matches a full scan (${shuffle ? "unsorted" : "sorted"} ledger), including after edits`, () => {
    const s = aged(6, 20000, { shuffle });
    const checks = [-5, 0, 1, 51, 52, 100, s.week - 1, s.week, s.week + 10];
    for (const w of checks) assert.equal(ledgerCashAt(s, w), naiveCashAt(s, w), "week " + w);
    // Append rows
    s.ledger.push([s.week, "Theatrical rentals", 777, 0]);
    for (const w of checks) assert.equal(ledgerCashAt(s, w), naiveCashAt(s, w), "after append " + w);
    // Edit a row in place (capital adjustments do this)
    s.ledger[0][2] = 55555;
    for (const w of checks) assert.equal(ledgerCashAt(s, w), naiveCashAt(s, w), "after edit " + w);
    // Replace a row object and remove rows
    s.ledger[5] = [s.ledger[5][0], s.ledger[5][1], 99999, 0];
    s.ledger.pop();
    for (const w of checks) assert.equal(ledgerCashAt(s, w), naiveCashAt(s, w), "after replace " + w);
    // Replace the ledger array entirely
    s.ledger = s.ledger.slice(0, 100);
    for (const w of checks) assert.equal(ledgerCashAt(s, w), naiveCashAt(s, w), "after replace array " + w);
  });

  test(`batched closed-year ledger stamps equal the per-year stamp (${shuffle ? "unsorted" : "sorted"} ledger)`, () => {
    const s = aged(6, 20000, { shuffle });
    const ends = [];
    for (let w = 0; w <= s.week + 52; w += 26) ends.push(w);
    const single = ends.map((e) => closedYearLedgerStamp(s, e));
    const batched = withClosedYearStampBatch(s, ends, () => ends.map((e) => closedYearLedgerStamp(s, e)));
    assert.deepEqual(batched, single);
    ends.forEach((e, i) => assert.equal(single[i], naiveStamp(s, e)));
    // Second batched call reuses the memo; still identical.
    assert.deepEqual(withClosedYearStampBatch(s, ends, () => ends.map((e) => closedYearLedgerStamp(s, e))), single);
    // Ledger change invalidates the memo.
    s.ledger.push([10, "Marketing", -321, 0]);
    const after = ends.map((e) => naiveStamp(s, e));
    assert.deepEqual(withClosedYearStampBatch(s, ends, () => ends.map((e) => closedYearLedgerStamp(s, e))), after);
    // A week not in the batch still computes directly.
    assert.equal(withClosedYearStampBatch(s, ends, () => closedYearLedgerStamp(s, 7)), naiveStamp(s, 7));
  });
}

test("classifyLedgerEntry memo returns fresh objects with identical fields", () => {
  for (const type of TYPES) {
    for (const amt of [500, -500, 0, 500, -500]) {
      const a = classifyLedgerEntry(type, amt);
      const b = classifyLedgerEntry(type, amt);
      assert.deepEqual(a, b);
      assert.notEqual(a, b);
      a.section = "mutated";
      assert.notEqual(classifyLedgerEntry(type, amt).section, "mutated");
    }
  }
  assert.equal(classifyLedgerEntry("IP Acquisition", -10).bucket, "acquisitionsAndCapex");
  assert.equal(classifyLedgerEntry("IP Acquisition", 10).bucket, "divestitures");
});

test("render memo returns the same valuation inside a render and fresh values outside it", () => {
  const s = aged(3, 5000);
  const before = studioValuation(s);
  beginRenderCache();
  try {
    const a = studioValuation(s);
    const b = studioValuation(s);
    assert.deepEqual(a, before);
    assert.deepEqual(b, before);
    const c1 = classifyLedger(s);
    assert.deepEqual(classifyLedger(s), c1);
    const bs = computeBalanceSheet(s);
    s.cash += 1000;
    // Outside-render semantics are restored as soon as the render ends.
    endRenderCache();
    assert.equal(studioValuation(s).cash, before.cash + 1000);
    assert.ok(bs);
  } finally {
    endRenderCache();
  }
  s.cash += 1000;
  assert.equal(studioValuation(s).cash, before.cash + 2000);
});

test("career leaderboard rows match direct per-person career totals", () => {
  let s = studio(11);
  for (let i = 0; i < 4; i++) s = command(s, "advance", { weeks: 52 });
  for (const role of ["All", "Actor", "Director", "Producer"]) {
    const rows = careerLeaderboard(s, role, "totalGross");
    assert.ok(rows.length > 10);
    for (const row of rows) {
      if (row.isPlayer || row.personId == null) continue;
      const p = s.people.find((x) => x.id === row.personId);
      const pc = computePersonCareer(s, p);
      const rStat = role !== "All" ? pc.byRole[role] : null;
      if (role !== "All" && !pc.roles.includes(role) && !(row.roles || []).includes(role)) continue;
      if (role !== "All" && !rStat) continue;
      assert.equal(row.credits, rStat ? rStat.credits : pc.totalCredits, row.name + " credits");
      assert.equal(row.totalGross, rStat ? rStat.totalGross : pc.totalGross, row.name + " gross");
      assert.equal(row.wins, rStat ? rStat.wins : pc.wins, row.name + " wins");
    }
  }
  // computePersonCareer still returns the awards list for profile callers.
  const anyPerson = s.people.find((p) => Array.isArray(p.awards));
  if (anyPerson) assert.ok(Array.isArray(computePersonCareer(s, anyPerson).awardsList));
});

test("large ledger: cash lookups, stamps and classification stay fast", () => {
  const s = aged(10, 120000);
  const ends = [];
  for (let y = 1; y <= 10; y++) ends.push(y * 52);
  let t = performance.now();
  for (let i = 0; i < 200; i++) ledgerCashAt(s, i * 2);
  const cashMs = performance.now() - t;
  t = performance.now();
  withClosedYearStampBatch(s, ends, () => ends.map((e) => closedYearLedgerStamp(s, e)));
  const stampMs = performance.now() - t;
  t = performance.now();
  for (let i = 0; i < 5; i++) classifyLedger(s);
  const classifyMs = performance.now() - t;
  t = performance.now();
  careerLeaderboard(s, "All", "totalGross");
  const lbMs = performance.now() - t;
  console.log(`timing cash200=${cashMs.toFixed(1)}ms stamps=${stampMs.toFixed(1)}ms classify5=${classifyMs.toFixed(1)}ms leaderboard=${lbMs.toFixed(1)}ms`);
  assert.ok(cashMs < 1500, "cash lookups " + cashMs);
  assert.ok(stampMs < 3000, "stamps " + stampMs);
  assert.ok(classifyMs < 3000, "classify " + classifyMs);
  assert.ok(lbMs < 5000, "leaderboard " + lbMs);
});
