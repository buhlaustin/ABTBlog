import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
const game = () =>
  create(
    { studio: "Signal", producer: "Kim", cash: 100000, year: 2026, level: 1 },
    42,
  );
test("retroactive slate corrections preserve released movies", () => {
  let s = command(game(), "plan", {
    title: "Slate",
    brand: "",
    group: "Phase",
    arc: "One",
    kind: "Original",
    wait: 5,
  });
  s.week = 10;
  const id = s.plans[0].id,
    film = ++s.seq;
  s.films.push({
    id: film,
    title: "Film",
    release: 4,
    stage: "Library",
    brands: [],
  });
  s = command(s, "attachHistory", { id, film });
  assert.equal(s.plans[0].status, "Released");
  s = command(s, "detachHistory", { id });
  assert.equal(s.plans[0].film, undefined);
  s = command(s, "deletePlan", { id });
  assert.equal(s.plans.length, 0);
  assert.equal(s.films[0].release, 4);
});
import { licenseBook } from "../work/studio-empire/industry-ui.js";
test("license history pages independently and filtered offers retain their decision index", () => {
  const s = {
    week: 100,
    films: [
      {
        stage: "Library",
        offers: [{ buyer: "A" }, { buyer: "B" }],
        deals: Array.from({ length: 102 }, (_, end) => ({ end })),
      },
    ],
  };
  assert.equal(licenseBook(s, "Offers", "B", 0).items[0].i, 1);
  const book = licenseBook(s, "History", "", 100);
  assert.equal(book.items.length, 1);
  assert.equal(book.groups.Expiring.length, 1);
});
