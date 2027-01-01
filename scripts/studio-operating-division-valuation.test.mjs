import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  subsidiarySummary,
  consolidatedParentSummary,
  computeBalanceSheet,
  computeAuthoritativeFinancials,
  operatingDivisionMechanics,
} from "../work/studio-empire/corporate.js";
import { acquisitionsPanel } from "../work/studio-empire/corporate-ui.js";
import { studioValuation } from "../work/studio-empire/production.js";
import { realEstateBookValue } from "../work/studio-empire/realestate.js";
import { initNovux, PREMIUM_FORMATS } from "../work/studio-empire/novux.js";
import { money } from "../work/studio-empire/currency.js";
import { selfDistributionReach } from "../work/studio-empire/distribution.js";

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

const fresh = () =>
  create(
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
    4242,
  );

function found(s, name, kind) {
  return command(s, "createSubsidiary", { name, kind });
}

function summaryFor(s, name) {
  const sub = s.corporate.subsidiaries.find((x) => x.name === name);
  assert.ok(sub, "missing subsidiary " + name);
  return subsidiarySummary(s, sub);
}

test("newly founded operating divisions stay at the $250K floor until their mechanic grows", () => {
  let s = fresh();
  s = found(s, "Lot Co", "Studio Facilities & Lots Division");
  s = found(s, "Lab Co", "Technology & R&D Division");
  s = found(s, "License Co", "IP, Licensing & Consumer Products Arm");
  s = found(s, "Venue Co", "Entertainment & Venues Division");
  s = found(s, "Play Co", "Interactive & Gaming Division");
  s = found(s, "House Co", "Post-Production & VFX House");
  s = found(s, "Release Co", "Distribution Arm");
  for (const name of ["Lot Co", "Lab Co", "License Co", "Venue Co", "Play Co", "House Co", "Release Co"]) {
    const sum = summaryFor(s, name);
    assert.equal(sum.valuation, 250, name + " keeps the original carrying valuation");
    assert.equal(sum.displayValuation, 250, name + " starts at the founding floor");
    assert.ok(sum.valuationDriver, name + " exposes a valuation driver");
  }
  assert.equal(summaryFor(s, "Release Co").canBeFilmLabel, false, "Distribution Arm is a distributor, not a film label");
  assert.equal(summaryFor(s, "Release Co").canBeTvLabel, false, "Distribution Arm is not a TV label");
  assert.equal(summaryFor(s, "Lot Co").canBeFilmLabel, false);
  assert.equal(summaryFor(s, "Lot Co").canBeTvLabel, false);
  assert.equal(summaryFor(s, "House Co").canBeFilmLabel, false);
  assert.equal(summaryFor(s, "House Co").canBeTvLabel, false);
});

test("Studio Facilities & Lots Division valuation tracks owned lots, upgrades, and lease income", () => {
  let s = fresh();
  s = found(s, "Lot Co", "Studio Facilities & Lots Division");
  const before = summaryFor(s, "Lot Co").displayValuation;
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  const afterBuy = summaryFor(s, "Lot Co");
  assert.equal(afterBuy.valuation, 250, "Facilities carrying valuation stays at the founding stake");
  assert.ok(afterBuy.displayValuation > before, "buying a studio lot lifts Facilities display valuation");
  assert.ok(afterBuy.displayValuation >= realEstateBookValue(s), "Facilities display valuation includes owned lot book value");
  assert.match(afterBuy.valuationDriver, /Owned lots/);

  const stageId = s.realEstate.assets.find((a) => a.type === "studio_lot").id;
  const beforeUpgrade = afterBuy.displayValuation;
  s = command(s, "upgradeRealEstate", { id: stageId });
  assert.ok(summaryFor(s, "Lot Co").displayValuation > beforeUpgrade, "lot upgrades lift Facilities display valuation");

  s.realEstate.weeklyRentalLast = 80;
  s.realEstate.totalRentalIncome = 320;
  const afterLease = summaryFor(s, "Lot Co");
  assert.ok(afterLease.displayValuation > summaryFor({ ...s, realEstate: { ...s.realEstate, weeklyRentalLast: 0, totalRentalIncome: 0 } }, "Lot Co").displayValuation);
  assert.match(afterLease.valuationDriver, /facility leases/);
});

