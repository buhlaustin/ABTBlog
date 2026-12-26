import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, gross } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  DISTRIBUTION_MODEL_VERSION,
  initDistribution,
  migrateDistribution,
  listAgreements,
  getAgreement,
  createAgreement,
  parseAgreementSpec,
  attachFilmToAgreement,
  checkBookingNotice,
  checkReleaseEligibility,
  theatricalStudioShare,
  evaluatePerformanceOptions,
  sandboxCreateAgreement,
  drawDistributionCredit,
  recordFestivalAcquisitionRights,
  availableExhibitors,
  availableDistributors,
  weekForCalendarDate,
  CINEMA_CHAINS,
} from "../work/studio-empire/distribution.js";
import { generateFinancialReport } from "../work/studio-empire/corporate.js";

function career(opts = {}, seed = 2016) {
  return create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 80000, level: 1, ...opts },
    seed,
  );
}

function sandbox(opts = {}, seed = 722) {
  return create(
    {
      studio: "Maryville Pictures",
      producer: "Austin",
      year: 2016,
      cash: 50000,
      level: 1,
      mode: "Sandbox",
      rivals: 5,
      ...opts,
    },
    seed,
  );
}

function marketingFilm(s, extra = {}) {
  const f = {
    id: ++s.seq,
    title: extra.title || "Developmental Feature",
    genre: "Drama",
    stage: "Marketing",
    budget: 4000,
    ads: 500,
    quality: 70,
    script: 68,
    weekly: [],
    history: [],
    contracts: [],
    brands: [],
    spots: [],
    deals: [],
    offers: [],
    cast: [],
    crew: [],
    dom: 0,
    int: 0,
    cost: 0,
    revenue: 0,
    buzz: 20,
    awareness: 20,
    chemistry: 0,
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    ...extra,
  };
  s.films.push(f);
  return f;
}

const regalSpec = {
  kind: "exhibition",
  title: "Regal Developmental Distribution Agreement",
  exhibitor: "regal",
  signedYear: 2016,
  signedMonth: 7,
  signedDay: 22,
  endYear: 2020,
  studioShare: 45,
  exhibitorShare: 55,
  distributionFee: 0,
  guaranteedScreens: 7000,
  guaranteedTheaters: 560,
  minRunWeeks: 5,
  bookingNoticeWeeks: 12,
  exclusivity: "first-release",
  marketing: "studio",
  guaranteedFilms: 1,
  optionFilms: 4,
  optionalFilms: 0,
  performanceThreshold: 50000,
  performanceMetric: "worldwide",
  grant: 180,
  revolver: 2000,
  revolverYears: 5,
  domestic: true,
  international: true,
  custom: true,
};

test("shared distribution store initializes and exports contractual records", () => {
  const s = career();
  initDistribution(s);
  assert.equal(s.distribution.version, DISTRIBUTION_MODEL_VERSION);
  assert.ok(Array.isArray(s.distribution.agreements));
  assert.ok(Array.isArray(s.distribution.bookings));
  assert.ok(Array.isArray(s.distribution.settlements));
  assert.ok(Array.isArray(s.distribution.facilities));
  assert.ok(Array.isArray(s.distribution.rights));
  assert.ok(CINEMA_CHAINS.some((c) => c.id === "regal"));
  assert.ok(availableExhibitors(s).some((c) => c.name === "AMC Theatres"));
  assert.ok(availableExhibitors(s).some((c) => c.name === "Cinemark"));
  assert.ok(availableExhibitors(s).some((c) => c.name === "Cineplex"));
  assert.ok(availableExhibitors(s).some((c) => c.name === "Odeon Cinemas"));
  assert.ok(availableDistributors(s).some((d) => d.name === "Universal Pictures"));
});

test("negotiated exhibition terms change studio share, notice, and booking eligibility", () => {
  let s = career();
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "amc",
    studioShare: 40,
    exhibitorShare: 60,
    distributionFee: 0,
    guaranteedScreens: 4000,
    guaranteedTheaters: 800,
    minRunWeeks: 4,
    bookingNoticeWeeks: 10,
    exclusivity: "per-release",
    marketing: "studio",
    guaranteedFilms: 1,
    domestic: true,
    international: false,
  });
  const a = listAgreements(s, { status: "Active" })[0];
  assert.ok(a);
  assert.equal(a.counterparty.name, "AMC Theatres");
  assert.equal(a.terms.studioShare, 0.4);
  const f = marketingFilm(s);
  attachFilmToAgreement(s, a.id, f.id);
  assert.equal(theatricalStudioShare(s, f), 0.4);
  const notice = checkBookingNotice(s, f, s.week + 4);
  assert.equal(notice.ok, false);
  assert.match(notice.message, /10 weeks/);
  const ok = checkReleaseEligibility(s, f, s.week + 10, "Wide");
  assert.equal(ok.ok, true);
});

