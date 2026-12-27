import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate, festivals } from "../work/studio-empire/calendar.js";
import { founderFilmography, initCareer } from "../work/studio-empire/career.js";
import {
  attachFilmToAgreement,
  assignFilmDistribution,
  attachedAgreement,
  detachFilmFromAgreement,
  eligibleFilmsForDistribution,
  filmEligibleForDistributionAssignment,
  listAgreements,
} from "../work/studio-empire/distribution.js";
import {
  distributionPanel,
  filmDistributionAssignmentHtml,
  setDistributionTab,
  setSelectedAgreement,
} from "../work/studio-empire/distribution-ui.js";
import {
  FILM_DETAIL_TABS,
  soldIndieFilmDetailHtml,
} from "../work/studio-empire/film-detail-ui.js";
import { studioValuation } from "../work/studio-empire/production.js";
import { computeBalanceSheet } from "../work/studio-empire/corporate.js";
import { active } from "../work/studio-empire/engine.js";

function career(opts = {}, seed = 2016) {
  return create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 200000, level: 1, rivals: 0, ...opts },
    seed,
  );
}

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
    title: extra.title || "Opening Scale",
    genre: "Drama",
    stage: extra.stage || "Marketing",
    budget: 4000,
    ads: extra.ads ?? 500,
    quality: extra.quality ?? 70,
    script: 68,
    weekly: extra.weekly || [],
    history: [],
    contracts: [],
    brands: [],
    spots: [],
    deals: [],
    offers: [],
    cast: extra.cast || [],
    crew: extra.crew || [],
    reviews: [],
    founderRoles: extra.roles || ["Producer"],
    writer: extra.writer || "PLAYER",
    series: extra.series || false,
    dom: extra.dom || 0,
    int: extra.int || 0,
    cost: extra.cost || 0,
    revenue: 0,
    buzz: extra.buzz ?? 20,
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
  form: (a, b, l, id) => "<form data-action=\"" + a + "\" data-id=\"" + (id ?? "") + "\">" + b + l + "</form>",
  field: (l, k) => "<label>" + l + "<input name=\"" + k + "\"></label>",
  select: (l, k, opts) =>
    "<label>" +
    l +
    "<select name=\"" +
    k +
    "\">" +
    (opts || [])
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return "<option value=\"" + id + "\">" + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money: (n) => String(n),
  date: (state, week) => "W" + week,
  person: () => "Director",
  filmLink: (f) => f.title,
};

function signExhibition(s) {
  return command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "regal",
    guaranteedFilms: 2,
    optionalFilms: 2,
    studioShare: 45,
    exhibitorShare: 55,
    domestic: true,
    international: true,
  });
}

function overviewHtml(s) {
  setDistributionTab("overview");
  setSelectedAgreement(null);
  return distributionPanel(s, helpers);
}

function negotiateHtml(s) {
  setDistributionTab("negotiate");
  setSelectedAgreement(null);
  return distributionPanel(s, helpers);
}

function filmOptionVisible(html, film) {
  return html.includes(">" + film.title + " · ") || html.includes(">" + film.title + "<");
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
  return { s, filmId: film.id };
}

function assertSoldFilmBlocked(s, film, agreement) {
  assert.equal(filmEligibleForDistributionAssignment(s, film), false);
  assert.equal(
    eligibleFilmsForDistribution(s).some((row) => row.id === film.id),
    false,
  );
  assert.equal(filmDistributionAssignmentHtml(s, film, helpers), "");
  const overview = overviewHtml(s);
  const negotiate = negotiateHtml(s);
  assert.equal(filmOptionVisible(overview, film), false, film.title + " should stay out of overview attach options");
  assert.equal(filmOptionVisible(negotiate, film), false, film.title + " should stay out of negotiate attach options");
  assert.doesNotMatch(overview, /Save distribution assignment/);
  assert.throws(() => attachFilmToAgreement(s, agreement.id, film.id), /sold at the Indie Auction/);
  assert.throws(() => assignFilmDistribution(s, film.id, agreement.id), /sold at the Indie Auction/);
  assert.throws(() => assignFilmDistribution(s, film.id, "self"), /sold at the Indie Auction/);
  for (const [tab] of FILM_DETAIL_TABS) {
    const html = soldIndieFilmDetailHtml(s, film, helpers, { tab });
    assert.doesNotMatch(html, /Distribution assignment/);
    assert.doesNotMatch(html, /Save distribution assignment/);
    assert.doesNotMatch(html, /Return to Self-Distribution/);
    assert.doesNotMatch(html, /data-action="distAssign"/);
  }
}

test("Distribution Deals overview no longer lists a bulk film assignment panel", () => {
  let s = career();
  marketingFilm(s, { title: "Unreleased Feature" });
  s = signExhibition(s);
  const overview = overviewHtml(s);
  assert.match(overview, /Theatrical distribution/);
  assert.match(overview, /Current agreements/);
  assert.doesNotMatch(overview, /Film distribution assignments/);
  assert.doesNotMatch(overview, /No unreleased theatrical films need a distribution assignment/);
  assert.doesNotMatch(overview, /Unreleased Feature · distribution assignment/);
});

