import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { library, availableOn, previewBulkWindows, filterStreamingWindows } from "../work/studio-empire/network.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  renderStreamingHub,
  setStreamingTab,
  setWindowsQuery,
  setWindowsStatus,
  setWindowsPage,
  getWindowsView,
  setWindowsResult,
  WINDOWS_PAGE_SIZE,
} from "../work/studio-empire/streaming-ui.js";
import { money } from "../work/studio-empire/currency.js";

const uiHelpers = {
  btn: (label, action, id = "", cls = "") =>
    "<button type=\"button\" class=\"" + cls + "\" data-action=\"" + action + "\" data-id=\"" + id + "\">" + label + "</button>",
  field: (label, key, value = "") => "<label>" + label + "<input name=\"" + key + "\" value=\"" + value + "\"></label>",
  form: (action, html, label, id = "") => "<form data-action=\"" + action + "\" data-id=\"" + id + "\">" + html + "<button>" + label + "</button></form>",
  select: (label, key, opts) => "<label>" + label + "<select name=\"" + key + "\">" + opts.map((x) => Array.isArray(x) ? x[1] : x).join(",") + "</select></label>",
  panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
  esc: (x) => String(x).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;"),
  money,
  filmLink: (f) => f.title,
  go: () => "",
  stats: () => "",
};

function film(id, title = "Catalog " + String(id).padStart(3, "0")) {
  return {
    id,
    title,
    stage: "Library",
    release: 1000 - id,
    genre: "Drama",
    deals: [],
    offers: [],
    contracts: [],
    brands: [],
    audienceScore: 70,
    history: [],
    weekly: [],
  };
}

function fixture(count = 65, configure = () => {}) {
  let s = create({
    studio: "Test Studio",
    producer: "Test Producer",
    level: "1",
    cash: "1000000",
    seed: 42,
    year: 2021,
    mode: "Sandbox",
    unlimited: true,
    rivals: 5,
    openStreaming: true,
  });
  s.cash = 500000;
  s.rep = 70;
  s = command(s, "launch", {
    title: "Test Service",
    price: 11,
    wait: 0,
    territories: 1,
    marketing: 80,
    content: 40,
    initial: "Selected",
  });
  s.week = 20;
  s.films = s.films.filter((f) => f.stage !== "Library");
  for (let i = 1; i <= count; i++) {
    const f = film(i);
    configure(f, i, s);
    s.films.push(f);
  }
  setStreamingTab("originals");
  setWindowsQuery("");
  setWindowsStatus("all");
  setWindowsResult("");
  s = command(s, "windowBulk", { exclusive: "Yes", ids: [] });
  return s;
}

function panel(s) {
  const html = renderStreamingHub(s, uiHelpers);
  const start = html.indexOf("<h3>Streaming windows");
  assert.ok(start >= 0, "Streaming windows panel is rendered");
  return html.slice(start);
}

function ids(html) {
  return [...html.matchAll(/<form data-action="window" data-id="(-?\d+)"/g)].map((m) => Number(m[1]));
}

const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
const get = (s, id) => library(s).find((f) => f.id === id);
const windows = (s) => library(s).map((f) => ({
  id: f.id,
  onAir: f.onAir ?? null,
  exclusiveHome: f.exclusiveHome ?? null,
}));

function mixed() {
  return fixture(65, (f, i, s) => {
    const kind = (i - 1) % 5;
    if (i % 2 === 0) f.title = "Selected " + String(i).padStart(3, "0");
    if (kind === 1) Object.assign(f, { onAir: s.week + 3, exclusiveHome: false });
    if (kind === 2) Object.assign(f, { onAir: s.week, exclusiveHome: true });
    if (kind === 3) {
      f.deals = [{ channel: "Shared streaming", exclusive: false, end: s.week + 10 }];
    }
    if (kind === 4) {
      f.legacyUntil = s.week + 8;
      f.deals = [{ channel: "Exclusive streaming", exclusive: true, end: s.week + 8 }];
    }
  });
}

function sequential(initial, exclusive, query = "", status = "all") {
  let s = structuredClone(initial);
  const targets = filterStreamingWindows(library(s).filter((f) => !f.original), query, status);
  let skipped = 0;
  for (const target of targets) {
    const f = get(s, target.id);
    if (f.onAir != null && Boolean(f.exclusiveHome) === (exclusive === "Yes")) continue;
    const wait = f.onAir != null ? f.onAir - s.week : availableOn(s, f) - s.week;
    try {
      s = command(s, "window", { id: f.id, wait, exclusive });
    } catch {
      skipped++;
    }
  }
  return { s, skipped };
}

