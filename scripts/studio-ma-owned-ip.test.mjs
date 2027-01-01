import test from "node:test";
import assert from "node:assert/strict";

import { create } from "../work/studio-empire/world.js";
import { quoteRivalStudio, initCorporate, effectiveIpCatalogPrice } from "../work/studio-empire/corporate.js";
import { computeRivalStudioValuation } from "../work/studio-empire/ma-valuation.js";
import {
  ownedMarketplaceIpForStudio,
  ownedMarketplaceIpForPublisher,
  holderMatchesCompany,
} from "../work/studio-empire/ma-owned-ip.js";
import { marketplaceBuyoutPrice } from "../work/studio-empire/ip-market.js";
import { quoteIP } from "../work/studio-empire/empire.js";
import { buildAcquisitionDueDiligence } from "../work/studio-empire/ma-diligence.js";
import { renderAcquisitionDueDiligence } from "../work/studio-empire/ma-diligence-ui.js";
import { studioValuation } from "../work/studio-empire/production.js";
import { currentEquityValuation, initOwnership } from "../work/studio-empire/ownership.js";
import { money } from "../work/studio-empire/currency.js";

const start = (opts = {}) =>
  create(
    { studio: "Owned IP Test", producer: "Austin", mode: "Career", year: 2026, cash: 50000, level: 1, timeline: "historical", ...opts },
    4242,
  );
const idx = (s, label) => s.companies.findIndex((c) => c.label === label);

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => "<div>" + rows.map(([k, v]) => k + ":" + v).join(" | ") + "</div>",
  table: (hdr, rows) => "<table>" + rows.map((r) => "<tr><td>" + r.join("</td><td>") + "</td></tr>").join("") + "</table>",
  btn: (label, action, id = "") => '<button data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  esc: (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  money,
};

test("holder matching uses company labels and aliases, including split holders", () => {
  assert.equal(holderMatchesCompany("Lucasfilm", { label: "Lucasfilm" }), true);
  assert.equal(holderMatchesCompany("Marvel", { label: "Marvel Studios" }), true);
  assert.equal(holderMatchesCompany("Disney", { label: "Walt Disney Pictures" }), true);
  assert.equal(holderMatchesCompany("DC / Warner Bros.", { label: "Warner Bros. Pictures" }), true);
  assert.equal(holderMatchesCompany("Sony / Columbia Pictures", { label: "Columbia Pictures" }), true);
  assert.equal(holderMatchesCompany("Sony Interactive Entertainment", { label: "Columbia Pictures" }), false);
  assert.equal(holderMatchesCompany("Lucasfilm", { label: "Walt Disney Pictures" }), false);
});

test("marketplace buyout helper matches the live listing price the marketplace uses", () => {
  const s = start({ year: 2026 });
  const sw = s.empire.ips.find((x) => x.title === "Star Wars");
  assert.ok(sw, "Star Wars is listed");
  assert.equal(marketplaceBuyoutPrice(s, sw), sw.price);
  assert.equal(quoteIP(s, sw, "Purchase"), sw.price);
  const snapshot = JSON.parse(JSON.stringify(s.empire.ips.find((x) => x.title === "Star Wars")));
  marketplaceBuyoutPrice(s, sw);
  ownedMarketplaceIpForStudio(s, idx(s, "Lucasfilm"));
  assert.deepEqual(s.empire.ips.find((x) => x.title === "Star Wars"), snapshot, "owned-IP lookup must not reprice listings");
});

for (const year of [1980, 2005, 2026]) {
  test("every rival studio buyout is at least its owned marketplace IP in " + year, () => {
    const s = start({ year });
    s.companies.forEach((company, i) => {
      const owned = ownedMarketplaceIpForStudio(s, i);
      const q = quoteRivalStudio(s, i);
      assert.ok(
        q.price >= owned.totalK,
        company.label + " " + year + " buyout " + money(q.price) + " < owned IP " + money(owned.totalK),
      );
      assert.equal(q.valuation.ownedIpValue, owned.totalK, company.label + " exposes ownedIpValue");
      if (owned.totalK > 0) {
        assert.ok(
          q.price >= owned.totalK + q.valuation.controlPremium,
          company.label + " buyout includes a premium on owned IP",
        );
      }
    });
  });

  test("every publisher buyout is at least its marketplace IP in " + year, () => {
    const s = start({ year });
    initCorporate(s);
    for (const cat of s.corporate.ipCatalogs) {
      const owned = ownedMarketplaceIpForPublisher(s, cat);
      const price = effectiveIpCatalogPrice(s, cat);
      assert.ok(price >= owned.totalK, cat.name + " " + year + " ask " + price + " < owned IP " + owned.totalK);
    }
  });
}

