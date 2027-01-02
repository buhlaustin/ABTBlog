import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { franchiseStats } from "../work/studio-empire/universes.js";
import {
  franchisesPage,
  fillLazyFranchiseSelects,
  getFranchiseView,
  setFranchiseTab,
  setFranchisePage,
  setFranchiseQuery,
  setFranchiseSort,
  resetFranchiseView,
  FRANCHISE_PAGE_SIZE,
} from "../work/studio-empire/franchises-page-ui.js";

const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");

const h = {
  panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
  table: (cols, rows) => "<table>" + rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</table>",
  stats: (items) => '<div class="stats">' + items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") + "</div>",
  select: (label, key, opts, v) =>
    `<label>${label}<select name="${key}">${opts
      .map((x) => {
        const [id, t] = Array.isArray(x) ? x : [x, x];
        return '<option value="' + esc(id) + '" ' + (id === v ? "selected" : "") + ">" + esc(t) + "</option>";
      })
      .join("")}</select></label>`,
  btn: (label, action, id = "", cls = "") => `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`,
  esc,
  money: (n) => "$" + Math.round(Number(n) || 0),
  form: (action, html, label, id = "") => `<form data-action="${action}" data-id="${id}">${html}<button class="gold">${label}</button></form>`,
  field: (label, key, value = "") => `<label>${label}<input required name="${key}" value="${esc(value)}"></label>`,
  optField: (label, key, value = "") => `<label>${label}<input name="${key}" value="${esc(value)}"></label>`,
  list: (films) => "<ul>" + films.map((f) => "<li>" + esc(f.title) + "</li>").join("") + "</ul>",
  filmLink: (f) => `<button type="button" data-action="film" data-id="${f.id}">${esc(f.title)}</button>`,
  go: (i, label = "Roadmaps") => `<button type="button" data-action="page" data-id="${i}">${label}</button>`,
  dealLabel: () => "deal",
};

const ACTIVE = 65;
const ARCHIVED = 25;
const STANDALONE = 45;

function fixture() {
  let s = create({ studio: "Test Studio", producer: "Test Producer", level: "1", cash: "500000", seed: 7, year: 2020 });
  s = migrate(s) || s;
  s.universes = [
    { id: 900, title: "Shared Universe A", description: "", status: "Active", sagas: [], phases: [] },
    { id: 901, title: "Shared Universe B", description: "", status: "Active", sagas: [], phases: [] },
  ];
  s.brands = [];
  for (let i = 0; i < ACTIVE + ARCHIVED; i++) {
    s = command(s, "brand", { title: (i % 3 === 0 ? "Alpha " : "Beta ") + "Franchise " + String(i).padStart(3, "0") });
  }
  assert.equal(s.brands.length, ACTIVE + ARCHIVED);
  for (let i = 0; i < ACTIVE + ARCHIVED; i++) {
    if (i % 4 === 0) s.brands[i].universe = 900;
    if (i >= ACTIVE) s.brands[i].archived = true;
  }
  const base = s.films[0] ? structuredClone(s.films[0]) : {};
  let nextId = Math.max(0, ...s.films.map((f) => f.id || 0)) + 1;
  s.films = s.films.filter((f) => f.stage !== "Library" && (f.brands || []).length);
  for (let i = 0; i < ACTIVE; i++) {
    for (let k = 0; k < (i % 3) + 1; k++) {
      s.films.push({
        ...structuredClone(base),
        id: nextId++,
        title: "Feature " + i + "-" + k,
        stage: "Library",
        release: 100 + i * 3 + k,
        dom: 1000 * (i + 1) + k,
        int: 500 * k,
        brands: [i],
        primaryBrand: i,
        deals: [],
        history: [],
        weekly: [],
        contracts: [],
      });
    }
  }
  for (let i = 0; i < STANDALONE; i++) {
    s.films.push({
      ...structuredClone(base),
      id: nextId++,
      title: "Standalone " + String(i).padStart(3, "0"),
      stage: "Library",
      release: 50 + i,
      dom: 100,
      int: 50,
      brands: [],
      primaryBrand: undefined,
      deals: [],
      history: [],
      weekly: [],
      contracts: [],
    });
  }
  s.television = s.television || {};
  s.television.series = [
    { id: "tv_1", title: "Series One", format: "Drama", status: "Active", brandId: 2, seasons: [{ seasonNumber: 1, stage: "Completed", premiereWeek: 300 }] },
    { id: "tv_2", title: "Series Two", format: "Drama", status: "Active", seasons: [] },
  ];
  return s;
}

