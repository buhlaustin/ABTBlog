// Franchises page: sub-tabs (Franchises / Universes / Archived / Standalone Titles / Register),
// pagination, search and sort. Only the active sub-tab's HTML is built on each render, and the
// heavy <option> lists inside card management forms are built lazily when the form is opened.
// View state (tab, pages, search, sort) lives in this module, so it survives actions and re-renders.
import { franchiseDisplay } from "./franchise-names.js";
import { BRAND_NAME_MAX, brandOptions, canDeleteBrand, franchiseDeleteBlockers, listedBrands } from "./franchises.js";
import {
  UNIVERSE_STATUSES,
  CROSSOVER_TYPES,
  getUniverse,
  primaryBrandOf,
  participatingBrandsOf,
  universeBrands,
  universeStats,
  franchiseStats,
  franchiseTvSeries,
  universeTvSeries,
} from "./universes.js";
import { syncIpPortfolio } from "./ip.js";
import { tvSeriesBrand, tvSeriesUniverse, filmBoostForTv, tvShowCrossMediaStrength } from "./tv.js";
import { deals } from "./agreements.js";
import { genres } from "./world.js";
import { isSoldStudioFilm } from "./sold-film.js";

export const franchiseRename = { id: null, draft: "", error: "" };

export const FRANCHISE_PAGE_SIZE = 20;
export const FRANCHISE_TABS = [
  ["franchises", "Franchises"],
  ["universes", "Universes"],
  ["archived", "Archived"],
  ["standalone", "Standalone Titles"],
  ["register", "Register"],
];
export const FRANCHISE_SORTS = [
  ["name", "Name"],
  ["worldwide", "Worldwide"],
  ["recent", "Most recent"],
];
const TAB_IDS = FRANCHISE_TABS.map(([id]) => id);
const SORT_IDS = FRANCHISE_SORTS.map(([id]) => id);

let view = { tab: "franchises", pages: { franchises: 1, archived: 1, standalone: 1 }, query: "", sort: "name" };

export function getFranchiseView() {
  return { tab: view.tab, pages: { ...view.pages }, query: view.query, sort: view.sort };
}
export function setFranchiseTab(tab) {
  view.tab = TAB_IDS.includes(tab) ? tab : "franchises";
}
export function setFranchisePage(list, page) {
  if (!(list in view.pages)) return;
  view.pages[list] = Math.max(1, Math.floor(Number(page)) || 1);
}
export function setFranchiseQuery(query) {
  view.query = String(query ?? "");
  view.pages.franchises = 1;
}
export function setFranchiseSort(sort) {
  view.sort = SORT_IDS.includes(sort) ? sort : "name";
  view.pages.franchises = 1;
}
export function resetFranchiseView() {
  view = { tab: "franchises", pages: { franchises: 1, archived: 1, standalone: 1 }, query: "", sort: "name" };
}

let s;
let H = {};
const panel = (...a) => H.panel(...a);
const table = (...a) => H.table(...a);
const stats = (...a) => H.stats(...a);
const select = (...a) => H.select(...a);
const btn = (...a) => H.btn(...a);
const esc = (...a) => H.esc(...a);
const money = (...a) => H.money(...a);
const form = (...a) => H.form(...a);
const field = (...a) => H.field(...a);
const optField = (...a) => H.optField(...a);
const list = (...a) => H.list(...a);
const filmLink = (...a) => H.filmLink(...a);
const go = (...a) => H.go(...a);
const dealLabel = (...a) => H.dealLabel(...a);

function optionHtml(x, v) {
  const [id, t] = Array.isArray(x) ? x : [x, x];
  return '<option value="' + esc(id) + '" ' + (id === v ? "selected" : "") + ">" + esc(t) + "</option>";
}

// A <select> that renders only its initially selected option. The full list is
// identical to select()'s output and is filled in by fillLazyFranchiseSelects()
// when the user opens the surrounding <details>, focuses the control, or submits.
function lazySelect(label, key, kind, value, valueLabel) {
  return (
    `<label>${label}<select name="${key}" data-lazy-select="${kind}" data-lazy-value="` +
    esc(value ?? "") +
    '">' +
    '<option value="' +
    esc(value ?? "") +
    '" selected>' +
    esc(valueLabel ?? "") +
    "</option></select></label>"
  );
}

function universeChoiceLabel(universe) {
  if (universe == null || universe === "") return "Standalone (no universe)";
  const u = getUniverse(s, universe);
  return u ? u.title : "Standalone (no universe)";
}
function firstBrand() {
  return brandOptions(s)[0];
}
function firstBrandId() {
  const b = firstBrand();
  return b ? b[0] : "";
}
function firstBrandLabel() {
  const b = firstBrand();
  return b ? b[1] : "";
}

