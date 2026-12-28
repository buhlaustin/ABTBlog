import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  subsidiarySummary,
  consolidatedParentSummary,
  computeBalanceSheet,
  operatingDivisionMechanics,
} from "../work/studio-empire/corporate.js";
import { acquisitionsPanel } from "../work/studio-empire/corporate-ui.js";
import { studioValuation } from "../work/studio-empire/production.js";
import { realEstateBookValue } from "../work/studio-empire/realestate.js";
import { initNovux } from "../work/studio-empire/novux.js";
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
  s = found(s, "Release Co", "Distribution Arm");
  for (const name of ["Lot Co", "Lab Co", "License Co", "Venue Co", "Play Co", "Release Co"]) {
    const sum = summaryFor(s, name);
    assert.equal(sum.valuation, 250, name + " starts at the founding floor");
    assert.ok(sum.valuationDriver, name + " exposes a valuation driver");
  }
  assert.equal(summaryFor(s, "Release Co").canBeFilmLabel, true, "Distribution Arm remains a film label");
  assert.equal(summaryFor(s, "Lot Co").canBeFilmLabel, false);
  assert.equal(summaryFor(s, "Lot Co").canBeTvLabel, false);
});

test("Studio Facilities & Lots Division valuation tracks owned lots, upgrades, and lease income", () => {
  let s = fresh();
  s = found(s, "Lot Co", "Studio Facilities & Lots Division");
  const before = summaryFor(s, "Lot Co").valuation;
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  const afterBuy = summaryFor(s, "Lot Co");
  assert.ok(afterBuy.valuation > before, "buying a studio lot lifts Facilities valuation");
  assert.ok(afterBuy.valuation >= realEstateBookValue(s), "Facilities valuation includes owned lot book value");
  assert.match(afterBuy.valuationDriver, /Owned lots/);

  const stageId = s.realEstate.assets.find((a) => a.type === "studio_lot").id;
  const beforeUpgrade = afterBuy.valuation;
  s = command(s, "upgradeRealEstate", { id: stageId });
  assert.ok(summaryFor(s, "Lot Co").valuation > beforeUpgrade, "lot upgrades lift Facilities valuation");

  s.realEstate.weeklyRentalLast = 80;
  s.realEstate.totalRentalIncome = 320;
  const afterLease = summaryFor(s, "Lot Co");
  assert.ok(afterLease.valuation > summaryFor({ ...s, realEstate: { ...s.realEstate, weeklyRentalLast: 0, totalRentalIncome: 0 } }, "Lot Co").valuation);
  assert.match(afterLease.valuationDriver, /facility leases/);
});

test("Technology & R&D Division valuation tracks Novux R&D, licensing, and workflow automation", () => {
  let s = fresh();
  s = found(s, "Lab Co", "Technology & R&D Division");
  const floor = summaryFor(s, "Lab Co").valuation;
  initNovux(s);
  s.novux.techs.novux_render.unlocked = true;
  s.novux.techs.novux_render.level = 1;
  const afterRd = summaryFor(s, "Lab Co");
  assert.ok(afterRd.valuation > floor, "unlocking Novux R&D lifts Technology valuation");
  assert.match(afterRd.valuationDriver, /Novux R&D/);

  s.novux.totalLicensingRevenue = 840;
  const afterLicense = summaryFor(s, "Lab Co");
  assert.ok(afterLicense.valuation > afterRd.valuation, "Novux licensing revenue lifts Technology valuation");

  s.opex = { ...(s.opex || {}), automationLevel: 2 };
  const afterAuto = summaryFor(s, "Lab Co");
  assert.ok(afterAuto.valuation > afterLicense.valuation, "workflow automation lifts Technology valuation");
  assert.match(afterAuto.valuationDriver, /automation L2/);
});

test("IP, Licensing & Consumer Products Arm valuation tracks owned IP and licensing inflows", () => {
  let s = fresh();
  s = found(s, "License Co", "IP, Licensing & Consumer Products Arm");
  const floor = summaryFor(s, "License Co").valuation;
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
  assert.ok(afterIp.valuation > floor, "owned IP and franchise equity lift Licensing valuation");
  assert.match(afterIp.valuationDriver, /Owned IP/);

  s.ledger.push([s.week, "Catalogue residuals", 400, 0]);
  s.ledger.push([s.week, "Streaming royalties", 250, 0]);
  const afterInflows = summaryFor(s, "License Co");
  assert.ok(afterInflows.valuation > afterIp.valuation, "catalog and streaming inflows lift Licensing valuation");
});

test("Entertainment & Venues Division valuation tracks premium-format screens and exhibition reach", () => {
  let s = fresh();
  s = found(s, "Venue Co", "Entertainment & Venues Division");
  const floor = summaryFor(s, "Venue Co").valuation;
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
  assert.ok(afterDeal.valuation > floor, "premium-format exhibition deals lift Venues valuation");
  assert.match(afterDeal.valuationDriver, /premium-format screens/);
  assert.ok(operatingDivisionMechanics(s, "Entertainment & Venues Division").premiumScreens >= 120);
});

test("Interactive & Gaming Division valuation scales with franchise recognition and high-pop IP", () => {
  let s = fresh();
  s = found(s, "Play Co", "Interactive & Gaming Division");
  const floor = summaryFor(s, "Play Co").valuation;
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
  assert.ok(afterFranchise.valuation > floor, "higher-recognition franchises lift Gaming valuation");
  assert.match(afterFranchise.valuationDriver, /Franchise recognition/);
});

test("Distribution Arm valuation follows theatrical deals and screen reach when it has no films of its own", () => {
  let s = fresh();
  s = found(s, "Release Co", "Distribution Arm");
  const floor = summaryFor(s, "Release Co").valuation;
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
  assert.ok(afterDeal.valuation > floor, "Distribution Arm valuation rises with active deals and screen reach");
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
  assert.equal(a.valuation, b.valuation, "two Facilities divisions split the same attributed pool");
  assert.ok(a.valuation < one.valuation, "each same-kind division receives a share, not the full pool");
  assert.equal(a.valuation + b.valuation, one.valuation, "split shares add back to the single-division attributed value");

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
    parentAfterDivisions.total < parentAfterLot.total + a.valuation,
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
  assert.match(html, /Valuation Driver/);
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
  assert.match(labelBlock, /Catalog Films/);
  assert.match(labelBlock, /TV Series/);
  assert.match(labelBlock, /Distribution Arm/);
  assert.match(labelBlock, /Television Studio/);
  assert.match(labelBlock, /—/);
  assert.doesNotMatch(divisionTable, /Catalog Films/);
  assert.doesNotMatch(divisionTable, /Studio Films/);
  assert.doesNotMatch(divisionTable, /TV Series/);
  assert.doesNotMatch(divisionTable, /Active Slate/);
  assert.doesNotMatch(divisionTable, /Catalog Rev Earned/);
  assert.match(divisionTable, /Studio Facilities/);
  assert.doesNotMatch(divisionTable, /Distribution Arm/);

  const cons = consolidatedParentSummary(s);
  assert.equal(cons.subsidiaries.find((x) => x.name === "Northlight Pictures").newFilmCount, 1);
  assert.equal(cons.subsidiaries.find((x) => x.name === "Northlight Television").tvSeriesCount, 1);
});
