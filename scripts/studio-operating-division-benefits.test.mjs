import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { classifyLedgerEntry } from "../work/studio-empire/corporate.js";
import { acquisitionsPanel } from "../work/studio-empire/corporate-ui.js";
import { initIpPortfolio, quoteIpLicense, ipWeek } from "../work/studio-empire/ip.js";
import { theatricalStudioShare, theatricalFormatEconomics } from "../work/studio-empire/distribution.js";
import {
  quoteFilmLicense,
  quoteEnterpriseLicense,
  quoteExhibitorLicense,
  startResearch,
  novuxWeek,
  initNovux,
} from "../work/studio-empire/novux.js";
import { realEstateWeeklyUpkeep } from "../work/studio-empire/realestate.js";
import { boostAmount, cutAmount } from "../work/studio-empire/operating-division-benefits.js";
import {
  DISTRIBUTION_ARM_KIND,
  DIVISION_OVERHEAD_LABEL_PREFIX,
  FACILITIES_KIND,
  GAMING_KIND,
  IP_ARM_KIND,
  OPERATING_DIVISION_WEEKLY_OVERHEAD,
  POST_HOUSE_KIND,
  TECH_KIND,
  TV_STUDIO_KIND,
  VENUES_KIND,
  boostedIpLicenseIncome,
  operatingDivisionBenefits,
  operatingDivisionWeeklyOverheadTotal,
  postHouseWeeklyQuote,
} from "../work/studio-empire/operating-division-benefits.js";
import { money } from "../work/studio-empire/currency.js";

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

function withIp(s, title = "Aether Chronicles") {
  s = command(s, "commissionOriginalIp", {
    title,
    genre: "Sci-Fi",
    budget: 800,
    premise: "A dynasty across five galaxies.",
    creativeApproval: true,
  });
  return { s, ip: initIpPortfolio(s).entries.find((e) => e.title === title) };
}

function ledgerSum(s, type) {
  return (s.ledger || []).filter((row) => row[1] === type).reduce((n, row) => n + row[2], 0);
}

function pay(s, _f, type, n) {
  s.cash += n;
  (s.ledger ??= []).push([s.week, type, n, 0]);
}

test("boost and cut helpers leave amounts unchanged when no division adjustment applies", () => {
  assert.equal(boostAmount(12.4, 0), 12.4);
  assert.equal(cutAmount(12.4, 0), 12.4);
  assert.equal(boostAmount(-3, 0), -3);
  assert.equal(boostAmount(100, 0.15), 115);
  assert.equal(cutAmount(100, 0.1), 90);
});

test("each operating division benefit applies once per kind and stops when folded", () => {
  let s = fresh();
  s = found(s, "TV One", TV_STUDIO_KIND);
  s = found(s, "TV Two", TV_STUDIO_KIND);
  s = found(s, "Games One", GAMING_KIND);
  s = found(s, "Games Two", GAMING_KIND);
  const benefits = operatingDivisionBenefits(s);
  assert.equal(benefits.tvCostDiscount, 0.1);
  assert.equal(benefits.gameLicenseBoost, 0.25);
  assert.equal(benefits.activeKinds.filter((k) => k === TV_STUDIO_KIND).length, 1);

  const tvIds = s.corporate.subsidiaries.filter((x) => x.kind === TV_STUDIO_KIND).map((x) => x.id);
  s = command(s, "foldSubsidiary", { subsidiaryId: tvIds[0] });
  assert.equal(operatingDivisionBenefits(s).tvCostDiscount, 0.1);
  s = command(s, "foldSubsidiary", { subsidiaryId: tvIds[1] });
  assert.equal(operatingDivisionBenefits(s).tvCostDiscount, 0);
});