function lazyOptions(kind) {
  switch (kind) {
    case "tvSeries":
      return {
        opts: (s.television?.series || [])
          .filter((x) => x && x.status !== "Cancelled")
          .map((x) => [x.id, x.title + (tvSeriesBrand(s, x) != null ? " · " + (s.brands[tvSeriesBrand(s, x)]?.title || "") : "")]),
      };
    case "universeChoice":
      return { opts: [["", "Standalone (no universe)"], ...(s.universes || []).map((u) => [u.id, u.title])] };
    case "brands":
      return { opts: brandOptions(s) };
    case "attachBrands":
      return { opts: brandOptions(s) };
    case "crossoverFilms":
      return { opts: s.films.filter((x) => x.stage !== "Cancelled" && !isSoldStudioFilm(x)).map((x) => [x.id, x.title + " · " + x.stage]) };
    case "primaryBrand":
      return { opts: [["", "— Universe-level / None —"], ...brandOptions(s)] };
    case "guestBrand":
      return { opts: [["", "— None —"], ...brandOptions(s)] };
    default:
      return null;
  }
}

// Fill every lazy <select> under root (an element or the document). Safe to call repeatedly.
export function fillLazyFranchiseSelects(root, state) {
  if (!root || typeof root.querySelectorAll !== "function") return 0;
  if (state) s = state;
  if (!s || !H.esc) return 0;
  const selects = [...root.querySelectorAll("select[data-lazy-select]")];
  if (root.matches?.("select[data-lazy-select]")) selects.unshift(root);
  let filled = 0;
  for (const sel of selects) {
    if (sel.dataset.lazyFilled === "1") continue;
    const spec = lazyOptions(sel.getAttribute("data-lazy-select"));
    if (!spec) continue;
    const current = sel.value;
    const hasCurrentAttr = sel.hasAttribute("data-lazy-value");
    const wanted = hasCurrentAttr ? sel.getAttribute("data-lazy-value") : current;
    let opts = spec.opts;
    // Match the original select(): selected when option id === v (strict).
    let v = opts.find((x) => String(Array.isArray(x) ? x[0] : x) === String(wanted));
    v = v ? (Array.isArray(v) ? v[0] : v) : wanted;
    sel.innerHTML = opts.map((x) => optionHtml(x, v)).join("");
    sel.dataset.lazyFilled = "1";
    filled++;
  }
  return filled;
}

function paginate(rows, list) {
  const pages = Math.max(1, Math.ceil(rows.length / FRANCHISE_PAGE_SIZE));
  const page = Math.max(1, Math.min(pages, view.pages[list] || 1));
  view.pages[list] = page;
  return { page, pages, slice: rows.slice((page - 1) * FRANCHISE_PAGE_SIZE, page * FRANCHISE_PAGE_SIZE) };
}

function pager(list, info, total, noun) {
  if (info.pages <= 1) {
    return '<p class="stream-pageinfo franchise-pageinfo">' + total + " " + noun + (total === 1 ? "" : "s") + "</p>";
  }
  return (
    '<div class="stream-pager franchise-pager">' +
    (info.page > 1 ? btn("Previous", "franchisePage", list + ":" + (info.page - 1)) : "") +
    '<span class="stream-pageinfo">Page ' +
    info.page +
    " of " +
    info.pages +
    " · " +
    total +
    " " +
    noun +
    (total === 1 ? "" : "s") +
    "</span>" +
    (info.page < info.pages ? btn("Next", "franchisePage", list + ":" + (info.page + 1)) : "") +
    "</div>"
  );
}

