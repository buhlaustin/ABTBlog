import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, quote, fee, free } from "../work/studio-empire/engine.js";
import { computePersonCareer, filmRolesForPerson } from "../work/studio-empire/talent.js";
import {
  coDirectorQualityLift,
  directedByText,
  filmDirectorIds,
} from "../work/studio-empire/directors.js";
import { filmCreditsHtml, filmDetailHeaderHtml } from "../work/studio-empire/film-detail-ui.js";
import { load, save, remove } from "../work/studio-empire/saves.js";

function freshStudio(cash = 500000) {
  const s = create(
    {
      studio: "Ensemble Pictures",
      producer: "Austin",
      level: 0,
      year: 2026,
      cash: 50000,
    },
    42,
  );
  s.cash = cash;
  return s;
}

function sandboxStudio() {
  const s = create(
    {
      studio: "Sandbox Pictures",
      producer: "Austin",
      level: 1,
      year: 2026,
      cash: 200000,
      mode: "Sandbox",
      noIncident: true,
    },
    19,
  );
  s.cash = 500000;
  return s;
}

function getByRole(s, role, count = 1, predicate = () => true) {
  const list = s.people.filter(
    (p) => p.role === role && free(s, p) && predicate(p),
  );
  assert.ok(list.length >= count, "Need at least " + count + " " + role + "s");
  return list.slice(0, count);
}

function developToCasting(s, opts = {}) {
  const writer = getByRole(s, "Writer", 1)[0];
  s = command(s, "create", {
    title: opts.title || "Test Film",
    genre: opts.genre || "Action",
    premise: opts.premise || "High stakes test",
    budget: opts.budget || 4000,
    kind: "Original",
  });
  const film = s.films.at(-1);
  s = command(s, "write", {
    id: film.id,
    writer: writer.id,
    price: fee(writer) * 2,
    weeks: 4,
  });
  s = command(s, "advance", { weeks: 4 });
  s = command(s, "approve", { id: film.id });
  return { s, filmId: film.id };
}

function wrapFilming(s, filmId) {
  const f = () => s.films.find((x) => x.id === filmId);
  while (f().stage === "Filming") {
    if (f().event) s = command(s, "resolve", { id: filmId, choice: "pay" });
    s = command(s, "advance", { weeks: 1 });
  }
  return s;
}

function releaseFilm(s, filmId) {
  const f = () => s.films.find((x) => x.id === filmId);
  s = wrapFilming(s, filmId);
  assert.equal(f().stage, "Post");
  s = command(s, "post", {
    id: filmId,
    editing: 100,
    effects: 100,
    sound: 80,
    testing: 40,
    reshoots: 0,
  });
  while (f().stage === "Finishing") s = command(s, "advance", { weeks: 1 });
  s = command(s, "market", {
    id: filmId,
    strategy: "Wide",
    ads: 1000,
    wait: 2,
  });
  while (f().stage === "Scheduled" || f().stage === "In theaters") {
    s = command(s, "advance", { weeks: 1 });
  }
  assert.equal(f().stage, "Library");
  return s;
}