const render = (s) => franchisesPage(s, h);
const cardTitles = (html) =>
  [...html.matchAll(/<section><h3>(.*?)(?: · |<\/h3>)/g)].map((m) => m[1]).filter((t) => !/^(Archived Franchises|Standalone titles|Register|Create Shared|Shared Universe)/.test(t));
const pagerText = (html) => (html.match(/Page (\d+) of (\d+)/) || [])[0] || "";
const selectedTab = (html) => (html.match(/aria-selected="true"[^>]*data-id="(\w+)"/) || [])[1];

function activeSorted(s, sort) {
  const rows = s.brands.filter((b) => !b.archived);
  const name = (b) => b.title;
  if (sort === "worldwide") return rows.sort((a, b) => franchiseStats(s, b.id).worldwide - franchiseStats(s, a.id).worldwide || name(a).localeCompare(name(b)));
  return rows.sort((a, b) => name(a).localeCompare(name(b)) || a.id - b.id);
}

test("each sub-tab renders and only the active sub-tab is built", () => {
  const s = fixture();
  resetFranchiseView();
  const tabs = {
    franchises: render(s),
    universes: (setFranchiseTab("universes"), render(s)),
    archived: (setFranchiseTab("archived"), render(s)),
    standalone: (setFranchiseTab("standalone"), render(s)),
    register: (setFranchiseTab("register"), render(s)),
  };
  for (const [id, html] of Object.entries(tabs)) {
    assert.equal(selectedTab(html), id);
    for (const t of ["franchises", "universes", "archived", "standalone", "register"]) {
      assert.ok(html.includes(`data-action="franchiseSubTab" data-id="${t}"`), "tab button " + t);
    }
    assert.ok(html.includes('data-action="page" data-id="16"'), "Roadmaps link stays reachable");
  }
  // Franchises: cards only, no universes / register / standalone / archived cards.
  assert.equal(cardTitles(tabs.franchises).length, FRANCHISE_PAGE_SIZE);
  assert.ok(!tabs.franchises.includes("Create Shared Universe"));
  assert.ok(!tabs.franchises.includes("Register studio IP"));
  assert.ok(!tabs.franchises.includes("Standalone titles"));
  assert.ok(!tabs.franchises.includes("Archived Franchises ("));
  assert.ok(!tabs.franchises.includes("· Archived</h3>"));
  // Universes only.
  assert.ok(tabs.universes.includes("Create Shared Universe"));
  assert.ok(tabs.universes.includes("Shared Universe · Shared Universe A"));
  assert.ok(!tabs.universes.includes("franchise-action-bar"));
  assert.ok(!tabs.universes.includes("Register studio IP"));
  // Archived only.
  assert.ok(tabs.archived.includes("Archived Franchises (" + ARCHIVED + ")"));
  assert.ok(tabs.archived.includes('data-action="restoreBrand"'));
  assert.ok(!tabs.archived.includes('data-action="archiveBrand"'));
  assert.ok(!tabs.archived.includes("Standalone titles"));
  // Standalone only.
  assert.ok(tabs.standalone.includes("Standalone titles"));
  assert.ok(tabs.standalone.includes('data-action="attach"'));
  assert.ok(!tabs.standalone.includes("franchise-action-bar"));
  // Register only.
  assert.ok(tabs.register.includes("Register studio IP"));
  assert.ok(!tabs.register.includes("franchise-action-bar"));
  assert.ok(!tabs.register.includes("Create Shared Universe"));
  resetFranchiseView();
});