// Sort metrics for every franchise in one pass over films and TV series, matching
// franchiseStats(): worldwide sums dom + int over the franchise's listed films
// (primary films plus Shared co-owned crossovers); recent is the latest release
// week among those films and linked TV seasons.
function franchiseSortMetrics(sort) {
  const worldwide = new Map();
  const recent = new Map();
  const bump = (map, id, w) => {
    if (id == null || id === "") return;
    const k = +id;
    if (w > (map.has(k) ? map.get(k) : -Infinity)) map.set(k, w);
  };
  for (const f of s.films || []) {
    if (f.stage === "Cancelled") continue;
    const primary = primaryBrandOf(f);
    const owners = [primary];
    if (f.crossoverType === "Shared") {
      for (const g of participatingBrandsOf(f)) if (+g !== +primary) owners.push(g);
    }
    for (const id of owners) {
      if (id == null || id === "") continue;
      const k = +id;
      if (sort === "worldwide") worldwide.set(k, (worldwide.get(k) || 0) + (f.dom || 0) + (f.int || 0));
      else if (f.release != null) bump(recent, k, f.release);
    }
  }
  if (sort === "recent") {
    for (const show of s.television?.series || []) {
      if (!show || show.brandId == null || show.brandId === "") continue;
      const id = Number(show.brandId);
      if (!Number.isInteger(id) || !s.brands?.[id]) continue;
      for (const season of show.seasons || []) {
        if (season.stage === "Cancelled") continue;
        bump(recent, id, tvCanonWeek(show, season));
      }
    }
  }
  return { worldwide, recent };
}

export function sortFranchises(rows, sort, metrics) {
  const out = rows.slice();
  const name = (b) => String(b.title || "");
  if (sort === "worldwide") {
    out.sort((a, b) => (metrics.get(b.id).worldwide - metrics.get(a.id).worldwide) || name(a).localeCompare(name(b)));
  } else if (sort === "recent") {
    out.sort((a, b) => (metrics.get(b.id).recent - metrics.get(a.id).recent) || name(a).localeCompare(name(b)));
  } else {
    out.sort((a, b) => name(a).localeCompare(name(b)) || a.id - b.id);
  }
  return out;
}

function franchiseTools() {
  return (
    '<div class="franchise-tools">' +
    '<label>Search franchises<input type="search" name="franchiseQuery" value="' +
    esc(view.query) +
    '" placeholder="Name" autocomplete="off"></label>' +
    '<label>Sort<select name="franchiseSort">' +
    FRANCHISE_SORTS.map(
      ([id, label]) => '<option value="' + id + '"' + (view.sort === id ? " selected" : "") + ">" + label + "</option>",
    ).join("") +
    "</select></label>" +
    "</div>"
  );
}

function activeFranchisesList() {
  const all = listedBrands(s).filter((b) => !b.archived);
  const q = view.query.trim().toLowerCase();
  let rows = q ? all.filter((b) => String(b.title || "").toLowerCase().includes(q)) : all;
  if (view.sort !== "name") {
    const m = franchiseSortMetrics(view.sort);
    const metrics = new Map();
    for (const b of rows) {
      metrics.set(b.id, {
        worldwide: m.worldwide.get(+b.id) || 0,
        recent: m.recent.has(+b.id) ? m.recent.get(+b.id) : -Infinity,
      });
    }
    rows = sortFranchises(rows, view.sort, metrics);
  } else {
    rows = sortFranchises(rows, "name", null);
  }
  const info = paginate(rows, "franchises");
  const body =
    franchiseTools() +
    (rows.length
      ? info.slice.map((b) => franchiseCard(b)).join("")
      : '<p class="panel-hint">' + (q ? "No franchises match this search." : "No franchises yet. Register one from the Register tab.") + "</p>") +
    pager("franchises", info, rows.length, "franchise");
  return body;
}

function archivedFranchisesList() {
  const archived = listedBrands(s).filter((b) => b.archived);
  const info = paginate(archived, "archived");
  return panel(
    "Archived Franchises (" + archived.length + ")",
    (archived.length
      ? info.slice.map((b) => franchiseCard(b)).join("")
      : '<p class="panel-hint">No archived franchises.</p>') +
      pager("archived", info, archived.length, "archived franchise"),
  );
}

function lazyAttach(f) {
  const opts = brandOptions(s);
  if (
    !f.distributionOnly &&
    !f.brands.length &&
    opts.length &&
    f.stage !== "Cancelled" &&
    !isSoldStudioFilm(f)
  ) {
    return form("attach", lazySelect("Franchise", "brand", "attachBrands", opts[0][0], opts[0][1]), "Add film", f.id);
  }
  return "";
}

function standaloneTitlesList() {
  const rows = s.films.filter((x) => !x.brands.length && x.stage !== "Cancelled");
  const info = paginate(rows, "standalone");
  return panel(
    "Standalone titles",
    (rows.length
      ? info.slice.map((x) => '<div class="franchise-standalone-row">' + filmLink(x) + lazyAttach(x) + "</div>").join("")
      : '<p class="panel-hint">No standalone titles.</p>') +
      pager("standalone", info, rows.length, "standalone title"),
  );
}

