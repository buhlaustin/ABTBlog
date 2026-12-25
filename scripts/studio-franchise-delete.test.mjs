import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import {
  brandOptions,
  canDeleteBrand,
  listedBrands,
  selectableBrands,
} from "../work/studio-empire/franchises.js";

const sandbox = () =>
  create({ studio: "Franchise Pictures", producer: "Austin Buhl", year: 2026, level: 1, cash: 500000, mode: "Sandbox" }, 4242);

const roundTrip = (s) => parseSaveFile(serializeSaveFile(s, 4)).state;

function addBrand(s, title, universe = "") {
  return command(s, "brand", { title, universe, description: "", characters: "", canon: "" });
}

test("deleting an unused franchise soft-deletes it, keeps indices, and detaches owned IP", () => {
  let s = sandbox();
  s = addBrand(s, "Keeper One");
  // Acquire an IP so a franchise is created from owned rights.
  const ip = s.empire.ips.find((x) => !x.deal && !x.rival);
  assert.ok(ip, "expected an available IP");
  s = command(s, "secure", { id: ip.id, term: "Purchase" });
  const owned = s.empire.ips.find((x) => x.id === ip.id);
  assert.ok(owned.deal, "IP should be owned");
  const linkedId = owned.brand;
  assert.equal(typeof linkedId, "number");
  s = addBrand(s, "Keeper Two");
  const lenBefore = s.brands.length;
  const laterId = s.brands.findIndex((b) => b.title === "Keeper Two");
  assert.ok(laterId > linkedId);
  const laterTitle = s.brands[laterId].title;
  const dealBefore = owned.deal;

  s = command(s, "deleteBrand", { brand: linkedId });

  assert.equal(s.brands.length, lenBefore, "s.brands must never be spliced");
  assert.equal(s.brands[linkedId].deleted, true);
  assert.equal(s.brands[linkedId].universe, null);
  assert.equal(s.brands[laterId].title, laterTitle);
  assert.equal(s.brands[laterId].id, laterId);
  const after = s.empire.ips.find((x) => x.id === ip.id);
  assert.ok(after, "owned IP rights must remain");
  assert.equal(after.brand, null, "IP link detached");
  assert.equal(after.deal, dealBefore, "owned deal unchanged");

  assert.ok(!listedBrands(s).some((b) => b.id === linkedId));
  assert.ok(!brandOptions(s).some(([id]) => id === linkedId));
  assert.ok(brandOptions(s).some(([, title]) => title === "Keeper Two"));

  // Detached IP can be adapted into a brand-new franchise later.
  const reloaded = roundTrip(s);
  assert.equal(reloaded.brands[linkedId].deleted, true);
  assert.equal(reloaded.brands.length, lenBefore);
  assert.equal(reloaded.empire.ips.find((x) => x.id === ip.id).brand, null);
  assert.equal(reloaded.empire.ips.find((x) => x.id === ip.id).deal, dealBefore);
});

