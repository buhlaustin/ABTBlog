import { genericActors } from "../work/studio-empire/generic-actors.js";
import { roster } from "../work/studio-empire/roster.js";
import test from "node:test";
import assert from "node:assert/strict";
import { create, genres } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { studios, credits } from "../work/studio-empire/studios.js";
import { benchmarks } from "../work/studio-empire/benchmarks.js";
import { board } from "../work/studio-empire/legacy.js";
import {
  STUDIO_PROFILES,
  parentAtDate,
  computeStudioMetrics,
  computeParentRollups,
  studioExecutive,
  executiveWeek,
  eligibleHistoricalFilms,
} from "../work/studio-empire/history.js";
import {
  initProducers,
  producerCareerStats,
  producerLeaderboard,
  PRODUCER_ROSTER,
} from "../work/studio-empire/production.js";
import {
  categories,
  credit,
  eligibleFilmProducers,
} from "../work/studio-empire/season.js";
import { configureCoProduction } from "../work/studio-empire/corporate.js";
const EXPECTED_TALENT = roster.Writer.length + roster.Director.length + roster.Actor.length + genericActors.length;

const makeWorld = (opts = {}, seed = 77) =>
  create(
    {
      studio: "Apex Pictures",
      producer: "Austin Buhl",
      cash: 100000,
      year: 2026,
      level: 1,
      ...opts,
    },
    seed,
  );

test("1. 20 real-world studios including Marvel Studios with accurately associated MCU films", () => {
  assert.equal(studios.length, 20);
  assert.equal(STUDIO_PROFILES.length, 20);
  assert.equal(credits.length, benchmarks.length);
  assert.ok(studios.includes("Marvel Studios"));
  assert.ok(studios.includes("Pixar Animation Studios"));
  assert.ok(studios.includes("Lucasfilm"));
  assert.ok(studios.includes("Illumination"));
  assert.ok(studios.includes("DreamWorks Animation"));
  assert.ok(studios.includes("Blumhouse Productions"));
  assert.ok(studios.includes("A24"));
  assert.ok(studios.includes("Neon"));

  const s = makeWorld({ year: 2026 });
  assert.equal(s.companies.length, 20);
  const rows = board(s);
  for (const title of [
    "Iron Man",
    "The Avengers",
    "Guardians of the Galaxy",
    "Captain America: Civil War",
    "Black Panther",
    "Avengers: Infinity War",
    "Avengers: Endgame",
  ]) {
    const hit = rows.find((x) => x.title === title);
    assert.ok(hit, "Missing Marvel film: " + title);
    assert.equal(hit.studio, "Marvel Studios", title + " must be credited to Marvel Studios");
  }
});

test("2. Historical market share initialization (no 0% leader), 5 distinct metrics, and ZERO historical cash credit", () => {
  const s = makeWorld({ year: 2020, cash: 50000 });
  const initialCash = s.cash;
  const { rows, industryRollingTotal } = computeStudioMetrics(s);

  assert.ok(industryRollingTotal > 0, "Rolling 52-week industry total must be initialized from historical year");
  const leader = rows[0];
  assert.ok(leader.rolling52WeekMarketShare > 10, "Historical #1 studio must start with real market share, not 0%");
  const marvel = rows.find((r) => r.label === "Marvel Studios");
  assert.ok(marvel.lifetimeBoxOffice > 15000000, "Marvel lifetime WW gross includes historical MCU");
  assert.ok(marvel.rolling52WeekMarketShare > 5, "Marvel has real 2019 trailing market share in Jan 2020 start");
  assert.ok(marvel.annualMarketShare > 5, "Annual market share initialized cleanly");
  assert.equal(marvel.studioRevenue, 0, "Simulated studio revenue must be 0 before simulated releases");
  assert.ok(marvel.historicalRecords.count >= 20, "Historical records tracked separately");

  // CRITICAL ACCOUNTING RULE: historical box office NEVER credited to cash or simulated company gross
  assert.equal(s.cash, initialCash);
  assert.ok(s.companies.every((c) => c.gross === 0));
});