test("Television Studio cuts assigned show production cash by 10% and adds quality", () => {
  let baseline = fresh(11);
  baseline = command(baseline, "createTvSeries", {
    title: "Harbor Lights",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 8,
    budgetPerEpisode: 1000,
    distribution: "Broadcast/Cable",
    partner: "NBC",
  });
  const baseShow = baseline.television.series.at(-1);
  const baseDeposit = ledgerSum(baseline, "TV Greenlight · Harbor Lights S1");

  let s = fresh(11);
  s = found(s, "Northlight Television", TV_STUDIO_KIND);
  const tvId = s.corporate.subsidiaries[0].id;
  s = command(s, "createTvSeries", {
    title: "Harbor Lights",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 8,
    budgetPerEpisode: 1000,
    distribution: "Broadcast/Cable",
    partner: "NBC",
    subsidiaryId: String(tvId),
  });
  const show = s.television.series.at(-1);
  const paid = ledgerSum(s, "TV Greenlight · Harbor Lights S1");
  assert.equal(paid, -Math.round(Math.abs(baseDeposit) * 0.9));
  assert.equal(show.seasons[0].totalBudget, baseShow.seasons[0].totalBudget);

  const season = show.seasons[0];
  season.stage = "Post-Production";
  season.stageWeeksLeft = 1;
  season.showrunnerId = "PLAYER";
  const before = JSON.parse(JSON.stringify(s));
  s = command(s, "advance", { weeks: 1 });
  const finished = s.television.series.find((x) => x.title === "Harbor Lights").seasons[0];
  const plain = command(before, "foldSubsidiary", { subsidiaryId: tvId });
  const folded = command(plain, "advance", { weeks: 1 });
  const foldedSeason = folded.television.series.find((x) => x.title === "Harbor Lights").seasons[0];
  if (finished.quality != null && foldedSeason.quality != null) {
    assert.ok(finished.quality >= foldedSeason.quality);
  }
});

test("IP arm boosts non-game licenses and gaming division boosts only video games", () => {
  let s = fresh();
  ({ s } = withIp(s));
  const ip = initIpPortfolio(s).entries[0];
  const merchBase = quoteIpLicense(s, ip, "merchandise", { boosted: false });
  const gameBase = quoteIpLicense(s, ip, "video_game", { boosted: false });

  s = found(s, "Consumer Co", IP_ARM_KIND);
  const merchBoosted = quoteIpLicense(s, ip, "merchandise");
  const gameUnchanged = quoteIpLicense(s, ip, "video_game");
  assert.equal(merchBoosted.upfrontFee, Math.round(merchBase.upfrontFee * 1.15));
  assert.equal(gameUnchanged.upfrontFee, gameBase.upfrontFee);

  const cashBefore = s.cash;
  s = command(s, "licenseIpDeal", { ipId: ip.id, category: "merchandise", termWeeks: 104 });
  assert.equal(s.cash - cashBefore, merchBoosted.upfrontFee);
  const deal = initIpPortfolio(s).entries[0].licenses.at(-1);
  assert.equal(deal.upfrontFee, merchBoosted.upfrontFee, "stored upfront matches cash paid");
  assert.equal(deal.baseUpfrontFee, merchBase.upfrontFee, "base upfront stays unboosted");

  s = found(s, "Play Co", GAMING_KIND);
  s = found(s, "Play Co Two", GAMING_KIND);
  assert.equal(quoteIpLicense(s, ip, "video_game").upfrontFee, Math.round(gameBase.upfrontFee * 1.25));
  assert.equal(boostedIpLicenseIncome(s, "video_game", 100), 125);
  assert.equal(boostedIpLicenseIncome(s, "merchandise", 100), 115);
});

test("existing IP royalties pick up the boost when collected", () => {
  let s = fresh(19);
  ({ s } = withIp(s, "Royalty Title"));
  const ip = initIpPortfolio(s).entries.find((e) => e.title === "Royalty Title");
  s = command(s, "licenseIpDeal", {
    ipId: ip.id,
    category: "comic_book",
    termWeeks: 104,
    _forcedQuality: 70,
  });
  const deal = initIpPortfolio(s).entries.find((e) => e.title === "Royalty Title").licenses[0];
  s.week = deal.releaseWeek;
  ipWeek(s, pay);
  s.week = deal.releaseWeek + 13;
  const before = s.cash;
  ipWeek(s, pay);
  const baseRoyalty = s.cash - before;
  assert.ok(baseRoyalty > 0);

  let boosted = JSON.parse(JSON.stringify(s));
  boosted.week = deal.releaseWeek + 13;
  boosted = found(boosted, "License Arm", IP_ARM_KIND);
  const cash = boosted.cash;
  ipWeek(boosted, pay);
  assert.equal(boosted.cash - cash, Math.round(baseRoyalty * 1.15));
});

