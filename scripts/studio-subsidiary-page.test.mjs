import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { acquisitionsPanel } from "../work/studio-empire/corporate-ui.js";
import { initExecSuite } from "../work/studio-empire/executives-p4c.js";
import { money } from "../work/studio-empire/currency.js";
import { findDatabaseFilm } from "../work/studio-empire/film-database.js";
import {
  subsidiaryPageHtml,
  subsidiaryPageData,
  visibleSubsidiaryTabs,
  normalizeSubsidiaryPageTab,
  subsidiaryRevenueTotal,
  subsidiaryMonthYear,
  SUBSIDIARY_FILM_PAGE_SIZE,
} from "../work/studio-empire/subsidiary-page-ui.js";
import { TV_STUDIO_KIND, DISTRIBUTION_ARM_KIND, FACILITIES_KIND } from "../work/studio-empire/operating-division-benefits.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => '<div class="stats">' + rows.map(([k, v]) => k + ":" + v).join(" | ") + "</div>",
  table: (h, rows) =>
    "<table><thead><tr><th>" +
    h.split("|").join("</th><th>") +
    "</th></tr></thead><tbody>" +
    rows.map((r) => "<tr><td>" + r.join("</td><td>") + "</td></tr>").join("") +
    "</tbody></table>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  form: (a, b, l) => '<form data-action="' + a + '">' + b + l + "</form>",
  field: (l, k) => '<label>' + l + '<input name="' + k + '"></label>',
  select: (l, k, opts) =>
    "<label>" +
    l +
    "<select name=\"" +
    k +
    "\">" +
    (opts || []).map((o) => "<option>" + o + "</option>").join("") +
    "</select></label>",
  esc: (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  money,
};

const fresh = (opts = {}) =>
  create(
    {
      studio: "Page Pictures",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: 1000000,
      mode: "Sandbox",
      unlimited: true,
      accept: true,
      rivals: 8,
      ...opts,
    },
    4242,
  );

function found(s, name, kind) {
  return command(s, "createSubsidiary", { name, kind });
}

function makeFilm(s, title, subsidiaryId) {
  return command(s, "create", {
    title,
    genre: "Drama",
    premise: "Subsidiary page test",
    audience: "Adults",
    rating: "PG-13",
    budget: 2000,
    brand: "",
    kind: "Original",
    subsidiaryId: String(subsidiaryId),
  });
}

function makeShow(s, title, subsidiaryId) {
  return command(s, "createTvSeries", {
    title,
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 8,
    budgetPerEpisode: 1000,
    distribution: "Broadcast/Cable",
    partner: "NBC",
    subsidiaryId: String(subsidiaryId),
  });
}

function owned(s, extra = {}) {
  return acquisitionsPanel(s, { acquisitionsSubTab: "owned", maDiligenceTarget: null, ...extra }, helpers);
}

test("owned list opens subsidiaries by name and no longer folds from the table", () => {
  let s = fresh();
  s = found(s, "Northlight Pictures", "Imprint");
  s = found(s, "Lot Co", FACILITIES_KIND);
  const html = owned(s);
  assert.match(html, /data-action="openSubsidiary"/);
  assert.match(html, /Northlight Pictures/);
  assert.match(html, /Lot Co/);
  assert.doesNotMatch(html, /data-action="foldSubsidiary"/);
  assert.doesNotMatch(html, /title="Fold Subsidiary"/);
  assert.doesNotMatch(html, />Action</);
  assert.match(html, /Film &amp; TV Labels/);
  assert.match(html, /Operating Divisions/);
});

