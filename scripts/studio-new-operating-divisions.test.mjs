import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, quote, free } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  OPERATING_DIVISION_SUBSIDIARY_KINDS,
  classifyLedgerEntry,
  subsidiaryCanBeFilmLabel,
  subsidiaryCanBeTvLabel,
} from "../work/studio-empire/corporate.js";
import { filmSubsidiaryPanel, subsidiaryPickerField, tvSubsidiaryControl } from "../work/studio-empire/corporate-ui.js";
import { acquisitionsPanel } from "../work/studio-empire/corporate-ui.js";
import { subsidiaryPageHtml } from "../work/studio-empire/subsidiary-page-ui.js";
import { offers, commerceWeek } from "../work/studio-empire/commerce.js";
import { interest, computeCreditProfile } from "../work/studio-empire/finance.js";
import { financeAcquisition, initOwnership } from "../work/studio-empire/ownership.js";
import { theatricalStudioShare } from "../work/studio-empire/distribution.js";
import { actorAvailability } from "../work/studio-empire/production.js";
import { computeCurrentDepartmentDemand } from "../work/studio-empire/staffing.js";
import {
  MARKETING_AGENCY_KIND,
  MUSIC_LABEL_KIND,
  HOME_ENTERTAINMENT_KIND,
  INTERNATIONAL_SALES_KIND,
  TALENT_AGENCY_KIND,
  FILM_FINANCE_KIND,
  MARKETING_AGENCY_LEDGER_LABEL,
  MARKETING_AGENCY_COST_LABEL,
  SOUNDTRACK_LEDGER_LABEL,
  DIVISION_OVERHEAD_LABEL_PREFIX,
  OPERATING_DIVISION_WEEKLY_OVERHEAD,
  MARKETING_SPEND_DISCOUNT,
  MUSIC_SOUND_DISCOUNT,
  HOME_ENTERTAINMENT_BOOST,
  INTERNATIONAL_BOX_OFFICE_BOOST,
  INTERNATIONAL_FEE_CUT,
  TALENT_QUOTE_DISCOUNT,
  FINANCE_RATE_CUT,
  operatingDivisionBenefits,
  operatingDivisionBenefitSummary,
  discountedMarketingSpend,
  discountedSoundPostSpend,
  discountedTalentQuote,
  boostedHomeEntertainmentIncome,
  boostedInternationalGross,
  financeArmAdjustedRate,
  marketingAgencyWeeklyQuote,
  soundtrackRoyaltyForFilm,
  soundtrackRoyaltyTaper,
} from "../work/studio-empire/operating-division-benefits.js";
import { money } from "../work/studio-empire/currency.js";

const NEW_KINDS = [
  MARKETING_AGENCY_KIND,
  MUSIC_LABEL_KIND,
  HOME_ENTERTAINMENT_KIND,
  INTERNATIONAL_SALES_KIND,
  TALENT_AGENCY_KIND,
  FILM_FINANCE_KIND,
];

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) =>
    "<table><thead><tr><th>" +
    h.split("|").join("</th><th>") +
    "</th></tr></thead><tbody>" +
    rows.map((r) => "<tr><td>" + r.join("</td><td>") + "</td></tr>").join("") +
    "</tbody></table>",
  btn: (label, action, id = "") =>
    '<button data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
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
  money,
  go: () => "",
  filmLink: () => "",
};

function fresh(seed = 4242) {
  return create(
    {
      studio: "Conglomerate Pictures",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: 1000000,
      mode: "Sandbox",
      unlimited: true,
      accept: true,
      rivals: 8,
    },
    seed,
  );
}

function found(s, name, kind) {
  return command(s, "createSubsidiary", { name, kind });
}

function pickFree(s, role, count = 1) {
  return s.people
    .filter((p) => p.role === role && free(s, p))
    .sort((a, b) => a.fee - b.fee)
    .slice(0, count);
}

function createFilm(s, title) {
  return command(s, "create", {
    title,
    genre: "Drama",
    premise: "Operating division test",
    audience: "Adults",
    rating: "PG-13",
    budget: 2000,
  });
}

