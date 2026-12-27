import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import {
  buildRatingDistribution,
  ensureFilmRating,
  evolveFilmRatings,
  getAllDatabaseFilms,
  findDatabaseFilm,
  getTop250,
  getFranchiseRankings,
  filmDbIdForSim,
  filmDbIdForHistorical,
} from "../work/studio-empire/film-database.js";
import {
  industryArchivesHubPanel,
  renderFilmProfile,
} from "../work/studio-empire/film-database-ui.js";
import {
  defaultRuntimeForGenre,
  formatRuntimeHoursMinutes,
} from "../work/studio-empire/runtime.js";

function makeHelpers() {
  const esc = (x) => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
  const btn = (label, action, id = "", cls = "") =>
    `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`;
  const panel = (title, body) => `<section><h3>${title}</h3>${body}</section>`;
  const stats = (items) => items.map(([a, b]) => `<div>${a}:${b}</div>`).join("");
  const table = (cols, rows) => `<table><thead><tr>${cols}</tr></thead><tbody>${rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("")}</tbody></table>`;
  const select = (label, key, opts, v) => `<select name="${key}">${opts.map((o) => "<option>" + (Array.isArray(o) ? o[1] : o) + "</option>").join("")}</select>`;
  const form = (action, html, label) => `<form data-action="${action}">${html}<button>${label}</button></form>`;
  const field = (label, key, value = "") => `<input name="${key}" value="${esc(value)}">`;
  const money = (n) => "$" + Number(n || 0).toLocaleString() + "K";
  return { esc, btn, panel, stats, table, select, form, field, money };
}

test("1. Rating distribution sums strictly to 100% across score profiles", () => {
  const cases = [
    [9.1, 95, 93, "masterpiece"],
    [7.4, 42, 92, "crowd-pleaser"],
    [6.8, 94, 58, "prestige-split"],
    [3.2, 22, 28, "flop"],
    [6.5, 65, 65, "mid"],
  ];
  for (const [comm, crit, aud, key] of cases) {
    const dist = buildRatingDistribution(comm, crit, aud, key);
    let total = 0;
    for (let star = 10; star >= 1; star--) {
      assert.ok(Number.isInteger(dist[star]) && dist[star] >= 0, `star ${star} must be non-negative int`);
      total += dist[star];
    }
    assert.equal(total, 100, `distribution for ${key} must sum to 100`);
  }
});

test("2. Deterministic persistence: save/reload preserves exact reviews & scores; weekly evolution appends without regenerating", () => {
  const s = create({ studio: "Apex Pictures", producer: "Alex Mercer", year: 2016, timeline: "historical", level: 1, cash: 50000 }, 42);
  // Inject a released player film
  const film = {
    id: 901,
    title: "Solar Drift",
    genre: "Sci-Fi",
    rating: "PG-13",
    stage: "Release",
    release: 1,
    strategy: "Wide",
    budget: 85000,
    cost: 85000,
    quality: 84,
    script: 82,
    chemistry: 78,
    critics: 86,
    audienceScore: 91,
    dom: 45000,
    int: 65000,
    revenue: 110000,
    weekly: [{ dom: 45000, int: 65000, total: 110000, change: 0 }],
    cast: [0, 1],
    writer: 2,
    director: 3,
    contracts: [],
    brands: [],
    history: [],
  };
  s.films.push(film);
  s.week = 1;

  evolveFilmRatings(s);
  const key = filmDbIdForSim(film.id);
  const initial = structuredClone(s.filmRatings[key]);
  assert.ok(initial, "film rating record should be persisted in s.filmRatings");
  assert.equal(initial.criticsScore, 86);
  assert.equal(initial.audienceScore, 91);
  assert.equal(initial.reviews.critics.length, 3);
  assert.equal(initial.reviews.audience.length, 3);

  // Simulate save/reload via JSON round-trip
  const reloaded = JSON.parse(JSON.stringify(s));
  const afterReload = findDatabaseFilm(reloaded, key);
  assert.deepEqual(afterReload.rating, initial, "save/reload must return 100% identical rating & reviews");

  // Advance through theatrical legs (weeks 2..6): volume grows, original theatrical reviews NEVER regenerate
  for (let w = 2; w <= 6; w++) {
    reloaded.week = w;
    reloaded.films[0].weekly.push({ dom: 15000, int: 20000, total: 35000, change: -20 });
    reloaded.films[0].dom += 15000;
    reloaded.films[0].int += 20000;
    evolveFilmRatings(reloaded);
  }
  const midRun = reloaded.filmRatings[key];
  assert.ok(midRun.audienceCount > initial.audienceCount, "audience rating count should grow over theatrical legs");
  assert.ok(midRun.criticsCount > initial.criticsCount, "critics count should grow during opening month");
  assert.deepEqual(midRun.reviews.critics, initial.reviews.critics, "existing critic reviews must never regenerate");
  assert.deepEqual(midRun.reviews.audience.slice(0, 3), initial.reviews.audience, "original theatrical audience reviews must never regenerate");

  // Verify zero double-counting: f.critics & f.audienceScore untouched
  assert.equal(reloaded.films[0].critics, 86);
  assert.equal(reloaded.films[0].audienceScore, 91);

  // Hit Streaming/Library milestone: appends exactly 1 Streaming review without touching prior 3
  reloaded.week = 14;
  reloaded.films[0].stage = "Library";
  const countBeforeStream = midRun.audienceCount;
  evolveFilmRatings(reloaded);
  const postStream = reloaded.filmRatings[key];
  assert.ok(postStream.milestones.streamingEvolved, "streaming milestone should be recorded");
  assert.ok(postStream.audienceCount > countBeforeStream, "streaming drop should add rating volume");
  assert.equal(postStream.reviews.audience.length, 4, "exactly one streaming review should be appended");
  assert.equal(postStream.reviews.audience[3].era, "Streaming");
  assert.deepEqual(postStream.reviews.audience.slice(0, 3), initial.reviews.audience);

  // Advancing further weeks does not duplicate streaming review
  reloaded.week = 20;
  evolveFilmRatings(reloaded);
  assert.equal(reloaded.filmRatings[key].reviews.audience.length, 4);
});

