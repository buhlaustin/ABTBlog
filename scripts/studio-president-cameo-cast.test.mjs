import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command, quote } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { CREATIVE_ROLES, computeCareerStats } from "../work/studio-empire/career.js";
import { castEntries, parseCastInput, castPersonName, repairFounderCast } from "../work/studio-empire/casting.js";

const fresh = () => {
  const s = create({ studio: "Novux Studios", producer: "Austin Buhl", year: 2016, level: 1, startPreset: "accelerator", mode: "Sandbox" }, 11);
  s.cash = 500000;
  return s;
};

function toCasting(s0, roles, title = "Artificial Intelligence") {
  let s = command(s0, "create", { title, premise: "AI.", genre: "Drama", budget: 1800, audience: "Adults", rating: "PG-13", brand: "" });
  const id = s.films.at(-1).id;
  const d = { id };
  roles.forEach((r) => (d["role_" + CREATIVE_ROLES.indexOf(r)] = "1"));
  if (roles.length) s = command(s, "setFounderRoles", d);
  s = command(s, "write", { id, writer: "PLAYER", weeks: 2 });
  for (let i = 0; i < 8 && s.films.find((x) => x.id === id).stage === "Writing"; i++) s = command(s, "advance", { weeks: 1 });
  if (s.films.find((x) => x.id === id).stage === "Review") s = command(s, "approve", { id });
  assert.equal(s.films.find((x) => x.id === id).stage, "Casting");
  return { s, id };
}

function crew(s) {
  return {
    actors: s.people.filter((p) => p.role === "Actor" && !p.retired),
    dirs: s.people.filter((p) => p.role === "Director" && !p.retired),
  };
}

function runToLibrary(s, id) {
  const f = () => s.films.find((x) => x.id === id);
  for (let w = 0; w < 200 && f().stage !== "Library"; w++) {
    if (f().event) s = command(s, "resolve", { id, choice: "pay" });
    else if (f().stage === "Post") s = command(s, "post", { id, effects: 100, editing: 100, reshoots: 0, testing: 0, sound: 50 });
    else if (f().stage === "Marketing") s = command(s, "market", { id, strategy: "Wide", ads: 1000, wait: 2 });
    else s = command(s, "advance", { weeks: 1 });
  }
  return s;
}

test("parseCastInput keeps the President (PLAYER) as a cast slot", () => {
  const out = parseCastInput({ actor_1: "5", role_1: "Lead", actor_2: "PLAYER", role_2: "Cameo", actor_3: "" });
  assert.deepEqual(out.map((e) => e.actor), [5, "PLAYER"]);
  assert.equal(out[1].role, "Cameo");
});

for (const role of ["Cameo", "Actor"]) {
  test("President credited as " + role + " can be cast in a slot, costs nothing, and is credited once through release", () => {
    const { s: s0, id } = toCasting(fresh(), [role]);
    const { actors, dirs } = crew(s0);
    const base = { id, director: dirs[0].id, actor_1: actors[0].id, role_1: "Lead", actor_2: actors[1].id, role_2: "Supporting", budget: 1800, weeks: 7 };
    const withPres = { ...base, actor_3: "PLAYER", role_3: role === "Cameo" ? "Cameo" : "Lead" };
    assert.equal(quote(s0, withPres).total, quote(s0, base).total, "President adds no acting fee");
    let s = command(s0, "shoot", withPres);
    let f = s.films.find((x) => x.id === id);
    assert.equal(f.stage, "Filming");
    assert.equal(f.cast.at(-1), "PLAYER");
    assert.ok(!f.contracts.some((c) => c.id === "PLAYER"), "President is not contracted");
    const entries = castEntries(f);
    assert.equal(entries.filter((e) => e.id === "PLAYER").length, 1, "President appears once in the cast");
    assert.equal(entries.find((e) => e.id === "PLAYER").role, role === "Cameo" ? "Cameo" : "Lead");
    assert.equal(castPersonName(s, "PLAYER"), "Austin Buhl (President)");
    s = runToLibrary(s, id);
    f = s.films.find((x) => x.id === id);
    assert.equal(f.stage, "Library");
    const by = computeCareerStats(s).byRole;
    assert.equal(by[role].credits, 1);
  });

  test("President " + role + " cannot be cast twice, and cannot be cast without the credit", () => {
    const { s, id } = toCasting(fresh(), [role]);
    const { actors, dirs } = crew(s);
    assert.throws(() => quote(s, { id, director: dirs[0].id, actor_1: "PLAYER", actor_2: "PLAYER", budget: 1800, weeks: 7 }), /different actors/);
    const other = toCasting(fresh(), ["Producer"]);
    assert.throws(
      () => quote(other.s, { id: other.id, director: dirs[0].id, actor_1: actors[0].id, actor_2: "PLAYER", budget: 1800, weeks: 7 }),
      /valid actors|Credit yourself/,
    );
  });
}

