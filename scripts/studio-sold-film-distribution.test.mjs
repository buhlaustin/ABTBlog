import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate, festivals } from "../work/studio-empire/calendar.js";
import { initCareer } from "../work/studio-empire/career.js";
import {
  initDistribution,
  listSelfDistributionBookings,
  migrateDistribution,
  selfDistributionReach,
  distributionSummary,
} from "../work/studio-empire/distribution.js";
import { distributionPanel, setDistributionTab, setSelectedAgreement } from "../work/studio-empire/distribution-ui.js";
import { listCalendarEntries } from "../work/studio-empire/release-schedule.js";
import { soldIndieFilmDetailHtml } from "../work/studio-empire/film-detail-ui.js";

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
  form: (a, b, l, id) =>
    '<form data-action="' + a + '" data-id="' + (id ?? "") + '">' + b + l + "</form>",
  field: (l, k) => "<label>" + l + '<input name="' + k + '"></label>',
  select: (l, k, opts) =>
    "<label>" +
    l +
    "<select name=\"" +
    k +
    '">' +
    (opts || [])
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return '<option value="' + id + '">' + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money: (n) => String(n),
  date: (state, week) => "W" + week,
};

function indieStudio(opts = {}, seed = 2026) {
  const s = migrate(
    create(
      {
        studio: "Harbor Indie",
        producer: "Rae Cole",
        year: 2026,
        cash: 250000,
        level: 1,
        startPreset: "indie",
        ...opts,
      },
      seed,
    ),
  );
  s.cash = Math.max(s.cash, 250000);
  s.rules = { ...(s.rules || {}), festivals: true };
  initCareer(s);
  return s;
}

function marketingFilm(s, extra = {}) {
  const f = {
    id: ++s.seq,
    title: extra.title || "Festival Title",
    genre: extra.genre || "Drama",
    stage: extra.stage || "Marketing",
    budget: extra.budget ?? 1800,
    quality: extra.quality ?? 88,
    script: 80,
    series: false,
    founderRoles: extra.roles || ["Producer", "Director", "Writer"],
    writer: "PLAYER",
    cast: extra.cast || ["PLAYER", s.people.find((p) => p.role === "Actor")?.id].filter((x) => x != null),
    reviews: [],
    history: extra.history || [],
    contracts: [],
    weekly: extra.weekly || [],
    cost: extra.cost ?? 1800,
    revenue: extra.revenue ?? 0,
    buzz: extra.buzz ?? 20,
    awareness: 20,
    chemistry: 0,
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    ads: extra.ads ?? 200,
    spots: [],
    deals: [],
    offers: [],
    brands: [],
    crew: extra.crew || [],
    ...extra,
  };
  s.films.push(f);
  return f;
}

function submitBeforeSundance(s, film) {
  const fest = festivals.findIndex((row) => row[0] === "Sundance Film Festival");
  assert.ok(fest >= 0);
  return command(s, "submit", { id: film.id, fest });
}

function runSundance(s) {
  const target = s.week + ((3 - (s.week % 52) + 52) % 52 || 52);
  return command(s, "advance", { weeks: Math.max(1, target - s.week) });
}

function sellIndieFilm(seed, title) {
  let s = indieStudio({}, seed);
  const film = marketingFilm(s, { title, quality: 88, budget: 1800, cost: 1800 });
  s = submitBeforeSundance(s, film);
  s = runSundance(s);
  const open = s.films.find((f) => f.id === film.id);
  const bid = open.indieAuction.bids[0];
  s = command(s, "indieAuctionAccept", { id: film.id, company: bid.company, deal: "upfront" });
  return { s, filmId: film.id, buyer: bid.studio };
}

function releaseSoldFilm(s, filmId) {
  const sold = s.films.find((f) => f.id === filmId);
  return command(s, "advance", { weeks: Math.max(1, (sold.buyerReleaseWeek ?? s.week) - s.week + 1) });
}

function strayLegacyBooking(s, film, extra = {}) {
  initDistribution(s);
  const booking = {
    id: s.distribution.nextBookingId++,
    filmId: film.id,
    agreementId: null,
    entityId: null,
    releaseWeek: film.release ?? film.buyerReleaseWeek ?? s.week,
    theaters: 500,
    screens: 3000,
    territories: { domestic: true, international: true },
    status: extra.status || "Booked",
    legacy: true,
    worldwideScreens: 3000,
    domesticScreens: 1350,
    internationalScreens: 1650,
    ...extra,
  };
  s.distribution.bookings.push(booking);
  film.legacyDistribution = true;
  return booking;
}

function selfHtml(s) {
  setSelectedAgreement(null);
  setDistributionTab("self");
  return distributionPanel(s, helpers);
}

