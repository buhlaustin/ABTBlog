import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, free, openingRange } from "../work/studio-empire/engine.js";
import { seasonal, windowInfo } from "../work/studio-empire/windows.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { save, load, remove } from "../work/studio-empire/saves.js";
import {
  canonicalAudience,
  filmAudience,
  inferAudience,
  resolveAudience,
} from "../work/studio-empire/audience.js";

function start(seed = 345) {
  return create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 250000, level: 1 },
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
  }
}

function hireWriter(s, id) {
  const writers = s.people
    .filter((p) => p.role === "Writer" && free(s, p))
    .sort((a, b) => a.fee - b.fee);
  for (const writer of writers) {
    try {
      return command(s, "write", {
        id,
        writer: writer.id,
        price: Math.max(writer.fee, 400),
        weeks: 7,
      });
    } catch {
      /* try the next available writer */
    }
  }
  throw new Error("No writer available");
}

function castFilm(s, id) {
  const ids = (role) =>
    s.people
      .filter((p) => p.role === role && free(s, p))
      .sort((x, y) => x.fee - y.fee)
      .map((p) => p.id);
  const [lead, support] = ids("Actor");
  return command(s, "shoot", {
    id,
    director: ids("Director")[0],
    lead,
    support,
    budget: 1600,
    weeks: 6,
    multi: true,
  });
}

function produce(audience, seed) {
  let s = command(start(seed), "create", {
    title: audience + " Picture",
    genre: audience === "Families" ? "Animation" : "Horror",
    premise: "A last voyage",
    budget: 1500,
    audience,
    rating: audience === "Families" ? "PG" : "PG-13",
  });
  const id = s.films[0].id;
  assert.equal(s.films[0].audience, audience, "create must keep " + audience);
  s = hireWriter(s, id);
  assert.equal(s.films[0].audience, audience);
  s = command(s, "advance", { weeks: 104 });
  s = command(s, "approve", { id });
  assert.equal(s.films[0].audience, audience, "greenlight must keep " + audience);
  s = castFilm(s, id);
  s = command(s, "advance", { weeks: 104 });
  if (s.films[0].event) s = command(s, "resolve", { id, choice: "pay" });
  s = command(s, "advance", { weeks: 104 });
  s = command(s, "post", {
    id,
    editing: 120,
    sound: 60,
    testing: 50,
    effects: 60,
    reshoots: 0,
  });
  s = command(s, "advance", { weeks: 104 });
  assert.equal(s.films[0].audience, audience, "post must keep " + audience);
  s = command(s, "market", { id, strategy: "Wide", wait: 3, ads: 500 });
  assert.equal(s.films[0].audience, audience, "release booking must keep " + audience);
  s = command(s, "advance", { weeks: 104 });
  s = command(s, "advance", { weeks: 104 });
  assert.equal(s.films[0].stage, "Library");
  assert.equal(s.films[0].audience, audience, "library archival must keep " + audience);
  return s;
}

test("canonical audience aliases map onto Adults, Teens, and Families", () => {
  assert.equal(canonicalAudience("Teen"), "Teens");
  assert.equal(canonicalAudience("Teens"), "Teens");
  assert.equal(canonicalAudience("Family"), "Families");
  assert.equal(canonicalAudience("Families"), "Families");
  assert.equal(canonicalAudience("General"), "Adults");
  assert.equal(canonicalAudience("Adults"), "Adults");
  assert.equal(inferAudience({ genre: "Animation", rating: "PG" }), "Families");
  assert.equal(resolveAudience({ audience: "Teen", genre: "Drama" }), "Teens");
  assert.equal(filmAudience({ audience: "Family", genre: "Comedy" }), "Families");
});

test("Teens and Families survive creation, greenlight, release, and save/load", () => {
  withStorage(() => {
    for (const audience of ["Adults", "Teens", "Families"]) {
      const s = produce(audience, 400 + audience.length);
      save(0, s);
      const loaded = load(0);
      assert.equal(loaded.films[0].audience, audience);
      const migrated = migrate(structuredClone(loaded));
      assert.equal(migrated.films[0].audience, audience);
      remove(0);
    }
  });
});

