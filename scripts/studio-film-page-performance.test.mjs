import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { create } from "../work/studio-empire/world.js";
import { command, freeForFilm } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { staffProducerPickerHtml } from "../work/studio-empire/staff-producers.js";
import { beginRenderCache, endRenderCache } from "../work/studio-empire/render-cache.js";

const root = fileURLToPath(new URL("../work/studio-empire/", import.meta.url));
const TABS = ["overview", "creative", "production", "marketing", "distribution", "financial"];
const reference = JSON.parse(
  fs.readFileSync(new URL("./fixtures/studio-film-page-reference.json", import.meta.url), "utf8"),
);

// Static imports and re-exports start at the beginning of a line in these modules.
const moduleStatement = /^(import|export)\s+(\{[^}]*\}|\*(?:\s+as\s+[\w$]+)?|[\w$]+(?:\s*,\s*(?:\{[^}]*\}|\*\s+as\s+[\w$]+))?)\s+from\s*(["'])([^"'\n]+)\3[ \t]*;?/gm;

// Extract complete top-level declarations using Node's parser, leaving out
// the browser-only expressions that mount the page.
function extractDeclarations(src) {
  const functions = [];
  const variables = [];
  const starts = /^(?:export\s+(?:default\s+)?)?(?:(?:async\s+)?function\b|(const|let|var)\s)/gm;
  let m;
  while ((m = starts.exec(src))) {
    const start = m.index;
    const isVariable = Boolean(m[1]);
    let end = start;
    let found = false;
    while (end < src.length) {
      const newline = src.indexOf("\n", end);
      const chunk = src.slice(start, newline < 0 ? src.length : newline);
      end = newline < 0 ? src.length : newline + 1;
      const trimmed = chunk.trimEnd();
      if (isVariable ? !trimmed.endsWith(";") : !trimmed.endsWith("}")) continue;
      const code = isVariable
        ? trimmed.replace(/^(?:export\s+)?(?:const|let|var)\s+/, "var ")
        : trimmed.replace(/^export\s+(?:default\s+)?/, "");
      try {
        new vm.Script(code);
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
      if (!isVariable) functions.push(code);
      else if (/^var (app|toast)\b/.test(code)) {
        // Keep the browser mounts separate so each can ignore a missing DOM.
        for (const d of code.slice(4, -1).split(/,\s*\n/)) variables.push("var " + d.trim() + ";");
      } else variables.push(code);
      starts.lastIndex = end;
      found = true;
      break;
    }
    assert.ok(found, "Could not extract declaration: " + src.slice(start, start + 100));
  }
  return { functions, variables };
}

async function renderer() {
  const src = fs.readFileSync(path.join(root, "ui.js"), "utf8");
  const ctx = vm.createContext({ console, structuredClone, URL, URLSearchParams, performance, TextEncoder, TextDecoder, setTimeout, clearTimeout });
  const imports = new Map();
  const load = (spec) => {
    if (!imports.has(spec)) imports.set(spec, import(pathToFileURL(path.resolve(root, spec)).href));
    return imports.get(spec);
  };
  for (const [, kind, clause, , spec] of src.matchAll(moduleStatement)) {
    if (kind !== "import") continue;
    const mod = await load(spec);
    let rest = clause.trim();
    const def = rest.match(/^([\w$]+)\s*(?:,|$)/);
    if (def) {
      ctx[def[1]] = mod.default;
      rest = rest.slice(def[0].length).trim();
    }
    if (!rest) continue;
    const ns = rest.match(/^\*\s*as\s+([\w$]+)$/);
    if (ns) ctx[ns[1]] = mod;
    else
      for (const entry of rest.slice(1, -1).split(",")) {
        const item = entry.trim();
        if (!item) continue;
        const [name, local = name] = item.split(/\s+as\s+/);
        ctx[local] = mod[name];
      }
  }
  const { functions, variables } = extractDeclarations(src);
  vm.runInContext(functions.join("\n"), ctx);
  for (const v of variables) {
    try {
      vm.runInContext(v, ctx);
    } catch (e) {
      // Only the browser mounts ignore missing DOM. Surface unexpected failures.
      if (!/^var (app|toast)\b/.test(v)) throw e;
    }
  }
  ctx.staffProducerPickerHtml = staffProducerPickerHtml;
  vm.runInContext(reference.ui, ctx);
  vm.runInContext(`
    function __render(state, tab, id, old) {
      s = state; focus = id; filmDetailTab = tab;
      const h = { esc, btn, field, form, select, table, panel, go, money, person, filmLink };
      industry = screens(s, { ...h, filters, licenses, getSlateBuilder });
      suite = office(s, { ...h, filters, getSlateBuilder });
      const f = s.films.find((x) => x.id === id);
      return old ? referenceReport(f) : report(f);
    }
  `, ctx);
  return (state, tab, id, old = false) => {
    beginRenderCache();
    try {
      return ctx.__render(state, tab, id, old);
    } finally {
      endRenderCache();
    }
  };
}

// The staff producer picker was intentionally removed from Pre-production.
function withoutPreproduction(html) {
  const marker = "<section><h3>Pre-production</h3>";
  let out = html;
  let start;
  while ((start = out.indexOf(marker)) >= 0) {
    const re = /<\/?section\b[^>]*>/g;
    re.lastIndex = start;
    let depth = 0, match, end = -1;
    while ((match = re.exec(out))) {
      depth += match[0].startsWith("</") ? -1 : 1;
      if (depth === 0) {
        end = re.lastIndex;
        break;
      }
    }
    assert.ok(end > start, "Pre-production panel must close");
    out = out.slice(0, start) + out.slice(end);
  }
  return out;
}

function fixture() {
  let s = migrate(create(
    { studio: "Film Test Pictures", producer: "Austin", year: 2000, level: 2, cash: 100000000, mode: "Sandbox" },
    1234,
  ));
  s.cash = 5e9;
  for (let i = 0; i < 3; i++) {
    s = command(s, "createSubsidiary", { name: "Test Label " + (i + 1), kind: "Genre Label" });
  }
  s = command(s, "create", {
    title: "Lifecycle Film", premise: "A film through every stage.", genre: "Action",
    budget: 4000, audience: "Adults", rating: "PG-13", brand: "",
  });
  const id = s.films.at(-1).id;
  const subs = s.corporate.subsidiaries;
  s = command(s, "assignFilmSubsidiary", { id, subsidiaryId: subs[0].id, coLabels: [subs[1].id, subs[2].id] });
  s = command(s, "configureCoProduction", {
    id, partnerCompany: 0, budgetSplitPct: 50, marketingSplitPct: 50, revenueSplitPct: 50, ipOwner: "Shared",
  });
  const snapshots = new Map();
  for (let i = 0; i < 150; i++) {
    const f = s.films.find((x) => x.id === id);
    s.cash = Math.max(s.cash, 5e9);
    if (!snapshots.has(f.stage)) snapshots.set(f.stage, structuredClone(s));
    if (f.stage === "Library" || f.stage === "Cancelled") break;
    if (f.event) {
      try { s = command(s, "resolve", { id, choice: "pay" }); }
      catch { s = command(s, "resolve", { id, choice: "cut" }); }
    } else if (f.stage === "Development") {
      s = command(s, "write", { id, writer: "PLAYER", weeks: 3, price: 0 });
    } else if (f.stage === "Review") {
      s = command(s, "approve", { id });
    } else if (f.stage === "Casting") {
      const available = (role) => s.people.filter((p) => p.role === role && freeForFilm(s, p, id));
      const actors = available("Actor").slice(0, 2);
      s = command(s, "shoot", {
        id, director: "PLAYER", weeks: 4, budget: 4000,
        actor_0: String(actors[0].id), role_0: "Lead",
        actor_1: String(actors[1].id), role_1: "Supporting",
      });
    } else if (f.stage === "Post") {
      s = command(s, "post", { id, editing: 100, effects: 100, sound: 100, reshoots: 0, testing: 0 });
    } else if (f.stage === "Marketing") {
      s = command(s, "distNegotiate", {
        kind: "third-party", distributor: "universal-pictures", guaranteedFilms: 8,
        optionFilms: 12, domestic: true, international: true,
      });
      const ag = s.distribution.agreements.find((a) => a.status === "Active" && a.kind === "third-party");
      s = command(s, "market", {
        id, wait: 12, strategy: "Wide", ads: 500, trailers: 1, press: 1,
        billboards: 0, digital: 1, premiere: 0, agreementId: ag ? String(ag.id) : "",
      });
    } else {
      s = command(s, "advance", { weeks: 1 });
    }
  }
  return { id, snapshots };
}

let dataPromise;
async function data() {
  dataPromise ??= (async () => ({ ...fixture(), render: await renderer() }))();
  return dataPromise;
}

test("film pages match the previous output across every stage and sub-tab", async () => {
  const { id, snapshots, render } = await data();
  for (const stage of ["Development", "Writing", "Review", "Casting", "Filming", "Post", "Marketing", "Scheduled", "In theaters", "Library"])
    assert.ok(snapshots.has(stage), "generated " + stage + "; got " + [...snapshots.keys()].join(", "));
  for (const [stage, original] of snapshots) {
    for (const variant of ["normal", "hold", "event"]) {
      if (variant !== "normal" && !["Development", "Casting", "Filming", "Marketing", "Library"].includes(stage)) continue;
      const a = structuredClone(original), b = structuredClone(original);
      for (const s of [a, b]) {
        const f = s.films.find((x) => x.id === id);
        f.staffProducers = [{ roleId: "CCO", name: "Test Executive", title: "Chief Creative Officer", credit: "Executive Producer" }];
        if (variant === "hold") f.hold = true;
        if (variant === "event") f.event = { text: "Production problem", price: 100 };
      }
      for (const tab of TABS) {
        const actual = render(a, tab, id);
        const expected = render(b, tab, id, true);
        assert.equal(withoutPreproduction(actual), withoutPreproduction(expected), stage + " / " + variant + " / " + tab);
        if (stage === "Casting" && variant === "normal") {
          if (tab === "overview" || tab === "production") {
            assert.ok(actual.includes("<h3>Pre-production</h3>"));
            assert.ok(!actual.includes('name="staffProducersForm"'));
          }
          if (tab === "creative") assert.ok(actual.includes('name="staffProducersForm"'));
        }
      }
      assert.deepEqual(a.distribution, b.distribution, stage + " / " + variant + " distribution state");
      assert.deepEqual(a.producers, b.producers, stage + " / " + variant + " producer state");
    }
  }
});

async function distributionModule() {
  const url = pathToFileURL(path.join(root, "distribution.js"));
  let src = fs.readFileSync(url, "utf8");
  src = src.replace(moduleStatement, (whole, kind, clause, quote, spec) => {
    if (!spec.startsWith(".")) return whole;
    const quoted = quote + spec + quote;
    const index = whole.lastIndexOf(quoted);
    return whole.slice(0, index) + JSON.stringify(new URL(spec, url).href) + whole.slice(index + quoted.length);
  });
  src += "\n" + reference.distribution + "\nexport { referenceInitDistribution };\n";
  return import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));
}

test("distribution indexes match full scans after additions, edits, reordering and removals", async () => {
  const { id, snapshots } = await data();
  const dist = await distributionModule();
  const a = structuredClone(snapshots.get("Library"));
  const b = structuredClone(a);
  const apply = (fn) => { fn(a); fn(b); };
  const check = (label) => {
    dist.initDistribution(a);
    dist.referenceInitDistribution(b);
    assert.deepEqual(a.distribution, b.distribution, label);
    assert.deepEqual(a.films, b.films, label);
  };
  check("initial");
  apply((s) => {
    const d = s.distribution;
    const base = d.settlements[0] || { id: 1, filmId: id, agreementId: null, week: s.week };
    for (let i = 0; i < 300; i++)
      d.settlements.push({ ...base, id: 10000 + i, filmId: i % 3 === 0 ? id : 99999, agreementId: i % 2 ? 1 : 999 });
    d.bookings.push({ ...d.bookings[0], id: 20000, filmId: id, agreementId: 999 });
    d.bookings.push({ ...d.bookings[0], id: 20001, filmId: 88888, agreementId: 999 });
  });
  check("added rows");
  apply((s) => {
    s.distribution.settlements[0].filmId = id;
    s.distribution.settlements[0].agreementId = 999;
    s.distribution.bookings[0].filmId = 77777;
    s.distribution.bookings.reverse();
    s.distribution.settlements.reverse();
  });
  check("in-place edits and reordering");
  apply((s) => {
    const f = s.films.find((x) => x.id === id);
    f.distributionAgreementId = null;
    f.preferSelfDistribution = true;
    s.distribution.settlements.splice(0, 10);
    s.distribution.bookings = s.distribution.bookings.filter((x) => x.filmId !== id);
    f.legacyDistribution = true;
  });
  check("removed rows and legacy booking");
  apply((s) => {
    s.distribution.bookings = s.distribution.bookings.map((x) => ({ ...x }));
    s.distribution.settlements = [];
  });
  check("replaced arrays");
});

function enlarge(original, id) {
  const s = structuredClone(original);
  const baseFilm = original.films.find((f) => f.id === id);
  while (s.films.length < 250) {
    const i = s.films.length;
    s.films.push({ ...structuredClone(baseFilm), id: 10000 + i, title: "Background film " + i, stage: "Library" });
  }
  while (s.distribution.settlements.length < 5000) {
    const i = s.distribution.settlements.length;
    s.distribution.settlements.push({ id: i + 1, filmId: s.films[i % s.films.length].id, agreementId: null, week: s.week });
  }
  const start = s.ledger.length;
  for (let i = start; i < 120000; i++)
    s.ledger.push([Math.floor((i / 120000) * (s.week || 1)), "Marketing", -1, s.films[i % s.films.length].id]);
  return s;
}

test("large save: every film sub-tab renders within a generous time bound", async () => {
  const { id, snapshots, render } = await data();
  const dist = await distributionModule();
  for (const stage of ["Development", "Casting", "Filming", "Scheduled", "In theaters", "Library"]) {
    const original = snapshots.get(stage);
    const s = enlarge(original, id);
    for (const tab of TABS) {
      const start = performance.now();
      dist.initDistribution(s);
      const html = render(s, tab, id);
      const ms = performance.now() - start;
      assert.ok(html.includes("film-detail-tabs"), stage + " / " + tab);
      assert.ok(ms < 2000, stage + " / " + tab + " took " + ms.toFixed(1) + " ms");
    }
  }
});