test("Technology & R&D Division valuation tracks Novux R&D, licensing, and workflow automation", () => {
  let s = fresh();
  s = found(s, "Lab Co", "Technology & R&D Division");
  const floor = summaryFor(s, "Lab Co").displayValuation;
  initNovux(s);
  s.novux.techs.novux_render.unlocked = true;
  s.novux.techs.novux_render.level = 1;
  const afterRd = summaryFor(s, "Lab Co");
  assert.equal(afterRd.valuation, 250, "Technology carrying valuation stays at the founding stake");
  assert.ok(afterRd.displayValuation > floor, "unlocking Novux R&D lifts Technology display valuation");
  assert.match(afterRd.valuationDriver, /Novux R&D/);

  s.novux.totalLicensingRevenue = 840;
  const afterLicense = summaryFor(s, "Lab Co");
  assert.ok(afterLicense.displayValuation > afterRd.displayValuation, "Novux licensing revenue lifts Technology display valuation");

  s.opex = { ...(s.opex || {}), automationLevel: 2 };
  const afterAuto = summaryFor(s, "Lab Co");
  assert.ok(afterAuto.displayValuation > afterLicense.displayValuation, "workflow automation lifts Technology display valuation");
  assert.match(afterAuto.valuationDriver, /automation L2/);
});

test("IP, Licensing & Consumer Products Arm valuation tracks owned IP and licensing inflows", () => {
  let s = fresh();
  s = found(s, "License Co", "IP, Licensing & Consumer Products Arm");
  const floor = summaryFor(s, "License Co").displayValuation;
  s.brands.push({
    id: s.brands.length,
    title: "Night Harbor",
    recognition: 80,
    fatigue: 0,
    entries: 1,
    gross: 0,
  });
  s.empire ??= { ips: [], networks: [], staff: [], reports: [] };
  s.empire.ips.push({
    id: 1,
    title: "Night Harbor",
    holder: s.studio,
    pop: 78,
    value: 12000,
    deal: "Purchase",
  });
  const afterIp = summaryFor(s, "License Co");
  assert.equal(afterIp.valuation, 250, "Licensing carrying valuation stays at the founding stake");
  assert.ok(afterIp.displayValuation > floor, "owned IP and franchise equity lift Licensing display valuation");
  assert.match(afterIp.valuationDriver, /Owned IP/);

  s.ledger.push([s.week, "Catalogue residuals", 400, 0]);
  s.ledger.push([s.week, "Streaming royalties", 250, 0]);
  const afterInflows = summaryFor(s, "License Co");
  assert.ok(afterInflows.displayValuation > afterIp.displayValuation, "catalog and streaming inflows lift Licensing display valuation");
});

test("Entertainment & Venues Division valuation tracks premium-format screens and exhibition reach", () => {
  let s = fresh();
  s = found(s, "Venue Co", "Entertainment & Venues Division");
  const floor = summaryFor(s, "Venue Co").displayValuation;
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "amc",
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedScreens: 4000,
    guaranteedFilms: 1,
    domestic: true,
    international: true,
    format_standard: "on",
    format_imax: "on",
    guaranteedImaxScreens: 120,
    premiumStudioShare: 52,
  });
  const afterDeal = summaryFor(s, "Venue Co");
  assert.equal(afterDeal.valuation, 250, "Venues carrying valuation stays at the founding stake");
  assert.ok(afterDeal.displayValuation > floor, "premium-format exhibition deals lift Venues display valuation");
  assert.match(afterDeal.valuationDriver, /premium-format screens/);
  assert.ok(operatingDivisionMechanics(s, "Entertainment & Venues Division").premiumScreens >= 120);
});

