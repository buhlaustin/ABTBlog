import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import zlib from "node:zlib";
import * as world from "../work/studio-empire/world.js";
import * as ip from "../work/studio-empire/ip.js";
import * as ui from "../work/studio-empire/phase4b-ui.js";
import * as cache from "../work/studio-empire/render-cache.js";
import { smallFixture, freshState, render, views } from "./fixtures/studio-ip-portfolio.mjs";

const current = { ...world, ...ip, ...ui, ...cache };
const root = new URL("../work/studio-empire/", import.meta.url);
const dataUrl = (src) => "data:text/javascript;base64," + Buffer.from(src).toString("base64");

function rewriteImports(src, overrides = {}) {
  return src.replace(
    /^import\s+[\s\S]*?\s+from\s*(["'])(\.\/[^"'\n]+)\1\s*;?/gm,
    (whole, quote, spec) => {
      const target = overrides[spec] || new URL(spec, root).href;
      return whole.slice(0, whole.lastIndexOf(quote + spec + quote)) + JSON.stringify(target) + ";";
    },
  );
}

const reference = JSON.parse(
  zlib.gunzipSync(fs.readFileSync(new URL("./fixtures/studio-ip-portfolio-reference.json.gz", import.meta.url))).toString(),
);
const oldIpUrl = dataUrl(rewriteImports(reference.ip));
const oldIp = await import(oldIpUrl);
const oldUi = await import(dataUrl(rewriteImports(reference.ui, { "./ip.js": oldIpUrl })));
const previous = { ...world, ...oldIp, ...oldUi, ...cache };

let fixturePromise;
function fixture() {
  fixturePromise ??= Promise.resolve().then(() => smallFixture(previous, 32, 1200));
  return fixturePromise;
}

function compareViews(original, label, list = views()) {
  for (const [name, state] of list) {
    const a = structuredClone(original);
    const b = structuredClone(original);
    for (let pass = 0; pass < 2; pass++) {
      const expected = render(previous, a, state);
      const actual = render(current, b, state);
      assert.equal(actual, expected, label + " / " + name + " / render " + (pass + 1));
    }
    assert.deepEqual(b, a, label + " / " + name + " resulting state");
  }
}

test("IP Portfolio and every IP & Licensing sub-tab match the previous renderer", async () => {
  const s = await fixture();
  compareViews(s, "mixed portfolio");
});

test("IP Portfolio matches for empty and newly registered portfolios", async () => {
  const empty = freshState(previous);
  const a = structuredClone(empty), b = structuredClone(empty);
  assert.equal(render(current, b, {}), render(previous, a, {}));
  assert.deepEqual(b, a);

  const s = structuredClone(await fixture());
  delete s.ipPortfolio;
  compareViews(s, "unregistered", views().slice(0, 2));
});

test("IP Portfolio matches after renames, legacy duplicates, deletions and ledger edits", async () => {
  const base = await fixture();
  const s = structuredClone(base);
  for (let i = 0; i < s.brands.length; i += 4) s.brands[i].title += " & Renamed <Edition>";
  s.brands[1].deleted = true;
  s.universes[0].title = "Renamed Universe";
  s.brands[2].universe = String(s.universes[0].id);

  // Legacy standalone entries that must be merged into their franchise.
  for (let i = 3; i < 12; i++) {
    const f = s.films[i];
    const owner = s.ipPortfolio.entries.find((e) => e.filmIds.includes(f.id));
    if (!owner) continue;
    const legacy = structuredClone(owner);
    legacy.id = "ip_" + s.ipPortfolio.nextId++;
    legacy.origin = "Film";
    legacy.brandId = null;
    legacy.universeId = null;
    legacy.filmIds = [f.id];
    legacy.seriesIds = [];
    legacy.licenses = [];
    legacy.adaptations = [];
    s.ipPortfolio.entries.push(legacy);
  }
  for (const f of s.films) {
    if (f.id % 3 === 0) delete f.ipId;
  }
  s.films[5].dom += 1234;
  s.films.push(structuredClone(s.films[6]));

  // Duplicate ledger payments, missing payments and out-of-order rows.
  const payments = s.ledger.filter((row) => row && String(row[1]).startsWith("IP "));
  s.ledger.unshift(null, [payments[0][0], payments[0][1], 777, 0]);
  for (const row of payments) {
    if (String(row[1]).startsWith("IP Royalties")) row[2] += 11;
  }
  s.ledger.splice(s.ledger.indexOf(payments[1]), 1);
  s.ledger.reverse();
  const first = s.ipPortfolio.entries.find((e) => e.licenses.length);
  first.licenses.push({ ...structuredClone(first.licenses[0]), id: first.licenses[0].id + "_duplicate" });

  compareViews(s, "changed portfolio", views().filter((_, i) => [0, 1, 3, 5, 7].includes(i)));
});

test("ledger indexes are rebuilt between renders after in-place edits and appended rows", async () => {
  const a = structuredClone(await fixture());
  const b = structuredClone(a);
  for (const s of [a, b]) {
    const row = s.ledger.find((x) => String(x[1]).startsWith("IP License Upfront"));
    row[2] += 500;
  }
  assert.equal(render(current, b, { ipSubTab: "contracts" }), render(previous, a, { ipSubTab: "contracts" }));
  for (const s of [a, b]) {
    const entry = s.ipPortfolio.entries.find((e) => e.licenses.some((l) => l.royaltyRate > 0 && l.active));
    const deal = entry.licenses.find((l) => l.royaltyRate > 0 && l.active);
    s.ledger.push([deal.releaseWeek + 1, "IP Royalties · " + entry.title + " (" + deal.categoryLabel + ")", 999, 0]);
  }
  assert.equal(render(current, b, { ipSubTab: "portfolio" }), render(previous, a, { ipSubTab: "portfolio" }));
  assert.deepEqual(b, a);
});

test("large IP portfolio: every sub-tab and filter renders within a generous time bound", (t) => {
  const s = smallFixture(current, 200, 120000);
  assert.equal(s.ledger.length, 120000);
  assert.ok(s.ipPortfolio.entries.length >= 200);
  assert.ok(s.films.length >= 200);
  for (const [name, state] of views()) {
    const start = performance.now();
    const html = render(current, s, state);
    const ms = performance.now() - start;
    t.diagnostic(name + ": " + ms.toFixed(1) + " ms");
    assert.ok(html.includes("Intellectual Property Portfolio & Licensing"), name);
    assert.ok(ms < 2000, name + " took " + ms.toFixed(1) + " ms");
  }
});
