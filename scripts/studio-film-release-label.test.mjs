import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  filmDisplayLabel,
  canClaimFilmRelease,
  canEditFilmReleaseLabel,
} from "../work/studio-empire/corporate.js";
import { filmDetailHeaderHtml } from "../work/studio-empire/film-detail-ui.js";
import { filmLabelControlsHtml, filmLabelSelectOptions } from "../work/studio-empire/corporate-ui.js";
import { getAllDatabaseFilms } from "../work/studio-empire/film-database.js";
import { listCalendarEntries } from "../work/studio-empire/release-schedule.js";

const helpers = {
  esc: (x) => String(x ?? ""),
  btn: (label, action, id = "", cls = "") =>
    `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`,
  form: (action, html, label, id = "") =>
    `<form data-action="${action}" data-id="${id}">${html}<button>${label}</button></form>`,
  select: (label, key, opts, v) =>
    `<label>${label}<select name="${key}">${(opts || [])
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return `<option value="${id}" ${String(id) === String(v ?? "") ? "selected" : ""}>${t}</option>`;
      })
      .join("")}</select></label>`,
};

function start(studio = "Unknown Studios") {
  return create({ studio, producer: "Alex West", year: 2016, cash: 500000, level: 1 }, 2016);
}

function libraryFilm(s, extra = {}) {
  const film = {
    id: ++s.seq,
    title: extra.title || "Harbor Lights",
    genre: "Drama",
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    runtime: 104,
    stage: "Library",
    budget: 4000,
    cost: 4200,
    revenue: extra.revenue ?? 9100,
    ads: 500,
    weekly: [{ total: 1200 }],
    history: [],
    contracts: [],
    brands: [],
    deals: [],
    offers: [],
    spots: [],
    writer: s.people[0]?.id,
    cast: [],
    crew: [],
    release: extra.release ?? 40,
    actualRelease: extra.actualRelease ?? extra.release ?? 40,
    dom: 3000,
    int: 2000,
    ...extra,
  };
  s.films.push(film);
  s.week = Math.max(s.week || 0, (film.actualRelease ?? 40) + 8);
  return film;
}

function scheduledFilm(s, extra = {}) {
  const film = {
    id: ++s.seq,
    title: extra.title || "Night Train",
    genre: "Thriller",
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    stage: "Scheduled",
    budget: 3500,
    cost: 3600,
    revenue: 0,
    ads: 750,
    adsPaid: 750,
    campaign: "standard",
    trailerViews: 18,
    socialEngagement: 54,
    weekly: [],
    history: [],
    contracts: [],
    brands: [],
    deals: [],
    offers: [],
    spots: [{ kind: "Trailer", week: 12 }],
    writer: s.people[0]?.id,
    cast: [],
    crew: [],
    release: 16,
    left: 4,
    duration: 4,
    estimate: 14000,
    ...extra,
  };
  s.films.push(film);
  return film;
}

test("rename after release keeps the film's release-week studio name", () => {
  let s = start("Unknown Studios");
  const film = libraryFilm(s, { title: "Area 51!", release: 48 });
  s = migrate(s);
  assert.equal(s.films.find((f) => f.id === film.id).releaseLabel, "Unknown Studios");

  s = command(s, "renameStudio", { newName: "Unknown Entertainment Group" });
  const released = s.films.find((f) => f.id === film.id);
  assert.equal(s.studio, "Unknown Entertainment Group");
  assert.equal(released.releaseLabel, "Unknown Studios");
  assert.equal(filmDisplayLabel(s, released), "Unknown Studios");
  assert.equal(released.revenue, 9100);
  assert.equal(released.subsidiaryId, undefined);

  const html = filmDetailHeaderHtml(s, released, helpers);
  assert.match(html, /film-pill-label/);
  assert.match(html, /Unknown Studios/);
  assert.doesNotMatch(html, /Unknown Entertainment Group/);
  assert.equal(canClaimFilmRelease(s, released), true);
});