test("Entertainment & Venues Division valuation treats Novux Immersion and exhibitor venue contracts as the core driver", () => {
  let s = fresh();
  s = found(s, "Venue Co", "Entertainment & Venues Division");
  const floor = summaryFor(s, "Venue Co");
  assert.equal(floor.displayValuation, 250);
  const parentBefore = parentFinanceSnapshot(s);

  initNovux(s);
  s.novux.techs.novux_immersion.unlocked = true;
  s.novux.techs.novux_immersion.level = 1;
  const afterUnlock = summaryFor(s, "Venue Co");
  assert.equal(afterUnlock.valuation, 250, "Venues carrying valuation stays at the founding stake");
  assert.ok(afterUnlock.displayValuation > floor.displayValuation, "unlocking Novux Immersion lifts Venues display valuation");
  assert.match(afterUnlock.valuationDriver, /Novux Immersion/);

  s.novux.exhibitorContracts = [
    {
      id: 1,
      techId: "novux_immersion",
      techName: "Novux Immersion",
      exhibitorId: "landmark",
      partnerName: "Landmark Theatres",
      licensedScreens: 2,
      annualFee: 335,
      status: "active",
      endWeek: (s.week || 0) + 156,
    },
  ];
  s.novux.totalExhibitorLicensingRevenue = 725;
  const afterTiny = summaryFor(s, "Venue Co");
  assert.ok(afterTiny.displayValuation > afterUnlock.displayValuation, "even a small exhibitor contract lifts Venues display valuation");
  assert.ok(afterTiny.displayValuation < 50000, "one tiny exhibitor contract must not print a $500M venue valuation");
  assert.match(afterTiny.valuationDriver, /chain license/);

  s.novux.exhibitorContracts.push(
    {
      id: 2,
      techId: "novux_immersion",
      exhibitorId: "amc",
      partnerName: "AMC Theatres",
      licensedScreens: 104,
      annualFee: 9553,
      status: "active",
      endWeek: (s.week || 0) + 156,
    },
    {
      id: 3,
      techId: "novux_immersion",
      exhibitorId: "regal",
      partnerName: "Regal Cinemas",
      licensedScreens: 89,
      annualFee: 8022,
      status: "active",
      endWeek: (s.week || 0) + 156,
    },
    {
      id: 4,
      techId: "novux_immersion",
      exhibitorId: "cinemark",
      partnerName: "Cinemark",
      licensedScreens: 55,
      annualFee: 4772,
      status: "active",
      endWeek: (s.week || 0) + 156,
    },
  );
  s.novux.totalExhibitorLicensingRevenue = 48000;
  const afterMajors = summaryFor(s, "Venue Co");
  assert.ok(afterMajors.displayValuation > afterTiny.displayValuation, "major exhibitor circuits lift Venues display valuation");
  assert.ok(afterMajors.displayValuation < 180000, "Venues display valuation stays bounded");
  assert.match(afterMajors.valuationDriver, /Novux Immersion/);

  const parentAfter = parentFinanceSnapshot(s);
  assert.equal(parentAfter.studioValuation.total, parentBefore.studioValuation.total);
  assert.equal(summaryFor(s, "Venue Co").valuation, 250);
});

function seedConglomerateReach(s) {
  s.cash = 2500000;
  s.rep = 88;
  s.week = 80;
  s.opex = { ...(s.opex || {}), departments: { distribution: { headcount: 120 } } };
  s.execSuite = { seats: { "Head of Distribution": { status: "Active" } } };
  s.films = Array.from({ length: 30 }, (_, i) => ({
    id: i + 1,
    title: "Library " + i,
    stage: "Library",
    actualRelease: 10,
    strategy: "Wide",
    releaseFormats: [],
  }));
  s.seq = 30;
  return s;
}