test("3. Parent-company consolidation with ZERO double-counting across subsidiaries and co-productions", () => {
  const s = makeWorld({ year: 2020, cash: 100000 });
  // Add a simulated co-production released by player studio partnered with Marvel Studios
  const marvelIdx = s.companies.findIndex((c) => c.label === "Marvel Studios");
  const film = {
    id: ++s.seq,
    title: "Spider-Man: Quantum",
    genre: "Superhero",
    budget: 20000,
    cost: 20000,
    revenue: 18000,
    dom: 250000,
    int: 350000,
    stage: "Development",
    producer: 12,
  };
  s.films.push(film);
  configureCoProduction(s, film, { partnerCompany: marvelIdx, splitPct: 50 });
  film.release = 0;
  film.stage = "Library";
  film.weekly = [{ dom: 250000, int: 350000, total: 600000, change: 0 }];

  const { rows } = computeStudioMetrics(s);
  const { parents } = computeParentRollups(s);
  const disney = parents.find((p) => p.parent === "The Walt Disney Company");
  assert.ok(disney, "Disney parent rollup must exist");
  for (const sub of [
    "Walt Disney Pictures",
    "Marvel Studios",
    "Pixar Animation Studios",
    "Lucasfilm",
    "20th Century Studios",
    "Searchlight Pictures",
  ]) {
    assert.ok(disney.subsidiaries.includes(sub), "Disney in 2020 must consolidate " + sub);
  }

  // Sum of Disney subsidiaries' lifetimeBoxOffice equals Disney parent lifetimeBoxOffice (zero double-counting!)
  const disneySubSum = rows
    .filter((r) => disney.subsidiaries.includes(r.label))
    .reduce((n, r) => n + r.lifetimeBoxOffice, 0);
  assert.equal(disney.lifetimeBoxOffice, disneySubSum, "Parent lifetime gross must equal exact sum of owned subsidiaries");

  // Co-production WW gross ($600M) counted ONCE in player studio, NOT duplicated onto Marvel Studios
  const playerRow = rows.find((r) => r.isPlayer);
  const marvelRow = rows.find((r) => r.label === "Marvel Studios");
  assert.equal(playerRow.lifetimeBoxOffice, 600000);
  assert.ok(!marvelRow.simulatedFilms.some((x) => x.title === "Spider-Man: Quantum"));
});

test("4. Historical timeline integrity: Jan 2017 excludes 2019 Endgame & Disney/Fox merger; Jan 2020 includes both", () => {
  const s2017 = makeWorld({ year: 2017, timeline: "foundation" });
  const hist2017 = eligibleHistoricalFilms(s2017);
  assert.ok(!hist2017.some((f) => f.title === "Avengers: Endgame"), "Jan 2017 start MUST NOT include 2019 Avengers: Endgame");
  assert.ok(!hist2017.some((f) => f.year >= 2017), "Foundation 2017 must only include films prior to 2017");
  assert.equal(parentAtDate("20th Century Studios", 2017, 1), "21st Century Fox");
  assert.equal(parentAtDate("Searchlight Pictures", 2017, 1), "21st Century Fox");
  assert.equal(parentAtDate("DreamWorks Animation", 2016, 1), "DreamWorks Animation (Independent)");
  assert.equal(parentAtDate("DreamWorks Animation", 2017, 1), "Comcast / NBCUniversal");

  const { parents: p2017 } = computeParentRollups(s2017);
  const disney2017 = p2017.find((p) => p.parent === "The Walt Disney Company");
  const fox2017 = p2017.find((p) => p.parent === "21st Century Fox");
  assert.ok(!disney2017.subsidiaries.includes("20th Century Studios"), "20th Century Fox is NOT Disney in Jan 2017");
  assert.ok(fox2017.subsidiaries.includes("20th Century Studios"));

  // Kevin Feige in Jan 2017 must not have 2019 Endgame credit
  const feige = initProducers(s2017).find((p) => p.name === "Kevin Feige");
  const feige2017 = producerCareerStats(s2017, feige);
  assert.ok(!feige2017.filmography.some((f) => f.title === "Avengers: Endgame"));
  assert.ok(feige2017.filmography.some((f) => f.title === "The Avengers"));

  // Jan 2020 start includes Endgame and Disney/Fox merger
  const s2020 = makeWorld({ year: 2020, timeline: "foundation" });
  const hist2020 = eligibleHistoricalFilms(s2020);
  assert.ok(hist2020.some((f) => f.title === "Avengers: Endgame"));
  assert.equal(parentAtDate("20th Century Studios", 2020, 1), "The Walt Disney Company");
  const feige2020 = producerCareerStats(s2020, initProducers(s2020).find((p) => p.name === "Kevin Feige"));
  assert.ok(feige2020.filmography.some((f) => f.title === "Avengers: Endgame"));
});

