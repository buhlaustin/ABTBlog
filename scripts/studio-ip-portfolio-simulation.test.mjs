import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as currentWorld from "../work/studio-empire/world.js";
import * as currentIp from "../work/studio-empire/ip.js";
import * as currentEngine from "../work/studio-empire/engine.js";
import * as currentCalendar from "../work/studio-empire/calendar.js";
import * as currentSaves from "../work/studio-empire/saves.js";
import { populateIp, freshState } from "./fixtures/studio-ip-portfolio.mjs";

const root = fileURLToPath(new URL("../work/studio-empire/", import.meta.url));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "studio-ip-reference-"));
after(() => fs.rmSync(temp, { recursive: true, force: true }));

// Load a complete second copy of the game with the previous ip.js, so the real
// engine tick, licensing commands, TV logic and save migration all use it.
// Copy rather than symlink: Node resolves symlinks to the original directory.
for (const name of fs.readdirSync(root)) {
  if (name.endsWith(".js") || name === "package.json") {
    fs.copyFileSync(path.join(root, name), path.join(temp, name));
  }
}
const reference = JSON.parse(
  zlib.gunzipSync(fs.readFileSync(new URL("./fixtures/studio-ip-portfolio-reference.json.gz", import.meta.url))).toString(),
);
fs.writeFileSync(path.join(temp, "ip.js"), reference.ip);
const loadOld = (name) => import(pathToFileURL(path.join(temp, name)).href);
const previous = {
  ...(await loadOld("world.js")),
  ...(await loadOld("ip.js")),
  ...(await loadOld("engine.js")),
  ...(await loadOld("calendar.js")),
  ...(await loadOld("saves.js")),
};
const current = { ...currentWorld, ...currentIp, ...currentEngine, ...currentCalendar, ...currentSaves };

function firstDifference(a, b, at = "save") {
  if (isDeepStrictEqual(a, b)) return null;
  if (a && b && typeof a === "object" && typeof b === "object") {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const d = firstDifference(a[key], b[key], at + "." + key);
      if (d) return d;
    }
  }
  const show = (v) => {
    const text = JSON.stringify(v);
    return text === undefined ? String(v) : text.slice(0, 300);
  };
  return at + ": old " + show(a) + "; new " + show(b);
}

function same(a, b, label) {
  if (!isDeepStrictEqual(a, b)) {
    assert.fail(label + " diverged at " + firstDifference(a, b));
  }
  assert.deepEqual(b, a, label);
}

function fixture() {
  let base = freshState(previous);
  base.cash = 5000000;
  base = previous.command(base, "create", {
    title: "Template Film", premise: "A template.", genre: "Action",
    budget: 1800, audience: "Adults", rating: "R", brand: "",
  });
  const template = structuredClone(base.films.at(-1));
  Object.assign(template, { duration: 0, left: 0, weekly: [], event: null, settledFilm: true });
  base.films = [];
  const s = populateIp(previous, base, { brands: 32, ledgerRows: 1200, template });
  for (const f of s.films) f.contracts = [];
  s.cash = 5000000;

  // One existing license expires during the simulated period.
  const expiring = s.ipPortfolio.entries.find((e) => e.title === "Commissioned IP 2");
  const deal = expiring.licenses[0];
  deal.endWeek = s.week + 10;
  deal.reversionWeek = deal.endWeek;
  return s;
}

function roundTrip(g, s) {
  const hadStorage = Object.hasOwn(globalThis, "localStorage");
  const originalStorage = globalThis.localStorage;
  const storage = new Map();
  globalThis.localStorage = {
    getItem: (key) => storage.has(key) ? storage.get(key) : null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
    clear: () => storage.clear(),
  };
  try {
    const slot = s.mode === "Sandbox" ? 4 : 0;
    g.save(slot, s);
    return g.load(slot);
  } finally {
    if (hadStorage) globalThis.localStorage = originalStorage;
    else delete globalThis.localStorage;
  }
}

function addFilm(s, id, release, brand) {
  const f = structuredClone(s.films[1] || s.films[0]);
  Object.assign(f, {
    id, title: "New Weekly Release " + id, stage: "Library", company: null,
    primaryBrand: brand, brands: brand == null ? [] : [brand], brand: null, brandId: null,
    universe: null, universeId: null, original: true,
    start: release - 12, release, dom: 12000, int: 15000,
    quality: 80, audienceScore: 80, contracts: [], event: null,
  });
  delete f.ipId;
  delete f.ipRights;
  s.films.push(f);
  return f;
}

