import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { brandOptions, listedBrands, BRAND_NAME_MAX } from "../work/studio-empire/franchises.js";
import { migrateAcquiredFranchises } from "../work/studio-empire/franchise-names.js";
import { calendarFilterOptions } from "../work/studio-empire/release-schedule.js";
import { syncIpPortfolio } from "../work/studio-empire/ip.js";
import { acquireRivalStudio } from "../work/studio-empire/corporate.js";

const sandbox = () => {
  const s = migrate(
    create(
      { studio: "Rename Pictures", producer: "Austin Buhl", year: 2026, level: 1, cash: 500000, mode: "Sandbox" },
      4242,
    ),
  );
  s.mode = "Sandbox";
  s.rules = { ...(s.rules || {}), unlimited: true };
  s.cash = 90000000;
  return s;
};

const roundTrip = (s) => parseSaveFile(serializeSaveFile(s, 4)).state;

function addBrand(s, title, universe = "") {
  return command(s, "brand", { title, universe, description: "", characters: "", canon: "" });
}

const idOf = (s, title) => s.brands.findIndex((b) => b.title === title);

function payNoCheck(s, f, type, n) {
  s.cash += n;
  s.ledger ??= [];
}

test("renameBrand updates the franchise title, marks it renamed, and writes news", () => {
  let s = sandbox();
  s = addBrand(s, "Harbor Cycle");
  s = addBrand(s, "Other Cycle");
  const id = idOf(s, "Harbor Cycle");
  s = command(s, "renameBrand", { brand: id, name: "  Tide Cycle  " });
  assert.equal(s.brands[id].title, "Tide Cycle");
  assert.equal(s.brands[id].renamed, true);
  assert.equal(s.brands[id].id, id);
  assert.ok(s.news.some((n) => n.text === "Rename Pictures renamed Harbor Cycle to Tide Cycle"));
  assert.ok(brandOptions(s).some(([bid, title]) => bid === id && title === "Tide Cycle"));
  assert.ok(!brandOptions(s).some(([, title]) => title === "Harbor Cycle"));
});

test("renameBrand is a no-op when the trimmed name is unchanged", () => {
  let s = sandbox();
  s = addBrand(s, "Harbor Cycle");
  const id = idOf(s, "Harbor Cycle");
  const newsBefore = s.news.length;
  s = command(s, "renameBrand", { brand: id, name: "  Harbor Cycle  " });
  assert.equal(s.brands[id].title, "Harbor Cycle");
  assert.equal(Boolean(s.brands[id].renamed), false);
  assert.equal(s.news.length, newsBefore);
});

test("renameBrand rejects empty, oversized, duplicate, and deleted names", () => {
  let s = sandbox();
  s = addBrand(s, "Harbor Cycle");
  s = addBrand(s, "Other Cycle");
  s = addBrand(s, "Gone Cycle");
  const id = idOf(s, "Harbor Cycle");
  const gone = idOf(s, "Gone Cycle");
  assert.throws(() => command(s, "renameBrand", { brand: id, name: "" }), /Enter a franchise name/);
  assert.throws(() => command(s, "renameBrand", { brand: id, name: "   " }), /Enter a franchise name/);
  assert.throws(
    () => command(s, "renameBrand", { brand: id, name: "X".repeat(BRAND_NAME_MAX + 1) }),
    /characters or fewer/,
  );
  assert.throws(() => command(s, "renameBrand", { brand: id, name: "other cycle" }), /already in use/);
  s = command(s, "deleteBrand", { brand: gone });
  assert.throws(() => command(s, "renameBrand", { brand: gone, name: "Revived Cycle" }), /deleted/);
  s = command(s, "renameBrand", { brand: id, name: "Gone Cycle" });
  assert.equal(s.brands[id].title, "Gone Cycle", "a deleted franchise title can be reused");
});