test("5. Historically accurate studio leadership by start year, executive succession, and executive vs producer distinction", () => {
  const s2017 = makeWorld({ year: 2017 });
  const execOf = (s, label) => studioExecutive(s, s.companies.find((c) => c.label === label));

  assert.equal(execOf(s2017, "Marvel Studios").name, "Kevin Feige");
  assert.equal(execOf(s2017, "Marvel Studios").dualProducer, true);
  assert.equal(execOf(s2017, "Lucasfilm").name, "Kathleen Kennedy");
  assert.equal(execOf(s2017, "Walt Disney Pictures").name, "Alan Horn");
  assert.equal(execOf(s2017, "Walt Disney Pictures").dualProducer, false);
  assert.equal(execOf(s2017, "20th Century Studios").name, "Stacey Snider");
  assert.equal(execOf(s2017, "Warner Bros. Pictures").name, "Kevin Tsujihara");
  assert.equal(execOf(s2017, "Universal Pictures").name, "Donna Langley");
  assert.equal(execOf(s2017, "Blumhouse Productions").name, "Jason Blum");

  const s2026 = makeWorld({ year: 2026 });
  assert.equal(execOf(s2026, "Walt Disney Pictures").name, "David Greenbaum");
  assert.equal(execOf(s2026, "20th Century Studios").name, "Steve Asbell");
  assert.equal(execOf(s2026, "Warner Bros. Pictures").name, "Michael De Luca & Pam Abdy");
  assert.equal(execOf(s2026, "Paramount Pictures").name, "Brian Robbins");

  // Trigger executive retirement & succession
  const wbExec = execOf(s2026, "Warner Bros. Pictures");
  wbExec.age = wbExec.retireAt;
  s2026.week = 52;
  executiveWeek(s2026);
  assert.equal(wbExec.retired, true);
  assert.equal(wbExec.tenures.at(-1).endYear, 2027);
  const newWbExec = execOf(s2026, "Warner Bros. Pictures");
  assert.notEqual(newWbExec.id, wbExec.id);
  assert.equal(newWbExec.currentStudio, "Warner Bros. Pictures");
  assert.ok(s2026.news.some((n) => n.text.includes("Executive succession")));
});

test("6. Producer career profiles, sortable All-Time Producers Leaderboard, Best Picture & Producer of the Year awards", () => {
  const s = makeWorld({ year: 2026 });
  const producers = initProducers(s);
  assert.ok(producers.length >= 50);

  const byGross = producerLeaderboard(s, "lifetimeGross");
  const byAvg = producerLeaderboard(s, "averageGross");
  const byCredits = producerLeaderboard(s, "credits");
  const byBP = producerLeaderboard(s, "bestPictureWins");
  const byNods = producerLeaderboard(s, "nominations");

  assert.ok(byGross[0].lifetimeGross >= byGross[1].lifetimeGross);
  assert.ok(byAvg[0].averageGross >= byAvg[1].averageGross);
  assert.ok(byCredits[0].creditsCount >= byCredits[1].creditsCount);
  assert.ok(byBP[0].bestPictureWins >= byBP[1].bestPictureWins);
  assert.ok(byNods[0].totalNods + byNods[0].totalWins >= byNods[1].totalNods + byNods[1].totalWins);

  // Verify Producer of the Year category exists in Academy Awards & Critics Choice
  assert.ok(categories[5].includes("Producer of the Year"));
  assert.ok(categories[1].includes("Producer of the Year"));

  // Best Picture credits eligible film producers (incl. co-production partner producers), NOT directors
  const marvelIdx = s.companies.findIndex((c) => c.label === "Marvel Studios");
  const f = {
    id: 9001,
    title: "Cosmic Horizon",
    genre: "Sci-Fi",
    writer: 0,
    cast: [16, 32, 33],
    contracts: [],
    weekly: [{ dom: 300000, int: 500000, total: 800000, change: 0 }],
    producer: 15, // Emma Thomas
    budget: 30000,
    cost: 30000,
    revenue: 80000,
    dom: 300000,
    int: 500000,
    stage: "Development",
    quality: 98,
    critics: 98,
    audienceScore: 95,
    entered: true,
    strategy: "Wide",
    ballot: { "5-Best Picture": "Win", "5-Producer of the Year": "Win" },
  };
  s.films.push(f);
  configureCoProduction(s, f, { partnerCompany: marvelIdx, splitPct: 50 });
  f.release = 10;
  f.stage = "Library";

  assert.equal(credit(f, "Best Picture"), null, "Best Picture must NOT auto-credit a director");
  const elig = eligibleFilmProducers(s, f);
  assert.ok(elig.some((p) => p.name === "Emma Thomas"));
  assert.ok(elig.some((p) => p.name === s.producer));
  assert.ok(elig.some((p) => p.studio === "Marvel Studios"), "Co-production partner producer must be eligible for Best Picture");

  // Run through Academy Awards ceremony in Year 2
  let cur = s;
  while (cur.week < 65) cur = command(cur, "advance", { weeks: 1 });
  const emma = cur.producers.find((p) => p.name === "Emma Thomas");
  assert.ok(emma.awards.some((a) => a.category === "Best Picture" && a.win), "Emma Thomas must receive Best Picture win");
  assert.ok(emma.awards.some((a) => a.category === "Producer of the Year" && a.win), "Emma Thomas must receive Producer of the Year win");
});

