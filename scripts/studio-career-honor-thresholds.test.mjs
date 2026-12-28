import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { scheduleRivals } from "../work/studio-empire/engine.js";
import {
  initCareer,
  settleFounderFilmCareer,
  recordFounderAward,
  computeCareerStats,
  checkCareerMilestones,
} from "../work/studio-empire/career.js";
import { computePersonCareer } from "../work/studio-empire/talent.js";
import { personalCareerPanel } from "../work/studio-empire/phase4a-ui.js";
import { money } from "../work/studio-empire/currency.js";

function freshStudio() {
  const s = create({
    studio: "Novux Pictures",
    producer: "Austin Buhl",
    level: "1",
    cash: "25000",
    seed: 4242,
    year: 2026,
  });
  scheduleRivals(s);
  initCareer(s);
  return s;
}

function addReleasedCredit(s, i, extras = {}) {
  const film = {
    id: 9100 + i,
    title: "Honor Picture " + i,
    genre: "Drama",
    stage: "Library",
    release: 10 + i * 2,
    actualRelease: 10 + i * 2,
    dom: extras.dom ?? 260000,
    int: extras.int ?? 300000,
    cost: 120000,
    revenue: 280000,
    quality: 84,
    critics: 85,
    audienceScore: 86,
    brands: [],
    founderRoles: ["Producer", "Director"],
  };
  s.films.push(film);
  s.week = film.release + 6;
  settleFounderFilmCareer(s, film);
  return film;
}

function makeStubHelpers() {
  const esc = (x) => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const btn = (label, action, id = "", cls = "") =>
    '<button data-action="' + action + '" data-id="' + id + '" class="' + cls + '">' + label + "</button>";
  const form = (action, html, label, id = "") =>
    '<form data-action="' + action + '" data-id="' + id + '">' + html + "<button>" + label + "</button></form>";
  const field = (label, key, value = "") =>
    "<label>" + label + '<input name="' + key + '" value="' + esc(value) + '"></label>';
  const select = (label, key, opts, v) =>
    "<label>" +
    label +
    '<select name="' +
    key +
    '">' +
    opts
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return '<option value="' + esc(id) + '"' + (id === v ? " selected" : "") + ">" + esc(t) + "</option>";
      })
      .join("") +
    "</select></label>";
  const table = (cols, rows) =>
    "<table><thead><tr>" +
    cols
      .split("|")
      .map((c) => "<th>" + c + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</tbody></table>";
  const stats = (items) =>
    '<div class="stats">' + items.map(([k, v]) => "<div><span>" + k + "</span><strong>" + v + "</strong></div>").join("") + "</div>";
  const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
  const details = (sum, body) => "<details><summary>" + sum + "</summary>" + body + "</details>";
  const person = (id) => btn("Person#" + id, "openPerson", id, "link");
  const dealLabel = (a) => "Deal#" + a.id;
  const filmLink = (id, title) => btn(esc(title), "film", id, "link");
  return { esc, btn, form, field, select, table, stats, panel, details, money, person, dealLabel, filmLink, filters: {} };
}

test("Lifetime Achievement unlocks at 16 released credits; Hall of Fame unlocks at 20", () => {
  const s = freshStudio();

  for (let i = 1; i <= 15; i++) addReleasedCredit(s, i);
  recordFounderAward(s, {
    film: s.films.find((f) => f.id === 9101),
    show: "Academy Awards",
    category: "Best Picture",
    won: true,
    week: 52,
  });
  recordFounderAward(s, {
    film: s.films.find((f) => f.id === 9101),
    show: "Academy Awards",
    category: "Best Director",
    won: true,
    week: 52,
  });
  recordFounderAward(s, {
    film: s.films.find((f) => f.id === 9102),
    show: "Academy Awards",
    category: "Best Picture",
    won: true,
    week: 104,
  });

  let stats = computeCareerStats(s);
  assert.equal(stats.totalCredits, 15);
  assert.ok(stats.totalWins >= 3 || stats.totalGross >= 2500000 || stats.reputation >= 85);
  checkCareerMilestones(s);
  assert.equal(s.career.lifetimeAchievement, null, "15 credits must not unlock Lifetime Achievement");
  assert.equal(s.career.hallOfFame, null, "15 credits must not unlock Hall of Fame");

  addReleasedCredit(s, 16);
  stats = computeCareerStats(s);
  assert.equal(stats.totalCredits, 16);
  checkCareerMilestones(s);
  assert.ok(s.career.lifetimeAchievement, "16 credits with qualifying wins/gross/reputation must unlock Lifetime Achievement");
  assert.equal(s.career.hallOfFame, null, "16 credits must not unlock Hall of Fame");

  for (let i = 17; i <= 19; i++) addReleasedCredit(s, i);
  recordFounderAward(s, {
    film: s.films.find((f) => f.id === 9117),
    show: "Academy Awards",
    category: "Best Director",
    won: true,
    week: 156,
  });
  recordFounderAward(s, {
    film: s.films.find((f) => f.id === 9118),
    show: "Academy Awards",
    category: "Best Picture",
    won: true,
    week: 208,
  });

  stats = computeCareerStats(s);
  assert.equal(stats.totalCredits, 19);
  assert.ok(
    stats.totalGross >= 4000000 || stats.totalWins >= 5 || (s.career.lifetimeAchievement && stats.reputation >= 88),
    "Hall of Fame secondary criteria should already be met at 19 credits",
  );
  checkCareerMilestones(s);
  assert.ok(s.career.lifetimeAchievement, "Lifetime Achievement remains conferred at 19 credits");
  assert.equal(s.career.hallOfFame, null, "19 credits must not unlock Hall of Fame");

  addReleasedCredit(s, 20);
  stats = computeCareerStats(s);
  assert.equal(stats.totalCredits, 20);
  checkCareerMilestones(s);
  assert.ok(s.career.hallOfFame, "20 credits with qualifying gross/wins/LA+reputation must unlock Hall of Fame");
});

