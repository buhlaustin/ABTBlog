import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command, scheduleRivals } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { catalog, catalogPage } from "../work/studio-empire/catalog.js";
import { screens } from "../work/studio-empire/industry-ui.js";
import { compensationSummary, setPresidentCreativePay } from "../work/studio-empire/president-comp.js";

const src = (f) => readFileSync(new URL("../work/studio-empire/" + f, import.meta.url), "utf8");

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

const compLedger = (s) => s.career?.comp?.ledger || [];
const backendRows = (s) => compLedger(s).filter((r) => r.bucket === "backend" && /re-release/.test(r.source));
const feeRows = (s) => compLedger(s).filter((r) => ["writing", "directing", "acting", "producing", "showrunning"].includes(r.bucket));

test("Profitable re-release pays incremental President backend % without re-paying fixed fees or duplicating credits", () => {
  let s = setup({ founderRoles: ["Director", "Producer"] });
  s = command(s, "advance", { weeks: 1 });
  setPresidentCreativePay(s, { backendPct: 10, feeDirector: 500, feeProducer: 300 });
  const feesBefore = feeRows(s).length;
  const creditsBefore = structuredClone(s.career?.creditedFilms ?? {});
  const wealthBefore = s.career.personalWealth || 0;

  s = command(s, "reReleaseFilm", { id: 7777, edition: "Anniversary", marketing: 800 });
  assert.equal(backendRows(s).length, 0, "no backend while the re-release is still in theaters");
  s = finishRun(s);
  const rr = film(s).reReleases[0];
  assert.equal(film(s).stage, "Library");
  const rrNet = (rr.rental || 0) - (rr.masteringCost || 0) - (rr.marketing || 0);
  assert.ok(rrNet > 0, "fixture re-release should be profitable, net " + rrNet);
  const expected = Math.round((rrNet * 10) / 100);
  assert.ok(expected > 0);
  assert.equal(rr.presidentBackend, expected, "payout recorded on the re-release");

  const rows = backendRows(s);
  assert.equal(rows.length, 1, "exactly one re-release backend ledger row");
  assert.equal(rows[0].amount, expected);
  assert.equal(rows[0].projectId, "film-7777");
  assert.equal(rows[0].role, "Director, Producer");

  const studioCharge = s.ledger.filter((l) => /^President backend \(re-release\)/.test(String(l[1])));
  assert.equal(studioCharge.length, 1, "studio charged once");
  assert.equal(studioCharge[0][2], -expected);
  assert.equal((s.career.personalWealth || 0) - wealthBefore, expected, "President personal wealth credited");

  const credit = compensationSummary(s).credits.find((c) => c.id === "film-7777");
  assert.ok(credit, "filmography comp breakdown includes the film");
  assert.ok(credit.backend >= expected, "filmography backend includes re-release backend");

  assert.equal(feeRows(s).length, feesBefore, "fixed creative fees not re-paid");
  assert.equal(s.ledger.filter((l) => /President creative fee/.test(String(l[1]))).length, 0);
  assert.deepEqual(s.career?.creditedFilms ?? {}, creditsBefore, "no duplicate career credits");

  // Advancing further never pays the same re-release backend twice.
  s = command(s, "advance", { weeks: 3 });
  assert.equal(backendRows(s).length, 1);
  assert.equal(s.ledger.filter((l) => /^President backend \(re-release\)/.test(String(l[1]))).length, 1);
});