test("3. Top 250 Bayesian volume weighting prevents low-vote films from beating high-vote classics", () => {
  const s = create({ studio: "Apex Pictures", producer: "Alex Mercer", year: 2016, timeline: "fictional", level: 1, cash: 50000 }, 42);
  s.week = 10;
  // Film A: 9.2/10 community rating, but only 25 votes
  s.films.push({
    id: 101,
    title: "Tiny Indie Gem",
    genre: "Drama",
    stage: "Library",
    release: 2,
    strategy: "Limited",
    budget: 2000,
    cost: 2000,
    quality: 94,
    critics: 95,
    audienceScore: 95,
    dom: 500,
    int: 200,
    revenue: 700,
    weekly: [{ dom: 500, int: 200, total: 700, change: 0 }],
    cast: [],
    contracts: [],
    brands: [],
    history: [],
  });
  // Film B: 8.7/10 community rating, with 60,000 votes
  s.films.push({
    id: 102,
    title: "Beloved Blockbuster Classic",
    genre: "Sci-Fi",
    stage: "Library",
    release: 2,
    strategy: "Wide",
    budget: 180000,
    cost: 180000,
    quality: 89,
    critics: 88,
    audienceScore: 90,
    dom: 450000,
    int: 650000,
    revenue: 1100000,
    weekly: [{ dom: 450000, int: 650000, total: 1100000, change: 0 }],
    cast: [],
    contracts: [],
    brands: [],
    history: [],
  });
  // Seed baseline average films so global mean C is realistic (~6.5)
  for (let i = 0; i < 8; i++) {
    s.films.push({
      id: 200 + i,
      title: "Mid Release " + i,
      genre: "Comedy",
      stage: "Library",
      release: 2,
      strategy: "Wide",
      budget: 30000,
      cost: 30000,
      quality: 60,
      critics: 60,
      audienceScore: 62,
      dom: 25000,
      int: 20000,
      revenue: 45000,
      weekly: [{ dom: 25000, int: 20000, total: 45000, change: 0 }],
      cast: [],
      contracts: [],
      brands: [],
      history: [],
    });
  }
  evolveFilmRatings(s);
  s.filmRatings["sim:101"].communityRating = 9.2;
  s.filmRatings["sim:101"].audienceCount = 25;
  s.filmRatings["sim:102"].communityRating = 8.7;
  s.filmRatings["sim:102"].audienceCount = 60000;

  const top = getTop250(s, { limit: 10 });
  assert.equal(top[0].id, "sim:102", "high-vote 8.7 classic must outrank 25-vote 9.2 indie");
  const idxClassic = top.findIndex((x) => x.id === "sim:102");
  const idxTiny = top.findIndex((x) => x.id === "sim:101");
  assert.ok(idxClassic < idxTiny, "volume-weighted ranking must place high-vote film ahead of low-vote film");
});

