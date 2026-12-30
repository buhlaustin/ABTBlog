import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create, genres, documentaryProfile } from "../work/studio-empire/world.js";
import { command, free, gross } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { initTelevision } from "../work/studio-empire/tv.js";
import { profiles as seasonalProfiles } from "../work/studio-empire/windows.js";
import { generateGenreTitle } from "../work/studio-empire/live-historical.js";

const root = new URL("../work/studio-empire/", import.meta.url);
const src = (f) => readFileSync(new URL(f, root), "utf8");

function start(seed = 345, cash = 200000) {
  return create({ studio: "Doc House", producer: "Austin Buhl", year: 2016, cash, level: 1, timeline: "historical" }, seed);
}
const next = (s, weeks = 104) => command(s, "advance", { weeks });
function cast(s) {
  const ids = (role) => s.people.filter((p) => p.role === role && free(s, p)).map((p) => p.id);
  const [lead, support] = ids("Actor");
  return { director: ids("Director")[0], lead, support, budget: 900, weeks: 6, multi: true };
}

function produce(genre, strategy, seed = 448) {
  let s = command(start(seed), "create", {
    title: genre + " " + strategy,
    genre,
    secondary: genre === "Documentary" ? "Biopic" : "Documentary",
    premise: "A true story told on camera",
    budget: 900,
    audience: "Adults",
    rating: "PG-13",
  });
  const id = s.films[0].id;
  const act = (a, d = {}) => (s = command(s, a, { id, ...d }));
  // The first available writer is an A-list name whose quote rose with the recalibrated star-fee curve.
  act("write", { writer: s.people.find((p) => p.role === "Writer" && free(s, p)).id, price: 5000, weeks: 7 });
  s = next(s);
  act("approve");
  act("shoot", cast(s));
  s = next(s);
  try { act("resolve", { choice: "pay" }); } catch {}
  s = next(s);
  act("post", { editing: 60, sound: 30, testing: 20, effects: 10, reshoots: 0 });
  s = next(s);
  act("market", { strategy, wait: 3, ads: 300 });
  s = next(s);
  const opened = { ...s.films[0], weekly: s.films[0].weekly.map((w) => ({ ...w })) };
  for (let i = 0; i < 6 && s.films[0].stage !== "Library"; i++) s = next(s);
  return { s, f: s.films[0], opened };
}

const finite = (label, ...vals) => {
  for (const v of vals) assert.ok(Number.isFinite(v), label + " is not finite: " + v);
};

test("Documentary is the 20th genre and has seasonal, title and economics profiles", () => {
  assert.equal(genres.length, 20);
  assert.ok(genres.includes("Documentary"));
  assert.equal(new Set(genres).size, 20);
  assert.equal(seasonalProfiles.Documentary.length, 12);
  assert.ok(seasonalProfiles.Documentary.every((n) => Number.isFinite(n)));
  assert.ok(documentaryProfile.theatricalOpening < 1);
  assert.ok(documentaryProfile.streamingValue > 1);
  const s = start();
  const roll = (st, n) => Math.floor(((st.seed = (Math.imul(st.seed, 1664525) + 1013904223) >>> 0) / 4294967296) * n);
  const titles = new Set();
  for (let i = 0; i < 30; i++) titles.add(generateGenreTitle(s, "Documentary", roll));
  assert.ok(titles.size >= 5, "Documentary titles should be generated");
  for (const t of titles) assert.ok(typeof t === "string" && t.length > 2 && !/undefined/.test(t), "bad title " + t);
});

