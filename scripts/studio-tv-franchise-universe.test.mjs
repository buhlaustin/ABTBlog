import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  initTelevision,
  tvSeriesBrand,
  tvSeriesUniverse,
  franchiseTvSeries,
  universeTvSeries,
  tvBoostForFilm,
  filmBoostForTv,
  tvRoadmapEntries,
} from "../work/studio-empire/tv.js";
import { franchiseStats, universeStats } from "../work/studio-empire/universes.js";
import { televisionPanel } from "../work/studio-empire/phase4b-ui.js";

const act = (s, a, d = {}) => Object.assign(s, command(s, a, d));
function releaseReady(s) {
  for (const show of initTelevision(s).series) {
    const season = (show.seasons || []).find((x) => x.stage === "Ready to Release");
    if (season) act(s, "releaseTvSeason", { seriesId: show.id });
  }
  return s;
}
const step = (s, n = 1) => {
  for (let i = 0; i < n; i++) {
    releaseReady(s);
    Object.assign(s, command(s, "advance", { weeks: 1 }));
  }
  return releaseReady(s);
};

function freshStudio() {
  // create() reads the PRNG seed from its second argument; a seed on the options object is ignored.
  return create({ studio: "Novux Pictures", producer: "Austin Buhl", level: "1", cash: "400000", year: 2026 }, 777);
}

function setupWorld() {
  const s = freshStudio();
  act(s, "createUniverse", { title: "Novux Cosmic Universe" });
  const uni = s.universes[0];
  act(s, "brand", { title: "Starwatch", universe: String(uni.id) });
  act(s, "brand", { title: "Lone Ranger Files", universe: "" });
  const member = s.brands.find((b) => b.title === "Starwatch");
  const standalone = s.brands.find((b) => b.title === "Lone Ranger Files");
  return { s, uni, member, standalone };
}

const tvBase = {
  format: "Ongoing Series",
  genre: "Drama",
  episodes: 6,
  budgetPerEpisode: 3000,
  releaseCadence: "Weekly",
  distribution: "Third-Party License",
};

const findShow = (s, title) => initTelevision(s).series.find((x) => x.title === title);

function fakeFilm(s, brandId, extra = {}) {
  const f = {
    id: 9000 + s.films.length,
    title: "Film " + s.films.length,
    stage: "Library",
    brands: brandId != null ? [brandId] : [],
    primaryBrand: brandId,
    participatingBrands: [],
    universe: null,
    release: s.week,
    audienceScore: 82,
    dom: 50000,
    int: 60000,
    revenue: 50000,
    cost: 30000,
    quality: 80,
    contracts: [],
    weekly: [],
    cast: [],
    ...extra,
  };
  s.films.push(f);
  return f;
}

test("1. Create TV series linked to a Franchise (form strings) and sync its Shared Universe", () => {
  const { s, uni, member, standalone } = setupWorld();
  act(s, "createTvSeries", { ...tvBase, title: "Starwatch: Vanguard", brandId: String(member.id), universeId: "" });
  const show = findShow(s, "Starwatch: Vanguard");
  assert.equal(show.brandId, member.id, "Franchise link saved from form string");
  assert.equal(show.universeId, uni.id, "Franchise's shared universe synced onto the series");

  act(s, "createTvSeries", { ...tvBase, title: "Ranger Case Files", brandId: String(standalone.id) });
  const solo = findShow(s, "Ranger Case Files");
  assert.equal(solo.brandId, standalone.id);
  assert.equal(solo.universeId, null, "Standalone franchise does not invent a universe");

  act(s, "createTvSeries", { ...tvBase, title: "Cosmic Stories", universeId: String(uni.id) });
  const uniShow = findShow(s, "Cosmic Stories");
  assert.equal(uniShow.brandId, null);
  assert.equal(uniShow.universeId, uni.id, "Universe id from form string stored as number");
  assert.equal(tvRoadmapEntries(s, { universeId: uni.id }).length, 2, "Universe roadmap sees direct + franchise-synced series");
  assert.equal(tvRoadmapEntries(s, { brandId: member.id }).length, 1);
});

test("2. Phase linking places a series in a universe phase", () => {
  const { s, uni } = setupWorld();
  act(s, "createPhase", { universe: uni.id, title: "Phase One" });
  const phase = s.universes[0].phases[0] || s.universes[0].sagas?.[0]?.phases?.[0];
  assert.ok(phase, "phase created");
  act(s, "createTvSeries", { ...tvBase, title: "Phase Show", phaseId: String(phase.id) });
  const show = findShow(s, "Phase Show");
  assert.equal(show.phaseId, phase.id);
  assert.equal(show.universeId, uni.id, "Phase implies its universe");
});