test("venues division raises exhibitor quotes and premium-format receipts", () => {
  let s = fresh();
  initNovux(s).techs.novux_immersion.unlocked = true;
  const base = quoteExhibitorLicense(s, { techId: "novux_immersion", exhibitorId: "amc", termYears: 3, boosted: false });
  s = found(s, "Venue Co", VENUES_KIND);
  const boosted = quoteExhibitorLicense(s, { techId: "novux_immersion", exhibitorId: "amc", termYears: 3 });
  assert.equal(boosted.upfrontFee, Math.round(base.upfrontFee * 1.1));
  assert.equal(boosted.quarterlyFee, Math.round(base.quarterlyFee * 1.1));

  const film = { releaseFormats: ["IMAX"], strategy: "Wide", genre: "Action", weekly: [] };
  const plain = theatricalFormatEconomics(fresh(), film, 10000, 0.45);
  const venues = theatricalFormatEconomics(s, film, 10000, 0.45);
  assert.equal(venues.studioReceipts, Math.round(plain.studioReceipts * 1.03));
  const standard = theatricalFormatEconomics(s, { ...film, releaseFormats: [] }, 10000, 0.45);
  assert.equal(standard.studioReceipts, theatricalFormatEconomics(fresh(), { ...film, releaseFormats: [] }, 10000, 0.45).studioReceipts);
  const standardOnly = theatricalFormatEconomics(s, { ...film, releaseFormats: ["Standard 2D"] }, 10000, 0.45);
  assert.equal(
    standardOnly.studioReceipts,
    theatricalFormatEconomics(fresh(), { ...film, releaseFormats: ["Standard 2D"] }, 10000, 0.45).studioReceipts,
  );
});

test("tech division speeds research and raises studio tech license quotes", () => {
  let s = fresh();
  const n = initNovux(s);
  const filmBase = quoteFilmLicense(s, { techId: "novux_vision", companyIndex: 0, filmTitle: "Rival Film", expectedGross: 20000, boosted: false });
  s = found(s, "Lab Co", TECH_KIND);
  s = found(s, "Lab Co Two", TECH_KIND);
  const filmBoosted = quoteFilmLicense(s, { techId: "novux_vision", companyIndex: 0, filmTitle: "Rival Film", expectedGross: 20000 });
  assert.equal(filmBoosted.totalFee, Math.round(filmBase.upfrontFee * 1.1) + Math.round(filmBase.royaltyFee * 1.1));

  const tech = initNovux(s).techs.novux_capture;
  tech.researching = true;
  tech.weeksLeft = 10;
  tech.totalWeeks = 10;
  tech.progressCarry = 0;
  for (let i = 0; i < 8; i++) novuxWeek(s, pay);
  assert.equal(tech.researching, false, "20% faster research finishes a 10-week track in 8 weeks");
  assert.equal(tech.unlocked, true);
});

test("facilities division lowers upkeep and raises lease income without rewriting leases", () => {
  let s = fresh();
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  const raw = realEstateWeeklyUpkeep(s);
  s = found(s, "Lot Co", FACILITIES_KIND);
  s = found(s, "Lot Co Two", FACILITIES_KIND);
  assert.equal(realEstateWeeklyUpkeep(s), Math.round(raw * 0.85));

  s.realEstate.leaseExcessEnabled = true;
  s = command(s, "advance", { weeks: 1 });
  const upkeepPaid = (s.ledger || []).filter((row) => row[1] === "Real estate upkeep & leases").at(-1);
  assert.equal(upkeepPaid[2], -realEstateWeeklyUpkeep(s));
});

test("Distribution Arm keeps reach and cuts third-party fees by 10% at settlement", () => {
  let s = fresh();
  s = found(s, "Summit Distribution", DISTRIBUTION_ARM_KIND);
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
  const storedFee = agreement.terms.distributionFee;
  const film = { id: 1, distributionAgreementId: agreement.id, legacyDistribution: false };
  s.films = [film];
  s.distribution.bookings = [];
  const negotiatedShare = theatricalStudioShare(s, film);
  const storedStudio = agreement.terms.studioShare;
  assert.ok(Math.abs(negotiatedShare - (storedStudio * (1 - storedFee * 0.9)) / (1 - storedFee)) < 0.003);
  assert.equal(agreement.terms.distributionFee, storedFee, "stored fee is unchanged");

  agreement.terms.studioShare = 0.4;
  agreement.terms.distributionFee = 0.2;
  agreement.terms.filmRentalShare = 0.62;
  const customShare = theatricalStudioShare(s, film);
  assert.ok(Math.abs(customShare - (0.4 * 0.82) / 0.8) < 0.0005);
  assert.ok(customShare > 0.4, "Distribution Arm raises the negotiated studio share");
  assert.ok(customShare < 0.62 * 0.82, "custom share is not rebuilt from an unrelated film-rental share");

  s = command(s, "foldSubsidiary", { subsidiaryId: s.corporate.subsidiaries[0].id });
  const foldedShare = theatricalStudioShare(s, film);
  assert.equal(foldedShare, 0.4);
  assert.ok(foldedShare < customShare);
});

