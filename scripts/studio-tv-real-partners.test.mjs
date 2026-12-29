import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  LEGACY_TV_PARTNERS,
  allTvPartnerNames,
  initTelevision,
  tvPartnerOptions,
  tvLinearPartners,
  tvStreamingPartners,
} from "../work/studio-empire/tv.js";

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

function fresh(year = 2026, timeline) {
  return create({ studio: "Partner Pictures", producer: "Austin Buhl", level: "1", cash: "200000", seed: 77, year, timeline });
}

const roundTrip = (s) => migrate(JSON.parse(JSON.stringify(s)));

test("TV partner options list real networks and real streamers, filtered by distribution", () => {
  const s = fresh(2026);
  const linear = tvPartnerOptions(s, "Broadcast/Cable");
  for (const n of ["NBC", "CBS", "ABC", "FOX", "The CW", "PBS", "HBO", "FX", "AMC", "Showtime", "Starz", "TNT", "TBS", "USA Network", "Syfy"]) {
    assert.ok(linear.includes(n), "Broadcast/Cable should offer " + n);
  }
  assert.ok(!linear.includes("Netflix"), "Broadcast/Cable should not offer streamers");

  const streaming = tvPartnerOptions(s, "Third-Party License");
  for (const n of ["Netflix", "Prime Video", "Hulu", "Apple TV+", "Disney+", "Max", "Peacock", "Paramount+", "Tubi", "Crunchyroll"]) {
    assert.ok(streaming.includes(n), "Third-Party License should offer " + n);
  }
  assert.ok(!streaming.includes("HBO Max"), "HBO Max rebranded to Max in 2023");
  assert.ok(!streaming.includes("NBC"), "Third-Party License should not offer linear networks once streaming exists");

  for (const list of [linear, streaming, allTvPartnerNames()]) {
    for (const legacy of LEGACY_TV_PARTNERS) assert.ok(!list.includes(legacy), "Fictional partner still offered: " + legacy);
  }

  // Era awareness follows the streaming simulation's launch dates and rebrands.
  const s2012 = fresh(2012);
  assert.deepEqual(tvStreamingPartners(s2012).sort(), ["Crunchyroll", "Hulu", "Netflix", "Prime Video"].sort());
  const s2000 = fresh(2000);
  assert.deepEqual(tvStreamingPartners(s2000), []);
  assert.deepEqual(tvPartnerOptions(s2000, "Third-Party License"), tvLinearPartners(s2000), "Pre-streaming era licenses fall back to real networks");
  assert.ok(tvLinearPartners(s2000).includes("The WB"));
  assert.ok(!tvLinearPartners(s2000).includes("The CW"));
  assert.ok(tvStreamingPartners(fresh(2022)).includes("HBO Max"));

  // Fictional timeline uses the same real partners.
  const fic = fresh(2026, "fictional");
  assert.deepEqual(tvPartnerOptions(fic, "Broadcast/Cable"), linear);
  assert.deepEqual(tvPartnerOptions(fic, "Third-Party License"), streaming);
});

test("Own Streaming partner options show the player's own service", () => {
  const s = fresh(2026);
  assert.deepEqual(tvPartnerOptions(s, "Own Streaming"), tvPartnerOptions(s, "Third-Party License"));
  s.empire = s.empire || {};
  s.empire.service = { name: "Buhl+", launch: 0, price: 12, marketing: 500, content: 500, territories: 2, subs: 500000, reputation: 60 };
  assert.deepEqual(tvPartnerOptions(s, "Own Streaming"), ["Buhl+"]);
});

