import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, scheduleRivals } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  createAgreement,
  parseAgreementSpec,
  attachFilmToAgreement,
  getBookingForFilm,
} from "../work/studio-empire/distribution.js";
import {
  inspectReschedule,
  snapshotFilmState,
  assertPreserved,
  listCalendarEntries,
  unscheduledCompletedFilms,
  migrateReleaseSchedule,
  canRescheduleFilm,
} from "../work/studio-empire/release-schedule.js";
import { buildVisualReleaseCalendar } from "../work/studio-empire/qol.js";

function career(opts = {}, seed = 2016) {
  return create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 120000, level: 1, ...opts },
    seed,
  );
}

function pay(s, f, type, n) {
  s.cash += n;
  s.ledger.push([s.week, type, n, f?.id || 0]);
}

function film(s, extra = {}) {
  const f = {
    id: ++s.seq,
    title: extra.title || "Calendar Feature",
    genre: extra.genre || "Drama",
    stage: extra.stage || "Marketing",
    budget: 4000,
    ads: 500,
    adsPaid: extra.adsPaid ?? 500,
    campaign: extra.campaign ?? 500,
    trailerViews: extra.trailerViews ?? 12,
    quality: 70,
    script: 68,
    weekly: extra.weekly || [],
    history: extra.history || ["Wrapped photography"],
    contracts: extra.contracts || [{ person: 1, fee: 200 }],
    brands: extra.brands || [],
    spots: extra.spots || [{ kind: "TV advertising", week: s.week + 3, cost: 100, reach: 10, gain: 4 }],
    deals: [],
    offers: [],
    cast: extra.cast || [1, 2],
    crew: extra.crew || [3],
    writer: extra.writer ?? 4,
    dom: 0,
    int: 0,
    cost: extra.cost ?? 4200,
    revenue: 0,
    buzz: 20,
    awareness: 20,
    chemistry: 0,
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    left: extra.left ?? 0,
    duration: extra.duration ?? 8,
    ...extra,
  };
  s.films.push(f);
  return f;
}

function book(s, f, wait = 10) {
  f.strategy = "Wide";
  f.release = s.week + wait;
  f.intlRelease = f.release;
  f.confirmed = f.release;
  f.stage = "Scheduled";
  f.left = wait;
  f.adsPaid = f.adsPaid ?? 500;
}

test("unreleased films can move forward, backward, and keep separate domestic and international dates", () => {
  let s = career();
  const f = film(s, { title: "Two Windows", stage: "Scheduled", strategy: "Wide" });
  f.release = s.week + 12;
  f.intlRelease = s.week + 12;
  f.left = 12;
  f.confirmed = f.release;
  const before = snapshotFilmState(s, f);
  s = command(s, "rescheduleRelease", { id: f.id, wait: 20, intlWait: 24 });
  const moved = s.films.find((x) => x.id === f.id);
  assert.equal(moved.release, s.week + 20);
  assert.equal(moved.intlRelease, s.week + 24);
  assert.equal(moved.stage, "Scheduled");
  assert.equal(moved.left, 20);
  const preserved = assertPreserved(before, s, moved);
  assert.equal(preserved.ok, true, preserved.changed.join(","));
  s = command(s, "rescheduleRelease", { id: f.id, wait: 8, intlWait: 8 });
  const earlier = s.films.find((x) => x.id === f.id);
  assert.equal(earlier.release, s.week + 8);
  assert.equal(earlier.adsPaid, 500);
  assert.equal(earlier.trailerViews, 12);
});

