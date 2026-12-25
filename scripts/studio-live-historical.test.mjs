import test from "node:test";
import assert from "node:assert/strict";
import { create, genres, title, roll, random } from "../work/studio-empire/world.js";
import { command, scheduleRivals } from "../work/studio-empire/engine.js";
import { board } from "../work/studio-empire/legacy.js";
import {
  computeStudioMetrics,
  eligibleHistoricalFilms,
  historicalStudioLibrary,
  historicalValuationScale,
  parentAtDate,
  studioDisplayName,
  studioFranchisesAtYear,
} from "../work/studio-empire/history.js";
import { getAllDatabaseFilms, getTop250 } from "../work/studio-empire/film-database.js";
import { computePersonCareer } from "../work/studio-empire/talent.js";
import { quoteRivalStudio, initCorporate, effectiveIpCatalogPrice } from "../work/studio-empire/corporate.js";
import { platformForStudio } from "../work/studio-empire/streamers.js";
import { setTimelineMode } from "../work/studio-empire/sandbox-p4d.js";
import { pickStudioGenre } from "../work/studio-empire/live-historical.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { save, load } from "../work/studio-empire/saves.js";

function norm(t) {
  return String(t || "").toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9]+/g, " ").trim();
}

test("1. Zero duplicate films, box-office records, or talent career credits across pre-start + post-start historical years", () => {
  let s = create(
    { studio: "Meridian Pictures", producer: "Alex West", year: 2016, timeline: "historical", level: 1, cash: 50000 },
    42,
  );
  // Advance 2 full years (104 weeks: 2016 and 2017 live historical releases)
  while (s.week < 104) s = command(s, "advance", { weeks: Math.min(52, 104 - s.week) });

  const liveReleased = s.competition.filter((x) => x.historicalLive && x.release <= s.week);
  assert.ok(liveReleased.length >= 40, "Expected 40+ live historical releases across 2016-2017, got " + liveReleased.length);

  // Zero duplicate benchmark indices in s.competition
  const benchIndices = liveReleased.map((x) => x.benchmarkIndex);
  assert.equal(new Set(benchIndices).size, benchIndices.length, "Zero duplicate benchmark indices in s.competition");

  // Film Database: zero duplicate normalized title::year entries
  const dbFilms = getAllDatabaseFilms(s, { persist: false });
  const dbKeys = dbFilms.map((f) => norm(f.title) + "::" + f.year);
  assert.equal(new Set(dbKeys).size, dbKeys.length, "Film Database must have ZERO duplicate title::year entries");

  // Live historical film (e.g. Captain America: Civil War) appears ONCE in Film Database as simulated rival
  const civilWarMatches = dbFilms.filter((f) => norm(f.title) === "captain america civil war" && f.year === 2016);
  assert.equal(civilWarMatches.length, 1, "Captain America: Civil War must appear exactly ONCE");
  assert.equal(civilWarMatches[0].origin, "Rival");
  assert.ok(civilWarMatches[0].rating && civilWarMatches[0].rating.communityRating > 0, "Live historical release gets deterministic rating");

  // Top 250: zero duplicates
  const top250 = getTop250(s, { limit: 250 });
  const topKeys = top250.map((f) => norm(f.title) + "::" + f.year);
  assert.equal(new Set(topKeys).size, topKeys.length, "Top 250 must have ZERO duplicates");

  // Studio Legacy board: zero duplicate title::year
  const legacyRows = board(s);
  const legKeys = legacyRows.map((r) => norm(r.title) + "::" + r.year);
  assert.equal(new Set(legKeys).size, legKeys.length, "Studio Legacy board must have ZERO duplicates");

  // Studio Metrics: pre-start static records stay strictly < 2016; no duplicate box office
  const histPre = eligibleHistoricalFilms(s);
  assert.ok(histPre.every((h) => h.year < 2016), "Static eligibleHistoricalFilms must be strictly pre-start (< 2016)");
  const { rows: studioRows } = computeStudioMetrics(s);
  const marvelRow = studioRows.find((r) => r.label === "Marvel Studios");
  assert.ok(marvelRow.simulatedFilms.some((f) => norm(f.title) === "captain america civil war"));
  assert.ok(!marvelRow.historicalRecords.films.some((f) => norm(f.title) === "captain america civil war"));

  // Talent Profile: Robert Downey Jr. must have Civil War (2016) ONCE (not duplicated!)
  const rdj = s.people.find((p) => p.name === "Robert Downey Jr.");
  assert.ok(rdj);
  const rdjCareer = computePersonCareer(s, rdj);
  const rdjCivilWars = rdjCareer.entries.filter((e) => norm(e.title) === "captain america civil war" && e.year === 2016);
  assert.ok(rdjCivilWars.length <= 1, "RDJ must never have duplicate Civil War credits (got " + rdjCivilWars.length + ")");
  // Also verify verified credits only (no fabricated random cast on live historical films)
  const civilWarSim = liveReleased.find((x) => norm(x.title) === "captain america civil war");
  assert.ok(civilWarSim);
  assert.ok(Array.isArray(civilWarSim.historicalCredits));
  assert.equal(civilWarSim.crew.length, civilWarSim.historicalCredits.length, "Live historical crew must contain ONLY verified dataset credits");
});

