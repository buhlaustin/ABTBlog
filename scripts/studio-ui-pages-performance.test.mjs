import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { save, load, encode } from "../work/studio-empire/saves.js";
import { beginRenderCache, endRenderCache } from "../work/studio-empire/render-cache.js";
import { televisionPanel } from "../work/studio-empire/phase4b-ui.js";
import { renderStreamingHub, setStreamingTab } from "../work/studio-empire/streaming-ui.js";
import { visualReleaseCalendarPanel } from "../work/studio-empire/corporate-ui.js";
import { office } from "../work/studio-empire/empire-ui.js";

const esc = (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const money = (n) => "$" + Math.round(n || 0).toLocaleString("en-US");
const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (a) => "<div>" + a.map(([k, v]) => k + ":" + v).join(" ") + "</div>",
  table: (c, r) => "<table>" + r.map((x) => "<tr>" + x.map((v) => "<td>" + v + "</td>").join("") + "</tr>").join("") + "</table>",
  form: (a, b, l) => "<form data-action=" + a + ">" + b + "<button>" + l + "</button></form>",
  field: (l, k, v = "") => "<label>" + l + "<input name=" + k + " value=" + esc(v) + "></label>",
  select: (l, k, o) => "<label>" + l + "<select name=" + k + ">" + (o || []).map((x) => "<option>" + esc(Array.isArray(x) ? x[1] : x) + "</option>").join("") + "</select></label>",
  btn: (l, a, i = "", c = "") => "<button data-action=" + a + " data-id=" + i + ">" + l + "</button>",
  go: (i, l = "") => "<button data-action=page data-id=" + i + ">" + l + "</button>",
  person: (id) => String(id),
  filmLink: (f) => esc(f?.title || ""),
  filters: {},
  licenses: {},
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

test("IP Marketplace, Streaming Marketplace, Television sub-tabs, and Release Calendar render identically with and without renderCache", () => {
  const base = create({
    studio: "UI Perf Equivalence Studio",
    producer: "Austin",
    level: "1",
    cash: "100000",
    seed: 5150,
    year: 2024,
  });
  const s = command(base, "advance", { weeks: 56 });

  const renderCached = (fn) => {
    beginRenderCache();
    try { return fn(); } finally { endRenderCache(); }
  };

  assert.equal(
    renderCached(() => office(structuredClone(s), helpers).views[0]()),
    office(structuredClone(s), helpers).views[0](),
    "IP Marketplace HTML must match with/without renderCache",
  );

  setStreamingTab("marketplace");
  assert.equal(
    renderCached(() => renderStreamingHub(structuredClone(s), helpers)),
    renderStreamingHub(structuredClone(s), helpers),
    "Streaming Licensing Marketplace HTML must match with/without renderCache",
  );

  for (const tvSubTab of ["shows", "greenlight", "timeline", "earnings", "awards", "links"]) {
    assert.equal(
      renderCached(() => televisionPanel(structuredClone(s), helpers, { tvSubTab })),
      televisionPanel(structuredClone(s), helpers, { tvSubTab }),
      "Television sub-tab " + tvSubTab + " HTML must match with/without renderCache",
    );
  }

  const calFilters = { studio: "all", subsidiary: "all", genre: "all", franchise: "all", partner: "all", status: "all" };
  assert.equal(
    renderCached(() => visualReleaseCalendarPanel(structuredClone(s), helpers, null, calFilters)),
    visualReleaseCalendarPanel(structuredClone(s), helpers, null, calFilters),
    "Release Calendar HTML must match with/without renderCache",
  );
});

test("28-week simulation plus save/load round-trip remains deterministic and identical", () => {
  withMockStorage(() => {
    const base = create({
      studio: "UI Perf Sim Studio",
      producer: "Austin",
      level: "1",
      cash: "70000",
      seed: 6161,
      year: 2025,
    });
    const continuous = command(structuredClone(base), "advance", { weeks: 28 });
    let stepped = command(structuredClone(base), "advance", { weeks: 14 });
    save(0, stepped);
    stepped = load(0);
    stepped = command(stepped, "advance", { weeks: 14 });
    assert.deepEqual(encode(stepped, false), encode(continuous, false));
  });
});