test("Streaming windows paginates the sorted library into 24-card slices", () => {
  const s = fixture(65);
  assert.equal(WINDOWS_PAGE_SIZE, 24);
  const first = panel(s);
  assert.match(first, /Streaming windows \(65\)/);
  assert.deepEqual(ids(first), range(1, 24));
  assert.match(first, /Page 1 of 3 · 65/);
  assert.match(first, /data-stream-page="windows:prev" disabled/);
  setWindowsPage(2);
  assert.deepEqual(ids(panel(s)), range(25, 48));
  setWindowsPage(3);
  const last = panel(s);
  assert.deepEqual(ids(last), range(49, 65));
  assert.match(last, /data-stream-page="windows:next" disabled/);
  setWindowsPage(99);
  assert.deepEqual(ids(panel(s)), range(49, 65));

  for (const count of [24, 25]) {
    const edge = fixture(count);
    assert.equal(ids(panel(edge)).length, 24);
    assert.equal(/Page 1 of 2/.test(panel(edge)), count === 25);
  }
});

test("Streaming windows search and status filters combine and reset paging", () => {
  const s = fixture(120, (f, i, state) => {
    if (i <= 90) f.title = "Alpha " + String(i).padStart(3, "0");
    const kind = (i - 1) % 3;
    if (kind === 0) Object.assign(f, { onAir: state.week, exclusiveHome: true });
    if (kind === 1) Object.assign(f, { onAir: state.week, exclusiveHome: false });
  });
  setWindowsPage(4);
  setWindowsQuery("  ALPHA  ");
  assert.equal(getWindowsView().page, 1);
  assert.deepEqual(ids(panel(s)), range(1, 24));
  setWindowsPage(2);
  setWindowsStatus("exclusive");
  assert.equal(getWindowsView().page, 1);
  const exclusive = range(1, 90).filter((i) => (i - 1) % 3 === 0);
  const filtered = panel(s);
  assert.deepEqual(ids(filtered), exclusive.slice(0, 24));
  assert.match(filtered, /Streaming windows \(120\)/);
  assert.match(filtered, /Page 1 of 2 · 30/);
  assert.match(filtered, /<option value="exclusive" selected>Exclusive<\/option>/);
  setWindowsPage(2);
  assert.deepEqual(ids(panel(s)), exclusive.slice(24));

  setWindowsStatus("shared");
  assert.deepEqual(ids(panel(s)), range(1, 24).map((i) => i * 3 - 1));
  assert.match(panel(s), /Make all exclusive \(30\)/);
  setWindowsStatus("none");
  assert.deepEqual(ids(panel(s)), range(1, 24).map((i) => i * 3));

  setWindowsQuery("no such title");
  const empty = panel(s);
  assert.deepEqual(ids(empty), []);
  assert.match(empty, /No titles match that search/);
  assert.match(empty, /Streaming windows \(120\)/);
  assert.match(empty, /Make all exclusive \(0\)/);
  setWindowsQuery("");
  setWindowsStatus("all");
  assert.deepEqual(ids(panel(s)), range(1, 24));
});

test("bulk exclusive covers every page and matches individual window commands", () => {
  const s = mixed();
  const original = film(500, "Original production");
  Object.assign(original, { original: true, onAir: s.week, exclusiveHome: true });
  s.films.push(original);
  const distribution = film(501, "Distributed production");
  distribution.distributionOnly = true;
  s.films.push(distribution);
  s.corporate ??= {};
  s.corporate.acquiredLibrary = [
    { ...film(-1000001, "Acquired catalog title"), acquiredCatalog: true, legacyUntil: 0 },
  ];
  library(s);
  const before = structuredClone(s);
  const eligible = library(s).filter((f) => !f.original);
  const preview = previewBulkWindows(s, eligible, "Yes");
  assert.deepEqual(s, before, "preview does not change the save");
  assert.match(panel(s), new RegExp("Make all exclusive \\(" + preview.changed + "\\)"));

  setWindowsPage(2);
  panel(s);
  const result = command(s, "windowBulk", { exclusive: "Yes", query: "", status: "all" });
  const oneByOne = sequential(s, "Yes");
  assert.deepEqual(windows(result), windows(oneByOne.s));
  assert.deepEqual(s, before, "the input state is unchanged");
  assert.equal(preview.skipped, oneByOne.skipped);

  assert.deepEqual([get(result, 1).onAir, get(result, 1).exclusiveHome], [20, true]);
  assert.deepEqual([get(result, 2).onAir, get(result, 2).exclusiveHome], [23, true]);
  assert.deepEqual([get(result, 5).onAir, get(result, 5).exclusiveHome], [28, true]);
  assert.equal(get(result, 61).exclusiveHome, true);
  assert.equal(get(result, -1000001).exclusiveHome, true);
  assert.deepEqual(result.films.find((f) => f.id === 500), command(s, "windowBulk", { exclusive: "No", ids: [] }).films.find((f) => f.id === 500));
  assert.equal(result.films.find((f) => f.id === 501).onAir, undefined);
});