test("Documentary appears in script, film, TV, IP and talent genre dropdowns", () => {
  const ui = src("ui.js");
  assert.match(ui, /select\("Genre", "genre", genres\)/);
  assert.match(ui, /select\("Secondary", "secondary", \["", \.\.\.genres\]\)/);
  assert.match(src("talent-page-ui.js"), /"talentGenre",\s*\["All", \.\.\.genres\]/);
  assert.match(src("phase4b-ui.js"), /"createTvSeries"[\s\S]*?(?:tvSelect|select)\("Genre", "genre", genres/);
  const ip = src("ip-market-ui.js");
  assert.match(ip, /data-ipm-genre/);
  assert.match(ip, /\.\.\.gameGenres/);
});

test("Documentary film can be created, cast, filmed, released theatrically with finite results", () => {
  const { s, f, opened } = produce("Documentary", "Limited");
  assert.equal(f.genre, "Documentary");
  assert.equal(f.secondary, "Biopic");
  assert.ok(f.cast?.length >= 2, "cast assigned");
  finite("critics", f.critics);
  finite("audience", f.audienceScore);
  finite("gross", gross(f));
  finite("revenue", f.revenue);
  finite("cost", f.cost);
  assert.ok(f.critics >= 0 && f.critics <= 100);
  assert.ok(gross(f) > 0, "documentary earned theatrical gross");
  assert.ok(opened.weekly.length >= 1);
  for (const w of f.weekly) finite("weekly", w.total, w.dom ?? 0, w.int ?? 0);
  assert.ok(s.demand.length >= genres.length);
  assert.ok(!/NaN|undefined/.test(JSON.stringify(f)));

  const drama = produce("Drama", "Limited").f;
  assert.ok(f.critics >= drama.critics - 2, "documentaries should review at least as well as comparable dramas");
});

test("Documentary theatrical opening is niche while streaming value is strong", () => {
  const docWide = produce("Documentary", "Wide").opened;
  const dramaWide = produce("Drama", "Wide").opened;
  const docStream = produce("Documentary", "Streaming").f;
  const dramaStream = produce("Drama", "Streaming").f;
  const open = (f) => f.weekly[0]?.total ?? 0;
  finite("doc wide", open(docWide));
  finite("doc stream", docStream.revenue);
  assert.ok(open(docWide) < open(dramaWide), "documentary wide opening " + open(docWide) + " should be below drama " + open(dramaWide));
  assert.ok(docStream.revenue > 0);
  assert.ok(
    docStream.revenue / Math.max(1, open(docWide)) > dramaStream.revenue / Math.max(1, open(dramaWide)) * 0.9,
    "streaming should be relatively stronger for documentaries",
  );
});

test("Documentary TV docuseries can be created and aired", () => {
  let s = start(77, 300000);
  s = command(s, "createTvSeries", {
    title: "The Untold Truth",
    format: "Limited Series",
    genre: "Documentary",
    episodes: 6,
    budgetPerEpisode: 1200,
    releaseCadence: "Weekly",
    distribution: "Third-Party License",
    partner: "Netflix",
  });
  let show = initTelevision(s).series.find((x) => x.title === "The Untold Truth");
  assert.equal(show.genre, "Documentary");
  for (let i = 0; i < 40; i++) {
    const ready = initTelevision(s).series.find((x) => x.title === "The Untold Truth")?.seasons?.[0];
    if (ready?.stage === "Ready to Release") {
      s = command(s, "releaseTvSeason", { seriesId: initTelevision(s).series.find((x) => x.title === "The Untold Truth").id });
    }
    s = command(s, "advance", { weeks: 1 });
  }
  show = initTelevision(s).series.find((x) => x.title === "The Untold Truth");
  const season = show.seasons[0];
  assert.equal(season.stage, "Completed");
  finite("viewership", season.viewership);
  finite("revenue", season.revenue);
  assert.ok(season.viewership > 0);
  assert.ok(!/NaN/.test(JSON.stringify(show)));
});

test("Documentary survives a save/load round-trip and older saves gain demand + affinities", () => {
  let s = command(start(91), "create", { title: "Notes on the Record", genre: "Documentary", secondary: "Drama", premise: "Archives", budget: 700 });
  s = command(s, "createTvSeries", { title: "Inside Appalachia", format: "Ongoing Series", genre: "Documentary", episodes: 6, budgetPerEpisode: 800, distribution: "Broadcast/Cable", partner: "PBS" });
  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(loaded.films[0].genre, "Documentary");
  assert.equal(initTelevision(loaded).series.find((x) => x.title === "Inside Appalachia").genre, "Documentary");
  assert.equal(loaded.demand.length, genres.length);

  const legacy = JSON.parse(JSON.stringify(start(92)));
  legacy.demand = legacy.demand.slice(0, 19);
  const mf = legacy.people.find((p) => p.name === "Morgan Freeman");
  mf.secondary = "Thriller";
  const migrated = migrate(legacy);
  assert.equal(migrated.demand.length, 20);
  assert.ok(Number.isFinite(migrated.demand[19]));
  assert.equal(migrated.people.find((p) => p.name === "Morgan Freeman").secondary, "Documentary");
});

test("every genre, including Documentary, has debuted actor coverage", () => {
  for (const options of [{ timeline: "historical", year: 2006 }, { timeline: "historical", year: 2016 }, { timeline: "foundation", year: 2026 }]) {
    const s = create({ studio: "N", producer: "B", level: 1, cash: 100000, ...options }, 37);
    const actors = s.people.filter((p) => p.role === "Actor" && !p.retired && !(p.debutWeek > s.week));
    const covering = actors.filter((p) => p.genre === "Documentary" || p.secondary === "Documentary");
    assert.ok(covering.length >= 10, JSON.stringify(options) + " Documentary actors: " + covering.length);
  }
});