test("indefinite delay and return to calendar preserve marketing, contracts, franchise, and subsidiary", () => {
  let s = career();
  s.brands.push({ id: 0, title: "Night Line", confidence: 50, recognition: 10, loyalty: 10, fatigue: 0 });
  s.corporate ??= {};
  s.corporate.subsidiaries = [{ id: 3, name: "Northlight", active: true }];
  const f = film(s, {
    title: "Held Title",
    stage: "Scheduled",
    strategy: "Wide",
    brands: [0],
    subsidiaryId: 3,
    adsPaid: 800,
    trailerViews: 19,
  });
  f.release = s.week + 9;
  f.intlRelease = f.release;
  f.left = 9;
  const cost = f.cost;
  const spots = JSON.stringify(f.spots);
  s = command(s, "delayRelease", { id: f.id });
  const held = s.films.find((x) => x.id === f.id);
  assert.equal(held.release, null);
  assert.equal(held.unscheduled, true);
  assert.equal(held.stage, "Marketing");
  assert.equal(held.heldBooking, true);
  assert.equal(held.adsPaid, 800);
  assert.equal(held.trailerViews, 19);
  assert.deepEqual(held.brands, [0]);
  assert.equal(held.subsidiaryId, 3);
  assert.equal(held.cost, cost);
  assert.equal(JSON.stringify(held.spots), spots);
  assert.equal(held.contracts[0].fee, 200);
  s = command(s, "restoreRelease", { id: f.id, wait: 14 });
  const back = s.films.find((x) => x.id === f.id);
  assert.equal(back.release, s.week + 14);
  assert.equal(back.stage, "Scheduled");
  assert.equal(back.unscheduled, false);
  assert.equal(back.adsPaid, 800);
  assert.equal(s.ledger.filter((r) => r[1] === "Marketing" && r[3] === f.id).length, 0);
});

test("rescheduling works during marketing, for subsidiary films, franchise installments, and festival pickups", () => {
  let s = career();
  s.brands.push({ id: 0, title: "Star Harbor", confidence: 50, recognition: 8, loyalty: 8, fatigue: 0 });
  s.corporate ??= {};
  s.corporate.subsidiaries = [{ id: 4, name: "Blue Lantern", active: true }];
  const marketing = film(s, { title: "Still Selling", stage: "Marketing", adsPaid: 300, trailerViews: 7 });
  marketing.targetWeek = s.week + 16;
  s = command(s, "rescheduleRelease", { id: marketing.id, wait: 11 });
  assert.equal(s.films.find((x) => x.id === marketing.id).targetWeek, s.week + 11);
  assert.equal(s.films.find((x) => x.id === marketing.id).adsPaid, 300);

  const sub = film(s, { title: "Lantern Drama", subsidiaryId: 4, stage: "Scheduled", strategy: "Wide" });
  sub.release = s.week + 10;
  sub.left = 10;
  s = command(s, "rescheduleRelease", { id: sub.id, wait: 18 });
  assert.equal(s.films.find((x) => x.id === sub.id).subsidiaryId, 4);
  assert.equal(s.films.find((x) => x.id === sub.id).release, s.week + 18);

  const sequel = film(s, { title: "Star Harbor 2", brands: [0], stage: "Filming", left: 5, duration: 8 });
  sequel.targetWeek = s.week + 30;
  s = command(s, "rescheduleRelease", { id: sequel.id, wait: 36 });
  const movedSequel = s.films.find((x) => x.id === sequel.id);
  assert.deepEqual(movedSequel.brands, [0]);
  assert.equal(movedSequel.stage, "Filming");
  assert.equal(movedSequel.left, 5);
  assert.equal(movedSequel.targetWeek, s.week + 36);

  const fest = film(s, {
    title: "Sundance Pickup",
    distributionOnly: true,
    premiere: "Sundance Film Festival",
    stage: "Marketing",
  });
  s = command(s, "rescheduleRelease", { id: fest.id, wait: 7 });
  assert.equal(s.films.find((x) => x.id === fest.id).targetWeek, s.week + 7);
  assert.equal(s.films.find((x) => x.id === fest.id).distributionOnly, true);
});