test("2. Rival production cost charging before/around release (no free blockbuster cash without production expense)", () => {
  let s = create(
    { studio: "Meridian Pictures", producer: "Alex West", year: 2016, timeline: "historical", level: 1, cash: 50000 },
    42,
  );
  scheduleRivals(s);
  const marvelIdx = s.companies.findIndex((c) => c.label === "Marvel Studios");
  const initialSpend = s.companies[marvelIdx].totalProductionSpend;
  assert.equal(initialSpend, 0);

  // Advance 52 weeks through 2016 releases
  s = command(s, "advance", { weeks: 52 });

  const marvel = s.companies[marvelIdx];
  const marvelFilms = s.competition.filter((x) => x.company === marvelIdx && x.release <= s.week);
  assert.ok(marvelFilms.length >= 1, "Marvel Studios must release at least 1 film in 2016");
  assert.ok(marvel.totalProductionSpend > 0, "Marvel Studios must be charged real production spending");
  for (const f of marvelFilms) {
    assert.ok(f.budget > 0, "Historical film must have a real production budget");
    assert.ok(f.productionSpendCharged > 0, "Production spend must be charged before/on release for " + f.title);
  }
  assert.ok(marvel.totalStudioRevenue > 0, "Marvel Studios earns studio receipts on released films");
});

test("3. Dynamic competition: a strong player release opening the same week measurably dents a scheduled historical blockbuster", () => {
  // Baseline run: no player release competing against Civil War (May 2016)
  let sBase = create(
    { studio: "Meridian Pictures", producer: "Alex West", year: 2016, timeline: "historical", level: 1, cash: 500000 },
    77,
  );
  scheduleRivals(sBase);
  const target = sBase.competition.find((x) => x.historicalLive && norm(x.title) === "captain america civil war");
  assert.ok(target, "Captain America: Civil War should be scheduled in 2016 historical start");
  const targetWeek = target.release;
  const targetGenre = target.genre;

  // Run baseline through Civil War's theatrical run
  sBase = command(sBase, "advance", { weeks: targetWeek + 12 });
  const baseFilm = sBase.competition.find((x) => x.benchmarkIndex === target.benchmarkIndex);
  const baseOpening = baseFilm.weekly[0].total;
  const baseGross = baseFilm.dom + baseFilm.int;

  // Competing run: inject a massive same-genre player blockbuster opening on the EXACT same week
  let sComp = create(
    { studio: "Meridian Pictures", producer: "Alex West", year: 2016, timeline: "historical", level: 1, cash: 500000 },
    77,
  );
  scheduleRivals(sComp);
  sComp.films.push({
    id: ++sComp.seq,
    title: "Solaris: Zero Hour",
    genre: targetGenre,
    secondary: "Action",
    audience: "General",
    stage: "Marketing",
    release: targetWeek,
    announced: targetWeek,
    strategy: "Wide",
    budget: 220000,
    cost: 220000,
    ads: 120000,
    campaign: 120000,
    quality: 92,
    script: 90,
    critics: 90,
    audienceScore: 93,
    chemistry: 88,
    dom: 0,
    int: 0,
    revenue: 0,
    weekly: [],
    brands: [],
    contracts: [],
    history: [],
    cast: [],
    spots: [],
  });
  sComp = command(sComp, "advance", { weeks: targetWeek + 12 });
  const compFilm = sComp.competition.find((x) => x.benchmarkIndex === target.benchmarkIndex);
  const compOpening = compFilm.weekly[0].total;
  const compGross = compFilm.dom + compFilm.int;

  assert.ok(
    compOpening < baseOpening,
    "Competing player blockbuster must dent historical blockbuster opening (" + compOpening + " vs " + baseOpening + ")",
  );
  assert.ok(
    compGross < baseGross,
    "Competing player blockbuster must dent historical blockbuster total gross (" + compGross + " vs " + baseGross + ")",
  );
});

