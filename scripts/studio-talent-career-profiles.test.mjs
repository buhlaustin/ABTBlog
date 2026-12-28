import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, free, freeForFilm, quote } from "../work/studio-empire/engine.js";
import {
  hasRole,
  personRoles,
  roleSkill,
  roleAskingFee,
  computePersonCareer,
  setPersonMultiRoles,
} from "../work/studio-empire/talent.js";
import {
  careerLeaderboard,
  computeCareerStats,
  founderFilmography,
  setFounderRoles,
  settleFounderFilmCareer,
  syncCareerTimeline,
} from "../work/studio-empire/career.js";
import { renderTalentProfile, TALENT_PROFILE_TABS } from "../work/studio-empire/talent-profile-ui.js";
import { personalCareerPanel, PERSONAL_CAREER_TABS } from "../work/studio-empire/phase4a-ui.js";
import { office } from "../work/studio-empire/empire-ui.js";
import { money } from "../work/studio-empire/currency.js";
import { migrate } from "../work/studio-empire/calendar.js";

function makeStubHelpers() {
  const esc = (x) => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const btn = (label, action, id = "", cls = "") => '<button data-action="' + action + '" data-id="' + id + '" class="' + cls + '">' + label + "</button>";
  const form = (action, html, label, id = "") => '<form data-action="' + action + '" data-id="' + id + '">' + html + "<button>" + label + "</button></form>";
  const field = (label, key, value = "") => '<label>' + label + '<input name="' + key + '" value="' + esc(value) + '"></label>';
  const select = (label, key, opts, v) =>
    "<label>" + label + '<select name="' + key + '">' +
    opts.map((o) => {
      const [id, t] = Array.isArray(o) ? o : [o, o];
      return '<option value="' + esc(id) + '"' + (id === v ? " selected" : "") + ">" + esc(t) + "</option>";
    }).join("") +
    "</select></label>";
  const table = (cols, rows) =>
    "<table><thead><tr>" + cols.split("|").map((c) => "<th>" + c + "</th>").join("") + "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</tbody></table>";
  const stats = (items) => '<div class="stats">' + items.map(([k, v]) => "<div><span>" + k + "</span><strong>" + v + "</strong></div>").join("") + "</div>";
  const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
  const details = (sum, body) => "<details><summary>" + sum + "</summary>" + body + "</details>";
  const person = (id) => btn("Person#" + id, "openPerson", id, "link");
  const dealLabel = (a) => "Deal#" + a.id;
  const filmLink = (id, title) => btn(esc(title), "film", id, "link");
  return { esc, btn, form, field, select, table, stats, panel, details, money, person, dealLabel, filmLink, filters: {} };
}

test("Multi-role NPC talent: single identity, historically grounded roles, independent roleSkills & fees", () => {
  const s2026 = create({ studio: "Apex Pictures", producer: "Alex Mercer", year: 2026, cash: 50000, level: 1 }, 42);
  const s2016 = create({ studio: "Apex Pictures", producer: "Alex Mercer", year: 2016, cash: 50000, level: 1 }, 42);

  // One person, one identity (no duplicates in s.people)
  const names = s2026.people.map((p) => p.name);
  assert.equal(new Set(names).size, names.length, "s.people must have zero duplicate names");

  const nolan = s2026.people.find((p) => p.name === "Christopher Nolan");
  const affleck = s2026.people.find((p) => p.name === "Ben Affleck");
  const rdj = s2026.people.find((p) => p.name === "Robert Downey Jr.");
  const gunn = s2026.people.find((p) => p.name === "James Gunn");
  const robbie = s2026.people.find((p) => p.name === "Margot Robbie");
  const sorkin2026 = s2026.people.find((p) => p.name === "Aaron Sorkin");
  const sorkin2016 = s2016.people.find((p) => p.name === "Aaron Sorkin");
  const peele2016 = s2016.people.find((p) => p.name === "Jordan Peele");
  const peele2026 = s2026.people.find((p) => p.name === "Jordan Peele");

  assert.deepEqual(personRoles(nolan, s2026), ["Director", "Writer", "Producer"]);
  assert.ok(hasRole(affleck, "Actor", s2026) && hasRole(affleck, "Director", s2026) && hasRole(affleck, "Writer", s2026) && hasRole(affleck, "Producer", s2026));
  assert.ok(hasRole(rdj, "Actor", s2026) && hasRole(rdj, "Producer", s2026));
  assert.equal(hasRole(rdj, "Writer", s2026), false, "RDJ must NOT have arbitrary Writer eligibility");
  assert.equal(hasRole(rdj, "Director", s2026), false, "RDJ must NOT have arbitrary Director eligibility");
  assert.ok(hasRole(gunn, "Director", s2026) && hasRole(gunn, "Writer", s2026) && hasRole(gunn, "Producer", s2026));
  assert.ok(hasRole(robbie, "Actor", s2026) && hasRole(robbie, "Producer", s2026));

  // Independent per-role skills & asking fees
  assert.notEqual(roleSkill(affleck, "Actor"), roleSkill(affleck, "Director"));
  assert.notEqual(roleAskingFee(nolan, "Director"), roleAskingFee(nolan, "Writer"));

  // Start-year historical grounding
  assert.equal(hasRole(sorkin2016, "Director", s2016), false, "Aaron Sorkin was not yet a Director in 2016");
  assert.equal(hasRole(sorkin2026, "Director", s2026), true, "Aaron Sorkin is an eligible Director by 2026");
  assert.equal(hasRole(peele2016, "Director", s2016), true, "Primary role preserved for roster integrity");
  assert.ok(hasRole(peele2026, "Writer", s2026) && hasRole(peele2026, "Producer", s2026));
});

