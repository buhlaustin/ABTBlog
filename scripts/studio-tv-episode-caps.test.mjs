import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  TV_FORMATS,
  TV_FORMAT_LIST,
  initTelevision,
  runTelevisionAwards,
} from "../work/studio-empire/tv.js";
import { renderStreamingHub, setStreamingTab } from "../work/studio-empire/streaming-ui.js";
import { money } from "../work/studio-empire/currency.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = (file) => readFileSync(join(root, "work/studio-empire", file), "utf8");

function sandboxStudio() {
  return create(
    {
      studio: "Episode House",
      producer: "Austin Buhl",
      level: "1",
      cash: "500000",
      seed: 77,
      year: 2026,
      mode: "Sandbox",
      unlimited: true,
      rivals: 8,
      openStreaming: true,
    },
    77,
  );
}

function greenlight(s, extra) {
  return command(s, "createTvSeries", {
    genre: "Drama",
    budgetPerEpisode: 2000,
    releaseCadence: "Weekly",
    distribution: "Third-Party License",
    ...extra,
  });
}

function showByTitle(s, title) {
  return initTelevision(s).series.find((x) => x.title === title);
}

function releaseReady(s) {
  for (const show of initTelevision(s).series) {
    const season = (show.seasons || []).find((x) => x.stage === "Ready to Release");
    if (season) s = command(s, "releaseTvSeason", { seriesId: show.id, seasonNumber: season.seasonNumber });
  }
  return s;
}

function advanceUntil(s, pred, maxWeeks = 220) {
  for (let i = 0; i < maxWeeks; i++) {
    s = releaseReady(s);
    if (pred(s)) return s;
    s = command(s, "advance", { weeks: 1 });
  }
  s = releaseReady(s);
  if (pred(s)) return s;
  throw new Error("Series did not reach the expected state within " + maxWeeks + " weeks");
}

function assertFiniteSeason(season, label) {
  for (const key of ["episodes", "totalBudget", "spent", "revenue", "viewership", "peakViewership", "buzz"]) {
    if (season[key] == null) continue;
    assert.equal(Number.isFinite(season[key]), true, label + " " + key + " must be finite, got " + season[key]);
  }
  assert.ok(season.totalBudget > 0, label + " totalBudget");
  assert.ok(season.schedule.prodWeeks >= 2, label + " prodWeeks");
  assert.ok(season.schedule.prodWeeks < 80, label + " production should not freeze for years, got " + season.schedule.prodWeeks);
}

test("TV formats keep defaults and a minimum of 1 episode with no artificial maximum", () => {
  for (const id of TV_FORMAT_LIST) {
    const fmt = TV_FORMATS[id];
    assert.equal(fmt.minEpisodes, 1, id + " minEpisodes");
    assert.equal(fmt.maxEpisodes, undefined, id + " should not declare maxEpisodes");
    assert.ok(fmt.defaultEpisodes >= 1, id + " defaultEpisodes");
  }
  assert.equal(TV_FORMATS["Streaming Original"].defaultEpisodes, 8);
  assert.equal(TV_FORMATS["Ongoing Series"].defaultEpisodes, 10);
  assert.equal(TV_FORMATS.Special.defaultEpisodes, 1);

  const tvSrc = src("tv.js");
  assert.doesNotMatch(tvSrc, /maxEpisodes/);
  assert.match(src("phase4b-ui.js"), /field\("Episodes", "episodes",[\s\S]*?,\s*1\)/);
  assert.doesNotMatch(src("phase4b-ui.js"), /field\("Episodes", "episodes", 8, 1, 26\)/);
  assert.match(src("ui.js"), /field\("Episodes", "episodes", 8, 1\)/);
  assert.doesNotMatch(src("ui.js"), /field\("Episodes", "episodes", 8, 2, 24\)/);
  assert.match(src("streaming-ui.js"), /field\("Episodes", "episodes", 8, 1\)/);
  assert.match(src("engine.js"), /num\(d\.episodes, 1\)/);
  assert.doesNotMatch(src("engine.js"), /num\(d\.episodes, 2, 24\)/);
});

test("Streaming Originals commission form lets the player set episode count", () => {
  let s = sandboxStudio();
  s = command(s, "launch", {
    title: "Episode Play",
    price: 11,
    wait: 0,
    territories: 1,
    marketing: 80,
    content: 40,
    initial: "All",
  });
  setStreamingTab("originals");
  const html = renderStreamingHub(s, {
    btn: (label, action, id = "", cls = "") =>
      `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`,
    field: (label, key, value = "", min, max = 100000) =>
      `<label>${label}<input required name="${key}" value="${value}" ${
        min == null ? "" : 'type="number" min="' + min + '" max="' + max + '"'
      }></label>`,
    form: (action, body, label, id = "") =>
      `<form data-action="${action}" data-id="${id}">${body}<button>${label}</button></form>`,
    select: (label, key, opts, v) =>
      `<label>${label}<select name="${key}">${opts
        .map((x) => {
          const [id, t] = Array.isArray(x) ? x : [x, x];
          return `<option value="${id}" ${id === v ? "selected" : ""}>${t}</option>`;
        })
        .join("")}</select></label>`,
    panel: (title, body) => `<section><h3>${title}</h3>${body}</section>`,
    esc: (x) => String(x).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;"),
    money,
    filmLink: (f) => f.title,
    go: () => "",
    stats: () => "",
  });
  assert.match(html, /Commission streaming series/);
  assert.match(html, /name="episodes"/);
  assert.match(html, /min="1"/);
  assert.doesNotMatch(html, /name="episodes"[^>]*max="13"/);
  assert.doesNotMatch(html, /name="episodes"[^>]*max="14"/);
  assert.doesNotMatch(html, /name="episodes"[^>]*max="26"/);
});

