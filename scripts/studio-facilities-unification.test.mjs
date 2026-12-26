import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, free, quote } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  RENTAL_FEES,
  activeFilming,
  facilityWeeklyUpkeep,
  filmingCapacity,
  filmingRentalFee,
  initFacilities,
  maxProductionCrews,
  postCapacity,
  studioValuation,
  totalPhysicalFilmingSlots,
  usesContractedCrew,
  usesRentalFilming,
} from "../work/studio-empire/production.js";
import {
  FACILITY_MODIFIER_CAPS,
  RIVAL_LEASE_MAX_WEEKS,
  RIVAL_LEASE_MIN_WEEKS,
  computeExcessCapacity,
  computeRivalLeaseDemand,
  earlyTerminationFee,
  projectFacilityModifiers,
  realEstateBookValue,
  realEstateWeeklyUpkeep,
  reservedRivalFilmingSlots,
} from "../work/studio-empire/realestate.js";
import { getVenueAndHrModifiers, cultureAdjustedProductionCost } from "../work/studio-empire/corporate-life.js";

function freshStudio(opts = {}, seed = 101) {
  return create(
    {
      studio: "Apex Pictures",
      producer: "Jordan",
      year: opts.year || 2026,
      level: 2,
      cash: opts.cash ?? 500000,
      ...opts,
    },
    seed,
  );
}

function developToCasting(s, title, genre = "Drama") {
  s = command(s, "create", {
    title,
    premise: "Test premise for " + title,
    genre,
    budget: 2000,
    audience: "Adults",
    rating: "PG-13",
    brand: "",
  });
  const filmId = s.films.at(-1).id;
  const writer = s.people.find((p) => p.role === "Writer" && free(s, p));
  s = command(s, "write", { id: filmId, writer: writer.id, weeks: 3, price: 5000 });
  s = command(s, "advance", { weeks: 4 });
  s = command(s, "approve", { id: filmId });
  return { s, filmId };
}

function pickCrew(s) {
  const dir = s.people.find((p) => p.role === "Director" && free(s, p));
  const actors = s.people.filter((p) => p.role === "Actor" && free(s, p));
  return { director: dir.id, lead: actors[0].id, support: actors[1].id };
}

test("1. Legacy save migration preserves 100% of prior s.facilities + s.realEstate investments, capacity, book value & upkeep with zero double-counting", () => {
  let s = freshStudio({ cash: 500000 }, 11);
  // Simulate a pre-unification v2 save with BOTH legacy s.facilities AND s.realEstate assets
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  const lotBook = realEstateBookValue(s);
  const lotUpkeep = realEstateWeeklyUpkeep(s);
  assert.ok(lotBook > 0 && lotUpkeep > 0);

  s.facilities = {
    soundstages: 4,
    crews: 3,
    postFacilities: 3,
    virtualStage: 2,
    invested: 65000,
    modelVersion: 2,
  };
  const expectedLegacyBook = Math.round(65000 * 0.65);
  const expectedLegacyUpkeep = (4 - 2) * 45 + (3 - 2) * 35 + (3 - 2) * 30 + 280; // 435

  const m1 = migrate(structuredClone(s));
  const m2 = migrate(structuredClone(m1));

  // Strictly idempotent
  assert.deepEqual(m2, m1, "Migration must be strictly idempotent");
  assert.equal(m1.facilities.unifiedMigrated, true);

  // Total capacity preserved: 4 legacy soundstages + 2 studio_lot filming slots = 6; 3 legacy post + 1 studio_lot post = 4
  assert.equal(filmingCapacity(m1), 6);
  assert.equal(postCapacity(m1), 4);
  assert.equal(m1.facilities.crews, 3);
  assert.equal(m1.facilities.virtualStage, 2);

  // Exact book value preservation with zero double-counting
  assert.equal(m1.facilities.invested, 0, "Legacy physical investment moved cleanly into unified assets");
  assert.equal(studioValuation(m1).facilities, lotBook + expectedLegacyBook, "Total facilities book value preserved exactly");
  assert.equal(realEstateBookValue(m1), lotBook + expectedLegacyBook);

  // Exact weekly upkeep preservation with zero double-counting
  assert.equal(
    facilityWeeklyUpkeep(m1) + realEstateWeeklyUpkeep(m1),
    lotUpkeep + expectedLegacyUpkeep,
    "Combined weekly facility upkeep preserved exactly",
  );
});

