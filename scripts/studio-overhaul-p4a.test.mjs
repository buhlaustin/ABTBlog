import test from "node:test";
import assert from "node:assert/strict";
import { create, genres } from "../work/studio-empire/world.js";
import { command, forecast, scheduleRivals } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { computeBalanceSheet } from "../work/studio-empire/corporate.js";
import { computeStudioMetrics } from "../work/studio-empire/history.js";
import { filmingCapacity, postCapacity, studioValuation } from "../work/studio-empire/production.js";
import {
  CREATIVE_ROLES,
  initCareer,
  setFounderRoles,
  recordShowCredit,
  settleFounderFilmCareer,
  recordFounderAward,
  founderFilmography,
  computeCareerStats,
  checkCareerMilestones,
  careerLeaderboard,
} from "../work/studio-empire/career.js";
import {
  INDUSTRY_EVENT_TYPES,
  EVENT_TYPE_KEYS,
  initIndustryEvents,
  scheduleIndustryWarning,
  triggerIndustryEvent,
  evaluateMitigation,
  eventModifiers,
} from "../work/studio-empire/events.js";
import {
  REAL_ESTATE_CATALOG,
  REAL_ESTATE_TYPES,
  initRealEstate,
  realEstateBookValue,
  realEstateBonuses,
  computeExcessCapacity,
} from "../work/studio-empire/realestate.js";
import {
  NOVUX_TECHS,
  NOVUX_TECH_MAP,
  initNovux,
  calculateMultiFormatLift,
  canLicenseTechToRivals,
  recordNovuxSphereProof,
  quoteReRelease,
} from "../work/studio-empire/novux.js";

function freshStudio(opts = {}) {
  const s = create({
    studio: "Novux Pictures",
    producer: "Austin Buhl",
    level: "1",
    cash: "25000",
    seed: 4242,
    year: 2026,
    ...opts,
  });
  scheduleRivals(s);
  return s;
}

