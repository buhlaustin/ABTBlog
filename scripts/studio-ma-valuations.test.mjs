import test from "node:test";
import assert from "node:assert/strict";

import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { quoteRivalStudio, acquireRivalStudio } from "../work/studio-empire/corporate.js";
import { computeRivalStudioValuation } from "../work/studio-empire/ma-valuation.js";
import { buildAcquisitionDueDiligence } from "../work/studio-empire/ma-diligence.js";
import { renderAcquisitionDueDiligence } from "../work/studio-empire/ma-diligence-ui.js";
import { money } from "../work/studio-empire/currency.js";

const start = (opts = {}) =>
  create({ studio: "Valuation Test", producer: "Austin", mode: "Career", year: 2026, cash: 50000, level: 1, ...opts }, 4242);
const idx = (s, label) => s.companies.findIndex((c) => c.label === label);
const quote = (s, label) => quoteRivalStudio(s, idx(s, label));
const B = 1000000; // $1B in $K
const M = 1000; // $1M in $K

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => "<div>" + rows.map(([k, v]) => k + ":" + v).join(" | ") + "</div>",
  table: (hdr, rows) => "<table>" + rows.map((r) => "<tr><td>" + r.join("</td><td>") + "</td></tr>").join("") + "</table>",
  btn: (label, action, id = "") => '<button data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  esc: (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  money,
};

function payNoCheck(s, f, type, n) {
  s.cash += n;
  s.ledger.push([s.week, type, n, f?.id || 0]);
}

test("1. Equity buyout price reconciles exactly to the itemized fundamentals breakdown", () => {
  for (const year of [2000, 2016, 2026]) {
    const s = start({ year });
    s.companies.forEach((c, i) => {
      const q = quoteRivalStudio(s, i);
      const d = q.valuation;
      assert.equal(q.price, d.equityBuyoutPrice, c.label + " quote uses dynamic price");
      const floor = Math.max(0, d.equityBuyoutPrice - (d.standaloneEquity + d.controlPremium));
      const sum = d.operatingValue + d.libraryValue + d.streamingValue + d.cashReserves - d.assumedDebt + d.controlPremium + floor;
      assert.ok(Math.abs(sum - q.price) <= M, c.label + " breakdown reconciles: " + sum + " vs " + q.price);
      for (const v of Object.values(d)) if (typeof v === "number") assert.ok(Number.isFinite(v), c.label + " finite");
      assert.ok(q.price >= 50000, c.label + " positive price");
    });
  }
});

test("2. Realistic tier scale: indies affordable, mini-majors mid, majors tens of billions, Disney $100B+ endgame", () => {
  const s = start();
  for (const label of ["Neon", "A24", "Blumhouse Productions", "Searchlight Pictures", "Focus Features"]) {
    const q = quote(s, label);
    assert.ok(q.price >= 100 * M && q.price <= 3 * B, label + " indie/boutique in $100M-$3B, got " + money(q.price));
  }
  for (const label of ["Lionsgate", "Metro-Goldwyn-Mayer"]) {
    const q = quote(s, label);
    assert.ok(q.price >= 3 * B && q.price <= 15 * B, label + " mini-major in $3B-$15B, got " + money(q.price));
  }
  for (const label of ["Paramount Pictures", "Columbia Pictures", "Universal Pictures", "Warner Bros. Pictures"]) {
    const q = quote(s, label);
    assert.ok(q.price >= 20 * B && q.price <= 90 * B, label + " major in $20B-$90B, got " + money(q.price));
  }
  const disney = quote(s, "Walt Disney Pictures");
  assert.ok(disney.price >= 100 * B, "Disney is $100B+ endgame, got " + money(disney.price));
  assert.equal(disney.valuationBadge, "Mega-Conglomerate");
  assert.ok(disney.price > quote(s, "Warner Bros. Pictures").price * 2, "Disney far above any major");

  for (const year of [2016, 2019, 2023, 2026]) {
    const sy = start({ year });
    const d = quote(sy, "Walt Disney Pictures");
    assert.ok(d.price >= 100 * B, "Disney " + year + " never cheap, got " + money(d.price));
  }
  const s16 = start({ year: 2016 });
  assert.ok(quote(s16, "Neon").price < 200 * M, "2016 Neon is an early-game indie target");
});