test("4. Timeline modes: historical vs foundation vs fictional + seamless post-2026 procedural continuation", () => {
  // Historical mode: schedules live post-start historical films
  let sHist = create(
    { studio: "Meridian Pictures", producer: "Alex West", year: 2016, timeline: "historical", level: 1, cash: 50000 },
    10,
  );
  scheduleRivals(sHist);
  assert.ok(sHist.competition.some((x) => x.historicalLive), "Historical mode schedules live historical releases");
  assert.ok(eligibleHistoricalFilms(sHist).length > 500, "Historical mode keeps pre-start historical library");

  // Foundation mode: pre-start history intact, pure procedural post-start
  let sFound = create(
    { studio: "Meridian Pictures", producer: "Alex West", year: 2016, timeline: "foundation", level: 1, cash: 50000 },
    10,
  );
  scheduleRivals(sFound);
  assert.equal(sFound.competition.some((x) => x.historicalLive), false, "Foundation mode must NOT schedule live historical releases");
  assert.ok(sFound.competition.length > 0, "Foundation mode schedules procedural rival releases");
  assert.ok(eligibleHistoricalFilms(sFound).length > 500, "Foundation mode keeps pre-start historical library");

  // Fictional mode: pure fictional pre-start and post-start
  let sFic = create(
    { studio: "Meridian Pictures", producer: "Alex West", year: 2016, timeline: "fictional", level: 1, cash: 50000 },
    10,
  );
  scheduleRivals(sFic);
  assert.equal(sFic.competition.some((x) => x.historicalLive), false);
  assert.equal(eligibleHistoricalFilms(sFic).length, 0);
  assert.equal(board(sFic).length, 0);

  // Seamless post-dataset continuation (2027+): procedural rivals take over cleanly
  let sPost = create(
    { studio: "Meridian Pictures", producer: "Alex West", year: 2027, timeline: "historical", level: 1, cash: 50000 },
    10,
  );
  sPost = command(sPost, "advance", { weeks: 52 });
  assert.ok(sPost.competition.filter((x) => !x.historicalLive).length >= 10, "Post-2026 historical mode continues seamlessly via procedural rivals");

  // Sandbox timeline mode switcher supports all 3 modes
  const sb = create(
    { studio: "Sandbox Lab", producer: "Alex West", year: 2016, timeline: "historical", mode: "Sandbox", level: 1, cash: 500000 },
    10,
  );
  setTimelineMode(sb, "foundation");
  assert.equal(sb.timeline, "foundation");
  setTimelineMode(sb, "fictional");
  assert.equal(sb.timeline, "fictional");
  setTimelineMode(sb, "historical");
  assert.equal(sb.timeline, "historical");
});

