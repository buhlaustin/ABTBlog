import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { office } from "../work/studio-empire/empire-ui.js";
import {
  syncRealAdaptationRights,
  REAL_ADAPTATION_RIGHTS,
  marketCategories,
} from "../work/studio-empire/ip-market.js";
import { readFileSync } from "node:fs";

function studio(opts = {}) {
  const s = create(
    {
      studio: "Market Pictures",
      producer: "Austin Buhl",
      level: 1,
      cash: "1000000",
      year: 2026,
      mode: "Sandbox",
      ...opts,
    },
    4242,
  );
  return migrate(s);
}

const realOf = (s) => s.empire.ips.filter((x) => x.realWorld);

test("historical and foundation modes list a rich, era-gated real-world roster", () => {
  for (const timeline of ["historical", "foundation"]) {
    const now = studio({ timeline, year: 2026 });
    const real = realOf(now);
    assert.ok(real.length >= 250, timeline + " 2026 roster too small: " + real.length);
    const cats = new Set(real.map((x) => x.category));
    for (const c of marketCategories) assert.ok(cats.has(c), timeline + " missing " + c);
    const types = new Set(real.map((x) => x.type));
    for (const t of ["Novel", "Book series", "Comic book", "Graphic novel", "Video game", "Stage play", "Biography", "Dormant franchise"])
      assert.ok(types.has(t), timeline + " missing type " + t);
    assert.ok(real.some((x) => x.price >= 150 && x.price <= 500), "affordable tier missing");
    assert.ok(real.some((x) => x.price >= 5000 && x.price <= 25000), "blockbuster tier missing");
    assert.ok(real.some((x) => x.price > 25000), "top blockbuster tier missing");
    for (const title of ["Dune", "Foundation", "The Three-Body Problem", "Neuromancer", "Hyperion", "Project Hail Mary", "Invincible", "Saga", "Watchmen", "BioShock", "Mass Effect", "Elden Ring", "Hamlet", "Moneyball"])
      assert.ok(real.some((x) => x.title === title), timeline + " missing " + title);

    const past = studio({ timeline, year: 1995 });
    const pastReal = realOf(past);
    assert.ok(pastReal.length >= 120, timeline + " 1995 roster too small");
    assert.ok(pastReal.every((x) => x.published <= 1995), "future property leaked into 1995");
    assert.ok(!pastReal.some((x) => x.title === "Project Hail Mary"));
    assert.ok(!pastReal.some((x) => x.title === "Elden Ring"));
    assert.ok(pastReal.some((x) => x.title === "Dune"));
    assert.ok(pastReal.some((x) => x.title === "Neuromancer"));
  }
});

test("newly published properties rotate in as the simulation years pass", () => {
  const s = studio({ timeline: "foundation", year: 1995 });
  assert.ok(!realOf(s).some((x) => x.title === "Project Hail Mary"));
  const before = realOf(s).length;
  const owned = JSON.parse(JSON.stringify(s.empire.ips[0]));
  s.week = 52 * 27; // 2022
  syncRealAdaptationRights(s);
  const after = realOf(s);
  assert.ok(after.length > before, "roster did not grow with the years");
  assert.ok(after.some((x) => x.title === "Project Hail Mary"), "2021 novel missing in 2022");
  const keys = after.map((x) => x.realKey);
  assert.equal(new Set(keys).size, keys.length, "duplicate real-world listings");
  assert.deepEqual(s.empire.ips[0], owned, "rotation must not alter existing listings");
  const n = s.empire.ips.length;
  syncRealAdaptationRights(s);
  assert.equal(s.empire.ips.length, n, "repeat sync duplicated listings");
});

test("fictional mode stays purely fictional", () => {
  let s = studio({ timeline: "fictional", year: 2026 });
  assert.equal(realOf(s).length, 0);
  s = command(s, "advance", { weeks: 60 });
  assert.equal(realOf(s).length, 0);
  const titles = new Set(REAL_ADAPTATION_RIGHTS.map((r) => r.title));
  assert.ok(!s.empire.ips.some((x) => titles.has(x.title)));
  assert.equal(s.empire.ips.length >= 16, true);
});

