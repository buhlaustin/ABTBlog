import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  CINEMA_CHAINS,
  DISTRIBUTORS,
  listAgreements,
  parseAgreementSpec,
  createAgreement,
  exhibitorMarketTerms,
  distributorMarketTerms,
  partnerFilmBooking,
  agreementOutlook,
  agreementPerformance,
  paginateList,
  migrateDistribution,
  renewAgreement,
  theatricalStudioShare,
  BOOKING_PAGE_SIZE,
} from "../work/studio-empire/distribution.js";
import {
  distributionPanel,
  setDistributionTab,
  setSelectedAgreement,
  setAgreementBookingPage,
  setSelfBookingPage,
} from "../work/studio-empire/distribution-ui.js";

function career(opts = {}, seed = 2016) {
  return create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 80000, level: 1, ...opts },
    seed,
  );
}

function marketingFilm(s, extra = {}) {
  const f = {
    id: ++s.seq,
    title: extra.title || "Developmental Feature",
    genre: "Drama",
    stage: extra.stage || "Marketing",
    budget: extra.budget || 4000,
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

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) =>
    "<table><thead><tr>" +
    h.split("|").map((c) => "<th>" + c + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</tbody></table>",
  btn: (label, action, id = "") => "<button data-action=\"" + action + "\" data-id=\"" + id + "\">" + label + "</button>",
  form: (a, b, l) => "<form data-action=\"" + a + "\">" + b + l + "</form>",
  field: (l, k) => "<label>" + l + "<input name=\"" + k + "\"></label>",
  select: (l, k, opts) =>
    "<label>" +
    l +
    "<select name=\"" +
    k +
    "\">" +
    opts
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return "<option value=\"" + id + "\">" + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money: (n) => String(n),
};

test("partner economics separate network capacity, guaranteed screens, and era-aware splits", () => {
  const s = career();
  const amc = CINEMA_CHAINS.find((c) => c.id === "amc");
  const regal = CINEMA_CHAINS.find((c) => c.id === "regal");
  const odeon = CINEMA_CHAINS.find((c) => c.id === "odeon");
  const disney = DISTRIBUTORS.find((d) => d.id === "walt-disney-pictures");
  const neon = DISTRIBUTORS.find((d) => d.id === "neon");

  const amcTerms = exhibitorMarketTerms(amc, s);
  const regalTerms = exhibitorMarketTerms(regal, s);
  const odeonTerms = exhibitorMarketTerms(odeon, s);
  assert.equal(amcTerms.networkCapacity, 8000);
  assert.equal(regalTerms.networkCapacity, 7000);
  assert.ok(amcTerms.guaranteedScreens < amc.screens);
  assert.ok(regalTerms.guaranteedScreens < regal.screens);
  assert.ok(amcTerms.studioShare >= 0.5 && amcTerms.studioShare <= 0.6);
  assert.ok(odeonTerms.studioShare >= 0.44 && odeonTerms.studioShare <= 0.54);
  assert.equal(amcTerms.distributionFee, 0);

  const disneyTerms = distributorMarketTerms(disney, s);
  const neonTerms = distributorMarketTerms(neon, s);
  assert.ok(disneyTerms.typicalDomesticScreens >= 3000 && disneyTerms.typicalDomesticScreens <= 4200);
  assert.ok(disneyTerms.networkCapacity > 4200);
  assert.ok(disneyTerms.typicalInternationalScreens > disneyTerms.typicalDomesticScreens);
  assert.ok(disneyTerms.distributionFee >= 0.18 && disneyTerms.distributionFee <= 0.25);
  assert.ok(neonTerms.distributionFee >= 0.15 && neonTerms.distributionFee <= 0.18);
  assert.ok(disneyTerms.studioShare < disneyTerms.filmRentalShare);
  assert.ok(Math.abs(disneyTerms.studioShare - disneyTerms.filmRentalShare * (1 - disneyTerms.distributionFee)) < 0.002);

  const older = exhibitorMarketTerms(amc, 1975);
  const modern = exhibitorMarketTerms(amc, 2016);
  assert.notEqual(older.studioShare, modern.studioShare);
});

test("per-film bookings stay below partner capacity and scale with release type", () => {
  const s = career();
  const spec = parseAgreementSpec(s, {
    kind: "exhibition",
    exhibitor: "amc",
    guaranteedFilms: 1,
    domestic: true,
    international: false,
  });
  const a = createAgreement(s, spec, () => {}, { sign: true });
  const wide = marketingFilm(s, { title: "Wide Tentpole", strategy: "Wide", ads: 4000, budget: 80000 });
  const limited = marketingFilm(s, { title: "Limited Drama", strategy: "Limited", ads: 200, budget: 2000 });
  const wideBook = partnerFilmBooking(s, wide, a);
  const limitedBook = partnerFilmBooking(s, limited, a);
  assert.ok(wideBook.domesticScreens <= a.terms.networkDomesticCapacity);
  assert.ok(wideBook.domesticScreens >= a.terms.guaranteedDomesticScreens);
  assert.ok(limitedBook.domesticScreens < wideBook.domesticScreens);
  assert.ok(wideBook.worldwideScreens < a.terms.networkCapacity);
});

test("agreement satisfaction and renewal likelihood rise after successful films", () => {
  const s = career();
  const spec = parseAgreementSpec(s, {
    kind: "exhibition",
    exhibitor: "regal",
    studioShare: 52,
    exhibitorShare: 48,
    guaranteedFilms: 5,
    optionFilms: 1,
    domestic: true,
    international: false,
  });
  const a = createAgreement(s, spec, () => {}, { sign: true });
  const cold = agreementOutlook(s, a);
  assert.ok(cold.renewalLikelihood < 80);

  for (let i = 0; i < 5; i++) {
    const film = marketingFilm(s, {
      title: "Hit " + (i + 1),
      stage: "Library",
      budget: 8000,
      ads: 2000,
      dom: 28000,
      int: 22000,
      actualRelease: 10 + i,
    });
    a.filmIds.push(film.id);
    film.distributionAgreementId = a.id;
    const slot = a.slots[i];
    slot.filmId = film.id;
    slot.status = "fulfilled";
    a.fulfillment.push({ filmId: film.id, title: film.title, week: 20 + i, worldwide: 50000, domestic: 28000, released: true });
    s.distribution.bookings.push({
      id: s.distribution.nextBookingId++,
      filmId: film.id,
      agreementId: a.id,
      releaseWeek: 10 + i,
      screens: 1800,
      domesticScreens: 1800,
      internationalScreens: 0,
      status: "Completed",
    });
    s.distribution.settlements.push({
      id: s.distribution.nextSettlementId++,
      filmId: film.id,
      agreementId: a.id,
      week: 20 + i,
      gross: 50000,
      studioReceipts: 26000,
      exhibitorShare: 24000,
      distributorFee: 0,
    });
  }

  const hot = agreementOutlook(s, a);
  const perf = agreementPerformance(s, a);
  assert.equal(perf.filmsDelivered, 5);
  assert.ok(perf.aggregateGross >= 250000);
  assert.ok(hot.satisfaction > cold.satisfaction);
  assert.ok(hot.renewalLikelihood > cold.renewalLikelihood);
  assert.ok(hot.renewalOffer.improved);
  assert.ok(hot.drivers.some((d) => /box office/i.test(d)));
  const before = a.terms.studioShare;
  renewAgreement(s, a.id, 52, () => {});
  assert.ok(a.terms.studioShare > before);
});

test("agreement detail, credit, and self-distribution tabs paginate bookings", () => {
  let s = career();
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "regal",
    guaranteedFilms: 1,
    studioShare: 52,
    exhibitorShare: 48,
    domestic: true,
    international: false,
  });
  const a = listAgreements(s)[0];
  for (let i = 0; i < 12; i++) {
    const film = marketingFilm(s, { title: "Booked " + i, stage: "Scheduled" });
    film.distributionAgreementId = a.id;
    a.filmIds.push(film.id);
    s.distribution.bookings.push({
      id: s.distribution.nextBookingId++,
      filmId: film.id,
      agreementId: a.id,
      releaseWeek: s.week + i,
      screens: 1200,
      domesticScreens: 1200,
      internationalScreens: 0,
      status: "Booked",
    });
  }
  for (let i = 0; i < 11; i++) {
    const film = marketingFilm(s, { title: "Self " + i, stage: "Scheduled" });
    s.distribution.bookings.push({
      id: s.distribution.nextBookingId++,
      filmId: film.id,
      agreementId: null,
      releaseWeek: s.week + i,
      screens: 400,
      domesticScreens: 200,
      internationalScreens: 200,
      status: "Booked",
    });
  }

  setDistributionTab("overview");
  setSelectedAgreement(null);
  const list = distributionPanel(s, helpers);
  assert.match(list, /data-action="distAgreement"/);
  assert.doesNotMatch(list, /<h3>Release bookings<\/h3>/);

  setSelectedAgreement(a.id);
  setAgreementBookingPage(1);
  const detail = distributionPanel(s, helpers);
  assert.match(detail, /Back to Agreements/);
  assert.match(detail, /Partner satisfaction and renewal outlook/);
  assert.match(detail, /Performance history/);
  assert.match(detail, /Page 1 of 2/);
  assert.match(detail, /Booked 11/);
  assert.doesNotMatch(detail, /Booked 0/);

  setAgreementBookingPage(2);
  const page2 = distributionPanel(s, helpers);
  assert.match(page2, /Page 2 of 2/);
  assert.match(page2, /Booked 0/);

  setDistributionTab("credit");
  const credit = distributionPanel(s, helpers);
  assert.match(credit, /<h3>Distribution credit<\/h3>/);

  setDistributionTab("self");
  setSelfBookingPage(1);
  const self = distributionPanel(s, helpers);
  assert.match(self, /Self-Distribution/);
  assert.match(self, /Domestic studio share/);
  assert.match(self, /Page 1 of 2/);
  setSelfBookingPage(2);
  const self2 = distributionPanel(s, helpers);
  assert.match(self2, /Page 2 of 2/);

  const paged = paginateList(Array.from({ length: 12 }, (_, i) => i), 2, BOOKING_PAGE_SIZE);
  assert.equal(paged.items.length, 2);
  setDistributionTab("overview");
  setSelectedAgreement(null);
});