test("3. Link an existing standalone TV series to a Franchise, then a Universe, then unlink", () => {
  const { s, uni, member } = setupWorld();
  act(s, "createTvSeries", { ...tvBase, title: "Standalone Hour" });
  let show = findShow(s, "Standalone Hour");
  assert.equal(show.brandId, null);
  assert.equal(show.universeId, null);

  act(s, "linkTvSeries", { seriesId: show.id, brandId: String(member.id), universeId: "" });
  show = findShow(s, "Standalone Hour");
  assert.equal(show.brandId, member.id, "Existing series linked to franchise");
  assert.equal(show.universeId, uni.id, "Universe synced from franchise");

  act(s, "linkTvSeries", { seriesId: show.id, universeId: String(uni.id) });
  show = findShow(s, "Standalone Hour");
  assert.equal(show.universeId, uni.id);
  assert.equal(show.brandId, member.id, "Universe-page link keeps franchise in same universe");

  act(s, "linkTvSeries", { seriesId: show.id, brandId: "", universeId: "" });
  show = findShow(s, "Standalone Hour");
  assert.equal(show.brandId, null);
  assert.equal(show.universeId, null);
  assert.throws(() => act(s, "linkTvSeries", { seriesId: show.id, brandId: "999" }), /Franchise not found/);
});

test("4. TV -> Film: acclaimed linked TV boosts upcoming franchise/universe films and franchise heat", () => {
  const { s, member, uni } = setupWorld();
  act(s, "createTvSeries", { ...tvBase, title: "Starwatch: Vanguard", brandId: String(member.id) });
  const film = fakeFilm(s, member.id, { stage: "Scheduled", release: s.week + 10, audienceScore: null });
  assert.equal(tvBoostForFilm(s, film).boost, 0, "No boost before the show airs");

  const show = findShow(s, "Starwatch: Vanguard");
  const season = show.seasons[0];
  season.stage = "Airing";
  season.quality = 88;
  season.viewership = 7;
  season.premiereWeek = s.week;
  season.airingWeeksLeft = 6;
  show.status = "Airing";
  const boost = tvBoostForFilm(s, film);
  assert.ok(boost.boost > 0.02, "Hit TV boosts franchise film, got " + boost.boost);
  assert.ok(boost.boost <= 0.12);

  const unrelated = fakeFilm(s, null, { stage: "Scheduled", release: s.week + 5 });
  assert.equal(tvBoostForFilm(s, unrelated).boost, 0, "Standalone films unaffected");

  film.stage = "Library";
  unrelated.stage = "Library";
  const b = s.brands[member.id];
  b.fatigue = 40;
  b.momentum = 50;
  const u = s.universes.find((x) => x.id === uni.id);
  u.fatigue = 30;
  step(s, 1);
  assert.ok(s.brands[member.id].fatigue < 40, "Airing hit TV helps franchise fatigue recover");
  assert.ok(s.brands[member.id].momentum > 50, "Airing hit TV keeps franchise momentum warm");
  assert.ok(s.universes.find((x) => x.id === uni.id).fatigue < 30, "Universe fatigue recovers too");

  // Weak TV does not boost (re-read after advance replaced the state objects)
  const liveSeason = findShow(s, "Starwatch: Vanguard").seasons[0];
  liveSeason.quality = 55;
  liveSeason.viewership = 1.5;
  season.quality = 55;
  season.viewership = 1.5;
  assert.equal(tvBoostForFilm(s, film).boost, 0);
});

test("5. Film -> TV: successful franchise film lifts linked series viewership and renewal leverage", () => {
  const { s, member } = setupWorld();
  act(s, "createTvSeries", { ...tvBase, title: "Starwatch: Vanguard", brandId: String(member.id) });
  const show = findShow(s, "Starwatch: Vanguard");
  assert.equal(filmBoostForTv(s, show).boost, 0);
  fakeFilm(s, member.id, { release: s.week, audienceScore: 85 });
  const boost = filmBoostForTv(s, show);
  assert.ok(boost.boost > 0.01, "Hit film boosts linked TV, got " + boost.boost);
  assert.ok(boost.boost <= 0.15);

  // Viewership: compare identical airing weeks with and without the film boost.
  const run = (withFilm) => {
    const t = setupWorld();
    act(t.s, "createTvSeries", { ...tvBase, title: "Starwatch: Vanguard", brandId: String(t.member.id) });
    // Both worlds keep a library title so weekly licensing draws the same RNG.
    // Only the Starwatch film is in scope for filmBoostForTv.
    if (withFilm) fakeFilm(t.s, t.member.id, { release: t.s.week, audienceScore: 88 });
    else fakeFilm(t.s, t.standalone.id, { release: t.s.week, audienceScore: 88 });
    for (let i = 0; i < 40; i++) step(t.s, 1);
    return findShow(t.s, "Starwatch: Vanguard").seasons[0];
  };
  const plain = run(false);
  const tied = run(true);
  assert.equal(plain.stage, "Completed");
  assert.equal(tied.stage, "Completed");
  assert.equal(tied.quality, plain.quality, `Same seed must roll the same season quality, got tied ${tied.quality} vs plain ${plain.quality}`);
  assert.ok(tied.viewership > plain.viewership, `Tied viewership ${tied.viewership} > plain ${plain.viewership}`);
});