function addSelfDistributedBooking(s, { id, title, status, releaseWeek, formats, screens }) {
  const film = {
    id,
    title,
    stage: status === "Booked" ? "Scheduled" : status === "Released" ? "In theaters" : "Library",
    actualRelease: status === "Booked" ? null : releaseWeek,
    release: releaseWeek,
    strategy: "Wide",
    releaseFormats: formats,
    preferSelfDistribution: true,
  };
  s.films.push(film);
  s.seq = Math.max(s.seq || 0, id);
  s.distribution ??= { agreements: [], bookings: [], nextBookingId: 1 };
  s.distribution.bookings ??= [];
  s.distribution.bookings.push({
    id: s.distribution.nextBookingId++,
    filmId: id,
    agreementId: null,
    releaseWeek,
    theaters: Math.max(1, Math.round(screens / 8)),
    screens,
    domesticScreens: Math.round(screens * 0.35),
    internationalScreens: Math.round(screens * 0.65),
    worldwideScreens: screens,
    territories: { domestic: true, international: true },
    status,
    formats: ["Standard 2D", ...formats],
  });
  return film;
}

test("brand-new Venues Division stays at the $250K floor with no deals and no self-distributed releases", () => {
  let s = fresh();
  s = found(s, "Venue Co", "Entertainment & Venues Division");
  const sum = summaryFor(s, "Venue Co");
  const mechanics = operatingDivisionMechanics(s, "Entertainment & Venues Division");
  assert.equal(sum.displayValuation, 250);
  assert.equal(sum.valuation, 250);
  assert.equal(mechanics.premiumScreens, 0);
  assert.equal(mechanics.exhibitionReach, 0);
  assert.equal(mechanics.attributed, 0);
  assert.equal(sum.valuationDriver, "0 premium-format screens · 0 exhibition screens");
  assert.ok(selfDistributionReach(s).worldwideScreens > 0, "capability reach exists even before any release");
});

test("self-distributed multi-format bookings lift Venues reach without overinflating valuation", () => {
  let s = fresh();
  s = found(s, "Venue Co", "Entertainment & Venues Division");
  s = found(s, "Release Co", "Distribution Arm");
  s = found(s, "Release Co 2", "Distribution Arm");
  seedConglomerateReach(s);
  const reach = selfDistributionReach(s);
  assert.ok(reach.worldwideScreens >= 10000, "fixture should model a conglomerate self-distribution footprint");

  addSelfDistributedBooking(s, {
    id: 101,
    title: "Tentpole One",
    status: "Released",
    releaseWeek: 78,
    formats: [...PREMIUM_FORMATS],
    screens: reach.worldwideScreens,
  });
  addSelfDistributedBooking(s, {
    id: 102,
    title: "Tentpole Two",
    status: "Booked",
    releaseWeek: 82,
    formats: [...PREMIUM_FORMATS],
    screens: reach.worldwideScreens,
  });

  const mechanics = operatingDivisionMechanics(s, "Entertainment & Venues Division");
  const sum = summaryFor(s, "Venue Co");
  assert.ok(mechanics.exhibitionReach >= 10000, "self-distribution screen reach is counted");
  assert.ok(mechanics.premiumScreens > 0, "self-distributed premium formats are counted");
  assert.ok(mechanics.premiumScreens <= 224, "self-distributed premium screens stay capped");
  assert.ok(sum.displayValuation > 250, "active self-distribution lifts Venues display valuation");
  assert.ok(sum.displayValuation >= 1000, "conglomerate self-distribution lands in a realistic million-dollar range");
  assert.ok(sum.displayValuation <= 12000, "conglomerate self-distribution stays in a conservative low-double-digit $M range");
  assert.equal(sum.valuation, 250, "Venues carrying valuation stays at the founding stake");
  assert.match(sum.valuationDriver, /premium-format screens · /);
  assert.match(sum.valuationDriver, /exhibition screens/);
  assert.doesNotMatch(sum.valuationDriver, /(?:^|· )0 exhibition screens/);
});

