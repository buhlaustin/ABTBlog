import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, scheduleRivals } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { computeStudioMetrics } from "../work/studio-empire/history.js";
import { board } from "../work/studio-empire/legacy.js";
import { reReleaseChartWeek, snapshotOriginalRun } from "../work/studio-empire/novux.js";

function freshStudio() {
  const s = create({ studio: "Novux Pictures", producer: "Austin Buhl", level: "1", cash: "25000", seed: 4242, year: 2026 });
  scheduleRivals(s);
  return migrate(s);
}

function classicFilm(overrides = {}) {
  return {
    id: 7777,
    title: "Starbound",
    genre: "Sci-Fi",
    stage: "Library",
    release: 10,
    actualRelease: 10,
    dom: 180000,
    int: 220000,
    cost: 110000,
    revenue: 195000,
    quality: 84,
    critics: 86,
    audienceScore: 88,
    honors: 2,
    nods: 3,
    entered: true,
    brands: [0],
    cast: [],
    contracts: [],
    history: [],
    weekly: [
      { dom: 40000, int: 50000, total: 90000, change: 0 },
      { dom: 25000, int: 30000, total: 55000, change: -39 },
      { dom: 15000, int: 20000, total: 35000, change: -36 },
    ],
    ...overrides,
  };
}

function setup(overrides) {
  const s = freshStudio();
  s.cash = 1000000;
  s.brands.push({ id: 0, title: "Starbound", recognition: 65, fatigue: 32, confidence: 55 });
  s.films.push(classicFilm(overrides));
  s.week = 270;
  return s;
}

const film = (s) => s.films.find((f) => f.id === 7777);

function finishRun(s, id = 7777) {
  let guard = 0;
  while (s.films.find((f) => f.id === id).activeReRelease != null && guard++ < 20) {
    s = command(s, "advance", { weeks: 1 });
  }
  return s;
}

test("Re-release returns to theaters for a multi-week run, charts weekly, pays weekly rentals, then returns to Library", () => {
  let s = setup();
  const cashBefore = s.cash;
  s = command(s, "reReleaseFilm", { id: 7777, edition: "Anniversary", marketing: 800 });
  let f = film(s);
  const rr = f.reReleases[0];
  assert.equal(f.stage, "In theaters");
  assert.equal(f.activeReRelease, 0);
  assert.equal(rr.status, "active");
  assert.ok(rr.plannedWeeks >= 3, "planned run should be at least 3 weeks");
  assert.equal(rr.weekly.length, 1, "opening week recorded on launch");
  const upfront = s.ledger.find((l) => l[0] === 270 && /^Re-release · /.test(l[1]));
  assert.ok(upfront && upfront[1] === "Re-release · Anniversary Edition" && upfront[2] === -(220 + 800), "mastering + marketing paid upfront");
  assert.ok(cashBefore > 0);
  const chart = reReleaseChartWeek(f, s.week);
  assert.ok(chart && chart.weekNo === 1, "opening week appears on the weekly chart");

  const weeklyTotals = [rr.weekly[0].total];
  let rentalPayments = s.ledger.filter((l) => l[1] === "Re-release theatrical rentals").length;
  assert.equal(rentalPayments, 1, "opening week rental paid");
  let weeks = 1;
  while (film(s).activeReRelease != null && weeks < 20) {
    const before = film(s).dom + film(s).int;
    s = command(s, "advance", { weeks: 1 });
    const cur = film(s).reReleases[0];
    if (cur.weekly.length > weeklyTotals.length) {
      weeklyTotals.push(cur.weekly.at(-1).total);
      assert.ok(film(s).dom + film(s).int > before, "lifetime gross grows each re-release week");
      assert.ok(reReleaseChartWeek(film(s), s.week), "re-release stays on the weekly chart while in theaters");
    }
    weeks++;
  }
  f = film(s);
  const done = f.reReleases[0];
  assert.ok(done.weekly.length > 1, "re-release lasts more than one week, got " + done.weekly.length);
  assert.equal(f.stage, "Library");
  assert.equal(f.activeReRelease, null);
  assert.equal(done.status, "completed");
  assert.equal(done.weeks, done.weekly.length);
  assert.equal(done.endWeek, done.startWeek + done.weeks - 1);
  for (let i = 1; i < weeklyTotals.length; i++) assert.ok(weeklyTotals[i] < weeklyTotals[i - 1], "weekly gross decays");
  assert.equal(done.total, done.weekly.reduce((n, w) => n + w.total, 0));
  assert.equal(done.dom + done.int, done.total);
  rentalPayments = s.ledger.filter((l) => l[1] === "Re-release theatrical rentals").length;
  assert.equal(rentalPayments, done.weeks, "one rental payout per re-release week");
  assert.equal(done.rental, done.weekly.reduce((n, w) => n + w.rental, 0));
  assert.equal(reReleaseChartWeek(f, s.week + 1), null, "off the chart after the run closes");
  assert.ok(s.news.some((n) => /re-release\) closes after \d+ weeks/.test(n.text)), "closing wire logged");
});

