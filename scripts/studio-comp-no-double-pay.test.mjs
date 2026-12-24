import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  initCareer,
  settleFounderFilmCareer,
  recordShowCredit,
  computeCareerStats,
  founderFilmography,
  CREATIVE_ROLES,
} from "../work/studio-empire/career.js";
import { settlePresidentFilmComp, settlePresidentShowComp, compensationSummary } from "../work/studio-empire/president-comp.js";

const fresh = () =>
  create({ studio: "Novux Studios", producer: "Austin Buhl", year: 2016, level: 1, startPreset: "accelerator", mode: "Sandbox" }, 11);

function libraryFilm(s, id, roles) {
  const f = {
    id,
    title: "Southern Empire",
    genre: "Drama",
    stage: "Library",
    release: 10,
    actualRelease: 10,
    dom: 60000,
    int: 42000,
    cost: 20000,
    revenue: 60000,
    quality: 84,
    critics: 85,
    audienceScore: 86,
    brands: [],
    company: null,
  };
  s.films.push(f);
  f.founderRoles = roles;
  s.week = 20;
  return f;
}

const creativeCharges = (s) => s.ledger.filter((x) => /President (creative fee|backend participation)/.test(x[1]));
const roleEarnings = (s) => {
  const by = computeCareerStats(s).byRole;
  return Object.fromEntries(CREATIVE_ROLES.map((r) => [r, by[r].earnings]));
};

test("Film settlement pays only configured creative fees + backend, charged to the studio once", () => {
  let s = fresh();
  s = command(s, "setPresidentCreativePay", { feeProducer: 60, feeWriter: 40, feeDirector: 40, backendPct: 5 });
  const f = libraryFilm(s, 501, ["Producer", "Writer", "Director"]);
  const c = initCareer(s);
  const backend = Math.round(((f.revenue - f.cost) * 5) / 100);
  const expected = 60 + 40 + 40 + backend;
  const cashBefore = s.cash;
  const wealthBefore = c.personalWealth;

  // Same order the engine uses when a film closes into the Library.
  settleFounderFilmCareer(s, f);
  settlePresidentFilmComp(s, f);
  settleFounderFilmCareer(s, f);
  settlePresidentFilmComp(s, f);

  assert.equal(c.creditedFilms[f.id], s.week, "Career credit recorded");
  assert.equal(cashBefore - s.cash, expected, "Studio charged configured fees + backend exactly once");
  assert.equal(c.personalWealth - wealthBefore, expected, "Personal cash receives configured pay exactly once");
  assert.equal(creativeCharges(s).length, 4, "Three fees + one backend charge");
  assert.equal(c.earningsLog.length, 0, "No legacy hardcoded payout rows written");

  const cs = compensationSummary(s);
  assert.equal(cs.lifetime.producing + cs.lifetime.writing + cs.lifetime.directing + cs.lifetime.backend, expected);
  const film = founderFilmography(s, "All").find((x) => x.id === f.id);
  assert.equal(film.earnings, expected, "Personal Filmography shows configured pay only");

  const re = roleEarnings(s);
  assert.equal(re.Producer + re.Writer + re.Director, expected, "Creative Disciplines reconcile to the film total");
  const share = Math.floor(backend / 3);
  const rem = backend - share * 3;
  assert.equal(re.Producer, 60 + share + (rem > 0 ? 1 : 0));
  assert.equal(re.Writer, 40 + share + (rem > 1 ? 1 : 0));
  assert.equal(re.Director, 40 + share);
});

test("Film settlement with $0 configured creative pay pays nothing", () => {
  const s = fresh();
  const f = libraryFilm(s, 502, ["Producer", "Writer", "Director"]);
  const c = initCareer(s);
  const cashBefore = s.cash;
  settleFounderFilmCareer(s, f);
  settlePresidentFilmComp(s, f);
  assert.equal(s.cash, cashBefore);
  assert.equal(c.personalWealth, 0);
  assert.equal(computeCareerStats(s).personalCash, 0);
  assert.equal(founderFilmography(s, "All").find((x) => x.id === f.id).earnings, 0);
});