test("many historical self-distributed bookings keep Venues valuation bounded", () => {
  let s = fresh();
  s = found(s, "Venue Co", "Entertainment & Venues Division");
  s = found(s, "Release Co", "Distribution Arm");
  s = found(s, "Release Co 2", "Distribution Arm");
  seedConglomerateReach(s);
  const reach = selfDistributionReach(s);

  addSelfDistributedBooking(s, {
    id: 201,
    title: "Current Tentpole",
    status: "Released",
    releaseWeek: 78,
    formats: [...PREMIUM_FORMATS],
    screens: reach.worldwideScreens,
  });
  addSelfDistributedBooking(s, {
    id: 202,
    title: "Upcoming Tentpole",
    status: "Booked",
    releaseWeek: 82,
    formats: [...PREMIUM_FORMATS],
    screens: reach.worldwideScreens,
  });
  const activeOnly = operatingDivisionMechanics(s, "Entertainment & Venues Division");

  for (let i = 0; i < 24; i++) {
    addSelfDistributedBooking(s, {
      id: 300 + i,
      title: "Archive Tentpole " + i,
      status: "Completed",
      releaseWeek: 4 + i,
      formats: [...PREMIUM_FORMATS],
      screens: reach.worldwideScreens,
    });
  }

  const stressed = operatingDivisionMechanics(s, "Entertainment & Venues Division");
  const sum = summaryFor(s, "Venue Co");
  assert.equal(stressed.premiumScreens, activeOnly.premiumScreens, "old completed bookings do not keep adding premium screens");
  assert.equal(stressed.exhibitionReach, activeOnly.exhibitionReach, "old completed bookings do not keep adding exhibition reach");
  assert.equal(stressed.attributed, activeOnly.attributed, "historical self-distributed bookings do not inflate attributed value");
  assert.ok(sum.displayValuation <= 12000, "30-year archive stress stays inside the conservative valuation band");
  assert.ok(stressed.premiumScreens <= 224);
});

test("signed exhibition deals still count and do not double-count self-distribution reach", () => {
  let s = fresh();
  s = found(s, "Venue Co", "Entertainment & Venues Division");
  s = found(s, "Release Co", "Distribution Arm");
  s = found(s, "Release Co 2", "Distribution Arm");
  seedConglomerateReach(s);
  const reach = selfDistributionReach(s);
  addSelfDistributedBooking(s, {
    id: 401,
    title: "Self Tentpole",
    status: "Released",
    releaseWeek: 78,
    formats: [...PREMIUM_FORMATS],
    screens: reach.worldwideScreens,
  });
  const selfOnly = operatingDivisionMechanics(s, "Entertainment & Venues Division");

  s = command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "amc",
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedScreens: 4000,
    guaranteedFilms: 1,
    domestic: true,
    international: true,
    format_standard: "on",
    format_imax: "on",
    guaranteedImaxScreens: 120,
    premiumStudioShare: 52,
  });

  const combined = operatingDivisionMechanics(s, "Entertainment & Venues Division");
  assert.ok(combined.signedExhibitionReach >= 4000, "signed exhibition screens still count");
  assert.ok(combined.signedPremiumScreens >= 120, "signed premium-format screens still count");
  assert.equal(
    combined.exhibitionReach,
    Math.max(combined.signedExhibitionReach, combined.selfScreens),
    "display reach takes the larger of signed deals and self-distribution without adding them",
  );
  assert.ok(
    combined.exhibitionReach < combined.signedExhibitionReach + combined.selfScreens,
    "signed and self-distribution screens are not summed together",
  );
  assert.ok(combined.attributed > selfOnly.attributed, "a signed premium exhibition deal still lifts Venues value");
  assert.ok(combined.signedPremiumScreens >= 120);
  assert.ok(
    combined.signedPremiumScreens * 8 > combined.signedPremiumScreens * 5,
    "committed signed premium screens keep a higher per-screen weight than self-distribution formats",
  );
});