test("pagination slices the Franchises, Archived and Standalone lists", () => {
  const s = fixture();
  resetFranchiseView();
  const sorted = activeSorted(s, "name").map((b) => b.title);
  assert.equal(pagerText(render(s)), "Page 1 of 4");
  assert.deepEqual(cardTitles(render(s)), sorted.slice(0, 20));
  setFranchisePage("franchises", 3);
  assert.equal(pagerText(render(s)), "Page 3 of 4");
  assert.deepEqual(cardTitles(render(s)), sorted.slice(40, 60));
  setFranchisePage("franchises", 4);
  assert.deepEqual(cardTitles(render(s)), sorted.slice(60, 65));
  setFranchisePage("franchises", 99);
  assert.equal(pagerText(render(s)), "Page 4 of 4", "page is clamped");

  setFranchiseTab("archived");
  setFranchisePage("archived", 2);
  const arch = render(s);
  assert.equal(pagerText(arch), "Page 2 of 2");
  assert.equal(cardTitles(arch).length, ARCHIVED - 20);

  setFranchiseTab("standalone");
  const st1 = render(s);
  assert.equal(pagerText(st1), "Page 1 of 3");
  assert.equal((st1.match(/franchise-standalone-row/g) || []).length, 20);
  setFranchisePage("standalone", 3);
  const st3 = render(s);
  assert.equal((st3.match(/franchise-standalone-row/g) || []).length, STANDALONE - 40);
  resetFranchiseView();
});

test("search and sort narrow and order the Franchises list", () => {
  const s = fixture();
  resetFranchiseView();
  setFranchiseQuery("alpha");
  const alpha = s.brands.filter((b) => !b.archived && b.title.toLowerCase().includes("alpha")).map((b) => b.title).sort((a, b) => a.localeCompare(b));
  const html = render(s);
  const shown = [];
  const pages = Math.ceil(alpha.length / 20);
  for (let p = 1; p <= pages; p++) {
    setFranchisePage("franchises", p);
    shown.push(...cardTitles(render(s)));
  }
  assert.deepEqual(shown, alpha);
  assert.ok(html.includes('name="franchiseQuery" value="alpha"'));

  setFranchiseQuery("no such franchise");
  assert.ok(render(s).includes("No franchises match this search."));

  setFranchiseQuery("");
  setFranchiseSort("worldwide");
  assert.equal(getFranchiseView().pages.franchises, 1, "changing sort resets to page 1");
  const byGross = activeSorted(s, "worldwide").map((b) => b.title);
  assert.deepEqual(cardTitles(render(s)), byGross.slice(0, 20));

  setFranchiseSort("recent");
  const recent = s.brands
    .filter((b) => !b.archived)
    .map((b) => {
      const fst = franchiseStats(s, b.id);
      let latest = -Infinity;
      for (const f of fst.films) if (f.release != null && f.release > latest) latest = f.release;
      return { b, latest };
    })
    .sort((x, y) => y.latest - x.latest || x.b.title.localeCompare(y.b.title))
    .map((x) => x.b.title);
  // Linked TV can move a franchise up; brand 2 has a season at week 300.
  const got = cardTitles(render(s));
  assert.equal(got[0], s.brands[2].title);
  assert.deepEqual(got.filter((t) => t !== s.brands[2].title), recent.filter((t) => t !== s.brands[2].title).slice(0, 19));
  resetFranchiseView();
});

test("sub-tab, page, search and sort persist across a franchise action", () => {
  let s = fixture();
  resetFranchiseView();
  setFranchisePage("franchises", 3);
  setFranchiseSort("name");
  setFranchisePage("franchises", 3);
  const before = cardTitles(render(s));
  const target = s.brands.find((b) => b.title === before[0]);
  s = command(s, "franchiseHiatus", { brand: target.id, active: true });
  const after = render(s);
  assert.equal(selectedTab(after), "franchises");
  assert.equal(pagerText(after), "Page 3 of 4");
  assert.deepEqual(cardTitles(after), before);
  assert.ok(after.includes("On hiatus"));
  assert.deepEqual(getFranchiseView(), { tab: "franchises", pages: { franchises: 3, archived: 1, standalone: 1 }, query: "", sort: "name" });

  setFranchiseQuery("beta");
  setFranchisePage("franchises", 2);
  const betaTarget = s.brands.find((b) => !b.archived && b.title.toLowerCase().includes("beta"));
  s = command(s, "franchiseHiatus", { brand: betaTarget.id, active: true });
  const searched = render(s);
  assert.equal(getFranchiseView().query, "beta");
  assert.equal(pagerText(searched), "Page 2 of " + Math.ceil(s.brands.filter((b) => !b.archived && b.title.toLowerCase().includes("beta")).length / 20));

  setFranchiseTab("standalone");
  setFranchisePage("standalone", 2);
  const film = s.films.find((f) => !(f.brands || []).length && f.stage !== "Cancelled");
  s = command(s, "attach", { id: film.id, brand: 1 });
  const st = render(s);
  assert.equal(selectedTab(st), "standalone");
  assert.equal(pagerText(st), "Page 2 of 3");
  resetFranchiseView();
});

