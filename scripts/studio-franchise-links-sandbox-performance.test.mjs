import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { save, load, encode } from "../work/studio-empire/saves.js";
import { initTelevision, tvPartnerOptions, tvSeriesBrand } from "../work/studio-empire/tv.js";
import { televisionPanel, tvLinkFranchiseOptionsHtml, TV_LINKS_PAGE_SIZE } from "../work/studio-empire/phase4b-ui.js";
import { sandboxUI, fillSandboxLazyDetails, SANDBOX_CONTROLS_TABS } from "../work/studio-empire/sandbox-ui.js";

const esc = (x) =>
  String(x ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const money = (n) => "$" + Math.round(n || 0).toLocaleString("en-US");
const helpers = {
  panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
  stats: (items) => '<div class="stats">' + items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") + "</div>",
  table: (cols, rows) => "<table>" + rows.map((row) => "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</table>",
  btn: (label, action, id = "", cls = "") => '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  form: (action, html, label, id = "") => '<form data-action="' + action + '" data-id="' + id + '">' + html + '<button class="gold">' + label + "</button></form>",
  field: (label, key, value = "", min) => "<label>" + label + '<input required name="' + key + '" value="' + esc(value) + '" ' + (min == null ? 'maxlength="150"' : 'type="number" min="' + min + '"') + "></label>",
  select: (label, key, opts, v) =>
    "<label>" + label + '<select name="' + key + '">' + (opts || []).map((o) => {
      const [id, t] = Array.isArray(o) ? o : [o, o];
      return '<option value="' + esc(id) + '" ' + (id === v ? "selected" : "") + ">" + esc(t) + "</option>";
    }).join("") + "</select></label>",
  go: (i, label = "Go " + i) => '<button type="button" data-action="page" data-id="' + i + '">' + label + "</button>",
  esc,
  money,
};

function withMockStorage(fn) {
  const prevLocal = globalThis.localStorage;
  const prevIdb = globalThis.indexedDB;
  const mem = new Map();
  globalThis.indexedDB = undefined;
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, v),
    removeItem: (k) => mem.delete(k),
  };
  try {
    return fn();
  } finally {
    globalThis.localStorage = prevLocal;
    globalThis.indexedDB = prevIdb;
  }
}

function fresh(mode = "Career") {
  return create({ studio: "Perf House", producer: "Austin Buhl", level: "1", cash: "900000", seed: 41, year: 2026, mode }, 41);
}

function greenlight(s, title, extra = {}) {
  const partner = tvPartnerOptions(s, "Broadcast/Cable")[0];
  Object.assign(s, command(s, "createTvSeries", {
    title,
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 4,
    budgetPerEpisode: 1400,
    distribution: "Broadcast/Cable",
    partner,
    releaseCadence: "Weekly",
    ...extra,
  }));
  return initTelevision(s).series.find((x) => x.title === title);
}

// Original Franchise Links option markup, kept here verbatim as the reference.
function legacyBrandOptions(s, brandId) {
  return (
    '<option value=""' + (brandId == null || brandId === "" ? " selected" : "") + ">Standalone</option>" +
    (s.brands || [])
      .filter((b) => b && !b.deleted && (!b.archived || (brandId != null && +b.id === +brandId)))
      .map((b) => '<option value="' + b.id + '"' + (String(b.id) === String(brandId ?? "") ? " selected" : "") + ">" + esc(b.title) + "</option>")
      .join("")
  );
}

function buildTvState() {
  const s = fresh();
  const linkedId = s.brands.length + 5;
  for (let i = 0; i < 30; i++) {
    s.brands.push({ id: s.brands.length, title: "Franchise " + String(i).padStart(2, "0"), recognition: 20, loyalty: 10, fatigue: 0 });
  }
  const archivedId = s.brands.length;
  s.brands.push({ id: archivedId, title: "Archived Franchise", archived: true, recognition: 5, loyalty: 5, fatigue: 0 });
  s.brands.push({ id: s.brands.length, title: "Deleted Franchise", deleted: true, recognition: 5, loyalty: 5, fatigue: 0 });
  for (let i = 1; i <= 45; i++) greenlight(s, "Series " + String(i).padStart(2, "0"));
  const tv = initTelevision(s);
  Object.assign(s, command(s, "linkTvSeries", { seriesId: tv.series[2].id, brandId: String(linkedId) }));
  tv.series[4].brandId = archivedId;
  for (const idx of [40, 41, 42, 43, 44]) {
    try { Object.assign(s, command(s, "cancelTvSeries", { seriesId: tv.series[idx].id })); } catch {}
  }
  return s;
}

