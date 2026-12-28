import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  MAX_ASSET_TIER,
  REAL_ESTATE_CATALOG,
  normalizeRealEstateQty,
  realEstateBookValue,
} from "../work/studio-empire/realestate.js";
import {
  REAL_ESTATE_SUB_TABS,
  realEstatePanel,
} from "../work/studio-empire/phase4a-ui.js";

function fresh(cash = 500000, seed = 77) {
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
    '<form data-action="' + action + '" data-id="' + id + '">' + html + "<button class=\"gold\">" + label + "</button></form>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  esc: (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  money: (n) => "$" + Math.round(Number(n) || 0).toLocaleString("en-US"),
};

test("normalizeRealEstateQty clamps to a safe 1–25 range", () => {
  assert.equal(normalizeRealEstateQty(1), 1);
  assert.equal(normalizeRealEstateQty(3), 3);
  assert.equal(normalizeRealEstateQty(0), 1);
  assert.equal(normalizeRealEstateQty(-4), 1);
  assert.equal(normalizeRealEstateQty(99), 25);
  assert.equal(normalizeRealEstateQty("5"), 5);
  assert.equal(normalizeRealEstateQty("nope"), 1);
});

test("bulk buy / build / lease create N facilities and charge unit economics × qty", () => {
  let s = fresh(500000, 11);
  const buyUnit = REAL_ESTATE_CATALOG.soundstage.buyCost;
  const beforeBuy = s.cash;
  s = command(s, "buyRealEstate", { type: "soundstage", qty: 3 });
  assert.equal(s.realEstate.assets.filter((a) => a.type === "soundstage" && a.ownership === "Owned").length, 3);
  assert.equal(beforeBuy - s.cash, buyUnit * 3);

  const buildUnit = REAL_ESTATE_CATALOG.indie_micro_stage.buildCost;
  const beforeBuild = s.cash;
  s = command(s, "constructRealEstate", { type: "indie_micro_stage", qty: 2 });
  const building = s.realEstate.assets.filter((a) => a.type === "indie_micro_stage" && a.status === "Constructing");
  assert.equal(building.length, 2);
  assert.equal(beforeBuild - s.cash, buildUnit * 2);

  const leaseDep = REAL_ESTATE_CATALOG.soundstage.leaseWeekly * 4;
  const beforeLease = s.cash;
  s = command(s, "leaseRealEstate", { type: "soundstage", qty: 2 });
  assert.equal(s.realEstate.assets.filter((a) => a.type === "soundstage" && a.ownership === "Leased").length, 2);
  assert.equal(beforeLease - s.cash, leaseDep * 2);
});

test("bulk buy validates cash against the full total before purchasing any units", () => {
  let s = fresh(REAL_ESTATE_CATALOG.studio_lot.buyCost * 2 - 1, 12);
  assert.throws(
    () => command(s, "buyRealEstate", { type: "studio_lot", qty: 2 }),
    /Insufficient available cash/i,
  );
  assert.equal(s.realEstate?.assets?.length || 0, 0);
});

test("single-item purchase remains one click (qty omitted defaults to 1)", () => {
  let s = fresh(100000, 13);
  const unit = REAL_ESTATE_CATALOG.soundstage.buyCost;
  const before = s.cash;
  s = command(s, "buyRealEstate", { type: "soundstage" });
  assert.equal(s.realEstate.assets.length, 1);
  assert.equal(before - s.cash, unit);
});

test("Max Tier guard: upgrade slot becomes Max Tier pill at tier 5; Sell never replaces Upgrade", () => {
  let s = fresh(1000000, 21);
  s.cash = 2000000;
  s = command(s, "buyRealEstate", { type: "soundstage" });
  const id = s.realEstate.assets[0].id;
  for (let t = 1; t < MAX_ASSET_TIER; t++) {
    s = command(s, "upgradeRealEstate", { id });
  }
  assert.equal(s.realEstate.assets[0].tier, MAX_ASSET_TIER);
  assert.throws(() => command(s, "upgradeRealEstate", { id }), /maximum tier/i);

  const html = realEstatePanel(s, { realEstateSubTab: "portfolio" }, h);
  assert.match(html, /class="re-max-tier"[^>]*>Max Tier</);
  assert.match(html, /re-upgrade-slot/);
  assert.match(html, /re-sell-slot/);
  assert.match(html, /data-action="promptSellRealEstate"/);
  assert.doesNotMatch(html, new RegExp('data-action="upgradeRealEstate"[^>]*data-id="' + id + '"'));
  // Upgrade slot is still present as Max Tier so Sell cannot shift into it.
  const upgradeIdx = html.indexOf("re-upgrade-slot");
  const sellIdx = html.indexOf("re-sell-slot");
  assert.ok(upgradeIdx >= 0 && sellIdx > upgradeIdx);
});

test("two-step Sell confirmation: prompt → Confirm Sell? / Cancel", () => {
  let s = fresh(100000, 22);
  s = command(s, "buyRealEstate", { type: "soundstage" });
  const id = s.realEstate.assets[0].id;
  const book = realEstateBookValue(s);

  const idle = realEstatePanel(s, { realEstateSubTab: "portfolio" }, h);
  assert.match(idle, /data-action="promptSellRealEstate"/);
  assert.doesNotMatch(idle, /Confirm sell\?/i);

  const prompted = realEstatePanel(
    s,
    { realEstateSubTab: "portfolio", realEstatePendingSell: id },
    h,
  );
  assert.match(prompted, /data-action="confirmSellRealEstate"/);
  assert.match(prompted, /Confirm sell\?/i);
  assert.match(prompted, /data-action="cancelSellRealEstate"/);

  const before = s.cash;
  s = command(s, "sellRealEstate", { id });
  assert.equal(s.realEstate.assets.length, 0);
  assert.equal(s.cash - before, book);
});