// Minimal DOM stand-in for lazy <select> filling.
function fakeSelect(kind, value) {
  const attrs = { "data-lazy-select": kind, "data-lazy-value": String(value ?? "") };
  return {
    dataset: {},
    value: String(value ?? ""),
    innerHTML: "",
    get options() {
      return [...this.innerHTML.matchAll(/<option value="([^"]*)"( selected)? *>/g)].map((m) => ({ value: m[1], selected: !!m[2] }));
    },
    hasAttribute: (k) => k in attrs,
    getAttribute: (k) => attrs[k],
  };
}
function fakeRoot(selects) {
  return { querySelectorAll: () => selects };
}

test("lazily built dropdowns fill with the same options the old selects rendered", () => {
  const s = fixture();
  resetFranchiseView();
  const html = render(s);
  const lazy = [...html.matchAll(/<select name="(\w+)" data-lazy-select="(\w+)" data-lazy-value="([^"]*)">([\s\S]*?)<\/select>/g)];
  assert.ok(lazy.length > 0);
  for (const m of lazy) assert.equal((m[4].match(/<option/g) || []).length, 1, "only the current option is built up front");

  const tv = fakeSelect("tvSeries", s.television.series[0].id);
  const uni = fakeSelect("universeChoice", 900);
  const attach = fakeSelect("attachBrands", 0);
  fillLazyFranchiseSelects(fakeRoot([tv, uni, attach]), s);
  const shows = s.television.series.filter((x) => x.status !== "Cancelled");
  assert.equal(tv.options.length, shows.length);
  assert.equal(tv.options.find((o) => o.selected).value, String(shows[0].id));
  assert.equal(uni.options.length, 1 + s.universes.length);
  assert.equal(uni.options.find((o) => o.selected).value, "900");
  assert.equal(attach.options.length, ACTIVE);
  assert.equal(attach.options[0].value, "0");

  setFranchiseTab("universes");
  const uniHtml = render(s);
  for (const name of ["brand", "film", "primaryBrand", "guestBrand"]) {
    assert.ok(uniHtml.includes(`<select name="${name}" data-lazy-select=`), name + " is lazy on universe cards");
  }
  const primary = fakeSelect("primaryBrand", "");
  fillLazyFranchiseSelects(fakeRoot([primary]), s);
  assert.equal(primary.options.length, 1 + ACTIVE);
  assert.equal(primary.options[0].value, "");
  resetFranchiseView();
});

test("rendering the Franchises page does not mutate game state", () => {
  const s = fixture();
  resetFranchiseView();
  for (const tab of ["franchises", "universes", "archived", "standalone", "register"]) {
    setFranchiseTab(tab);
    const before = structuredClone(s);
    render(s);
    render(s);
    assert.deepEqual(s, before, tab + " render mutated state");
  }
  resetFranchiseView();
});

test("save/load round trip keeps franchises and the page renders the same", () => {
  let s = fixture();
  resetFranchiseView();
  setFranchisePage("franchises", 2);
  const saved = structuredClone(migrate(structuredClone(s)));
  const before = render(saved);
  const loaded = migrate(parseSaveFile(serializeSaveFile(s, 0)).state);
  assert.deepEqual(loaded.brands, saved.brands);
  assert.deepEqual(loaded.films, saved.films);
  assert.equal(render(loaded), before);
  assert.equal(pagerText(before), "Page 2 of 4");
  resetFranchiseView();
});