test("1. Creative Careers: President title, all 7 roles with independent stats, personal wealth, awards, milestones, independent rep, leaderboard, Lifetime Achievement & Hall of Fame", () => {
  const s = freshStudio();
  const c = initCareer(s);
  assert.equal(c.title, "President", "Founder executive title must be President (no duplicate CEO)");
  assert.equal(CREATIVE_ROLES.length, 7);
  for (const r of ["Producer", "Executive Producer", "Writer", "Director", "Actor", "Cameo", "Showrunner"]) {
    assert.ok(CREATIVE_ROLES.includes(r), "Missing role: " + r);
  }

  // Simulate 10 released films across multiple roles + 1 Showrunner series credit
  const startStudioCash = s.cash;
  for (let i = 1; i <= 10; i++) {
    const roles =
      i === 1
        ? ["Producer", "Director", "Writer"]
        : i === 2
          ? ["Executive Producer", "Actor"]
          : i === 3
            ? ["Producer", "Cameo"]
            : ["Producer", "Director"];
    const film = {
      id: 9000 + i,
      title: "Legacy Picture " + i,
      genre: "Sci-Fi",
      stage: "Library",
      release: 10 + i * 2,
      actualRelease: 10 + i * 2,
      dom: 260000,
      int: 300000,
      cost: 120000,
      revenue: 280000,
      quality: 84,
      critics: 85,
      audienceScore: 86,
      brands: [],
      founderRoles: roles,
    };
    s.films.push(film);
    s.week = film.release + 6;
    settleFounderFilmCareer(s, film);
  }

  // Log a Showrunner series credit
  recordShowCredit(s, {
    title: "The Contlas Chronicles",
    roles: ["Showrunner", "Executive Producer"],
    gross: 150000,
    quality: 91,
    earnings: 1200,
  });

  // Record awards across multiple roles (Producer -> Best Picture, Director -> Best Director, Writer -> Best Screenplay, Actor -> Best Actor, Showrunner -> Best Series)
  recordFounderAward(s, { film: s.films.find((f) => f.id === 9001), show: "Academy Awards", category: "Best Picture", won: true, week: 52 });
  recordFounderAward(s, { film: s.films.find((f) => f.id === 9001), show: "Academy Awards", category: "Best Director", won: true, week: 52 });
  recordFounderAward(s, { film: s.films.find((f) => f.id === 9001), show: "Academy Awards", category: "Best Original Screenplay", won: true, week: 52 });
  recordFounderAward(s, { film: s.films.find((f) => f.id === 9002), show: "Academy Awards", category: "Best Actor", won: true, week: 104 });
  recordFounderAward(s, { film: s.films.find((f) => f.id === 9003), show: "Academy Awards", category: "Best Picture", won: true, week: 156 });

  const stats = computeCareerStats(s);
  assert.equal(stats.totalCredits, 11);
  assert.equal(stats.byRole["Producer"].credits, 9);
  assert.equal(stats.byRole["Director"].credits, 8);
  assert.equal(stats.byRole["Writer"].credits, 1);
  assert.equal(stats.byRole["Actor"].credits, 1);
  assert.equal(stats.byRole["Cameo"].credits, 1);
  assert.equal(stats.byRole["Executive Producer"].credits, 2);
  assert.equal(stats.byRole["Showrunner"].credits, 1);

  assert.equal(stats.byRole["Director"].wins, 1);
  assert.equal(stats.byRole["Writer"].wins, 1);
  assert.equal(stats.byRole["Actor"].wins, 1);
  assert.equal(stats.byRole["Producer"].wins, 2);

  // Personal earnings ledger is separate from studio cash
  // Career settlement records credits only; creative pay comes from configured
  // Compensation & Talents terms (see studio-comp-no-double-pay.test.mjs).
  assert.equal(stats.personalWealth, 0, "Career settlement must not mint hardcoded personal pay");
  assert.equal(s.cash, startStudioCash, "Personal career earnings must not mutate studio cash directly");

  // Personal filmography filterable by role
  assert.equal(founderFilmography(s, "Director").length, 8);
  assert.equal(founderFilmography(s, "Cameo").length, 1);
  assert.equal(founderFilmography(s, "Showrunner").length, 1);

  // Independent personal reputation decoupled from studio rep
  const personalRepBefore = stats.reputation;
  s.rep = 12; // Studio suffers crisis
  assert.equal(computeCareerStats(s).reputation, personalRepBefore, "Personal reputation must remain independent of studio rep");

  // Milestones still unlock at 11 credits; Lifetime Achievement and Hall of Fame
  // now require 16 and 20 released credits respectively.
  checkCareerMilestones(s);
  assert.ok(s.career.milestones.some((m) => m.id === "triple_threat"));
  assert.ok(s.career.milestones.some((m) => m.id === "polymath"));
  assert.equal(s.career.lifetimeAchievement, null, "11 credits must not confer Lifetime Achievement");
  assert.equal(s.career.hallOfFame, null, "11 credits must not induct into the Hall of Fame");

  // All-Time Career Leaderboards
  const lbAll = careerLeaderboard(s, "All", "totalGross");
  assert.ok(lbAll.some((r) => r.isPlayer), "Player must appear on All-Time Career Leaderboard");
  const lbDir = careerLeaderboard(s, "Director", "totalGross");
  assert.ok(lbDir.some((r) => r.name === "Steven Spielberg"));
  assert.ok(lbDir.some((r) => r.isPlayer));
});