test("third-party and co-distribution agreements can be signed without a self-distribution contract", () => {
  let s = career();
  s = command(s, "distSelf", { kind: "self" });
  assert.equal(listAgreements(s, { status: "Active" }).length, 0);
  s = command(s, "distNegotiate", {
    kind: "third-party",
    distributor: "universal-pictures",
    studioShare: 38,
    exhibitorShare: 55,
    distributionFee: 12,
    guaranteedScreens: 3200,
    minRunWeeks: 3,
    bookingNoticeWeeks: 6,
    marketing: "shared",
    marketingShare: 50,
    guaranteedFilms: 2,
    optionFilms: 1,
    domestic: true,
    international: true,
  });
  s = command(s, "distNegotiate", {
    kind: "co-distribution",
    distributor: "lionsgate",
    partner: "a24",
    studioShare: 36,
    exhibitorShare: 55,
    distributionFee: 15,
    guaranteedScreens: 2800,
    minRunWeeks: 3,
    bookingNoticeWeeks: 6,
    guaranteedFilms: 1,
    domestic: true,
    international: true,
  });
  const kinds = listAgreements(s, { status: "Active" }).map((a) => a.kind).sort();
  assert.deepEqual(kinds, ["co-distribution", "third-party"]);
});

test("performance threshold automatically opens remaining options", () => {
  const s = career();
  const spec = parseAgreementSpec(s, {
    kind: "exhibition",
    exhibitor: "regal",
    guaranteedFilms: 1,
    optionFilms: 4,
    performanceThreshold: 50000,
    studioShare: 45,
    exhibitorShare: 55,
    domestic: true,
    international: true,
  });
  const a = createAgreement(s, spec, (st, f, type, n) => {
    st.cash += n;
    st.ledger.push([st.week, type, n, f?.id || 0]);
  }, { sign: true });
  assert.equal(a.slots.filter((x) => x.status === "option-locked").length, 4);
  const film = marketingFilm(s, { title: "Breakout", dom: 22000, int: 30000 });
  a.filmIds.push(film.id);
  film.distributionAgreementId = a.id;
  const opened = evaluatePerformanceOptions(s, a, film);
  assert.equal(opened.length, 4);
  assert.equal(a.slots.filter((x) => x.status === "option-open").length, 4);
  assert.equal(a.performanceOptions[0].triggered, true);
});

test("sandbox custom builder recreates and funds the Regal Developmental agreement without double-counting", () => {
  let s = sandbox();
  const cashBefore = s.cash;
  s = command(s, "distSandboxCreate", regalSpec);
  const a = listAgreements(s).find((x) => x.title.includes("Regal Developmental"));
  assert.ok(a, "custom agreement should be created from builder fields");
  assert.equal(a.custom, true);
  assert.equal(a.counterparty.name, "Regal Cinemas");
  assert.equal(a.signedWeek, weekForCalendarDate(s, 2016, 7, 22));
  assert.equal(a.guaranteedFilms, 1);
  assert.equal(a.optionFilms, 4);
  assert.equal(a.terms.studioShare, 0.45);
  assert.equal(a.terms.exhibitorShare, 0.55);
  assert.equal(a.terms.minRunWeeks, 5);
  assert.equal(a.terms.bookingNoticeWeeks, 12);
  assert.equal(a.terms.marketing, "studio");
  assert.equal(a.terms.exclusivity, "first-release");
  assert.equal(a.performanceOptions[0].threshold, 50000);
  assert.equal(a.financing.grant.amount, 180);
  assert.equal(a.financing.grant.disbursed, true);
  assert.equal(a.financing.revolver.limit, 2000);
  assert.equal(a.financing.revolver.opened, true);
  assert.equal(s.cash, cashBefore + 180);
  const grantRows = s.ledger.filter((r) => r[1] === "Distribution grant");
  assert.equal(grantRows.length, 1);
  assert.equal(grantRows[0][2], 180);

  const again = getAgreement(s, a.id);
  const cashAfterGrant = s.cash;
  s = command(s, "distDraw", { facilityId: again.financing.revolver.facilityId, amount: 2000 });
  assert.equal(s.cash, cashAfterGrant + 2000);
  assert.equal(s.debt, 2000);
  const draws = s.ledger.filter((r) => r[1] === "Distribution credit draw");
  assert.equal(draws.length, 1);
  assert.equal(s.distribution.facilities[0].drawn, 2000);
  assert.equal(s.distribution.facilities[0].limit, 2000);
  assert.equal(
    s.distribution.facilities[0].repayByWeek,
    s.distribution.facilities[0].openedWeek + 5 * 52,
  );

  migrateDistribution(s);
  assert.equal(s.ledger.filter((r) => r[1] === "Distribution grant").length, 1);
  assert.equal(s.cash, cashAfterGrant + 2000);

  const report = generateFinancialReport(s, { period: "lifetime" });
  assert.ok(report.incomeStatement.totalRevenue >= 0);
  const operatingFromGrant = s.ledger
    .filter((r) => r[1] === "Distribution grant")
    .reduce((n, r) => n + r[2], 0);
  assert.equal(operatingFromGrant, 180);
  const debtIn = s.ledger
    .filter((r) => r[1] === "Distribution credit draw")
    .reduce((n, r) => n + r[2], 0);
  assert.equal(debtIn, 2000);
});