test("self-distribution Venues display valuation leaves parent studio finances unchanged", () => {
  let s = fresh();
  s = found(s, "Venue Co", "Entertainment & Venues Division");
  s = found(s, "Release Co", "Distribution Arm");
  s = found(s, "Release Co 2", "Distribution Arm");
  seedConglomerateReach(s);
  const reach = selfDistributionReach(s);
  addSelfDistributedBooking(s, {
    id: 501,
    title: "Finance Tentpole",
    status: "Released",
    releaseWeek: 78,
    formats: [...PREMIUM_FORMATS],
    screens: reach.worldwideScreens,
  });

  const before = parentFinanceSnapshot(s);
  const stateBefore = JSON.parse(JSON.stringify(s));
  const sum = summaryFor(s, "Venue Co");
  operatingDivisionMechanics(s, "Entertainment & Venues Division");
  acquisitionsPanel(s, { acquisitionsSubTab: "owned", maDiligenceTarget: null }, helpers);

  assert.ok(sum.displayValuation > 250, "self-distribution is visible on the Venues display valuation");
  assert.equal(sum.valuation, 250, "carrying valuation stays on the founding stake");
  assert.deepEqual(JSON.parse(JSON.stringify(s)), stateBefore, "reading Venues display valuation must not mutate studio state");
  const after = parentFinanceSnapshot(s);
  assert.deepEqual(after.studioValuation, before.studioValuation);
  assert.deepEqual(after, before, "parent studioValuation and financial statements stay unchanged");
});

test("Interactive & Gaming Division valuation scales with franchise recognition and high-pop IP", () => {
  let s = fresh();
  s = found(s, "Play Co", "Interactive & Gaming Division");
  const floor = summaryFor(s, "Play Co").displayValuation;
  s.brands.push({
    id: s.brands.length,
    title: "Starwake",
    recognition: 72,
    fatigue: 0,
    entries: 2,
    gross: 0,
  });
  s.empire ??= { ips: [], networks: [], staff: [], reports: [] };
  s.empire.ips.push({
    id: 7,
    title: "Starwake",
    holder: s.studio,
    pop: 81,
    value: 9000,
    deal: "Purchase",
  });
  const afterFranchise = summaryFor(s, "Play Co");
  assert.equal(afterFranchise.valuation, 250, "Gaming carrying valuation stays at the founding stake");
  assert.ok(afterFranchise.displayValuation > floor, "higher-recognition franchises lift Gaming display valuation");
  assert.match(afterFranchise.valuationDriver, /Franchise recognition/);
});

test("Distribution Arm valuation follows theatrical deals and screen reach when it has no films of its own", () => {
  let s = fresh();
  s = found(s, "Release Co", "Distribution Arm");
  const floor = summaryFor(s, "Release Co").displayValuation;
  assert.equal(summaryFor(s, "Release Co").newFilmCount, 0);
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "cinemark",
    entityId: s.corporate.subsidiaries[0].id,
    studioShare: 42,
    exhibitorShare: 58,
    guaranteedScreens: 2500,
    minRunWeeks: 3,
    bookingNoticeWeeks: 4,
    guaranteedFilms: 1,
    domestic: true,
    international: false,
  });
  const afterDeal = summaryFor(s, "Release Co");
  assert.equal(afterDeal.valuation, 250, "Distribution Arm carrying valuation stays on the original catalog formula");
  assert.ok(afterDeal.displayValuation > floor, "Distribution Arm display valuation rises with active deals and screen reach");
  assert.match(afterDeal.valuationDriver, /distribution deals/);
});

test("same-kind operating divisions split attributed value and parent studioValuation does not double-count", () => {
  let s = fresh();
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  const parentAfterLot = studioValuation(s);
  s = found(s, "Lot Co A", "Studio Facilities & Lots Division");
  const one = summaryFor(s, "Lot Co A");
  s = found(s, "Lot Co B", "Studio Facilities & Lots Division");
  const a = summaryFor(s, "Lot Co A");
  const b = summaryFor(s, "Lot Co B");
  assert.equal(a.displayValuation, b.displayValuation, "two Facilities divisions split the same attributed pool");
  assert.ok(a.displayValuation < one.displayValuation, "each same-kind division receives a share, not the full pool");
  assert.equal(a.displayValuation + b.displayValuation, one.displayValuation, "split shares add back to the single-division attributed value");

  const parentAfterDivisions = studioValuation(s);
  assert.equal(
    parentAfterDivisions.facilities,
    parentAfterLot.facilities,
    "founding Facilities divisions does not change parent facilities book value",
  );
  assert.ok(
    parentAfterLot.total - parentAfterDivisions.total <= 500,
    "parent studioValuation only moves by founding cash, not by attributed Facilities value",
  );
  assert.ok(
    parentAfterDivisions.total < parentAfterLot.total + a.displayValuation,
    "studioValuation does not add Facilities display valuation on top of real estate already counted",
  );

  const bs = computeBalanceSheet(s);
  assert.equal(bs.assets.infrastructure, parentAfterDivisions.facilities);
  assert.ok(
    bs.assets.subsidiaries < realEstateBookValue(s),
    "balance-sheet subsidiary carrying value does not re-add owned lot book value",
  );
  assert.equal(bs.assets.subsidiaries, 500, "two founded Facilities divisions carry their $250K founding stakes");
});

