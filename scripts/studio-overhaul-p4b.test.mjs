import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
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
import { migrate } from "../work/studio-empire/calendar.js";
import { studioValuation } from "../work/studio-empire/production.js";
import { computeBalanceSheet } from "../work/studio-empire/corporate.js";
import { computeCareerStats, founderFilmography } from "../work/studio-empire/career.js";
import {
  IP_CATEGORIES,
  IP_CATEGORY_LIST,
  initIpPortfolio,
  syncIpPortfolio,
  commissionOriginalIp,
  licenseIpDeal,
  ipDemandModifier,
  ipExpansionOpportunities,
  ipPortfolioValuation,
} from "../work/studio-empire/ip.js";
import {
  TV_FORMATS,
  TV_FORMAT_LIST,
  initTelevision,
  createTvSeries,
  renewTvSeries,
  cancelTvSeries,
  syndicateTvSeries,
  runTelevisionAwards,
  tvRoadmapEntries,
} from "../work/studio-empire/tv.js";

function freshStudio() {
  const s = create({
    studio: "Novux Pictures",
    producer: "Austin Buhl",
    level: "1",
    cash: "200000",
    seed: 4242,
    year: 2026,
  });
  return s;
}

test("1. IP Expansion: standalone commissioning, all 8 categories, exclusivity lock & valuation reconciliation", () => {
  const s = freshStudio();
  assert.equal(IP_CATEGORY_LIST.length, 8, "Must have all 8 IP licensing categories");
  for (const id of [
    "video_game",
    "comic_book",
    "novel",
    "merchandise",
    "collectible",
    "theme_park",
    "live_entertainment",
    "television",
  ]) {
    assert.ok(IP_CATEGORIES[id], "Missing IP category: " + id);
  }

  const cashBefore = s.cash;
  const valBefore = studioValuation(s).ip;
  act(s, "commissionOriginalIp", {
    title: "Chronicles of Aether",
    genre: "Sci-Fi",
    budget: 800,
    premise: "An interstellar dynasty spanning five galaxies.",
    creativeApproval: true,
  });

  const p = initIpPortfolio(s);
  const ip = p.entries.find((e) => e.title === "Chronicles of Aether");
  assert.ok(ip, "Commissioned original IP must be registered");
  assert.equal(ip.origin, "Standalone Commission");
  assert.equal(s.cash, cashBefore - 800, "Cash must decrease by commission budget");
  assert.ok(ipPortfolioValuation(s) > 0, "Standalone IP must have positive valuation");
  assert.ok(studioValuation(s).ip > valBefore, "studioValuation().ip must include standalone IP");

  const bs = computeBalanceSheet(s);
  assert.equal(
    bs.assets.total,
    bs.liabilities.total + bs.equity.netWorth,
    "Balance Sheet must reconcile Assets = Liabilities + Equity",
  );

  // License across all 8 categories
  const cashBeforeLic = s.cash;
  for (const cat of IP_CATEGORY_LIST) {
    act(s, "licenseIpDeal", {
      ipId: ip.id,
      category: cat.id,
      territory: "Worldwide",
      exclusive: true,
      creativeApproval: true,
      termWeeks: 104,
    });
  }
  const ipLic = initIpPortfolio(s).entries.find((e) => e.title === "Chronicles of Aether");
  assert.equal(ipLic.licenses.length, 8, "All 8 categories licensed");
  assert.ok(s.cash > cashBeforeLic, "Upfront licensing fees must increase cash");
  assert.ok(ipLic.totalLicensingIncome > 0, "Per-IP licensing income must be tracked");

  // Exclusivity lock: double-licensing Video Games while active exclusive contract exists must fail
  assert.throws(
    () =>
      act(s, "licenseIpDeal", {
        ipId: ip.id,
        category: "video_game",
        territory: "North America",
        exclusive: false,
        termWeeks: 52,
      }),
    /exclusive/i,
    "Active exclusive Worldwide license must block overlapping North America deal",
  );

  // Expansion opportunities
  const opps = ipExpansionOpportunities(s, ip);
  assert.ok(opps.some((o) => o.kind === "Feature Film"), "Standalone IP should recommend Feature Film");
});