test("sub-tab rendering: KPI strip + four tabs; content switches without stacking all sections", () => {
  assert.deepEqual(
    REAL_ESTATE_SUB_TABS.map(([id]) => id),
    ["portfolio", "acquire", "leasing", "crews"],
  );

  let s = fresh(250000, 31);
  s = command(s, "buyRealEstate", { type: "soundstage" });

  const portfolio = realEstatePanel(s, { realEstateSubTab: "portfolio" }, h);
  assert.match(portfolio, /Studio Infrastructure &amp; Real Estate|Studio Infrastructure & Real Estate/);
  assert.match(portfolio, /class="stats re-kpi"/);
  assert.match(portfolio, /data-action="realEstateSubTab" data-id="portfolio"/);
  assert.match(portfolio, /data-action="realEstateSubTab" data-id="acquire"/);
  assert.match(portfolio, /data-action="realEstateSubTab" data-id="leasing"/);
  assert.match(portfolio, /data-action="realEstateSubTab" data-id="crews"/);
  assert.match(portfolio, /Owned &amp; leased facilities|Owned & leased facilities/);
  assert.doesNotMatch(portfolio, /Available real estate &amp; construction|Quantity &amp; actions/);
  assert.doesNotMatch(portfolio, /Excess capacity &amp; rival leasing/);
  assert.doesNotMatch(portfolio, /Production crews &amp; slot coverage/);

  const acquire = realEstatePanel(s, { realEstateSubTab: "acquire", realEstateQty: { soundstage: 3 } }, h);
  assert.match(acquire, /Available real estate/);
  assert.match(acquire, /re-qty-ctrl/);
  assert.match(acquire, /data-action="setRealEstateQty"[^>]*data-qty="3"/);
  assert.match(acquire, /data-action="buyRealEstate"[^>]*data-id="soundstage\|3"/);
  assert.match(acquire, /Buy 3×/);
  assert.doesNotMatch(acquire, /Owned &amp; leased facilities/);

  const leasing = realEstatePanel(s, { realEstateSubTab: "leasing" }, h);
  assert.match(leasing, /Excess capacity/);
  assert.match(leasing, /data-action="toggleLeaseExcess"/);
  assert.doesNotMatch(leasing, /Available real estate/);

  const crews = realEstatePanel(s, { realEstateSubTab: "crews" }, h);
  assert.match(crews, /Production crews/);
  assert.match(crews, /re-guidance/);
  assert.match(crews, /Day-one indie studios/i);
  // No loud all-caps yellow wall of text
  assert.doesNotMatch(crews, /<small>[A-Z0-9 ,.&;%$()/+-]{120,}<\/small>/);
});

test("backward-compatible realEstatePanel(s, h) still renders portfolio by default", () => {
  const s = fresh(50000, 41);
  const html = realEstatePanel(s, h);
  assert.match(html, /re-sub-tabs/);
  assert.match(html, /Owned &amp; leased facilities|No studio real estate yet/);
});

test("portfolio shows creative facility names, type subtitle, toolbar, and bulk upgrade controls", () => {
  let s = fresh(250000, 51);
  s = command(s, "buyRealEstate", { type: "soundstage" });
  s = command(s, "leaseRealEstate", { type: "indie_micro_stage" });
  const html = realEstatePanel(s, { realEstateSubTab: "portfolio" }, h);
  assert.doesNotMatch(html, /Soundstage Complex #1/);
  assert.doesNotMatch(html, /Leased Indie Micro-Stage/);
  assert.match(html, /class="re-portfolio-toolbar"/);
  assert.match(html, /name="realEstatePortfolioQuery"/);
  assert.match(html, /name="realEstateOwnership"/);
  assert.match(html, /name="realEstateCategory"/);
  assert.match(html, /name="realEstateStatus"/);
  assert.match(html, /name="realEstateSort"/);
  assert.match(html, /data-action="setRealEstateView" data-id="group"/);
  assert.match(html, /data-action="upgradeAllRealEstate" data-id="step"/);
  assert.match(html, /data-action="upgradeAllRealEstate" data-id="max"/);
  assert.match(html, /data-action="toggleAutoUpgradeRealEstate"/);
  assert.match(html, /class="re-type-meta">Soundstage Complex</);
  assert.match(html, /class="re-own-pill re-own-owned">Owned</);
  assert.match(html, /class="re-own-pill re-own-leased">Leased</);
  assert.match(html, /data-action="promptRenameRealEstate"/);
  assert.doesNotMatch(html, /Rebrand generic names/);

  const grouped = realEstatePanel(
    s,
    { realEstateSubTab: "portfolio", realEstateView: "group" },
    h,
  );
  assert.match(grouped, /class="re-group-head"/);
  assert.match(grouped, /Soundstage Complex/);
  assert.match(grouped, /facilit/);
});

test("legacy generic names show the one-click rebrand control", () => {
  let s = fresh(100000, 52);
  s = command(s, "buyRealEstate", { type: "studio_lot" });
  s.realEstate.assets[0].name = "Studio Lot #1";
  const html = realEstatePanel(s, { realEstateSubTab: "portfolio" }, h);
  assert.match(html, /data-action="rebrandGenericRealEstate"/);
  assert.match(html, /Rebrand generic names/);
});