test("subsidiary detail replaces the list and shows header facts from game data", () => {
  let s = fresh();
  s = found(s, "Northlight Pictures", "Imprint");
  initExecSuite(s);
  const sub = s.corporate.subsidiaries[0];
  const html = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "overview" });
  assert.match(html, /Back to Owned IP & Subsidiaries/);
  assert.match(html, /Northlight Pictures/);
  assert.match(html, /Imprint/);
  assert.match(html, /Founded /);
  assert.match(html, new RegExp(subsidiaryMonthYear(s, sub.acquiredWeek).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(html, /W0?1/);
  assert.match(html, /Leadership vacant/);
  assert.doesNotMatch(html, /Led by Vacant/);
  assert.match(html, /Valuation/);
  assert.match(html, /Revenue earned/);
  assert.match(html, /No films, series, or catalog titles yet/);
  assert.doesNotMatch(html, /Catalog films:0|Studio films:0/);
  assert.doesNotMatch(html, /Launch New Subsidiary Imprint/);
  assert.doesNotMatch(html, /Film &amp; TV Labels/);
  assert.doesNotMatch(html, /Owned IP & Subsidiaries<\/h3>/);
});

test("empty label tabs stay hidden and films plus TV appear when the label has them", () => {
  let s = fresh();
  s = found(s, "Northlight Pictures", "Imprint");
  const sub = s.corporate.subsidiaries[0];
  let data = subsidiaryPageData(s, sub);
  assert.deepEqual(
    visibleSubsidiaryTabs(data).map(([id]) => id),
    ["overview", "financials"],
  );

  s = makeFilm(s, "Label Film", sub.id);
  s = makeShow(s, "Label Show", sub.id);
  data = subsidiaryPageData(s, s.corporate.subsidiaries[0]);
  const tabs = visibleSubsidiaryTabs(data).map(([id]) => id);
  assert.ok(tabs.includes("films"));
  assert.ok(tabs.includes("tv"));
  assert.equal(tabs.includes("ip"), false);
  assert.equal(normalizeSubsidiaryPageTab("ip", data), "overview");

  const filmsHtml = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "films" });
  assert.match(filmsHtml, /Label Film/);
  assert.match(filmsHtml, /data-action="film"/);
  const tvHtml = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "tv" });
  assert.match(tvHtml, /Label Show/);
  assert.match(tvHtml, /data-action="openSubsidiaryShow"/);
});

test("operating divisions use Overview, Operations, and Financials with real benefit figures", () => {
  let s = fresh();
  s = found(s, "Lot Co", FACILITIES_KIND);
  const sub = s.corporate.subsidiaries[0];
  const data = subsidiaryPageData(s, sub);
  assert.deepEqual(
    visibleSubsidiaryTabs(data).map(([id]) => id),
    ["overview", "operations", "financials"],
  );
  const html = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "operations" });
  assert.match(html, /Upkeep 15% lower/);
  assert.match(html, /Overhead:\$9K\/wk|\$9K\/wk/);
  assert.match(html, /Valuation driver/);
  assert.match(html, /Founded /);
  assert.doesNotMatch(html, /Revenue:\$0/);
  assert.doesNotMatch(html, />Films</);
  assert.doesNotMatch(html, />TV</);
  const confirmHtml = owned(s, {
    subsidiaryDetailId: sub.id,
    subsidiaryDetailTab: "operations",
    subsidiaryFoldConfirm: true,
  });
  assert.match(confirmHtml, /loses its benefit and weekly overhead/);
  assert.doesNotMatch(confirmHtml, /films, series, and catalog titles/);
});

test("Television Studio and Distribution Arm show their division benefit on the detail page", () => {
  let s = fresh();
  s = found(s, "Northlight Television", TV_STUDIO_KIND);
  s = found(s, "Summit Distribution", DISTRIBUTION_ARM_KIND);
  const tv = s.corporate.subsidiaries.find((x) => x.name === "Northlight Television");
  const dist = s.corporate.subsidiaries.find((x) => x.name === "Summit Distribution");

  const tvTabs = visibleSubsidiaryTabs(subsidiaryPageData(s, tv)).map(([id]) => id);
  assert.ok(tvTabs.includes("operations"));
  const tvHtml = owned(s, { subsidiaryDetailId: tv.id, subsidiaryDetailTab: "operations" });
  assert.match(tvHtml, /Shows cost 10% less/);
  assert.match(tvHtml, /\$14K\/wk/);
  assert.match(tvHtml, /Weekly overhead/);

  const distHtml = owned(s, { subsidiaryDetailId: dist.id, subsidiaryDetailTab: "operations" });
  assert.match(distHtml, /10% lower distributor fees/);
  assert.match(distHtml, /Valuation driver|active distribution deals|distribution reach|Label catalog/);
});