test("existing saves with the old marketplace pool upgrade cleanly", () => {
  for (const timeline of ["historical", "foundation"]) {
    const s = studio({ timeline, year: 2026 });
    // Simulate a pre-expansion save: only the original procedural pool, with deals.
    s.empire.ips = s.empire.ips.filter((x) => !x.realWorld);
    assert.equal(s.empire.ips.length, 16);
    Object.assign(s.empire.ips[0], { deal: "Purchase", paid: 100, end: 0, deadline: 0 });
    Object.assign(s.empire.ips[1], { deal: "Option", paid: 50, deadline: s.week + 52, end: s.week + 156 });
    s.empire.ips[2].rival = s.week + 78;
    s.empire.ips[2].bidder = 0;
    const snapshot = JSON.parse(JSON.stringify(s.empire.ips));
    const seed = s.empire.seed;
    const upgraded = migrate(JSON.parse(JSON.stringify(s)));
    assert.equal(upgraded.empire.seed, seed, "upgrade must not consume RNG");
    snapshot.forEach((old, i) => {
      assert.deepEqual(upgraded.empire.ips[i], old, "existing IP " + i + " changed");
      assert.equal(upgraded.empire.ips[i].id, i);
    });
    assert.ok(realOf(upgraded).length >= 250);
    upgraded.empire.ips.forEach((x, i) => assert.equal(x.id, i, "ids must match indexes"));
    const again = migrate(JSON.parse(JSON.stringify(upgraded)));
    assert.equal(again.empire.ips.length, upgraded.empire.ips.length, "second load duplicated listings");
  }
  const fic = studio({ timeline: "fictional" });
  fic.empire.ips = fic.empire.ips.filter((x) => !x.realWorld);
  const loaded = migrate(JSON.parse(JSON.stringify(fic)));
  assert.equal(realOf(loaded).length, 0);
});

test("purchasing, optioning and licensing real-world properties works end to end", () => {
  let s = studio({ timeline: "historical", year: 2026, cash: "1000000" });
  const find = (title) => s.empire.ips.find((x) => x.title === title);
  const dune = find("Dune");
  const hamlet = find("Hamlet");
  const bioshock = find("BioShock");
  assert.ok(dune && hamlet && bioshock);
  const cash0 = s.cash;
  s = command(s, "secure", { id: dune.id, term: "Purchase" });
  assert.equal(s.empire.ips[dune.id].deal, "Purchase");
  assert.ok(s.empire.ips[dune.id].brand != null);
  assert.ok(s.cash < cash0);
  assert.ok(s.brands.some((b) => b.title === "Dune"));

  s = command(s, "secure", { id: hamlet.id, term: "Option" });
  assert.equal(s.empire.ips[hamlet.id].deal, "Option");
  assert.equal(s.empire.ips[hamlet.id].deadline, s.week + 52);

  s = command(s, "secure", { id: bioshock.id, term: "Exclusive" });
  assert.equal(s.empire.ips[bioshock.id].deal, "Exclusive");

  const reloaded = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(reloaded.empire.ips.find((x) => x.title === "Dune").deal, "Purchase");
  assert.equal(reloaded.empire.ips.find((x) => x.title === "Hamlet").deal, "Option");
  assert.equal(realOf(reloaded).length, realOf(s).length);
});

test("IP Marketplace stays its own nav item and offers search and category filters", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.ok(ui.includes('navItem(4) + navItem(28) + navItem(27) + navItem(21) + navItem(7)'), "IP Marketplace stays under Entertainment");
  const s = studio({ timeline: "foundation" });
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const views = office(s, {
    filters: {},
    btn: (label) => "<button>" + esc(label) + "</button>",
    field: () => "",
    form: (_a, body, label) => "<form>" + body + esc(label) + "</form>",
    go: () => "",
    stats: () => "",
    select: (_l, _k, opts) => "<select>" + opts.map((o) => "<option>" + esc(Array.isArray(o) ? o[1] : o) + "</option>").join("") + "</select>",
    table: () => "",
    panel: (title, body) => "<section><h2>" + esc(title) + "</h2>" + body + "</section>",
    esc,
    money: (n) => "$" + n,
  }).views;
  const html = views[0]();
  assert.ok(html.includes("Adaptation rights"));
  assert.ok(html.includes("data-ip-market-search"));
  assert.ok(html.includes("data-ip-market-category"));
  assert.ok(html.includes("Dune"));
  assert.ok(html.includes("BioShock"));
  const duneAt = html.indexOf(">Dune");
  const firstProcedural = s.empire.ips.find((x) => !x.realWorld);
  assert.ok(duneAt >= 0 && duneAt < html.indexOf(esc(firstProcedural.title)), "real-world rights should be listed ahead of procedural ones");
});