function tvCanonWeek(show, season) {
  if (season.premiereWeek != null) return season.premiereWeek;
  const sch = season.schedule || {};
  return (season.startWeek || 0) + (sch.devWeeks || 0) + (sch.writersWeeks || 0) + (sch.prodWeeks || 0) + (sch.postWeeks || 0);
}

function tvShowSeasonsLabel(show) {
  const n = (show.seasons || []).filter((x) => x.stage !== "Cancelled").length;
  return n + (n === 1 ? " season" : " seasons");
}

function tvShowNetwork(show) {
  const latest = (show.seasons || [])[show.seasons.length - 1];
  return latest?.partner || "—";
}

function tvShowReception(show) {
  const done = (show.seasons || []).filter((x) => x.quality != null);
  if (!done.length) return "TBD";
  const q = Math.round(done.reduce((a, x) => a + x.quality, 0) / done.length);
  const v = done.filter((x) => x.viewership).reduce((a, x) => a + x.viewership, 0) / Math.max(1, done.filter((x) => x.viewership).length);
  return "Q" + q + (v ? " · " + v.toFixed(1) + "M avg" : "");
}

function tvBoostStatusText(show) {
  const filmIn = filmBoostForTv(s, show).boost;
  const strength = tvShowCrossMediaStrength(s, show);
  const bits = [];
  if (strength > 0) bits.push("TV → films active");
  if (filmIn > 0) bits.push("Films → TV +" + (Math.round(filmIn * 1000) / 10) + "%");
  return bits.length ? bits.join(" · ") : tvSeriesBrand(s, show) != null || tvSeriesUniverse(s, show) != null ? "Idle" : "—";
}

// Combined canon timeline: films + linked TV seasons with medium badges.
function crossMediaCanonTable(films, shows) {
  const rows = [];
  for (const f of films || []) {
    if (f.stage === "Cancelled") continue;
    const week = f.release ?? null;
    rows.push({
      week,
      sort: week ?? 1e9,
      cells: [
        '<span class="uni-chip">Film</span>',
        filmLink(f),
        esc(f.stage),
        week != null ? "Week " + week : "TBD",
        f.audienceScore != null && week != null && week <= s.week ? "Audience " + f.audienceScore : "—",
        money((f.dom || 0) + (f.int || 0)),
        "—",
      ],
    });
  }
  for (const show of shows || []) {
    for (const season of show.seasons || []) {
      if (season.stage === "Cancelled") continue;
      const week = tvCanonWeek(show, season);
      rows.push({
        week,
        sort: week,
        cells: [
          '<span class="uni-chip tv-badge-universe">TV Series</span>',
          esc(show.title) + " · S" + season.seasonNumber + " <small>(" + esc(show.format) + " · " + esc(tvShowSeasonsLabel(show)) + " · " + esc(tvShowNetwork(show)) + ")</small>",
          esc(season.stage),
          (season.premiereWeek != null ? "Week " : "Target week ") + week,
          season.quality != null ? "Q" + season.quality + (season.viewership ? " · " + season.viewership + "M avg" : "") : "TBD",
          money(season.revenue || 0),
          esc(tvBoostStatusText(show)),
        ],
      });
    }
  }
  if (!rows.length) return '<p class="panel-hint">No linked TV series yet.</p>';
  rows.sort((a, b) => a.sort - b.sort);
  return table("Medium|Title|Stage|Release|Reception|Revenue|Cross-Media Boost", rows.map((r) => r.cells));
}

function tvStatsRow(st) {
  return stats([
    ["TV series", String(st.tvSeriesCount || 0)],
    ["TV seasons", String(st.tvSeasons || 0)],
    ["TV revenue", money(st.tvRevenue || 0)],
    ["TV avg viewership", st.tvAvgViewership ? st.tvAvgViewership + "M" : "—"],
    ["TV avg quality", st.tvAvgQuality ?? "—"],
    ["TV awards / nods", (st.tvAwards || 0) + " / " + (st.tvNominations || 0)],
    ["TV library value", money(st.tvLibraryValue || 0)],
  ]);
}