test("contractual conflicts are detected against s.distribution and can be accepted or renegotiated", () => {
  let s = career();
  const spec = parseAgreementSpec(s, {
    kind: "exhibition",
    exhibitor: "amc",
    bookingNoticeWeeks: 12,
    minRunWeeks: 4,
    guaranteedFilms: 3,
    studioShare: 45,
    exhibitorShare: 55,
    domestic: true,
    international: true,
    endYear: 2018,
  });
  const agreement = createAgreement(s, spec, pay, { sign: true });
  const f = film(s, { title: "Notice Title", stage: "Scheduled", strategy: "Wide" });
  attachFilmToAgreement(s, agreement.id, f.id);
  f.release = s.week + 16;
  f.intlRelease = f.release;
  f.left = 16;
  f.distributionAgreementId = agreement.id;
  const tight = inspectReschedule(s, f, { week: s.week + 4 });
  assert.equal(tight.ok, false);
  assert.match(tight.reasons.join(" "), /12 weeks/);
  assert.throws(() => command(s, "rescheduleRelease", { id: f.id, wait: 4 }), /12 weeks/);
  const trust = s.trust;
  s = command(s, "rescheduleRelease", { id: f.id, wait: 4, resolution: "accept" });
  const accepted = s.films.find((x) => x.id === f.id);
  assert.equal(accepted.release, s.week + 4);
  assert.ok(s.trust < trust);
  assert.ok(accepted.contractualException);

  const held = film(s, { title: "Window Hold", stage: "Scheduled", strategy: "Wide" });
  attachFilmToAgreement(s, agreement.id, held.id);
  held.release = s.week + 20;
  held.left = 20;
  s = command(s, "delayRelease", { id: held.id, resolution: "renegotiate" });
  const still = s.films.find((x) => x.id === held.id);
  assert.equal(still.release, s.week + 20);
  assert.ok(s.distribution.agreements[0].renegotiation);
});

test("released films keep original release history and cannot be rescheduled", () => {
  let s = career();
  const f = film(s, {
    title: "Already Opened",
    stage: "Library",
    strategy: "Wide",
    release: 4,
    actualRelease: 4,
    weekly: [{ dom: 100, int: 80, total: 180, change: 0 }],
    dom: 100,
    int: 80,
  });
  assert.equal(canRescheduleFilm(s, f), false);
  assert.throws(() => command(s, "rescheduleRelease", { id: f.id, wait: 6 }), /original opening/);
  const kept = s.films.find((x) => x.id === f.id);
  assert.equal(kept.release, 4);
  assert.equal(kept.actualRelease, 4);
  assert.equal(kept.stage, "Library");
});