test("3. Valuations respond dynamically to debt, cash, revenue, library and streaming", () => {
  const s = start();
  const wb = idx(s, "Warner Bros. Pictures");
  const base = computeRivalStudioValuation(s, wb);

  const moreDebt = computeRivalStudioValuation(s, wb, { debtK: base.assumedDebt + 5 * B });
  assert.ok(moreDebt.equityBuyoutPrice < base.equityBuyoutPrice, "higher debt lowers equity buyout price");

  const lessDebt = computeRivalStudioValuation(s, wb, { debtK: 0 });
  assert.ok(lessDebt.equityBuyoutPrice > base.equityBuyoutPrice, "lower debt raises equity buyout price");

  const cashBefore = s.companies[wb].workingCapital;
  s.companies[wb].workingCapital = cashBefore + 2 * B;
  const moreCash = computeRivalStudioValuation(s, wb);
  assert.ok(moreCash.cashReserves > base.cashReserves && moreCash.equityBuyoutPrice > base.equityBuyoutPrice, "more cash raises price");
  s.companies[wb].workingCapital = cashBefore;

  // Library growth: add a blockbuster catalog entry released by the rival.
  const libBefore = computeRivalStudioValuation(s, wb);
  for (let k = 0; k < 4; k++) {
    s.competition.push({ id: 90000 + k, company: wb, title: "Catalog Hit " + k, genre: "Action", release: 1, budget: 100000, dom: 600000, int: 900000, revenue: 0, weekly: [] });
  }
  s.week = 10;
  const libAfter = computeRivalStudioValuation(s, wb);
  assert.ok(libAfter.libraryValue > libBefore.libraryValue, "growing released library raises library value");
  assert.ok(libAfter.equityBuyoutPrice > libBefore.equityBuyoutPrice, "growing library raises buyout price");

  // Revenue / momentum growth raises operating value.
  assert.ok(libAfter.annualRevenue > libBefore.annualRevenue, "recent hits raise annual revenue");
  assert.ok(libAfter.operatingValue >= libBefore.operatingValue, "revenue growth does not reduce operating value");

  // Streaming: Disney+ value is part of Disney price and absent before launch.
  const d26 = quote(start({ year: 2026 }), "Walt Disney Pictures").valuation;
  const d16 = quote(start({ year: 2016 }), "Walt Disney Pictures").valuation;
  assert.ok(d26.streamingValue > 0 && d26.streaming?.name === "Disney+", "Disney+ valued after launch");
  assert.equal(d16.streamingValue, 0, "no Disney+ value before Nov 2019 launch");
  const s26 = start();
  const net = (s26.empire?.networks || []).find((n) => n.platformId === "disney");
  if (net) {
    const before = quote(s26, "Walt Disney Pictures").price;
    net.subs = Math.round(net.subs * 1.5);
    assert.ok(quote(s26, "Walt Disney Pictures").price > before, "streaming subscriber growth raises Disney price");
  }
});