test("Already-earned Lifetime Achievement and Hall of Fame stay on existing saves below the new thresholds", () => {
  const s = freshStudio();
  for (let i = 1; i <= 8; i++) addReleasedCredit(s, i);
  s.career.lifetimeAchievement = {
    week: 40,
    year: 2026,
    citation: "Honored for enduring creative excellence and box office impact.",
  };
  s.career.hallOfFame = {
    week: 48,
    year: 2026,
    citation: "Inducted into the Cinema Hall of Fame.",
  };
  s.career.milestones.push(
    { id: "lifetime_achievement", label: "Lifetime Achievement Award", detail: "Conferred the Academy Lifetime Achievement Award.", week: 40 },
    { id: "hall_of_fame", label: "Hall of Fame Inductee", detail: "Inducted into the Cinema Hall of Fame.", week: 48 },
  );

  checkCareerMilestones(s);
  assert.equal(computeCareerStats(s).totalCredits, 8);
  assert.ok(s.career.lifetimeAchievement, "Saved Lifetime Achievement must remain conferred");
  assert.ok(s.career.hallOfFame, "Saved Hall of Fame induction must remain conferred");
  assert.equal(s.career.lifetimeAchievement.week, 40);
  assert.equal(s.career.hallOfFame.week, 48);
});

test("Awards panel copy uses the 16-credit Lifetime Achievement and 20-credit Hall of Fame thresholds", () => {
  const s = freshStudio();
  const html = personalCareerPanel(s, { careerSubTab: "awards" }, makeStubHelpers());
  assert.match(html, /\/16 credits/);
  assert.match(html, /\/20 credits/);
  assert.doesNotMatch(html, /\/8 credits/);
  assert.doesNotMatch(html, /\/10 credits/);
});

test("NPC career honors use the same 16-credit and 20-credit thresholds", () => {
  const s = freshStudio();
  const person = {
    id: 77,
    name: "Simulated Honor Talent",
    role: "Director",
    roles: ["Director"],
    awards: [
      { film: 1, win: true, show: "Academy Awards", category: "Best Director", week: 20 },
      { film: 2, win: true, show: "Academy Awards", category: "Best Director", week: 40 },
      { film: 3, win: true, show: "Academy Awards", category: "Best Director", week: 60 },
      { film: 4, win: true, show: "Academy Awards", category: "Best Director", week: 80 },
      { film: 5, win: true, show: "Academy Awards", category: "Best Director", week: 100 },
    ],
  };
  s.people.push(person);

  const addNpcFilm = (i) => {
    s.competition.push({
      id: i,
      title: "NPC Picture " + i,
      done: true,
      stage: "Library",
      year: 2026,
      week: 10 + i,
      release: 10 + i,
      crew: [0, person.id],
      director: person.id,
      dom: 500000,
      int: 400000,
      power: 7000,
      critics: 86,
    });
  };

  for (let i = 1; i <= 15; i++) addNpcFilm(i);
  let career = computePersonCareer(s, person);
  assert.equal(career.totalCredits, 15);
  assert.equal(career.lifetimeAchievement, false, "NPC with 15 credits must not receive Lifetime Achievement");
  assert.equal(career.hallOfFame, false, "NPC with 15 credits must not receive Hall of Fame");

  addNpcFilm(16);
  career = computePersonCareer(s, person);
  assert.equal(career.totalCredits, 16);
  assert.equal(career.lifetimeAchievement, true, "NPC with 16 qualifying credits must receive Lifetime Achievement");
  assert.equal(career.hallOfFame, false, "NPC with 16 credits must not receive Hall of Fame");

  for (let i = 17; i <= 19; i++) addNpcFilm(i);
  career = computePersonCareer(s, person);
  assert.equal(career.totalCredits, 19);
  assert.equal(career.hallOfFame, false, "NPC with 19 credits must not receive Hall of Fame");

  addNpcFilm(20);
  career = computePersonCareer(s, person);
  assert.equal(career.totalCredits, 20);
  assert.equal(career.hallOfFame, true, "NPC with 20 qualifying credits must receive Hall of Fame");
});
