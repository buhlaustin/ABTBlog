import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  listAgreements,
  listBookings,
  listSelfDistributionBookings,
  assignFilmDistribution,
  attachedAgreement,
  migrateDistribution,
  initDistribution,
  selfDistributionReach,
  agreementPerformance,
} from "../work/studio-empire/distribution.js";
import {
  distributionPanel,
  setDistributionTab,
  setSelectedAgreement,
} from "../work/studio-empire/distribution-ui.js";

function career(opts = {}, seed = 2016) {
  return create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 200000, level: 1, rivals: 0, ...opts },
    seed,
  );
}

function marketingFilm(s, extra = {}) {
  const f = {
    id: ++s.seq,
    title: extra.title || "Opening Scale",
    genre: "Drama",
    stage: extra.stage || "Marketing",
    budget: 4000,
    ads: extra.ads ?? 500,
    quality: 70,
    script: 68,
    weekly: extra.weekly || [],
    history: [],
    contracts: [],
    brands: [],
    spots: [],
    deals: [],
    offers: [],
    cast: [],
    crew: [],
    dom: extra.dom || 0,
    int: extra.int || 0,
    cost: 0,
    revenue: 0,
    buzz: 20,
    awareness: 20,
    chemistry: 0,
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    actualRelease: extra.actualRelease,
    ...extra,
  };
  s.films.push(f);
  return f;
}

function signUniversal(s, extra = {}) {
  return command(s, "distNegotiate", {
    kind: "third-party",
    distributor: "universal-pictures",
    guaranteedFilms: 4,
    optionFilms: 2,
    domestic: true,
    international: true,
    ...extra,
  });
}

function scheduleSelf(s, film, wait = 18) {
  return command(s, "market", {
    id: film.id,
    ads: 500,
    wait,
    strategy: "Wide",
    agreementId: "",
  });
}

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) =>
    "<table><thead><tr>" +
    h.split("|").map((c) => "<th>" + c + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</tbody></table>",
  btn: (label, action, id = "") =>
    '<button data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  form: (a, b, l) => '<form data-action="' + a + '">' + b + l + "</form>",
  field: (l, k) => "<label>" + l + '<input name="' + k + '"></label>',
  select: (l, k, opts) =>
    "<label>" +
    l +
    '<select name="' +
    k +
    '">' +
    opts
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return '<option value="' + id + '">' + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money: (n) => String(n),
};

test("scheduling first then assigning a partner updates the existing booking", () => {
  let s = career();
  s = signUniversal(s);
  const film = marketingFilm(s, { title: "Late Assignment" });
  s = scheduleSelf(s, film);
  const scheduled = s.films.find((x) => x.id === film.id);
  const agreement = listAgreements(s)[0];
  const selfBooking = s.distribution.bookings.find((b) => b.filmId === film.id);
  assert.equal(selfBooking.agreementId, null);
  assert.ok(selfBooking.domesticScreens <= 50);
  assert.equal(listSelfDistributionBookings(s).some((b) => b.filmId === film.id), true);

  s = command(s, "distAssign", { filmId: film.id, agreementId: agreement.id });
  const assigned = s.films.find((x) => x.id === film.id);
  const booking = s.distribution.bookings.find((b) => b.filmId === film.id);
  assert.equal(assigned.distributionAgreementId, agreement.id);
  assert.equal(attachedAgreement(s, assigned).id, agreement.id);
  assert.equal(booking.agreementId, agreement.id);
  assert.ok(booking.domesticScreens >= 2000, "partner assignment should book a wide domestic footprint");
  assert.ok(booking.worldwideScreens >= 7000);
  assert.equal(listBookings(s, { agreementId: agreement.id }).some((b) => b.filmId === film.id), true);
  assert.equal(listSelfDistributionBookings(s).some((b) => b.filmId === film.id), false);
  assert.ok(assigned.estimate > scheduled.estimate * 4, "scheduled estimate should follow the partner footprint");

  setDistributionTab("self");
  const selfHtml = distributionPanel(s, helpers);
  assert.doesNotMatch(selfHtml, /Late Assignment/);

  setDistributionTab("overview");
  setSelectedAgreement(agreement.id);
  const detail = distributionPanel(s, helpers);
  assert.match(detail, /Late Assignment/);
  assert.match(detail, /Release bookings/);
});