test("legacy Teen/Family labels and missing audience values migrate without flipping Teens or Families to Adults", () => {
  let s = command(start(21), "create", {
    title: "Alias Cut",
    genre: "Comedy",
    premise: "Keep the label",
    budget: 1500,
    audience: "Teen",
    rating: "PG-13",
  });
  assert.equal(s.films[0].audience, "Teens");

  s.films[0].audience = "Family";
  s = migrate(s);
  assert.equal(s.films[0].audience, "Families");

  s.films[0].audience = "Teens";
  delete s.films[0].audience;
  s.films[0].genre = "Animation";
  s.films[0].rating = "PG";
  s = migrate(s);
  assert.equal(s.films[0].audience, "Families");

  s.films[0].audience = "Families";
  s = migrate(s);
  assert.equal(s.films[0].audience, "Families");
});

test("bought scripts and festival pickups keep a non-Adult audience", () => {
  let s = start(33);
  const animation = s.market.find((x) => x.genre === "Animation") || s.market[0];
  animation.genre = "Animation";
  animation.audience = "Families";
  animation.rating = "PG";
  s = command(s, "buy", { id: animation.id });
  assert.equal(s.films[0].audience, "Families");
  assert.equal(s.films[0].rating, "PG");

  s = start(34);
  for (let i = 0; i < 60 && !s.markets.length; i++)
    s = command(s, "advance", { weeks: 1 });
  assert.ok(s.markets.length, "festival market should open");
  const listing = s.markets.find((m) => !m.sold) || s.markets[0];
  listing.genre = "Animation";
  listing.audience = "Families";
  listing.rating = "PG";
  listing.price = 40;
  s = command(s, "acquire", { id: listing.id, rights: "Worldwide theatrical" });
  const acquired = s.films.at(-1);
  assert.equal(acquired.audience, "Families");
  assert.notEqual(acquired.audience, "Adults");
});

test("Families, Teens, and Adults change seasonal demand, competition, and opening forecasts", () => {
  const s = start(55);
  const base = {
    id: 1,
    genre: "Animation",
    secondary: "",
    rating: "PG",
    brands: [],
    ads: 800,
    budget: 4000,
    quality: 72,
    script: 70,
    strategy: "Wide",
    release: 24,
    chemistry: 50,
    cast: null,
  };
  const adults = { ...base, audience: "Adults" };
  const teens = { ...base, audience: "Teens" };
  const families = { ...base, audience: "Families" };
  const familyAlias = { ...base, audience: "Family" };

  assert.notEqual(
    seasonal(s, families, 24).season,
    seasonal(s, adults, 24).season,
    "Families pictures should follow the family seasonal curve",
  );
  assert.equal(
    seasonal(s, familyAlias, 24).season,
    seasonal(s, families, 24).season,
    "Family alias must use the Families seasonal curve",
  );

  s.films.push(
    { ...teens, id: 2, release: 24 },
    { ...teens, id: 3, release: 24 },
  );
  const teenCrowd = windowInfo(s, teens, 24);
  s.films[1].audience = "Adults";
  const mixedCrowd = windowInfo(s, teens, 24);
  assert.ok(
    mixedCrowd.score > teenCrowd.score,
    "same-audience overlap should reduce demand more than a mixed slate",
  );

  const horror = {
    ...base,
    genre: "Horror",
    rating: "PG-13",
    release: 42,
  };
  const teenHorror = openingRange(s, { ...horror, audience: "Teens" }, 42)[1];
  const adultHorror = openingRange(s, { ...horror, audience: "Adults" }, 42)[1];
  const teenAlias = openingRange(s, { ...horror, audience: "Teen" }, 42)[1];
  assert.ok(teenHorror > adultHorror, "Teens horror/action films get the audience-fit lift");
  assert.equal(teenAlias, teenHorror, "Teen alias must receive the Teens fit lift");

  const rRatedFamily = openingRange(
    s,
    { ...horror, rating: "R", audience: "Families" },
    42,
  )[1];
  const rRatedAdult = openingRange(
    s,
    { ...horror, rating: "R", audience: "Adults" },
    42,
  )[1];
  assert.ok(rRatedFamily < rRatedAdult, "R-rated Families films keep the rating mismatch penalty");
});