test("rename propagates to films, TV, deals, characters, universes, IP caches, and calendar filters", () => {
  let s = sandbox();
  s = addBrand(s, "Harbor Cycle");
  const id = idOf(s, "Harbor Cycle");

  s = command(s, "createUniverse", { title: "Harbor Verse", description: "Shared harbor stories" });
  const uni = s.universes.find((u) => u.title === "Harbor Verse");
  s = command(s, "assignBrandUniverse", { brand: id, universe: uni.id });

  s = command(s, "create", {
    title: "Harbor One",
    genre: "Drama",
    premise: "A harbor story",
    budget: 2000,
    brand: id,
    kind: "Original",
  });
  const film = s.films.find((f) => f.title === "Harbor One");
  film.franchiseName = "Harbor Cycle";

  s = command(s, "createTvSeries", {
    title: "Harbor Show",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 8,
    budgetPerEpisode: 1000,
    brandId: id,
  });

  s = command(s, "character", {
    brand: id,
    title: "Captain Hale",
    description: "Harbor lead",
    prior: "",
  });

  const person = s.people.find((p) => p.role === "Actor" && !p.retired);
  s = command(s, "proposeDeal", {
    person: person.id,
    brand: id,
    universe: "",
    character: "",
    start: 0,
    end: 104,
    Lead: true,
    count: 2,
    base: 100,
  });

  const ip = s.empire.ips.find((x) => !x.deal && !x.rival);
  assert.ok(ip, "expected an available IP");
  s = command(s, "secure", { id: ip.id, term: "Purchase" });
  const owned = s.empire.ips.find((x) => x.id === ip.id);
  const ipBrandId = owned.brand;
  const ipOldTitle = s.brands[ipBrandId].title;
  assert.equal(owned.title, ipOldTitle);

  s.slateDrafts = { 12: { items: [{ brandId: id, brandTitle: "Harbor Cycle" }] } };
  s.slatePresentations = [{ items: [{ brandId: id, brandTitle: "Harbor Cycle" }] }];

  syncIpPortfolio(s);
  const portfolioBefore = (s.ipPortfolio?.entries || []).find((e) => e.brandId === id);
  assert.ok(portfolioBefore, "franchise portfolio entry");
  assert.equal(portfolioBefore.title, "Harbor Cycle");

  s = command(s, "renameBrand", { brand: id, name: "Tide Cycle" });
  s = command(s, "renameBrand", { brand: ipBrandId, name: "Renamed Rights Cycle" });

  assert.equal(s.brands[id].title, "Tide Cycle");
  assert.equal(s.films.find((f) => f.title === "Harbor One").brands.includes(id), true);
  assert.equal(s.films.find((f) => f.title === "Harbor One").franchiseName, "Tide Cycle");
  assert.equal(s.television.series.find((x) => x.title === "Harbor Show").brandId, id);
  assert.equal(s.brands[s.television.series.find((x) => x.title === "Harbor Show").brandId].title, "Tide Cycle");
  assert.equal(s.characters.find((c) => c.name === "Captain Hale").brand, id);
  assert.equal(s.brands[s.characters.find((c) => c.name === "Captain Hale").brand].title, "Tide Cycle");
  assert.equal(s.agreements.find((a) => a.brand === id).brand, id);
  assert.equal(s.brands[s.agreements.find((a) => a.brand === id).brand].title, "Tide Cycle");
  assert.equal(s.brands[id].universe, uni.id);
  assert.equal(s.universes.find((u) => u.id === uni.id).title, "Harbor Verse");

  const renamedIp = s.empire.ips.find((x) => x.id === ip.id);
  assert.equal(renamedIp.brand, ipBrandId);
  assert.equal(renamedIp.title, "Renamed Rights Cycle");
  const portfolioAfter = (s.ipPortfolio?.entries || []).find((e) => e.brandId === id);
  assert.equal(portfolioAfter.title, "Tide Cycle");
  assert.equal(s.slateDrafts[12].items[0].brandTitle, "Tide Cycle");
  assert.equal(s.slatePresentations[0].items[0].brandTitle, "Tide Cycle");

  const calendarTitles = (calendarFilterOptions(s).franchises || []).map(([, title]) => title);
  assert.ok(calendarTitles.includes("Tide Cycle"), calendarTitles.join(", "));
  assert.ok(!calendarTitles.includes("Harbor Cycle"));
});

test("archived franchises can be renamed", () => {
  let s = sandbox();
  s = addBrand(s, "Harbor Cycle");
  const id = idOf(s, "Harbor Cycle");
  s = command(s, "create", {
    title: "Harbor One",
    genre: "Drama",
    premise: "A harbor story",
    budget: 2000,
    brand: id,
    kind: "Original",
  });
  s = command(s, "archiveBrand", { brand: id });
  s = command(s, "renameBrand", { brand: id, name: "Tide Cycle" });
  assert.equal(s.brands[id].title, "Tide Cycle");
  assert.equal(s.brands[id].archived, true);
  assert.ok(listedBrands(s).some((b) => b.id === id && b.title === "Tide Cycle"));
});