test("editing a scheduled film's label leaves the date and marketing intact", () => {
  let s = start("Quartz Pictures");
  s = command(s, "createSubsidiary", { name: "Quartz Spotlight", kind: "Specialty Label" });
  const sub = s.corporate.subsidiaries[0];
  const film = scheduledFilm(s);
  const before = {
    release: film.release,
    ads: film.ads,
    adsPaid: film.adsPaid,
    campaign: film.campaign,
    spots: JSON.stringify(film.spots),
    trailerViews: film.trailerViews,
    socialEngagement: film.socialEngagement,
    stage: film.stage,
    left: film.left,
  };

  assert.equal(canEditFilmReleaseLabel(s, film), true);
  s = command(s, "assignFilmSubsidiary", { id: film.id, subsidiaryId: String(sub.id) });
  const updated = s.films.find((f) => f.id === film.id);
  assert.equal(updated.subsidiaryId, sub.id);
  assert.equal(updated.release, before.release);
  assert.equal(updated.ads, before.ads);
  assert.equal(updated.adsPaid, before.adsPaid);
  assert.equal(updated.campaign, before.campaign);
  assert.equal(JSON.stringify(updated.spots), before.spots);
  assert.equal(updated.trailerViews, before.trailerViews);
  assert.equal(updated.socialEngagement, before.socialEngagement);
  assert.equal(updated.stage, before.stage);
  assert.equal(updated.left, before.left);
  assert.equal(filmDisplayLabel(s, updated), "Quartz Spotlight");

  updated.stage = "Library";
  updated.weekly = [{ total: 800 }];
  updated.actualRelease = updated.release;
  assert.throws(
    () => command(s, "assignFilmSubsidiary", { id: film.id, subsidiaryId: "" }),
    /locks when the film is released/,
  );
});

test("old-save backfill uses rename history for main-studio films and keeps recorded library studios", () => {
  const s = start("Unknown Entertainment Group");
  s.week = 160;
  s.studioNameHistory = [
    { from: "Unknown Studios", to: "Unknown Entertainment Group", week: 104, year: 2018 },
  ];
  const main = libraryFilm(s, { title: "Main Release", release: 50, actualRelease: 50 });
  delete main.releaseLabel;
  const acquired = libraryFilm(s, {
    title: "Catalog Title",
    release: 20,
    actualRelease: 20,
    acquiredFrom: "Harbor Archive",
    festivalAcquisition: true,
  });
  delete acquired.releaseLabel;
  const upcoming = scheduledFilm(s, { title: "Still Shooting" });
  delete upcoming.releaseLabel;

  const loaded = migrate(s);
  const mainLoaded = loaded.films.find((f) => f.id === main.id);
  const acquiredLoaded = loaded.films.find((f) => f.id === acquired.id);
  const upcomingLoaded = loaded.films.find((f) => f.id === upcoming.id);

  assert.equal(mainLoaded.releaseLabel, "Unknown Studios");
  assert.equal(filmDisplayLabel(loaded, mainLoaded), "Unknown Studios");
  assert.equal(acquiredLoaded.releaseLabel, "Harbor Archive");
  assert.equal(upcomingLoaded.releaseLabel, undefined);
  assert.equal(filmDisplayLabel(loaded, upcomingLoaded), "Unknown Entertainment Group");
  assert.equal(mainLoaded.revenue, 9100);
});

test("Claim Release without subsidiaries switches a former studio name in one step", () => {
  let s = start("Unknown Studios");
  const film = libraryFilm(s, { revenue: 12500 });
  s = migrate(s);
  s = command(s, "renameStudio", { newName: "Unknown Entertainment Group" });
  const before = s.films.find((f) => f.id === film.id);
  assert.equal(canClaimFilmRelease(s, before), true);
  const html = filmLabelControlsHtml(s, before, helpers);
  assert.match(html, /Claim Release/);
  assert.doesNotMatch(html, /<select/);

  s = command(s, "claimFilmRelease", { id: film.id, subsidiaryId: "" });
  const claimed = s.films.find((f) => f.id === film.id);
  assert.equal(claimed.releaseLabel, "Unknown Entertainment Group");
  assert.equal(claimed.subsidiaryId, undefined);
  assert.equal(claimed.revenue, 12500);
  assert.equal(canClaimFilmRelease(s, claimed), false);
  assert.equal(filmLabelControlsHtml(s, claimed, helpers), "");
});

test("Claim Release with subsidiaries uses the production label list and can target a label", () => {
  let s = start("Unknown Studios");
  s = command(s, "createSubsidiary", { name: "Unknown Spotlight", kind: "Specialty Label" });
  s = command(s, "createSubsidiary", { name: "Unknown Facilities", kind: "Studio Facilities & Lots Division" });
  const film = libraryFilm(s, { revenue: 6400 });
  s = migrate(s);
  s = command(s, "renameStudio", { newName: "Unknown Entertainment Group" });
  const released = s.films.find((f) => f.id === film.id);
  const options = filmLabelSelectOptions(s);
  assert.deepEqual(
    options.map((row) => row[1]),
    ["Unknown Entertainment Group (Main Studio)", "Unknown Spotlight"],
  );

  const closed = filmLabelControlsHtml(s, released, helpers, { claimOpen: false });
  assert.match(closed, /Claim Release/);
  assert.doesNotMatch(closed, /<select/);

  const open = filmLabelControlsHtml(s, released, helpers, { claimOpen: true });
  assert.match(open, /<select/);
  assert.match(open, /Unknown Entertainment Group \(Main Studio\)/);
  assert.match(open, /Unknown Spotlight/);
  assert.doesNotMatch(open, /Unknown Facilities/);
  assert.match(open, /Cancel/);

  const sub = s.corporate.subsidiaries.find((x) => x.name === "Unknown Spotlight");
  s = command(s, "claimFilmRelease", { id: film.id, subsidiaryId: String(sub.id) });
  const claimed = s.films.find((f) => f.id === film.id);
  assert.equal(claimed.subsidiaryId, sub.id);
  assert.equal(claimed.releaseLabel, "Unknown Spotlight");
  assert.equal(claimed.revenue, 6400);
  assert.equal(canClaimFilmRelease(s, claimed), false);

  s = command(s, "renameStudio", { newName: "Unknown Pictures" });
  const afterSecondRename = s.films.find((f) => f.id === film.id);
  assert.equal(afterSecondRename.releaseLabel, "Unknown Spotlight");
  assert.equal(canClaimFilmRelease(s, afterSecondRename), false);
});