const rowTitles = (html) => [...html.matchAll(/<tr><td><strong>([^<]*)<\/strong>/g)].map((m) => m[1]);
const rowSelects = (html) => [...html.matchAll(/<select form="([^"]+)" name="brandId"[^>]*>(.*?)<\/select>/g)].map((m) => ({ form: m[1], options: m[2] }));

test("Franchise Links paginates 20 series per page, keeps active-then-cancelled order, and search slices correctly", () => {
  const s = buildTvState();
  const tv = initTelevision(s);
  const active = tv.series.filter((x) => x.status !== "Cancelled");
  const cancelled = tv.series.filter((x) => x.status === "Cancelled");
  const ordered = [...active, ...cancelled].map((x) => x.title);
  assert.equal(TV_LINKS_PAGE_SIZE, 20);
  assert.ok(cancelled.length >= 1, "expected some cancelled series");

  const p1 = televisionPanel(s, helpers, { tvSubTab: "links" });
  assert.deepEqual(rowTitles(p1), ordered.slice(0, 20));
  assert.match(p1, /Page 1 of 3/);
  assert.match(p1, /data-action="tvLinksPage" data-id="2"/);
  assert.doesNotMatch(p1, />Previous</);

  const p2 = televisionPanel(s, helpers, { tvSubTab: "links", tvLinksPage: 2 });
  assert.deepEqual(rowTitles(p2), ordered.slice(20, 40));

  const p3 = televisionPanel(s, helpers, { tvSubTab: "links", tvLinksPage: 3 });
  assert.deepEqual(rowTitles(p3), ordered.slice(40));
  assert.match(p3, /tv-links-group/);
  assert.doesNotMatch(p3, />Next</);

  const clamped = televisionPanel(s, helpers, { tvSubTab: "links", tvLinksPage: 99 });
  assert.deepEqual(rowTitles(clamped), ordered.slice(40));

  const search = televisionPanel(s, helpers, { tvSubTab: "links", tvLinksQuery: "series 4" });
  const expected = ordered.filter((t) => t.toLowerCase().includes("series 4"));
  assert.deepEqual(rowTitles(search), expected.slice(0, 20));
  assert.match(search, /value="series 4"/);

  const none = televisionPanel(s, helpers, { tvSubTab: "links", tvLinksQuery: "zzz-no-match" });
  assert.equal(rowTitles(none).length, 0);
  assert.match(none, /No series match this search/);
});