test("2. Dynamic Industry Events: all 11 event types, advance warning indicators, player + rival impact & verifiable strategic mitigation", () => {
  assert.equal(EVENT_TYPE_KEYS.length, 11, "Must define all 11 industry event types");
  for (const k of [
    "recession",
    "strike",
    "shutdown",
    "tech_breakthrough",
    "streaming_shift",
    "attendance_decline",
    "intl_expansion",
    "audience_shift",
    "leadership_change",
    "studio_bankruptcy",
    "major_acquisition",
  ]) {
    assert.ok(INDUSTRY_EVENT_TYPES[k], "Missing event type: " + k);
  }

  let s = freshStudio();
  // Schedule advance warning 4 weeks ahead
  const warn = scheduleIndustryWarning(s, "recession", 4);
  assert.equal(warn.expectedWeek, s.week + 4);
  assert.equal(initIndustryEvents(s).warnings.length, 1);

  // Advance 4 weeks -> warning matures into active recession
  s = command(s, "advance", { weeks: 4 });
  assert.equal(s.industryEvents.warnings.length, 0);
  assert.ok(s.industryEvents.active.some((e) => e.type === "recession"));

  // Compare unprepared (high debt, low cash) vs well-prepared (cash reserves, zero debt)
  const unprepared = structuredClone(s);
  unprepared.cash = 1000;
  unprepared.debt = 50000;
  unprepared.novux.techs.novux_sphere.unlocked = false;

  const prepared = structuredClone(s);
  prepared.cash = 60000;
  prepared.debt = 0;
  prepared.drawn = 0;

  const mitUnprep = evaluateMitigation(unprepared, "recession");
  const mitPrep = evaluateMitigation(prepared, "recession");
  assert.ok(mitPrep.mitigationPct > mitUnprep.mitigationPct + 0.3, "Prepared studio must have substantially stronger mitigation");

  const fxUnprep = eventModifiers(unprepared, { subject: "player" });
  const fxPrep = eventModifiers(prepared, { subject: "player" });
  const fxRival = eventModifiers(prepared, { subject: "rival" });
  assert.ok(fxPrep.theatricalMult > fxUnprep.theatricalMult, "Prepared studio must suffer less box office penalty during recession");
  assert.ok(fxRival.theatricalMult < 1, "Rival studios must also be affected by active recession");

  // Strike mitigation via Novux Sphere + virtual facility + finished film buffer
  const sStrike = freshStudio();
  triggerIndustryEvent(sStrike, "strike", 16);
  const strikeUnprep = structuredClone(sStrike);
  strikeUnprep.novux.techs.novux_sphere.unlocked = false;
  const strikePrep = structuredClone(sStrike);
  strikePrep.films.push(
    { id: 801, stage: "Marketing", writtenOff: false },
    { id: 802, stage: "Scheduled", writtenOff: false },
  );
  assert.ok(
    eventModifiers(strikePrep).filmingSpeedMult > eventModifiers(strikeUnprep).filmingSpeedMult,
    "Novux Sphere + slate buffer must mitigate industry strike disruption",
  );
});

test("3. Studio Infrastructure & Real Estate: all 9 asset types, buy/construct/upgrade/lease/sell, capacity & Balance Sheet reconciliation, and rival excess capacity leasing", () => {
  assert.ok(REAL_ESTATE_TYPES.length >= 9, "Must define all 9 real-estate asset types");
  for (const t of [
    "studio_lot",
    "soundstage",
    "virtual_production",
    "mocap_facility",
    "animation_studio",
    "vfx_facility",
    "recording_studio",
    "post_facility",
    "intl_campus",
  ]) {
    assert.ok(REAL_ESTATE_CATALOG[t], "Missing asset type: " + t);
  }

  let s = freshStudio();
  s.cash = 350000;
  const baseFilmCap = filmingCapacity(s);
  const basePostCap = postCapacity(s);

  // Buy turnkey Soundstage Complex
  s = command(s, "buyRealEstate", { type: "soundstage" });
  assert.equal(s.realEstate.assets.length, 1);
  // Zero-facility studios already have 1 rental/location slot; the first owned stage replaces it.
  assert.equal(filmingCapacity(s), Math.max(baseFilmCap, 1));

  // Construct Post-Production Facility (takes buildWeeks -> Operational)
  s = command(s, "constructRealEstate", { type: "post_facility" });
  const building = s.realEstate.assets.find((a) => a.type === "post_facility");
  assert.equal(building.status, "Constructing");
  assert.equal(postCapacity(s), basePostCap, "Under-construction facility should not add capacity yet");

  // Lease an International Campus
  s = command(s, "leaseRealEstate", { type: "intl_campus" });
  assert.equal(filmingCapacity(s), baseFilmCap + 2, "Leased intl campus adds +2 filming capacity immediately");

  // Upgrade owned Soundstage to Tier 2
  const stageId = s.realEstate.assets.find((a) => a.type === "soundstage").id;
  const valBeforeUpg = realEstateBookValue(s);
  s = command(s, "upgradeRealEstate", { id: stageId });
  assert.equal(s.realEstate.assets.find((a) => a.id === stageId).tier, 2);
  assert.ok(realEstateBookValue(s) > valBeforeUpg);

  // Balance Sheet reconciliation & zero double-counting
  const bs = computeBalanceSheet(s);
  const val = studioValuation(s);
  assert.equal(bs.reconciles, true, "Balance sheet Assets = Liabilities + Equity must reconcile exactly");
  assert.equal(bs.assets.infrastructure, val.facilities, "Infrastructure must match studioValuation.facilities with zero double-counting");
  assert.ok(bs.assets.infrastructure >= realEstateBookValue(s));

  // Lease excess capacity to competing studios for recurring third-party rental revenue
  assert.ok(computeExcessCapacity(s).excessSlots >= 1);
  s = command(s, "toggleLeaseExcess", { enabled: true });
  s = command(s, "advance", { weeks: 4 });
  assert.ok(s.realEstate.totalRentalIncome > 0, "Leasing excess capacity must generate recurring third-party rental revenue");

  // Advance until post_facility finishes construction (16 weeks total, 4 already elapsed -> 12 more)
  s = command(s, "advance", { weeks: 12 });
  assert.equal(s.realEstate.assets.find((a) => a.type === "post_facility").status, "Operational");
  assert.ok(postCapacity(s) >= basePostCap + 2);

  // Sell owned soundstage -> cash increases, book value decreases
  const cashBeforeSell = s.cash;
  s = command(s, "sellRealEstate", { id: stageId });
  assert.ok(s.cash > cashBeforeSell, "Selling owned real estate must return sale proceeds");
  assert.equal(computeBalanceSheet(s).reconciles, true);
});