test("2. Consistent crew-gated capacity: Day-1 indie studio unblocked; owned/leased lots require in-house crews or pay RENTAL_FEES.crew", () => {
  // Day-1 indie studio (0 facilities, 0 crews) is 100% unblocked via stage + contracted crew rental
  let indie = freshStudio({ cash: 100000 }, 21);
  assert.equal(filmingCapacity(indie), 1);
  assert.equal(usesRentalFilming(indie), true);
  assert.equal(usesContractedCrew(indie), true);
  assert.equal(filmingRentalFee(indie), RENTAL_FEES.stage + RENTAL_FEES.crew);

  // Buying a Soundstage Complex with 0 crews removes stage rental, but STILL charges contracted crew fee (no free bypass!)
  let s = freshStudio({ cash: 500000 }, 22);
  s = command(s, "buyRealEstate", { type: "studio_lot" }); // +2 filming slots, 0 crews
  assert.equal(filmingCapacity(s), 2);
  assert.equal(usesRentalFilming(s), false);
  assert.equal(usesContractedCrew(s), true);
  assert.equal(filmingRentalFee(s), RENTAL_FEES.crew, "Owned lot with 0 crews must charge RENTAL_FEES.crew");

  // Hire 1 in-house crew -> 1st shoot uses in-house crew ($0 rental), 2nd simultaneous shoot pays contracted crew fee ($90K)
  s = command(s, "upgradeFacility", { kind: "crews" });
  assert.equal(s.facilities.crews, 1);
  assert.equal(filmingRentalFee(s), 0, "1st shoot covered by in-house crew pays $0 rental");

  let r1 = developToCasting(s, "Lot Film One");
  let r2 = developToCasting(r1.s, "Lot Film Two");
  s = r2.s;
  const c1 = pickCrew(s);
  s = command(s, "shoot", { id: r1.filmId, ...c1, budget: 2000, weeks: 6 });
  assert.equal(activeFilming(s), 1);
  assert.equal(usesContractedCrew(s), true, "With 1 in-house crew busy, 2nd shoot requires contracted crew");
  assert.equal(filmingRentalFee(s), RENTAL_FEES.crew);

  const c2 = pickCrew(s);
  const cashBefore2 = s.cash;
  const q2 = quote(s, { id: r2.filmId, ...c2, budget: 2000, weeks: 6 });
  s = command(s, "shoot", { id: r2.filmId, ...c2, budget: 2000, weeks: 6 });
  assert.equal(activeFilming(s), 2);
  assert.equal(cashBefore2 - s.cash, q2.total - q2.remaining);
  assert.ok(
    s.ledger.some(([, label, amount, filmId]) => filmId === r2.filmId && /Contracted production crew/i.test(label) && amount === -cultureAdjustedProductionCost(s, RENTAL_FEES.crew)),
    "Ledger must record contracted production crew fee for unstaffed 2nd lot shoot",
  );
});

test("3. Dynamic crew cap removes arbitrary 10-crew ceiling and scales with filming facilities", () => {
  let s = freshStudio({ cash: 500000 }, 31);
  s.cash = 2000000;
  // Indie baseline minimum cap is 2 so studio can hire before buying lots
  assert.equal(maxProductionCrews(s), 2);

  // Acquire 8 Studio Lots = 16 filming slots -> crew cap becomes 16 (well past old 10-crew ceiling!)
  for (let i = 0; i < 8; i++) {
    s = command(s, "buyRealEstate", { type: "studio_lot" });
  }
  assert.equal(totalPhysicalFilmingSlots(s), 16);
  assert.equal(maxProductionCrews(s), 16);

  // Hire 15 production crews successfully (no 10-crew ceiling!)
  for (let i = 0; i < 15; i++) {
    s = command(s, "upgradeFacility", { kind: "crews" });
  }
  assert.equal(s.facilities.crews, 15);

  // Hire 16th crew -> hits exact facility cap of 16; 17th throws until another facility is added
  s = command(s, "upgradeFacility", { kind: "crews" });
  assert.equal(s.facilities.crews, 16);
  assert.throws(
    () => command(s, "upgradeFacility", { kind: "crews" }),
    /facility cap/i,
  );

  // Leasing a Soundstage Complex (+1 filming slot) raises dynamic cap to 17 immediately
  s = command(s, "leaseRealEstate", { type: "soundstage" });
  assert.equal(maxProductionCrews(s), 17);
  s = command(s, "upgradeFacility", { kind: "crews" });
  assert.equal(s.facilities.crews, 17);
});