function tvLinkActions(scope, id, defaultFormat) {
  const shows = (s.television?.series || []).filter((x) => x && x.status !== "Cancelled");
  const hidden =
    scope === "brand"
      ? '<input type="hidden" name="brandId" value="' + id + '">'
      : '<input type="hidden" name="universeId" value="' + id + '">';
  const launch =
    '<form class="compact-form franchise-tv-launch" data-action="createTvSeries" data-id="">' +
    hidden +
    '<input type="hidden" name="format" value="' + defaultFormat + '">' +
    field("TV spin-off title", "title") +
    select("Genre", "genre", genres) +
    '<button type="submit" class="gold">+ Launch TV Spin-Off</button></form>';
  const link = shows.length
    ? '<form class="compact-form" data-action="linkTvSeries" data-id="">' +
      hidden +
      lazySelect("Existing TV series", "seriesId", "tvSeries", shows[0].id, shows[0].title + (tvSeriesBrand(s, shows[0]) != null ? " · " + (s.brands[tvSeriesBrand(s, shows[0])]?.title || "") : "")) +
      '<button type="submit">Link TV series</button></form>'
    : "";
  return '<div class="tv-link-actions' + (scope === "brand" ? " franchise-tv-actions" : " action-grid") + '">' + launch + link + "</div>";
}

