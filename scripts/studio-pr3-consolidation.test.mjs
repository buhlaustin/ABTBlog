import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, credit, lineAvailable } from "../work/studio-empire/engine.js";
import { filmFounderRoles } from "../work/studio-empire/career.js";
import { initExecSuite, EXEC_ROLES, EXEC_ROLE_IDS } from "../work/studio-empire/executives-p4c.js";
import { computeBalanceSheet, quoteRivalStudio } from "../work/studio-empire/corporate.js";
import { studioValuation } from "../work/studio-empire/production.js";
import { capTable } from "../work/studio-empire/ownership.js";
import { borrowingLimit } from "../work/studio-empire/finance.js";
import {
  CROSSOVER_TYPES,
  franchiseListedFilms,
  franchiseStats,
  universeFilms,
  universePowerModifier,
} from "../work/studio-empire/universes.js";
import { studioGrounding, historicalStudioLibrary } from "../work/studio-empire/history.js";

test("PR3.1 President creative credits save cleanly and integrate Writer, Director, Actor/Cameo, Showrunner & EP", () => {
  let s = create({ studio: "Contlas Pictures", producer: "Austin Buhl", year: 2026, level: 1, cash: 40000 }, 301);
  s = command(s, "create", {
    title: "Founder Opus",
    genre: "Sci-Fi",
    rating: "PG-13",
    audience: "General",
    premise: "Original auteur feature.",
    budget: 8000,
  });
  const film = s.films[0];
  // Save personal credits via form-like payload (including Showrunner disabled on feature film)
  s = command(s, "setFounderRoles", {
    id: film.id,
    role_0: "1", // Producer
    role_1: "1", // Executive Producer
    role_2: "1", // Writer
    role_3: "1", // Director
    role_4: "1", // Actor
    role_6: "1", // Showrunner (should be stripped on non-TV feature)
  });
  const f1 = s.films[0];
  const roles = filmFounderRoles(f1);
  assert.ok(roles.includes("Writer") && roles.includes("Director") && roles.includes("Actor"));
  assert.ok(!roles.includes("Showrunner"), "Showrunner must be TV-only");
  assert.equal(f1.writer, "PLAYER", "President Writer role fills Writer slot");
  assert.equal(f1.directorIsPlayer, true, "President Director role marks Director slot");
  assert.equal(f1.founderCastEntry?.isPlayer, true, "President Actor role adds President to cast");

  // Write screenplay directly as President ($0 external writer fee)
  const cashBeforeWrite = s.cash;
  s = command(s, "write", { id: f1.id, writer: "PLAYER", weeks: 4, price: 0 });
  assert.equal(s.cash, cashBeforeWrite, "Writing as President charges $0 external writer fee");
  assert.equal(s.films[0].stage, "Writing");
  for (let i = 0; i < 4; i++) s = command(s, "advance", { weeks: 1 });
  assert.equal(s.films[0].stage, "Review", "President screenplay completes cleanly to Review");
  assert.ok(s.films[0].script >= 40, "President screenplay receives valid script quality");

  // Approve and shoot directly with President as Director
  s = command(s, "approve", { id: f1.id });
  const actors = s.people
    .filter((p) => p.role === "Actor" && !p.retired)
    .sort((a, b) => a.fee - b.fee);
  s = command(s, "shoot", {
    id: f1.id,
    director: "PLAYER",
    actor_1: actors[0].id,
    role_1: "Lead",
    actor_2: actors[1].id,
    role_2: "Supporting",
    budget: 8000,
    weeks: 4,
  });
  assert.equal(s.films[0].stage, "Filming");
  assert.equal(s.films[0].cast[0], "PLAYER", "President fills Director slot in cast[0]");
});