test("4. Demand-driven rival lease occupancy: active rival productions drive rental income; zero rival activity yields 0% occupancy and $0 rent", () => {
  // Case A: Zero rival studios / no rival production activity -> 0% occupancy, $0 rental income (no guaranteed payout!)
  let dormant = freshStudio({ cash: 500000 }, 41);
  dormant = command(dormant, "buyRealEstate", { type: "studio_lot" });
  dormant.rules = { ...(dormant.rules || {}), noStudios: true };
  dormant.competition = [];
  dormant = command(dormant, "toggleLeaseExcess", { enabled: true });
  dormant = command(dormant, "advance", { weeks: 6 });

  const dormantDemand = computeRivalLeaseDemand(dormant);
  assert.equal(dormantDemand.demandIndex, 0);
  assert.equal(dormant.realEstate.activeRivalLeases.length, 0);
  assert.equal(dormant.realEstate.totalRentalIncome, 0, "Zero rival activity must produce $0 passive rental income");
  assert.equal(computeExcessCapacity(dormant).occupancyPct, 0);

  // Case B: Active rival production slate drives real occupancy and rental revenue
  let active = freshStudio({ cash: 500000, year: 2016 }, 42);
  active = command(active, "buyRealEstate", { type: "studio_lot" }); // 2 filming, 1 post
  active = command(active, "toggleLeaseExcess", { enabled: true });
  active = command(active, "advance", { weeks: 5 });

  assert.ok(active.realEstate.activeRivalLeases.length > 0, "Active rival demand must sign timed leases");
  assert.ok(active.realEstate.totalRentalIncome > 0, "Active rival leases must generate real rental revenue");
  assert.ok(computeExcessCapacity(active).occupancyPct > 0);
});

test("5. Timed rival lease commitments reserve player capacity (no instant free eviction), use era-accurate names, and release on expiry or buyout", () => {
  let s = freshStudio({ cash: 500000, year: 2016 }, 51);
  s = command(s, "buyRealEstate", { type: "studio_lot" }); // 2 filming slots
  s = command(s, "upgradeFacility", { kind: "crews" });
  s = command(s, "upgradeFacility", { kind: "crews" });
  assert.equal(filmingCapacity(s), 2);

  // Enable excess leasing and advance until at least 1 filming slot is leased to a rival
  s = command(s, "toggleLeaseExcess", { enabled: true });
  for (let w = 0; w < 8 && reservedRivalFilmingSlots(s) === 0; w++) {
    s = command(s, "advance", { weeks: 1 });
  }
  const filmingLeases = s.realEstate.activeRivalLeases.filter((l) => l.slotType === "filming");
  assert.ok(filmingLeases.length >= 1, "Expected at least one active filming rival lease");
  const lease = filmingLeases[0];
  assert.ok(lease.termWeeks >= RIVAL_LEASE_MIN_WEEKS && lease.termWeeks <= RIVAL_LEASE_MAX_WEEKS);
  assert.ok(lease.weeksRemaining > 0 && lease.expiryWeek > s.week);
  // Era-accurate 2016 naming (never shows 20th Century Studios in 2016)
  assert.ok(!/20th Century Studios/i.test(lease.tenant), "2016 rival tenant name must be era-accurate");

  // Capacity is genuinely reduced by reserved rival slots
  const reserved = reservedRivalFilmingSlots(s);
  assert.equal(filmingCapacity(s), 2 - reserved, "Reserved rival slots must reduce player filming capacity");

  // Pausing excess leasing does NOT evict active timed leases
  s = command(s, "toggleLeaseExcess", { enabled: false });
  assert.equal(reservedRivalFilmingSlots(s), reserved, "Pausing leasing must not evict active timed leases");

  // If all 2 slots are leased, starting a shoot is blocked (no instant free eviction!)
  if (filmingCapacity(s) === 0) {
    const r = developToCasting(s, "Blocked Shoot");
    // Ensure lease is still active or check buyout
    if (filmingCapacity(r.s) === 0) {
      assert.throws(
        () => command(r.s, "shoot", { id: r.filmId, ...pickCrew(r.s), budget: 2000, weeks: 6 }),
        /capacity full/i,
      );
    }
  }

  // Test clean expiry on a cloned branch
  let expBranch = structuredClone(s);
  const weeksToExpiry = Math.max(...expBranch.realEstate.activeRivalLeases.map((l) => l.weeksRemaining)) + 1;
  expBranch = command(expBranch, "advance", { weeks: weeksToExpiry });
  assert.equal(reservedRivalFilmingSlots(expBranch), 0, "Slots release cleanly once timed leases expire");
  assert.equal(filmingCapacity(expBranch), 2);

  // Test early buyout penalty frees capacity immediately
  const buyoutCost = earlyTerminationFee(lease);
  assert.ok(buyoutCost > 0);
  const cashBeforeBuyout = s.cash;
  s = command(s, "terminateRivalLease", { id: lease.id });
  assert.equal(cashBeforeBuyout - s.cash, buyoutCost, "Early termination must charge exact buyout penalty");
  assert.equal(reservedRivalFilmingSlots(s), reserved - lease.slots, "Buyout immediately frees reserved slots");
});