test("Existing save: President cameo in Filming without PLAYER in f.cast still resolves the President into the cast", () => {
  const { s: s0, id } = toCasting(fresh(), ["Cameo"]);
  const { actors, dirs } = crew(s0);
  let s = command(s0, "shoot", { id, director: dirs[0].id, actor_1: actors[0].id, role_1: "Lead", actor_2: actors[1].id, role_2: "Supporting", budget: 1800, weeks: 7 });
  let f = s.films.find((x) => x.id === id);
  assert.equal(f.stage, "Filming");
  assert.ok(!f.cast.includes("PLAYER"));
  const entries = castEntries(f);
  assert.equal(entries.filter((e) => e.id === "PLAYER").length, 1);
  assert.equal(entries.find((e) => e.id === "PLAYER").founder, true);
  s = runToLibrary(s, id);
  assert.equal(s.films.find((x) => x.id === id).stage, "Library");
  assert.equal(computeCareerStats(s).byRole.Cameo.credits, 1);
});

test("Existing broken save: missing / malformed founder cast record and unmatched cast holes are repaired on load", () => {
  const { s: s0, id } = toCasting(fresh(), ["Actor"]);
  const { actors, dirs } = crew(s0);
  let s = command(s0, "shoot", { id, director: dirs[0].id, actor_1: actors[0].id, role_1: "Lead", actor_2: actors[1].id, role_2: "Supporting", budget: 1800, weeks: 7 });
  // Simulate older / broken saved state
  let f = s.films.find((x) => x.id === id);
  delete f.founderCastEntry;
  f.cast.push(null);
  f.castMeta.push({ role: "Supporting", character: "" });
  const roundTrip = JSON.parse(JSON.stringify(s));
  const loaded = migrate(roundTrip);
  f = loaded.films.find((x) => x.id === id);
  assert.ok(f.founderCastEntry && f.founderCastEntry.isPlayer, "founder cast record restored");
  assert.equal(f.founderCastEntry.name, "Austin Buhl");
  assert.ok(!f.cast.slice(1).some((x) => x == null), "unmatched cast holes dropped");
  assert.equal(castEntries(f).filter((e) => e.id === "PLAYER").length, 1);

  // Malformed record lacking isPlayer
  f.founderCastEntry = { id: "PLAYER", name: "" };
  repairFounderCast(loaded);
  assert.equal(f.founderCastEntry.isPlayer, true);
  assert.equal(f.founderCastEntry.name, "Austin Buhl");
  assert.equal(castEntries(f).filter((e) => e.id === "PLAYER").length, 1);
  const done = runToLibrary(loaded, id);
  assert.equal(done.films.find((x) => x.id === id).stage, "Library");
});

test("Removing the Actor/Cameo credit removes the President from a cast slot", () => {
  const { s: s0, id } = toCasting(fresh(), ["Cameo"]);
  const { actors, dirs } = crew(s0);
  let s = command(s0, "shoot", { id, director: dirs[0].id, actor_1: actors[0].id, actor_2: actors[1].id, actor_3: "PLAYER", role_3: "Cameo", budget: 1800, weeks: 7 });
  assert.ok(s.films.find((x) => x.id === id).cast.includes("PLAYER"));
  s = command(s, "setFounderRoles", { id });
  const f = s.films.find((x) => x.id === id);
  assert.ok(!f.cast.includes("PLAYER"));
  assert.equal(f.cast.length, 3);
  assert.equal(f.castMeta.length, 2);
  assert.equal(castEntries(f).filter((e) => e.id === "PLAYER").length, 0);
});

test("UI: recast panel and casting pool handle the President safely", () => {
  const ui = fs.readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.ok(!ui.includes("s.people[e.id].name"), "recast panel must not index s.people with a cast entry id directly");
  assert.match(ui, /presidentOption, \.\.\.pool\("Actor", slot\)/, "President is offered in the actor pool when credited Actor/Cameo");
  assert.match(ui, /chosen = "PLAYER"/, "President is pre-cast when credited Actor/Cameo");
});
