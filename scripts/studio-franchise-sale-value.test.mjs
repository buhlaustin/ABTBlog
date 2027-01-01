import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { quoteIP, franchiseSaleValue } from "../work/studio-empire/empire.js";
import { isPublicDomainRight } from "../work/studio-empire/ip-market.js";
import { office } from "../work/studio-empire/empire-ui.js";
import { money } from "../work/studio-empire/currency.js";

function studio(opts = {}, seed = 42) {
  return migrate(
    create(
      {
        studio: "Harbor Pictures",
        producer: "Austin Buhl",
        year: 2026,
        cash: "100000000",
        level: 1,
        mode: "Sandbox",
        unlimited: true,
        timeline: "fictional",
        ...opts,
      },
      seed,
    ),
  );
}

function addBrand(s, extra = {}) {
  const brand = {
    id: s.brands.length,
    title: extra.title || "Night Harbor",
    description: extra.description || "A coastal mystery cycle",
    characters: extra.characters || "Mara",
    canon: extra.canon || "Modern",
    confidence: 50,
    recognition: extra.recognition ?? 40,
    loyalty: extra.loyalty ?? 30,
    fatigue: extra.fatigue ?? 0,
    momentum: extra.momentum ?? 50,
  };
  s.brands.push(brand);
  return brand;
}

function addLibraryFilm(s, extra) {
  const film = {
    id: ++s.seq,
    title: extra.title,
    genre: extra.genre || "Drama",
    stage: "Library",
    original: true,
    company: null,
    brands: extra.brands,
    primaryBrand: extra.brands[0],
    participatingBrands: [],
    universe: null,
    release: extra.release ?? Math.max(0, (s.week || 0) - 20),
    quality: 82,
    audienceScore: 80,
    critics: 78,
    wins: 0,
    nominations: 0,
    honors: 0,
    dom: extra.dom ?? extra.revenue,
    int: extra.int ?? 0,
    revenue: extra.revenue,
    cost: extra.cost ?? 20000,
    weekly: [],
    history: [],
    contracts: [],
  };
  s.films.push(film);
  if (extra.ledger !== false) {
    s.ledger.push([film.release, "Theatrical", film.revenue, film.id]);
  }
  return film;
}

function renderSellPanel(s) {
  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[c]);
  return office(s, {
    filters: {},
    btn: (label, action, id) =>
      '<button data-action="' + action + '" data-id="' + id + '">' + esc(label) + "</button>",
    field: () => "",
    form: (_a, body, label) => "<form>" + body + esc(label) + "</form>",
    go: () => "",
    stats: () => "",
    select: () => "",
    table: () => "",
    panel: (title, body) => "<section><h3>" + esc(title) + "</h3>" + body + "</section>",
    esc,
    money,
  }).views[0]();
}

test("a high-earning franchise is valued in the billions", () => {
  const s = studio();
  s.week = 180;
  const brand = addBrand(s, { title: "Starlit Cycle", recognition: 92, momentum: 74, fatigue: 8 });
  addLibraryFilm(s, {
    title: "Starlit Cycle",
    brands: [brand.id],
    revenue: 1_400_000,
    release: 40,
  });
  addLibraryFilm(s, {
    title: "Starlit Cycle II",
    brands: [brand.id],
    revenue: 1_650_000,
    release: 120,
  });
  addLibraryFilm(s, {
    title: "Starlit Cycle III",
    brands: [brand.id],
    revenue: 1_820_000,
    release: 170,
  });
  const sale = franchiseSaleValue(s, brand.id);
  assert.ok(sale.breakdown.lifetime >= 4_000_000, "lifetime studio receipts should be in the billions");
  assert.ok(sale.value >= 1_000_000, "sale value should be at least $1B, got " + sale.value);
  assert.ok(sale.proceeds >= 950_000, "proceeds should stay near full value");
  assert.equal(sale.proceeds, Math.floor(sale.value * 0.95));
});

test("a small franchise stays modest", () => {
  const s = studio();
  s.week = 80;
  const brand = addBrand(s, { title: "Corner Store", recognition: 22, momentum: 35, fatigue: 4 });
  addLibraryFilm(s, {
    title: "Corner Store",
    brands: [brand.id],
    revenue: 8_000,
    release: 60,
  });
  const sale = franchiseSaleValue(s, brand.id);
  assert.ok(sale.value < 100_000, "small franchise should stay under $100M, got " + sale.value);
  assert.ok(sale.value >= 500 + brand.recognition * 50, "recognition floor still applies");
  assert.ok(sale.proceeds < 100_000);
});

test("purchased but unexploited rights stay near the purchase or quote value", () => {
  let s = studio();
  const ip = s.empire.ips.find((x) => !x.deal && x.price > 0);
  assert.ok(ip, "expected a purchasable listing");
  const quote = quoteIP(s, ip, "Purchase");
  s = command(s, "secure", { id: ip.id, term: "Purchase" });
  const held = s.empire.ips.find((x) => x.id === ip.id);
  const sale = franchiseSaleValue(s, held.brand);
  const floor = Math.max(quote, held.paid || 0);
  assert.ok(sale.breakdown.rightsFloor >= Math.min(quote, held.paid || quote));
  assert.ok(
    sale.value >= floor * 0.9,
    "unexploited purchase should stay near rights value, got " + sale.value + " vs " + floor,
  );
  assert.ok(
    sale.value <= floor * 1.35 + 5000,
    "unexploited purchase should not jump far above rights value, got " + sale.value,
  );
});

test("public-domain franchises still sell for $0", () => {
  let s = studio({ timeline: "historical" });
  const pd = s.empire.ips.find((x) => isPublicDomainRight(x) && !x.deal);
  assert.ok(pd, "expected a public-domain listing");
  s = command(s, "secure", { id: pd.id, term: "Purchase" });
  const held = s.empire.ips.find((x) => x.id === pd.id);
  assert.equal(held.price, 0);
  const sale = franchiseSaleValue(s, held.brand);
  assert.equal(sale.value, 0);
  assert.equal(sale.proceeds, 0);
  const cash = s.cash;
  s = command(s, "sellBrand", { id: held.brand });
  assert.equal(s.cash, cash);
  assert.equal(s.empire.ips.find((x) => x.brand === held.brand).price, 0);
});

test("the sell button label matches the proceeds paid by sellBrand", () => {
  let s = studio();
  s.week = 160;
  const brand = addBrand(s, { title: "Glass Harbor", recognition: 70, momentum: 60, fatigue: 6 });
  addLibraryFilm(s, {
    title: "Glass Harbor",
    brands: [brand.id],
    revenue: 240_000,
    release: 140,
  });
  const sale = franchiseSaleValue(s, brand.id);
  const html = renderSellPanel(s);
  assert.match(html, /Sell a franchise/);
  assert.ok(
    html.includes("Sell Glass Harbor · " + money(sale.proceeds)),
    "UI label should show helper proceeds",
  );
  const cash = s.cash;
  s = command(s, "sellBrand", { id: brand.id });
  assert.equal(s.cash, cash + sale.proceeds);
});
