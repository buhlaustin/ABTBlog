import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { getVenueAndHrModifiers } from "../work/studio-empire/corporate-life.js";
import { filmingCapacity, postCapacity } from "../work/studio-empire/production.js";
import {
  MARKET_REAL_ESTATE_TYPES,
  REAL_ESTATE_CATALOG,
  REAL_ESTATE_NAME_POOLS,
  REAL_ESTATE_TYPES,
  assetFilmingSlots,
  assetPostSlots,
  totalOwnedFilmingSlots,
  totalOwnedPostSlots,
} from "../work/studio-empire/realestate.js";
import { realEstatePanel } from "../work/studio-empire/phase4a-ui.js";

const TYPE = "hollywood_studios_lot";
const STUDIO_LOT_KEYS = Object.keys(REAL_ESTATE_CATALOG.studio_lot);

function fresh(cash = 4000000, seed = 77) {
  const s = create(
    {
      studio: "Hollywood House",
      producer: "Avery",
      year: 2020,
      level: 2,
      cash: Math.min(cash, 1000000),
    },
    seed,
  );
  s.cash = cash;
  s.rules = { ...(s.rules || {}), unlimited: true, noIndustryEvents: true };
  return s;
}

const h = {
  panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
  stats: (items) =>
    '<div class="stats">' +
    items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") +
    "</div>",
  table: (cols, rows) =>
    rows.length
      ? '<div class="scroll"><table><thead><tr>' +
        cols
          .split("|")
          .map((c) => "<th>" + c + "</th>")
          .join("") +
        "</tr></thead><tbody>" +
        rows.map((row) => "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
        "</tbody></table></div>"
      : "<p>No entries yet.</p>",
  form: (action, html, label, id = "") =>
    '<form data-action="' + action + '" data-id="' + id + '">' + html + '<button class="gold">' + label + "</button></form>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  esc: (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  money: (n) => "$" + Math.round(Number(n) || 0).toLocaleString("en-US"),
};

test("Hollywood Studios Lot follows the studio_lot catalog shape and flagship economics", () => {
  const spec = REAL_ESTATE_CATALOG[TYPE];
  const lot = REAL_ESTATE_CATALOG.studio_lot;
  assert.ok(spec, "hollywood_studios_lot missing from catalog");
  assert.deepEqual(Object.keys(spec), STUDIO_LOT_KEYS);
  assert.equal(spec.type, TYPE);
  assert.equal(spec.name, "Hollywood Studios Lot");
  assert.equal(spec.category, "filming");
  assert.equal(spec.filmingSlots, 14);
  assert.equal(spec.postSlots, 8);
  assert.equal(spec.buyCost, 2500000);
  assert.equal(spec.buildCost, Math.round(spec.buyCost * 0.75));
  assert.equal(spec.buildWeeks, 104);
  assert.ok(spec.leaseWeekly > lot.leaseWeekly);
  assert.ok(spec.upkeepWeekly > lot.upkeepWeekly);
  assert.ok(spec.rentalRateWeekly > lot.rentalRateWeekly);
  assert.match(spec.description, /\+14 filming slots/);
  assert.match(spec.description, /\+8 post slots/);
  assert.ok(REAL_ESTATE_TYPES.includes(TYPE));
  assert.ok(MARKET_REAL_ESTATE_TYPES.includes(TYPE));

  const regular = REAL_ESTATE_TYPES.map((type) => REAL_ESTATE_CATALOG[type]).filter((entry) => entry.type !== TYPE);
  assert.ok(spec.qualityBonus > Math.max(...regular.map((entry) => entry.qualityBonus)));
  assert.ok(spec.speedBonus > Math.max(...regular.map((entry) => entry.speedBonus)));
  assert.ok(spec.costDiscount > Math.max(...regular.map((entry) => entry.costDiscount)));
  assert.ok(spec.qualityBonus <= 8);
  assert.ok(spec.speedBonus <= 0.15);
  assert.ok(spec.costDiscount <= 0.12);

  const pool = REAL_ESTATE_NAME_POOLS[TYPE];
  assert.ok(Array.isArray(pool) && pool.length >= 8 && pool.length <= 12);
});

test("Hollywood Studios Lot can be bought, built, leased, and sold", () => {
  let bought = fresh(4000000, 81);
  const buyBefore = bought.cash;
  bought = command(bought, "buyRealEstate", { type: TYPE });
  const owned = bought.realEstate.assets.find((a) => a.type === TYPE);
  assert.equal(owned.ownership, "Owned");
  assert.equal(owned.status, "Operational");
  assert.equal(buyBefore - bought.cash, REAL_ESTATE_CATALOG[TYPE].buyCost);
  assert.ok(REAL_ESTATE_NAME_POOLS[TYPE].includes(owned.name));
  assert.equal(assetFilmingSlots(owned), 14);
  assert.equal(assetPostSlots(owned), 8);
  assert.equal(totalOwnedFilmingSlots(bought), 14);
  assert.equal(totalOwnedPostSlots(bought), 8);
  assert.equal(filmingCapacity(bought), 14);
  assert.ok(postCapacity(bought) >= 8);

  const soldCash = bought.cash;
  bought = command(bought, "sellRealEstate", { id: owned.id });
  assert.equal(bought.realEstate.assets.filter((a) => a.type === TYPE).length, 0);
  assert.ok(bought.cash > soldCash);

  let built = fresh(4000000, 82);
  const buildBefore = built.cash;
  built = command(built, "constructRealEstate", { type: TYPE });
  const building = built.realEstate.assets.find((a) => a.type === TYPE);
  assert.equal(building.status, "Constructing");
  assert.equal(building.buildLeft, 104);
  assert.equal(buildBefore - built.cash, REAL_ESTATE_CATALOG[TYPE].buildCost);
  built = command(built, "advance", { weeks: 52 });
  built = command(built, "advance", { weeks: 52 });
  const finished = built.realEstate.assets.find((a) => a.id === building.id);
  assert.equal(finished.status, "Operational");
  assert.equal(assetFilmingSlots(finished), 14);
  assert.equal(assetPostSlots(finished), 8);

  let leased = fresh(4000000, 83);
  const leaseBefore = leased.cash;
  leased = command(leased, "leaseRealEstate", { type: TYPE });
  const lease = leased.realEstate.assets.find((a) => a.type === TYPE);
  assert.equal(lease.ownership, "Leased");
  assert.equal(lease.status, "Operational");
  assert.equal(leaseBefore - leased.cash, REAL_ESTATE_CATALOG[TYPE].leaseWeekly * 4);
  assert.equal(assetFilmingSlots(lease), 14);
  assert.equal(assetPostSlots(lease), 8);
  leased = command(leased, "sellRealEstate", { id: lease.id });
  assert.equal(leased.realEstate.assets.filter((a) => a.type === TYPE).length, 0);
});

test("Hollywood Studios Lot counts as a studio-lot campus and appears in Acquire & Build", () => {
  let s = fresh(4000000, 84);
  s = command(s, "buyRealEstate", { type: TYPE });
  const mods = getVenueAndHrModifiers(s);
  assert.equal(mods.hasCampusFacility, true);

  const acquire = realEstatePanel(s, { realEstateSubTab: "acquire" }, h);
  assert.match(acquire, /Hollywood Studios Lot/);
  assert.match(acquire, /\+14f \/ \+8p/);
  assert.match(acquire, /data-action="buyRealEstate"[^>]*data-id="hollywood_studios_lot\|1"/);

  const portfolio = realEstatePanel(s, { realEstateSubTab: "portfolio" }, h);
  assert.match(portfolio, /Hollywood Studios Lot/);
  assert.match(portfolio, /\+14f \/ \+8p/);
});

test("older saves without Hollywood Studios Lot still load, and saves that own one keep the campus", () => {
  let older = fresh(200000, 85);
  older.rules = { noIndustryEvents: true };
  older.cash = 200000;
  older = command(older, "buyRealEstate", { type: "studio_lot" });
  const snapshot = JSON.parse(JSON.stringify(older));
  assert.equal(
    snapshot.realEstate.assets.some((a) => a.type === TYPE),
    false,
  );
  const loaded = migrate(snapshot);
  assert.equal(loaded.realEstate.assets[0].type, "studio_lot");
  assert.equal(assetFilmingSlots(loaded.realEstate.assets[0]), 2);
  assert.equal(getVenueAndHrModifiers(loaded).hasCampusFacility, true);

  let owned = fresh(4000000, 86);
  owned = command(owned, "buyRealEstate", { type: TYPE });
  const ownedSave = migrate(JSON.parse(JSON.stringify(owned)));
  const campus = ownedSave.realEstate.assets.find((a) => a.type === TYPE);
  assert.ok(campus);
  assert.equal(assetFilmingSlots(campus), 14);
  assert.equal(assetPostSlots(campus), 8);
  assert.equal(totalOwnedFilmingSlots(ownedSave), 14);
  assert.equal(totalOwnedPostSlots(ownedSave), 8);
});