test("4. Full 26-Technology Novux R&D Suite, Day-1 Novux Sphere (NO Week-1 licensing payout -> organic rival licensing), NovuxVision Marvel licensing, Novux VR & realistic multi-format cannibalization math", () => {
  assert.equal(NOVUX_TECHS.length, 26, "Must define all 26 exact Novux technologies");
  // Verify exact costs ($K) and durations (weeks)
  const expectedSpecs = {
    novux_sphere: [25000, 52],
    novux_render: [15000, 36],
    novux_audio: [10000, 26],
    novux_vision: [75000, 78],
    novux_ai: [50000, 52],
    novux_capture: [20000, 40],
    novux_animate: [35000, 52],
    novux_stream: [40000, 52],
    novux_pulse: [15000, 26],
    novux_lens: [30000, 40],
    novux_world: [60000, 78],
    novux_crowd: [20000, 36],
    novux_restore: [12000, 26],
    novux_sync: [15000, 32],
    novux_vault: [10000, 26],
    novux_immersion: [100000, 104],
    novux_vr: [45000, 52],
    previs_lab: [12000, 26],
    digital_deaging: [40000, 52],
    creature_shop: [18000, 30],
    motion_control: [15000, 26],
    forensic_watermark: [8000, 16],
    biometric_screenings: [10000, 20],
    cloud_dailies: [14000, 24],
    green_stage: [20000, 40],
    accessibility_suite: [6000, 12],
  };
  for (const [id, [cost, dur]] of Object.entries(expectedSpecs)) {
    assert.equal(NOVUX_TECH_MAP[id].cost, cost, id + " cost mismatch");
    assert.equal(NOVUX_TECH_MAP[id].duration, dur, id + " duration mismatch");
  }

  let s = freshStudio();
  s.cash = 600000;
  const n = initNovux(s);

  // Novux Sphere owned & unlocked Day 1, with ZERO Week-1 licensing payout
  assert.equal(n.techs.novux_sphere.unlocked, true);
  assert.equal(n.techs.novux_sphere.level, 1);
  assert.equal(canLicenseTechToRivals(s, "novux_sphere"), false, "Novux Sphere must NOT license to rivals on Week 1 before proof");
  s = command(s, "advance", { weeks: 2 });
  assert.equal(s.novux.totalLicensingRevenue, 0, "Zero licensing revenue before Novux Sphere is proven on released films");

  // Prove Novux Sphere on a released film -> now eligible for organic rival licensing
  s.week = 10;
  recordNovuxSphereProof(s, { dom: 90000, int: 110000, quality: 82 });
  assert.equal(canLicenseTechToRivals(s, "novux_sphere"), true, "Proven Novux Sphere must unlock rival licensing");

  // Research NovuxVision ($75M / 78 wks) and Novux VR ($45M / 52 wks)
  s = command(s, "startNovuxResearch", { techId: "novux_vision" });
  s = command(s, "startNovuxResearch", { techId: "novux_vr" });
  assert.equal(s.novux.techs.novux_vision.researching, true);
  assert.equal(s.novux.techs.novux_vision.weeksLeft, 78);
  assert.equal(s.novux.techs.novux_vr.weeksLeft, 52);

  // Advance 52 weeks -> Novux VR unlocks; NovuxVision has 26 weeks left
  s = command(s, "advance", { weeks: 52 });
  assert.equal(s.novux.techs.novux_vr.unlocked, true);
  assert.equal(s.novux.techs.novux_vision.unlocked, false);
  assert.equal(s.novux.techs.novux_vision.weeksLeft, 26);

  // Advance 26 more weeks -> NovuxVision unlocks!
  s = command(s, "advance", { weeks: 26 });
  assert.equal(s.novux.techs.novux_vision.unlocked, true);

  // License NovuxVision to Marvel Studios for an Avengers tentpole without financing their production
  const marvelIdx = s.companies.findIndex((c) => /Marvel/i.test(c.label));
  assert.ok(marvelIdx >= 0, "Marvel Studios must exist in companies");
  const cashBeforeLic = s.cash;
  s = command(s, "licenseNovuxToRival", {
    techId: "novux_vision",
    companyIndex: marvelIdx,
    filmTitle: "Avengers: Secret Wars",
    expectedGross: 800000,
  });
  assert.ok(s.cash > cashBeforeLic + 30000, "NovuxVision license to Marvel should pay upfront + PLF royalty");
  assert.ok(s.novux.licenses.some((l) => /Marvel/i.test(l.partnerName) && l.techId === "novux_vision"));

  // CRITICAL REALISM CHECK: Multi-format cannibalization math
  // A $200M baseline film released across Wide + NovuxVision + Novux VR must land realistically ~$235M-$275M (strictly < $300M, NEVER $600M!)
  const multi2 = calculateMultiFormatLift(s, "Wide", ["NovuxVision", "Novux VR"], "Action");
  const expected200m = 200000; // $200M in $K
  const lifted = Math.round(expected200m * multi2.multiplier);
  assert.ok(lifted >= 230000 && lifted <= 275000, "Multi-format lift on $200M movie must be realistic ($230M-$275M), got $" + (lifted / 1000) + "M");
  assert.ok(lifted < 300000, "Multi-format must NEVER multiply box office linearly toward $600M");

  // Even stacking all 3 premium formats stays capped <= 1.36x
  s.novux.techs.novux_immersion.unlocked = true;
  const multi3 = calculateMultiFormatLift(s, "Wide", ["NovuxVision", "Novux VR", "Novux Immersion"], "Sci-Fi");
  assert.ok(multi3.multiplier <= 1.36, "All 3 premium formats stacked must cap at <= 1.36x, got " + multi3.multiplier);
});