test("Lineage: original release date, opening, run gross, scores, awards flags and weekly history are preserved", () => {
  let s = setup();
  const before = structuredClone(film(s));
  s = command(s, "reReleaseFilm", { id: 7777, edition: "Director's Cut", marketing: 500 });
  s = finishRun(s);
  const f = film(s);
  assert.equal(f.release, before.release);
  assert.equal(f.actualRelease, before.actualRelease);
  assert.deepEqual(f.weekly, before.weekly, "original weekly run untouched");
  assert.equal(f.critics, before.critics);
  assert.equal(f.audienceScore, before.audienceScore);
  assert.equal(f.honors, before.honors);
  assert.equal(f.nods, before.nods);
  assert.equal(f.entered, true);
  assert.ok(f.originalRun, "original run snapshotted");
  assert.equal(f.originalRun.actualRelease, 10);
  assert.equal(f.originalRun.opening, 90000);
  assert.equal(f.originalRun.weeks, 3);
  assert.equal(f.originalRun.gross, 400000);
  assert.equal(f.originalRun.critics, 86);
  const rr = f.reReleases[0];
  assert.equal(f.dom + f.int, 400000 + rr.total, "lifetime = original + re-release");
  assert.equal(rr.edition, "Director's Cut");
  assert.equal(rr.startWeek, 270);
  const row = board(s, "Worldwide").find((x) => x.id === 7777);
  assert.equal(row.gross, f.dom + f.int, "All-Time board uses cumulative lifetime gross");
  assert.equal(row.year, s.year + Math.floor(10 / 52), "All-Time board keeps original release year");
});

test("No double President creative pay or duplicate career credit when a re-release returns to Library", () => {
  let s = setup({ founderRoles: ["Director", "Producer"] });
  // Original release already settled.
  s = command(s, "advance", { weeks: 1 });
  const settled = film(s);
  const compBefore = structuredClone(s.presidentComp ?? null);
  const careerBefore = structuredClone(s.career?.creditedFilms ?? null);
  const personalBefore = s.career?.personalCash ?? s.personalCash ?? null;
  const flag = settled.presidentCompSettled;
  s = command(s, "reReleaseFilm", { id: 7777, edition: "Anniversary", marketing: 800 });
  s = finishRun(s);
  s = command(s, "advance", { weeks: 3 });
  const f = film(s);
  assert.equal(f.stage, "Library");
  assert.equal(f.presidentCompSettled, flag ?? f.presidentCompSettled);
  assert.deepEqual(s.presidentComp ?? null, compBefore, "President compensation ledger unchanged by re-release");
  assert.deepEqual(s.career?.creditedFilms ?? null, careerBefore, "career credits unchanged by re-release");
  if (personalBefore != null) assert.equal(s.career?.personalCash ?? s.personalCash ?? null, personalBefore);
  assert.equal(s.ledger.filter((l) => /Creative|President .*fee/i.test(String(l[1]))).length, 0);
});

