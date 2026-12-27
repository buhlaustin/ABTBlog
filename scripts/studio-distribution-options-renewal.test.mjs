import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { money } from "../work/studio-empire/currency.js";
import {
  listAgreements,
  getAgreement,
  createAgreement,
  parseAgreementSpec,
  attachFilmToAgreement,
  optionActivationState,
  exerciseAgreementOption,
  renewalDecision,
  migrateDistribution,
  completeTheatricalRun,
  settleTheatricalWeek,
  maybeFulfillAgreement,
  drawDistributionCredit,
  theatricalStudioShare,
} from "../work/studio-empire/distribution.js";
import { agreementPerformance } from "../work/studio-empire/distribution-economics.js";
import {
  distributionPanel,
  sandboxDistributionBuilder,
  setDistributionTab,
  setSelectedAgreement,
  currentAgreementDateDefaults,
} from "../work/studio-empire/distribution-ui.js";
import { simDate } from "../work/studio-empire/history.js";

function career(opts = {}, seed = 2016) {
  return create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 80000, level: 1, ...opts },
    seed,
  );
}

function sandbox(opts = {}, seed = 722) {
  return create(
    {
      studio: "Novux Studios",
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
  field: (l, k, v = "") => "<label>" + l + "<input name=\"" + k + "\" value=\"" + v + "\"></label>",
  select: (l, k, opts, selected) =>
    "<label>" +
    l +
    "<select name=\"" +
    k +
    "\">" +
    opts
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return "<option value=\"" + id + "\"" + (String(id) === String(selected) ? " selected" : "") + ">" + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money,
};

function signOptionDeal(s, extra = {}) {
  const spec = parseAgreementSpec(s, {
    kind: "exhibition",
    exhibitor: "regal",
    guaranteedFilms: 1,
    optionFilms: 2,
    optionalFilms: 1,
    studioShare: 52,
    exhibitorShare: 48,
    domestic: true,
    international: false,
    ...extra,
  });
  return createAgreement(s, spec, () => {}, { sign: true });
}

function recordHits(s, a, count) {
  for (let i = 0; i < count; i++) {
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
    const slot = a.slots[i] || a.slots[0];
    if (slot) {
      slot.filmId = film.id;
      slot.status = "fulfilled";
    }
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
}

test("activating a distribution option opens a slot within the existing term and records history", () => {
  let s = career();
  const a = signOptionDeal(s);
  assert.equal(a.slots.filter((slot) => slot.status === "option-locked").length, 2);
  const before = a.endWeek;
  const state = optionActivationState(s, a);
  assert.equal(state.ok, true);
  assert.match(state.reason, /current term/i);
  assert.doesNotMatch(state.reason, /extend/i);
  s = command(s, "distActivateOption", { id: a.id, weeks: a.id });
  const updated = getAgreement(s, a.id);
  assert.equal(updated.slots.filter((slot) => slot.status === "option-locked").length, 1);
  assert.equal(updated.slots.filter((slot) => slot.status === "option-open").length, 1);
  assert.equal(updated.optionsExercised, 1);
  assert.equal(updated.endWeek, before);
  assert.match(updated.history.at(-1).text, /Activated option picture/);
  assert.doesNotMatch(updated.history.at(-1).text, /runs through|extend/i);
  assert.match(updated.lastActionFeedback, /Option activated/);
  assert.doesNotMatch(updated.lastActionFeedback, /runs through|extend/i);
  const film = marketingFilm(s, { title: "Option Picture" });
  attachFilmToAgreement(s, updated.id, film.id);
  const attached = getAgreement(s, updated.id);
  assert.ok(attached.slots.some((slot) => slot.filmId === film.id && slot.kind === "guaranteed"));
});

test("option activation explains why it is unavailable and refuses ineligible agreements", () => {
  const s = career();
  const none = signOptionDeal(s, { optionFilms: 0, optionalFilms: 0 });
  assert.equal(optionActivationState(s, none).ok, false);
  assert.match(optionActivationState(s, none).reason, /no option pictures/i);
  assert.throws(() => exerciseAgreementOption(s, none.id, () => {}), /no option pictures/i);

  const ended = signOptionDeal(s);
  ended.status = "Terminated";
  assert.match(optionActivationState(s, ended).reason, /ended/i);

  const expired = signOptionDeal(s);
  expired.status = "Expired";
  expired.endWeek = s.week - 1;
  assert.match(optionActivationState(s, expired).reason, /expired/i);

  const used = signOptionDeal(s, { optionFilms: 1 });
  exerciseAgreementOption(s, used.id, () => {});
  const film = marketingFilm(s, { title: "Uses the option" });
  used.slots.find((slot) => slot.kind === "guaranteed").filmId = marketingFilm(s, { title: "Guaranteed" }).id;
  attachFilmToAgreement(s, used.id, film.id);
  const usedAfter = getAgreement(s, used.id);
  assert.equal(optionActivationState(s, usedAfter).ok, false);
  assert.match(optionActivationState(s, usedAfter).reason, /already been used|fulfilled/i);
});

test("renewing from the click payload opens negotiation with improved terms and archives the prior deal", () => {
  let s = career();
  const a = signOptionDeal(s, { optionFilms: 1, guaranteedFilms: 1 });
  recordHits(s, a, 5);
  a.status = "Fulfilled";
  const beforeShare = a.terms.studioShare;
  const beforeEnd = a.endWeek;
  const decision = renewalDecision(s, a);
  assert.equal(decision.ok, true);
  s = command(s, "distRenew", { id: String(a.id), action: "distRenew", weeks: String(a.id) });
  const prior = getAgreement(s, a.id);
  assert.equal(prior.status, "Fulfilled");
  assert.equal(prior.endWeek, beforeEnd);
  assert.equal(prior.terms.studioShare, beforeShare);
  assert.ok(s.distribution.pendingRenewal);
  assert.equal(s.distribution.pendingRenewal.agreementId, a.id);
  assert.match(s.distribution.pendingRenewal.banner, /Renewing .+ partner is open to/i);
  assert.ok(s.distribution.pendingRenewal.studioShare > Math.round(beforeShare * 100));
  setDistributionTab("negotiate");
  const negotiate = distributionPanel(s, helpers);
  assert.match(negotiate, /Renewing /);
  assert.match(negotiate, /partner is open to/);
  assert.match(negotiate, /name="renewedFromId"/);
  assert.match(negotiate, /chain_regal"[^>]*checked|checked[^>]*chain_regal/);
  assert.match(negotiate, /Sign renewal/);

  s = command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "regal",
    renewedFromId: a.id,
    guaranteedFilms: 1,
    optionFilms: 1,
    studioShare: s.distribution.pendingRenewal.studioShare,
    exhibitorShare: s.distribution.pendingRenewal.exhibitorShare,
    domestic: true,
    international: false,
  });
  const archived = getAgreement(s, a.id);
  const next = listAgreements(s).find((row) => row.id !== a.id);
  assert.equal(archived.status, "Fulfilled");
  assert.equal(archived.renewedToId, next.id);
  assert.equal(next.renewedFromId, archived.id);
  assert.equal(next.status, "Active");
  assert.equal(s.distribution.pendingRenewal, null);
  assert.ok(next.terms.studioShare > beforeShare);
  const carried = agreementPerformance(s, next);
  assert.ok(carried.filmsDelivered >= 5);
  assert.ok(carried.aggregateGross >= 250000);

  const legacy = career();
  const old = signOptionDeal(legacy);
  delete old.history;
  old.status = "Expired";
  const migrated = migrate(legacy);
  const loaded = getAgreement(migrated, old.id);
  assert.ok(Array.isArray(loaded.history));
  const after = command(migrated, "distRenew", { id: loaded.id, weeks: loaded.id });
  assert.equal(getAgreement(after, loaded.id).status, "Expired");
  assert.ok(after.distribution.pendingRenewal);
  migrateDistribution(after);
  assert.equal(getAgreement(after, loaded.id).status, "Expired");
});

test("a weak partnership can decline renewal with recorded feedback", () => {
  const s = career();
  const a = signOptionDeal(s, { guaranteedFilms: 2, optionFilms: 0 });
  for (let i = 0; i < 2; i++) {
    const film = marketingFilm(s, {
      title: "Flop " + (i + 1),
      stage: "Library",
      budget: 20000,
      ads: 50,
      dom: 800,
      int: 400,
      actualRelease: 40 + i,
    });
    a.filmIds.push(film.id);
    film.distributionAgreementId = a.id;
    a.slots[i].filmId = film.id;
    a.slots[i].status = "fulfilled";
    a.fulfillment.push({ filmId: film.id, title: film.title, week: 50 + i, worldwide: 1200, domestic: 800, released: true });
  }
  a.endWeek = s.week + 4;
  a.terms.marketingMinimum = 5000;
  const decision = renewalDecision(s, a);
  assert.equal(decision.ok, false);
  assert.match(decision.reason, /declined/i);
  const before = a.endWeek;
  const next = command(s, "distRenew", { id: a.id });
  const declined = getAgreement(next, a.id);
  assert.equal(declined.endWeek, before);
  assert.equal(declined.lastRenewal.accepted, false);
  assert.match(declined.lastActionFeedback, /declined/i);
});

test("agreement list and detail render activate and renew controls with option status", () => {
  const s = career();
  const a = signOptionDeal(s);
  setDistributionTab("overview");
  setSelectedAgreement(null);
  const list = distributionPanel(s, helpers);
  assert.match(list, /data-action="distActivateOption"/);
  assert.match(list, /data-action="distRenew"/);
  assert.match(list, /Activate option/);
  assert.match(list, /Renew agreement/);

  setSelectedAgreement(a.id);
  const detail = distributionPanel(s, helpers);
  assert.match(detail, /Option pictures/);
  assert.match(detail, /Activate option/);
  assert.match(detail, /Renew agreement/);
  assert.match(detail, /Option locked/);
  assert.match(detail, /must be activated before use/);
  assert.match(detail, /current term/);
  assert.doesNotMatch(detail, /extends the agreement/);
  assert.match(detail, /agreement-kpis/);
  assert.match(detail, /commitment-grid/);
  assert.match(detail, /agreement-badge/);
  assert.doesNotMatch(detail, /agreement-kpi"><small>Formats<\/small>/);
  assert.match(detail, /commitment-card"><small>Formats<\/small>/);
  assert.match(detail, /Net studio share after the exhibitor split/);

  let next = command(s, "distActivateOption", { id: a.id });
  next = command(next, "distActivateOption", { id: a.id });
  setSelectedAgreement(a.id);
  const after = distributionPanel(next, helpers);
  assert.match(after, /Option active/);
  assert.match(after, /already active|Attach a film/i);
  setSelectedAgreement(null);
});

test("sandbox and negotiate forms default to the current month and year and show partner capacity", () => {
  let s = sandbox();
  s.week = 56;
  const now = simDate(s);
  assert.equal(now.year, 2017);
  assert.equal(now.month, 1);
  const dates = currentAgreementDateDefaults(s);
  assert.equal(dates.signedYear, 2017);
  assert.equal(dates.signedMonth, 1);
  assert.equal(dates.endYear, 2021);

  setDistributionTab("negotiate");
  const negotiate = distributionPanel(s, helpers);
  assert.match(negotiate, /data-partner-capacity/);
  assert.match(negotiate, /Select one or more cinema chains/);
  assert.match(negotiate, /Option pictures/);
  assert.match(negotiate, /Extra pictures without an option/);
  assert.match(negotiate, /Worldwide gross that opens options/);
  assert.match(negotiate, /Deal preview/);
  assert.doesNotMatch(negotiate, /Signed day/);
  assert.doesNotMatch(negotiate, />Option films</);
  assert.doesNotMatch(negotiate, />Optional films</);

  const builder = sandboxDistributionBuilder(s, helpers);
  assert.match(builder, /name="signedYear"[^>]*value="2017"|value="2017"[^>]*name="signedYear"/);
  assert.match(builder, /<option value="1" selected>January<\/option>/);
  assert.match(builder, /name="endYear"[^>]*value="2021"|value="2021"[^>]*name="endYear"/);
  assert.doesNotMatch(builder, /signedDay/);
  assert.doesNotMatch(builder, /Signed day/);
  assert.match(builder, /data-partner-capacity/);
  assert.match(builder, /Option pictures/);
  assert.match(builder, /Extra pictures without an option/);
  assert.match(builder, /\$50M/);
  assert.match(builder, /Partner capacity|Select one or more cinema chains/);
  setDistributionTab("overview");
});

function ledgerPay(s, _f, _type, amount) {
  s.cash += amount;
}

test("exhausting every usable picture slot fulfills the agreement early", () => {
  const s = career();
  const a = signOptionDeal(s, { guaranteedFilms: 1, optionFilms: 0, optionalFilms: 0 });
  const film = marketingFilm(s, { title: "Only Picture" });
  attachFilmToAgreement(s, a.id, film.id);
  const fulfilled = getAgreement(s, a.id);
  assert.equal(fulfilled.status, "Fulfilled");
  assert.match(fulfilled.history.at(-1).text, /fulfilled early/i);
  assert.ok(s.week <= fulfilled.endWeek);
});

test("unexercised options and unused extra pictures keep the agreement active", () => {
  const s = career();
  const a = signOptionDeal(s, { guaranteedFilms: 1, optionFilms: 2, optionalFilms: 1 });
  const film = marketingFilm(s, { title: "Guaranteed Picture", actualRelease: 8, dom: 12000, int: 8000 });
  attachFilmToAgreement(s, a.id, film.id);
  film.stage = "Library";
  completeTheatricalRun(s, film);
  const live = getAgreement(s, a.id);
  assert.equal(live.status, "Active");
  assert.equal(live.slots.filter((slot) => slot.status === "option-locked").length, 2);
  assert.equal(live.slots.filter((slot) => slot.kind === "optional" && !slot.filmId).length, 1);

  exerciseAgreementOption(s, live.id, () => {});
  const opened = getAgreement(s, live.id);
  assert.equal(opened.status, "Active");
  const optionFilm = marketingFilm(s, { title: "Option Picture", actualRelease: 12, dom: 9000, int: 4000 });
  attachFilmToAgreement(s, opened.id, optionFilm.id);
  optionFilm.stage = "Library";
  completeTheatricalRun(s, optionFilm);
  assert.equal(getAgreement(s, opened.id).status, "Active");
});

test("in-flight theatrical settlements continue after an agreement is fulfilled", () => {
  const s = career();
  const a = signOptionDeal(s, { guaranteedFilms: 1, optionFilms: 0, optionalFilms: 0, studioShare: 52, exhibitorShare: 48 });
  const film = marketingFilm(s, { title: "Still Playing" });
  attachFilmToAgreement(s, a.id, film.id);
  film.stage = "In theaters";
  const fulfilled = getAgreement(s, a.id);
  assert.equal(fulfilled.status, "Fulfilled");
  const share = theatricalStudioShare(s, film);
  assert.equal(share, 0.52);
  const before = (s.distribution.settlements || []).length;
  const receipts = [];
  settleTheatricalWeek(
    s,
    film,
    10000,
    ledgerPay,
    (_state, _film, _label, amount) => receipts.push(amount),
  );
  assert.equal(s.distribution.settlements.length, before + 1);
  assert.equal(s.distribution.settlements.at(-1).agreementId, fulfilled.id);
  assert.ok(receipts[0] > 0);
  film.stage = "Library";
  film.actualRelease = s.week;
  completeTheatricalRun(s, film);
  assert.equal(getAgreement(s, fulfilled.id).status, "Fulfilled");
  assert.equal(getAgreement(s, fulfilled.id).slots[0].status, "fulfilled");
});

test("early fulfillment leaves an open credit line available through the original term", () => {
  const s = career({ cash: 80000 });
  const spec = parseAgreementSpec(s, {
    kind: "exhibition",
    exhibitor: "regal",
    guaranteedFilms: 1,
    optionFilms: 0,
    optionalFilms: 0,
    studioShare: 52,
    exhibitorShare: 48,
    domestic: true,
    international: false,
    revolver: 2000,
    revolverYears: 5,
  });
  const a = createAgreement(s, spec, ledgerPay, { sign: true });
  const facility = s.distribution.facilities.find((row) => row.agreementId === a.id);
  assert.ok(facility);
  assert.equal(facility.status, "Open");
  const film = marketingFilm(s, { title: "Credit Picture" });
  attachFilmToAgreement(s, a.id, film.id);
  const fulfilled = getAgreement(s, a.id);
  assert.equal(fulfilled.status, "Fulfilled");
  assert.ok(s.week <= fulfilled.endWeek);
  const stillOpen = s.distribution.facilities.find((row) => row.id === facility.id);
  assert.equal(stillOpen.status, "Open");
  const cashBefore = s.cash;
  drawDistributionCredit(s, stillOpen.id, 250, ledgerPay);
  assert.equal(s.cash, cashBefore + 250);
  assert.equal(s.distribution.facilities.find((row) => row.id === facility.id).drawn, 250);
  setDistributionTab("credit");
  const credit = distributionPanel(s, helpers);
  assert.match(credit, /Draw/);
  assert.match(credit, /revolving credit/);
  setDistributionTab("overview");

  const stale = career();
  const staleDeal = signOptionDeal(stale, { guaranteedFilms: 1, optionFilms: 0, optionalFilms: 0 });
  staleDeal.slots[0].filmId = 99;
  staleDeal.slots[0].status = "fulfilled";
  staleDeal.status = "Active";
  migrateDistribution(stale);
  assert.equal(getAgreement(stale, staleDeal.id).status, "Fulfilled");
});

test("a declined renewal stays on the current agreement and does not open negotiation", () => {
  const s = career();
  const a = signOptionDeal(s, { guaranteedFilms: 2, optionFilms: 0 });
  for (let i = 0; i < 2; i++) {
    const film = marketingFilm(s, {
      title: "Flop " + (i + 1),
      stage: "Library",
      budget: 20000,
      ads: 50,
      dom: 800,
      int: 400,
      actualRelease: 40 + i,
    });
    a.filmIds.push(film.id);
    film.distributionAgreementId = a.id;
    a.slots[i].filmId = film.id;
    a.slots[i].status = "fulfilled";
    a.fulfillment.push({ filmId: film.id, title: film.title, week: 50 + i, worldwide: 1200, domestic: 800, released: true });
  }
  a.status = "Fulfilled";
  const next = command(s, "distRenew", { id: a.id });
  assert.equal(next.distribution.pendingRenewal, null);
  assert.match(getAgreement(next, a.id).lastActionFeedback, /declined/i);
  setDistributionTab("negotiate");
  const negotiate = distributionPanel(next, helpers);
  assert.doesNotMatch(negotiate, /Renewing /);
  assert.doesNotMatch(negotiate, /name="renewedFromId"/);
  setDistributionTab("overview");
});
