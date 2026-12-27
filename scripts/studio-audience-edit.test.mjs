import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { save, load, remove } from "../work/studio-empire/saves.js";
import {
  canEditFilmAudience,
  filmAudience,
  migrateAudiences,
} from "../work/studio-empire/audience.js";
import { filmDetailHeaderHtml } from "../work/studio-empire/film-detail-ui.js";

const helpers = {
  esc: (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;"),
};

function start(seed = 901, mode) {
  return create(
    {
      studio: "Quartz",
      producer: "Rae",
      year: 2016,
      cash: 250000,
      level: 1,
      ...(mode ? { mode } : {}),
    },
    seed,
  );
}

function withStorage(fn) {
  const slots = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => slots.get(k) ?? null,
      setItem: (k, v) => slots.set(k, v),
      removeItem: (k) => slots.delete(k),
    },
  });
  try {
    return fn();
  } finally {
    remove(0);
    remove(4);
  }
}

function commission(s, audience = "Adults") {
  return command(s, "create", {
    title: "Harbor Lights",
    genre: "Drama",
    premise: "A last voyage",
    budget: 1500,
    audience,
    rating: "PG-13",
  });
}

function headerPill(s, film) {
  const html = filmDetailHeaderHtml(s, film, helpers);
  const match = html.match(/class="film-pill film-pill-audience">([^<]+)</);
  return match?.[1] ?? null;
}

test("setAudience updates an unreleased player film and the Film Detail header pill", () => {
  let s = commission(start(11), "Adults");
  const film = s.films[0];
  assert.equal(film.audience, "Adults");
  assert.equal(headerPill(s, film), "Adults");
  assert.equal(canEditFilmAudience(s, film), true);

  s = command(s, "setAudience", { id: film.id, audience: "Teens" });
  assert.equal(s.films[0].audience, "Teens");
  assert.equal(filmAudience(s.films[0]), "Teens");
  assert.equal(headerPill(s, s.films[0]), "Teens");
  assert.ok(
    s.films[0].history.some((entry) => entry.includes("Target audience set to Teens")),
  );

  s = command(s, "setAudience", { id: s.films[0].id, audience: "Families" });
  assert.equal(s.films[0].audience, "Families");
  assert.equal(headerPill(s, s.films[0]), "Families");
});

test("updated audience survives migrateAudiences and save/load", () => {
  withStorage(() => {
    let s = commission(start(12), "Adults");
    s = command(s, "setAudience", { id: s.films[0].id, audience: "Teens" });
    migrateAudiences(s);
    assert.equal(s.films[0].audience, "Teens");

    save(0, s);
    const loaded = load(0);
    assert.equal(loaded.films[0].audience, "Teens");
    const migrated = migrate(structuredClone(loaded));
    assert.equal(migrated.films[0].audience, "Teens");
    migrateAudiences(migrated);
    assert.equal(migrated.films[0].audience, "Teens");
    remove(0);
  });
});

test("Teen and Family aliases canonicalize when editing audience", () => {
  let s = commission(start(13), "Adults");
  s = command(s, "setAudience", { id: s.films[0].id, audience: "Teen" });
  assert.equal(s.films[0].audience, "Teens");
  s = command(s, "setAudience", { id: s.films[0].id, audience: "Family" });
  assert.equal(s.films[0].audience, "Families");
});

test("unchanged audience does not add a history entry", () => {
  let s = commission(start(14), "Adults");
  const before = s.films[0].history.length;
  s = command(s, "setAudience", { id: s.films[0].id, audience: "Adults" });
  assert.equal(s.films[0].audience, "Adults");
  assert.equal(s.films[0].history.length, before);
});

test("invalid audience values are rejected", () => {
  const s = commission(start(15), "Adults");
  assert.throws(
    () => command(s, "setAudience", { id: s.films[0].id, audience: "Toddlers" }),
    /target audience/i,
  );
  assert.equal(s.films[0].audience, "Adults");
});

