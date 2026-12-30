import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  previewFounderSale,
  founderSaleDiscount,
  founderSalePriceDrop,
  capTable,
} from "../work/studio-empire/ownership.js";
import { capTableAndStartupPanel } from "../work/studio-empire/phase4c-ui.js";
import { money } from "../work/studio-empire/currency.js";
import { tickPublicMarket } from "../work/studio-empire/public-markets.js";

function publicStudio(seed = 59101) {
  let s = create(
    { studio: "Northline Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    seed,
  );
  s.cash = 6_400_000;
  s = command(s, "launchIPO", { ticker: "NLX", floatPct: 15 });
  return s;
}

function makeUiHelpers() {
  const esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
  const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
  const stats = (items) =>
    '<div class="stats">' +
    items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") +
    "</div>";
  const table = () => "";
  const form = (action, html, label, id = "") =>
    `<form data-action="${action}" data-id="${id}">${html}<button class="gold">${label}</button></form>`;
  const field = (label, key, value = "") =>
    `<label>${label}<input required name="${key}" value="${esc(value)}"></label>`;
  const select = (label, key, opts, v) =>
    `<label>${label}<select name="${key}">${opts
      .map((x) => {
        const [id, t] = Array.isArray(x) ? x : [x, x];
        return '<option value="' + esc(id) + '" ' + (id === v ? "selected" : "") + ">" + esc(t) + "</option>";
      })
      .join("")}</select></label>`;
  const btn = (label, action, id = "", cls = "") =>
    `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`;
  return { panel, stats, table, form, field, select, btn, esc, money };
}

test("percentage founder sales resolve to whole shares and reject a zero block", () => {
  const s = publicStudio(59111);
  const founderShares = s.ownership.shareholders
    .filter((h) => h.category === "Founder")
    .reduce((n, h) => n + h.shares, 0);
  const preview = previewFounderSale(s, { pct: 5 });
  assert.equal(preview.shares, Math.floor((founderShares * 5) / 100));
  assert.ok(Number.isInteger(preview.shares));
  assert.ok(preview.shares > 0);

  const fractional = previewFounderSale(s, { shares: preview.shares + 0.9 });
  assert.equal(fractional.shares, preview.shares);
  assert.ok(Number.isInteger(fractional.shares));

  assert.throws(() => previewFounderSale(s, { shares: 0.4 }), /above zero/);
  assert.throws(() => previewFounderSale(s, { pct: 0.0000001 }), /above zero/);
});

test("block-sale discount starts near 2% and caps at 15%", () => {
  assert.ok(Math.abs(founderSaleDiscount(0) - 0.02) < 1e-12);
  assert.ok(founderSaleDiscount(0.05) > 0.02 && founderSaleDiscount(0.05) < 0.03);
  const mid = founderSaleDiscount(5);
  assert.ok(Math.abs(mid - 0.095) < 1e-12);
  assert.ok(founderSaleDiscount(8) > founderSaleDiscount(4));
  assert.equal(founderSaleDiscount(20), 0.15);
  assert.equal(founderSaleDiscount(40), 0.15);

  const s = publicStudio(59112);
  const tinyShares = 1;
  const tiny = previewFounderSale(s, { shares: tinyShares });
  assert.ok(tiny.discount >= 0.02 && tiny.discount < 0.025);
  assert.equal(tiny.effectivePrice, Math.round(tiny.sharePrice * (1 - tiny.discount) * 100) / 100);

  s.rules = { ...(s.rules || {}), noInvestorPressure: true };
  const founderShares = s.ownership.shareholders
    .filter((h) => h.category === "Founder")
    .reduce((n, h) => n + h.shares, 0);
  const large = previewFounderSale(s, { shares: founderShares });
  assert.equal(large.discount, 0.15);
  assert.ok(large.pctOfShares > 8.7);
});

test("price drop scales with the block, applies once, and persists through the next weekly tick", () => {
  assert.equal(founderSalePriceDrop(0), 0);
  assert.ok(Math.abs(founderSalePriceDrop(4.2) - 0.042) < 1e-12);
  assert.equal(founderSalePriceDrop(20), 0.2);
  assert.equal(founderSalePriceDrop(35), 0.2);

  let s = publicStudio(59113);
  const beforePrice = s.ownership.publicCompany.sharePrice;
  const beforeCap = s.ownership.publicCompany.marketCap;
  const preview = previewFounderSale(s, { pct: 5 });
  assert.ok(preview.priceDrop > 0);
  assert.ok(preview.priceDrop <= 0.2);
  assert.ok(Math.abs(preview.priceDrop - founderSalePriceDrop(preview.pctOfShares)) < 1e-12);

  s = command(s, "executeFounderSale", { pct: 5 });
  const sale = s.ownership.secondarySales[0];
  assert.equal(sale.priceDrop, preview.priceDrop);
  assert.ok(s.ownership.publicCompany.sharePrice < beforePrice);
  assert.ok(s.ownership.publicCompany.marketCap < beforeCap);
  assert.equal(s.ownership.publicCompany.marketCap, preview.marketCapAfter);
  assert.equal(s.ownership.publicCompany.sharePrice, preview.sharePriceAfter);

  const droppedPrice = s.ownership.publicCompany.sharePrice;
  const droppedCap = s.ownership.publicCompany.marketCap;
  tickPublicMarket(s);
  assert.ok(s.ownership.publicCompany.sharePrice < beforePrice, "weekly pricing snapped the sale drop back");
  assert.ok(
    Math.abs(s.ownership.publicCompany.marketCap - droppedCap) / droppedCap < 0.25,
    "weekly tick moved market cap too far from the post-sale level",
  );
  assert.ok(s.ownership.publicCompany.sharePrice !== beforePrice);
  assert.ok(droppedPrice < beforePrice);

  const newsText = (s.news || []).map((n) => n.text || n).join("\n");
  assert.match(newsText, /\$NLX fell /);
  assert.match(newsText, /after the founder sold /);
});

test("personal cash proceeds equal shares times the discounted sale price", () => {
  let s = publicStudio(59114);
  const cashBefore = s.career?.personalWealth || 0;
  const studioCash = s.cash;
  const preview = previewFounderSale(s, { pct: 5 });
  const expected = Math.round(((preview.shares * preview.effectivePrice) / 1000) * 100) / 100;
  assert.equal(preview.proceeds, expected);
  assert.ok(preview.effectivePrice < preview.sharePrice);
  assert.ok(preview.proceeds < Math.round(((preview.shares * preview.sharePrice) / 1000) * 100) / 100);

  s = command(s, "executeFounderSale", { pct: 5 });
  const cashAfter = s.career?.personalWealth || 0;
  assert.equal(Math.round(cashAfter - cashBefore), Math.round(preview.proceeds));
  assert.equal(s.cash, studioCash);
  assert.equal(s.ownership.secondarySales[0].proceeds, preview.proceeds);
  assert.equal(s.ownership.secondarySales[0].effectivePrice, preview.effectivePrice);

  const founder = capTable(s).rows.find((r) => r.category === "Founder");
  const floated = capTable(s).rows.find((r) => r.category === "PublicFloat");
  assert.ok(founder.shares < preview.founderSharesBefore);
  assert.ok(floated.shares >= preview.shares);
});

test("founder sale preview shows discount, effective price, proceeds, and expected price impact", () => {
  const s = publicStudio(59115);
  const html = capTableAndStartupPanel(s, makeUiHelpers(), {
    capTableTab: "ipo",
    ipoSubTab: "actions",
    salePct: 5,
  });
  const preview = previewFounderSale(s, { pct: 5 });
  assert.match(html, /Founder Share Sale/);
  assert.match(html, /Discount/);
  assert.match(html, new RegExp(preview.discountPct.toFixed(1) + "%"));
  assert.match(html, /Price Per Share/);
  assert.match(html, new RegExp("\\$" + preview.effectivePrice.toFixed(2)));
  assert.match(html, /Personal Proceeds/);
  assert.match(html, /Expected Price Drop/);
  assert.match(html, new RegExp(preview.priceDropPct.toFixed(1) + "%"));
  assert.match(html, /Share Price After/);
});

test("sandbox public-market and investor-pressure flags still gate founder sales", () => {
  const s = publicStudio(59116);
  s.rules = { ...(s.rules || {}), noPublicMarkets: true };
  assert.throws(() => previewFounderSale(s, { pct: 5 }), /Public markets disabled/);

  const open = publicStudio(59117);
  assert.throws(() => previewFounderSale(open, { pct: 100 }), /10%/);
  open.rules = { ...(open.rules || {}), noInvestorPressure: true };
  const all = previewFounderSale(open, { pct: 100 });
  assert.ok(all.shares > 0);
  assert.equal(all.founderPctAfter, 0);
});