test("bulk actions respect the current search and status filter", () => {
  const s = mixed();
  const result = command(s, "windowBulk", { exclusive: "Yes", query: " selected ", status: "none" });
  const expected = sequential(s, "Yes", " selected ", "none");
  assert.deepEqual(windows(result), windows(expected.s));
  for (let i = 1; i <= 65; i++) {
    const before = get(s, i), after = get(result, i);
    if (!before.title.startsWith("Selected") || before.onAir != null)
      assert.deepEqual([after.onAir, after.exclusiveHome], [before.onAir, before.exclusiveHome]);
  }
  assert.equal(get(result, 6).exclusiveHome, true);

  const explicit = command(s, "windowBulk", { exclusive: "Yes", ids: [1, 1, 4, 9999] });
  assert.equal(get(explicit, 1).exclusiveHome, true);
  assert.equal(explicit.news[0].text, "Made 1 title exclusive; 2 skipped (1 licensed elsewhere, 1 unavailable)");
  assert.throws(() => command(s, "windowBulk", { exclusive: "invalid" }));
  const noService = structuredClone(s);
  delete noService.empire.service;
  assert.throws(() => command(noService, "windowBulk", { exclusive: "Yes" }));
});

test("bulk window commands skip and report illegal titles without changing them", () => {
  const s = fixture(30, (f, i, state) => {
    if (i === 2 || i === 28) {
      Object.assign(f, { onAir: state.week, exclusiveHome: false });
      f.deals = [{ channel: "Exclusive streaming", exclusive: true, end: state.week + 12 }];
    }
    if (i === 3) f.deals = [{ channel: "Shared streaming", exclusive: false, end: state.week + 5 }];
    if (i === 4) {
      Object.assign(f, { onAir: state.week - 5, exclusiveHome: false });
      f.legacyUntil = state.week + 6;
    }
  });
  const html = panel(s);
  assert.match(html, /Make all exclusive \(26\)/);
  const result = command(s, "windowBulk", { exclusive: "Yes", query: "", status: "all" });
  assert.equal(result.news[0].text, "Made 26 titles exclusive; 4 skipped (licensed elsewhere)");
  for (const id of [2, 3, 4, 28]) {
    assert.deepEqual(get(result, id), get(s, id));
    const f = get(s, id);
    const wait = f.onAir != null ? Math.max(0, f.onAir - s.week) : availableOn(s, f) - s.week;
    assert.throws(() => command(s, "window", { id, wait, exclusive: "Yes" }));
  }
  assert.equal(get(result, 30).exclusiveHome, true);
});

test("bulk shared changes matching titles and skips conflicts", () => {
  const s = fixture(60, (f, i, state) => {
    const kind = (i - 1) % 4;
    if (kind === 0) Object.assign(f, { onAir: state.week + 2, exclusiveHome: true });
    if (kind === 1) Object.assign(f, { onAir: state.week, exclusiveHome: false });
    if (kind === 2) f.deals = [{ channel: "Shared streaming", exclusive: false, end: state.week + 8 }];
    if (kind === 3) {
      Object.assign(f, { onAir: state.week, exclusiveHome: true });
      f.deals = [{ channel: "Exclusive streaming", exclusive: true, end: state.week + 8 }];
    }
  });
  assert.match(panel(s), /Make all shared \(30\)/);
  const result = command(s, "windowBulk", { exclusive: "No", query: "", status: "all" });
  const expected = sequential(s, "No");
  assert.deepEqual(windows(result), windows(expected.s));
  assert.equal(result.news[0].text, "Made 30 titles shared; 15 skipped (licensed elsewhere)");
  assert.deepEqual([get(result, 1).onAir, get(result, 1).exclusiveHome], [22, false]);
  assert.deepEqual([get(result, 59).onAir, get(result, 59).exclusiveHome], [20, false]);
  assert.deepEqual(get(result, 60), get(s, 60));

  const exclusive = command(mixed(), "windowBulk", { exclusive: "No", query: "Selected", status: "exclusive" });
  assert.equal(get(exclusive, 8).exclusiveHome, false);
  assert.equal(get(exclusive, 3).exclusiveHome, true);
  assert.equal(get(exclusive, 6).onAir, undefined);
});

