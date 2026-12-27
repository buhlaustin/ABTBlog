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
  renewAgreement,
  renewalDecision,
  migrateDistribution,
} from "../work/studio-empire/distribution.js";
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

test("activating a distribution option opens a slot, extends the term, and records history", () => {
  let s = career();
  const a = signOptionDeal(s);
  assert.equal(a.slots.filter((slot) => slot.status === "option-locked").length, 2);
  const before = a.endWeek;
  const state = optionActivationState(s, a);
  assert.equal(state.ok, true);
  s = command(s, "distActivateOption", { id: a.id, weeks: a.id });
  const updated = getAgreement(s, a.id);
  assert.equal(updated.slots.filter((slot) => slot.status === "option-locked").length, 1);
  assert.equal(updated.slots.filter((slot) => slot.status === "option-open").length, 1);
  assert.equal(updated.optionsExercised, 1);
  assert.equal(updated.endWeek, before + 52);
  assert.match(updated.history.at(-1).text, /Activated option picture/);
  assert.match(updated.lastActionFeedback, /Option activated/);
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
  assert.match(optionActivationState(s, getAgreement(s, used.id)).reason, /already been used/i);
});

test("renewing from the click payload uses the offer term, updates commitments, and survives old saves", () => {
  let s = career();
  const a = signOptionDeal(s, { optionFilms: 1, guaranteedFilms: 1 });
  recordHits(s, a, 5);
  a.status = "Fulfilled";
  const beforeShare = a.terms.studioShare;
  const beforeEnd = a.endWeek;
  const decision = renewalDecision(s, a);
  assert.equal(decision.ok, true);
  s = command(s, "distRenew", { id: String(a.id), action: "distRenew", weeks: String(a.id) });
  const renewed = getAgreement(s, a.id);
  assert.equal(renewed.status, "Active");
  assert.ok(renewed.endWeek >= beforeEnd + 104);
  assert.ok(renewed.terms.studioShare > beforeShare);
  assert.ok(renewed.slots.some((slot) => slot.kind === "guaranteed" && !slot.filmId && slot.status === "guaranteed"));
  assert.equal(renewed.lastRenewal.accepted, true);
  assert.match(renewed.lastActionFeedback, /renewed/i);

  const legacy = career();
  const old = signOptionDeal(legacy);
  delete old.history;
  old.status = "Expired";
  const migrated = migrate(legacy);
  const loaded = getAgreement(migrated, old.id);
  assert.ok(Array.isArray(loaded.history));
  const after = command(migrated, "distRenew", { id: loaded.id, weeks: loaded.id });
  assert.equal(getAgreement(after, loaded.id).status, "Active");
  migrateDistribution(after);
  assert.equal(getAgreement(after, loaded.id).status, "Active");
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
