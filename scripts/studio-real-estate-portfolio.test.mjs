import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  MAX_ASSET_TIER,
  REAL_ESTATE_CATALOG,
  REAL_ESTATE_NAME_POOLS,
  REAL_ESTATE_TYPES,
  autoUpgradeCashBuffer,
  filterPortfolioAssets,
  groupPortfolioAssets,
  hasGenericRealEstateNames,
  isGenericRealEstateName,
  organizePortfolioAssets,
  portfolioUpgradeQuote,
  realEstateMaxUpgradeCost,
  realEstateUpgradeCost,
  sortPortfolioAssets,
} from "../work/studio-empire/realestate.js";

function fresh(cash = 900000, seed = 91) {
  const s = create(
    {
      studio: "Name House",
      producer: "Riley",
      year: 2020,
      level: 2,
      cash: Math.min(cash, 1000000),
    },
    seed,
  );
  if (cash > s.cash) s.cash = cash;
  return s;
}

test("every facility type has a curated name pool of 8–12 distinct names", () => {
  assert.equal(REAL_ESTATE_TYPES.length, 17);
  for (const type of REAL_ESTATE_TYPES) {
    const pool = REAL_ESTATE_NAME_POOLS[type];
    assert.ok(Array.isArray(pool), type + " missing name pool");
    assert.ok(pool.length >= 8 && pool.length <= 12, type + " pool size " + pool.length);
    assert.equal(new Set(pool).size, pool.length, type + " pool has duplicate names");
    for (const name of pool) {
      assert.doesNotMatch(name, /#\d+/);
      assert.ok(name.length >= 8, type + " name too short: " + name);
    }
  }
});

function numbersInName(name) {
  return [...String(name).matchAll(/\d+/g)].map((m) => Number(m[0]));
}

test("name pools never imply earlier numbered facilities", () => {
  for (const type of REAL_ESTATE_TYPES) {
    const pool = REAL_ESTATE_NAME_POOLS[type];
    const firstNums = numbersInName(pool[0]);
    assert.ok(
      firstNums.every((n) => n <= 1),
      type + " first facility name must not contain a number > 1: " + pool[0],
    );

    const numbered = pool
      .map((name, index) => ({ name, index, nums: numbersInName(name) }))
      .filter((entry) => entry.nums.length > 0);
    const hasArbitraryHigh = numbered.some((entry) => entry.nums.some((n) => n > 1));
    if (!hasArbitraryHigh) {
      for (const entry of numbered) {
        assert.ok(
          entry.nums.every((n) => n <= 1),
          type + " pool entry has arbitrary number > 1: " + entry.name,
        );
      }
      continue;
    }

    numbered.forEach((entry, seqIndex) => {
      assert.equal(entry.nums.length, 1, type + " sequential names should carry one number: " + entry.name);
      assert.equal(
        entry.nums[0],
        seqIndex + 1,
        type + " numbered names must count sequentially from 1: " + entry.name,
      );
    });
  }

  let s = fresh(900000, 101);
  s.cash = 2000000;
  for (const type of REAL_ESTATE_TYPES) {
    s = command(s, "buyRealEstate", { type });
    const first = s.realEstate.assets.find((a) => a.type === type);
    assert.ok(
      numbersInName(first.name).every((n) => n <= 1),
      type + " first purchased facility has number > 1: " + first.name,
    );
  }
});

test("buy / build / lease assign unused creative names and honor custom overrides", () => {
  let s = fresh(900000, 91);
  s.cash = 2000000;
  for (const type of REAL_ESTATE_TYPES) {
    s = command(s, "buyRealEstate", { type });
  }
  const owned = s.realEstate.assets.filter((a) => a.ownership === "Owned");
  assert.equal(owned.length, 17);
  for (const asset of owned) {
    assert.equal(isGenericRealEstateName(asset), false, asset.name);
    assert.doesNotMatch(asset.name, /#\d+/);
    assert.ok(REAL_ESTATE_NAME_POOLS[asset.type].includes(asset.name), asset.type + " got " + asset.name);
  }
  assert.equal(new Set(owned.map((a) => a.name)).size, owned.length);

  s = command(s, "constructRealEstate", { type: "soundstage" });
  const built = s.realEstate.assets.find((a) => a.status === "Constructing");
  assert.equal(built.name, REAL_ESTATE_NAME_POOLS.soundstage[1]);

  s = command(s, "leaseRealEstate", { type: "studio_lot" });
  const leased = s.realEstate.assets.find((a) => a.ownership === "Leased");
  assert.equal(leased.name, REAL_ESTATE_NAME_POOLS.studio_lot[1]);
  assert.doesNotMatch(leased.name, /^Leased /);

  s = command(s, "buyRealEstate", { type: "screening_theater", name: "My Private Room" });
  assert.equal(s.realEstate.assets.at(-1).name, "My Private Room");
});

test("name pools overflow with wing/campus suffixes instead of #N", () => {
  let s = fresh(900000, 92);
  s.cash = 2000000;
  const pool = REAL_ESTATE_NAME_POOLS.soundstage;
  s = command(s, "buyRealEstate", { type: "soundstage", qty: pool.length });
  s = command(s, "buyRealEstate", { type: "soundstage" });
  const extra = s.realEstate.assets.at(-1);
  assert.match(extra.name, / · /);
  assert.doesNotMatch(extra.name, /#\d+/);
  assert.equal(isGenericRealEstateName(extra), false);
  const names = s.realEstate.assets.map((a) => a.name);
  assert.equal(new Set(names).size, names.length);
});

test("renameRealEstate updates a facility name and rejects blanks", () => {
  let s = fresh(100000, 93);
  s = command(s, "buyRealEstate", { type: "vfx_facility" });
  const id = s.realEstate.assets[0].id;
  s = command(s, "renameRealEstate", { id, name: "  Night Shift Forge  " });
  assert.equal(s.realEstate.assets[0].name, "Night Shift Forge");
  assert.throws(() => command(s, "renameRealEstate", { id, name: "   " }), /facility name/i);
});

test("rebrandGenericRealEstate replaces generic #N names and preserves custom names", () => {
  let s = fresh(200000, 94);
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  s = command(s, "buyRealEstate", { type: "soundstage" });
  s = command(s, "leaseRealEstate", { type: "soundstage" });
  s.realEstate.assets[0].name = "Studio Lot #1";
  s.realEstate.assets[1].name = "Night Shift Stage";
  s.realEstate.assets[2].name = "Leased Soundstage Complex #1";
  assert.equal(hasGenericRealEstateNames(s), true);

  s = command(s, "rebrandGenericRealEstate");
  assert.equal(s.realEstate.assets[0].name, REAL_ESTATE_NAME_POOLS.studio_lot[0]);
  assert.equal(s.realEstate.assets[1].name, "Night Shift Stage");
  assert.equal(isGenericRealEstateName(s.realEstate.assets[2]), false);
  assert.notEqual(s.realEstate.assets[2].name, "Leased Soundstage Complex #1");
  assert.equal(hasGenericRealEstateNames(s), false);
  assert.throws(() => command(s, "rebrandGenericRealEstate"), /No generic facility names/i);
});

test("upgradeAllRealEstate step and max skip leased, constructing, and max-tier assets", () => {
  let s = fresh(900000, 95);
  s.cash = 5000000;
  s = command(s, "buyRealEstate", { type: "soundstage" });
  s = command(s, "constructRealEstate", { type: "indie_micro_stage" });
  s = command(s, "leaseRealEstate", { type: "soundstage" });
  s = command(s, "buyRealEstate", { type: "screening_theater" });
  const maxedId = s.realEstate.assets.find((a) => a.type === "screening_theater").id;
  for (let t = 1; t < MAX_ASSET_TIER; t++) s = command(s, "upgradeRealEstate", { id: maxedId });

  const quote = portfolioUpgradeQuote(s, "step");
  assert.equal(quote.count, 1);
  const stage = s.realEstate.assets.find((a) => a.type === "soundstage" && a.ownership === "Owned");
  assert.equal(quote.cost, realEstateUpgradeCost(stage));

  const cashBefore = s.cash;
  s = command(s, "upgradeAllRealEstate", { mode: "step" });
  assert.equal(s.realEstate.assets.find((a) => a.id === stage.id).tier, 2);
  assert.equal(s.realEstate.assets.find((a) => a.status === "Constructing").tier, 1);
  assert.equal(s.realEstate.assets.find((a) => a.ownership === "Leased").tier, 1);
  assert.equal(s.realEstate.assets.find((a) => a.id === maxedId).tier, MAX_ASSET_TIER);
  assert.equal(cashBefore - s.cash, quote.cost);

  const maxQuote = portfolioUpgradeQuote(s, "max");
  const afterStep = s.realEstate.assets.find((a) => a.id === stage.id);
  assert.equal(maxQuote.count, 1);
  assert.equal(maxQuote.cost, realEstateMaxUpgradeCost(afterStep));
  s = command(s, "upgradeAllRealEstate", { mode: "max" });
  assert.equal(s.realEstate.assets.find((a) => a.id === stage.id).tier, MAX_ASSET_TIER);
  assert.throws(() => command(s, "upgradeAllRealEstate", { mode: "step" }), /No owned operational facilities/i);
});

test("upgradeAllRealEstate refuses a batch the studio cannot afford", () => {
  let s = fresh(100000, 96);
  s = command(s, "buyRealEstate", { type: "soundstage" });
  const cost = realEstateUpgradeCost(s.realEstate.assets[0]);
  s.cash = Math.max(0, cost - 1);
  assert.throws(() => command(s, "upgradeAllRealEstate", { mode: "step" }), /Insufficient available cash/i);
  assert.equal(s.realEstate.assets[0].tier, 1);
});

test("auto-upgrade stays off by default and never bankrupts a normal save", () => {
  let s = fresh(80000, 97);
  s = command(s, "buyRealEstate", { type: "screening_theater" });
  assert.equal(s.realEstate.autoUpgradeEnabled, false);
  const cashAfterBuy = s.cash;
  s = command(s, "advance", { weeks: 1 });
  assert.equal(s.realEstate.assets[0].tier, 1);
  assert.ok(s.cash < cashAfterBuy);

  s = command(s, "toggleAutoUpgradeRealEstate", { enabled: true });
  assert.equal(s.realEstate.autoUpgradeEnabled, true);
  const cheap = realEstateUpgradeCost(s.realEstate.assets[0]);
  s.cash = autoUpgradeCashBuffer(s) + cheap - 1;
  const before = s.cash;
  s = command(s, "advance", { weeks: 1 });
  assert.equal(s.realEstate.assets[0].tier, 1, "auto-upgrade must keep the cash buffer");
  assert.ok(s.cash > 0);
  assert.ok(s.cash <= before);

  s.cash = autoUpgradeCashBuffer(s) + cheap + 50000;
  s = command(s, "advance", { weeks: 1 });
  assert.ok(s.realEstate.assets[0].tier > 1);
  assert.ok(s.cash >= autoUpgradeCashBuffer(s) - 1);
});

test("auto-upgrade can spend freely in unlimited sandbox", () => {
  let s = fresh(1000, 98);
  s.rules = { ...(s.rules || {}), unlimited: true };
  s = command(s, "buyRealEstate", { type: "screening_theater" });
  s = command(s, "toggleAutoUpgradeRealEstate", { enabled: "1" });
  s.cash = 0;
  s = command(s, "advance", { weeks: 1 });
  assert.ok(s.realEstate.assets[0].tier > 1);
});

test("portfolio filtering, sorting, and grouping helpers", () => {
  let s = fresh(900000, 99);
  s.cash = 2000000;
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  s = command(s, "buyRealEstate", { type: "soundstage" });
  s = command(s, "leaseRealEstate", { type: "vfx_facility" });
  s = command(s, "constructRealEstate", { type: "post_facility" });
  const lot = s.realEstate.assets.find((a) => a.type === "studio_lot");
  s = command(s, "upgradeRealEstate", { id: lot.id });

  const owned = filterPortfolioAssets(s.realEstate.assets, { ownership: "owned" });
  assert.equal(owned.length, 3);
  const leased = filterPortfolioAssets(s.realEstate.assets, { ownership: "leased" });
  assert.equal(leased.length, 1);
  const filming = filterPortfolioAssets(s.realEstate.assets, { category: "filming" });
  assert.ok(filming.every((a) => REAL_ESTATE_CATALOG[a.type].category === "filming"));
  const constructing = filterPortfolioAssets(s.realEstate.assets, { status: "constructing" });
  assert.equal(constructing.length, 1);
  const upgradable = filterPortfolioAssets(s.realEstate.assets, { status: "upgradable" });
  assert.ok(upgradable.every((a) => a.ownership === "Owned" && a.status === "Operational"));
  const searched = filterPortfolioAssets(s.realEstate.assets, { query: "vfx" });
  assert.equal(searched.length, 1);

  const byName = sortPortfolioAssets(s.realEstate.assets, "name");
  const names = byName.map((a) => a.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
  const byTier = sortPortfolioAssets(s.realEstate.assets, "tier");
  assert.equal(byTier[0].id, lot.id);

  const grouped = groupPortfolioAssets(s.realEstate.assets, "default");
  assert.ok(grouped.length >= 4);
  const lotGroup = grouped.find((g) => g.type === "studio_lot");
  assert.equal(lotGroup.count, 1);
  assert.ok(lotGroup.filmingSlots >= 2);
  assert.ok(lotGroup.bookValue > 0);

  const organized = organizePortfolioAssets(s, {
    realEstateOwnership: "owned",
    realEstateView: "group",
    realEstateSort: "name",
  });
  assert.equal(organized.filters.view, "group");
  assert.ok(organized.assets.every((a) => a.ownership === "Owned"));
  assert.ok(organized.groups.every((g) => g.assets.every((a) => a.ownership === "Owned")));
});