test("unreleased player-owned films can still be assigned and detached from the per-film form", () => {
  let s = career();
  s = signExhibition(s);
  const agreement = listAgreements(s)[0];
  const film = marketingFilm(s, { title: "Player Feature" });
  assert.equal(filmEligibleForDistributionAssignment(s, film), true);
  const html = filmDistributionAssignmentHtml(s, film, helpers);
  assert.match(html, /Save distribution assignment/);
  assert.match(html, /data-action="distAssign"/);
  assert.match(html, /Player Feature|Default Self-Distribution/);

  s = command(s, "distAssign", { filmId: film.id, agreementId: agreement.id });
  const assigned = s.films.find((row) => row.id === film.id);
  assert.equal(attachedAgreement(s, assigned).id, agreement.id);
  const assignedHtml = filmDistributionAssignmentHtml(s, assigned, helpers);
  assert.match(assignedHtml, /Return to Self-Distribution/);
  assert.match(assignedHtml, /Save distribution assignment/);

  s = command(s, "distDetach", { id: film.id, filmId: film.id });
  const detached = s.films.find((row) => row.id === film.id);
  assert.equal(attachedAgreement(s, detached), null);
  const detachedHtml = filmDistributionAssignmentHtml(s, detached, helpers);
  assert.match(detachedHtml, /Save distribution assignment/);
  assert.doesNotMatch(detachedHtml, /Return to Self-Distribution/);
  const again = detachFilmFromAgreement(s, film.id);
  assert.equal(again.agreement, null);
});

test("sold Indie Auction films stay out of distribution assignment before, during, and after the buyer release", () => {
  let { s, filmId } = sellIndieFilm(91, "Auction Title");
  s = signExhibition(s);
  const agreement = listAgreements(s)[0];
  let sold = s.films.find((f) => f.id === filmId);
  assert.equal(sold.stage, "Sold");
  assert.ok(sold.soldViaIndieAuction || sold.indieSale);
  assert.ok(sold.buyerReleaseWeek > s.week, "buyer release is still ahead");
  assertSoldFilmBlocked(s, sold, agreement);

  s = command(s, "advance", { weeks: Math.max(1, sold.buyerReleaseWeek - s.week) });
  sold = s.films.find((f) => f.id === filmId);
  const buyer = s.competition.find((x) => x.indieAuctionFilmId === filmId);
  assert.ok(buyer, "buyer competition film exists");
  assert.ok(s.week >= sold.buyerReleaseWeek, "buyer theatrical window has opened");
  assertSoldFilmBlocked(s, sold, agreement);

  let guard = 0;
  while (guard < 24) {
    const live = s.competition.find((x) => x.indieAuctionFilmId === filmId);
    sold = s.films.find((f) => f.id === filmId);
    if (sold.buyerRunComplete || (live && live.stage === "Library") || (live?.weekly?.length >= 8)) break;
    s = command(s, "advance", { weeks: 1 });
    guard++;
  }
  sold = s.films.find((f) => f.id === filmId);
  assert.ok(
    sold.buyerRunComplete || s.week > sold.buyerReleaseWeek,
    "buyer theatrical run has progressed past opening",
  );
  assertSoldFilmBlocked(s, sold, agreement);
});

test("sold Indie Auction films contribute $0 to WIP valuation and are not active studio productions", () => {
  let { s, filmId } = sellIndieFilm(77, "Sold WIP Title");
  const sold = s.films.find((f) => f.id === filmId);
  sold.cost = 1800;
  sold.revenue = 0;
  const valuation = studioValuation(s);
  const sheet = computeBalanceSheet(s);
  assert.equal(sold.stage, "Sold");
  assert.equal(active(sold), false);
  assert.equal(
    (s.films || []).filter((f) => active(f)).some((f) => f.id === filmId),
    false,
  );
  const wipWithoutSold = studioValuation({
    ...s,
    films: (s.films || []).filter((f) => f.id !== filmId),
  }).wip;
  assert.equal(valuation.wip, wipWithoutSold);
  assert.equal(sheet.assets.wip, valuation.wip);
  const filmography = founderFilmography(s, { role: "All", includeUnreleased: true }).find((x) => x.id === filmId);
  assert.ok(filmography, "sold films stay in Personal Filmography");
  assert.equal(filmography.soldTo, sold.indieSale.buyer);
});

test("already released, series, and original titles cannot take a theatrical distribution assignment", () => {
  let s = career();
  s = signExhibition(s);
  const agreement = listAgreements(s)[0];
  const released = marketingFilm(s, {
    title: "Already Opened",
    stage: "In theaters",
    release: s.week,
    released: true,
  });
  const pastRelease = marketingFilm(s, {
    title: "Past Release Week",
    stage: "Scheduled",
    release: s.week,
  });
  const series = marketingFilm(s, { title: "Weekly Series", series: true });
  const original = marketingFilm(s, { title: "Platform Original", original: true });

  for (const film of [released, pastRelease, series, original]) {
    assert.equal(filmEligibleForDistributionAssignment(s, film), false, film.title);
    assert.equal(filmDistributionAssignmentHtml(s, film, helpers), "");
    assert.equal(filmOptionVisible(overviewHtml(s), film), false, film.title);
    assert.equal(filmOptionVisible(negotiateHtml(s), film), false, film.title);
    assert.throws(() => attachFilmToAgreement(s, agreement.id, film.id));
    assert.throws(() => assignFilmDistribution(s, film.id, agreement.id));
  }
});