test("centralized calendar filters and conflict visibility cover subsidiaries, rivals, commitments, and unscheduled films", () => {
  const s = career();
  scheduleRivals(s);
  s.corporate ??= {};
  s.corporate.subsidiaries = [{ id: 2, name: "Northlight", active: true }];
  s.brands.push({ id: 0, title: "Night Line", confidence: 50, recognition: 1, loyalty: 1, fatigue: 0 });
  const parent = film(s, { title: "Parent Wide", stage: "Scheduled", strategy: "Wide", genre: "Action" });
  parent.release = s.week + 6;
  parent.intlRelease = s.week + 9;
  const sub = film(s, {
    title: "Northlight Drama",
    stage: "Scheduled",
    strategy: "Wide",
    subsidiaryId: 2,
    genre: "Drama",
    brands: [0],
  });
  sub.release = s.week + 6;
  const waiting = film(s, { title: "Festival Wait", stage: "Marketing", premiere: "Cannes Film Festival", distributionOnly: true });
  waiting.release = null;
  waiting.targetWeek = null;
  waiting.unscheduled = true;
  if (s.competition?.[0]) s.competition[0].release = s.week + 6;
  createAgreement(
    s,
    parseAgreementSpec(s, {
      kind: "exhibition",
      exhibitor: "regal",
      guaranteedFilms: 1,
      domestic: true,
      international: true,
    }),
    pay,
    { sign: true },
  );

  const all = listCalendarEntries(s);
  assert.ok(all.some((e) => e.title === "Parent Wide" && e.kind === "domestic"));
  assert.ok(all.some((e) => e.title === "Parent Wide" && e.kind === "international"));
  assert.ok(all.some((e) => e.title === "Northlight Drama" && String(e.subsidiaryId) === "2"));
  assert.ok(all.some((e) => e.kind === "commitment"));
  assert.ok(all.some((e) => e.side === "rival"));
  assert.ok(unscheduledCompletedFilms(s).some((f) => f.title === "Festival Wait"));

  const onlyParent = listCalendarEntries(s, { studio: "player", subsidiary: "parent" });
  assert.equal(onlyParent.some((e) => e.title === "Northlight Drama"), false);
  const drama = listCalendarEntries(s, { genre: "Drama" });
  assert.ok(drama.some((e) => e.title === "Northlight Drama"));
  const franchise = listCalendarEntries(s, { franchise: 0 });
  assert.ok(franchise.some((e) => e.title === "Northlight Drama"));
  const rivals = listCalendarEntries(s, { studio: "rivals" });
  assert.ok(rivals.every((e) => e.side === "rival" || e.kind === "commitment" ? e.side === "rival" : true));
  assert.ok(rivals.some((e) => e.side === "rival"));
  const commitments = listCalendarEntries(s, { status: "commitment" });
  assert.ok(commitments.every((e) => e.kind === "commitment"));

  const cal = buildVisualReleaseCalendar(s, { year: 2016, filters: { studio: "player" } });
  assert.ok(cal.unscheduled.some((f) => f.title === "Festival Wait"));
  assert.ok(cal.months.some((m) => m.hasConflict || m.playerReleases.length));
  const playerOnly = buildVisualReleaseCalendar(s, { year: 2016, filters: { studio: "rivals" } });
  assert.equal(playerOnly.months.every((m) => m.playerReleases.length === 0), true);
});

test("legacy saves keep release dates, marketing spend, trailer views, and subsidiary labels", () => {
  let s = career({ year: 2000 });
  s.corporate ??= {};
  s.corporate.subsidiaries = [{ id: 9, name: "Archive Label", active: true }];
  const f = film(s, {
    title: "Archive Date",
    stage: "Scheduled",
    strategy: "Wide",
    release: 20,
    adsPaid: 640,
    trailerViews: 15,
    subsidiaryId: 9,
    brands: [],
  });
  delete f.intlRelease;
  delete f.unscheduled;
  delete s.distribution;
  const migrated = migrate(s);
  migrateReleaseSchedule(migrated);
  const kept = migrated.films.find((x) => x.id === f.id);
  assert.equal(kept.release, 20);
  assert.equal(kept.intlRelease, 20);
  assert.equal(kept.adsPaid, 640);
  assert.equal(kept.trailerViews, 15);
  assert.equal(kept.subsidiaryId, 9);
  assert.equal(kept.unscheduled, false);
});

test("moving a booking updates the shared distribution booking without charging marketing again", () => {
  let s = career({ cash: 200000 });
  s.rules = { ...(s.rules || {}), freeAds: true, theaters: true };
  const f = film(s, { title: "Booked Once", stage: "Marketing" });
  s = command(s, "market", { id: f.id, strategy: "Wide", wait: 8, ads: 500 });
  const booked = s.films.find((x) => x.id === f.id);
  const marketingRows = s.ledger.filter((r) => r[3] === booked.id && r[1] === "Marketing").length;
  const booking = getBookingForFilm(s, booked.id);
  assert.ok(booking);
  s = command(s, "rescheduleRelease", { id: booked.id, wait: 15 });
  const moved = s.films.find((x) => x.id === booked.id);
  assert.equal(moved.release, s.week + 15);
  assert.equal(getBookingForFilm(s, moved.id).releaseWeek, moved.release);
  assert.equal(s.ledger.filter((r) => r[3] === booked.id && r[1] === "Marketing").length, marketingRows);
});