test("Current-year market share counts only re-release gross earned so far, week by week", () => {
  let s = setup();
  s = command(s, "reReleaseFilm", { id: 7777, edition: "Anniversary", marketing: 800 });
  let rr = film(s).reReleases[0];
  let row = computeStudioMetrics(s).rows.find((r) => r.isPlayer);
  assert.equal(row.annualGross, rr.total, "opening week attributed to current year");
  s = finishRun(s);
  rr = film(s).reReleases[0];
  row = computeStudioMetrics(s).rows.find((r) => r.isPlayer);
  assert.equal(row.annualGross, rr.total, "full re-release run attributed, original 5-year-old gross excluded");
  assert.equal(row.rolling52WeekGross, rr.total);
  assert.ok(rr.total > rr.opening);
});

test("Sequential re-releases are numbered, keep lineage, and respect the 26-week gap from the end of the last run", () => {
  let s = setup();
  s = command(s, "reReleaseFilm", { id: 7777, edition: "Standard", marketing: 300 });
  assert.throws(() => command(s, "reReleaseFilm", { id: 7777, edition: "Standard", marketing: 300 }), /library/i);
  s = finishRun(s);
  const first = film(s).reReleases[0];
  assert.throws(() => command(s, "reReleaseFilm", { id: 7777, edition: "Anniversary", marketing: 300 }), /26 weeks/);
  while (s.week - first.endWeek < 26) s = command(s, "advance", { weeks: 1 });
  s = command(s, "reReleaseFilm", { id: 7777, edition: "Anniversary", marketing: 300 });
  assert.equal(film(s).reReleases.length, 2);
  assert.equal(film(s).activeReRelease, 1);
  s = finishRun(s);
  const f = film(s);
  assert.equal(f.originalRun.gross, 400000, "original snapshot not overwritten by second re-release");
  assert.equal(f.dom + f.int, 400000 + f.reReleases[0].total + f.reReleases[1].total);
  assert.equal(f.reReleases[0].status, "completed");
  assert.equal(f.reReleases[1].status, "completed");
  assert.equal(f.stage, "Library");
});

test("Legacy saves with one-week re-release entries stay compatible", () => {
  let s = setup({
    dom: 180000 + 9600,
    int: 220000 + 10400,
    reReleases: [
      { week: 200, year: null, edition: "Standard", formats: [], marketing: 400, masteringCost: 120, totalCost: 520, dom: 9600, int: 10400, total: 20000, rental: 9600 },
    ],
  });
  s.films.find((f) => f.id === 7777).reReleases[0].year = s.year + Math.floor(200 / 52);
  const legacyYear = s.year + Math.floor(200 / 52);
  s.week = 230;
  let row = computeStudioMetrics(s).rows.find((r) => r.isPlayer);
  if (legacyYear === s.year + Math.floor(s.week / 52)) assert.equal(row.annualGross, 20000);
  s.week = 270;
  s = command(s, "reReleaseFilm", { id: 7777, edition: "Anniversary", marketing: 800 });
  let f = film(s);
  assert.equal(f.originalRun.gross, 400000, "legacy re-release gross excluded from original snapshot");
  assert.equal(f.originalRun.dom, 180000);
  s = finishRun(s);
  f = film(s);
  assert.equal(f.reReleases.length, 2);
  assert.equal(f.reReleases[0].total, 20000, "legacy entry preserved");
  assert.equal(f.dom + f.int, 420000 + f.reReleases[1].total);
  assert.equal(f.stage, "Library");
  row = computeStudioMetrics(s).rows.find((r) => r.isPlayer);
  const curYear = s.year + Math.floor(s.week / 52);
  const expected = f.reReleases[1].total + (legacyYear === curYear ? 20000 : 0);
  assert.equal(row.annualGross, expected);
  assert.equal(snapshotOriginalRun(f).gross, 400000);
});