test("5. Film Re-Releases: cumulative WW gross update, Novux Restore boost, accurate market share attribution & franchise momentum refresh", () => {
  let s = freshStudio();
  s.cash = 100000;
  s.brands.push({ id: 0, title: "Starbound", recognition: 65, fatigue: 32, confidence: 55 });
  const classic = {
    id: 7777,
    title: "Starbound",
    genre: "Sci-Fi",
    stage: "Library",
    release: 10,
    actualRelease: 10,
    dom: 180000,
    int: 220000,
    cost: 110000,
    revenue: 195000,
    quality: 84,
    critics: 86,
    audienceScore: 88,
    honors: 2,
    brands: [0],
    contracts: [],
    weekly: [],
  };
  s.films.push(classic);
  s.week = 270; // 5 years later (Anniversary!)

  // Compare projection without vs with Novux Restore
  const qNoRestore = quoteReRelease(s, classic, { edition: "Anniversary", marketing: 800 });
  s.novux.techs.novux_restore.unlocked = true;
  const qWithRestore = quoteReRelease(s, classic, { edition: "Anniversary", marketing: 800 });
  assert.ok(qWithRestore.projectedTotal > qNoRestore.projectedTotal * 1.2, "Novux Restore must boost re-release gross by ~25%");
  assert.ok(qWithRestore.masteringCost < qNoRestore.masteringCost, "Novux Restore must discount remastering cost");

  const origGross = classic.dom + classic.int;
  s = command(s, "reReleaseFilm", { id: 7777, edition: "Anniversary", marketing: 800 });
  // Re-releases now play out as a multi-week theatrical run; advance until it closes.
  for (let i = 0; i < 12 && s.films.find((f) => f.id === 7777).activeReRelease != null; i++)
    s = command(s, "advance", { weeks: 1 });
  const updated = s.films.find((f) => f.id === 7777);
  const rr = updated.reReleases[0];
  assert.ok(rr && rr.total > 0);
  assert.ok(rr.weekly.length > 1, "Re-release must run for more than one week");
  assert.equal(updated.stage, "Library");
  assert.equal(updated.dom + updated.int, origGross + rr.total, "Re-release must add to cumulative lifetime WW gross");
  assert.ok(s.brands[0].fatigue < 32, "Re-release must refresh franchise momentum (reduce fatigue)");
  assert.ok(s.brands[0].recognition > 65, "Re-release must lift franchise recognition");

  // Current-year market share must attribute the re-release gross (and NOT double-count the 5-year-old original gross!)
  const metrics = computeStudioMetrics(s);
  const playerRow = metrics.rows.find((r) => r.isPlayer);
  assert.equal(playerRow.annualGross, rr.total, "Annual market share should attribute ONLY this year's re-release gross");
  assert.equal(playerRow.rolling52WeekGross, rr.total, "Rolling 52-week share should attribute this year's re-release gross");
});