test("older agreements and bookings gain missing economics fields without rewriting signed shares", () => {
  const s = career();
  s.distribution = {
    version: 1,
    nextAgreementId: 2,
    nextBookingId: 2,
    agreements: [
      {
        id: 1,
        kind: "exhibition",
        title: "Legacy Regal deal",
        status: "Active",
        counterparty: { type: "exhibitor", id: "regal", name: "Regal Cinemas", screens: 7000 },
        terms: { studioShare: 0.45, exhibitorShare: 0.55, distributionFee: 0, guaranteedScreens: 7000, bookingNoticeWeeks: 12 },
        filmIds: [],
        slots: [],
      },
    ],
    bookings: [{ id: 1, filmId: 9, agreementId: 1, screens: 7000, status: "Booked" }],
    settlements: [],
    facilities: [],
    rights: [],
  };
  const migrated = migrate(s);
  const loaded = migrated.distribution.agreements[0];
  assert.equal(loaded.terms.studioShare, 0.45);
  assert.equal(loaded.terms.guaranteedScreens, 7000);
  assert.ok(loaded.terms.networkCapacity >= 7000);
  assert.ok(loaded.terms.guaranteedDomesticScreens > 0);
  assert.equal(loaded.terms.economicsVersion, 1);
  assert.equal(migrated.distribution.bookings[0].worldwideScreens, 7000);
  assert.ok(migrated.distribution.bookings[0].domesticScreens > 0);
  migrateDistribution(migrated);
  assert.equal(theatricalStudioShare(migrated, { distributionAgreementId: 1, legacyDistribution: false }), 0.45);
});