test("4. Strict date-filtering in 2016 start & fictional timeline isolation", () => {
  const s2016 = create({ studio: "Apex Pictures", producer: "Alex Mercer", year: 2016, timeline: "historical", level: 1, cash: 50000 }, 42);
  const films2016 = getAllDatabaseFilms(s2016, { persist: false });
  assert.ok(films2016.length > 50, "2016 historical start should include pre-2016 historical films");
  assert.ok(films2016.every((f) => f.year <= 2016), "zero post-2016 films may appear in 2016 start");
  assert.equal(films2016.some((f) => /Oppenheimer|Endgame|Barbie|Anora|Dune/i.test(f.title)), false);
  assert.ok(films2016.some((f) => f.title === "Avatar" && f.year === 2009), "Avatar (2009) should be indexed");
  assert.ok(films2016.some((f) => f.title === "The Avengers" && f.year === 2012), "The Avengers (2012) should be indexed");

  // Fictional timeline excludes all historical films
  const sFic = create({ studio: "Apex Pictures", producer: "Alex Mercer", year: 2016, timeline: "fictional", level: 1, cash: 50000 }, 42);
  const ficFilms = getAllDatabaseFilms(sFic, { persist: false });
  assert.equal(ficFilms.filter((f) => f.origin === "Historical").length, 0);
});

test("5. Critic vs. audience divergence, Franchise Rankings & bidirectional Talent cross-linking", () => {
  const s = create({ studio: "Apex Pictures", producer: "Alex Mercer", year: 2016, timeline: "historical", level: 1, cash: 50000 }, 42);
  const recCrowd = ensureFilmRating(
    s,
    {
      id: "sim:555",
      origin: "Your Studio",
      title: "Turbo Heist",
      genre: "Action",
      strategy: "Wide",
      gross: 280000,
      budget: 90000,
      criticsScore: 38,
      audienceScore: 91,
    },
    { persist: true },
  );
  assert.equal(recCrowd.criticsScore, 38);
  assert.equal(recCrowd.audienceScore, 91);
  assert.ok(recCrowd.reviews.critics.length >= 3 && recCrowd.reviews.audience.length >= 3);

  // Franchise rankings include MCU in 2016 with only <= 2016 installments
  const franchises = getFranchiseRankings(s);
  const mcu = franchises.find((x) => x.name === "Marvel Cinematic Universe");
  assert.ok(mcu, "MCU should appear in Franchise Rankings in 2016");
  assert.ok(mcu.count >= 5, "MCU should have multiple pre-2016 installments");
  assert.ok(mcu.installments.every((f) => f.year <= 2016), "MCU installments must be strictly <= 2016");

  // Bidirectional link check: historical film with known talent links to openPerson
  const avengersId = filmDbIdForHistorical("The Avengers", 2012);
  const h = makeHelpers();
  const profileHtml = renderFilmProfile(s, avengersId, h);
  assert.match(profileHtml, /The Avengers/i);
  assert.match(profileHtml, /Audience Rating Distribution/i);
  assert.match(profileHtml, /Distribution total: 100%/i);
  assert.match(profileHtml, /data-action="openPerson"/, "Film Profile must link credited talent to 5-Tab Talent Profile");
});

test("6. Unified 4-sub-tab Industry Hub renders all 4 tabs cleanly", () => {
  const s = create({ studio: "Apex Pictures", producer: "Alex Mercer", year: 2016, timeline: "historical", level: 1, cash: 50000 }, 42);
  const h = makeHelpers();
  const state = {
    industryHubTab: "filmDb",
    rankingsSub: "top250",
    selectedFilmId: null,
    filmDbQuery: "",
    filmDbOrigin: "All",
    filmDbGenre: "All",
    filmDbDecade: "All",
    filmDbSort: "community",
    filmDbOffset: "0",
    top250Offset: "0",
    archiveYear: null,
    compareA: null,
    compareB: null,
    compareC: "",
    backlotQuery: "",
    backlotTopic: "All Topics",
    backlotSection: "All News",
  };
  const renderLegacy = () => "<section><h3>All-time box office</h3></section>";

  for (const [tab, expected] of [
    ["filmDb", /Industry Film Database/i],
    ["rankings", /All-Time Top 250 Films/i],
    ["archives", /Studio Archives/i],
    ["legacy", /All-time box office/i],
  ]) {
    state.industryHubTab = tab;
    const html = industryArchivesHubPanel(s, state, h, renderLegacy);
    assert.match(html, expected, `Sub-tab ${tab} must render cleanly`);
    assert.match(html, /Film Database/, "Sub-tab bar must stay visible");
    assert.match(html, /Top 250 &amp; Rankings|Top 250 & Rankings/);
    assert.match(html, /Studio Archives/);
    assert.match(html, /Studio Legacy/);
  }
});