test("deleting a franchise with films, TV, active agreements, or roadmap slots is rejected", () => {
  let s = sandbox();
  s = addBrand(s, "Film Franchise");
  s = addBrand(s, "TV Franchise");
  s = addBrand(s, "Deal Franchise");
  s = addBrand(s, "Roadmap Franchise");
  const idOf = (title) => s.brands.findIndex((b) => b.title === title);

  s = command(s, "create", {
    title: "Film One",
    genre: "Drama",
    premise: "A story",
    budget: 2000,
    brand: idOf("Film Franchise"),
    kind: "Original",
  });
  assert.ok(s.films.some((f) => f.brands.includes(idOf("Film Franchise"))), "film linked");

  s = command(s, "createTvSeries", {
    title: "TV Show",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 8,
    budgetPerEpisode: 1000,
    brandId: idOf("TV Franchise"),
  });
  assert.ok((s.television?.series || []).some((x) => x.brandId === idOf("TV Franchise")), "tv linked");

  const person = s.people.find((p) => p.role === "Actor" && !p.retired);
  s = command(s, "proposeDeal", {
    person: person.id,
    brand: idOf("Deal Franchise"),
    universe: "",
    character: "",
    start: 0,
    end: 104,
    Lead: true,
    count: 2,
    base: 100,
  });
  assert.ok((s.agreements || []).some((a) => a.brand === idOf("Deal Franchise")), "agreement linked: " + JSON.stringify((s.agreements || []).map((a) => [a.brand, a.status])));

  s = command(s, "plan", { brand: idOf("Roadmap Franchise"), title: "Roadmap Slot", kind: "Sequel", wait: 8 });
  assert.ok(s.plans.some((r) => r.brand === idOf("Roadmap Franchise")), "roadmap linked");

  for (const title of ["Film Franchise", "TV Franchise", "Deal Franchise", "Roadmap Franchise"]) {
    const id = idOf(title);
    assert.equal(canDeleteBrand(s, id), false, title);
    assert.throws(() => command(s, "deleteBrand", { brand: id }), /archive it instead/, title);
    assert.ok(!s.brands[id].deleted, title + " stays");
  }
});

test("archive and restore hide and show a used franchise in active dropdowns without touching history", () => {
  let s = sandbox();
  s = addBrand(s, "Used Franchise");
  const id = s.brands.findIndex((b) => b.title === "Used Franchise");
  s = command(s, "create", {
    title: "Used Film",
    genre: "Drama",
    premise: "A story",
    budget: 2000,
    brand: id,
    kind: "Original",
  });
  const filmsBefore = JSON.stringify(s.films.filter((f) => f.brands.includes(id)).map((f) => [f.id, f.title, f.brands]));

  s = command(s, "archiveBrand", { brand: id });
  assert.equal(s.brands[id].archived, true);
  assert.ok(listedBrands(s).some((b) => b.id === id), "archived stays listed for history");
  assert.ok(!selectableBrands(s).some((b) => b.id === id));
  assert.ok(!brandOptions(s).some(([bid]) => bid === id));
  assert.ok(brandOptions(s, id).some(([bid]) => bid === id), "current archived selection stays visible when editing");
  assert.throws(() => command(s, "plan", { brand: id, title: "Nope", kind: "Sequel" }), /archived/);
  assert.equal(JSON.stringify(s.films.filter((f) => f.brands.includes(id)).map((f) => [f.id, f.title, f.brands])), filmsBefore);

  const saved = roundTrip(s);
  assert.equal(saved.brands[id].archived, true);

  s = command(s, "restoreBrand", { brand: id });
  assert.equal(s.brands[id].archived, false);
  assert.ok(brandOptions(s).some(([bid]) => bid === id));
  assert.equal(JSON.stringify(s.films.filter((f) => f.brands.includes(id)).map((f) => [f.id, f.title, f.brands])), filmsBefore);
});

test("deleted franchises cannot be targeted and older saves without flags load as active", () => {
  let s = sandbox();
  s = addBrand(s, "Gone Franchise");
  s = addBrand(s, "Stays Franchise");
  const gone = s.brands.findIndex((b) => b.title === "Gone Franchise");
  s = command(s, "deleteBrand", { brand: gone });
  assert.throws(() => command(s, "plan", { brand: gone, title: "Nope", kind: "Sequel" }), /deleted/);
  assert.throws(
    () =>
      command(s, "create", {
        title: "Ghost Film",
        genre: "Drama",
        premise: "A story",
        budget: 2000,
        brand: gone,
        kind: "Original",
      }),
    /deleted/,
  );
  assert.throws(() => command(s, "deleteBrand", { brand: gone }), /already deleted/);

  for (const b of s.brands) {
    delete b.deleted;
    delete b.archived;
  }
  const legacy = roundTrip(s);
  assert.ok(legacy.brands.every((b) => !b.deleted && !b.archived));
  assert.equal(listedBrands(legacy).length, legacy.brands.length);
});