test("Claim Release returns after a later rename when the film still carries the prior main-studio name", () => {
  let s = start("Unknown Studios");
  const film = libraryFilm(s);
  s = migrate(s);
  s = command(s, "renameStudio", { newName: "Unknown Entertainment Group" });
  s = command(s, "claimFilmRelease", { id: film.id, subsidiaryId: "" });
  assert.equal(canClaimFilmRelease(s, s.films.find((f) => f.id === film.id)), false);
  s = command(s, "renameStudio", { newName: "Unknown Pictures" });
  const again = s.films.find((f) => f.id === film.id);
  assert.equal(again.releaseLabel, "Unknown Entertainment Group");
  assert.equal(canClaimFilmRelease(s, again), true);
});

test("folding a subsidiary after release keeps the historical label on the film", () => {
  let s = start("Quartz Pictures");
  s = command(s, "createSubsidiary", { name: "Quartz Spotlight", kind: "Specialty Label" });
  const sub = s.corporate.subsidiaries[0];
  const film = scheduledFilm(s, { title: "Label Run" });
  s = command(s, "assignFilmSubsidiary", { id: film.id, subsidiaryId: String(sub.id) });
  const live = s.films.find((f) => f.id === film.id);
  live.stage = "Library";
  live.release = 12;
  live.actualRelease = 12;
  live.weekly = [{ total: 500 }];
  s.week = 20;
  s = migrate(s);
  s = command(s, "foldSubsidiary", { subsidiaryId: sub.id });
  const folded = s.films.find((f) => f.id === film.id);
  assert.equal(folded.subsidiaryId, undefined);
  assert.equal(folded.releaseLabel, "Quartz Spotlight");
  assert.equal(filmDisplayLabel(s, folded), "Quartz Spotlight");
});

function hireWriter(s, id) {
  const writers = s.people.filter((p) => p.role === "Writer").sort((a, b) => a.fee - b.fee);
  for (const writer of writers) {
    try {
      return command(s, "write", {
        id,
        writer: writer.id,
        price: Math.max(writer.fee, 400),
        weeks: 7,
      });
    } catch {
      /* try the next writer */
    }
  }
  throw new Error("No writer available");
}

function castFilm(s, id) {
  const cheapest = (role) =>
    s.people.filter((p) => p.role === role).sort((a, b) => a.fee - b.fee);
  const actors = cheapest("Actor");
  return command(s, "shoot", {
    id,
    director: cheapest("Director")[0].id,
    lead: actors[0].id,
    support: actors[1].id,
    budget: 1600,
    weeks: 6,
    multi: true,
  });
}

function produceToMarketing(studio = "Unknown Studios") {
  let s = start(studio);
  s = command(s, "create", {
    title: "Harbor Lights",
    genre: "Drama",
    premise: "A last voyage",
    budget: 1500,
    audience: "Adults",
    rating: "PG-13",
    kind: "Original",
  });
  const id = s.films[0].id;
  s = hireWriter(s, id);
  s = command(s, "advance", { weeks: 104 });
  s = command(s, "approve", { id });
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
  assert.equal(s.films[0].stage, "Marketing");
  return { s, id };
}