test("26+ real weekly ticks and a save/load round trip produce the same save with old and new IP code", async (t) => {
  assert.equal(typeof previous.mapIpPortfolioRows, "undefined", "reference copy uses the previous ip.js");
  assert.equal(typeof current.mapIpPortfolioRows, "function");

  const initial = fixture();
  let a = structuredClone(initial);
  let b = structuredClone(initial);
  const targetId = initial.ipPortfolio.entries.find((e) => e.title === "Commissioned IP 1").id;
  const franchiseId = initial.ipPortfolio.entries.find((e) => e.origin === "Franchise" && e.brandId === 1).id;
  const coverage = { signed: null, royalties: [], adaptation: null, franchiseFilm: null, standaloneFilm: null, tv: null, expired: null, saved: null };
  let newLicense = null;

  const both = (fn) => {
    fn(a);
    fn(b);
  };

  for (let step = 1; step <= 28; step++) {
    if (step === 2) {
      // Sign a license and introduce new releases in the same week as a royalty payout.
      let x = previous.command(a, "licenseIpDeal", {
        ipId: targetId, category: "comic_book", territory: "Worldwide",
        exclusive: false, creativeApproval: true, termWeeks: 104,
      });
      let y = current.command(b, "licenseIpDeal", {
        ipId: targetId, category: "comic_book", territory: "Worldwide",
        exclusive: false, creativeApproval: true, termWeeks: 104,
      });
      a = x; b = y;
      const deal = a.ipPortfolio.entries.find((e) => e.id === targetId).licenses.find((l) => l.category === "comic_book" && l.startWeek === a.week);
      assert.ok(deal, "new license signed");
      newLicense = deal.id;
      coverage.signed = step;
      both((s) => {
        addFilm(s, 900001, s.week + 1, 1);
        addFilm(s, 900002, s.week + 1, null);
      });
      same(a, b, "signing a license in week " + step);
    }

    if (step === 5) {
      both((s) => {
        const show = structuredClone(s.television.series[1]);
        Object.assign(show, {
          id: "tv_" + s.television.nextId++, title: "New Weekly Series",
          brandId: 2, universeId: null, ipId: null, createdWeek: s.week,
          status: "Ended", seasons: [],
        });
        s.television.series.push(show);
      });
    }

    if (step === 7) {
      // Change ledger data between ticks so reconciliation must read current values.
      both((s) => {
        const entry = s.ipPortfolio.entries.find((e) => e.id === targetId);
        const deal = entry.licenses.find((l) => l.active && l.category === "video_game");
        s.ledger.push([s.week, "IP Royalties · " + entry.title + " (" + deal.categoryLabel + ")", 321, 0]);
        const upfront = s.ledger.find((row) => row && row[1] === "IP License Upfront · " + entry.title + " (Video Games)");
        assert.ok(upfront);
        upfront[2] += 25;
      });
    }

    if (step === 12) {
      both((s) => {
        s.brands[3].title = "Renamed During Simulation";
      });
    }

    if (step === 15) {
      a = roundTrip(previous, a);
      b = roundTrip(current, b);
      coverage.saved = step;
      same(a, b, "save/load round trip");

      // The exported backup file follows the same normalization path.
      const fileA = previous.parseSaveFile(previous.serializeSaveFile(a)).state;
      const fileB = current.parseSaveFile(current.serializeSaveFile(b)).state;
      same(fileA, fileB, "exported save round trip");
    }

    const beforeA = a.week;
    a = previous.command(a, "advance", { weeks: 1 });
    b = current.command(b, "advance", { weeks: 1 });

    assert.equal(a.week, beforeA + 1, "old game advanced one week");
    assert.equal(b.week, beforeA + 1, "new game advanced one week");
    same(a, b, "after advance " + step + " (game week " + a.week + ")");

    const entries = a.ipPortfolio.entries;
    const royalties = a.ledger.filter((row) => row && row[0] === a.week && String(row[1]).startsWith("IP Royalties · "));
    if (royalties.length) coverage.royalties.push(step);

    const franchise = entries.find((e) => e.id === franchiseId);
    if (coverage.franchiseFilm == null && franchise?.filmIds.includes(900001) &&
        franchise.adaptations.some((ad) => ad.id === "ad_film_900001")) coverage.franchiseFilm = step;
    if (coverage.standaloneFilm == null && entries.some((e) => e.origin === "Film" && e.filmIds.includes(900002))) coverage.standaloneFilm = step;
    if (coverage.tv == null && entries.some((e) => e.seriesIds.includes("tv_" + (initial.television.nextId)))) coverage.tv = step;
    const target = entries.find((e) => e.id === targetId);
    if (coverage.adaptation == null && target.adaptations.some((ad) => ad.id === "ad_" + newLicense)) coverage.adaptation = step;
    const expiring = entries.find((e) => e.title === "Commissioned IP 2");
    if (coverage.expired == null && !expiring.licenses[0].active) coverage.expired = step;

    // Clear production alerts, if any, identically so the next week can advance.
    for (const s of [a, b]) for (const f of s.films) if (f.event) f.event = null;
  }

  t.diagnostic(JSON.stringify(coverage));
  assert.equal(a.week, initial.week + 28);
  assert.equal(coverage.signed, 2);
  assert.ok(coverage.royalties.length > 0, "royalties paid");
  assert.ok(coverage.royalties.includes(coverage.signed), "royalty paid in the week the license was signed");
  assert.equal(coverage.franchiseFilm, coverage.signed);
  assert.equal(coverage.standaloneFilm, coverage.signed);
  assert.ok(coverage.adaptation, "licensed adaptation released");
  assert.ok(coverage.tv, "TV series attached");
  assert.ok(coverage.expired, "license expired");
  assert.equal(coverage.saved, 15);
});