test("Owned IP & Subsidiaries drops title chips and splits operating divisions out of film/TV columns", () => {
  let s = fresh();
  s = found(s, "Northlight Pictures", "Imprint");
  s = found(s, "Northlight Television", "Television Studio");
  s = found(s, "Lot Co", "Studio Facilities & Lots Division");
  s = found(s, "Release Co", "Distribution Arm");
  const imprint = s.corporate.subsidiaries.find((x) => x.name === "Northlight Pictures");
  const tv = s.corporate.subsidiaries.find((x) => x.name === "Northlight Television");
  s = command(s, "create", {
    title: "Label Film",
    genre: "Drama",
    premise: "Owned IP table test",
    audience: "Adults",
    rating: "PG-13",
    budget: 2000,
    brand: "",
    kind: "Original",
    subsidiaryId: String(imprint.id),
  });
  s = command(s, "createTvSeries", {
    title: "Alone in Texas",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 8,
    budgetPerEpisode: 1000,
    distribution: "Broadcast/Cable",
    partner: "NBC",
    subsidiaryId: String(tv.id),
  });

  const html = acquisitionsPanel(s, { acquisitionsSubTab: "owned", maDiligenceTarget: null }, helpers);
  assert.match(html, /Film &amp; TV Labels/);
  assert.match(html, /Operating Divisions/);
  assert.match(html, /Benefit/);
  assert.match(html, /Overhead/);
  assert.doesNotMatch(html, /🎬/);
  assert.doesNotMatch(html, /📺/);
  assert.doesNotMatch(html, /Label Film/);
  assert.doesNotMatch(html, /Alone in Texas/);
  assert.match(html, /Northlight Pictures/);
  assert.match(html, /Northlight Television/);
  assert.match(html, /Lot Co/);
  assert.match(html, /Release Co/);

  const labelBlock = html.split("Operating Divisions")[0];
  const divisionTable = (html.split("Operating Divisions")[1] || "").split("Launch New Subsidiary")[0];
  assert.match(labelBlock, />Catalog</);
  assert.match(labelBlock, />TV</);
  assert.match(labelBlock, /data-action="openSubsidiary"/);
  assert.doesNotMatch(labelBlock, /title="Fold Subsidiary"/);
  assert.doesNotMatch(labelBlock, />Fold</);
  assert.match(labelBlock, /Television Studio/);
  assert.match(labelBlock, /—/);
  assert.doesNotMatch(labelBlock, /Distribution Arm/);
  assert.doesNotMatch(divisionTable, />Catalog</);
  assert.doesNotMatch(divisionTable, />Films</);
  assert.doesNotMatch(divisionTable, />TV</);
  assert.doesNotMatch(divisionTable, />Slate</);
  assert.doesNotMatch(divisionTable, /Catalog Rev/);
  assert.match(divisionTable, /data-action="openSubsidiary"/);
  assert.doesNotMatch(divisionTable, /title="Fold Subsidiary"/);
  assert.match(divisionTable, /Studio Facilities/);
  assert.match(divisionTable, /Distribution Arm/);

  const cons = consolidatedParentSummary(s);
  assert.equal(cons.subsidiaries.find((x) => x.name === "Northlight Pictures").newFilmCount, 1);
  assert.equal(cons.subsidiaries.find((x) => x.name === "Northlight Television").tvSeriesCount, 1);
});