test("new save with a sold festival film creates no self-distribution booking", () => {
  let { s, filmId, buyer } = sellIndieFilm(91, "Unlocked");
  s = releaseSoldFilm(s, filmId);
  const sold = s.films.find((f) => f.id === filmId);
  assert.equal(sold.stage, "Sold");
  assert.equal(sold.indieSale.buyer, buyer);
  assert.ok(sold.release != null, "buyer release stamps a release week on the sold film");
  initDistribution(s);
  assert.equal(
    (s.distribution.bookings || []).some((b) => b.filmId === filmId),
    false,
    "sold festival films must not receive a studio booking",
  );
  assert.equal(listSelfDistributionBookings(s).some((b) => b.filmId === filmId), false);
  const html = selfHtml(s);
  assert.doesNotMatch(html, /Unlocked/);
  assert.match(html, /Films released:0/);
  assert.match(html, /Open bookings:0/);
  const calendar = listCalendarEntries(s).find((row) => row.title === "Unlocked");
  assert.ok(calendar, "sold film still appears on the release schedule");
  assert.equal(calendar.partner, buyer);
  assert.equal(calendar.studio, buyer);
  const detail = soldIndieFilmDetailHtml(s, sold, helpers, { tab: "distribution" });
  assert.match(detail, new RegExp(buyer));
  assert.doesNotMatch(detail, /Existing arrangement/);
});

test("old save with stray legacy bookings for sold films is cleaned on load", () => {
  let { s, filmId, buyer } = sellIndieFilm(77, "CLIPPING");
  s = releaseSoldFilm(s, filmId);
  const sold = s.films.find((f) => f.id === filmId);
  sold.dom = 12000;
  sold.int = 8000;
  strayLegacyBooking(s, sold);
  const selfFilm = marketingFilm(s, {
    title: "Harbor Lights",
    stage: "Library",
    strategy: "Wide",
    release: 4,
    actualRelease: 4,
    weekly: [{ dom: 450, int: 550, total: 1000, change: 0 }],
    dom: 450,
    int: 550,
    revenue: 450,
    cost: 2000,
  });
  const partnerFilm = marketingFilm(s, {
    title: "Partner Wide",
    stage: "Scheduled",
    strategy: "Wide",
    release: s.week + 8,
  });
  s = command(s, "distNegotiate", {
    kind: "third-party",
    distributor: "universal-pictures",
    guaranteedFilms: 1,
    studioShare: 40,
    exhibitorShare: 50,
    distributionFee: 10,
    domestic: true,
    international: true,
  });
  const agreement = (s.distribution.agreements || []).at(-1);
  partnerFilm.distributionAgreementId = agreement.id;
  agreement.filmIds = [...(agreement.filmIds || []), partnerFilm.id];
  s.distribution.bookings.push({
    id: s.distribution.nextBookingId++,
    filmId: partnerFilm.id,
    agreementId: agreement.id,
    entityId: null,
    releaseWeek: partnerFilm.release,
    theaters: 800,
    screens: 4000,
    status: "Booked",
    legacy: false,
  });
  const genuineSelf = marketingFilm(s, {
    title: "Self Wide",
    stage: "Scheduled",
    strategy: "Wide",
    release: s.week + 6,
    preferSelfDistribution: true,
    legacyDistribution: false,
  });
  s.distribution.bookings.push({
    id: s.distribution.nextBookingId++,
    filmId: genuineSelf.id,
    agreementId: null,
    entityId: null,
    releaseWeek: genuineSelf.release,
    theaters: 40,
    screens: 80,
    status: "Booked",
    legacy: false,
  });

  const reachBeforeCleanup = selfDistributionReach(s);
  const migrated = migrate(s);
  const cleanedSold = migrated.films.find((f) => f.id === filmId);
  assert.equal(
    (migrated.distribution.bookings || []).some((b) => b.filmId === filmId),
    false,
    "stray legacy booking for the sold film is removed",
  );
  assert.equal(listSelfDistributionBookings(migrated).some((b) => b.filmId === filmId), false);
  assert.ok(
    migrated.distribution.bookings.some((b) => b.filmId === selfFilm.id && b.legacy && b.agreementId == null),
    "legacy self-distributed library film keeps its booking",
  );
  assert.ok(
    migrated.distribution.bookings.some((b) => b.filmId === partnerFilm.id && b.agreementId === agreement.id),
    "partner booking stays attached",
  );
  assert.ok(
    migrated.distribution.bookings.some((b) => b.filmId === genuineSelf.id && b.legacy === false && b.agreementId == null),
    "genuine self-distribution booking stays in place",
  );
  const html = selfHtml(migrated);
  assert.doesNotMatch(html, /CLIPPING/);
  assert.match(html, /Harbor Lights/);
  assert.match(html, /Self Wide/);
  assert.doesNotMatch(html, /Existing arrangement[\s\S]*CLIPPING|CLIPPING[\s\S]*Existing arrangement/);
  const selfBookings = listSelfDistributionBookings(migrated);
  const releasedSelf = [...new Map(
    selfBookings
      .map((b) => migrated.films.find((f) => f.id === b.filmId))
      .filter((f) => f && (["In theaters", "Library", "Streaming"].includes(f.stage) || f.actualRelease != null))
      .map((f) => [f.id, f]),
  ).values()];
  assert.equal(releasedSelf.some((f) => f.id === filmId), false);
  assert.ok(releasedSelf.some((f) => f.id === selfFilm.id));
  const gross = releasedSelf.reduce((n, f) => n + (f.dom || 0) + (f.int || 0), 0);
  assert.equal(gross, 1000);
  assert.ok(selfDistributionReach(migrated).worldwideScreens <= reachBeforeCleanup.worldwideScreens);
  const calendar = listCalendarEntries(migrated).find((row) => row.title === "CLIPPING");
  assert.equal(calendar.partner, cleanedSold.indieSale.buyer);
  assert.equal(calendar.partner, buyer);
  const summary = distributionSummary(migrated);
  assert.equal(
    migrated.distribution.bookings.filter((b) => b.filmId === filmId).length,
    0,
  );
  assert.ok(summary.bookings >= 1);
});

