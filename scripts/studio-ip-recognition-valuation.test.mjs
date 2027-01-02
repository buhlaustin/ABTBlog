import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { studioValuation } from "../work/studio-empire/production.js";
import {
  computeBalanceSheet,
  operatingDivisionMechanics,
  subsidiarySummary,
} from "../work/studio-empire/corporate.js";
import {
  syncIpPortfolio,
  ipEntryValuation,
  ipPortfolioValuation,
  studioIpAssetValue,
  topLevelIpEntries,
  quoteIpLicense,
  computeFilmRecognition,
  ipDemandModifier,
} from "../work/studio-empire/ip.js";
import { ipPortfolioPanel } from "../work/studio-empire/phase4b-ui.js";
import { universeStats } from "../work/studio-empire/universes.js";
import { money } from "../work/studio-empire/currency.js";

const act = (s, a, d = {}) => Object.assign(s, command(s, a, d));

const helpers = {
  panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
  stats: (items) =>
    '<div class="stats">' +
    items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") +
    "</div>",
  table: (cols, rows) =>
    rows.length
      ? "<table><thead><tr>" +
        cols.split("|").map((c) => "<th>" + c + "</th>").join("") +
        "</tr></thead><tbody>" +
        rows.map((row) => "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
        "</tbody></table></div>"
      : "<p>No entries yet.</p>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  form: (action, html, label) =>
    '<form data-action="' + action + '">' + html + "<button>" + label + "</button></form>",
  field: (label, key, value = "") =>
    "<label>" + label + '<input name="' + key + '" value="' + value + '"></label>',
  select: (label, key, opts) =>
    "<label>" +
    label +
    "<select name=\"" +
    key +
    '">' +
    opts.map((o) => "<option>" + o + "</option>").join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money,
};

function sandbox(opts = {}) {
  return migrate(
    create(
      {
        studio: "Novux Pictures",
        producer: "Austin Buhl",
        level: 1,
        cash: 80_000_000,
        year: 2026,
        mode: "Sandbox",
        unlimited: true,
        timeline: "historical",
        accept: true,
        ...opts,
      },
      4242,
    ),
  );
}

function addLibraryFilm(s, extra) {
  const film = {
    id: ++s.seq,
    title: extra.title,
    genre: extra.genre || "Fantasy",
    stage: "Library",
    original: extra.original ?? true,
    company: null,
    brands: extra.brands || [],
    primaryBrand: extra.primaryBrand ?? (extra.brands?.[0] ?? null),
    participatingBrands: [],
    universe: extra.universe ?? null,
    release: extra.release ?? 10,
    quality: extra.quality ?? 88,
    audienceScore: extra.audienceScore ?? 89,
    critics: extra.critics ?? 86,
    wins: extra.wins ?? 0,
    nominations: extra.nominations ?? 0,
    honors: extra.honors ?? 0,
    dom: extra.dom,
    int: extra.int,
    revenue: extra.revenue ?? Math.round(((extra.dom || 0) + (extra.int || 0)) * 0.45),
    cost: extra.cost ?? 180000,
    weekly: [],
    history: [],
  };
  s.films.push(film);
  return film;
}

test("a $3B+ standalone film reaches elite recognition and a realistic IP valuation", () => {
  const s = sandbox();
  const film = addLibraryFilm(s, {
    title: "Avatar Night",
    original: true,
    brands: [],
    primaryBrand: null,
    dom: 1_800_000,
    int: 2_115_000,
    quality: 90,
    audienceScore: 91,
    wins: 3,
  });
  const ww = film.dom + film.int;
  assert.ok(ww >= 3_000_000);
  assert.ok(computeFilmRecognition(film) >= 88, "blockbuster recognition should be elite");

  const p = syncIpPortfolio(s);
  const ip = p.entries.find((e) => e.filmIds.includes(film.id));
  assert.ok(ip, "standalone film registers as IP");
  assert.ok(ip.recognition >= 85, "portfolio recognition refreshes from worldwide gross, got " + ip.recognition);
  const value = ipEntryValuation(s, ip);
  assert.ok(value >= 400_000, "$3B+ film IP should be worth hundreds of millions, got " + value);
  assert.ok(value < ww, "IP equity stays below raw worldwide gross");
});

test("buying Star Wars carries acquisition value on the books without double-counting", () => {
  let s = sandbox();
  const star = s.empire.ips.find((x) => x.title === "Star Wars");
  assert.ok(star, "Star Wars is listed in the historical marketplace");
  const cashBefore = s.cash;
  const ipBefore = studioValuation(s).ip;
  s = act(s, "secure", { id: star.id, term: "Purchase" });
  const owned = s.empire.ips.find((x) => x.title === "Star Wars");
  const paid = owned.paid || owned.price;
  assert.ok(paid >= 8_000_000, "Star Wars purchase is a mega-IP deal");
  assert.equal(s.cash, cashBefore - paid);

  const p = syncIpPortfolio(s);
  const franchise = p.entries.find((e) => e.title === "Star Wars" && e.origin === "Franchise");
  assert.ok(franchise, "purchased Star Wars registers as a franchise IP");
  assert.equal(franchise.filmIds.length, 0);
  assert.ok(franchise.recognition >= 85, "mega-IP pedigree recognition, got " + franchise.recognition);
  const franchiseValue = ipEntryValuation(s, franchise);
  assert.ok(franchiseValue >= paid, "Star Wars valuation holds the acquisition price, got " + franchiseValue);
  assert.ok(franchiseValue > 0);

  const books = studioValuation(s);
  assert.equal(books.ip, studioIpAssetValue(s));
  assert.equal(books.ip, ipPortfolioValuation(s));
  assert.ok(books.ip >= paid, "balance-sheet IP includes the Star Wars purchase");
  assert.ok(books.ip < paid * 1.35, "Star Wars is not counted twice across IP buckets");
  assert.ok(books.ip > ipBefore);

  const bs = computeBalanceSheet(s);
  assert.equal(bs.assets.ip, books.ip);
  assert.equal(bs.assets.total, bs.liabilities.total + bs.equity.netWorth);
});

test("franchise films link through brands[] and legacy standalone FILM rows are deduped", () => {
  const s = sandbox();
  act(s, "brand", { title: "Adam & Blake", universe: "" });
  const brand = s.brands.find((b) => b.title === "Adam & Blake");
  const film = addLibraryFilm(s, {
    title: "Adam & Blake",
    original: false,
    brands: [brand.id],
    primaryBrand: brand.id,
    dom: 420_000,
    int: 510_000,
  });

  // Legacy save: franchise film also spawned a standalone FILM IP row.
  s.ipPortfolio = {
    entries: [
      {
        id: "ip_legacy_film",
        title: film.title,
        origin: "Film",
        brandId: null,
        filmIds: [film.id],
        seriesIds: [],
        recognition: 27,
        sentiment: 0,
        licenses: [],
        adaptations: [],
        restrictions: { creativeApprovalRequired: false, territoryCarveOuts: [], reversionNotes: "" },
      },
    ],
    nextId: 2,
    totalLicensingRevenue: 0,
    history: [],
  };

  const p = syncIpPortfolio(s);
  const franchise = p.entries.find((e) => e.origin === "Franchise" && e.title === "Adam & Blake");
  assert.ok(franchise, "franchise IP exists");
  assert.ok(franchise.filmIds.includes(film.id), "film.brands links into the franchise");
  assert.equal(franchise.filmIds.length, 1);
  assert.equal(
    p.entries.filter((e) => e.origin === "Film" && e.filmIds.includes(film.id)).length,
    0,
    "duplicate standalone FILM row is removed",
  );
  assert.ok(franchise.recognition >= 68, "franchise recognition rolls up from the film");
  assert.ok(ipEntryValuation(s, franchise) > 50_000);
});

test("portfolio and licensing dropdown show universes, non-universe franchises, and standalones only", () => {
  let s = sandbox();
  act(s, "createUniverse", { title: "Star Wars Universe" });
  const uni = s.universes[0];
  act(s, "brand", { title: "Star Wars", universe: String(uni.id) });
  act(s, "brand", { title: "Adam & Blake", universe: "" });
  const sw = s.brands.find((b) => b.title === "Star Wars");
  const ab = s.brands.find((b) => b.title === "Adam & Blake");
  addLibraryFilm(s, {
    title: "Star Wars: A New Hope",
    brands: [sw.id],
    primaryBrand: sw.id,
    universe: uni.id,
    original: false,
    dom: 1_400_000,
    int: 1_656_000,
  });
  addLibraryFilm(s, {
    title: "Adam & Blake Forever",
    brands: [ab.id],
    primaryBrand: ab.id,
    original: false,
    dom: 80_000,
    int: 90_000,
  });
  addLibraryFilm(s, {
    title: "Solo Drama",
    brands: [],
    primaryBrand: null,
    original: true,
    dom: 40_000,
    int: 30_000,
  });
  act(s, "commissionOriginalIp", { title: "Night Harbor", genre: "Thriller", budget: 800 });

  const visible = topLevelIpEntries(s);
  const titles = visible.map((e) => e.title + " · " + e.origin);
  assert.ok(visible.some((e) => e.origin === "Shared Universe" && e.title === "Star Wars Universe"));
  assert.ok(visible.some((e) => e.origin === "Franchise" && e.title === "Adam & Blake"));
  assert.ok(visible.some((e) => e.origin === "Film" && e.title === "Solo Drama"));
  assert.ok(visible.some((e) => e.origin === "Standalone Commission" && e.title === "Night Harbor"));
  assert.equal(
    visible.filter((e) => e.title === "Star Wars" && e.origin === "Franchise").length,
    0,
    "universe member franchise is omitted",
  );
  assert.equal(
    visible.filter((e) => e.title === "Star Wars: A New Hope").length,
    0,
    "universe/franchise films are omitted",
  );
  assert.equal(
    visible.filter((e) => e.title === "Adam & Blake Forever").length,
    0,
    "franchise films are omitted",
  );

  const uniIp = visible.find((e) => e.origin === "Shared Universe");
  assert.ok(uniIp.filmIds.length >= 1);
  assert.ok(uniIp.recognition >= 85, "universe recognition rolls up from the $3B film, got " + uniIp.recognition);
  assert.ok(ipEntryValuation(s, uniIp) >= 400_000);

  const portfolio = ipPortfolioPanel(s, helpers, { ipSubTab: "portfolio" });
  assert.match(portfolio, /Star Wars Universe/);
  assert.match(portfolio, /Adam &amp; Blake|Adam & Blake/);
  assert.match(portfolio, /Solo Drama/);
  assert.doesNotMatch(portfolio, /Star Wars: A New Hope/);
  assert.doesNotMatch(portfolio, /Adam &amp; Blake Forever|Adam & Blake Forever/);

  const license = ipPortfolioPanel(s, helpers, { ipSubTab: "license", ipLicenseIpId: uniIp.id });
  assert.match(license, /Star Wars Universe · Shared Universe/);
  assert.match(license, /Adam &amp; Blake · Franchise|Adam & Blake · Franchise/);
  assert.doesNotMatch(license, /Star Wars: A New Hope/);
  assert.doesNotMatch(license, /Adam &amp; Blake Forever|Adam & Blake Forever/);

  s = act(s, "licenseIpDeal", {
    ipId: uniIp.id,
    category: "merchandise",
    territory: "Worldwide",
    exclusive: true,
    creativeApproval: true,
    termWeeks: 104,
    _forcedQuality: 90,
  });
  const licensed = syncIpPortfolio(s).entries.find((e) => e.id === uniIp.id);
  assert.equal(licensed.licenses.length, 1);
  const memberFilm = s.films.find((f) => f.title === "Star Wars: A New Hope");
  const demand = ipDemandModifier(s, { filmId: memberFilm.id, brandId: sw.id, universeId: uni.id });
  assert.ok(demand >= 1, "universe license demand is visible to member titles");
  assert.equal(titles.length, visible.length);
});

test("IP & Licensing division and gaming arm use the unified Star Wars valuation", () => {
  let s = sandbox();
  s = act(s, "createSubsidiary", { name: "License Co", kind: "IP, Licensing & Consumer Products Arm" });
  s = act(s, "createSubsidiary", { name: "Play Co", kind: "Interactive & Gaming Division" });
  const star = s.empire.ips.find((x) => x.title === "Star Wars");
  s = act(s, "secure", { id: star.id, term: "Purchase" });
  const paid = s.empire.ips.find((x) => x.title === "Star Wars").paid;
  const unified = studioIpAssetValue(s);
  assert.ok(unified >= paid);

  const licensing = operatingDivisionMechanics(s, "IP, Licensing & Consumer Products Arm");
  assert.ok(licensing.attributed >= paid, "licensing arm tracks the $10B-class acquisition");
  assert.match(licensing.driver, /Owned IP & franchises/);
  assert.ok(!/\$10M|\$2\.5M/.test(licensing.driver) || licensing.attributed >= paid);

  const licenseSub = s.corporate.subsidiaries.find((x) => x.name === "License Co");
  const licenseSum = subsidiarySummary(s, licenseSub);
  assert.ok(licenseSum.displayValuation >= paid, "subsidiary display valuation reflects Star Wars");

  const gaming = operatingDivisionMechanics(s, "Interactive & Gaming Division");
  assert.ok(gaming.recognitionValue >= Math.round(paid * 0.03), "gaming arm scales with unified IP value");
  assert.ok(gaming.attributed > 250);

  const books = studioValuation(s);
  assert.equal(books.ip, unified, "parent books use the same unified IP total");
});

test("universe recognition KPI rolls up a $3B Star Wars universe instead of stalling near 34", () => {
  const s = sandbox();
  act(s, "createUniverse", { title: "Star Wars" });
  const uni = s.universes[0];
  uni.recognition = 34;
  act(s, "brand", { title: "Skywalker Saga", universe: String(uni.id) });
  const brand = s.brands.find((b) => b.title === "Skywalker Saga");
  addLibraryFilm(s, {
    title: "Star Wars Finale",
    brands: [brand.id],
    primaryBrand: brand.id,
    universe: uni.id,
    original: false,
    dom: 1_420_000,
    int: 1_636_000,
    audienceScore: 89,
    wins: 9,
    nominations: 42,
  });
  const st = universeStats(s, uni.id);
  assert.ok(st.worldwide >= 3_000_000);
  assert.ok(st.recognition >= 85, "universe recognition should be elite, got " + st.recognition);
  assert.ok(st.recognition > 34);
});

test("universe and franchise cards list films once and keep TV under Linked TV Series", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8") + "\n" + readFileSync(new URL("../work/studio-empire/franchises-page-ui.js", import.meta.url), "utf8");
  assert.match(ui, /crossMediaCanonTable\(\[\], universeTvSeries\(s, u\.id\)\)/);
  assert.match(ui, /crossMediaCanonTable\(\[\], franchiseTvSeries\(s, b\.id\)\)/);
  assert.doesNotMatch(ui, /crossMediaCanonTable\(st\.films, universeTvSeries/);
  assert.doesNotMatch(ui, /crossMediaCanonTable\(fst\.films, franchiseTvSeries/);
  assert.match(ui, /No linked TV series yet/);
});

test("reputation goodwill stays positive when s.awards is a non-empty array of award objects", () => {
  const s = sandbox();
  s.rep = 40;
  s.awards = [
    { category: "Best Picture", title: "Star Wars Finale", year: 2026 },
    { category: "Best Director", title: "Star Wars Finale", year: 2026 },
  ];
  const val = studioValuation(s);
  assert.ok(val.goodwill > 0, "award objects must count toward track record, got goodwill " + val.goodwill);
  const bs = computeBalanceSheet(s);
  assert.ok(bs.assets.goodwill > 0, "Balance Sheet Reputation Goodwill must stay above $0 after awards");
  assert.equal(bs.assets.goodwill, val.goodwill);
});

test("mega-IP licensing quotes scale above indie commissions without collapsing early-game fees", () => {
  let s = sandbox();
  act(s, "commissionOriginalIp", { title: "Indie Seed", genre: "Drama", budget: 800 });
  const indie = syncIpPortfolio(s).entries.find((e) => e.title === "Indie Seed");
  const indieQuote = quoteIpLicense(s, indie, "video_game");
  assert.ok(indieQuote.upfrontFee >= 60);
  assert.ok(indieQuote.upfrontFee < 20_000, "indie quote stays in early-game range");

  const star = s.empire.ips.find((x) => x.title === "Star Wars");
  s = act(s, "secure", { id: star.id, term: "Purchase" });
  const mega = topLevelIpEntries(s).find((e) => e.title === "Star Wars");
  const megaQuote = quoteIpLicense(s, mega, "video_game");
  assert.ok(megaQuote.upfrontFee > indieQuote.upfrontFee * 4, "Star Wars license reflects mega-IP tier");
});