test("fold confirmation lives on the detail page and uses recorded valuation figures", () => {
  let s = fresh();
  s = found(s, "Northlight Pictures", "Imprint");
  const sub = s.corporate.subsidiaries[0];
  const overview = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "overview" });
  assert.match(overview, /data-action="requestFoldSubsidiary"/);
  assert.doesNotMatch(overview, /Confirm fold/);

  const confirmHtml = owned(s, {
    subsidiaryDetailId: sub.id,
    subsidiaryDetailTab: "overview",
    subsidiaryFoldConfirm: true,
  });
  assert.match(confirmHtml, /Fold Northlight Pictures\?/);
  assert.match(confirmHtml, /data-action="confirmFoldSubsidiary"/);
  assert.match(confirmHtml, /data-action="cancelFoldSubsidiary"/);
  assert.match(confirmHtml, /return to the main studio/);

  const financials = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "financials" });
  const sum = subsidiaryPageData(s, sub).sum;
  assert.match(financials, new RegExp(money(sum.displayValuation ?? sum.valuation).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(financials, /Founding cost/);
  assert.doesNotMatch(financials, /Carrying valuation/);
  assert.doesNotMatch(financials, /Purchase \/ founding cost/);
  assert.doesNotMatch(financials, /Recorded costs/);
});

test("long film lists paginate and reading a subsidiary page does not mutate studio state", () => {
  let s = fresh();
  s = found(s, "Northlight Pictures", "Imprint");
  const sub = s.corporate.subsidiaries[0];
  for (let i = 0; i < SUBSIDIARY_FILM_PAGE_SIZE + 3; i++) {
    s = makeFilm(s, "Catalog Film " + String(i + 1).padStart(2, "0"), sub.id);
  }
  const before = JSON.parse(JSON.stringify(s));
  const page1 = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "films", subsidiaryFilmOffset: 0 });
  assert.match(page1, /Page 1 of 2/);
  assert.match(page1, /Catalog Film 01/);
  assert.doesNotMatch(page1, /Catalog Film 23/);
  const page2 = owned(s, {
    subsidiaryDetailId: sub.id,
    subsidiaryDetailTab: "films",
    subsidiaryFilmOffset: SUBSIDIARY_FILM_PAGE_SIZE,
  });
  assert.match(page2, /Page 2 of 2/);
  assert.match(page2, /Catalog Film 23/);
  subsidiaryPageHtml(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "overview" }, helpers);
  assert.deepEqual(JSON.parse(JSON.stringify(s)), before);
});

test("header revenue combines catalog, film, and TV receipts without dropping film income", () => {
  let s = fresh();
  s = found(s, "Northlight Pictures", "Imprint");
  const sub = s.corporate.subsidiaries[0];
  s = makeFilm(s, "Label Film", sub.id);
  const film = s.films.at(-1);
  film.revenue = 1200;
  film.stage = "Library";
  film.dom = 800;
  film.int = 400;
  s.corporate.subsidiaries[0].totalRevenue = 300;
  s = makeShow(s, "Label Show", sub.id);
  s.television.series.at(-1).totalRevenue = 150;
  const data = subsidiaryPageData(s, s.corporate.subsidiaries[0]);
  assert.equal(subsidiaryRevenueTotal(data), 1650);
  const html = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "overview" });
  assert.match(html, /Revenue earned/);
  assert.match(html, new RegExp(money(1650).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(html, /Films:1/);
  assert.match(html, /TV series:1/);
  const financials = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "financials" });
  assert.match(financials, /Studio film revenue/);
  assert.match(financials, /Catalog revenue earned/);
  assert.match(financials, /TV revenue/);
});