function releasedFilm(overrides = {}) {
  return {
    id: 901,
    title: "Solar Drift",
    genre: "Sci-Fi",
    rating: "PG-13",
    stage: "Release",
    release: 1,
    strategy: "Wide",
    budget: 85000,
    cost: 85000,
    quality: 84,
    script: 82,
    chemistry: 78,
    critics: 86,
    audienceScore: 91,
    dom: 45000,
    int: 65000,
    revenue: 110000,
    weekly: [{ dom: 45000, int: 65000, total: 110000, change: 0 }],
    cast: [],
    contracts: [],
    brands: [],
    history: [],
    ...overrides,
  };
}

function boxOfficeSection(html) {
  const start = html.indexOf("Box Office &amp; Release Details");
  assert.ok(start >= 0, "Film Profile must include Box Office & Release Details");
  return html.slice(start, start + 1200);
}

test("7. Film Database Profile shows runtime in hours and minutes for player, rival, and archive films", () => {
  const h = makeHelpers();
  const s = create({ studio: "Apex Pictures", producer: "Alex Mercer", year: 2016, timeline: "historical", level: 1, cash: 50000 }, 42);
  s.week = 4;

  s.films.push(releasedFilm({ runtime: 112 }));
  const player = findDatabaseFilm(s, filmDbIdForSim(901));
  assert.equal(player.runtime, 112, "player-chosen post-production runtime must reach the Film Database");
  const playerHtml = renderFilmProfile(s, player.id, h);
  const playerBox = boxOfficeSection(playerHtml);
  assert.match(playerBox, /Runtime:1 hour 52 minutes/);
  assert.doesNotMatch(playerBox, /Runtime:112/);
  assert.match(playerHtml, /1 hour 52 minutes/);

  const playerFilm = s.films.find((f) => f.id === 901);
  playerFilm.runtime = undefined;
  playerFilm.genre = "Superhero";
  const genreDefault = findDatabaseFilm(s, filmDbIdForSim(901));
  assert.equal(genreDefault.runtime, defaultRuntimeForGenre("Superhero"));
  assert.match(
    boxOfficeSection(renderFilmProfile(s, genreDefault.id, h)),
    new RegExp("Runtime:" + formatRuntimeHoursMinutes(defaultRuntimeForGenre("Superhero"))),
  );

  s.competition = s.competition || [];
  s.competition.push({
    id: -41,
    title: "Rival Night Run",
    company: 0,
    genre: "Thriller",
    runtime: 108,
    release: 1,
    strategy: "Wide",
    budget: 40000,
    cost: 40000,
    quality: 70,
    critics: 68,
    audienceScore: 72,
    dom: 22000,
    int: 18000,
    revenue: 40000,
    weekly: [{ dom: 22000, int: 18000, total: 40000, change: 0 }],
    crew: [],
  });
  const rival = findDatabaseFilm(s, filmDbIdForSim(-41));
  assert.equal(rival.runtime, 108);
  assert.match(boxOfficeSection(renderFilmProfile(s, rival.id, h)), /Runtime:1 hour 48 minutes/);

  const avengersId = filmDbIdForHistorical("The Avengers", 2012);
  const avengers = findDatabaseFilm(s, avengersId);
  assert.ok(avengers.runtime > 0, "archive films keep a catalog runtime");
  const archiveBox = boxOfficeSection(renderFilmProfile(s, avengersId, h));
  assert.match(archiveBox, new RegExp("Runtime:" + formatRuntimeHoursMinutes(avengers.runtime)));
  assert.doesNotMatch(archiveBox, /Runtime:\d+ min/);

  s.films.push(releasedFilm({ id: 902, title: "Untitled Cut", genre: "", runtime: undefined }));
  const missing = findDatabaseFilm(s, filmDbIdForSim(902));
  assert.equal(missing.runtime, null);
  assert.match(boxOfficeSection(renderFilmProfile(s, missing.id, h)), /Runtime:—/);
});