test("Lucasfilm buyout stays above the Star Wars marketplace card", () => {
  for (const year of [1980, 2005, 2026]) {
    const s = start({ year });
    const sw = s.empire.ips.find((x) => x.title === "Star Wars" && !x.retired);
    assert.ok(sw, year + " Star Wars listing");
    const lucas = quoteRivalStudio(s, idx(s, "Lucasfilm"));
    const owned = ownedMarketplaceIpForStudio(s, idx(s, "Lucasfilm"));
    assert.ok(owned.titles.some((t) => t.title === "Star Wars"), year + " Lucasfilm holds Star Wars");
    assert.ok(lucas.valuation.ownedIpValue >= sw.price, year + " owned IP includes Star Wars buyout");
    assert.ok(lucas.price >= sw.price, year + " Lucasfilm " + money(lucas.price) + " < Star Wars " + money(sw.price));
    assert.ok(lucas.price >= owned.totalK, year + " Lucasfilm covers full owned-IP sum");
  }
});

test("Disney includes subsidiary IP after those deals close, without double counting", () => {
  const s1980 = start({ year: 1980 });
  const disney1980 = ownedMarketplaceIpForStudio(s1980, idx(s1980, "Walt Disney Pictures"));
  const lucas1980 = ownedMarketplaceIpForStudio(s1980, idx(s1980, "Lucasfilm"));
  assert.equal(disney1980.titles.some((t) => t.title === "Star Wars"), false, "1980 Disney does not own Lucasfilm");
  assert.ok(lucas1980.titles.some((t) => t.title === "Star Wars"));

  const s2005 = start({ year: 2005 });
  const disney2005 = ownedMarketplaceIpForStudio(s2005, idx(s2005, "Walt Disney Pictures"));
  assert.equal(disney2005.titles.some((t) => t.title === "Star Wars"), false, "2005 Disney does not own Lucasfilm");
  assert.equal(disney2005.titles.some((t) => t.title === "The Avengers"), false, "2005 Disney does not own Marvel");

  const s = start({ year: 2026 });
  const disney = ownedMarketplaceIpForStudio(s, idx(s, "Walt Disney Pictures"));
  const lucas = ownedMarketplaceIpForStudio(s, idx(s, "Lucasfilm"));
  const marvel = ownedMarketplaceIpForStudio(s, idx(s, "Marvel Studios"));
  const fox = ownedMarketplaceIpForStudio(s, idx(s, "20th Century Studios"));
  assert.ok(disney.titles.some((t) => t.title === "Star Wars"), "2026 Disney includes Star Wars");
  assert.ok(disney.titles.some((t) => t.title === "The Avengers"), "2026 Disney includes The Avengers");
  assert.ok(disney.titles.some((t) => t.title === "The Lion King"), "2026 Disney includes its own Lion King");
  assert.ok(disney.totalK >= lucas.totalK);
  assert.ok(disney.totalK >= marvel.totalK);
  const keys = disney.titles.map((t) => t.realKey);
  assert.equal(keys.length, new Set(keys).size, "Disney owned-IP list has unique titles");
  const subsidiaries = ["Marvel Studios", "Pixar Animation Studios", "Lucasfilm", "20th Century Studios", "Searchlight Pictures"];
  const disneyKeys = new Set(keys);
  for (const label of subsidiaries) {
    for (const row of ownedMarketplaceIpForStudio(s, idx(s, label)).titles) {
      assert.ok(disneyKeys.has(row.realKey), "Disney missing subsidiary IP " + row.title);
    }
  }
  const uniqueSum = disney.titles.reduce((n, row) => n + row.priceK, 0);
  assert.equal(uniqueSum, disney.totalK);
  const naiveDoubleCount = disney.totalK + lucas.totalK + marvel.totalK + fox.totalK;
  assert.ok(naiveDoubleCount > disney.totalK, "subsidiary packages are non-empty so a naive sum would inflate");

  const lucasQuote = quoteRivalStudio(s, idx(s, "Lucasfilm"));
  const disneyQuote = quoteRivalStudio(s, idx(s, "Walt Disney Pictures"));
  assert.ok(lucasQuote.price >= lucas.totalK);
  assert.ok(disneyQuote.price >= disney.totalK);
});