test("bulk changes preserve dates of titles already streaming", () => {
  const s = fixture(3, (f, i, state) => {
    Object.assign(f, { onAir: state.week - 10 - i, exclusiveHome: false });
  });
  const exclusive = command(s, "windowBulk", { exclusive: "Yes" });
  for (let i = 1; i <= 3; i++) {
    assert.equal(get(exclusive, i).onAir, get(s, i).onAir);
    assert.equal(get(exclusive, i).exclusiveHome, true);
  }
  const shared = command(exclusive, "windowBulk", { exclusive: "No" });
  assert.deepEqual(
    windows(shared).map(({ id, onAir, exclusiveHome }) => ({ id, onAir, exclusiveHome })),
    windows(s),
  );
});

test("bulk streaming windows survive saving and loading", () => {
  const s = mixed();
  const changed = command(s, "windowBulk", { exclusive: "Yes", query: "", status: "all" });
  const loaded = parseSaveFile(serializeSaveFile(changed, 4)).state;
  assert.deepEqual(windows(loaded), windows(changed));
  assert.equal(loaded.news[0].text, changed.news[0].text);
  const shared = command(loaded, "windowBulk", { exclusive: "No" });
  const again = parseSaveFile(serializeSaveFile(shared, 4)).state;
  assert.deepEqual(windows(again), windows(shared));
});

test("existing saves render, filter and reload without changing saved data", () => {
  const s = mixed();
  const legacy = JSON.parse(JSON.stringify(s));
  const saved = serializeSaveFile(s, 4);
  const loaded = migrate(structuredClone(legacy));
  const baseline = structuredClone(loaded);
  panel(loaded);
  setWindowsStatus("none");
  panel(loaded);
  setWindowsPage(2);
  panel(loaded);
  setWindowsQuery("Selected");
  panel(loaded);
  setWindowsQuery("");
  setWindowsStatus("all");
  assert.deepEqual(loaded, baseline);
  assert.deepEqual(legacy, JSON.parse(JSON.stringify(s)));
  const reloaded = parseSaveFile(saved).state;
  panel(reloaded);
  assert.deepEqual(reloaded, parseSaveFile(saved).state);
  assert.deepEqual(windows(reloaded), windows(s));
  const individual = command(reloaded, "window", { id: 1, wait: 2, exclusive: "No" });
  assert.equal(get(individual, 1).onAir, 22);
  const removed = command(individual, "removeWindow", { id: 1 });
  assert.equal(get(removed, 1).onAir, undefined);
});

test("stream window controls are wired to paging, filters and bulk commands", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  const start = ui.indexOf('const streamBtn = e.target instanceof Element ?');
  const end = ui.indexOf("const ipmBtn =", start);
  assert.ok(start >= 0 && end > start);
  const handler = new vm.Script("(function (e) {" + ui.slice(start, end) + "})");
  let rendered = 0;
  class FakeElement {
    constructor(value) { this.dataset = { streamPage: value }; this.parentElement = null; }
    closest() { return this; }
  }
  const run = handler.runInNewContext({
    Element: FakeElement,
    getWindowsView,
    setWindowsPage,
    app: { querySelector: () => null },
    render: () => { rendered++; },
  });
  fixture(65);
  run({ target: new FakeElement("windows:next") });
  assert.equal(getWindowsView().page, 2);
  run({ target: new FakeElement("windows:prev") });
  assert.equal(getWindowsView().page, 1);
  run({ target: new FakeElement("windows:prev") });
  assert.equal(getWindowsView().page, 1);
  assert.equal(rendered, 3);
  assert.match(ui, /setWindowsStatus\(e\.target\.value\)/);
  assert.match(ui, /d = \{ exclusive: d\.exclusive, query: view\.query, status: view\.status \}/);
});