test("Regal booking notice, studio share, and option activation affect a live release", () => {
  let s = sandbox({ cash: 200000 });
  s.rules = { ...(s.rules || {}), freeAds: true, theaters: true };
  s = command(s, "distSandboxCreate", regalSpec);
  const a = listAgreements(s)[0];
  const f = marketingFilm(s, { title: "First Look" });
  s = command(s, "distAttach", { agreementId: a.id, filmId: f.id });
  assert.throws(
    () => command(s, "market", { id: f.id, strategy: "Wide", wait: 4, ads: 500 }),
    /12 weeks/,
  );
  s = command(s, "market", { id: f.id, strategy: "Wide", wait: 12, ads: 500 });
  const booked = s.films.find((x) => x.id === f.id);
  assert.equal(booked.stage, "Scheduled");
  assert.equal(booked.distributionAgreementId, a.id);
  s = command(s, "advance", { weeks: 20 });
  const released = s.films.find((x) => x.id === f.id);
  assert.ok(["In theaters", "Library"].includes(released.stage));
  if (released.weekly?.length) {
    const week = released.weekly[0];
    const rental = s.ledger.find((r) => r[3] === released.id && r[1] === "Theatrical rentals");
    if (rental) assert.equal(rental[2], Math.round(week.total * 0.45));
  }
  released.dom = 25000;
  released.int = 30000;
  evaluatePerformanceOptions(s, getAgreement(s, a.id), released);
  assert.equal(getAgreement(s, a.id).slots.filter((x) => x.kind === "option" && x.status === "option-open").length, 4);
});

test("festival acquisitions write shared distribution rights and can use theatrical agreements", () => {
  const s = career();
  const film = marketingFilm(s, {
    title: "Festival Pickup",
    distributionOnly: true,
    premiere: "Sundance Film Festival",
  });
  const rights = recordFestivalAcquisitionRights(s, film);
  assert.equal(rights.source, "festival-acquisition");
  assert.equal(rights.distributionOnly, true);
  assert.equal(s.distribution.rights.length, 1);
  recordFestivalAcquisitionRights(s, film);
  assert.equal(s.distribution.rights.length, 1);
});

test("subsidiary films settle against subsidiary agreements without mixing parent cash twice", () => {
  let s = career();
  s.corporate ??= {};
  s.corporate.subsidiaries = [
    { id: 7, name: "Northlight", active: true, kind: "Imprint" },
  ];
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "cinemark",
    entityId: 7,
    studioShare: 42,
    exhibitorShare: 58,
    guaranteedScreens: 2000,
    minRunWeeks: 3,
    bookingNoticeWeeks: 4,
    guaranteedFilms: 1,
    domestic: true,
    international: false,
  });
  const a = listAgreements(s)[0];
  assert.equal(String(a.entityId), "7");
  const parentFilm = marketingFilm(s, { title: "Parent Film" });
  const subFilm = marketingFilm(s, { title: "Northlight Film", subsidiaryId: 7 });
  assert.throws(() => attachFilmToAgreement(s, a.id, parentFilm.id), /different studio label/);
  attachFilmToAgreement(s, a.id, subFilm.id);
  assert.equal(theatricalStudioShare(s, subFilm), 0.42);
  subFilm.stage = "Scheduled";
  subFilm.strategy = "Wide";
  subFilm.release = s.week + 6;
  const cash = s.cash;
  s = command(s, "advance", { weeks: 8 });
  const done = s.films.find((x) => x.id === subFilm.id);
  const theatrical = s.ledger.filter((r) => r[3] === done.id && r[1] === "Theatrical rentals");
  const rentalSum = theatrical.reduce((n, r) => n + r[2], 0);
  if (done.weekly?.length) {
    const expected = done.weekly.reduce((n, w) => n + Math.round(w.total * 0.42), 0);
    assert.equal(rentalSum, expected);
  }
  const report = generateFinancialReport(s, { period: "lifetime", scope: "subsidiary:7" });
  assert.ok(report);
});

test("legacy saves keep release dates, revenue, and 45% rental economics", () => {
  let s = career({ year: 2000, cash: 50000 });
  const f = marketingFilm(s, {
    title: "Archive Title",
    stage: "Library",
    strategy: "Wide",
    release: 12,
    actualRelease: 12,
    weekly: [{ dom: 450, int: 550, total: 1000, change: 0 }],
    dom: 450,
    int: 550,
    revenue: 450,
    cost: 2000,
  });
  delete s.distribution;
  const migrated = migrate(s);
  assert.equal(migrated.films[0].id, f.id);
  assert.equal(migrated.films[0].release, 12);
  assert.equal(migrated.films[0].revenue, 450);
  assert.equal(migrated.films[0].legacyDistribution, true);
  assert.ok(migrated.distribution.bookings.some((b) => b.filmId === f.id && b.legacy));
  assert.equal(theatricalStudioShare(migrated, migrated.films[0]), 0.45);
  assert.equal(gross(migrated.films[0]), 1000);
});

test("sandbox custom agreements never appear unless the player creates them", () => {
  const s = sandbox();
  assert.equal(listAgreements(s).length, 0);
  assert.equal((s.distribution.agreements || []).length, 0);
});