test("Streaming Original and Ongoing Series accept 15, 24, and 52 episodes without clamping", () => {
  let s = sandboxStudio();
  const cases = [
    ["Stream Fifteen", "Streaming Original", 15, "Binge"],
    ["Stream Twenty Four", "Streaming Original", 24, "Binge"],
    ["Stream Fifty Two", "Streaming Original", 52, "Binge"],
    ["Hour Fifteen", "Ongoing Series", 15, "Weekly"],
    ["Hour Twenty Four", "Ongoing Series", 24, "Weekly"],
    ["Hour Fifty Two", "Ongoing Series", 52, "Weekly"],
    ["Long Special", "Special", 8, "Weekly"],
    ["Long Limited", "Limited Series", 15, "Weekly"],
  ];
  for (const [title, format, episodes, releaseCadence] of cases) {
    s = greenlight(s, { title, format, episodes, releaseCadence });
    const season = showByTitle(s, title).seasons[0];
    assert.equal(season.episodes, episodes, title + " kept requested episode count");
    assert.ok(season.totalBudget >= episodes * 1400, title + " budget scales with episodes");
    assert.ok(season.totalBudget <= episodes * 2000, title + " budget stays proportional to episode count");
    assertFiniteSeason(season, title);
  }

  s = greenlight(s, { title: "One Episode Hour", format: "Ongoing Series", episodes: 1, releaseCadence: "Weekly" });
  assert.equal(showByTitle(s, "One Episode Hour").seasons[0].episodes, 1);

  assert.throws(
    () => greenlight(s, { title: "Zero Episodes", format: "Streaming Original", episodes: 0 }),
    /whole number/,
  );
});

test("high episode counts survive production, weekly airing, binge drops, renewal, syndication, and awards", () => {
  let s = sandboxStudio();
  s = greenlight(s, {
    title: "Marathon Hour",
    format: "Ongoing Series",
    episodes: 24,
    releaseCadence: "Weekly",
    showrunnerId: "PLAYER",
  });
  s = greenlight(s, {
    title: "Binge Atlas",
    format: "Streaming Original",
    episodes: 52,
    releaseCadence: "Binge",
  });
  s = greenlight(s, {
    title: "Century Drop",
    format: "Streaming Original",
    episodes: 100,
    releaseCadence: "Binge",
  });

  const weekly = showByTitle(s, "Marathon Hour").seasons[0];
  const binge = showByTitle(s, "Binge Atlas").seasons[0];
  const century = showByTitle(s, "Century Drop").seasons[0];
  assert.equal(weekly.episodes, 24);
  assert.equal(binge.episodes, 52);
  assert.equal(century.episodes, 100);
  assertFiniteSeason(weekly, "Marathon Hour");
  assertFiniteSeason(binge, "Binge Atlas");
  assertFiniteSeason(century, "Century Drop");

  s = advanceUntil(s, (state) => showByTitle(state, "Marathon Hour").seasons[0].stage === "Completed");
  s = advanceUntil(s, (state) => showByTitle(state, "Binge Atlas").seasons[0].stage === "Completed");
  s = advanceUntil(s, (state) => showByTitle(state, "Century Drop").seasons[0].stage === "Completed");

  const weeklyDone = showByTitle(s, "Marathon Hour").seasons[0];
  const bingeDone = showByTitle(s, "Binge Atlas").seasons[0];
  const centuryDone = showByTitle(s, "Century Drop").seasons[0];
  assert.equal(weeklyDone.episodesAired, 24);
  assert.equal(weeklyDone.weeklyViewers.length, 24, "Weekly 24-episode season airs over 24 weeks");
  assert.equal(bingeDone.episodesAired, 52);
  assert.equal(bingeDone.weeklyViewers.length, 4, "Binge 52-episode season still uses the 4-week drop tail");
  assert.equal(centuryDone.episodesAired, 100);
  assert.equal(centuryDone.weeklyViewers.length, 4);
  assertFiniteSeason(weeklyDone, "Marathon Hour completed");
  assertFiniteSeason(bingeDone, "Binge Atlas completed");
  assertFiniteSeason(centuryDone, "Century Drop completed");
  assert.ok(weeklyDone.viewership > 0);
  assert.ok(bingeDone.peakViewership > 0);

  s = command(s, "renewTvSeries", { seriesId: showByTitle(s, "Marathon Hour").id, episodes: 30 });
  const renewed = showByTitle(s, "Marathon Hour");
  assert.equal(renewed.seasons.length, 2);
  assert.equal(renewed.seasons[1].episodes, 30, "Renewal keeps a 30-episode order");
  assertFiniteSeason(renewed.seasons[1], "Marathon Hour S2");

  s = command(s, "renewTvSeries", { seriesId: showByTitle(s, "Binge Atlas").id });
  const bingeRenewed = showByTitle(s, "Binge Atlas");
  assert.equal(bingeRenewed.seasons[1].episodes, 52, "Renewal inherits the previous 52-episode order");

  s = command(s, "syndicateTvSeries", { seriesId: showByTitle(s, "Binge Atlas").id });
  const syndicated = showByTitle(s, "Binge Atlas");
  assert.equal(syndicated.syndication?.active, true);
  assert.equal(Number.isFinite(syndicated.syndication.annualFee), true);
  assert.ok(syndicated.syndication.annualFee > 0);

  const ceremony = runTelevisionAwards(s);
  if (ceremony) {
    assert.equal(Number.isFinite(ceremony.playerWins), true);
    assert.equal(Number.isFinite(ceremony.playerNominations), true);
  }
});