test("6. Franchise & Universe stats include linked TV without changing film financials", () => {
  const { s, member, uni } = setupWorld();
  const filmOnly = franchiseStats(s, member.id);
  act(s, "createTvSeries", { ...tvBase, title: "Starwatch: Vanguard", brandId: String(member.id) });
  act(s, "createTvSeries", { ...tvBase, title: "Cosmic Stories", universeId: String(uni.id) });
  for (let i = 0; i < 40; i++) step(s, 1);
  const fst = franchiseStats(s, member.id);
  assert.equal(fst.worldwide, filmOnly.worldwide);
  assert.equal(fst.tvSeriesCount, 1);
  assert.ok(fst.tvSeasons >= 1);
  assert.ok(fst.tvRevenue > 0, "TV revenue attributed to franchise");
  assert.ok(fst.tvAvgViewership > 0);
  const ust = universeStats(s, uni.id);
  assert.equal(ust.tvSeriesCount, 2, "Universe counts franchise series + direct series once each");
  assert.equal(franchiseTvSeries(s, member.id).length, 1);
  assert.equal(universeTvSeries(s, uni.id).length, 2);
});

test("7. Save/load round-trip and backward compatibility with older saves", () => {
  const { s, member, uni } = setupWorld();
  act(s, "createTvSeries", { ...tvBase, title: "Starwatch: Vanguard", brandId: String(member.id) });
  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  const show = findShow(loaded, "Starwatch: Vanguard");
  assert.equal(show.brandId, member.id);
  assert.equal(show.universeId, uni.id);

  // Older save: TV series without any link fields, plus legacy string universe id.
  const old = JSON.parse(JSON.stringify(s));
  for (const sh of old.television.series) {
    delete sh.brandId;
    delete sh.universeId;
    delete sh.phaseId;
    delete sh.sagaId;
  }
  old.television.series.push({ ...old.television.series[0], id: "tv_legacy", title: "Legacy", universeId: String(uni.id) });
  const migrated = migrate(old);
  const legacyPlain = findShow(migrated, "Starwatch: Vanguard");
  assert.equal(legacyPlain.brandId, null);
  assert.equal(legacyPlain.universeId, null);
  assert.equal(findShow(migrated, "Legacy").universeId, uni.id, "String universe ids normalized");
  step(migrated, 3);
  assert.equal(franchiseStats(migrated, member.id).tvSeriesCount, 0);

  // No television block at all
  const ancient = JSON.parse(JSON.stringify(s));
  delete ancient.television;
  const m2 = migrate(ancient);
  assert.equal(franchiseStats(m2, member.id).tvSeriesCount, 0);
  assert.equal(universeStats(m2, uni.id).tvSeriesCount, 0);
});

test("8. Television panel renders franchise picker, badges and link editor", () => {
  const { s, member } = setupWorld();
  act(s, "createTvSeries", { ...tvBase, title: "Starwatch: Vanguard", brandId: String(member.id) });
  const esc = (x) => String(x ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const h = {
    panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
    stats: (rows) => rows.map((r) => r.join(": ")).join(" | "),
    table: (cols, rows) => "<table>" + cols + rows.map((r) => r.join("|")).join("\n") + "</table>",
    btn: (l, a, id) => '<button data-action="' + a + '" data-id="' + id + '">' + l + "</button>",
    form: (a, html, label) => '<form data-action="' + a + '">' + html + "<button>" + label + "</button></form>",
    field: (l, k, v) => '<label>' + l + '<input name="' + k + '" value="' + (v ?? "") + '"></label>',
    select: (l, k, opts) => "<label>" + l + "<select name=\"" + k + "\">" + opts.map((o) => "<option>" + o + "</option>").join("") + "</select></label>",
    esc,
    money: (n) => "$" + n,
  };
  const shows = televisionPanel(s, h, { tvSubTab: "shows" });
  assert.match(shows, /Franchise · Starwatch/);
  assert.match(shows, /Universe · Novux Cosmic Universe/);
  assert.match(shows, /Linked|Boosting films|Film tie-in|Standalone/);
  const green = televisionPanel(s, h, { tvSubTab: "greenlight" });
  assert.match(green, /<select name="brandId">/);
  const links = televisionPanel(s, h, { tvSubTab: "links" });
  assert.match(links, /data-action="linkTvSeries"/);
});