test("2. IP Realistic Brand Impact: licensed flops hurt recognition & demand while hits boost them (no guaranteed wins)", () => {
  const s = freshStudio();
  act(s, "commissionOriginalIp", {
    title: "Starfall Protocol",
    genre: "Action",
    budget: 1000,
  });
  const ip = initIpPortfolio(s).entries.find((e) => e.title === "Starfall Protocol");
  const startRec = ip.recognition;
  const startDemand = ipDemandModifier(s, { ipId: ip.id });

  // Force a Critical Flop game adaptation (Q30)
  act(s, "licenseIpDeal", {
    ipId: ip.id,
    category: "video_game",
    territory: "Worldwide",
    exclusive: true,
    creativeApproval: false,
    termWeeks: 104,
    _forcedQuality: 30,
  });

  // Advance past devWeeks (20) so the game releases and settles
  for (let i = 0; i < 22; i++) step(s);
  let ipAfter = initIpPortfolio(s).entries.find((e) => e.title === "Starfall Protocol");
  const flopDemand = ipDemandModifier(s, { ipId: ipAfter.id });
  assert.ok(ipAfter.recognition < startRec, "Flop adaptation must reduce IP recognition");
  assert.ok(ipAfter.sentiment < 0, "Flop adaptation must reduce IP sentiment");
  assert.ok(flopDemand < startDemand && flopDemand < 1.0, "Flop adaptation must reduce demand below 1.0");

  // Now force an Acclaimed Hit comic + novel to recover and boost brand
  act(s, "licenseIpDeal", {
    ipId: ip.id,
    category: "comic_book",
    territory: "Worldwide",
    exclusive: true,
    creativeApproval: true,
    termWeeks: 104,
    _forcedQuality: 92,
  });
  act(s, "licenseIpDeal", {
    ipId: ip.id,
    category: "theme_park",
    territory: "Worldwide",
    exclusive: true,
    creativeApproval: true,
    termWeeks: 104,
    _forcedQuality: 94,
  });
  for (let i = 0; i < 28; i++) step(s);
  ipAfter = initIpPortfolio(s).entries.find((e) => e.title === "Starfall Protocol");
  const hitDemand = ipDemandModifier(s, { ipId: ipAfter.id });
  assert.ok(hitDemand > flopDemand, "Acclaimed adaptations must boost demand relative to post-flop");
  assert.ok(ipAfter.adaptations.length >= 3, "Adaptation history must record all released licensed products");
});

test("3. Television: all 7 formats, Weekly vs Binge curves, renewals, syndication, cancellation & zero double-counting", () => {
  const s = freshStudio();
  assert.equal(TV_FORMAT_LIST.length, 7, "Must support all 7 television formats");
  for (const fmt of [
    "Limited Series",
    "Ongoing Series",
    "Animated Series",
    "Streaming Original",
    "Anthology Series",
    "Spin-Off",
    "Special",
  ]) {
    assert.ok(TV_FORMATS[fmt], "Missing TV format: " + fmt);
  }

  // Greenlight a Weekly Ongoing Series and a Binge Streaming Original
  act(s, "createTvSeries", {
    title: "The Obsidian Crown",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 6,
    budgetPerEpisode: 2000,
    releaseCadence: "Weekly",
    distribution: "Third-Party License",
    showrunnerId: "PLAYER",
  });
  act(s, "createTvSeries", {
    title: "Neon Drift",
    format: "Streaming Original",
    genre: "Sci-Fi",
    episodes: 6,
    budgetPerEpisode: 2000,
    releaseCadence: "Binge",
    distribution: "Third-Party License",
  });

  // Also greenlight the remaining 5 formats to verify full format coverage
  for (const [title, format] of [
    ["Six Days in Cairo", "Limited Series"],
    ["Robo-Rangers", "Animated Series"],
    ["Night Tales", "Anthology Series"],
    ["Crown: Origins", "Spin-Off"],
    ["Aether Live Special", "Special"],
  ]) {
    act(s, "createTvSeries", {
      title,
      format,
      genre: format === "Animated Series" ? "Animation" : "Drama",
      episodes: TV_FORMATS[format].defaultEpisodes,
      budgetPerEpisode: 1000,
      releaseCadence: "Weekly",
      distribution: "Third-Party License",
    });
  }

  const tv = initTelevision(s);
  assert.equal(tv.series.length, 7, "All 7 TV formats created");

  // Advance weeks until Weekly & Binge series complete Season 1
  for (let i = 0; i < 36; i++) step(s);

  let tvNow = initTelevision(s);
  let weeklyShow = tvNow.series.find((x) => x.title === "The Obsidian Crown");
  let bingeShow = tvNow.series.find((x) => x.title === "Neon Drift");
  assert.equal(weeklyShow.seasons[0].stage, "Completed", "Weekly series S1 should complete");
  assert.equal(bingeShow.seasons[0].stage, "Completed", "Binge series S1 should complete");

  // Verify distinct Weekly vs Binge curves
  assert.equal(weeklyShow.seasons[0].weeklyViewers.length, 6, "Weekly rollout airs over 6 weeks");
  assert.equal(bingeShow.seasons[0].weeklyViewers.length, 4, "Binge rollout tracks 4-week drop tail");
  assert.ok(
    bingeShow.seasons[0].weeklyViewers[0] > bingeShow.seasons[0].weeklyViewers[3],
    "Binge drop must peak in Week 1 and decay",
  );

  // Renewal & Syndication
  act(s, "renewTvSeries", { seriesId: weeklyShow.id, seasonsOrdered: 2 });
  weeklyShow = initTelevision(s).series.find((x) => x.title === "The Obsidian Crown");
  assert.equal(weeklyShow.seasons.length, 2, "Renewed series should have Season 2");

  const cashBeforeSyn = s.cash;
  act(s, "syndicateTvSeries", { seriesId: bingeShow.id });
  bingeShow = initTelevision(s).series.find((x) => x.title === "Neon Drift");
  assert.ok(bingeShow.syndication?.active, "Syndication should be active");
  assert.ok(s.cash > cashBeforeSyn, "Syndication upfront must increase cash");

  // Cancellation
  act(s, "cancelTvSeries", { seriesId: bingeShow.id });
  bingeShow = initTelevision(s).series.find((x) => x.title === "Neon Drift");
  assert.equal(bingeShow.status, "Cancelled");

  // Balance Sheet reconciliation with TV WIP + Library
  const bs = computeBalanceSheet(s);
  assert.equal(
    bs.assets.total,
    bs.liabilities.total + bs.equity.netWorth,
    "Balance Sheet must reconcile with TV WIP & Library",
  );
});

