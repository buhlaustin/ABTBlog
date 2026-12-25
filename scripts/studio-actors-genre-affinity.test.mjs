import test from "node:test";
import assert from "node:assert/strict";
import { create, genres, populate } from "../work/studio-empire/world.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { roster, normalizeName } from "../work/studio-empire/roster.js";
import {
  genreFit,
  genreAffinityBonus,
  recordActorGenreAffinities,
  earnedGenreAffinities,
  GENRE_AFFINITY_BOOST,
} from "../work/studio-empire/talent.js";
import { castActingScore } from "../work/studio-empire/casting.js";
import { renderTalentProfile } from "../work/studio-empire/talent-profile-ui.js";

const start = (options = {}, seed = 37) =>
  create({ studio: "North", producer: "Bo", year: 2026, level: 1, cash: 100000, ...options }, seed);

const MIN_PER_GENRE = 10;

test("genre affinity boost is capped at +3%", () => {
  assert.equal(GENRE_AFFINITY_BOOST, 0.03);
});

for (const [label, options] of [
  ["foundation 2026", { timeline: "foundation", year: 2026 }],
  ["historical 2016", { timeline: "historical", year: 2016 }],
  ["historical 2006", { timeline: "historical", year: 2006 }],
  ["fictional 2026", { timeline: "fictional", year: 2026 }],
]) {
  test("every genre has solid debuted actor coverage: " + label, () => {
    const s = start(options);
    const actors = s.people.filter(
      (p) => p.role === "Actor" && !p.retired && !(p.debutWeek > s.week),
    );
    for (const g of genres) {
      const covering = actors.filter(
        (p) => p.genre === g || p.secondary === g || (p.earnedGenres || []).includes(g),
      );
      assert.ok(
        covering.length >= MIN_PER_GENRE,
        label + ": " + g + " has only " + covering.length + " available actors",
      );
    }
  });
}

test("fictional timeline uses the same roster and the same positive-only genre fit", () => {
  const fic = start({ timeline: "fictional" });
  const found = start({ timeline: "foundation" });
  assert.equal(fic.people.length, found.people.length);
  const p = fic.people.find((x) => x.role === "Actor");
  assert.equal(genreFit(p, { genre: "Nonexistent Genre" }), 0);
});

test("cross-genre casting never applies a penalty and a match boosts at most ~3%", () => {
  const drama = { id: 1, skill: 90, genre: "Drama", secondary: "Thriller" };
  const horror = { genre: "Horror", secondary: "" };
  const dramaFilm = { genre: "Drama", secondary: "" };
  assert.equal(genreFit(drama, horror), 0);
  assert.equal(genreFit(drama, dramaFilm), 1);
  assert.equal(genreFit({ ...drama, genre: "Comedy", secondary: "Thriller" }, { genre: "Horror", secondary: "Thriller" }), 1);
  assert.equal(genreFit(null, dramaFilm), 0);

  const state = { people: [{ id: 0, skill: 80, genre: "Drama" }, drama, { ...drama, id: 2 }] };
  const mismatch = castActingScore(state, { genre: "Horror", cast: [0, 1, 2] }, genreFit);
  const match = castActingScore(state, { genre: "Drama", cast: [0, 1, 2] }, genreFit);
  assert.ok(mismatch.fitScore >= 0, "mismatch fitScore must never be negative");
  assert.equal(mismatch.fitScore, 0);
  assert.equal(match.skillScore, mismatch.skillScore, "genre never changes the skill score");
  assert.ok(match.fitScore > 0);
  assert.ok(match.fitScore <= match.skillScore * 0.03 + 1e-9, "boost is at most 3% of acting skill contribution");

  const ens = { people: [...state.people, { id: 3, skill: 70, genre: "Comedy", secondary: "Drama" }] };
  const ensFilm = { genre: "Horror", cast: [0, 1, 2, 3], castMeta: [{ role: "Lead" }, { role: "Supporting" }, { role: "Supporting" }, { role: "Cameo" }] };
  assert.ok(castActingScore(ens, ensFilm, genreFit).fitScore >= 0);

  // Skill dominates: a skilled cross-genre cast outscores a weak on-genre cast.
  const skilledMismatch = 0.16 * (95 + 95);
  const weakMatch = 0.16 * (55 + 55) * 1.03;
  assert.ok(skilledMismatch > weakMatch);

  assert.equal(genreAffinityBonus(100, -5), 0);
  assert.equal(genreAffinityBonus(-100, 1), 0);
  assert.ok(Math.abs(genreAffinityBonus(100, 1) - 3) < 1e-9);
});