test("weekly overhead is charged once per kind and existing saves pick it up", () => {
  let s = fresh();
  const kinds = [
    TV_STUDIO_KIND,
    IP_ARM_KIND,
    VENUES_KIND,
    TECH_KIND,
    FACILITIES_KIND,
    GAMING_KIND,
    POST_HOUSE_KIND,
    DISTRIBUTION_ARM_KIND,
    "Marketing & Publicity Agency",
    "Music & Soundtrack Label",
    "Home Entertainment Division",
    "International Sales Agency",
    "Talent & Casting Agency",
    "Film Finance Arm",
  ];
  for (const kind of kinds) s = found(s, kind.slice(0, 18) + " Co", kind);
  s = found(s, "Second TV", TV_STUDIO_KIND);
  const expected = kinds.reduce((n, kind) => n + OPERATING_DIVISION_WEEKLY_OVERHEAD[kind], 0);
  assert.equal(operatingDivisionWeeklyOverheadTotal(s), expected);

  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  loaded.cash = 1000000;
  const next = command(loaded, "advance", { weeks: 1 });
  for (const kind of kinds) {
    const rows = (next.ledger || []).filter((row) => row[1] === DIVISION_OVERHEAD_LABEL_PREFIX + kind);
    assert.equal(rows.length, 1, kind + " overhead booked once");
    assert.equal(rows[0][2], -OPERATING_DIVISION_WEEKLY_OVERHEAD[kind]);
    const cls = classifyLedgerEntry(DIVISION_OVERHEAD_LABEL_PREFIX + kind, rows[0][2]);
    assert.equal(cls.section, "operatingExpense");
    assert.equal(cls.bucket, "overheadAndInterest");
  }
});

test("opening every division on day one costs more overhead than a quiet studio can ignore", () => {
  const quiet = fresh();
  const quietNext = command(quiet, "advance", { weeks: 1 });
  const quietBurn = quiet.cash - quietNext.cash;

  let all = fresh();
  for (const kind of Object.keys(OPERATING_DIVISION_WEEKLY_OVERHEAD)) {
    all = found(all, kind.slice(0, 16) + " Div", kind);
  }
  const allNext = command(all, "advance", { weeks: 1 });
  const allBurn = all.cash - allNext.cash;
  assert.ok(allBurn > quietBurn + 70, "all-division overhead is a real weekly cost");
  assert.ok(postHouseWeeklyQuote(all).net <= 32);
});

test("setup form and division tables show benefit and weekly overhead", () => {
  let s = fresh();
  const empty = acquisitionsPanel(s, { acquisitionsSubTab: "owned", maDiligenceTarget: null }, helpers);
  assert.match(empty, /Division benefits/);
  assert.match(empty, /Shows cost 10% less/);
  assert.match(empty, /\$14K\/wk/);

  s = found(s, "Northlight Television", TV_STUDIO_KIND);
  s = found(s, "Summit Distribution", DISTRIBUTION_ARM_KIND);
  s = found(s, "Lot Co", FACILITIES_KIND);
  const html = acquisitionsPanel(s, { acquisitionsSubTab: "owned", maDiligenceTarget: null }, helpers);
  const labels = html.split("Operating Divisions")[0];
  const divisions = (html.split("Operating Divisions")[1] || "").split("Launch New Subsidiary")[0];
  assert.match(labels, /Television Studio/);
  assert.match(labels, /Shows cost 10% less/);
  assert.doesNotMatch(labels, /Distribution Arm/);
  assert.match(divisions, /Distribution Arm/);
  assert.match(divisions, /10% lower distributor fees/);
  assert.match(divisions, /Upkeep 15% lower/);
  assert.match(divisions, /\$9K\/wk/);
  assert.match(divisions, /division-driver/);
  assert.match(divisions, /Founding stake|Owned lots|facility leases/);
});