const helpers = {
  esc: (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;"),
  person: (id) => "Person " + id,
  money: (n) => String(n),
};

test("quality lift is bounded and never negative", () => {
  assert.equal(coDirectorQualityLift(80, 70), 0);
  assert.equal(coDirectorQualityLift(70, 70), 0);
  assert.ok(coDirectorQualityLift(60, 80) > 0);
  assert.ok(coDirectorQualityLift(40, 100) <= 2);
  assert.equal(coDirectorQualityLift(10, 100), 2);
  assert.ok(coDirectorQualityLift(90, 20) >= 0);
  assert.equal(coDirectorQualityLift(null, 80), 0);
});

test("quote rejects the same person as director and co-director", () => {
  let s = freshStudio();
  const [dir] = getByRole(s, "Director", 1);
  const [actor] = getByRole(s, "Actor", 1);
  const res = developToCasting(s, { title: "Same Chair" });
  s = res.s;
  assert.throws(
    () =>
      quote(s, {
        id: res.filmId,
        director: dir.id,
        coDirector: dir.id,
        actor_1: actor.id,
        role_1: "Lead",
        budget: 2000,
        weeks: 4,
      }),
    /different co-director/,
  );
});

test("hiring a co-director charges the fee, books both, then releases both", () => {
  let s = freshStudio();
  const dirs = getByRole(s, "Director", 2);
  const [actor] = getByRole(s, "Actor", 1);
  const res = developToCasting(s, { title: "Two Chairs" });
  s = res.s;
  const form = {
    id: res.filmId,
    director: dirs[0].id,
    actor_1: actor.id,
    role_1: "Lead",
    budget: 2500,
    weeks: 4,
  };
  const solo = quote(s, form);
  const duo = quote(s, { ...form, coDirector: dirs[1].id });
  assert.equal(duo.cast.length, solo.cast.length);
  assert.ok(!duo.cast.some((p) => p.id === dirs[1].id));
  assert.ok(duo.coFee > 0);
  assert.equal(duo.total, solo.total + duo.coFee);

  const cashBefore = s.cash;
  s = command(s, "shoot", { ...form, coDirector: dirs[1].id });
  const film = s.films.find((x) => x.id === res.filmId);
  assert.equal(film.cast[0], dirs[0].id);
  assert.equal(film.coDirector, dirs[1].id);
  assert.ok(!film.cast.includes(dirs[1].id));
  assert.equal(s.people[dirs[0].id].job, film.id);
  assert.equal(s.people[dirs[1].id].job, film.id);
  assert.ok(s.cash < cashBefore);
  assert.ok(
    s.ledger.some(
      (row) =>
        row[3] === film.id &&
        String(row[1]).includes(s.people[dirs[1].id].name),
    ),
  );

  s = wrapFilming(s, res.filmId);
  assert.equal(s.films.find((x) => x.id === res.filmId).stage, "Post");
  assert.equal(s.people[dirs[0].id].job, 0);
  assert.equal(s.people[dirs[1].id].job, 0);
});

test("both directors appear in filmographies and career credits", () => {
  let s = freshStudio();
  const dirs = getByRole(s, "Director", 2);
  const [actor] = getByRole(s, "Actor", 1);
  const res = developToCasting(s, { title: "Shared Credit" });
  s = res.s;
  s = command(s, "shoot", {
    id: res.filmId,
    director: dirs[0].id,
    coDirector: dirs[1].id,
    actor_1: actor.id,
    role_1: "Lead",
    budget: 2500,
    weeks: 4,
  });
  s = releaseFilm(s, res.filmId);
  const film = s.films.find((x) => x.id === res.filmId);
  assert.deepEqual(filmDirectorIds(film), [dirs[0].id, dirs[1].id]);
  assert.equal(
    directedByText(s, film),
    "Directed by " + dirs[0].name + " & " + dirs[1].name,
  );
  assert.deepEqual(filmRolesForPerson(film, dirs[0].id), ["Director"]);
  assert.deepEqual(filmRolesForPerson(film, dirs[1].id), ["Director"]);
  assert.ok(s.people[dirs[0].id].credits.includes(film.title));
  assert.ok(s.people[dirs[1].id].credits.includes(film.title));
  const leadCareer = computePersonCareer(s, s.people[dirs[0].id]);
  const coCareer = computePersonCareer(s, s.people[dirs[1].id]);
  assert.ok(leadCareer.entries.some((e) => e.title === film.title && e.roles.includes("Director")));
  assert.ok(coCareer.entries.some((e) => e.title === film.title && e.roles.includes("Director")));
  assert.ok((s.people[dirs[1].id].roleStats?.Director?.credits || 0) >= 1);
  assert.ok((s.people[dirs[1].id].gross || 0) > 0);

  const html = filmCreditsHtml(s, film, helpers);
  const header = filmDetailHeaderHtml(s, film, helpers);
  assert.doesNotMatch(html, /Directed by/);
  assert.match(html, /&amp;/);
  assert.match(header, /Directed by/);
  assert.match(header, new RegExp(dirs[0].name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(header, new RegExp(dirs[1].name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("Best Director nominations and wins credit both directors", () => {
  let s = sandboxStudio();
  const dirs = getByRole(s, "Director", 2);
  const [actor] = getByRole(s, "Actor", 1);
  const res = developToCasting(s, { title: "Ballot Pair" });
  s = res.s;
  s = command(s, "shoot", {
    id: res.filmId,
    director: dirs[0].id,
    coDirector: dirs[1].id,
    actor_1: actor.id,
    role_1: "Lead",
    budget: 2500,
    weeks: 4,
  });
  s = wrapFilming(s, res.filmId);
  s = command(s, "post", {
    id: res.filmId,
    editing: 120,
    effects: 80,
    sound: 80,
    testing: 40,
    reshoots: 0,
  });
  while (s.films.find((x) => x.id === res.filmId).stage === "Finishing")
    s = command(s, "advance", { weeks: 1 });
  s = command(s, "market", {
    id: res.filmId,
    strategy: "Limited",
    ads: 800,
    wait: 1,
  });
  while (
    ["Scheduled", "In theaters"].includes(
      s.films.find((x) => x.id === res.filmId).stage,
    )
  )
    s = command(s, "advance", { weeks: 1 });
  s = command(s, "consider", { id: res.filmId, cost: 20 });
  s = command(s, "sbBallot", {
    id: res.filmId,
    show: 5,
    category: "Best Director",
    enable: true,
    result: "Win",
  });
  const awardGoal = s.week + 60;
  while (s.week < awardGoal)
    s = command(s, "advance", { weeks: Math.min(4, awardGoal - s.week) });
  const film = s.films.find((x) => x.id === res.filmId);
  const leadNods = (s.people[dirs[0].id].awards || []).filter(
    (a) => a.film === film.id && a.category === "Best Director",
  );
  const coNods = (s.people[dirs[1].id].awards || []).filter(
    (a) => a.film === film.id && a.category === "Best Director",
  );
  assert.ok(leadNods.length >= 1, "lead director should receive the Best Director nod");
  assert.ok(coNods.length >= 1, "co-director should receive the Best Director nod");
  assert.ok(leadNods.some((a) => a.win), "lead director should receive the Best Director win");
  assert.ok(coNods.some((a) => a.win), "co-director should receive the Best Director win");
});

test("replaceDirector leaves the co-director in place", () => {
  let s = freshStudio();
  const dirs = getByRole(s, "Director", 2);
  const [actor] = getByRole(s, "Actor", 1);
  const res = developToCasting(s, { title: "Lead Swap" });
  s = res.s;
  s = command(s, "shoot", {
    id: res.filmId,
    director: dirs[0].id,
    coDirector: dirs[1].id,
    actor_1: actor.id,
    role_1: "Lead",
    budget: 2500,
    weeks: 6,
  });
  const replacement = s.people.find(
    (p) =>
      p.role === "Director" &&
      free(s, p) &&
      p.id !== dirs[0].id &&
      p.id !== dirs[1].id,
  );
  assert.ok(replacement, "Need a free replacement director");
  s = command(s, "replaceDirector", {
    id: res.filmId,
    director: replacement.id,
  });
  const film = s.films.find((x) => x.id === res.filmId);
  assert.equal(film.cast[0], replacement.id);
  assert.equal(film.coDirector, dirs[1].id);
  assert.equal(s.people[dirs[1].id].job, film.id);
});

test("saves without coDirector keep the original director model", () => {
  let s = freshStudio();
  const [dir] = getByRole(s, "Director", 1);
  const [actor] = getByRole(s, "Actor", 1);
  const res = developToCasting(s, { title: "Solo Chair" });
  s = res.s;
  s = command(s, "shoot", {
    id: res.filmId,
    director: dir.id,
    actor_1: actor.id,
    role_1: "Lead",
    budget: 2500,
    weeks: 4,
  });
  const film = s.films.find((x) => x.id === res.filmId);
  assert.equal(film.coDirector, undefined);
  assert.equal(film.cast[0], dir.id);
  const slots = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => slots.get(k) ?? null,
      setItem: (k, v) => slots.set(k, v),
      removeItem: (k) => slots.delete(k),
    },
  });
  save(1, s);
  const restored = load(1);
  assert.equal(restored.films.find((x) => x.id === res.filmId).coDirector, undefined);
  assert.equal(restored.films.find((x) => x.id === res.filmId).cast[0], dir.id);
  remove(1);
});