test("4. TV Integrations: Shared Universe Roadmap, Player Showrunner Career Credits & Annual Emmy-Style Awards", () => {
  const s = freshStudio();
  // Create a Shared Universe
  act(s, "createUniverse", { title: "Novux Cosmic Universe", description: "Worlds collide." });
  const uni = s.universes[0];

  act(s, "createTvSeries", {
    title: "Starwatch: Vanguard",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 6,
    budgetPerEpisode: 4000,
    releaseCadence: "Weekly",
    distribution: "Third-Party License",
    showrunnerId: "PLAYER",
    universeId: uni.id,
  });

  // Roadmap integration
  const roadmap = tvRoadmapEntries(s, { universeId: uni.id });
  assert.equal(roadmap.length, 1, "Universe roadmap must include linked TV series");
  assert.match(roadmap[0].title, /Starwatch: Vanguard/);

  // Advance until S1 wraps and September Emmy week (week 37) triggers
  for (let i = 0; i < 40; i++) step(s);

  const show = initTelevision(s).series.find((x) => x.title === "Starwatch: Vanguard");
  assert.equal(show.seasons[0].stage, "Completed");

  // Verify Player Showrunner career stats updated
  const showrunnerFilmog = founderFilmography(s, "Showrunner");
  assert.ok(
    showrunnerFilmog.some((x) => x.title.includes("Starwatch: Vanguard")),
    "Player Showrunner filmography must include completed TV season",
  );
  const careerStats = computeCareerStats(s);
  assert.ok(
    careerStats.byRole.Showrunner.credits >= 1,
    "Showrunner career role credits must increment",
  );

  // Verify Annual Television Academy Awards ran
  const tv = initTelevision(s);
  assert.ok(tv.awards.length >= 1, "Annual Television Academy Awards ceremony must run");
  const ceremony = tv.awards[0];
  assert.equal(ceremony.categories.length, 9, "Emmy-style ceremony must have all 9 major categories");
  assert.ok(ceremony.studioOfTheYear, "Ceremony must crown Network/Studio of the Year");
  assert.ok(ceremony.playerNominations >= 1, "Player TV series should receive nominations");
});

test("5. Idempotent Save Migration preserves pre-Phase-4B saves, talent IDs (0..1649), Phase 4A state & RNG", () => {
  const s = freshStudio();
  delete s.ipPortfolio;
  delete s.television;
  const rngBefore = s.rng;
  const talentCountBefore = s.people.length;
  const firstTalent = s.people[0].name;
  const lastTalent = s.people[talentCountBefore - 1].name;

  migrate(s);
  migrate(s); // idempotent second pass

  assert.ok(s.ipPortfolio && Array.isArray(s.ipPortfolio.entries), "ipPortfolio initialized");
  assert.ok(s.television && Array.isArray(s.television.series), "television initialized");
  assert.equal(s.rng, rngBefore, "Migration must not advance RNG");
  assert.equal(s.people.length, talentCountBefore, "Talent count preserved");
  assert.equal(s.people[0].name, firstTalent, "Talent ID 0 preserved");
  assert.equal(s.people[talentCountBefore - 1].name, lastTalent, "Last talent ID preserved");
  assert.ok(s.career && s.novux && s.realEstate, "Phase 4A state preserved");
});