test("a scheduled film keeps its release label after the engine opens it and the studio is renamed", () => {
  let { s, id } = produceToMarketing("Unknown Studios");
  s = command(s, "market", { id, strategy: "Wide", wait: 2, ads: 400 });
  assert.equal(s.films.find((f) => f.id === id).stage, "Scheduled");
  for (let i = 0; i < 12 && !["In theaters", "Streaming", "Library"].includes(s.films.find((f) => f.id === id).stage); i++) {
    const film = s.films.find((f) => f.id === id);
    if (film.event) s = command(s, "resolve", { id, choice: "pay" });
    else s = command(s, "advance", { weeks: 1 });
  }
  const opened = s.films.find((f) => f.id === id);
  assert.ok(["In theaters", "Library"].includes(opened.stage), "film should open through the weekly engine");
  assert.equal(opened.releaseLabel, "Unknown Studios");

  s = command(s, "renameStudio", { newName: "Unknown Entertainment Group" });
  const renamed = s.films.find((f) => f.id === id);
  assert.equal(renamed.releaseLabel, "Unknown Studios");
  assert.equal(filmDisplayLabel(s, renamed), "Unknown Studios");
  assert.equal(canClaimFilmRelease(s, renamed), true);

  const db = getAllDatabaseFilms(s, { persist: false }).find((row) => row.simId === id);
  assert.equal(db.isPlayer, true);
  assert.equal(db.origin, "Your Studio");
  const calendar = listCalendarEntries(s).find((row) => row.id === id && row.side === "player");
  assert.ok(calendar, "released player film stays on the player calendar");
});

test("Claim Release stays hidden when the studio was never renamed", () => {
  let s = start("Unknown Studios");
  const film = libraryFilm(s);
  s = migrate(s);
  const released = s.films.find((f) => f.id === film.id);
  assert.equal(filmDisplayLabel(s, released), "Unknown Studios");
  assert.equal(canClaimFilmRelease(s, released), false);
  assert.equal(filmLabelControlsHtml(s, released, helpers), "");
});

test("Claim Release stays hidden for films released after the rename", () => {
  let s = start("Unknown Studios");
  s = command(s, "renameStudio", { newName: "Unknown Entertainment Group" });
  const film = libraryFilm(s, { title: "After Rebrand" });
  s = migrate(s);
  const released = s.films.find((f) => f.id === film.id);
  assert.equal(released.releaseLabel, "Unknown Entertainment Group");
  assert.equal(canClaimFilmRelease(s, released), false);
  assert.equal(filmLabelControlsHtml(s, released, helpers), "");
});

test("Claim Release stays hidden on sold films", () => {
  let s = start("Unknown Studios");
  const film = libraryFilm(s, {
    stage: "Sold",
    indieSale: { buyer: "Harbor House" },
    soldViaIndieAuction: true,
  });
  s = migrate(s);
  s = command(s, "renameStudio", { newName: "Unknown Entertainment Group" });
  const sold = s.films.find((f) => f.id === film.id);
  sold.releaseLabel = "Unknown Studios";
  assert.equal(canClaimFilmRelease(s, sold), false);
});

test("backfill ignores a stray f.studio on ordinary player films", () => {
  let s = start("Quartz Pictures");
  s = command(s, "createSubsidiary", { name: "Quartz Spotlight", kind: "Specialty Label" });
  const sub = s.corporate.subsidiaries[0];
  const film = libraryFilm(s, {
    title: "Label Title",
    studio: "Stale Sandbox Name",
    subsidiaryId: sub.id,
  });
  delete film.releaseLabel;
  s = migrate(s);
  const loaded = s.films.find((f) => f.id === film.id);
  assert.equal(loaded.releaseLabel, "Quartz Spotlight");
});

test("unstamped released films are frozen before renameStudio changes the live name", () => {
  let s = start("Unknown Studios");
  const film = libraryFilm(s);
  delete film.releaseLabel;
  s = command(s, "renameStudio", { newName: "Unknown Entertainment Group" });
  const released = s.films.find((f) => f.id === film.id);
  assert.equal(released.releaseLabel, "Unknown Studios");
});

test("the label editor is available in every pre-release stage", () => {
  let s = start("Quartz Pictures");
  s = command(s, "createSubsidiary", { name: "Quartz Spotlight", kind: "Specialty Label" });
  for (const stage of ["Development", "Review", "Writing", "Casting", "Queued", "Filming", "Post", "Finishing", "Marketing", "Scheduled", "Shelved"]) {
    const film = scheduledFilm(s, { title: stage + " Title", stage });
    const html = filmLabelControlsHtml(s, film, helpers);
    assert.match(html, /film-label-edit/, stage + " should expose the label editor");
    assert.match(html, /Save label/);
  }
});

test("one-click Claim Release uses a submit form the UI can post", () => {
  let s = start("Unknown Studios");
  const film = libraryFilm(s);
  s = migrate(s);
  s = command(s, "renameStudio", { newName: "Unknown Entertainment Group" });
  const html = filmLabelControlsHtml(s, s.films.find((f) => f.id === film.id), helpers);
  assert.match(html, /<form data-action="claimFilmRelease"/);
  assert.match(html, /name="subsidiaryId"/);
  assert.match(html, /Claim Release/);
});