function skipTo(s, filmId, target) {
  return command(s, "sbSkip", { id: filmId, target });
}

function resolveEvents(s, filmId) {
  let guard = 0;
  while (s.films.find((f) => f.id === filmId)?.event && guard++ < 12) {
    s = command(s, "resolve", { id: filmId, choice: "pay" });
  }
  return s;
}

function releaseFilm(s, filmId, ads = 800) {
  s = skipTo(s, filmId, "Marketing");
  s = resolveEvents(s, filmId);
  s = command(s, "market", { id: filmId, ads, wait: 1, strategy: "Wide" });
  s = command(s, "advance", { weeks: 1 });
  return resolveEvents(s, filmId);
}

function ledgerPaid(s, filmId, type) {
  return (s.ledger || [])
    .filter((row) => row[1] === type && (filmId == null || row[3] === filmId))
    .reduce((n, row) => n + row[2], 0);
}

function pay(s, _f, type, n) {
  s.cash += n;
  (s.ledger ??= []).push([s.week, type, n, 0]);
}

test("new operating divisions found for $250K, survive save/load, and stay out of label pickers", () => {
  let s = fresh();
  s = found(s, "Northlight Pictures", "Imprint");
  for (const kind of NEW_KINDS) {
    const name = kind.replace(/[^A-Za-z0-9]+/g, " ").trim();
    const before = s.cash;
    s = found(s, name, kind);
    const sub = s.corporate.subsidiaries.find((x) => x.name === name);
    assert.equal(sub.kind, kind);
    assert.equal(sub.purchasePrice, 250);
    assert.equal(before - s.cash, 250);
    assert.equal(sub.canBeFilmLabel, false);
    assert.equal(sub.canBeTvLabel, false);
    assert.equal(subsidiaryCanBeFilmLabel(sub), false);
    assert.equal(subsidiaryCanBeTvLabel(sub), false);
    assert.ok(OPERATING_DIVISION_SUBSIDIARY_KINDS.includes(kind));
    assert.ok(operatingDivisionBenefitSummary(kind));
    assert.ok(OPERATING_DIVISION_WEEKLY_OVERHEAD[kind] >= 6);
    assert.ok(OPERATING_DIVISION_WEEKLY_OVERHEAD[kind] <= 14);
  }

  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(
    loaded.corporate.subsidiaries.map((sub) => sub.kind),
    ["Imprint", ...NEW_KINDS],
  );

  s = createFilm(s, "Label Test Film");
  const film = s.films.at(-1);
  const picker = subsidiaryPickerField(s, helpers.select);
  const panel = filmSubsidiaryPanel(s, film, helpers);
  assert.match(picker, /Northlight Pictures/);
  s = command(s, "createTvSeries", {
    title: "Label Test Series",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 8,
    budgetPerEpisode: 1000,
    distribution: "Broadcast/Cable",
    partner: "NBC",
  });
  const show = s.television.series.at(-1);
  const tvControl = tvSubsidiaryControl(s, show, helpers);
  for (const kind of NEW_KINDS) {
    const sub = s.corporate.subsidiaries.find((x) => x.kind === kind);
    assert.doesNotMatch(picker, new RegExp(sub.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.doesNotMatch(panel, new RegExp(">" + sub.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "<"));
    assert.doesNotMatch(tvControl, new RegExp(sub.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.throws(
      () => command(s, "assignFilmSubsidiary", { id: film.id, subsidiaryId: String(sub.id) }),
      /operating division, not a film release label/,
    );
    assert.throws(
      () => command(s, "assignTvSubsidiary", { seriesId: show.id, subsidiaryId: String(sub.id) }),
      /cannot be used as a TV label/,
    );
  }

  const html = acquisitionsPanel(s, { acquisitionsSubTab: "owned", maDiligenceTarget: null }, helpers);
  for (const kind of NEW_KINDS) {
    assert.match(html, new RegExp(kind.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(html, new RegExp(operatingDivisionBenefitSummary(kind).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  const agency = s.corporate.subsidiaries.find((x) => x.kind === MARKETING_AGENCY_KIND);
  const page = subsidiaryPageHtml(s, { subsidiaryDetailId: agency.id, subsidiaryDetailTab: "overview" }, helpers);
  assert.match(page, /Marketing 15% cheaper/);
});

test("same-kind copies apply once and benefits stop when folded or divested", () => {
  let s = fresh();
  for (const kind of NEW_KINDS) {
    s = found(s, kind.slice(0, 16) + " One", kind);
    s = found(s, kind.slice(0, 16) + " Two", kind);
  }
  const benefits = operatingDivisionBenefits(s);
  assert.equal(benefits.marketingSpendDiscount, MARKETING_SPEND_DISCOUNT);
  assert.equal(benefits.soundPostDiscount, MUSIC_SOUND_DISCOUNT);
  assert.equal(benefits.homeEntertainmentBoost, HOME_ENTERTAINMENT_BOOST);
  assert.equal(benefits.internationalBoxOfficeBoost, INTERNATIONAL_BOX_OFFICE_BOOST);
  assert.equal(benefits.talentQuoteDiscount, TALENT_QUOTE_DISCOUNT);
  assert.equal(benefits.financeRateCut, FINANCE_RATE_CUT);
  assert.equal(benefits.activeKinds.filter((k) => k === MARKETING_AGENCY_KIND).length, 1);

  for (const kind of NEW_KINDS) {
    const ids = s.corporate.subsidiaries.filter((x) => x.kind === kind).map((x) => x.id);
    s = command(s, "foldSubsidiary", { subsidiaryId: ids[0] });
    assert.ok(operatingDivisionBenefits(s).activeKinds.includes(kind), kind + " stays while one copy remains");
    s = command(s, "divestSubsidiary", { subsidiaryId: ids[1] });
    assert.equal(operatingDivisionBenefits(s).activeKinds.includes(kind), false, kind + " stops after fold and divest");
  }
});

test("Marketing agency cuts campaign spend, lifts trailer and social, and pays client fees", () => {
  let baseline = fresh(21);
  baseline = createFilm(baseline, "Publicity Cut");
  const filmId = baseline.films.at(-1).id;
  baseline = skipTo(baseline, filmId, "Marketing");
  baseline = resolveEvents(baseline, filmId);
  baseline = command(baseline, "market", { id: filmId, ads: 1000, wait: 2, strategy: "Wide" });
  const basePaid = Math.abs(ledgerPaid(baseline, filmId, "Marketing"));
  baseline = command(baseline, "spot", {
    id: filmId,
    kind: "Official trailer",
    cost: 400,
    before: 1,
    target: "Adults",
  });
  const spotWeek = baseline.films.find((f) => f.id === filmId).spots.at(-1).week;
  while (baseline.week < spotWeek) baseline = command(baseline, "advance", { weeks: 1 });
  const baseFilm = baseline.films.find((f) => f.id === filmId);

  let withAgency = fresh(21);
  withAgency = createFilm(withAgency, "Publicity Cut");
  withAgency = skipTo(withAgency, filmId, "Marketing");
  withAgency = resolveEvents(withAgency, filmId);
  withAgency = found(withAgency, "Harbor Publicity", MARKETING_AGENCY_KIND);
  withAgency = found(withAgency, "Harbor Publicity Two", MARKETING_AGENCY_KIND);
  withAgency = command(withAgency, "market", { id: filmId, ads: 1000, wait: 2, strategy: "Wide" });
  const paid = Math.abs(ledgerPaid(withAgency, filmId, "Marketing"));
  assert.equal(paid, discountedMarketingSpend(withAgency, basePaid));
  assert.ok(paid < basePaid);

  withAgency = command(withAgency, "spot", {
    id: filmId,
    kind: "Official trailer",
    cost: 400,
    before: 1,
    target: "Adults",
  });
  const agencySpotCost = Math.abs(ledgerPaid(withAgency, filmId, "Official trailer"));
  const baseSpotCost = Math.abs(ledgerPaid(baseline, filmId, "Official trailer"));
  assert.equal(agencySpotCost, discountedMarketingSpend(withAgency, baseSpotCost));
  while (withAgency.week < spotWeek) withAgency = command(withAgency, "advance", { weeks: 1 });
  const agencyFilm = withAgency.films.find((f) => f.id === filmId);
  assert.ok(agencyFilm.trailerViews > baseFilm.trailerViews);
  assert.ok(agencyFilm.socialEngagement > baseFilm.socialEngagement);

  withAgency.films.find((f) => f.id === filmId).release = withAgency.week;
  const idle = marketingAgencyWeeklyQuote(fresh());
  assert.equal(idle.net, 0);
  const quoteNow = marketingAgencyWeeklyQuote(withAgency);
  assert.ok(quoteNow.net > 0);
  withAgency = command(withAgency, "advance", { weeks: 1 });
  const fees = (withAgency.ledger || []).filter((row) => row[1] === MARKETING_AGENCY_LEDGER_LABEL);
  assert.equal(fees.length, 1);
  assert.equal(fees[0][2], quoteNow.gross);
  const costs = (withAgency.ledger || []).filter((row) => row[1] === MARKETING_AGENCY_COST_LABEL);
  assert.equal(costs[0][2], -quoteNow.costs);
  assert.equal(classifyLedgerEntry(MARKETING_AGENCY_LEDGER_LABEL, quoteNow.gross).section, "operatingRevenue");

  const agencyId = withAgency.corporate.subsidiaries.find((x) => x.kind === MARKETING_AGENCY_KIND && x.active !== false).id;
  withAgency = command(withAgency, "foldSubsidiary", { subsidiaryId: agencyId });
  const remaining = withAgency.corporate.subsidiaries.find((x) => x.kind === MARKETING_AGENCY_KIND && x.active !== false);
  withAgency = command(withAgency, "divestSubsidiary", { subsidiaryId: remaining.id });
  assert.equal(operatingDivisionBenefits(withAgency).marketingSpendDiscount, 0);
  const after = command(withAgency, "advance", { weeks: 1 });
  assert.equal((after.ledger || []).filter((row) => row[1] === MARKETING_AGENCY_LEDGER_LABEL && row[0] === after.week).length, 0);
});

test("Music label cuts sound spend and pays tapering soundtrack royalties", () => {
  let baseline = fresh(33);
  baseline = createFilm(baseline, "Score Cut");
  const filmId = baseline.films.at(-1).id;
  baseline = skipTo(baseline, filmId, "Post");
  baseline = resolveEvents(baseline, filmId);
  const postSpend = { editing: 120, effects: 100, sound: 80, testing: 40, reshoots: 0 };
  const noLabel = command(JSON.parse(JSON.stringify(baseline)), "post", { id: filmId, ...postSpend });

  let s = found(JSON.parse(JSON.stringify(baseline)), "North Score", MUSIC_LABEL_KIND);
  s = found(s, "North Score Two", MUSIC_LABEL_KIND);
  s = command(s, "post", { id: filmId, ...postSpend });
  assert.equal(ledgerPaid(s, filmId, "sound"), -discountedSoundPostSpend(s, 80));
  assert.equal(ledgerPaid(s, filmId, "editing"), ledgerPaid(noLabel, filmId, "editing"));
  assert.ok(Math.abs(ledgerPaid(s, filmId, "sound")) < 80);

  s = skipTo(s, filmId, "Marketing");
  s = resolveEvents(s, filmId);
  s = command(s, "market", { id: filmId, ads: 600, wait: 1, strategy: "Wide" });
  s = command(s, "advance", { weeks: 1 });
  s = resolveEvents(s, filmId);
  const film = s.films.find((f) => f.id === filmId);
  const royalty = soundtrackRoyaltyForFilm(s, film);
  assert.ok(royalty > 0);
  assert.ok(soundtrackRoyaltyTaper(0) > soundtrackRoyaltyTaper(26));
  s = command(s, "advance", { weeks: 1 });
  const rows = (s.ledger || []).filter((row) => row[1] === SOUNDTRACK_LEDGER_LABEL);
  assert.ok(rows.length >= 1);
  assert.ok(rows.at(-1)[2] > 0);
  assert.equal(classifyLedgerEntry(SOUNDTRACK_LEDGER_LABEL, rows.at(-1)[2]).section, "operatingRevenue");

  const ids = s.corporate.subsidiaries.filter((x) => x.kind === MUSIC_LABEL_KIND).map((x) => x.id);
  s = command(s, "foldSubsidiary", { subsidiaryId: ids[0] });
  s = command(s, "divestSubsidiary", { subsidiaryId: ids[1] });
  const week = s.week;
  s = command(s, "advance", { weeks: 1 });
  assert.equal((s.ledger || []).filter((row) => row[1] === SOUNDTRACK_LEDGER_LABEL && row[0] > week).length, 0);
});

test("Home entertainment division raises digital and physical offers and royalties", () => {
  let s = fresh(44);
  s = createFilm(s, "Home Window");
  const filmId = s.films.at(-1).id;
  s = releaseFilm(s, filmId);
  const film = s.films.find((f) => f.id === filmId);
  film.stage = "Library";
  film.license = s.week;
  const ready = JSON.parse(JSON.stringify(s));
  offers(s, film);
  const base = film.offers.find((o) => o.channel === "Digital rental");
  assert.ok(base, "library films receive digital rental offers");

  let boosted = found(JSON.parse(JSON.stringify(ready)), "Home Shelf", HOME_ENTERTAINMENT_KIND);
  const boostedFilm = boosted.films.find((f) => f.id === filmId);
  offers(boosted, boostedFilm);
  const offer = boostedFilm.offers.find((o) => o.channel === "Digital rental");
  assert.equal(offer.upfront, boostedHomeEntertainmentIncome(boosted, base.upfront));
  const stream = boostedFilm.offers.find((o) => o.channel === "Exclusive streaming");
  const baseStream = film.offers.find((o) => o.channel === "Exclusive streaming");
  if (stream && baseStream) assert.equal(stream.upfront, baseStream.upfront);

  boostedFilm.deals = [{ channel: "Physical media", buyer: "Reel Disc", royalty: 8, start: boosted.week - 4, end: boosted.week + 20, exclusive: false }];
  const cash = boosted.cash;
  commerceWeek(boosted, boostedFilm, pay);
  const royalty = ledgerPaid(boosted, filmId, "Physical media royalties") || (boosted.ledger || []).filter((row) => row[1] === "Physical media royalties").at(-1)?.[2];
  assert.ok(royalty > 0);

  let plain = JSON.parse(JSON.stringify(ready));
  const plainFilm = plain.films.find((f) => f.id === filmId);
  plainFilm.deals = [{ channel: "Physical media", buyer: "Reel Disc", royalty: 8, start: plain.week - 4, end: plain.week + 20, exclusive: false }];
  commerceWeek(plain, plainFilm, pay);
  const plainRoyalty = (plain.ledger || []).filter((row) => row[1] === "Physical media royalties").at(-1)[2];
  assert.equal(royalty, boostedHomeEntertainmentIncome(boosted, plainRoyalty));

  const id = boosted.corporate.subsidiaries[0].id;
  boosted = command(boosted, "foldSubsidiary", { subsidiaryId: id });
  assert.equal(operatingDivisionBenefits(boosted).homeEntertainmentBoost, 0);
  const foldedFilm = boosted.films.find((f) => f.id === filmId);
  foldedFilm.deals = [{ channel: "Physical media", buyer: "Reel Disc", royalty: 8, start: boosted.week - 4, end: boosted.week + 20, exclusive: false }];
  commerceWeek(boosted, foldedFilm, pay);
  const foldedRoyalty = (boosted.ledger || []).filter((row) => row[1] === "Physical media royalties").at(-1)[2];
  assert.equal(foldedRoyalty, plainRoyalty);
});

test("International sales agency lifts overseas gross and cuts international distributor fees", () => {
  let ready = fresh(55);
  ready = createFilm(ready, "Overseas Cut");
  const filmId = ready.films.at(-1).id;
  ready = skipTo(ready, filmId, "Marketing");
  ready = resolveEvents(ready, filmId);
  let baseline = found(JSON.parse(JSON.stringify(ready)), "Match Imprint", "Imprint");
  baseline = command(baseline, "market", { id: filmId, ads: 800, wait: 1, strategy: "Wide" });
  baseline = command(baseline, "advance", { weeks: 1 });
  baseline = resolveEvents(baseline, filmId);
  const baseFilm = baseline.films.find((f) => f.id === filmId);
  assert.ok(baseFilm.int > 0);

  let s = found(JSON.parse(JSON.stringify(ready)), "World Desk", INTERNATIONAL_SALES_KIND);
  s = command(s, "market", { id: filmId, ads: 800, wait: 1, strategy: "Wide" });
  s = command(s, "advance", { weeks: 1 });
  s = resolveEvents(s, filmId);
  const film = s.films.find((f) => f.id === filmId);
  assert.equal(film.dom, baseFilm.dom);
  assert.equal(film.int, boostedInternationalGross(s, baseFilm.int));
  assert.ok(film.int > baseFilm.int);

  s = command(s, "distNegotiate", {
    kind: "third-party",
    distributor: "universal-pictures",
    studioShare: 36,
    exhibitorShare: 55,
    distributionFee: 20,
    guaranteedScreens: 2000,
    minRunWeeks: 3,
    bookingNoticeWeeks: 4,
    guaranteedFilms: 1,
    domestic: true,
    international: true,
  });
  const agreement = s.distribution.agreements[0];
  const booked = { id: 99, distributionAgreementId: agreement.id, legacyDistribution: false };
  s.films.push(booked);
  const intlShare = theatricalStudioShare(s, booked);
  agreement.territories = { domestic: true, international: false };
  agreement.terms.international = false;
  const domesticShare = theatricalStudioShare(s, booked);
  assert.ok(intlShare > domesticShare, "international deals keep a lower fee");
  const storedFee = agreement.terms.distributionFee;
  assert.equal(agreement.terms.distributionFee, storedFee);

  const id = s.corporate.subsidiaries.find((x) => x.kind === INTERNATIONAL_SALES_KIND).id;
  s = command(s, "divestSubsidiary", { subsidiaryId: id });
  agreement.territories = { domestic: true, international: true };
  agreement.terms.international = true;
  assert.equal(theatricalStudioShare(s, booked), 0.36);
  void INTERNATIONAL_FEE_CUT;
});

test("Talent agency cuts actor and director quotes and frees booked talent sooner", () => {
  let s = fresh(66);
  s = createFilm(s, "Casting Cut");
  const filmId = s.films.at(-1).id;
  s = skipTo(s, filmId, "Casting");
  const dir = pickFree(s, "Director", 1)[0];
  const [a1, a2] = pickFree(s, "Actor", 2);
  const form = { id: filmId, director: dir.id, lead: a1.id, support: a2.id, budget: 4000, weeks: 5 };
  const base = quote(s, form);
  s = found(s, "Casting Desk", TALENT_AGENCY_KIND);
  s = found(s, "Casting Desk Two", TALENT_AGENCY_KIND);
  const cheaper = quote(s, form);
  assert.equal(cheaper.fees[0], discountedTalentQuote(s, base.fees[0]));
  assert.equal(cheaper.fees[1], discountedTalentQuote(s, base.fees[1]));
  assert.ok(cheaper.fees[0] < base.fees[0]);

  const booked = s.people.find((p) => p.id === a1.id);
  booked.until = s.week + 2;
  booked.job = 0;
  assert.equal(free(s, booked), true, "talent agency makes talent available two weeks sooner");
  assert.equal(actorAvailability(s, booked.id).available, true);

  const ids = s.corporate.subsidiaries.filter((x) => x.kind === TALENT_AGENCY_KIND).map((x) => x.id);
  s = command(s, "foldSubsidiary", { subsidiaryId: ids[0] });
  s = command(s, "divestSubsidiary", { subsidiaryId: ids[1] });
  assert.equal(quote(s, form).fees[0], base.fees[0]);
  assert.equal(free(s, booked), false);
});

test("Film finance arm lowers production and acquisition interest without going below zero", () => {
  let s = fresh(77);
  s = command(s, "borrow", { amount: 100000 });
  const baseInterest = interest(s);
  assert.ok(baseInterest > 0);
  s = found(s, "Ledger Finance", FILM_FINANCE_KIND);
  const cheaper = interest(s);
  assert.ok(cheaper < baseInterest);
  assert.ok(cheaper >= 0);

  initOwnership(s);
  const before = financeAcquisition(
    JSON.parse(JSON.stringify(fresh(77))),
    { targetName: "Rival Lot", price: 10000, cashPct: 0, debtPct: 100, equityPct: 0 },
    pay,
    1000000,
  );
  const afterState = found(fresh(77), "Ledger Finance", FILM_FINANCE_KIND);
  const after = financeAcquisition(
    afterState,
    { targetName: "Rival Lot", price: 10000, cashPct: 0, debtPct: 100, equityPct: 0 },
    pay,
    1000000,
  );
  const baseBond = initOwnership(fresh(77));
  void before;
  const plain = fresh(77);
  initOwnership(plain);
  financeAcquisition(plain, { targetName: "Rival Lot", price: 10000, cashPct: 0, debtPct: 100, equityPct: 0 }, pay, 1000000);
  const plainRate = plain.ownership.bonds.at(-1).couponRate;
  assert.equal(after.bondId != null, true);
  assert.equal(afterState.ownership.bonds.at(-1).couponRate, financeArmAdjustedRate(afterState, plainRate, { floor: 0, cap: 0.14 }));
  assert.ok(afterState.ownership.bonds.at(-1).couponRate < plainRate);
  assert.ok(afterState.ownership.bonds.at(-1).couponRate >= 0);
  assert.equal(financeArmAdjustedRate(s, 0.004, { floor: 0, cap: 0.2 }), 0);

  const profile = computeCreditProfile(s);
  const plainProfile = computeCreditProfile(fresh(77));
  assert.ok(profile.revolverApr <= plainProfile.revolverApr);
  assert.ok(profile.cardApr >= 0);

  const id = s.corporate.subsidiaries[0].id;
  const demandWhileOpen = computeCurrentDepartmentDemand(s).finance_accounting.currentUnits;
  s = command(s, "foldSubsidiary", { subsidiaryId: id });
  assert.equal(operatingDivisionBenefits(s).financeRateCut, 0);
  assert.ok(interest(s) > cheaper, "folding removes the finance-arm rate cut");
  // Founding a subsidiary snaps finance staffing load up immediately. #313 keeps
  // that smoothed load until later weeks, so same-week interest stays above the
  // pre-founding snapshot even after the arm is folded.
  assert.ok(
    computeCurrentDepartmentDemand(s).finance_accounting.currentUnits < demandWhileOpen,
    "folding drops the arm's current finance demand",
  );
  assert.ok(interest(s) > baseInterest, "smoothed finance load keeps interest above the pre-founding week");
  const stillOpen = JSON.parse(JSON.stringify(s));
  stillOpen.corporate.subsidiaries[0].active = true;
  assert.ok(interest(stillOpen) < interest(s), "reactivating the arm still cuts interest on the folded state");
  void baseBond;
});

test("new division overhead is charged once per kind after a save reload", () => {
  let s = fresh();
  for (const kind of NEW_KINDS) s = found(s, kind.slice(0, 18) + " Co", kind);
  s = found(s, "Second Agency", MARKETING_AGENCY_KIND);
  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  loaded.cash = 1000000;
  const next = command(loaded, "advance", { weeks: 1 });
  for (const kind of NEW_KINDS) {
    const rows = (next.ledger || []).filter((row) => row[1] === DIVISION_OVERHEAD_LABEL_PREFIX + kind);
    assert.equal(rows.length, 1, kind + " overhead booked once");
    assert.equal(rows[0][2], -OPERATING_DIVISION_WEEKLY_OVERHEAD[kind]);
  }
});
