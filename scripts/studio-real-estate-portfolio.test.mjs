import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  FACILITY_NAME_POOLS,
  MAX_ASSET_TIER,
  REAL_ESTATE_CATALOG,
  REAL_ESTATE_TYPES,
  filterPortfolioAssets,
  groupPortfolioAssets,
  hasGenericRealEstateNames,
  isGenericRealEstateName,
  nextCreativeFacilityName,
  quoteUpgradeAllRealEstate,
  realEstateUpgradeCost,
  sortPortfolioAssets,
} from "../work/studio-empire/realestate.js";
import { realEstatePanel } from "../work/studio-empire/phase4a-ui.js";

function fresh(cash = 900000, seed = 91) {
  return create(
    {
      studio: "Lot House",
      producer: "Alex",
      year: 2020,
      level: 2,
      cash,
    },
    seed,
  );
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

test("every facility type has 8–12 distinct creative names and no #1 defaults", () => {
  assert.equal(REAL_ESTATE_TYPES.length, 17);
  const seen = new Set();
  for (const type of REAL_ESTATE_TYPES) {
    const pool = FACILITY_NAME_POOLS[type];
    assert.ok(Array.isArray(pool), type + " missing name pool");
    assert.ok(pool.length >= 8 && pool.length <= 12, type + " pool size " + pool.length);
    assert.equal(new Set(pool).size, pool.length, type + " pool has duplicates");
    for (const name of pool) {
      assert.doesNotMatch(name, /#\d+/);
      assert.equal(seen.has(name), false, "duplicate creative name across types: " + name);
      seen.add(name);
    }
  }
});

test("buy / build / lease auto-assign unused creative names across all 17 types", () => {
  let s = fresh(900000, 101);
  s.cash = 8000000;
  for (const type of REAL_ESTATE_TYPES) {
    s = command(s, "buyRealEstate", { type });
  }
  const bought = s.realEstate.assets;
  assert.equal(bought.length, 17);
  const names = bought.map((a) => a.name);
  assert.equal(new Set(names).size, names.length);
  for (const asset of bought) {
    assert.equal(isGenericRealEstateName(asset), false, asset.name);
    assert.doesNotMatch(asset.name, /#\d+/);
    assert.ok(FACILITY_NAME_POOLS[asset.type].includes(asset.name), asset.type + " got " + asset.name);
  }

  s = command(s, "constructRealEstate", { type: "soundstage" });
  const built = s.realEstate.assets.find((a) => a.status === "Constructing");
  assert.ok(FACILITY_NAME_POOLS.soundstage.includes(built.name));
  assert.notEqual(built.name, bought.find((a) => a.type === "soundstage").name);

  s = command(s, "leaseRealEstate", { type: "studio_lot" });
  const leased = s.realEstate.assets.find((a) => a.ownership === "Leased");
  assert.ok(FACILITY_NAME_POOLS.studio_lot.includes(leased.name));
  assert.doesNotMatch(leased.name, /^Leased /);
});

test("custom name override still wins for a single purchase", () => {
  let s = fresh(200000, 102);
  s = command(s, "buyRealEstate", { type: "studio_lot", name: "Austin's Private Lot" });
  assert.equal(s.realEstate.assets[0].name, "Austin's Private Lot");
});

test("name pool overflow appends a wing/campus suffix instead of #N", () => {
  let s = fresh(900000, 103);
  s.cash = 5000000;
  const poolSize = FACILITY_NAME_POOLS.indie_micro_stage.length;
  s = command(s, "buyRealEstate", { type: "indie_micro_stage", qty: poolSize });
  s = command(s, "buyRealEstate", { type: "indie_micro_stage" });
  const extra = s.realEstate.assets.at(-1);
  assert.match(extra.name, / · /);
  assert.doesNotMatch(extra.name, /#\d+/);
  assert.equal(isGenericRealEstateName(extra), false);
  const used = new Set(s.realEstate.assets.map((a) => a.name));
  assert.equal(used.size, s.realEstate.assets.length);
  assert.equal(nextCreativeFacilityName(s.realEstate, "indie_micro_stage").includes(" · "), true);
});

test("renameRealEstate updates a facility name and rejects blanks", () => {
  let s = fresh(200000, 104);
  s = command(s, "buyRealEstate", { type: "soundstage" });
  const id = s.realEstate.assets[0].id;
  s = command(s, "renameRealEstate", { id, name: "  Night Shift Stage  " });
  assert.equal(s.realEstate.assets[0].name, "Night Shift Stage");
  assert.throws(() => command(s, "renameRealEstate", { id, name: "   " }), /facility name/i);
});

test("rebrandGenericRealEstate upgrades legacy #N names and preserves custom names", () => {
  let s = fresh(400000, 105);
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  s = command(s, "leaseRealEstate", { type: "soundstage" });
  s = command(s, "buyRealEstate", { type: "screening_theater", name: "My Dailies Room" });
  s.realEstate.assets[0].name = "Studio Lot #1";
  s.realEstate.assets[1].name = "Leased Soundstage Complex #1";
  assert.equal(hasGenericRealEstateNames(s), true);

  const htmlBefore = realEstatePanel(s, { realEstateSubTab: "portfolio" }, h);
  assert.match(htmlBefore, /Give creative names/);

  s = command(s, "rebrandGenericRealEstate");
  assert.equal(s.realEstate.assets[0].name, FACILITY_NAME_POOLS.studio_lot[0]);
  assert.equal(s.realEstate.assets[1].name, FACILITY_NAME_POOLS.soundstage[0]);
  assert.equal(s.realEstate.assets[2].name, "My Dailies Room");
  assert.equal(hasGenericRealEstateNames(s), false);

  const htmlAfter = realEstatePanel(s, { realEstateSubTab: "portfolio" }, h);
  assert.doesNotMatch(htmlAfter, /Give creative names/);
  assert.match(htmlAfter, /Silverwood Backlot/);
  assert.match(htmlAfter, /Studio Lot/);
  assert.match(htmlAfter, /re-own-pill/);
});

test("upgradeAllRealEstate upgrades eligible owned facilities and skips the rest", () => {
  let s = fresh(900000, 106);
  s.cash = 2000000;
  s = command(s, "buyRealEstate", { type: "soundstage" });
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  s = command(s, "constructRealEstate", { type: "indie_micro_stage" });
  s = command(s, "leaseRealEstate", { type: "vfx_facility" });
  const maxId = s.realEstate.assets.find((a) => a.type === "studio_lot").id;
  for (let t = 1; t < MAX_ASSET_TIER; t++) s = command(s, "upgradeRealEstate", { id: maxId });

  const quote = quoteUpgradeAllRealEstate(s);
  assert.equal(quote.count, 1);
  assert.equal(quote.targets[0].type, "soundstage");
  const cost = realEstateUpgradeCost(quote.targets[0]);
  const before = s.cash;
  s = command(s, "upgradeAllRealEstate");
  assert.equal(s.realEstate.assets.find((a) => a.type === "soundstage").tier, 2);
  assert.equal(s.realEstate.assets.find((a) => a.type === "studio_lot").tier, MAX_ASSET_TIER);
  assert.equal(s.realEstate.assets.find((a) => a.type === "indie_micro_stage").tier, 1);
  assert.equal(s.realEstate.assets.find((a) => a.ownership === "Leased").tier, 1);
  assert.equal(before - s.cash, cost);

  let poor = command(fresh(100000, 107), "buyRealEstate", { type: "soundstage" });
  poor.cash = 5;
  assert.throws(() => command(poor, "upgradeAllRealEstate"), /Insufficient available cash/i);
  assert.equal(poor.realEstate.assets[0].tier, 1);
});

test("upgradeAllRealEstate can target a filtered id list", () => {
  let s = fresh(500000, 108);
  s = command(s, "buyRealEstate", { type: "soundstage" });
  s = command(s, "buyRealEstate", { type: "indie_micro_stage" });
  const only = s.realEstate.assets.find((a) => a.type === "indie_micro_stage").id;
  s = command(s, "upgradeAllRealEstate", { ids: String(only) });
  assert.equal(s.realEstate.assets.find((a) => a.type === "soundstage").tier, 1);
  assert.equal(s.realEstate.assets.find((a) => a.type === "indie_micro_stage").tier, 2);
});

test("portfolio filtering, sorting, and grouping helpers", () => {
  let s = fresh(900000, 109);
  s.cash = 2000000;
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  s = command(s, "leaseRealEstate", { type: "soundstage" });
  s = command(s, "constructRealEstate", { type: "vfx_facility" });
  s = command(s, "buyRealEstate", { type: "intl_campus" });
  const lot = s.realEstate.assets.find((a) => a.type === "studio_lot");
  s = command(s, "upgradeRealEstate", { id: lot.id });

  const owned = filterPortfolioAssets(s.realEstate.assets, { ownership: "owned" });
  assert.equal(owned.every((a) => a.ownership === "Owned"), true);
  const leased = filterPortfolioAssets(s.realEstate.assets, { ownership: "leased" });
  assert.equal(leased.length, 1);
  const filming = filterPortfolioAssets(s.realEstate.assets, { category: "filming" });
  assert.ok(filming.every((a) => REAL_ESTATE_CATALOG[a.type].category === "filming"));
  const constructing = filterPortfolioAssets(s.realEstate.assets, { status: "constructing" });
  assert.equal(constructing.length, 1);
  const upgradable = filterPortfolioAssets(s.realEstate.assets, { status: "upgradable" });
  assert.ok(upgradable.every((a) => a.ownership === "Owned" && a.status === "Operational" && a.tier < MAX_ASSET_TIER));
  const search = filterPortfolioAssets(s.realEstate.assets, { query: "silverwood" });
  assert.equal(search.length, 1);
  const typeSearch = filterPortfolioAssets(s.realEstate.assets, { query: "soundstage" });
  assert.equal(typeSearch.length, 1);

  const byName = sortPortfolioAssets(s.realEstate.assets, "name");
  const names = byName.map((a) => a.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
  const byTier = sortPortfolioAssets(s.realEstate.assets, "tier");
  assert.ok((byTier[0].tier || 1) >= (byTier.at(-1).tier || 1));
  const byBook = sortPortfolioAssets(s.realEstate.assets, "book");
  assert.ok(byBook[0].type === "intl_campus" || byBook[0].type === "studio_lot");

  const groups = groupPortfolioAssets(s.realEstate.assets);
  assert.equal(groups.length, 4);
  const lotGroup = groups.find((g) => g.type === "studio_lot");
  assert.equal(lotGroup.count, 1);
  assert.ok(lotGroup.slots >= 2);
  assert.ok(lotGroup.bookValue > 0);
  assert.ok(lotGroup.weeklyUpkeep > 0);
});

test("portfolio UI shows creative names, type subtitles, toolbar, rename, and grouped view", () => {
  let s = fresh(800000, 110);
  s.cash = 800000;
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  s = command(s, "leaseRealEstate", { type: "soundstage" });
  s = command(s, "buyRealEstate", { type: "vfx_facility" });

  const list = realEstatePanel(s, { realEstateSubTab: "portfolio" }, h);
  assert.match(list, /re-port-toolbar/);
  assert.match(list, /name="rePortfolioQuery"/);
  assert.match(list, /data-action="realEstateOwnership"/);
  assert.match(list, /name="rePortfolioCategory"/);
  assert.match(list, /name="rePortfolioStatus"/);
  assert.match(list, /name="rePortfolioSort"/);
  assert.match(list, /Group by Type/);
  assert.match(list, /Upgrade Upgradable \(\+1 Tier\)/);
  assert.match(list, /Silverwood Backlot/);
  assert.match(list, /re-type-meta/);
  assert.match(list, /Studio Lot/);
  assert.match(list, /data-action="promptRenameRealEstate"/);
  assert.match(list, /Owned/);
  assert.match(list, /Leased/);
  assert.doesNotMatch(list, /Studio Lot #1/);
  assert.match(list, /class="re-max-tier"|Upgrade · T/);
  assert.match(list, /data-action="promptSellRealEstate"/);

  const grouped = realEstatePanel(
    s,
    { realEstateSubTab: "portfolio", realEstateView: "grouped" },
    h,
  );
  assert.match(grouped, /class="re-group"/);
  assert.match(grouped, /facilit/);
  assert.match(grouped, /book/);

  const filtered = realEstatePanel(
    s,
    { realEstateSubTab: "portfolio", realEstateOwnership: "leased" },
    h,
  );
  assert.match(filtered, /Stage 19 Complex|Echo Park Stages|Ironworks Soundstage/);
  assert.doesNotMatch(filtered, /Silverwood Backlot/);

  const renaming = realEstatePanel(
    s,
    { realEstateSubTab: "portfolio", realEstateRenamingId: s.realEstate.assets[0].id },
    h,
  );
  assert.match(renaming, /data-action="renameRealEstate"/);
  assert.match(renaming, /data-action="cancelRenameRealEstate"/);
});