test("PR3.2 Studio President removed with save migration, 200+ distinct candidates, and Sandbox Custom Executive Creator", () => {
  let s = create({ studio: "Sandbox Studio", producer: "Austin", year: 2026, level: 1, mode: "Sandbox", cash: 80000 }, 302);
  assert.ok(!EXEC_ROLE_IDS.includes("Studio President"), "Studio President seat must be removed");
  assert.equal(EXEC_ROLES.length, 11);

  const ex = initExecSuite(s);
  assert.ok(ex.candidates.length >= 200, "Candidate pool must hold 200+ candidates, got " + ex.candidates.length);
  const uniqueNames = new Set(ex.candidates.map((c) => c.name));
  assert.equal(uniqueNames.size, ex.candidates.length, "All executive candidates must have distinct names");
  for (const role of EXEC_ROLE_IDS.filter((r) => r !== "President")) {
    const roleCands = ex.candidates.filter((c) => c.role === role);
    assert.ok(roleCands.length >= 20, "Role " + role + " must have at least 20 candidates, got " + roleCands.length);
    assert.ok(roleCands.every((c) => c.formerStudio && c.specialty && c.tier), "Candidates include career history, specialty & tier");
  }

  // Legacy save migration for Studio President
  s.execSuite.seats["Studio President"] = {
    role: "Studio President",
    holderType: "hired",
    name: "Legacy Exec",
    skill: 82,
    experience: 14,
    age: 48,
    baseSalary: 1100,
    status: "Active",
  };
  initExecSuite(s);
  assert.equal(s.execSuite.seats["Studio President"], undefined, "Legacy Studio President seat migrated away");
  assert.equal(s.execSuite.seats.COO?.name, "Legacy Exec", "Hired Studio President cleanly migrated to vacant COO");

  // Sandbox Custom Executive Creator: Pool & Direct Appoint
  s = command(s, "sbCreateCustomExecutive", {
    name: "Victoria Sterling",
    role: "CFO",
    skill: 96,
    experience: 20,
    baseSalary: 1800,
    equityPct: 0.75,
    specialty: "M&A & Capital Markets",
    formerStudio: "Warner Bros. Pictures",
    mode: "pool",
  });
  assert.ok(s.execSuite.candidates.some((c) => c.name === "Victoria Sterling" && c.role === "CFO"));

  s = command(s, "sbCreateCustomExecutive", {
    name: "Marcus Vance-Custom",
    role: "CTO",
    skill: 95,
    experience: 18,
    baseSalary: 1600,
    equityPct: 0.5,
    specialty: "Volumetric LED Stages",
    formerStudio: "Lucasfilm",
    mode: "appoint",
  });
  assert.equal(s.execSuite.seats.CTO?.name, "Marcus Vance-Custom");
  assert.equal(s.execSuite.seats.CTO?.skill, 95);
});

test("PR3.3 & PR3.6 Single authoritative Cap Table, Balance Sheet YC $500K Paid-in Capital & zero Day-1 Goodwill", () => {
  let s = create({ studio: "YC Studio", producer: "Austin", year: 2026, level: 1, startPreset: "bootstrapped" }, 303);
  const valDay1 = studioValuation(s);
  assert.equal(valDay1.goodwill, 0, "Brand-new studio with zero released films must have $0 Reputation Goodwill");

  const bsDay1 = computeBalanceSheet(s);
  assert.equal(bsDay1.reconciles, true);
  assert.equal(bsDay1.assets.goodwill, 0);
  assert.equal(bsDay1.equity.paidInCapital, 0);
  assert.equal(bsDay1.equity.retainedEarnings, 0, "Day-1 Retained Earnings must be $0 (no fabricated plug)");
  assert.equal(
    (bsDay1.equity.founderContributedCapital || 0) +
      bsDay1.equity.paidInCapital +
      (bsDay1.equity.treasuryAdjustments || 0) +
      bsDay1.equity.retainedEarnings +
      bsDay1.equity.assetValuationSurplus +
      (bsDay1.equity.cashAdjustments || 0),
    bsDay1.equity.netWorth,
  );

  // Test Accelerator / YC ($500K / 7%) start preset
  s = create({ studio: "YC Studio", producer: "Austin", year: 2026, level: 1, startPreset: "accelerator" }, 304);
  const ct = capTable(s);
  const bsAfterYc = computeBalanceSheet(s);
  assert.equal(bsAfterYc.reconciles, true, "Balance sheet must stay balanced after YC check");
  assert.equal(bsAfterYc.equity.paidInCapital, 500, "YC $500K check must appear in Paid-in Investor Capital ($500K)");
  assert.equal(bsAfterYc.equity.founderPct, ct.founderPct, "Balance sheet founderPct must match authoritative s.ownership cap table");
  assert.equal(bsAfterYc.equity.retainedEarnings, 0, "Retained earnings remains $0 immediately after equity raise");

  // Legacy raiseInvestment and declareDividend route through s.ownership
  s = command(s, "raiseInvestment", { roundId: "angel" });
  const bsAfterAngel = computeBalanceSheet(s);
  assert.equal(bsAfterAngel.reconciles, true);
  assert.ok(bsAfterAngel.equity.paidInCapital > 500, "Legacy raiseInvestment updates authoritative s.ownership paid-in capital");
});