test("sold Indie Auction films cannot have their audience mutated", () => {
  let s = commission(start(16), "Adults");
  const film = s.films[0];
  film.stage = "Sold";
  film.soldViaIndieAuction = true;
  film.indieSale = { buyer: "A24", deal: "upfront" };
  assert.equal(canEditFilmAudience(s, film), false);
  assert.throws(
    () => command(s, "setAudience", { id: film.id, audience: "Teens" }),
    /cannot be changed/i,
  );
  assert.equal(s.films[0].audience, "Adults");
});

test("released Career-mode films cannot have their audience mutated", () => {
  let s = commission(start(17), "Adults");
  const film = s.films[0];
  film.stage = "Library";
  film.release = s.week;
  assert.equal(s.mode, "Career");
  assert.equal(canEditFilmAudience(s, film), false);
  assert.throws(
    () => command(s, "setAudience", { id: film.id, audience: "Families" }),
    /cannot be changed/i,
  );
  assert.equal(s.films[0].audience, "Adults");

  film.stage = "In theaters";
  assert.throws(
    () => command(s, "setAudience", { id: film.id, audience: "Teens" }),
    /cannot be changed/i,
  );
  film.stage = "Streaming";
  assert.throws(
    () => command(s, "setAudience", { id: film.id, audience: "Teens" }),
    /cannot be changed/i,
  );
});

test("cancelled films cannot have their audience mutated", () => {
  let s = commission(start(18), "Adults");
  s.films[0].stage = "Cancelled";
  assert.equal(canEditFilmAudience(s, s.films[0]), false);
  assert.throws(
    () => command(s, "setAudience", { id: s.films[0].id, audience: "Teens" }),
    /cannot be changed/i,
  );
});

test("Sandbox mode allows fixing audience on released and library films", () => {
  withStorage(() => {
    let s = commission(start(19, "Sandbox"), "Adults");
    assert.equal(s.mode, "Sandbox");
    s.films[0].stage = "Library";
    s.films[0].release = s.week;
    assert.equal(canEditFilmAudience(s, s.films[0]), true);

    s = command(s, "setAudience", { id: s.films[0].id, audience: "Teens" });
    assert.equal(s.films[0].audience, "Teens");
    assert.equal(headerPill(s, s.films[0]), "Teens");

    s.films[0].stage = "In theaters";
    s = command(s, "setAudience", { id: s.films[0].id, audience: "Families" });
    assert.equal(s.films[0].audience, "Families");

    save(4, s);
    const loaded = load(4);
    assert.equal(loaded.films[0].audience, "Families");
    migrateAudiences(loaded);
    assert.equal(loaded.films[0].audience, "Families");
    remove(4);
  });
});

test("Sandbox still blocks sold and cancelled films", () => {
  const s = commission(start(20, "Sandbox"), "Adults");
  s.films[0].stage = "Sold";
  s.films[0].soldViaIndieAuction = true;
  s.films[0].indieSale = { buyer: "Neon" };
  assert.throws(
    () => command(s, "setAudience", { id: s.films[0].id, audience: "Teens" }),
    /cannot be changed/i,
  );
});

test("Film Detail Overview and Marketing tabs include the Target audience form", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.match(ui, /function audienceEditForm/);
  assert.match(ui, /select\("Target audience", "audience", AUDIENCES, filmAudience\(f\)\)/);
  assert.match(ui, /"Update audience"/);
  assert.match(ui, /"setAudience"/);
  const overview = ui.slice(ui.indexOf('if (tab === "overview")'), ui.indexOf('} else if (tab === "creative")'));
  const marketing = ui.slice(ui.indexOf('} else if (tab === "marketing")'), ui.indexOf('} else if (tab === "distribution")'));
  assert.match(overview, /audienceEditForm\(f\)/);
  assert.match(marketing, /audienceEditForm\(f\)/);
});