test("7. Expanded genres (19), expanded talent roster (1,650 preserving 0..1499), labeled estimates & idempotent save migration", () => {
  // 19 genres including Superhero, Sci-Fi, Musical, Western, Sports, Biopic, Mystery, Crime, War, Historical Epic, Disaster, Satire
  assert.ok(genres.length >= 19);
  for (const g of ["Superhero", "Sci-Fi", "Musical", "Western", "Sports", "Biopic", "Mystery", "Crime", "War", "Historical Epic", "Disaster", "Satire"]) {
    assert.ok(genres.includes(g), "Missing genre: " + g);
  }

  // Labeled historical estimates
  const s = makeWorld({ year: 2026 });
  const rows = board(s);
  const estRows = rows.filter((x) => x.estimated);
  assert.ok(estRows.length >= 8, "Catalog must include clearly labeled estimated historical records");

  // Simulate a pre-Phase-3B v2 save (6 demand entries, rosterVersion 2, 1500 people, 12 producers, legacy company names)
  const legacySave = structuredClone(s);
  legacySave.demand = legacySave.demand.slice(0, 6);
  legacySave.people = legacySave.people.slice(0, 1500);
  legacySave.rosterVersion = 2;
  legacySave.producers = [
    { id: 0, name: "Elena Vance", genre: "Action", secondary: "Fantasy", skill: 92, budgetControl: 90, fee: 1400, rep: 91, bio: "Veteran tentpole line producer known for keeping $200M shoots on schedule.", until: 0, job: null, credits: [], awards: [], milestones: [] },
    { id: 1, name: "Marcus Sterling", genre: "Drama", secondary: "Thriller", skill: 88, budgetControl: 84, fee: 950, rep: 89, until: 0, job: null, credits: [], awards: [], milestones: [] },
    ...legacySave.producers.filter((p) => p.id >= 12 && p.id <= 23),
  ];
  delete legacySave.historyInitVersion;
  delete legacySave.studioExecutives;
  legacySave.companies = legacySave.companies.slice(0, 5);
  legacySave.companies[0].label = "Walt Disney Studios";
  const completedFilm = { id: 777, title: "Old Classic", stage: "Library", release: 2, dom: 50000, int: 60000, revenue: 45000, cost: 10000 };
  legacySave.films = [completedFilm];
  const seedBefore = legacySave.seed;
  const cashBefore = legacySave.cash;
  const id0Name = legacySave.people[0].name;
  const id1499Name = legacySave.people[1499].name;

  migrate(legacySave);
  assert.equal(legacySave.demand.length, genres.length, "s.demand must extend to all genres");
  assert.equal(legacySave.people.length, EXPECTED_TALENT, "New talent appended cleanly");
  assert.equal(legacySave.people[0].name, id0Name, "Legacy ID 0 preserved");
  assert.equal(legacySave.people[1499].name, id1499Name, "Legacy ID 1499 preserved");
  assert.equal(legacySave.producers.length, PRODUCER_ROSTER.length, "Expanded producers appended cleanly");
  assert.equal(legacySave.companies[0].label, "Walt Disney Pictures");
  assert.equal(legacySave.seed, seedBefore, "Migration must not advance RNG");
  assert.equal(legacySave.cash, cashBefore, "Migration must not credit historical box office to cash");
  assert.deepEqual(legacySave.films[0], completedFilm, "Completed films must not be mutated");

  // Second migrate() call is strictly idempotent
  const snap = JSON.stringify(legacySave);
  migrate(legacySave);
  assert.equal(JSON.stringify(legacySave), snap, "migrate() must be strictly idempotent");
});