test("TV shows with real broadcast/cable and streaming partners run, renew, syndicate and save", () => {
  let s = fresh(2026);
  const mk = (title, distribution, partner, extra = {}) =>
    act(s, "createTvSeries", { title, format: "Ongoing Series", genre: "Drama", episodes: 6, budgetPerEpisode: 2000, releaseCadence: "Weekly", distribution, partner, ...extra });

  const cash0 = s.cash;
  mk("Harbor Lights", "Broadcast/Cable", "NBC");
  mk("Night Shift", "Broadcast/Cable", "HBO");
  mk("Glass County", "Broadcast/Cable", "FX");
  mk("Orbit Nine", "Third-Party License", "Netflix");
  mk("Quiet Signal", "Third-Party License", "Apple TV+");
  assert.ok(s.cash !== cash0, "Greenlight and license fees should move cash");

  let tv = initTelevision(s);
  const partnerOf = (t) => tv.series.find((x) => x.title === t).seasons[0].partner;
  assert.equal(partnerOf("Harbor Lights"), "NBC");
  assert.equal(partnerOf("Night Shift"), "HBO");
  assert.equal(partnerOf("Glass County"), "FX");
  assert.equal(partnerOf("Orbit Nine"), "Netflix");
  assert.equal(partnerOf("Quiet Signal"), "Apple TV+");
  const nbc = tv.series.find((x) => x.title === "Harbor Lights").seasons[0];
  assert.ok(nbc.revenue > 0, "Broadcast license upfront should be paid");

  // Defaults and mismatched real partners resolve to the right type.
  mk("Default Linear", "Broadcast/Cable", "");
  mk("Default Stream", "Third-Party License", "");
  mk("Mismatch", "Broadcast/Cable", "Netflix");
  tv = initTelevision(s);
  assert.ok(tvLinearPartners(s).includes(partnerOf("Default Linear")));
  assert.ok(tvStreamingPartners(s).includes(partnerOf("Default Stream")));
  assert.ok(tvLinearPartners(s).includes(partnerOf("Mismatch")));

  for (let i = 0; i < 40; i++) step(s, 1);
  tv = initTelevision(s);
  for (const t of ["Harbor Lights", "Night Shift", "Glass County", "Orbit Nine", "Quiet Signal"]) {
    const season = tv.series.find((x) => x.title === t).seasons[0];
    assert.equal(season.stage, "Completed", t + " S1 should complete");
    assert.ok(season.viewership > 0, t + " should record viewership");
    assert.ok(season.revenue > 0, t + " should earn license revenue");
  }

  const harbor = tv.series.find((x) => x.title === "Harbor Lights");
  act(s, "renewTvSeries", { seriesId: harbor.id, seasonsOrdered: 1 });
  const renewed = initTelevision(s).series.find((x) => x.title === "Harbor Lights");
  assert.equal(renewed.seasons.length, 2);
  assert.equal(renewed.seasons[1].partner, "NBC", "Renewal keeps the real network");

  const orbit = initTelevision(s).series.find((x) => x.title === "Orbit Nine");
  act(s, "syndicateTvSeries", { seriesId: orbit.id });
  const synd = initTelevision(s).series.find((x) => x.title === "Orbit Nine").syndication;
  assert.ok(synd?.active);
  assert.ok(!LEGACY_TV_PARTNERS.includes(synd.partner), "Syndication default should be a real partner");

  const loaded = roundTrip(s);
  const ltv = initTelevision(loaded);
  assert.equal(ltv.series.find((x) => x.title === "Night Shift").seasons[0].partner, "HBO");
  assert.equal(ltv.series.find((x) => x.title === "Quiet Signal").seasons[0].partner, "Apple TV+");
  step(loaded, 3);
});

test("Legacy saves with fictional TV partners load, tick, renew and display without errors", () => {
  let s = fresh(2026);
  act(s, "createTvSeries", { title: "Old Deal", format: "Ongoing Series", genre: "Drama", episodes: 6, budgetPerEpisode: 2000, distribution: "Broadcast/Cable", partner: "HBO" });
  act(s, "createTvSeries", { title: "Old Stream", format: "Ongoing Series", genre: "Comedy", episodes: 6, budgetPerEpisode: 2000, distribution: "Third-Party License", partner: "Netflix" });
  const tv = initTelevision(s);
  tv.series.find((x) => x.title === "Old Deal").seasons[0].partner = "Continental Broadcasting";
  tv.series.find((x) => x.title === "Old Stream").seasons[0].partner = "Prime Meridian Streaming";

  let loaded = roundTrip(s);
  for (let i = 0; i < 40; i++) step(loaded, 1);
  let ltv = initTelevision(loaded);
  const old = ltv.series.find((x) => x.title === "Old Deal");
  assert.equal(old.seasons[0].partner, "Continental Broadcasting", "Legacy partner name is preserved");
  assert.equal(old.seasons[0].stage, "Completed");
  act(loaded, "renewTvSeries", { seriesId: old.id });
  ltv = initTelevision(loaded);
  assert.equal(ltv.series.find((x) => x.title === "Old Deal").seasons[1].partner, "Continental Broadcasting");
  const stream = ltv.series.find((x) => x.title === "Old Stream");
  act(loaded, "syndicateTvSeries", { seriesId: stream.id, partner: "GlobalStream" });
  assert.equal(initTelevision(loaded).series.find((x) => x.title === "Old Stream").syndication.partner, "GlobalStream");
  step(roundTrip(loaded), 2);
});