test("PR3.5 MCU Shared Universe Roll-Up & 4 Separated Crossover Types (Ensemble, Major, Minor, Shared)", () => {
  let s = create({ studio: "Marvel Test", producer: "Austin", year: 2026, level: 1, cash: 100000 }, 305);
  assert.deepEqual(CROSSOVER_TYPES, ["None", "Ensemble", "Major", "Minor", "Shared"]);

  // Create MCU universe + Iron Man, Cap, Thor, Hulk, Avengers, Alien, Predator franchises
  s = command(s, "createUniverse", { title: "MCU", description: "Shared superhero universe" });
  const mcuId = s.universes[0].id;
  for (const title of ["Iron Man", "Captain America", "Thor", "Hulk", "The Avengers", "Alien", "Predator"]) {
    s = command(s, "brand", {
      title,
      description: title + " franchise",
      characters: title,
      canon: "Main continuity",
      universe: ["Alien", "Predator"].includes(title) ? "" : String(mcuId),
    });
  }
  const byTitle = (t) => s.brands.find((b) => b.title === t).id;
  const ironMan = byTitle("Iron Man");
  const cap = byTitle("Captain America");
  const thor = byTitle("Thor");
  const hulk = byTitle("Hulk");
  const avengers = byTitle("The Avengers");
  const alien = byTitle("Alien");
  const predator = byTitle("Predator");

  // Create films
  const addFilm = (title) => {
    s = command(s, "create", { title, genre: "Action", rating: "PG-13", audience: "General", premise: title, budget: 15000 });
    return s.films[s.films.length - 1].id;
  };
  const fIm1 = addFilm("Iron Man");
  const fAv1 = addFilm("The Avengers");
  const fRag = addFilm("Thor: Ragnarok");
  const fIHulk = addFilm("The Incredible Hulk");
  const fAvp = addFilm("Alien vs. Predator");

  // Standalone Iron Man in MCU
  s = command(s, "setFilmCrossover", { film: fIm1, universe: mcuId, primaryBrand: ironMan, crossoverType: "None" });
  // Ensemble Crossover: The Avengers (lives under Avengers/MCU, tags Iron Man & Cap, does NOT clutter Iron Man or Cap lists)
  s = command(s, "setFilmCrossover", { film: fAv1, universe: mcuId, primaryBrand: avengers, participatingBrands: [ironMan, cap], crossoverType: "Ensemble" });
  // Major Crossover: Thor: Ragnarok (lives under Thor only, tags Hulk, does NOT appear in Hulk list)
  s = command(s, "setFilmCrossover", { film: fRag, universe: mcuId, primaryBrand: thor, participatingBrands: [hulk], crossoverType: "Major" });
  // Minor Crossover / Cameo: Incredible Hulk (lives under Hulk only, tags Iron Man, does NOT appear in Iron Man list)
  s = command(s, "setFilmCrossover", { film: fIHulk, universe: mcuId, primaryBrand: hulk, participatingBrands: [ironMan], crossoverType: "Minor" });
  // Shared Crossover: Alien vs. Predator (co-owned by BOTH Alien & Predator -> DOES appear in BOTH lists!)
  s = command(s, "setFilmCrossover", { film: fAvp, primaryBrand: alien, participatingBrands: [predator], crossoverType: "Shared" });

  // Verify MCU roll-up includes Iron Man, Avengers, Ragnarok, Incredible Hulk (NOT AvP)
  const mcuFilmTitles = universeFilms(s, mcuId).map((f) => f.title);
  assert.ok(mcuFilmTitles.includes("Iron Man"));
  assert.ok(mcuFilmTitles.includes("The Avengers"));
  assert.ok(mcuFilmTitles.includes("Thor: Ragnarok"));
  assert.ok(mcuFilmTitles.includes("The Incredible Hulk"));
  assert.ok(!mcuFilmTitles.includes("Alien vs. Predator"));

  // Verify exact franchise listing rules
  assert.deepEqual(franchiseListedFilms(s, ironMan).map((f) => f.title), ["Iron Man"], "Avengers & Hulk cameo must NOT appear in Iron Man list");
  assert.deepEqual(franchiseListedFilms(s, cap).map((f) => f.title), [], "Avengers must NOT appear in Captain America list");
  assert.deepEqual(franchiseListedFilms(s, thor).map((f) => f.title), ["Thor: Ragnarok"]);
  assert.deepEqual(franchiseListedFilms(s, hulk).map((f) => f.title), ["The Incredible Hulk"], "Thor: Ragnarok must NOT appear in Hulk list");
  assert.deepEqual(franchiseListedFilms(s, avengers).map((f) => f.title), ["The Avengers"]);

  // Shared Crossover appears in BOTH co-owned franchises
  assert.deepEqual(franchiseListedFilms(s, alien).map((f) => f.title), ["Alien vs. Predator"]);
  assert.deepEqual(franchiseListedFilms(s, predator).map((f) => f.title), ["Alien vs. Predator"]);
  assert.equal(franchiseStats(s, predator).films.length, 1);

  // Crossover synergy hierarchy: Ensemble > Major > Minor > None
  const modEns = universePowerModifier(s, s.films.find((f) => f.id === fAv1));
  const modMaj = universePowerModifier(s, s.films.find((f) => f.id === fRag));
  const modMin = universePowerModifier(s, s.films.find((f) => f.id === fIHulk));
  assert.ok(modEns > modMaj && modMaj > modMin, "Crossover synergy should scale Ensemble > Major > Minor");
});