test("detaching a scheduled unreleased film returns its booking to self-distribution", () => {
  let s = career();
  s = signUniversal(s);
  const film = marketingFilm(s, { title: "Return Home" });
  s = scheduleSelf(s, film);
  const agreement = listAgreements(s)[0];
  s = command(s, "distAssign", { filmId: film.id, agreementId: agreement.id });
  const partnerBooking = s.distribution.bookings.find((b) => b.filmId === film.id);
  assert.equal(partnerBooking.agreementId, agreement.id);
  assert.ok(partnerBooking.domesticScreens >= 2000);

  s = command(s, "distDetach", { id: film.id, filmId: film.id });
  const detached = s.films.find((x) => x.id === film.id);
  const booking = s.distribution.bookings.find((b) => b.filmId === film.id);
  assert.equal(attachedAgreement(s, detached), null);
  assert.equal(booking.agreementId, null);
  assert.ok(booking.domesticScreens <= 50, "self-distribution screens should return after detach");
  assert.equal(listBookings(s, { agreementId: agreement.id }).some((b) => b.filmId === film.id), false);
  assert.equal(listSelfDistributionBookings(s).some((b) => b.filmId === film.id), true);

  setDistributionTab("self");
  const selfHtml = distributionPanel(s, helpers);
  assert.match(selfHtml, /Return Home/);
});