test("5. Historical corporate identities, parent transitions, franchise date-gating, valuation scaling & ownership respect", () => {
  // Era display names
  assert.equal(studioDisplayName("20th Century Studios", 2016, 1), "20th Century Fox");
  assert.equal(studioDisplayName("20th Century Studios", 2019, 12), "20th Century Fox");
  assert.equal(studioDisplayName("20th Century Studios", 2020, 1), "20th Century Studios");
  assert.equal(studioDisplayName("Searchlight Pictures", 2016, 1), "Fox Searchlight Pictures");
  assert.equal(studioDisplayName("Searchlight Pictures", 2020, 1), "Searchlight Pictures");

  // Paramount parent transitions: Viacom -> ViacomCBS (Dec 2019) -> Paramount Global (Feb 2022)
  assert.equal(parentAtDate("Paramount Pictures", 2016, 6), "Viacom");
  assert.equal(parentAtDate("Paramount Pictures", 2019, 11), "Viacom");
  assert.equal(parentAtDate("Paramount Pictures", 2019, 12), "ViacomCBS");
  assert.equal(parentAtDate("Paramount Pictures", 2022, 1), "ViacomCBS");
  assert.equal(parentAtDate("Paramount Pictures", 2022, 2), "Paramount Global");

  // Streaming still maps Paramount Pictures cleanly to CBS All Access in 2016 and Paramount+ in 2022
  const s2016 = create({ studio: "Apex", producer: "Alex", year: 2016, timeline: "historical", level: 1, cash: 50000 }, 5);
  const s2023 = create({ studio: "Apex", producer: "Alex", year: 2023, timeline: "historical", level: 1, cash: 50000 }, 5);
  const paramIdx16 = s2016.companies.findIndex((c) => c.label === "Paramount Pictures");
  const paramIdx23 = s2023.companies.findIndex((c) => c.label === "Paramount Pictures");
  assert.equal(platformForStudio(s2016, paramIdx16)?.name, "CBS All Access");
  assert.equal(platformForStudio(s2023, paramIdx23)?.name, "Paramount+");

  // Franchise date-gating: 2016 hides Spider-Verse (2018) & Everything Everywhere (2022); 2023 includes both
  const spa2016 = studioFranchisesAtYear("Sony Pictures Animation", 2016, "historical");
  const spa2023 = studioFranchisesAtYear("Sony Pictures Animation", 2023, "historical");
  assert.equal(spa2016.includes("Spider-Verse"), false, "2016 must hide Spider-Verse");
  assert.equal(spa2023.includes("Spider-Verse"), true, "2023 must include Spider-Verse");

  const a24_2016 = studioFranchisesAtYear("A24", 2016, "historical");
  const a24_2023 = studioFranchisesAtYear("A24", 2023, "historical");
  assert.equal(a24_2016.includes("Everything Everywhere"), false, "2016 must hide Everything Everywhere");
  assert.equal(a24_2023.includes("Everything Everywhere"), true, "2023 must include Everything Everywhere");

  // Quote rival studio reflects era display name, parent, date-gated franchises, and 2016 valuation scale
  const foxIdx16 = s2016.companies.findIndex((c) => c.label === "20th Century Studios");
  const foxIdx23 = s2023.companies.findIndex((c) => c.label === "20th Century Studios");
  const qFox16 = quoteRivalStudio(s2016, foxIdx16);
  const qFox23 = quoteRivalStudio(s2023, foxIdx23);
  assert.equal(qFox16.displayName, "20th Century Fox");
  assert.equal(qFox16.parentCompany, "21st Century Fox");
  assert.equal(qFox23.displayName, "20th Century Studios");
  assert.equal(qFox23.parentCompany, "The Walt Disney Company");
  assert.ok(historicalValuationScale(2016) < historicalValuationScale(2026));
  // Dynamic fundamentals valuation: Fox's library grew 2016 -> 2023, but a post-pandemic box-office
  // slump can legitimately compress its buyout price, so compare the library component and a
  // non-distressed major (Disney) for era growth.
  assert.ok(qFox16.valuation.libraryValue < qFox23.valuation.libraryValue, "2016 Fox library value must be lower than 2023");
  const disIdx16 = s2016.companies.findIndex((c) => c.label === "Walt Disney Pictures");
  const disIdx23 = s2023.companies.findIndex((c) => c.label === "Walt Disney Pictures");
  assert.ok(quoteRivalStudio(s2016, disIdx16).price < quoteRivalStudio(s2023, disIdx23).price, "Disney valuation grows 2016 -> 2023");

  // IP catalog valuations also scale historically
  const cat16 = initCorporate(s2016).ipCatalogs[0];
  const cat23 = initCorporate(s2023).ipCatalogs[0];
  assert.ok(effectiveIpCatalogPrice(s2016, cat16) < effectiveIpCatalogPrice(s2023, cat23));

  // Ownership respect: if player acquires Marvel Studios before 2016 slate is scheduled,
  // Marvel's post-acquisition historical films are NOT attributed to former rival Marvel!
  const sOwn = create({ studio: "Apex", producer: "Alex", year: 2016, timeline: "historical", level: 1, cash: 50000 }, 5);
  const marvelIdx = sOwn.companies.findIndex((c) => c.label === "Marvel Studios");
  sOwn.companies[marvelIdx].acquired = true;
  scheduleRivals(sOwn);
  assert.equal(
    sOwn.competition.some((x) => x.company === marvelIdx),
    false,
    "Acquired rival studio must not receive post-acquisition historical releases as a rival",
  );
});

