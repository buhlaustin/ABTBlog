import test from "node:test";
import assert from "node:assert/strict";
import { clamp, create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { studioValuation } from "../work/studio-empire/production.js";
import { computeBalanceSheet } from "../work/studio-empire/corporate.js";
import {
  MAX_ASSET_TIER,
  REAL_ESTATE_CATALOG,
  assetAppreciationPct,
  assetBookValue,
  assetCapitalBasis,
  realEstateAppreciationPct,
  realEstateBookValue,
  realEstateUpgradeCost,
} from "../work/studio-empire/realestate.js";
import { realEstatePanel } from "../work/studio-empire/phase4a-ui.js";

function fresh(cash = 2000000, seed = 77) {
  const s = create(
    {
      studio: "Basis House",
      producer: "Morgan",
      year: 2018,
      level: 2,
      cash: Math.min(cash, 1000000),
    },
    seed,
  );
  s.cash = cash;
  s.rules = { ...(s.rules || {}), unlimited: true, noIndustryEvents: true };
  return s;
}

function advanceYears(s, years) {
  for (let i = 0; i < years; i++) {
    const before = s.week;
    s = command(s, "advance", { weeks: 52 });
    assert.equal(s.week, before + 52, "expected a full year of weekly ticks");
  }
  return s;
}

function cumulativeSpend(type, tier) {
  const spec = REAL_ESTATE_CATALOG[type];
  let spent = spec.buyCost;
  for (let t = 1; t < tier; t++) {
    spent += Math.round(spec.buyCost * 0.42 * t);
  }
  return spent;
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
    '<form data-action="' + action + '" data-id="' + id + '">' + html + "<button class=\"gold\">" + label + "</button></form>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  esc: (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  money: (n) => "$" + Math.round(Number(n) || 0).toLocaleString("en-US"),
};

test("buying and upgrading T1–T5 keeps 100% of purchase + upgrade spend in book value", () => {
  let s = fresh(4000000, 11);
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  const id = s.realEstate.assets[0].id;
  const spec = REAL_ESTATE_CATALOG.studio_lot;

  for (let tier = 1; tier <= MAX_ASSET_TIER; tier++) {
    const asset = s.realEstate.assets.find((a) => a.id === id);
    const expected = cumulativeSpend("studio_lot", tier);
    assert.equal(asset.tier, tier);
    assert.equal(assetCapitalBasis(asset), expected);
    assert.equal(assetBookValue(asset), expected, "T" + tier + " book value should equal capital spent");
    assert.equal(realEstateBookValue(s), expected);
    assert.equal(asset.costBasis, expected, "recorded costBasis should match cumulative spend");
    assert.equal(assetAppreciationPct(asset), 0);
    if (tier < MAX_ASSET_TIER) {
      assert.equal(realEstateUpgradeCost(asset), Math.round(spec.buyCost * 0.42 * tier));
      s = command(s, "upgradeRealEstate", { id });
    }
  }

  const t5 = s.realEstate.assets.find((a) => a.id === id);
  const t5Spend = cumulativeSpend("studio_lot", 5);
  const oldHaircutT5 = Math.round(spec.buyCost * 0.85 * (1 + 4 * 0.45));
  assert.ok(t5Spend > oldHaircutT5, "T5 capital basis is well above the old haircut valuation");
  assert.equal(assetBookValue(t5), t5Spend);

  const val = studioValuation(s);
  const bs = computeBalanceSheet(s);
  assert.ok(val.facilities >= realEstateBookValue(s), "studio valuation includes full real-estate book value");
  assert.equal(bs.assets.infrastructure, val.facilities);
  assert.equal(bs.reconciles, true);

  const html = realEstatePanel(s, { realEstateSubTab: "portfolio" }, h);
  assert.match(html, new RegExp("\\$" + t5Spend.toLocaleString("en-US")));
  assert.doesNotMatch(html, /Book value · \+\d+%/);
});

test("owned book value compounds upward from full capital basis with inflation", () => {
  let s = fresh(4000000, 22);
  s = command(s, "buyRealEstate", { type: "soundstage" });
  const id = s.realEstate.assets[0].id;
  for (let tier = 1; tier < MAX_ASSET_TIER; tier++) {
    s = command(s, "upgradeRealEstate", { id });
  }
  const start = s.realEstate.assets.find((a) => a.id === id);
  const basis = cumulativeSpend("soundstage", 5);
  assert.equal(assetBookValue(start), basis);
  assert.equal(start.appreciationFactor, 1);

  s = advanceYears(s, 4);
  const later = s.realEstate.assets.find((a) => a.id === id);
  assert.ok(later.appreciationFactor > 1);
  assert.equal(assetBookValue(later), Math.round(basis * later.appreciationFactor));
  assert.ok(assetBookValue(later) > basis);
  assert.equal(assetAppreciationPct(later), Math.max(0, Math.round((later.appreciationFactor - 1) * 100)));
  assert.ok(realEstateAppreciationPct(s) > 0);

  const html = realEstatePanel(s, { realEstateSubTab: "portfolio" }, h);
  assert.match(html, /re-appreciate/);
  assert.match(html, /\+\d+%/);
  assert.match(html, /Book value · \+\d+%/);

  const proceedsExpected = assetBookValue(later);
  const cashBefore = s.cash;
  s = command(s, "sellRealEstate", { id });
  assert.equal(s.cash - cashBefore, proceedsExpected);
  assert.ok(proceedsExpected > basis, "sale proceeds include inflation above the capital basis");
});

function constructingPct(asset) {
  if (!asset.buildTotal) return 0.5;
  return clamp(1 - (asset.buildLeft || 0) / asset.buildTotal, 0.25, 0.95);
}

test("constructing assets still prorate capital basis by build completion", () => {
  let s = fresh(500000, 33);
  s = command(s, "constructRealEstate", { type: "studio_lot" });
  const building = s.realEstate.assets.find((a) => a.type === "studio_lot");
  assert.equal(building.status, "Constructing");
  const basis = REAL_ESTATE_CATALOG.studio_lot.buyCost;
  assert.equal(assetCapitalBasis(building), basis);
  assert.equal(assetBookValue(building), Math.round(basis * constructingPct(building)));

  s = command(s, "advance", { weeks: 18 });
  const mid = s.realEstate.assets.find((a) => a.id === building.id);
  assert.equal(mid.status, "Constructing");
  assert.equal(assetBookValue(mid), Math.round(basis * constructingPct(mid)));
  assert.ok(assetBookValue(mid) >= assetBookValue(building));
  assert.equal(assetAppreciationPct(mid), 0);

  s = command(s, "advance", { weeks: mid.buildLeft });
  const done = s.realEstate.assets.find((a) => a.id === building.id);
  assert.equal(done.status, "Operational");
  assert.equal(assetBookValue(done), basis);
});

test("bookValueOverride still wins for acquired or special properties", () => {
  let s = fresh(400000, 44);
  s = command(s, "buyRealEstate", { type: "soundstage" });
  const asset = s.realEstate.assets[0];
  asset.bookValueOverride = 9100;
  assert.equal(assetCapitalBasis(asset), 9100);
  assert.equal(assetBookValue(asset), 9100);
});