test("4. Due diligence renders the itemized dynamic breakdown and tier badge", () => {
  const s = start();
  for (const [label, badge] of [["Walt Disney Pictures", "Mega-Conglomerate"], ["Warner Bros. Pictures", "Major Studio"], ["Neon", "Boutique"]]) {
    const i = idx(s, label);
    const dd = buildAcquisitionDueDiligence(s, { kind: "studio", companyIndex: i });
    const vb = dd.financialPerformance.valuationBreakdown;
    assert.equal(vb.netEquityPurchasePrice, dd.financialPerformance.askingPrice, label + " diligence reconciles");
    assert.equal(dd.financialPerformance.valuationBadge, badge);
    const html = renderAcquisitionDueDiligence(s, { kind: "studio", companyIndex: i }, helpers);
    for (const text of ["Operating Value (Revenue/EBITDA)", "Library &amp; IP Portfolio", "Streaming Platform", "Cash Reserves", "Less: Assumed Debt", "Control Premium", "Equity Buyout Price", badge]) {
      assert.ok(html.includes(text), label + " renders " + text);
    }
    if (dd.financialPerformance.dynamicValuation?.ownedIpValue) {
      assert.ok(html.includes("owned IP " + money(dd.financialPerformance.dynamicValuation.ownedIpValue)), label + " shows owned IP inside the library row");
      assert.equal(html.includes("<td>Owned IP"), false, label + " does not add owned IP as a second bridge row");
    }
    assert.ok(html.includes(money(dd.financialPerformance.askingPrice)), label + " shows buyout price");
    assert.ok(!/NaN|undefined/.test(html), label + " no NaN/undefined");
  }
  // Publisher diligence keeps its original bridge.
  const cat = s.corporate?.ipCatalogs?.[0];
  if (cat) {
    const html = renderAcquisitionDueDiligence(s, { kind: "publisher", catalogId: cat.id }, helpers);
    assert.ok(html.includes("Net Equity Purchase Price"));
  }
});

test("5. Mega-studio buyout executes with structured financing and reconciles cash/debt", () => {
  let s = start();
  s.rep = 100;
  const i = idx(s, "Walt Disney Pictures");
  s.companies[i].acquired = false;
  const q = quoteRivalStudio(s, i);
  assert.ok(q.price > 10 * B, "Disney price exceeds old $10B financing cap");
  s.cash = q.price * 2;
  const cashBefore = s.cash;
  const sub = acquireRivalStudio(s, i, payNoCheck, { cashPct: 40, debtPct: 30, equityPct: 30 });
  assert.equal(sub.purchasePrice, q.price);
  const rec = s.ownership.acquisitionFinancings.at(-1);
  assert.equal(rec.cashPart + rec.debtPart + rec.equityPart, q.price, "financing split sums to buyout price");
  assert.equal(cashBefore - s.cash, rec.cashPart, "only cash portion leaves treasury");
  assert.equal(s.companies[i].acquired, true);
});

test("6. Existing saves (including owned subsidiaries) load and recompute cleanly", () => {
  let s = start();
  s.rep = 100;
  const neon = idx(s, "Neon");
  s.cash = 5 * B;
  acquireRivalStudio(s, neon, payNoCheck, null);
  const sub = s.corporate.subsidiaries.find((x) => x.companyIndex === neon);
  // Simulate a legacy save whose subsidiary recorded the old hardcoded-era purchase price.
  sub.purchasePrice = 98000;
  sub.valuation = 88200;
  const raw = JSON.parse(JSON.stringify(s));
  const loaded = migrate(raw);
  const loadedSub = loaded.corporate.subsidiaries.find((x) => x.companyIndex === neon);
  assert.equal(loadedSub.purchasePrice, 98000, "completed acquisition price preserved");
  assert.equal(loaded.companies[neon].acquired, true);
  loaded.companies.forEach((c, i) => {
    const q = quoteRivalStudio(loaded, i);
    assert.ok(Number.isFinite(q.price) && q.price > 0);
    const dd = buildAcquisitionDueDiligence(loaded, { kind: "studio", companyIndex: i });
    assert.ok(dd);
    const html = renderAcquisitionDueDiligence(loaded, { kind: "studio", companyIndex: i }, helpers);
    assert.ok(!/NaN|undefined/.test(html));
  });
  assert.equal(quoteRivalStudio(loaded, neon).acquired, true);
  // Advancing time after load stays error-free.
  let next = loaded;
  for (let w = 0; w < 60; w++) next = command(next, "advance", { weeks: 1 });
  assert.equal(next.companies[neon].acquired, true);
});