test("Multi-role NPC: same-film multi-role assignment works while cross-film availability stays shared", () => {
  let s = create({ studio: "Meridian Films", producer: "Morgan Hale", year: 2026, cash: 500000, level: 1 }, 99);
  s.facilities.soundstages = 2;
  s.facilities.crews = 2;
  const affleck = s.people.find((p) => p.name === "Ben Affleck");
  assert.ok(affleck);

  // Create two films ready for casting
  s = command(s, "buy", { id: s.market[0].id });
  s = command(s, "approve", { id: s.films[0].id });
  const filmA = s.films[0];
  s = command(s, "buy", { id: s.market[0].id });
  s = command(s, "approve", { id: s.films[1].id });
  const filmB = s.films[1];

  // Ben Affleck can direct AND star in Film A simultaneously
  const q = quote(s, { id: filmA.id, director: affleck.id, lead: affleck.id, budget: 10000, weeks: 6 });
  assert.equal(q.cast.length, 2);
  assert.equal(q.cast[0].id, affleck.id);
  assert.equal(q.cast[1].id, affleck.id);

  s = command(s, "shoot", { id: filmA.id, director: affleck.id, lead: affleck.id, budget: 10000, weeks: 6 });
  const updatedAffleck = s.people[affleck.id];
  assert.equal(updatedAffleck.job, filmA.id);
  assert.equal(free(s, updatedAffleck), false, "Affleck is booked across all roles while filming Film A");
  assert.equal(freeForFilm(s, updatedAffleck, filmA.id), true, "Affleck remains eligible for Film A");
  assert.equal(freeForFilm(s, updatedAffleck, filmB.id), false, "Affleck is blocked from overlapping Film B");

  // Attempting to book Affleck on Film B must fail
  assert.throws(
    () => command(s, "shoot", { id: filmB.id, director: affleck.id, lead: s.people.find((p) => p.role === "Actor" && p.id !== affleck.id && free(s, p)).id, budget: 10000, weeks: 6 }),
    /already booked/i,
  );
});

test("5-Tab NPC Talent Profile renders all 5 tabs cleanly and strictly date-filters 2016 filmography", () => {
  const s2016 = create({ studio: "Northstar", producer: "Jordan Ellis", year: 2016, cash: 50000, level: 1 }, 11);
  const rdj = s2016.people.find((p) => p.name === "Robert Downey Jr.");
  const h = makeStubHelpers();

  const career2016 = computePersonCareer(s2016, rdj);
  assert.ok(career2016.historicalEntries.some((e) => e.title === "Iron Man"), "2008 Iron Man must appear in 2016 start");
  assert.ok(career2016.historicalEntries.some((e) => e.title === "Captain America: Civil War"), "May 2016 Civil War appears in 2016 start");
  assert.equal(career2016.historicalEntries.some((e) => e.title === "Avengers: Endgame"), false, "2019 Endgame MUST NOT leak into 2016 start");
  assert.equal(career2016.historicalEntries.some((e) => e.title === "Oppenheimer"), false, "2023 Oppenheimer MUST NOT leak into 2016 start");

  // Advancing 4 years in a 2016 save must NEVER impose future real-world Endgame
  s2016.week = 52 * 4;
  const careerAfter4Yrs = computePersonCareer(s2016, rdj);
  assert.equal(careerAfter4Yrs.historicalEntries.some((e) => e.title === "Avengers: Endgame"), false, "Alternate history must never impose future real-world films");

  for (const [tabId] of TALENT_PROFILE_TABS) {
    const html = renderTalentProfile(s2016, rdj, { talentTab: tabId, talentFilmSource: "All", talentFilmRole: "All" }, h);
    assert.ok(html.includes("Robert Downey Jr."), "Profile renders name on tab " + tabId);
    assert.equal(html.includes("Active · </"), false, "No dangling Active · separator on tab " + tabId);
    assert.equal(html.includes("Avengers: Endgame"), false, "No future film leakage on tab " + tabId);
  }
});