function parentFinanceSnapshot(s) {
  const auth = computeAuthoritativeFinancials(s);
  return {
    cash: s.cash,
    debt: s.debt || 0,
    studioValuation: studioValuation(s),
    incomeStatement: auth.incomeStatement,
    cashFlow: auth.cashFlow,
    balanceSheet: auth.balanceSheet,
    carryingSubsidiaryValuation: auth.consolidated.totalSubsidiaryValuation,
  };
}

test("dynamic operating division display valuations leave parent studio finances unchanged", () => {
  let baseline = fresh();
  baseline = command(baseline, "buyRealEstate", { type: "studio_lot" });
  initNovux(baseline);
  baseline.novux.techs.novux_render.unlocked = true;
  baseline.novux.techs.novux_render.level = 1;
  baseline.brands.push({
    id: baseline.brands.length,
    title: "Night Harbor",
    recognition: 80,
    fatigue: 0,
    entries: 1,
    gross: 0,
  });

  let withDivisions = JSON.parse(JSON.stringify(baseline));
  withDivisions = found(withDivisions, "Lot Co", "Studio Facilities & Lots Division");
  withDivisions = found(withDivisions, "Lab Co", "Technology & R&D Division");
  withDivisions = found(withDivisions, "License Co", "IP, Licensing & Consumer Products Arm");
  withDivisions = found(withDivisions, "Venue Co", "Entertainment & Venues Division");
  withDivisions = found(withDivisions, "Play Co", "Interactive & Gaming Division");

  const beforeDisplay = parentFinanceSnapshot(withDivisions);
  const stateBeforeDisplay = JSON.parse(JSON.stringify(withDivisions));
  for (const sub of withDivisions.corporate.subsidiaries) {
    const sum = subsidiarySummary(withDivisions, sub);
    if (!sum.canBeFilmLabel && !sum.canBeTvLabel) {
      assert.equal(sum.valuation, 250, sub.name + " carrying valuation stays at the founding stake");
      if (sub.name !== "Venue Co") {
        assert.ok(sum.displayValuation > 250, sub.name + " display valuation should reflect live mechanics");
      }
    }
  }
  operatingDivisionMechanics(withDivisions, "Studio Facilities & Lots Division");
  acquisitionsPanel(withDivisions, { acquisitionsSubTab: "owned", maDiligenceTarget: null }, helpers);

  assert.deepEqual(
    JSON.parse(JSON.stringify(withDivisions)),
    stateBeforeDisplay,
    "reading operating division display valuations must not mutate studio state",
  );
  const afterDisplay = parentFinanceSnapshot(withDivisions);
  assert.equal(afterDisplay.studioValuation.total, beforeDisplay.studioValuation.total);
  assert.deepEqual(afterDisplay.studioValuation, beforeDisplay.studioValuation);
  assert.deepEqual(afterDisplay, beforeDisplay, "computeAuthoritativeFinancials parent figures stay unchanged");

  const baselineVal = studioValuation(baseline);
  const divisionVal = studioValuation(withDivisions);
  assert.equal(divisionVal.facilities, baselineVal.facilities, "parent facilities book value is not moved into divisions");
  assert.equal(divisionVal.ip, baselineVal.ip, "parent IP value is not moved into divisions");
  assert.equal(
    baselineVal.total - divisionVal.total,
    1250,
    "parent studioValuation only falls by the $250K founding cash for each new division",
  );
  assert.equal(computeBalanceSheet(withDivisions).assets.infrastructure, divisionVal.facilities);
  assert.equal(
    computeBalanceSheet(withDivisions).assets.subsidiaries,
    1250,
    "balance sheet still carries only the founding stakes, not attributed lot/IP/R&D value",
  );
  assert.equal(
    consolidatedParentSummary(withDivisions).totalSubsidiaryValuation,
    1250,
    "consolidated carrying subsidiary valuation stays on the original formula",
  );
});