test("player-purchased marketplace IP is no longer counted in the studio floor", () => {
  const s = start({ year: 2026 });
  const before = ownedMarketplaceIpForStudio(s, idx(s, "Lucasfilm"));
  const sw = s.empire.ips.find((x) => x.title === "Star Wars");
  sw.deal = "Purchase";
  const after = ownedMarketplaceIpForStudio(s, idx(s, "Lucasfilm"));
  assert.ok(after.totalK < before.totalK);
  assert.equal(after.titles.some((t) => t.title === "Star Wars"), false);
});

test("due diligence shows owned IP inside the library row, not as a second additive line", () => {
  const s = start({ year: 2026 });
  const i = idx(s, "Lucasfilm");
  const dd = buildAcquisitionDueDiligence(s, { kind: "studio", companyIndex: i });
  const owned = dd.financialPerformance.valuationBreakdown.ownedIpValue;
  assert.ok(owned > 0);
  const html = renderAcquisitionDueDiligence(s, { kind: "studio", companyIndex: i }, helpers);
  assert.ok(html.includes("owned IP " + money(owned)), "library detail names owned IP");
  assert.equal(html.includes("<td>Owned IP"), false, "owned IP is not a separate bridge row");
  const vb = dd.financialPerformance.valuationBreakdown;
  const bridgeSum =
    vb.operatingValue +
    vb.libraryAndIpPortfolio +
    vb.streamingPlatform +
    vb.cashReserves -
    vb.lessAssumedDebt +
    vb.controlPremium +
    (vb.equityFloorAdjustment || 0);
  assert.equal(bridgeSum, dd.financialPerformance.askingPrice, "studio bridge adds up to the buyout price");
  assert.equal(
    vb.operatingValue + vb.libraryAndIpPortfolio + vb.streamingPlatform + vb.cashReserves - vb.lessAssumedDebt,
    vb.standaloneEquityValue,
    "studio bridge adds up to standalone equity",
  );
});

test("publisher floor uses marketplace prices when a catalog holds listed IP", () => {
  const s = start({ year: 2026 });
  initCorporate(s);
  const cat = s.corporate.ipCatalogs.find((x) => x.id === "vanguard-pulp");
  const sw = s.empire.ips.find((x) => x.title === "Star Wars");
  cat.properties = [{ title: "Star Wars", value: 1000 }];
  cat.askPrice = 12000;
  const owned = ownedMarketplaceIpForPublisher(s, cat);
  assert.equal(owned.totalK, sw.price);
  assert.equal(effectiveIpCatalogPrice(s, cat), sw.price);
  const dd = buildAcquisitionDueDiligence(s, { kind: "publisher", catalogId: cat.id });
  assert.equal(dd.financialPerformance.askingPrice, sw.price);
  assert.equal(dd.financialPerformance.valuationBreakdown.ownedIpValue, sw.price);
  const html = renderAcquisitionDueDiligence(s, { kind: "publisher", catalogId: cat.id }, helpers);
  assert.ok(html.includes("of which owned IP " + money(sw.price)));
  assert.equal(html.includes("<td>Owned IP"), false, "publisher owned IP is not an additive bridge row");
  const vb = dd.financialPerformance.valuationBreakdown;
  assert.equal(
    vb.ipAndFranchises + vb.filmLibrary + vb.facilitiesAndRealEstate + vb.workingCapital + vb.studioBrandAndGoodwill - vb.lessAssumedDebt,
    vb.netEquityPurchasePrice,
    "publisher bridge adds up without counting owned IP twice",
  );
});

test("player studio valuation and IPO equity math stay independent of rival IP floors", () => {
  const s = start({ year: 2026 });
  initOwnership(s);
  const beforeVal = studioValuation(s).total;
  const beforeEq = currentEquityValuation(s);
  quoteRivalStudio(s, idx(s, "Lucasfilm"));
  computeRivalStudioValuation(s, idx(s, "Walt Disney Pictures"));
  assert.equal(studioValuation(s).total, beforeVal);
  assert.equal(currentEquityValuation(s), beforeEq);
  assert.equal(beforeVal, 50000);
  assert.equal(beforeEq, 50000);
});

test("fictional timelines keep the generic library valuation with no marketplace floor", () => {
  const s = start({ year: 2026, timeline: "fictional" });
  const lucas = computeRivalStudioValuation(s, idx(s, "Lucasfilm"));
  assert.equal(lucas.ownedIpValue, 0);
  assert.ok(lucas.equityBuyoutPrice > 0);
});