test("Sandbox Mode supports customizing any talent's eligible roles and independent per-role skills", () => {
  const s = create({ studio: "Sandbox Lab", producer: "Casey Park", year: 2026, cash: 500000, level: 1, mode: "Sandbox" }, 7);
  const rdj = s.people.find((p) => p.name === "Robert Downey Jr.");
  assert.equal(hasRole(rdj, "Director", s), false);

  setPersonMultiRoles(s, rdj, { roles: ["Actor", "Producer", "Director"], roleSkills: { Actor: 95, Producer: 80, Director: 77 } });
  assert.equal(hasRole(rdj, "Director", s), true);
  assert.equal(roleSkill(rdj, "Director"), 77);
  assert.equal(roleSkill(rdj, "Actor"), 95);

  // Career mode rejects customization
  const careerState = create({ studio: "Career Co", producer: "Casey Park", year: 2026, cash: 50000, level: 1 }, 7);
  const careerRdj = careerState.people.find((p) => p.name === "Robert Downey Jr.");
  assert.throws(() => setPersonMultiRoles(careerState, careerRdj, { roles: ["Actor", "Director"] }), /Sandbox Mode/i);
});

test("2016 vs 2026 Historical Career Leaderboard accuracy: zero future timeline leakage", () => {
  const s2016 = create({ studio: "Timeline Co", producer: "Taylor Brooks", year: 2016, cash: 50000, level: 1 }, 5);
  const s2026 = create({ studio: "Timeline Co", producer: "Taylor Brooks", year: 2026, cash: 50000, level: 1 }, 5);
  const sFict = create({ studio: "Fictional Co", producer: "Taylor Brooks", year: 2026, cash: 50000, level: 1, timeline: "fictional" }, 5);

  const lb2016 = careerLeaderboard(s2016, "All", "totalGross");
  const lb2026 = careerLeaderboard(s2026, "All", "totalGross");
  const lbFict = careerLeaderboard(sFict, "All", "totalGross");

  const feige16 = lb2016.find((r) => r.name === "Kevin Feige");
  const peele16 = lb2016.find((r) => r.name === "Jordan Peele");
  const gerwig16 = lb2016.find((r) => r.name === "Greta Gerwig");
  const nolan16 = lb2016.find((r) => r.name === "Christopher Nolan");

  assert.ok(feige16 && feige16.totalGross < 15000000 && feige16.credits <= 14, "2016 Kevin Feige must NOT have $30.5B / 34 credits");
  assert.ok(peele16 && peele16.totalGross < 100000 && peele16.wins === 0, "2016 Jordan Peele must NOT have $1.12B or Get Out Oscar win");
  assert.ok(gerwig16 && gerwig16.totalGross < 100000 && gerwig16.nominations === 0, "2016 Greta Gerwig must NOT have $1.95B or post-2016 Oscar nods");
  assert.ok(nolan16 && nolan16.wins === 0 && nolan16.nominations === 3 && nolan16.credits === 9, "2016 Christopher Nolan must NOT have Oppenheimer 2 wins / 8 nods");

  const feige26 = lb2026.find((r) => r.name === "Kevin Feige");
  const peele26 = lb2026.find((r) => r.name === "Jordan Peele");
  const gerwig26 = lb2026.find((r) => r.name === "Greta Gerwig");
  const nolan26 = lb2026.find((r) => r.name === "Christopher Nolan");

  assert.ok(feige26.totalGross > 25000000, "2026 Kevin Feige includes full post-2016 MCU gross");
  assert.ok(peele26.totalGross > 800000 && peele26.wins >= 1, "2026 Jordan Peele includes Get Out / Us / Nope");
  assert.ok(gerwig26.totalGross > 1500000 && gerwig26.nominations >= 4, "2026 Greta Gerwig includes Barbie / Lady Bird / Little Women");
  assert.ok(nolan26.wins === 2 && nolan26.nominations === 8, "2026 Christopher Nolan includes Oppenheimer wins & nods");

  // Fictional timeline excludes historical legends
  assert.equal(lbFict.some((r) => r.name === "Kevin Feige"), false);
});

