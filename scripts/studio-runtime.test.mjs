import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command, free } from "../work/studio-empire/engine.js";
import { filmDetailHeaderHtml } from "../work/studio-empire/film-detail-ui.js";
import {
  defaultRuntimeForGenre,
  filmRuntimeLabel,
  formatRuntimeHoursMinutes,
  RUNTIME_MAX,
  RUNTIME_MIN,
} from "../work/studio-empire/runtime.js";
import { money } from "../work/studio-empire/currency.js";

const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const btn = (label, action, id = "", cls = "") =>
  `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`;
const person = (id) =>
  `<button type="button" class="link" data-action="openPerson" data-id="${id}">Person ${id}</button>`;
const filmLink = (f) => btn(esc(f.title), "film", f.id, "link");
const helpers = { esc, btn, person, money, filmLink };

function start(seed = 42) {
  return create(
    { studio: "Apex", producer: "Austin", year: 2026, cash: 200000, level: 1 },
    seed,
  );
}

function pickFree(s, role, count = 1) {
  return s.people
    .filter((p) => p.role === role && free(s, p))
    .sort((a, b) => a.fee - b.fee)
    .slice(0, count);
}

function developToPost(genre = "Drama") {
  let s = start();
  const w = pickFree(s, "Writer", 1)[0];
  s = command(s, "create", {
    title: "Runtime Test",
    genre,
    premise: "A studio test premise",
    budget: 2000,
  });
  const filmId = s.films.at(-1).id;
  s = command(s, "write", { id: filmId, writer: w.id, price: w.fee, weeks: 5 });
  while (s.films.find((f) => f.id === filmId).stage === "Writing") {
    s = command(s, "advance", { weeks: 1 });
  }
  s = command(s, "approve", { id: filmId });
  const dir = pickFree(s, "Director", 1)[0];
  const [a1, a2] = pickFree(s, "Actor", 2);
  s = command(s, "shoot", {
    id: filmId,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    budget: 5000,
    weeks: 4,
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
  return { s, filmId };
}

function finishPost(s, filmId, extra = {}) {
  s = command(s, "post", {
    id: filmId,
    editing: 400,
    effects: 400,
    sound: 300,
    testing: 100,
    reshoots: 0,
    ...extra,
  });
  while (s.films.find((x) => x.id === filmId).stage === "Finishing") {
    s = command(s, "advance", { weeks: 1 });
  }
  return s;
}

test("post-production with a chosen runtime applies that runtime to the film", () => {
  let { s, filmId } = developToPost("Thriller");
  s = finishPost(s, filmId, { runtime: 112 });
  const film = s.films.find((f) => f.id === filmId);
  assert.equal(film.runtime, 112);
  assert.equal(film.stage, "Marketing");
});

test("post-production stays backwards-compatible when runtime is omitted", () => {
  let { s, filmId } = developToPost("Drama");
  s = finishPost(s, filmId);
  const film = s.films.find((f) => f.id === filmId);
  assert.equal(film.runtime, undefined);
  assert.equal(film.stage, "Marketing");
});

test("post-production runtime keeps the existing 70–210 minute bounds", () => {
  const { s, filmId } = developToPost("Drama");
  const payload = {
    id: filmId,
    editing: 120,
    effects: 80,
    sound: 60,
    testing: 40,
    reshoots: 0,
  };
  assert.throws(() => command(s, "post", { ...payload, runtime: RUNTIME_MIN - 1 }));
  assert.throws(() => command(s, "post", { ...payload, runtime: RUNTIME_MAX + 1 }));
  const next = command(s, "post", { ...payload, runtime: RUNTIME_MIN });
  assert.equal(next.films.find((f) => f.id === filmId).runtime, RUNTIME_MIN);
});

test("film detail header badge strip displays the film runtime", () => {
  const s = start();
  const film = {
    id: 1,
    title: "Night Harbor",
    genre: "Thriller",
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    runtime: 112,
    stage: "Library",
    brands: [],
  };
  const html = filmDetailHeaderHtml(s, film, helpers);
  assert.match(html, /class="film-pill-row"/);
  assert.match(html, /film-pill-runtime/);
  assert.match(html, /112 min/);
  assert.doesNotMatch(html, /undefined min/);
  assert.doesNotMatch(html, />\s*min</);
});

test("film detail header uses a genre default runtime before post and hides empty pills", () => {
  const s = start();
  const estimated = filmDetailHeaderHtml(
    s,
    { id: 2, title: "Draft", genre: "Superhero", rating: "PG-13", stage: "Post", brands: [] },
    helpers,
  );
  assert.match(estimated, new RegExp(defaultRuntimeForGenre("Superhero") + " min"));
  const blank = filmRuntimeLabel({});
  assert.equal(blank, "");
  const emptyHeader = filmDetailHeaderHtml(
    s,
    { id: 3, title: "Untitled", stage: "Development", brands: [] },
    helpers,
  );
  assert.doesNotMatch(emptyHeader, /undefined/);
  assert.doesNotMatch(emptyHeader, /film-pill-runtime/);
});

test("runtime minutes format as natural hours and minutes", () => {
  assert.equal(formatRuntimeHoursMinutes(112), "1 hour 52 minutes");
  assert.equal(formatRuntimeHoursMinutes(108), "1 hour 48 minutes");
  assert.equal(formatRuntimeHoursMinutes(120), "2 hours");
  assert.equal(formatRuntimeHoursMinutes(60), "1 hour");
  assert.equal(formatRuntimeHoursMinutes(61), "1 hour 1 minute");
  assert.equal(formatRuntimeHoursMinutes(121), "2 hours 1 minute");
  assert.equal(formatRuntimeHoursMinutes(55), "55 minutes");
  assert.equal(formatRuntimeHoursMinutes(1), "1 minute");
  assert.equal(formatRuntimeHoursMinutes(null), "—");
  assert.equal(formatRuntimeHoursMinutes(undefined), "—");
  assert.equal(formatRuntimeHoursMinutes(0), "—");
});

test("post form includes runtime and Production no longer hosts the old recut editor", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  const empireUi = readFileSync(new URL("../work/studio-empire/empire-ui.js", import.meta.url), "utf8");
  assert.match(ui, /case "Post":/);
  assert.match(ui, /Runtime \(minutes\)/);
  assert.match(ui, /"runtime"/);
  assert.match(ui, /defaultRuntimeForGenre\(f\.genre\)/);
  assert.doesNotMatch(empireUi, /"recut"/);
  assert.doesNotMatch(empireUi, /Runtime in minutes/);
  assert.doesNotMatch(empireUi, /Re-edit · 2 weeks/);
});