test("franchise-name normalization skips brands the player renamed", () => {
  let s = sandbox();
  s.brands.push({
    id: s.brands.length,
    title: "Now You See Me 2",
    genre: "Action",
    recognition: 55,
    fatigue: 0,
    entries: 0,
    gross: 0,
    subsidiaryId: 1,
    acquiredFrom: "Lionsgate",
    renamed: true,
  });
  const id = s.brands.find((b) => b.title === "Now You See Me 2").id;
  migrateAcquiredFranchises(s);
  assert.equal(s.brands[id].title, "Now You See Me 2");
  assert.equal(s.brands[id].deleted, undefined);

  const rival = s.companies.find((c) => Array.isArray(c.brands));
  rival.brands = [{ title: "Now You See Me 2", n: 1, renamed: true }];
  migrateAcquiredFranchises(s);
  assert.equal(rival.brands[0].title, "Now You See Me 2");
});

test("unrenamed acquired sequel titles still normalize on save load", () => {
  let s = sandbox();
  s.brands.push({
    id: s.brands.length,
    title: "Now You See Me 2",
    genre: "Action",
    recognition: 55,
    fatigue: 0,
    entries: 0,
    gross: 0,
    subsidiaryId: 1,
    acquiredFrom: "Lionsgate",
  });
  const m = migrate(roundTrip(s));
  assert.ok(listedBrands(m).some((b) => b.title === "Now You See Me"));
  assert.ok(!listedBrands(m).some((b) => b.title === "Now You See Me 2"));
});

test("older saves without a renamed flag still load, and renamed titles survive a round trip", () => {
  let s = sandbox();
  s = addBrand(s, "Harbor Cycle");
  s = addBrand(s, "Other Cycle");
  const before = migrate(roundTrip(s));
  for (const b of before.brands) delete b.renamed;
  const loadedBefore = migrate(before);
  assert.equal(loadedBefore.brands.find((b) => b.title === "Harbor Cycle")?.title, "Harbor Cycle");
  assert.equal(loadedBefore.brands.find((b) => b.title === "Other Cycle")?.title, "Other Cycle");

  const id = loadedBefore.brands.findIndex((b) => b.title === "Harbor Cycle");
  let renamed = command(loadedBefore, "renameBrand", { brand: id, name: "Tide Cycle" });
  const loadedAfter = migrate(roundTrip(renamed));
  assert.equal(loadedAfter.brands[id].title, "Tide Cycle");
  assert.equal(loadedAfter.brands[id].renamed, true);
  assert.equal(loadedAfter.brands[id].id, id);
});

test("acquiring a rival does not overwrite a franchise the player already renamed", () => {
  let s = migrate(create({ studio: "Novux Studios", producer: "Austin", mode: "Career", year: 2026, cash: 1000000, level: 1 }, 4242));
  s.mode = "Sandbox";
  s.rules = { ...(s.rules || {}), unlimited: true };
  s.cash = 90000000;
  const idx = s.companies.findIndex((c) => c.label === "Lionsgate");
  assert.ok(idx >= 0, "expected a rival studio to acquire");
  s.companies[idx].brands = [{ title: "Now You See Me 2", n: 1 }];
  s.companies[idx].acquired = false;
  acquireRivalStudio(s, idx, payNoCheck);
  const acquired = listedBrands(s).find((b) => b.title === "Now You See Me");
  assert.ok(acquired, listedBrands(s).map((b) => b.title).join(", "));
  s = command(s, "renameBrand", { brand: acquired.id, name: "Now You See Me 2" });
  const m = migrate(roundTrip(s));
  const kept = m.brands.find((b) => b.id === acquired.id);
  assert.equal(kept.title, "Now You See Me 2");
  assert.equal(kept.renamed, true);
});

test("franchise cards expose Rename and the inline save/cancel form markup", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8") + "\n" + readFileSync(new URL("../work/studio-empire/franchises-page-ui.js", import.meta.url), "utf8");
  assert.match(ui, /promptRenameBrand/);
  assert.match(ui, /cancelRenameBrand/);
  assert.match(ui, /data-action="renameBrand"/);
  assert.match(ui, /franchise-rename-form/);
  assert.match(ui, /btn\("Rename", "promptRenameBrand"/);
  assert.match(ui, />Save</);
  assert.match(ui, /btn\("Cancel", "cancelRenameBrand"/);
});