test("6-Tab Founder Personal Career: $0 empty state, multi-role gross deduplication, strict wealth separation, persistent timeline", () => {
  const s = create({ studio: "Indie House", producer: "Samira Vance", year: 2026, cash: 0, level: 1 }, 12);
  const h = makeStubHelpers();

  // $0 founder empty state
  const emptyStats = computeCareerStats(s);
  assert.equal(emptyStats.totalCredits, 0);
  assert.equal(emptyStats.personalCash, 0);
  assert.equal(emptyStats.companyCash, 0);
  assert.equal(emptyStats.careerStage.label, "Emerging Founder");
  assert.equal(emptyStats.timeline.length, 1, "Only founding milestone exists at week 0");

  // Render all 6 sub-tabs cleanly
  for (const [subId] of PERSONAL_CAREER_TABS) {
    const html = personalCareerPanel(s, { careerSubTab: subId }, h);
    assert.ok(html.includes("Samira Vance"), "Personal Career renders founder name on sub-tab " + subId);
  }

  // Multi-role credit on ONE film: must NOT multiply aggregate career box office!
  const fakeFilm = {
    id: 901,
    title: "Midnight Signal",
    stage: "Library",
    genre: "Thriller",
    release: 10,
    actualRelease: 10,
    dom: 120000,
    int: 180000,
    revenue: 150000,
    cost: 40000,
    quality: 86,
    critics: 88,
    audienceScore: 84,
    company: null,
  };
  s.week = 20;
  s.cash = 110000;
  s.films.push(fakeFilm);
  fakeFilm.founderRoles = ["Writer", "Director", "Producer"];
  settleFounderFilmCareer(s, fakeFilm);

  const st = computeCareerStats(s);
  assert.equal(st.totalCredits, 1, "Multi-role film counts as 1 released production");
  assert.equal(st.totalGross, 300000, "Multi-role film WW gross counted ONCE (not 3x = 900,000!)");
  assert.equal(st.byRole.Writer.totalGross, 300000);
  assert.equal(st.byRole.Director.totalGross, 300000);
  assert.equal(st.byRole.Producer.totalGross, 300000);

  // Strict accounting separation
  assert.notEqual(st.personalCash, st.companyCash, "Personal cash is strictly separate from studio treasury");
  assert.equal(st.estimatedNetWorth, st.personalCash + st.unrealizedEquityValue - (st.personalDebt || 0) + (st.ownerLoanReceivable || 0), "Estimated net worth = personal cash + unrealized equity − personal debt");

  // Timeline persistence across save/load with zero duplicates
  const countBefore = st.timeline.length;
  const reloaded = migrate(JSON.parse(JSON.stringify(s)));
  const timelineAfter = syncCareerTimeline(reloaded);
  assert.equal(timelineAfter.length, countBefore, "Timeline persists across save/load with zero duplicates");
});

test("UI Placement: President Compensation & Sandbox Talents moved to Founder tab; removed from Company -> Executives & dropdown", () => {
  const s = create({ studio: "Clean Corp", producer: "Dana Sterling", year: 2026, cash: 50000, level: 1, mode: "Sandbox" }, 19);
  const h = makeStubHelpers();
  const suite = office(s, h);

  const execHtml = suite.views[2]();
  assert.equal(execHtml.includes("President Executive Compensation"), false, "Company -> Executives must NOT render President Executive Compensation");
  assert.equal(execHtml.includes("Sandbox · Edit President Talents"), false, "Company -> Executives must NOT render Sandbox Edit President Talents");
  const execCompHtml = office(s, { ...h, filters: { executivesSubTab: "comp" } }).views[2]();
  assert.equal(execCompHtml.includes('<option value="President"'), false, "Executive Compensation & Equity dropdown must NOT include President");

  const founderSettingsHtml = suite.founderSettings();
  assert.ok(founderSettingsHtml.includes("President Executive Compensation"), "Founder -> Compensation & Talents renders President Executive Compensation");
  assert.ok(founderSettingsHtml.includes("Sandbox · Edit President Talents"), "Founder -> Compensation & Talents renders Sandbox Edit President Talents");
});