test("Franchise Links rows render only the current franchise, and the opened list matches the original options exactly", () => {
  const s = buildTvState();
  const html = televisionPanel(s, helpers, { tvSubTab: "links" });
  const selects = rowSelects(html);
  assert.equal(selects.length, 20);
  for (const sel of selects) assert.ok((sel.options.match(/<option/g) || []).length <= 2, "row select should only carry its current choice");
  assert.ok(!html.includes("Franchise 29"), "full franchise list must not be rendered up front");

  const tv = initTelevision(s);
  const linked = tv.series[2];
  const linkedId = s.brands.find((b) => b.title === "Franchise 05").id;
  const linkedHtml = televisionPanel(s, helpers, { tvSubTab: "links", tvLinksQuery: linked.title });
  const linkedSel = rowSelects(linkedHtml)[0];
  assert.match(linkedSel.options, new RegExp('<option value="' + linkedId + '" selected>Franchise 05</option>'));
  assert.equal((linkedSel.options.match(/<option/g) || []).length, 2);

  for (const brandId of [null, "", String(linkedId), linkedId, String(s.brands.find((b) => b.title === "Archived Franchise").id)]) {
    assert.equal(tvLinkFranchiseOptionsHtml(s, brandId, esc, false), legacyBrandOptions(s, brandId));
  }
  const full = tvLinkFranchiseOptionsHtml(s, null, esc, false);
  assert.ok(full.includes("Franchise 29"));
  assert.ok(!full.includes("Deleted Franchise"));
  assert.ok(!full.includes("Archived Franchise"));
  assert.ok(tvLinkFranchiseOptionsHtml(s, String(s.brands.find((b) => b.title === "Archived Franchise").id), esc, false).includes("Archived Franchise"));

  // Same command and field names as before.
  assert.match(html, /<form id="tv-link-[^"]+" class="tv-link-form" data-action="linkTvSeries" data-id="" data-tv-draft="link:[^"]+">/);
  assert.match(html, /<input type="hidden" name="seriesId"/);
  assert.match(html, /<input type="hidden" name="universeId"/);
  assert.match(html, /<input type="hidden" name="phaseId"/);
  assert.match(html, /<button type="submit" form="tv-link-/);
  assert.equal(String(tvSeriesBrand(s, linked)), String(linkedId));
});

test("Franchise Links drafts still show the unsaved choice", () => {
  const s = buildTvState();
  const tv = initTelevision(s);
  const show = tv.series[0];
  const draftId = s.brands.find((b) => b.title === "Franchise 07").id;
  const html = televisionPanel(s, helpers, { tvSubTab: "links", tvDrafts: { ["link:" + show.id]: { brandId: String(draftId) } } });
  assert.match(rowSelects(html)[0].options, new RegExp('<option value="' + draftId + '" selected>Franchise 07</option>'));
});

function sandboxState() {
  const s = fresh("Sandbox");
  s.characters = s.characters || [];
  if (!s.characters.length) s.characters.push({ id: 1, name: "Test Hero", description: "Hero", status: "Active", preferred: null });
  return s;
}

const sandboxHelpers = () => ({ esc, field: helpers.field, select: helpers.select, btn: helpers.btn, panel: helpers.panel, form: helpers.form, go: helpers.go });

test("Sandbox Controls renders one sub-tab at a time and every section stays reachable", () => {
  withMockStorage(() => {
    const s = sandboxState();
    const ui = sandboxUI(s, sandboxHelpers());
    const markers = {
      controls: ["Classic marker", "Sandbox · ", "Custom box office benchmark", "Simulation settings"],
      talent: ["Talent & studios", "Edit professional", "New competing studio"],
      projects: ["Projects & franchises", "Test Hero"],
      distribution: ["Custom distribution agreement"],
      outcomes: ["Advanced outcomes · off by default"],
    };
    assert.deepEqual(SANDBOX_CONTROLS_TABS.map(([id]) => id), ["controls", "talent", "projects", "distribution", "outcomes"]);
    const rendered = {};
    for (const [id] of SANDBOX_CONTROLS_TABS) rendered[id] = ui.controls({ sandboxControlsTab: id }, "<section><h3>Classic marker</h3></section>");
    for (const [id, html] of Object.entries(rendered)) {
      assert.match(html, /data-action="sandboxControlsTab"/);
      assert.match(html, new RegExp('data-id="' + id + '"[^>]*>'));
      for (const m of markers[id]) assert.ok(html.includes(m), id + " should include " + m);
      for (const [other, list] of Object.entries(markers)) {
        if (other === id) continue;
        for (const m of list) assert.ok(!html.includes(m), id + " should not include " + other + " marker " + m);
      }
    }
    // Default tab is Controls.
    assert.equal(ui.controls({}, "<section><h3>Classic marker</h3></section>"), rendered.controls);
  });
});

test("Sandbox Controls collapsed editors render only summaries; opening inserts the original body", () => {
  withMockStorage(() => {
    const s = sandboxState();
    const ui = sandboxUI(s, sandboxHelpers());
    const projects = ui.controls({ sandboxControlsTab: "projects" }, "");
    assert.match(projects, /<details data-sb-lazy="sbd\d+"><summary>Test Hero<\/summary><\/details>/);
    assert.ok(!projects.includes('name="actor"'), "character form should not be built while collapsed");
    assert.ok((projects.match(/<option/g) || []).length === 0);

    // Minimal DOM stand-in for a lazy <details>.
    const attrs = new Map([["data-sb-lazy", projects.match(/data-sb-lazy="(sbd\d+)"><summary>Test Hero/)[1]]]);
    let inserted = "";
    const fake = {
      hasAttribute: (k) => attrs.has(k),
      getAttribute: (k) => attrs.get(k),
      setAttribute: (k, v) => attrs.set(k, v),
      insertAdjacentHTML: (_pos, html) => { inserted += html; },
    };
    assert.equal(fillSandboxLazyDetails(fake), true);
    assert.equal(fillSandboxLazyDetails(fake), false, "second open must not duplicate the body");
    assert.match(inserted, /<form data-action="sbCharacter" data-id="1">/);
    assert.match(inserted, /name="title"/);
    assert.match(inserted, /name="description"/);
    assert.match(inserted, /name="status"/);
    assert.match(inserted, /<select name="actor" data-sb-lazy-select="actors">/);
    assert.match(inserted, /Update character/);

    const controls = ui.controls({ sandboxControlsTab: "controls" }, "");
    assert.match(controls, /<summary>Simulation settings<\/summary><\/details>/);
    assert.ok(!controls.includes('data-action="sbSettings"'));
  });
});

test("Rendering Franchise Links and Sandbox Controls does not mutate game state", () => {
  withMockStorage(() => {
    const s = buildTvState();
    const before = structuredClone(s);
    for (const ui of [{ tvSubTab: "links" }, { tvSubTab: "links", tvLinksPage: 2 }, { tvSubTab: "links", tvLinksQuery: "series 1" }]) {
      televisionPanel(s, helpers, ui);
    }
    assert.deepEqual(s, before);

    const sb = sandboxState();
    const sbBefore = structuredClone(sb);
    const ui = sandboxUI(sb, sandboxHelpers());
    for (const [id] of SANDBOX_CONTROLS_TABS) ui.controls({ sandboxControlsTab: id }, "");
    ui.setup();
    assert.deepEqual(sb, sbBefore);
  });
});

test("Save/load round trip keeps state identical after rendering the optimized pages", () => {
  withMockStorage(() => {
    const s = buildTvState();
    const sb = sandboxState();
    save(0, s);
    save(4, sb);
    const loaded = load(0);
    const loadedSb = load(4);
    const loadedBefore = structuredClone(loaded);
    const loadedSbBefore = structuredClone(loadedSb);
    televisionPanel(loaded, helpers, { tvSubTab: "links", tvLinksPage: 2 });
    const ui = sandboxUI(loadedSb, sandboxHelpers());
    for (const [id] of SANDBOX_CONTROLS_TABS) ui.controls({ sandboxControlsTab: id }, "");
    assert.deepEqual(loaded, loadedBefore, "rendering Franchise Links must not change a loaded save");
    assert.deepEqual(loadedSb, loadedSbBefore, "rendering Sandbox Controls must not change a loaded save");
    save(0, loaded);
    save(4, loadedSb);
    const reloaded = load(0);
    // Compare against the same save/load cycle without any rendering.
    const control = structuredClone(loadedBefore);
    save(2, control);
    assert.deepEqual(encode(reloaded, false), encode(load(2), false), "save/load after rendering must match save/load without rendering");
    const controlSb = structuredClone(loadedSbBefore);
    save(5, controlSb);
    assert.deepEqual(encode(load(4), false), encode(load(5), false), "sandbox save/load after rendering must match save/load without rendering");

    // Continuous play and play interrupted by a save/load stay identical.
    const continuous = command(structuredClone(s), "advance", { weeks: 8 });
    save(1, s);
    const resumed = command(load(1), "advance", { weeks: 8 });
    const continuousAgain = command(structuredClone(s), "advance", { weeks: 8 });
    assert.deepEqual(encode(continuousAgain, false), encode(continuous, false), "advance must be deterministic");
    save(3, resumed);
    save(2, continuous);
    assert.deepEqual(encode(load(3), false), encode(load(2), false), "play interrupted by save/load must match continuous play");
  });
});