test("6. Project-scoped facility modifiers apply only to matching projects and obey explicit anti-stacking caps", () => {
  let s = freshStudio({ cash: 500000 }, 61);
  s.cash = 5000000;
  // Animation Studio boosts Animation, NOT Horror
  s = command(s, "buyRealEstate", { type: "animation_studio" });
  const animFx = projectFacilityModifiers(s, { genre: "Animation", phase: "filming" });
  const horrorFx = projectFacilityModifiers(s, { genre: "Horror", phase: "filming" });
  assert.ok(animFx.qualityBonus > 0 && animFx.appliedTypes.includes("animation_studio"));
  assert.equal(horrorFx.qualityBonus, 0, "Animation Studio must not boost Horror shoots");
  assert.ok(!horrorFx.appliedTypes.includes("animation_studio"));

  // Screening Theater preserves Corporate Life Private Film Screening discount (-65%)
  s = command(s, "buyRealEstate", { type: "screening_theater" });
  const clMods = getVenueAndHrModifiers(s);
  assert.equal(clMods.hasScreeningTheater, true);

  // International Campus boosts release/international context
  s = command(s, "buyRealEstate", { type: "intl_campus" });
  const intlFx = projectFacilityModifiers(s, { genre: "Action", phase: "release" });
  assert.ok(intlFx.intlBoost > 0 && intlFx.intlBoost <= FACILITY_MODIFIER_CAPS.intlBoost);

  // Anti-stacking: owning 15 Soundstage Complexes + multiple Tier-5 facilities CANNOT exceed hard caps
  for (let i = 0; i < 15; i++) {
    s = command(s, "buyRealEstate", { type: "soundstage" });
  }
  s = command(s, "buyRealEstate", { type: "virtual_production" });
  s = command(s, "buyRealEstate", { type: "mocap_facility" });
  s = command(s, "buyRealEstate", { type: "stunt_action_complex" });
  s = command(s, "buyRealEstate", { type: "water_tank_stage" });
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  s = command(s, "buyRealEstate", { type: "intl_campus" });
  for (const a of s.realEstate.assets.filter((x) => x.type !== "soundstage")) {
    a.tier = 5;
  }

  const stackedAction = projectFacilityModifiers(s, { genre: "Action", phase: "all" });
  assert.ok(stackedAction.filmingSlots >= 20, "All 15+ stages still provide full slot capacity");
  assert.ok(stackedAction.qualityBonus <= FACILITY_MODIFIER_CAPS.qualityBonus, "Quality bonus capped at " + FACILITY_MODIFIER_CAPS.qualityBonus);
  assert.ok(stackedAction.speedBonus <= FACILITY_MODIFIER_CAPS.speedBonus, "Speed bonus capped at " + FACILITY_MODIFIER_CAPS.speedBonus);
  assert.ok(stackedAction.costDiscount <= FACILITY_MODIFIER_CAPS.costDiscount, "Cost discount capped at " + FACILITY_MODIFIER_CAPS.costDiscount);
  assert.ok(stackedAction.intlBoost <= FACILITY_MODIFIER_CAPS.intlBoost, "Intl boost capped at " + FACILITY_MODIFIER_CAPS.intlBoost);
});