test("PR3.7 Credit limit and loan capacity scale realistically for billion-dollar studios", () => {
  const s = create({ studio: "MegaCorp Studios", producer: "Austin", year: 2026, level: 1, cash: 500000 }, 307);
  s.cash = 2500000; // $2.5B cash
  s.rep = 90;
  const lim = borrowingLimit(s);
  assert.ok(lim >= 1000000, "A $2.5B studio must have >= $1B credit limit, got $" + lim + "K");
  assert.equal(credit(s), lim);
  assert.equal(lineAvailable(s), lim);
});

test("PR3.8 Grounded Rival Studio M&A: accurate focuses, historical libraries, real franchises, and parent divestiture approval", () => {
  const s = create({ studio: "Acquirer Pictures", producer: "Austin", year: 2026, level: 1, cash: 100000 }, 308);
  const byLabel = (name) => s.companies.findIndex((c) => c.label === name);

  // Accurate specializations (zero Pixar: Horror mismatches!)
  const pixarQ = quoteRivalStudio(s, byLabel("Pixar Animation Studios"));
  const marvelQ = quoteRivalStudio(s, byLabel("Marvel Studios"));
  const lucasQ = quoteRivalStudio(s, byLabel("Lucasfilm"));
  const searchlightQ = quoteRivalStudio(s, byLabel("Searchlight Pictures"));
  const neonQ = quoteRivalStudio(s, byLabel("Neon"));

  assert.equal(pixarQ.focus, "Animation / Family");
  assert.equal(marvelQ.focus, "Superheroes / Blockbusters");
  assert.equal(lucasQ.focus, "Sci-Fi / Franchises");
  assert.equal(searchlightQ.focus, "Indie / Prestige");
  assert.ok(pixarQ.historicalFilmCount > 0, "Pixar historical library incorporated");
  assert.ok(marvelQ.franchises.includes("The Avengers"), "Marvel reflects real franchises");
  assert.ok(lucasQ.franchises.includes("Star Wars"), "Lucasfilm reflects Star Wars IP");
  assert.ok(marvelQ.price >= 5000000, "Marvel Studios must be multibillion-dollar valuation ($5B+)");
  assert.ok(neonQ.price < 500000, "Indie studio Neon remains accessible early-to-mid game (< $500M)");

  // Parent-company approval blocks low-rep/under-scaled studio from buying Disney subsidiaries
  assert.equal(marvelQ.requiresParentApproval, true);
  assert.equal(marvelQ.eligible, false);
  assert.throws(() => command(s, "acquireRivalStudio", { companyIndex: byLabel("Marvel Studios") }));
});