test("6. Idempotent save migration preserves pre-Phase-4A saves without mutating historical films or advancing RNG", () => {
  const s = freshStudio();
  // Simulate pre-Phase-4A save by stripping Phase 4A namespaces
  delete s.career;
  delete s.industryEvents;
  delete s.realEstate;
  delete s.novux;
  const rngBefore = s.rng;
  const peopleCountBefore = s.people.length;
  const producersCountBefore = s.producers.length;

  const m1 = migrate(structuredClone(s));
  assert.equal(m1.rng, rngBefore, "Migration must not advance RNG");
  assert.equal(m1.people.length, peopleCountBefore, "Migration must preserve all 1,650 talent IDs");
  assert.equal(m1.producers.length, producersCountBefore, "Migration must preserve producers");
  assert.equal(m1.career.title, "President");
  assert.equal(m1.novux.techs.novux_sphere.unlocked, true);
  assert.equal(m1.realEstate.assets.length, 0);
  assert.ok(Array.isArray(m1.industryEvents.warnings));

  // Second migration pass must be 100% idempotent
  const snap1 = JSON.stringify(m1);
  const m2 = migrate(m1);
  assert.equal(JSON.stringify(m2), snap1, "migrate(migrate(s)) must be strictly idempotent");
});

test("President creative participation: default Producer, Showrunner TV-only", async () => {
  const { filmFounderRoles } = await import("../work/studio-empire/career.js");
  const { founderRolesFilmPanel } = await import("../work/studio-empire/phase4a-ui.js");
  const s = freshStudio();
  const film = { id: 9001, title: "Feature", company: undefined, stage: "Development" };
  const tv = { id: 9002, title: "Series", stage: "Development", series: true };
  assert.deepEqual(filmFounderRoles(film), ["Producer"], "Default founder role must be Producer");
  assert.deepEqual(filmFounderRoles({ ...film, founderRoles: ["Producer"] }), ["Producer"], "Explicit credits preserved");
  const roles = setFounderRoles(s, film, ["Showrunner", "Director"]);
  assert.deepEqual(roles, ["Director"], "Showrunner must be rejected on feature films");
  assert.deepEqual(setFounderRoles(s, tv, ["Showrunner"]), ["Showrunner"], "Showrunner allowed on TV series");
  const h = { panel: (t, b) => b, form: (a, b, l) => b, esc: String };
  const filmHtml = founderRolesFilmPanel(s, { ...film, founderRoles: undefined }, h);
  const idx = CREATIVE_ROLES.indexOf("Showrunner");
  const box = filmHtml.match(new RegExp('<input type="checkbox" name="role_' + idx + '"[^>]*>'))[0];
  assert.match(box, /disabled/, "Showrunner checkbox disabled on feature films");
  assert.match(filmHtml, /TV only/);
  const pIdx = CREATIVE_ROLES.indexOf("Producer");
  assert.match(filmHtml.match(new RegExp('<input type="checkbox" name="role_' + pIdx + '"[^>]*>'))[0], /checked/, "Producer checked by default");
  const epIdx = CREATIVE_ROLES.indexOf("Executive Producer");
  assert.doesNotMatch(filmHtml.match(new RegExp('<input type="checkbox" name="role_' + epIdx + '"[^>]*>'))[0], /checked/, "Executive Producer stays an optional credit");
  const tvHtml = founderRolesFilmPanel(s, tv, h);
  assert.doesNotMatch(tvHtml.match(new RegExp('<input type="checkbox" name="role_' + idx + '"[^>]*>'))[0], /disabled/, "Showrunner enabled on TV");
});