test("existing saves reconcile scheduled and released films onto the assigned agreement", () => {
  let s = career();
  s = signUniversal(s, { guaranteedFilms: 10, optionalFilms: 4 });
  const agreement = listAgreements(s)[0];

  const kept = [];
  for (let i = 0; i < 10; i++) {
    const film = marketingFilm(s, { title: "Universal Title " + (i + 1) });
    s = command(s, "market", {
      id: film.id,
      ads: 500,
      wait: 18,
      strategy: "Wide",
      agreementId: String(agreement.id),
    });
    kept.push(film.id);
  }

  const late = [];
  for (let i = 0; i < 4; i++) {
    const film = marketingFilm(s, { title: "Late Universal " + (i + 1) });
    s = scheduleSelf(s, film);
    assignFilmDistribution(s, film.id, agreement.id);
    late.push(film.id);
  }

  const releasedLate = late.slice(0, 3);
  const unreleasedLate = late.slice(3);
  for (const [index, id] of releasedLate.entries()) {
    const film = s.films.find((x) => x.id === id);
    film.stage = "Library";
    film.actualRelease = 20 + index;
    film.dom = 700000;
    film.int = 485000;
    const booking = s.distribution.bookings.find((b) => b.filmId === id);
    booking.status = "Completed";
    booking.agreementId = null;
    booking.domesticScreens = 18;
    booking.worldwideScreens = 40;
    booking.screens = 40;
    s.distribution.settlements.push({
      id: s.distribution.nextSettlementId++,
      filmId: id,
      agreementId: null,
      week: 24 + index,
      gross: film.dom + film.int,
      studioReceipts: 400000,
      exhibitorShare: 500000,
      distributorFee: 80000,
    });
  }
  for (const id of unreleasedLate) {
    const booking = s.distribution.bookings.find((b) => b.filmId === id);
    booking.agreementId = null;
    booking.domesticScreens = 18;
    booking.worldwideScreens = 40;
    booking.screens = 40;
    booking.status = "Booked";
  }

  const selfFilm = marketingFilm(s, { title: "True Self Release", stage: "Library", actualRelease: 12, dom: 1200, int: 800 });
  s.distribution.bookings.push({
    id: s.distribution.nextBookingId++,
    filmId: selfFilm.id,
    agreementId: null,
    releaseWeek: 12,
    theaters: 8,
    screens: 40,
    domesticScreens: 18,
    internationalScreens: 22,
    worldwideScreens: 40,
    territories: { domestic: true, international: true },
    status: "Completed",
    legacy: false,
  });

  assert.equal(s.distribution.agreements[0].filmIds.length, 14);
  assert.equal(s.distribution.bookings.filter((b) => b.agreementId === agreement.id).length, 10);
  assert.equal(
    s.distribution.bookings.filter((b) => late.includes(b.filmId) && b.agreementId == null).length,
    4,
    "stale self-distribution bookings still list the late assignments before repair",
  );

  const repaired = migrateDistribution(s);
  const repairedAgreement = listAgreements(repaired)[0];
  assert.equal(repairedAgreement.filmIds.length, 14);
  assert.equal(listBookings(repaired, { agreementId: repairedAgreement.id }).length, 14);
  for (const id of late) {
    const film = repaired.films.find((x) => x.id === id);
    const booking = repaired.distribution.bookings.find((b) => b.filmId === id);
    assert.equal(film.distributionAgreementId, repairedAgreement.id);
    assert.equal(booking.agreementId, repairedAgreement.id);
    assert.equal(listSelfDistributionBookings(repaired).some((b) => b.filmId === id), false);
  }
  const repairedUnreleased = repaired.distribution.bookings.find((b) => b.filmId === unreleasedLate[0]);
  assert.equal(repairedUnreleased.status, "Booked");
  assert.ok(repairedUnreleased.domesticScreens >= 2000);
  const repairedReleased = repaired.distribution.bookings.find((b) => b.filmId === releasedLate[0]);
  assert.equal(repairedReleased.status, "Completed");
  assert.equal(repairedReleased.domesticScreens, 18, "released bookings keep their historical screen counts");

  for (const id of releasedLate) {
    const settlement = repaired.distribution.settlements.find((row) => row.filmId === id);
    assert.equal(settlement.agreementId, repairedAgreement.id);
  }

  const selfBookings = listSelfDistributionBookings(repaired);
  assert.equal(selfBookings.some((b) => b.filmId === selfFilm.id), true);
  assert.equal(selfBookings.some((b) => late.includes(b.filmId)), false);

  const perf = agreementPerformance(repaired, repairedAgreement);
  assert.ok(perf.aggregateGross >= 3 * (700000 + 485000));
  assert.ok(perf.studioReceipts >= 3 * 400000);
  assert.equal(
    repaired.films
      .filter((f) => late.includes(f.id) && (f.actualRelease != null || f.stage === "Library"))
      .reduce((n, f) => n + (f.dom || 0) + (f.int || 0), 0),
    3 * (700000 + 485000),
  );

  setDistributionTab("self");
  const selfHtml = distributionPanel(repaired, helpers);
  assert.match(selfHtml, /True Self Release/);
  assert.doesNotMatch(selfHtml, /Late Universal/);
  assert.match(selfHtml, /Films released:1/);
  assert.match(selfHtml, /Aggregate gross:2000/);

  setDistributionTab("overview");
  setSelectedAgreement(repairedAgreement.id);
  const detail = distributionPanel(repaired, helpers);
  assert.match(detail, /Late Universal 1/);
  assert.match(detail, /Late Universal 4/);

  const loaded = migrate(structuredClone(repaired));
  assert.equal(listBookings(loaded, { agreementId: listAgreements(loaded)[0].id }).length, 14);
  initDistribution(loaded);
  assert.equal(listSelfDistributionBookings(loaded).some((b) => late.includes(b.filmId)), false);
});

test("self-distribution reach ignores films released under a partner agreement", () => {
  const s = career();
  s.films = [];
  const before = selfDistributionReach(s);
  for (let i = 0; i < 12; i++) {
    marketingFilm(s, {
      title: "Partner Library " + i,
      stage: "Library",
      actualRelease: 10,
      distributionAgreementId: 1,
    });
  }
  s.distribution.agreements.push({
    id: 1,
    kind: "third-party",
    status: "Fulfilled",
    filmIds: s.films.map((f) => f.id),
    slots: [],
    terms: {},
    history: [],
  });
  const afterPartner = selfDistributionReach(s);
  assert.equal(afterPartner.capabilityScore, before.capabilityScore);

  for (let i = 0; i < 12; i++) {
    marketingFilm(s, {
      title: "Self Library " + i,
      stage: "Library",
      actualRelease: 10,
    });
  }
  const afterSelf = selfDistributionReach(s);
  assert.ok(afterSelf.capabilityScore > afterPartner.capabilityScore);
});