test("Unprofitable re-release pays $0 backend; zero backend % pays nothing", () => {
  let s = setup({ founderRoles: ["Director"] });
  s = command(s, "advance", { weeks: 1 });
  setPresidentCreativePay(s, { backendPct: 10 });
  const wealthBefore = s.career.personalWealth || 0;
  s = command(s, "reReleaseFilm", { id: 7777, edition: "Standard", marketing: 400 });
  // Force the run's economics negative before it closes.
  const live = film(s).reReleases[0];
  live.marketing = 10_000_000;
  s = finishRun(s);
  const rr = film(s).reReleases[0];
  assert.ok((rr.rental || 0) - (rr.masteringCost || 0) - (rr.marketing || 0) <= 0);
  assert.equal(rr.presidentBackend, 0);
  assert.equal(backendRows(s).length, 0);
  assert.equal(s.ledger.filter((l) => /^President backend \(re-release\)/.test(String(l[1]))).length, 0);
  assert.equal(s.career.personalWealth || 0, wealthBefore);

  let z = setup({ founderRoles: ["Director"] });
  z = command(z, "advance", { weeks: 1 });
  z = command(z, "reReleaseFilm", { id: 7777, edition: "Anniversary", marketing: 800 });
  z = finishRun(z);
  assert.equal(film(z).reReleases[0].presidentBackend, 0, "default 0% backend pays nothing");
  assert.equal(backendRows(z).length, 0);

  let n = setup({ founderRoles: [] });
  n = command(n, "advance", { weeks: 1 });
  setPresidentCreativePay(n, { backendPct: 10 });
  n = command(n, "reReleaseFilm", { id: 7777, edition: "Anniversary", marketing: 800 });
  n = finishRun(n);
  assert.equal(film(n).reReleases[0].presidentBackend, 0, "no creative credit means no backend");
  assert.equal(backendRows(n).length, 0);
});

test("Film Library 'Oldest first' sorts ascending by release and is the reverse of 'Newest first'", () => {
  const s = setup();
  s.films.push(classicFilm({ id: 8001, title: "Middle", release: 120, actualRelease: 120 }));
  s.films.push(classicFilm({ id: 8002, title: "Latest", release: 240, actualRelease: 240 }));
  s.films.push(classicFilm({ id: 8003, title: "Earliest", release: 2, actualRelease: 2 }));
  const newest = catalogPage(s, { libSort: "Newest first" }).rows.map((f) => f.id);
  const oldest = catalogPage(s, { libSort: "Oldest first" }).rows.map((f) => f.id);
  assert.deepEqual(oldest, [8003, 7777, 8001, 8002]);
  assert.deepEqual(oldest, [...newest].reverse());

  const html = catalog(s, {}, {
    esc: (x) => String(x),
    select: (label, key, values, cur) => `<select name="${key}">${values.map((v) => `<option${v === cur ? " selected" : ""}>${v}</option>`).join("")}</select>`,
    btn: (l) => `<button>${l}</button>`,
    stats: () => "",
    panel: (t, b) => t + b,
    go: (i, l) => `<button data-page="${i}">${l ?? ""}</button>`,
    table: () => "",
  }).view();
  const sortSelect = html.match(/<select name="libSort">([\s\S]*?)<\/select>/)[1];
  assert.ok(sortSelect.indexOf("Newest first") < sortSelect.indexOf("Oldest first"), "Oldest first listed right after Newest first");
  assert.ok(sortSelect.includes("Oldest first"));
});

test("'Film Licensing' label on page list, Industry diary bar, Film Library button and page heading; 'IP & Licensing' intact", () => {
  const ui = src("ui.js");
  const pages = ui.match(/const pages = \[([\s\S]*?)\];/)[1];
  const labels = [...pages.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.equal(labels[17], "Film Licensing");
  assert.ok(labels.includes("IP & Licensing"));
  assert.ok(!labels.includes("Licensing"), "no bare Licensing page label remains");

  const s = setup();
  const h = {
    esc: (x) => String(x),
    btn: (l, a, v) => `<button data-a="${a}" data-v="${v}">${l}</button>`,
    form: (a, b) => b,
    field: () => "",
    select: (l, k, v) => `<select name="${k}">${(v || []).map((x) => `<option>${x}</option>`).join("")}</select>`,
    table: () => "",
    stats: () => "",
    panel: (t, b) => `<h3>${t}</h3>${b}`,
    go: (i, l) => `<button data-page="${i}">${l ?? labels[i]}</button>`,
    money: (n) => String(n),
    person: () => "",
    filmLink: () => "",
  };
  const ind = screens(s, h);
  const menu = ind.menu();
  assert.match(menu, /data-page="17">Film Licensing</);
  assert.doesNotMatch(menu, />Licensing</);
  const heading = ind.views[6]();
  assert.match(heading, /<h3>Film Licensing<\/h3>/);

  const lib = catalog(s, {}, { ...h, panel: (t, b) => t + b }).view();
  assert.match(lib, /data-page="17">Film Licensing</);
});