test("Multi-role backend split keeps rounding remainder and sums exactly", () => {
  let s = fresh();
  s = command(s, "setPresidentCreativePay", { backendPct: 1 });
  const f = libraryFilm(s, 503, ["Producer", "Writer", "Director"]);
  f.revenue = f.cost + 1001; // 1% backend = 10 (not divisible by 3)? ensure remainder path
  settleFounderFilmCareer(s, f);
  settlePresidentFilmComp(s, f);
  const backend = compensationSummary(s).lifetime.backend;
  assert.ok(backend > 0);
  const re = roleEarnings(s);
  assert.equal(re.Producer + re.Writer + re.Director, backend);
  assert.ok(Math.max(re.Producer, re.Writer, re.Director) - Math.min(re.Producer, re.Writer, re.Director) <= 1);
});

function tvSeason(s, roles) {
  const show = { id: "tv_1", title: "Empire Nights", seasons: [] };
  const season = { seasonNumber: 1, founderRoles: roles, revenue: 30000, cost: 10000, quality: 80 };
  show.seasons.push(season);
  s.tv = { ...(s.tv || {}), series: [show] };
  return { show, season };
}

// Mirrors tv.js stepSeasonAiring completion.
function completeSeason(s, show, season) {
  recordShowCredit(s, {
    id: show.id + "_s" + season.seasonNumber,
    title: show.title + " (S" + season.seasonNumber + ")",
    roles: season.founderRoles,
    quality: season.quality,
    gross: Math.round(season.revenue),
    year: 2016,
    compProjectId: "show-" + show.id + "-s" + season.seasonNumber,
  });
  settlePresidentShowComp(s, show, season);
}

test("TV season settlement pays only configured creative fees + backend once", () => {
  let s = fresh();
  s = command(s, "setPresidentCreativePay", { feeShowrunner: 50, feeExecutiveProducer: 30, backendPct: 5 });
  const { show, season } = tvSeason(s, ["Showrunner", "Executive Producer"]);
  const c = initCareer(s);
  const backend = Math.round(((season.revenue - season.cost) * 5) / 100);
  const expected = 50 + 30 + backend;
  const cashBefore = s.cash;

  completeSeason(s, show, season);
  settlePresidentShowComp(s, show, season);

  assert.equal(c.showCredits.length, 1);
  assert.equal(cashBefore - s.cash, expected, "Studio charged TV creative pay once");
  assert.equal(c.personalWealth, expected, "Personal cash receives TV creative pay once");
  assert.equal(c.earningsLog.length, 0, "No legacy show-credit payout");
  const row = founderFilmography(s, "All").find((x) => x.kind === "Series" && x.title === "Empire Nights (S1)");
  assert.equal(row.earnings, expected, "Personal Filmography shows TV season pay");
  const re = roleEarnings(s);
  assert.equal(re.Showrunner + re["Executive Producer"], expected, "Disciplines reconcile TV pay");
});

test("TV season with $0 configured pay and manually logged credits pay nothing", () => {
  const s = fresh();
  const { show, season } = tvSeason(s, ["Showrunner"]);
  const c = initCareer(s);
  completeSeason(s, show, season);
  recordShowCredit(s, { title: "Manual Series", roles: ["Showrunner"], gross: 5000, earnings: 350 });
  assert.equal(c.personalWealth, 0);
  assert.equal(c.earningsLog.length, 0);
});

test("Older saves with legacy earningsLog rows still load and render", () => {
  let s = fresh();
  const f = libraryFilm(s, 504, ["Producer", "Director"]);
  const c = initCareer(s);
  c.creditedFilms[f.id] = 18;
  c.personalWealth = 1500;
  c.earningsLog.push(
    { week: 18, role: "Producer", amount: 900, source: "Southern Empire · Producer", filmId: f.id },
    { week: 18, role: "Director", amount: 600, source: "Southern Empire · Director", filmId: f.id },
  );
  c.showCredits.push({ id: "show-1", title: "Old Series (S1)", year: 2016, week: 18, roles: ["Showrunner"], gross: 1000, quality: 70, earnings: 350 });
  s = migrate(JSON.parse(JSON.stringify(s)));
  const stats = computeCareerStats(s);
  assert.equal(stats.personalCash, 1500);
  assert.equal(stats.byRole.Producer.earnings, 900);
  assert.equal(stats.byRole.Director.earnings, 600);
  assert.equal(founderFilmography(s, "All").find((x) => x.id === f.id).earnings, 1500);
  const cs = compensationSummary(s);
  assert.equal(cs.lifetime.producing + cs.lifetime.directing, 1500);
});