test("an actor earns a new genre affinity from acclaimed films and then gets the boost there", () => {
  const s = start();
  const outside = (g, exclude = []) =>
    s.people.find((p) => p.role === "Actor" && p.genre !== g && p.secondary !== g && !exclude.includes(p.id));
  const actor = outside("Horror");
  assert.equal(genreFit(actor, { genre: "Horror" }), 0);

  const film = (id, critics, revenue = 100, cost = 200) => ({
    id, title: "H" + id, genre: "Horror", stage: "Library", critics, revenue, cost,
    cast: [0, actor.id], castMeta: [{ role: "Lead" }],
  });

  recordActorGenreAffinities(s, film(1, 75));
  assert.deepEqual(earnedGenreAffinities(actor), []);
  recordActorGenreAffinities(s, film(1, 75));
  assert.deepEqual(earnedGenreAffinities(actor), [], "same film is not double counted");
  recordActorGenreAffinities(s, film(2, 60, 500, 200));
  assert.deepEqual(earnedGenreAffinities(actor), ["Horror"]);
  assert.equal(genreFit(actor, { genre: "Horror" }), 1);
  assert.equal(genreFit(actor, { genre: "Western" }), 0);

  const actor2 = outside("Western", [actor.id]);
  recordActorGenreAffinities(s, { id: 3, title: "W", genre: "Western", critics: 85, revenue: 0, cost: 100, cast: [0, actor2.id] });
  assert.deepEqual(earnedGenreAffinities(actor2), ["Western"]);

  const actor3 = outside("Musical", [actor.id, actor2.id]);
  recordActorGenreAffinities(s, { id: 4, title: "M", genre: "Musical", critics: 60, revenue: 0, cost: 100, cast: [0, actor3.id] }, { award: true });
  assert.deepEqual(earnedGenreAffinities(actor3), ["Musical"]);

  const actor4 = outside("Satire", [actor.id, actor2.id, actor3.id]);
  recordActorGenreAffinities(s, { id: 5, title: "S", genre: "Satire", critics: 40, revenue: 10, cost: 100, cast: [0, actor4.id] });
  assert.deepEqual(earnedGenreAffinities(actor4), []);

  const actor5 = outside("War", [actor.id, actor2.id, actor3.id, actor4.id]);
  recordActorGenreAffinities(s, { id: 6, title: "C", genre: "War", critics: 95, revenue: 900, cost: 100, cast: [0, actor5.id], castMeta: [{ role: "Cameo" }] });
  assert.deepEqual(earnedGenreAffinities(actor5), []);

  const dr = s.people.find((p) => p.role === "Actor" && p.genre === "Drama" && !(p.earnedGenres || []).length);
  recordActorGenreAffinities(s, { id: 7, title: "D", genre: "Drama", critics: 95, revenue: 900, cost: 100, cast: [0, dr.id] });
  assert.deepEqual(earnedGenreAffinities(dr), []);
});

test("earned genre affinities show on the talent profile", () => {
  const s = start();
  const actor = s.people.find((p) => p.role === "Actor");
  actor.earnedGenres = ["Horror"];
  const html = renderTalentProfile(s, actor, { talentTab: "overview" }, {
    esc: (x) => String(x ?? ""),
    money: (x) => "$" + x,
    btn: () => "",
    date: () => "",
    stats: () => "",
    panel: (t, b) => "<section>" + b + "</section>",
    table: () => "",
    form: () => "",
    select: () => "",
  });
  assert.match(String(html), /Earned genres: Horror/);
});

test("existing saves top up the expanded actor roster once without breaking contracts or advancing RNG", () => {
  const s = start({ year: 2016, timeline: "historical" });
  const newNames = new Set(roster.Actor.slice(880).map((a) => normalizeName(a[0])));
  assert.equal(newNames.size, roster.Actor.length - 880);
  s.people = s.people.filter((p) => !p.generic && !newNames.has(normalizeName(p.name)));
  const kept = s.people.length;
  const contractPerson = s.people.find((p) => p.role === "Actor");
  s.agreements.push({ person: contractPerson.id, status: "Active" });
  const before = structuredClone(s.people);
  const seed = s.seed;
  migrate(s);
  assert.deepEqual(s.people.slice(0, kept), before, "existing people unchanged");
  assert.equal(s.people[s.agreements.at(-1).person].name, contractPerson.name);
  assert.equal(s.seed, seed, "RNG not advanced");
  const names = s.people.map((p) => normalizeName(p.name));
  assert.equal(new Set(names).size, names.length, "no duplicates");
  for (const n of newNames) assert.ok(names.includes(n), "missing " + n);
  assert.ok(s.people.every((p, i) => p.id === i));
  const after = s.people.length;
  migrate(s);
  populate(s);
  assert.equal(s.people.length, after, "top-up is idempotent");

  const added = s.people.slice(kept).filter((p) => p.role === "Actor");
  assert.ok(added.length > 0);
  assert.ok(added.every((p) => p.age <= 79), "topped-up actors are era-calibrated for 2016");
});