function franchiseRenameForm(b) {
  const renaming = String(franchiseRename.id ?? "") === String(b.id);
  const draft = renaming && franchiseRename.draft != null && franchiseRename.draft !== ""
    ? franchiseRename.draft
    : b.title;
  if (!renaming) {
    return btn("Rename", "promptRenameBrand", b.id, "franchise-btn-secondary franchise-rename-btn");
  }
  const error = franchiseRename.error
    ? '<p class="franchise-rename-error" role="alert">' + esc(franchiseRename.error) + "</p>"
    : "";
  return (
    '<form class="franchise-rename-form" data-action="renameBrand" data-id="' +
    esc(String(b.id)) +
    '"><input type="hidden" name="brand" value="' +
    b.id +
    '"><input name="name" maxlength="' +
    BRAND_NAME_MAX +
    '" value="' +
    esc(draft) +
    '" aria-label="Franchise name"><button class="gold" type="submit">Save</button>' +
    btn("Cancel", "cancelRenameBrand", b.id, "franchise-btn-secondary franchise-cancel-rename") +
    "</form>" +
    error
  );
}
function franchiseLifecycleControls(b) {
  const hidden = '<input type="hidden" name="brand" value="' + b.id + '">';
  const rename = franchiseRenameForm(b);
  if (b.archived) {
    return (
      '<div class="franchise-lifecycle">' +
      rename +
      '<form data-action="restoreBrand" data-id="" class="franchise-inline-form">' + hidden + '<button class="franchise-btn-secondary">Restore</button></form>' +
      "</div>"
    );
  }
  const deletable = canDeleteBrand(s, b.id);
  const blockers = franchiseDeleteBlockers(s, b.id);
  return (
    '<div class="franchise-lifecycle">' +
    rename +
    '<form data-action="archiveBrand" data-id="" class="franchise-inline-form">' + hidden + '<button class="franchise-btn-secondary">Archive</button></form>' +
    (deletable
      ? '<form data-action="deleteBrand" data-id="" class="franchise-inline-form">' + hidden + '<button class="franchise-btn-danger">Delete</button></form>'
      : '<p class="panel-hint">Delete unavailable · ' +
        esc(blockers.join(", ")) +
        ". Archive it instead to hide it from active dropdowns.</p>") +
    "</div>"
  );
}
function franchiseCard(b) {
  const uniOptions = [
    ["", "Standalone (no universe)"],
    ...(s.universes || []).map((u) => [u.id, u.title]),
  ];
  const fst = franchiseStats(s, b.id);
  const parentUni = getUniverse(s, b.universe);
  return panel(
    esc(b.title) +
      (parentUni ? " · " + esc(parentUni.title) : " · Standalone franchise") +
      (b.hiatus ? " · On hiatus" : "") +
      (b.archived ? " · Archived" : ""),
    deals(s)
            .filter((a) => a.brand === b.id)
            .map(dealLabel)
            .join("<br>") +
            "<p>Owned by " +
            esc(s.studio) +
            (franchiseDisplay(b.description) ? " · " + esc(franchiseDisplay(b.description)) : "") +
            "</p><p>Characters · " +
            esc(franchiseDisplay(b.characters) || "—") +
            " / Canon · " +
            esc(franchiseDisplay(b.canon) || "—") +
            "</p><details><summary>Edit continuity, universe & hiatus</summary>" +
            form(
              "editBrand",
              optField("Characters", "characters", franchiseDisplay(b.characters)) +
                optField("Canon", "canon", franchiseDisplay(b.canon)),
              "Update",
              b.id,
            ) +
            form(
              "assignBrandUniverse",
              '<input type="hidden" name="brand" value="' +
                b.id +
                '">' +
                lazySelect("Shared universe", "universe", "universeChoice", b.universe ?? "", universeChoiceLabel(b.universe)),
              "Update universe",
            ) +
            form(
              "franchiseHiatus",
              '<input type="hidden" name="brand" value="' +
                b.id +
                '"><input type="hidden" name="active" value="' +
                (!b.hiatus) +
                '">',
              b.hiatus ? "End hiatus" : "Put on hiatus",
            ) +
            form(
              "rebootFranchise",
              '<input type="hidden" name="brand" value="' + b.id + '">',
              "Reboot franchise",
            ) +
            "</details>" +
            stats([
              ["Recognition", franchiseDisplay(b.recognition) || "0"],
              ["Loyalty", franchiseDisplay(b.loyalty) || "0"],
              ["Fatigue", franchiseDisplay(b.fatigue) || "0"],
              ["Confidence", b.confidence ?? 50],
              ["Critics", b.critical ?? "—"],
              ["Momentum", b.momentum ?? 0],
              ["Continuity", b.consistency ?? 100],
              ["Worldwide (Primary)", money(fst.worldwide)],
              ["Spent (Primary)", money(fst.totalSpend)],
              ["Net (Primary)", money(fst.profit)],
              ["Licensing", money(fst.licensingRevenue)],
            ]) +
            list(fst.films) +
            "<p><strong>Linked TV Series (" +
            franchiseTvSeries(s, b.id).length +
            "):</strong></p>" +
            tvStatsRow(fst) +
            crossMediaCanonTable([], franchiseTvSeries(s, b.id)) +
            (b.archived ? "" : tvLinkActions("brand", b.id, "Spin-Off")) +
            (fst.crossoverAppearances.length
              ? "<p><strong>Crossover appearances (financials credited to primary franchise):</strong> " +
                fst.crossoverAppearances.map(filmLink).join(" ") +
                "</p>"
              : "") +
            '<div class="franchise-action-bar">' +
            (b.archived ? "" : btn("Plan installment", "original", b.id, "gold franchise-btn-primary")) +
            franchiseLifecycleControls(b) +
            "</div>",
  );
}
export function franchisesPage(state, h) {
  s = state;
  H = h;
  syncIpPortfolio(s, { persist: false });
  const universes = s.universes || [];
  const uniOptions = [
    ["", "Standalone (no universe)"],
    ...universes.map((u) => [u.id, u.title]),
  ];
  const buildUniverseCards = () => universes
    .map((u) => {
      const st = universeStats(s, u.id);
      const uBrands = universeBrands(s, u.id);
      const sagaOptions = [
        ["", "Direct universe phase (no saga)"],
        ...(u.sagas || []).map((sg) => [sg.id, sg.title]),
      ];
      const sagaBlocks = (u.sagas || [])
        .map((sg, si) => {
          const phaseRows = (sg.phases || [])
            .map((ph, pi) => {
              const entries = s.plans.filter((r) => r.phaseId === ph.id);
              const pFilms = st.films.filter((f) => f.phaseId === ph.id);
              return (
                '<div class="line"><strong>' +
                esc(ph.title) +
                "</strong> · " +
                esc(ph.status) +
                " · " +
                entries.length +
                " roadmap / " +
                pFilms.length +
                " films " +
                (ph.status !== "Announced" && ph.status !== "Concluded"
                  ? form(
                      "announcePhase",
                      '<input type="hidden" name="universe" value="' +
                        u.id +
                        '"><input type="hidden" name="phaseId" value="' +
                        ph.id +
                        '">',
                      "Announce phase",
                    )
                  : "") +
                (pi > 0
                  ? form(
                      "reorderPhase",
                      '<input type="hidden" name="universe" value="' +
                        u.id +
                        '"><input type="hidden" name="phase" value="' +
                        ph.id +
                        '"><input type="hidden" name="dir" value="up">',
                      "↑",
                    )
                  : "") +
                (pi + 1 < sg.phases.length
                  ? form(
                      "reorderPhase",
                      '<input type="hidden" name="universe" value="' +
                        u.id +
                        '"><input type="hidden" name="phase" value="' +
                        ph.id +
                        '"><input type="hidden" name="dir" value="down">',
                      "↓",
                    )
                  : "") +
                "</div>"
              );
            })
            .join("");
          return (
            '<div class="line"><strong>Saga: ' +
            esc(sg.title) +
            "</strong> · " +
            esc(sg.status) +
            (sg.description ? " — " + esc(sg.description) : "") +
            (sg.status !== "Concluded"
              ? form(
                  "concludeSaga",
                  '<input type="hidden" name="universe" value="' +
                    u.id +
                    '"><input type="hidden" name="saga" value="' +
                    sg.id +
                    '">',
                  "Conclude saga",
                )
              : "") +
            (si > 0
              ? form(
                  "reorderSaga",
                  '<input type="hidden" name="universe" value="' +
                    u.id +
                    '"><input type="hidden" name="saga" value="' +
                    sg.id +
                    '"><input type="hidden" name="dir" value="up">',
                  "↑",
                )
              : "") +
            (si + 1 < u.sagas.length
              ? form(
                  "reorderSaga",
                  '<input type="hidden" name="universe" value="' +
                    u.id +
                    '"><input type="hidden" name="saga" value="' +
                    sg.id +
                    '"><input type="hidden" name="dir" value="down">',
                  "↓",
                )
              : "") +
            phaseRows +
            "</div>"
          );
        })
        .join("");
      const directPhases = (u.phases || [])
        .map((ph) => {
          const entries = s.plans.filter((r) => r.phaseId === ph.id);
          return (
            '<div class="line"><strong>' +
            esc(ph.title) +
            "</strong> · " +
            esc(ph.status) +
            " · " +
            entries.length +
            " roadmap entries " +
            (ph.status !== "Announced" && ph.status !== "Concluded"
              ? form(
                  "announcePhase",
                  '<input type="hidden" name="universe" value="' +
                    u.id +
                    '"><input type="hidden" name="phaseId" value="' +
                    ph.id +
                    '">',
                  "Announce phase",
                )
              : "") +
            "</div>"
          );
        })
        .join("");
      return panel(
        "Shared Universe · " +
          esc(u.title) +
          " (" +
          esc(u.status) +
          (u.rebootCount ? " · Reboot #" + u.rebootCount : "") +
          ")",
        "<p>" +
          esc(u.description || "Shared cinematic universe.") +
          "</p>" +
          stats([
            ["Worldwide", money(st.worldwide)],
            ["Domestic", money(st.domestic)],
            ["Studio receipts", money(st.revenue)],
            ["Profit", money(st.profit)],
            ["Production spend", money(st.productionSpend)],
            ["Marketing spend", money(st.marketingSpend)],
            ["Licensing", money(st.licensingRevenue)],
            ["Audience", st.audienceSatisfaction ?? "—"],
            ["Recognition", st.recognition],
            ["Momentum", st.momentum],
            ["Fatigue", st.fatigue],
            ["Awards / Nods", st.awards + " / " + st.nominations],
            ["Released / Upcoming", st.releasedCount + " / " + st.upcomingCount],
            ["Franchises", st.franchisesCount],
            ["Active talent", st.activeTalentCount],
          ]) +
          '<div class="uni-rollup">' +
          "<p><strong>Member Franchises (" +
          uBrands.length +
          "):</strong> " +
          (uBrands.length
            ? uBrands
                .map((b) => {
                  const cnt = franchiseStats(s, b.id).films.length;
                  return '<span class="uni-chip">' + esc(b.title) + " (" + cnt + ")</span>";
                })
                .join(" ")
            : '<span class="badge-muted">None yet</span>') +
          "</p>" +
          (st.films.length
            ? table(
                "Universe Film|Franchise|Crossover Type|Stage|Worldwide",
                st.films.map((uf) => {
                  const pb = primaryBrandOf(uf);
                  const guests = participatingBrandsOf(uf);
                  const ct = uf.crossoverType && uf.crossoverType !== "None" ? uf.crossoverType : "Standalone";
                  return [
                    filmLink(uf),
                    pb != null ? esc(s.brands[pb]?.title || "—") : "Universe Event",
                    esc(ct) + (guests.length ? " (" + guests.map((g) => esc(s.brands[g]?.title || "")).join(", ") + ")" : ""),
                    esc(uf.stage),
                    money((uf.dom || 0) + (uf.int || 0)),
                  ];
                }),
              )
            : '<p class="panel-hint">No films linked to this universe yet.</p>') +
          "<p><strong>Linked TV Series (" +
          universeTvSeries(s, u.id).length +
          "):</strong></p>" +
          tvStatsRow(st) +
          crossMediaCanonTable([], universeTvSeries(s, u.id)) +
          tvLinkActions("universe", u.id, "Spin-Off") +
          "</div>" +
          (sagaBlocks || directPhases
            ? '<div class="uni-structure">' + sagaBlocks + directPhases + "</div>"
            : '<p class="panel-hint">No sagas or phases defined yet (optional).</p>') +
          '<details class="uni-manage"><summary>Manage Universe · Structure, Franchises &amp; Settings</summary>' +
          '<div class="action-grid uni-manage-grid">' +
          '<div class="action-card"><h4>Structure (Sagas &amp; Phases)</h4>' +
          '<form class="compact-form" data-action="createSaga" data-id=""><input type="hidden" name="universe" value="' + u.id + '">' +
          field("New saga title", "title") +
          optField("Description", "description") +
          '<button type="submit">Add saga</button></form>' +
          '<form class="compact-form" data-action="createPhase" data-id=""><input type="hidden" name="universe" value="' + u.id + '">' +
          select("Parent saga (optional)", "saga", sagaOptions) +
          field("New phase title", "title") +
          optField("Description", "description") +
          '<button type="submit">Add phase</button></form>' +
          "</div>" +
          '<div class="action-card"><h4>Franchises &amp; Films</h4>' +
          '<form class="compact-form" data-action="brand" data-id=""><input type="hidden" name="universe" value="' + u.id + '">' +
          field("New franchise in universe", "title") +
          optField("Description", "description") +
          '<button type="submit" class="gold">Create franchise</button></form>' +
          (brandOptions(s).length
            ? '<form class="compact-form" data-action="assignBrandUniverse" data-id=""><input type="hidden" name="universe" value="' + u.id + '">' +
              lazySelect("Add existing franchise", "brand", "brands", firstBrandId(), firstBrandLabel()) +
              '<button type="submit">Add franchise</button></form>'
            : "") +
          (s.films.some((x) => x.stage !== "Cancelled" && !isSoldStudioFilm(x))
            ? '<form class="compact-form" data-action="setFilmCrossover" data-id=""><input type="hidden" name="universe" value="' + u.id + '">' +
              (() => { const first = s.films.find((x) => x.stage !== "Cancelled" && !isSoldStudioFilm(x)); return lazySelect("Film", "film", "crossoverFilms", first.id, first.title + " · " + first.stage); })() +
              select("Crossover type", "crossoverType", CROSSOVER_TYPES.map((t) => [t, t === "None" ? "Standalone" : t + " Crossover"])) +
              (brandOptions(s).length
                ? lazySelect("Primary / Host franchise (optional)", "primaryBrand", "primaryBrand", "", "— Universe-level / None —") +
                  lazySelect("Guest / Co-owned franchise (optional)", "guestBrand", "guestBrand", "", "— None —")
                : "") +
              '<button type="submit">Link film &amp; crossover</button></form>'
            : "") +
          "</div>" +
          '<div class="action-card"><h4>Universe Settings &amp; Status</h4>' +
          '<form class="compact-form" data-action="editUniverse" data-id="' + u.id + '">' +
          field("Rename universe", "title", u.title) +
          optField("Description", "description", u.description) +
          '<button type="submit">Save details</button></form>' +
          '<form class="compact-form" data-action="setUniverseStatus" data-id="' + u.id + '">' +
          select("Status", "status", UNIVERSE_STATUSES, u.status) +
          '<button type="submit">Update status</button></form>' +
          '<form class="compact-form" data-action="rebootUniverse" data-id="' + u.id + '">' +
          '<button type="submit" class="danger">Reboot universe</button></form>' +
          "</div>" +
          "</div></details>",
      );
    })
    .join("");
  ;
  const tabBar =
    '<div class="sub-tabs franchise-sub-tabs" role="tablist" aria-label="Franchises views">' +
    FRANCHISE_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (view.tab === id) +
        '" class="' +
        (view.tab === id ? "selected" : "") +
        '" data-action="franchiseSubTab" data-id="' +
        id +
        '">' +
        label +
        "</button>",
    ).join("") +
    "</div>";
  let content = "";
  if (view.tab === "universes") {
    content =
      panel(
        "Create Shared Universe",
        form(
          "createUniverse",
          field("Universe name", "title") +
            optField("Description", "description"),
          "Create universe",
        ),
      ) + buildUniverseCards();
  } else if (view.tab === "archived") {
    content = archivedFranchisesList();
  } else if (view.tab === "standalone") {
    content = standaloneTitlesList();
  } else if (view.tab === "register") {
    content = panel(
      "Register studio IP (Franchise)",
      form(
        "brand",
        field("Franchise", "title") +
          select("Shared universe (optional)", "universe", uniOptions) +
          optField("Description", "description") +
          optField("Recurring characters", "characters") +
          optField("Continuity notes", "canon"),
        "Register",
      ),
    );
  } else {
    content = activeFranchisesList();
  }
  return go(16) + tabBar + content;
}
