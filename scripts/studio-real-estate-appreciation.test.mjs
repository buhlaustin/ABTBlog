import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  annualRealEstateAppreciationRate,
  assetAppreciationPct,
  assetBookValue,
  initRealEstate,
  realEstateAppreciationPct,
  realEstateBookValue,
} from "../work/studio-empire/realestate.js";
import { realEstatePanel } from "../work/studio-empire/phase4a-ui.js";

function fresh(cash = 900000, seed = 77) {
  const s = create(
    {
      studio: "Holdings House",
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

test("owned operational facilities appreciate over multiple years and sell for the appreciated book value", () => {
  let s = fresh(800000, 101);
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  s = command(s, "buyRealEstate", { type: "post_facility" });
  const lot = s.realEstate.assets.find((a) => a.type === "studio_lot");
  const post = s.realEstate.assets.find((a) => a.type === "post_facility");
  const lotStart = assetBookValue(lot);
  const postStart = assetBookValue(post);
  const portfolioStart = realEstateBookValue(s);
  assert.equal(lot.appreciationFactor, 1);
  assert.equal(assetAppreciationPct(lot), 0);

  s = advanceYears(s, 4);
  const lotNow = s.realEstate.assets.find((a) => a.id === lot.id);
  const postNow = s.realEstate.assets.find((a) => a.id === post.id);
  assert.ok(assetBookValue(lotNow) > lotStart, "studio lot book value should rise");
  assert.ok(assetBookValue(postNow) > postStart, "post facility book value should rise");
  assert.ok(realEstateBookValue(s) > portfolioStart, "portfolio book value should rise");
  assert.ok(lotNow.appreciationFactor > postNow.appreciationFactor, "land-heavy lots should outpace interior post rooms");
  assert.ok(assetAppreciationPct(lotNow) > 0);
  assert.ok(realEstateAppreciationPct(s) > 0);

  const html = realEstatePanel(s, { realEstateSubTab: "portfolio" }, h);
  assert.match(html, /re-appreciate/);
  assert.match(html, /\+\d+%/);
  assert.match(html, /Book value · \+\d+%/);

  const proceedsExpected = assetBookValue(lotNow);
  const cashBefore = s.cash;
  s = command(s, "sellRealEstate", { id: lotNow.id });
  assert.equal(s.cash - cashBefore, proceedsExpected);
  assert.ok(proceedsExpected > lotStart, "sale proceeds should include appreciation");
});

test("leased and constructing facilities do not appreciate before they are owned and operational", () => {
  let s = fresh(800000, 202);
  s = command(s, "leaseRealEstate", { type: "soundstage" });
  const leased = s.realEstate.assets.find((a) => a.ownership === "Leased");
  const leasedFactor = leased.appreciationFactor;

  s = command(s, "advance", { weeks: 40 });
  s = command(s, "constructRealEstate", { type: "studio_lot" });
  s = command(s, "constructRealEstate", { type: "backlot_ranch" });
  const lot = s.realEstate.assets.find((a) => a.type === "studio_lot");
  const ranch = s.realEstate.assets.find((a) => a.type === "backlot_ranch");
  const lotBook = assetBookValue(lot);

  s = command(s, "advance", { weeks: 20 });
  const leasedMid = s.realEstate.assets.find((a) => a.id === leased.id);
  const lotMid = s.realEstate.assets.find((a) => a.id === lot.id);
  const ranchMid = s.realEstate.assets.find((a) => a.id === ranch.id);
  assert.equal(s.week, 60);
  assert.equal(lotMid.status, "Constructing");
  assert.equal(ranchMid.status, "Constructing");
  assert.equal(assetBookValue(leasedMid), 0);
  assert.equal(leasedMid.appreciationFactor, leasedFactor);
  assert.equal(lotMid.appreciationFactor, 1);
  assert.equal(ranchMid.appreciationFactor, 1);
  assert.ok(assetBookValue(lotMid) >= lotBook, "construction progress can raise book value");
  assert.equal(assetAppreciationPct(lotMid), 0);
  assert.equal(assetAppreciationPct(ranchMid), 0);

  s = command(s, "advance", { weeks: 16 });
  const leasedLater = s.realEstate.assets.find((a) => a.id === leased.id);
  const lotDone = s.realEstate.assets.find((a) => a.id === lot.id);
  const ranchDone = s.realEstate.assets.find((a) => a.id === ranch.id);
  assert.equal(lotDone.status, "Operational");
  assert.equal(ranchDone.status, "Operational");
  assert.equal(assetBookValue(leasedLater), 0);
  assert.equal(leasedLater.appreciationFactor, 1);
  assert.equal(lotDone.appreciationFactor, 1, "appreciation starts only after the facility is operational");
  assert.equal(ranchDone.appreciationFactor, 1, "crossing a year while building must not appreciate early");

  const operationalBook = assetBookValue(ranchDone);
  s = advanceYears(s, 2);
  const ranchLater = s.realEstate.assets.find((a) => a.id === ranch.id);
  assert.ok(ranchLater.appreciationFactor > 1);
  assert.ok(assetBookValue(ranchLater) > operationalBook);
  assert.equal(assetBookValue(s.realEstate.assets.find((a) => a.id === leased.id)), 0);
});

test("legacy saves without appreciation fields load safely and appreciate going forward", () => {
  let s = fresh(500000, 303);
  s = command(s, "buyRealEstate", { type: "soundstage" });
  const asset = s.realEstate.assets[0];
  const startBook = assetBookValue(asset);
  delete asset.appreciationFactor;
  delete asset.acquiredYear;
  delete asset.lastAppreciationYear;

  const loaded = migrate(structuredClone(s));
  const restored = loaded.realEstate.assets[0];
  assert.equal(restored.appreciationFactor, 1);
  assert.equal(typeof restored.lastAppreciationYear, "number");
  assert.equal(assetBookValue(restored), startBook);

  let next = advanceYears(loaded, 3);
  const grown = next.realEstate.assets[0];
  assert.ok(grown.appreciationFactor > 1);
  assert.ok(assetBookValue(grown) > startBook);
  assert.ok(realEstateBookValue(next) > startBook);
});

test("legacy bookValueOverride facilities appreciate once operational", () => {
  let s = fresh(400000, 404);
  initRealEstate(s);
  s.realEstate.assets.push({
    id: s.realEstate.nextId++,
    type: "soundstage",
    name: "Legacy Stage",
    ownership: "Owned",
    status: "Operational",
    tier: 1,
    purchasedWeek: 0,
    buildTotal: 0,
    buildLeft: 0,
    costBasis: 14000,
    bookValueOverride: 9100,
  });
  initRealEstate(s);
  const legacy = s.realEstate.assets[0];
  assert.equal(assetBookValue(legacy), 9100);

  s = advanceYears(s, 3);
  const appreciated = s.realEstate.assets[0];
  assert.ok(appreciated.appreciationFactor > 1);
  assert.equal(assetBookValue(appreciated), Math.round(9100 * appreciated.appreciationFactor));
  assert.ok(assetBookValue(appreciated) > 9100);
});

test("appreciation stays realistic and bounded over 10 and 25 years", () => {
  let s = fresh(900000, 505);
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  s = command(s, "buyRealEstate", { type: "color_di_suite" });
  const start = Object.fromEntries(
    s.realEstate.assets.map((a) => [a.id, assetBookValue(a)]),
  );

  s = advanceYears(s, 10);
  for (const asset of s.realEstate.assets) {
    const ratio = assetBookValue(asset) / start[asset.id];
    assert.ok(ratio >= 1.22, asset.type + " 10-year ratio too low: " + ratio);
    assert.ok(ratio <= 1.52, asset.type + " 10-year ratio too high: " + ratio);
    const rate = annualRealEstateAppreciationRate(s, asset);
    assert.ok(rate >= 0.022 && rate <= 0.04, "Tier 1 annual rate out of band: " + rate);
  }

  s = advanceYears(s, 15);
  for (const asset of s.realEstate.assets) {
    const ratio = assetBookValue(asset) / start[asset.id];
    assert.ok(ratio >= 1.7, asset.type + " 25-year ratio too low: " + ratio);
    assert.ok(ratio <= 2.7, asset.type + " 25-year ratio too high: " + ratio);
    assert.ok(asset.appreciationFactor < 2.9, "appreciation factor exploded: " + asset.appreciationFactor);
  }
});

test("Tier 5 facilities compound faster than Tier 1 facilities of the same type", () => {
  let s = fresh(900000, 707);
  s = command(s, "buyRealEstate", { type: "soundstage", qty: 2 });
  const starter = s.realEstate.assets[0];
  const flagship = s.realEstate.assets[1];
  for (let tier = 1; tier < 5; tier++) {
    s = command(s, "upgradeRealEstate", { id: flagship.id });
  }
  assert.equal(s.realEstate.assets.find((a) => a.id === starter.id).tier, 1);
  assert.equal(s.realEstate.assets.find((a) => a.id === flagship.id).tier, 5);

  const starterRate = annualRealEstateAppreciationRate(s, s.realEstate.assets.find((a) => a.id === starter.id));
  const flagshipRate = annualRealEstateAppreciationRate(s, s.realEstate.assets.find((a) => a.id === flagship.id));
  assert.ok(starterRate >= 0.022 && starterRate <= 0.04, "Tier 1 rate " + starterRate);
  assert.ok(flagshipRate >= 0.048 && flagshipRate <= 0.065, "Tier 5 rate " + flagshipRate);
  assert.ok(flagshipRate > starterRate);

  s = advanceYears(s, 8);
  const starterNow = s.realEstate.assets.find((a) => a.id === starter.id);
  const flagshipNow = s.realEstate.assets.find((a) => a.id === flagship.id);
  const starterPct = starterNow.appreciationFactor - 1;
  const flagshipPct = flagshipNow.appreciationFactor - 1;
  assert.ok(starterPct > 0);
  assert.ok(flagshipPct > starterPct, "Tier 5 should compound at a strictly higher percentage: " + flagshipPct + " vs " + starterPct);
});

test("recession years still appreciate, just more slowly", () => {
  let calm = fresh(500000, 606);
  calm = command(calm, "buyRealEstate", { type: "soundstage" });
  let stressed = fresh(500000, 606);
  stressed = command(stressed, "buyRealEstate", { type: "soundstage" });
  stressed.rules.noIndustryEvents = false;
  stressed.industryEvents = {
    warnings: [],
    active: [{ type: "recession", title: "Economic Recession", endWeek: 9999 }],
    history: [],
    nextCheckWeek: 9999,
  };

  calm = advanceYears(calm, 2);
  stressed = advanceYears(stressed, 2);
  const calmFactor = calm.realEstate.assets[0].appreciationFactor;
  const stressedFactor = stressed.realEstate.assets[0].appreciationFactor;
  assert.ok(stressedFactor > 1, "recession years should still trend upward");
  assert.ok(stressedFactor < calmFactor, "recession years should appreciate more slowly");
});