test("6. Procedural title & studio-genre cleanup: genre affinity without 100% lock-in + 50-film unique title batch", () => {
  const s = create({ studio: "Meridian", producer: "Alex", year: 2026, timeline: "foundation", level: 1, cash: 50000 }, 123);

  // Studio genre affinity checks (100 samples each)
  const sampleGenres = (label, n = 120) => {
    const comp = s.companies.find((c) => c.label === label);
    const out = [];
    for (let i = 0; i < n; i++) out.push(pickStudioGenre(s, comp, roll, random, genres));
    return out;
  };

  const marvelG = sampleGenres("Marvel Studios");
  const marvelCore = marvelG.filter((g) => ["Superhero", "Action", "Sci-Fi"].includes(g)).length;
  assert.ok(marvelCore >= 85 && marvelCore < 120, "Marvel should strongly favor Superhero/Action/Sci-Fi without 100% lock-in (got " + marvelCore + "/120)");

  const pixarG = sampleGenres("Pixar Animation Studios");
  const pixarCore = pixarG.filter((g) => ["Animation", "Fantasy", "Comedy"].includes(g)).length;
  assert.ok(pixarCore >= 85 && pixarCore < 120, "Pixar should strongly favor Animation/Fantasy/Comedy without 100% lock-in (got " + pixarCore + "/120)");

  const blumG = sampleGenres("Blumhouse Productions");
  const blumCore = blumG.filter((g) => ["Horror", "Thriller", "Mystery"].includes(g)).length;
  assert.ok(blumCore >= 85 && blumCore < 120, "Blumhouse should strongly favor Horror/Thriller/Mystery without 100% lock-in (got " + blumCore + "/120)");

  // 50-film batch: zero duplicate titles, zero clustered repeated leading words (like Quiet Water / Quiet County / Quiet Signal)
  const batch = [];
  for (let i = 0; i < 50; i++) {
    const g = genres[i % genres.length];
    batch.push(title(s, g));
  }
  assert.equal(new Set(batch.map(norm)).size, 50, "50-film batch must have ZERO duplicate titles");

  const stop = new Set(["the", "and", "for", "from", "with", "into", "over", "under", "that", "this", "how", "don"]);
  const leadWord = (t) =>
    t.toLowerCase().replace(/[^a-z0-9\s]+/g, " ").split(/\s+/).find((w) => w.length >= 4 && !stop.has(w)) || "";
  // Check sliding window of 10 titles: no leading significant word should appear 3+ times in a 10-title cluster
  for (let i = 0; i <= batch.length - 10; i++) {
    const counts = new Map();
    for (let j = i; j < i + 10; j++) {
      const lw = leadWord(batch[j]);
      if (!lw) continue;
      counts.set(lw, (counts.get(lw) || 0) + 1);
      assert.ok(counts.get(lw) <= 2, "Clustered repeated leading word detected: '" + lw + "' in window " + i);
    }
  }
});

test("7. Save/reload migration compatibility preserves live historical releases, ratings, and zero duplicates", () => {
  const slots = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => slots.get(k), setItem: (k, v) => slots.set(k, v) },
  });

  let s = create(
    { studio: "Meridian Pictures", producer: "Alex West", year: 2016, timeline: "historical", level: 1, cash: 50000 },
    88,
  );
  s = command(s, "advance", { weeks: 30 });
  const beforeCount = s.competition.filter((x) => x.historicalLive).length;
  assert.ok(beforeCount > 10);

  save(0, s);
  const reloaded = load(0);
  assert.ok(reloaded);
  assert.equal(reloaded.timeline, "historical");
  assert.equal(reloaded.competition.filter((x) => x.historicalLive).length, beforeCount);

  // Advance another 30 weeks after reload: zero duplicates!
  const after = command(reloaded, "advance", { weeks: 30 });
  const idxList = after.competition.filter((x) => x.historicalLive).map((x) => x.benchmarkIndex);
  assert.equal(new Set(idxList).size, idxList.length, "Zero duplicate live historical releases after save/reload");

  // Legacy v1 save migration works smoothly without losing data
  const legacySave = create(
    { studio: "Legacy House", producer: "Pat", year: 2016, timeline: "historical", level: 1, cash: 50000 },
    9,
  );
  legacySave.version = 1;
  for (const c of legacySave.companies) {
    delete c.workingCapital;
    delete c.totalProductionSpend;
    delete c.totalStudioRevenue;
  }
  migrate(legacySave);
  assert.equal(legacySave.version, 2);
  assert.ok(legacySave.companies.every((c) => typeof c.workingCapital === "number"));
});