test("genuine self-distributed and legacy partner films stay unchanged", () => {
  let s = indieStudio({}, 55);
  const legacy = marketingFilm(s, {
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
  const kept = migrated.films.find((f) => f.id === legacy.id);
  assert.equal(kept.legacyDistribution, true);
  const legacyBooking = migrated.distribution.bookings.find((b) => b.filmId === legacy.id);
  assert.ok(legacyBooking?.legacy);
  assert.equal(legacyBooking.agreementId, null);
  assert.equal(listSelfDistributionBookings(migrated).some((b) => b.filmId === legacy.id), true);

  const live = marketingFilm(migrated, { title: "Opening Scale", stage: "Marketing", strategy: "Wide" });
  let next = command(migrated, "market", {
    id: live.id,
    wait: 8,
    strategy: "Wide",
    ads: 400,
    agreementId: "self",
  });
  const selfBooking = next.distribution.bookings.find((b) => b.filmId === live.id);
  assert.ok(selfBooking);
  assert.equal(selfBooking.agreementId, null);
  assert.equal(selfBooking.legacy, false);
  assert.equal(listSelfDistributionBookings(next).some((b) => b.filmId === live.id), true);

  next = command(next, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "regal",
    guaranteedFilms: 2,
    optionalFilms: 1,
    studioShare: 45,
    exhibitorShare: 55,
    domestic: true,
    international: true,
  });
  const partnerTitle = marketingFilm(next, { title: "Chain Release", stage: "Marketing", strategy: "Wide" });
  const agreement = (next.distribution.agreements || []).find((a) => a.kind === "exhibition");
  next = command(next, "market", {
    id: partnerTitle.id,
    wait: 12,
    strategy: "Wide",
    ads: 500,
    agreementId: agreement.id,
  });
  const partnerBooking = next.distribution.bookings.find((b) => b.filmId === partnerTitle.id);
  assert.equal(partnerBooking.agreementId, agreement.id);
  assert.equal(listSelfDistributionBookings(next).some((b) => b.filmId === partnerTitle.id), false);

  const again = migrateDistribution(next);
  assert.ok(again.distribution.bookings.some((b) => b.filmId === legacy.id && b.legacy));
  assert.ok(again.distribution.bookings.some((b) => b.filmId === live.id && b.legacy === false));
  assert.ok(again.distribution.bookings.some((b) => b.filmId === partnerTitle.id && b.agreementId === agreement.id));
  const html = selfHtml(again);
  assert.match(html, /Archive Title/);
  assert.match(html, /Opening Scale/);
  assert.doesNotMatch(html, /Chain Release/);
});

test("listSelfDistributionBookings ignores sold films even if a stray booking is still present", () => {
  let { s, filmId } = sellIndieFilm(63, "NGU: Never Give Up");
  s = releaseSoldFilm(s, filmId);
  const sold = s.films.find((f) => f.id === filmId);
  strayLegacyBooking(s, sold);
  const leaked = (s.distribution.bookings || []).filter((b) => b.filmId === filmId);
  assert.equal(leaked.length, 1);
  const listed = listSelfDistributionBookings(s);
  assert.equal(listed.some((b) => b.filmId === filmId), false);
  assert.equal(
    (s.distribution.bookings || []).some((b) => b.filmId === filmId),
    false,
    "initDistribution removes the stray sold-film booking",
  );
});