test("acquired studio catalog links resolve and catalog gross matches the Films list", () => {
  let s = fresh({ timeline: "historical", year: 2016, rivals: 20 });
  const idx = s.companies.findIndex((c) => /Lionsgate|A24|Searchlight|Focus Features/.test(c.label));
  assert.ok(idx >= 0, "an indie or mini-major rival is available");
  s.cash = Math.max(s.cash, 5000000);
  s = command(s, "acquireRivalStudio", { companyIndex: idx });
  initExecSuite(s);
  const sub = s.corporate.subsidiaries[0];
  const data = subsidiaryPageData(s, sub);
  assert.ok(data.catalog.length > 0, "acquired studio has catalog films");
  const linked = data.catalog.filter((f) => f.dbId);
  assert.ok(linked.length > 0, "catalog films include database links");
  for (const film of linked) {
    const hit = findDatabaseFilm(s, film.dbId);
    assert.ok(hit, "catalog link resolves: " + film.title + " " + film.dbId);
    assert.equal(hit.title, film.title);
  }
  const filmsHtml = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "films" });
  assert.match(filmsHtml, /data-action="openFilmDb"/);
  assert.match(filmsHtml, /Animation|Fantasy|Adventure|Action|Sci-Fi/);
  assert.doesNotMatch(filmsHtml, />Source</);
  const frozen = data.catalog.find((f) => /^Frozen/i.test(f.title));
  if (frozen) assert.equal(frozen.genre, "Animation");
  const catalogGross = data.catalog.reduce((n, f) => n + (f.gross || 0), 0);
  const financials = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "financials" });
  if (catalogGross) {
    assert.match(financials, /Catalog worldwide gross/);
    assert.match(financials, new RegExp(money(catalogGross).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(financials, /Purchase price/);
  const overview = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "overview" });
  assert.match(overview, /Top releases|Series|Franchises/);
  assert.doesNotMatch(overview, /Open Films to browse the library/);
  if (data.leader.seat?.retained) assert.match(overview, /Retained/);
  const ipHtml = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "ip" });
  if (data.brands.length) {
    assert.match(ipHtml, /New films/);
    assert.doesNotMatch(ipHtml, /<th[^>]*>Films<\/th>/);
  }
});

test("TV-only overview lists series instead of pointing at a hidden Films tab", () => {
  let s = fresh();
  s = found(s, "Northlight Television", TV_STUDIO_KIND);
  const sub = s.corporate.subsidiaries[0];
  s = makeShow(s, "Harbor Lights", sub.id);
  const html = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "overview" });
  assert.match(html, /Harbor Lights/);
  assert.match(html, /TV series/);
  assert.doesNotMatch(html, /Open Films to browse the library/);
  assert.doesNotMatch(html, /catalog titles/);
});

test("division overview uses a table instead of repeating bare paragraphs", () => {
  let s = fresh();
  s = found(s, "Lot Co", FACILITIES_KIND);
  const sub = s.corporate.subsidiaries[0];
  const html = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "overview" });
  assert.match(html, /<table/);
  assert.match(html, /Benefit/);
  assert.match(html, /Upkeep 15% lower/);
});

test("show detail returns to the same subsidiary and uses recorded series fields", () => {
  let s = fresh();
  s = found(s, "Northlight Pictures", "Imprint");
  const sub = s.corporate.subsidiaries[0];
  s = makeShow(s, "Label Show", sub.id);
  const show = s.television.series[0];
  const html = owned(s, {
    subsidiaryDetailId: sub.id,
    subsidiaryDetailTab: "tv",
    subsidiaryShowId: show.id,
  });
  assert.match(html, /Back to Northlight Pictures/);
  assert.match(html, /Label Show/);
  assert.match(html, /Ongoing Series/);
  assert.match(html, /NBC/);
  assert.doesNotMatch(html, /Launch New Subsidiary Imprint/);
});
