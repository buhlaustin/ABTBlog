import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create, genres, generatedGenres, ROMANCE } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { initTelevision } from "../work/studio-empire/tv.js";
import { profiles as seasonalProfiles } from "../work/studio-empire/windows.js";
import { generateGenreTitle } from "../work/studio-empire/live-historical.js";
import { defaultRuntimeForGenre } from "../work/studio-empire/runtime.js";
import { generatedLibrary } from "../work/studio-empire/streaming-catalog.js";

const root = new URL("../work/studio-empire/", import.meta.url);
const src = (f) => readFileSync(new URL(f, root), "utf8");

function start(seed = 345, cash = 200000) {
  return create({ studio: "Romance House", producer: "Austin Buhl", year: 2016, cash, level: 1, timeline: "historical" }, seed);
}

test("Romance is the last genre, generated, and present in genre tables", () => {
  assert.equal(genres.at(-1), "Romance");
  assert.equal(genres.length, 21);
  assert.equal(new Set(genres).size, 21);
  assert.ok(generatedGenres.includes("Romance"));
  assert.ok(!generatedGenres.includes("Documentary"));
  assert.equal(seasonalProfiles.Romance.length, 12);
  assert.ok(seasonalProfiles.Romance.every((n) => Number.isFinite(n)));
  assert.equal(defaultRuntimeForGenre("Romance"), 108);
  assert.match(src("world.js"), /Romance: 1/);
  assert.match(src("runtime.js"), /Romance: 108/);
  assert.match(src("windows.js"), /Romance: \[/);
  assert.match(src("festival.js"), /\["Romance", 5\]/);
  assert.match(src("live-historical.js"), /Romance: \{/);
  assert.match(src("realestate.js"), /"Romance"/);
  assert.match(src("indie-auction.js"), /"Romance"/);
  assert.doesNotMatch(src("streaming-catalog.js"), /genre === "Romance" \?/);
  assert.doesNotMatch(src("streaming-licenses.js"), /genre === "Romance" \? "Comedy"/);
  assert.doesNotMatch(src("festival.js"), /g !== "Romance"/);

  const s = start();
  const roll = (st, n) => Math.floor(((st.seed = (Math.imul(st.seed, 1664525) + 1013904223) >>> 0) / 4294967296) * n);
  const titles = new Set();
  for (let i = 0; i < 30; i++) titles.add(generateGenreTitle(s, "Romance", roll));
  assert.ok(titles.size >= 5, "Romance titles should be generated");
  for (const t of titles) assert.ok(typeof t === "string" && t.length > 2 && !/undefined/.test(t), "bad title " + t);

  const lib = generatedLibrary(2026, false);
  assert.ok(lib.films.some((f) => f.genre === "Romance") || lib.series.some((f) => f.genre === "Romance"));
});

test("Romance appears in script, film, TV, IP and talent genre dropdowns", () => {
  const ui = src("ui.js");
  assert.match(ui, /select\("Genre", "genre", genres\)/);
  assert.match(ui, /select\("Secondary", "secondary", \["", \.\.\.genres\]\)/);
  assert.match(src("talent-page-ui.js"), /"talentGenre",\s*\["All", \.\.\.genres\]/);
  assert.match(src("phase4b-ui.js"), /"createTvSeries"[\s\S]*?(?:tvSelect|select)\("Genre", "genre", genres/);
  const ip = src("ip-market-ui.js");
  assert.match(ip, /data-ipm-genre/);
  assert.match(ip, /\.\.\.gameGenres/);
  assert.match(src("sandbox-ui.js"), /select\("Genre", "genre", genres/);
});

test("Romance is selectable and auto-generated on the script market and rival slate", () => {
  let s = start(77);
  s = command(s, "create", {
    title: "Second First Kiss",
    genre: "Romance",
    secondary: "Comedy",
    premise: "Two rivals share a summer house",
    budget: 1800,
    audience: "Adults",
    rating: "PG-13",
  });
  assert.equal(s.films[0].genre, "Romance");
  assert.equal(s.demand.length, genres.length);
  assert.ok(Number.isFinite(s.demand[genres.indexOf("Romance")]));

  const seen = new Set(s.market.map((x) => x.genre));
  for (let i = 0; i < 40 && !seen.has("Romance"); i++) {
    try {
      s = command(s, "advance", { weeks: 8 });
    } catch {
      try { s = command(s, "resolve", { choice: "pay" }); } catch {}
      s = command(s, "advance", { weeks: 1 });
    }
    for (const x of s.market) seen.add(x.genre);
    for (const x of s.competition) seen.add(x.genre);
  }
  assert.ok(seen.has("Romance"), "Romance should appear in generated scripts or rival films: " + [...seen].join(", "));
  assert.ok(!s.market.some((x) => x.genre === "Documentary"), "Documentary stays out of auto-generation");
});

test("Romance TV series can be created", () => {
  let s = start(88, 300000);
  s = command(s, "createTvSeries", {
    title: "Letters from Paris",
    format: "Limited Series",
    genre: "Romance",
    episodes: 6,
    budgetPerEpisode: 1200,
    releaseCadence: "Weekly",
    distribution: "Third-Party License",
    partner: "Netflix",
  });
  const show = initTelevision(s).series.find((x) => x.title === "Letters from Paris");
  assert.equal(show.genre, "Romance");
});

test("Romance talent affinities apply to new games and unedited existing saves", () => {
  const s = start(91);
  assert.equal(s.people.find((p) => p.name === "Julia Roberts").secondary, "Romance");
  assert.equal(s.people.find((p) => p.name === "Meg Ryan").secondary, "Romance");

  const legacy = JSON.parse(JSON.stringify(start(92)));
  const julia = legacy.people.find((p) => p.name === "Julia Roberts");
  julia.secondary = "Comedy";
  const edited = legacy.people.find((p) => p.name === "Meg Ryan");
  edited.secondary = "Thriller";
  const film = { id: 777, title: "Old Classic", genre: "Comedy", stage: "Library", release: 2 };
  legacy.films = [film];
  legacy.demand = legacy.demand.slice(0, 20);
  const migrated = migrate(legacy);
  assert.equal(migrated.people.find((p) => p.name === "Julia Roberts").secondary, "Romance");
  assert.equal(migrated.people.find((p) => p.name === "Meg Ryan").secondary, "Thriller");
  assert.equal(migrated.films[0].genre, "Comedy");
  assert.equal(migrated.demand.length, genres.length);
  assert.ok(Number.isFinite(migrated.demand[genres.indexOf(ROMANCE)]));
});

test("every genre, including Romance, has debuted actor coverage", () => {
  for (const options of [{ timeline: "historical", year: 2006 }, { timeline: "historical", year: 2016 }, { timeline: "foundation", year: 2026 }]) {
    const s = create({ studio: "N", producer: "B", level: 1, cash: 100000, ...options }, 37);
    const actors = s.people.filter((p) => p.role === "Actor" && !p.retired && !(p.debutWeek > s.week));
    const covering = actors.filter((p) => p.genre === "Romance" || p.secondary === "Romance");
    assert.ok(covering.length >= 10, JSON.stringify(options) + " Romance actors: " + covering.length);
  }
});
