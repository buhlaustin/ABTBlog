import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate, festivals } from "../work/studio-empire/calendar.js";
import { money } from "../work/studio-empire/currency.js";
import { screens } from "../work/studio-empire/industry-ui.js";
import { initCareer, founderFilmography } from "../work/studio-empire/career.js";
import { personalCareerPanel } from "../work/studio-empire/phase4a-ui.js";
import {
  linkedPlayerFilm,
  soldIndieBuyerRelease,
} from "../work/studio-empire/indie-auction.js";
import {
  releaseCalendarHtml,
  weeklyBoxOfficeHtml,
} from "../work/studio-empire/charts-ui.js";
import { soldIndieFilmDetailHtml } from "../work/studio-empire/film-detail-ui.js";
import { visualReleaseCalendarPanel } from "../work/studio-empire/corporate-ui.js";

const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (label, action, id = "", cls = "") =>
  `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`;
const filmLink = (f) => btn(esc(f.title) + (f.manual ? " †" : ""), "film", f.id, "link");
const table = (cols, rows) =>
  "<table><thead><tr>" +
  cols
    .split("|")
    .map((c) => "<th>" + c + "</th>")
    .join("") +
  "</tr></thead><tbody>" +
  rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
  "</tbody></table>";
const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
const helpers = {
  esc,
  btn,
  filmLink,
  table,
  panel,
  money,
  person: (id) => "Person " + id,
  stats: () => "",
  form: (a, b, label, id) => `<form data-action="${a}" data-id="${id}">${b}<button>${label}</button></form>`,
  field: () => "",
  select: () => "",
  go: (i, l) => `<button data-page="${i}">${l ?? ""}</button>`,
};

function indieStudio(opts = {}, seed = 2026) {
  const s = migrate(
    create(
      {
        studio: "Harbor Indie",
        producer: "Rae Cole",
        year: 2026,
        cash: 250000,
        level: 1,
        startPreset: "indie",
        ...opts,
      },
      seed,
    ),
  );
  s.cash = Math.max(s.cash, 250000);
  s.rules = { ...(s.rules || {}), festivals: true };
  initCareer(s);
  return s;
}

function firstFilm(s, extra = {}) {
  const film = {
    id: ++s.seq,
    title: extra.title || "Night Harbor",
    genre: extra.genre || "Drama",
    stage: "Marketing",
    budget: extra.budget ?? 1800,
    quality: extra.quality ?? 88,
    script: 80,
    series: false,
    founderRoles: extra.roles || ["Producer", "Director", "Writer"],
    writer: "PLAYER",
    cast: ["PLAYER", s.people.find((p) => p.role === "Actor")?.id].filter((x) => x != null),
    reviews: [],
    history: ["Festival premiere"],
    contracts: [],
    weekly: [],
    cost: 1800,
    revenue: 0,
    dom: 0,
    int: 0,
    buzz: 10,
    brands: [],
    ...extra,
  };
  s.films.push(film);
  return film;
}

function submitBeforeSundance(s, film) {
  const fest = festivals.findIndex((row) => row[0] === "Sundance Film Festival");
  assert.ok(fest >= 0);
  return command(s, "submit", { id: film.id, fest });
}

function runSundance(s) {
  const target = s.week + ((3 - (s.week % 52) + 52) % 52 || 52);
  return command(s, "advance", { weeks: Math.max(1, target - s.week) });
}

function sellFilm(seed, title, deal = "upfront") {
  let s = indieStudio({}, seed);
  const film = firstFilm(s, { title, quality: 88, override: { prize: true } });
  s = submitBeforeSundance(s, film);
  s = runSundance(s);
  const open = s.films.find((f) => f.id === film.id);
  const bid = open.indieAuction.bids[0];
  s = command(s, "indieAuctionAccept", { id: film.id, company: bid.company, deal });
  return { s, film: s.films.find((f) => f.id === film.id), bid };
}

function filmLinkPattern(film) {
  return new RegExp(
    'data-action="film" data-id="' + film.id + '"[^>]*>' + film.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
  );
}

test("linkedPlayerFilm maps a buyer Indie Auction release back to the sold player film", () => {
  const { s, film } = sellFilm(91, "Copper Line");
  const buyerFilm = soldIndieBuyerRelease(s, film);
  assert.ok(buyerFilm, "buyer release is scheduled");
  assert.equal(buyerFilm.company, film.indieSale.company);
  assert.equal(linkedPlayerFilm(s, buyerFilm)?.id, film.id);
  assert.equal(linkedPlayerFilm(s, film)?.id, film.id);
  const rival = (s.competition || []).find((x) => x.indieAuctionFilmId == null);
  if (rival) assert.equal(linkedPlayerFilm(s, rival), null);
});

test("sold Indie Auction films stay clickable on the Release Calendar and Box Office", () => {
  let { s, film, bid } = sellFilm(77, "Paper Boats");
  const buyerFilm = soldIndieBuyerRelease(s, film);
  assert.ok(buyerFilm.release > s.week);

  const calendarHtml = releaseCalendarHtml(s, null, helpers);
  assert.match(calendarHtml, filmLinkPattern(film));
  assert.match(calendarHtml, new RegExp(bid.studio.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(
    calendarHtml,
    new RegExp("<td>" + film.title + "</td>"),
    "calendar title is a film link, not plain text",
  );

  const visual = visualReleaseCalendarPanel(
    s,
    helpers,
    (s.year || 2026) + Math.floor(buyerFilm.release / 52),
    {},
  );
  assert.match(visual, filmLinkPattern(film));

  let guard = 0;
  while (guard < 40) {
    const live = soldIndieBuyerRelease(s, film);
    if (live?.weekly?.length) break;
    s = command(s, "advance", { weeks: 1 });
    guard++;
  }
  film = s.films.find((f) => f.id === film.id);
  const live = soldIndieBuyerRelease(s, film);
  assert.ok(live?.weekly?.length, "buying studio opened the film");

  const boxOfficeHtml = weeklyBoxOfficeHtml(s, null, helpers);
  assert.match(boxOfficeHtml, filmLinkPattern(film));
  assert.doesNotMatch(
    boxOfficeHtml,
    new RegExp("<td>" + film.title + "</td>"),
    "box office title is a film link, not plain text",
  );
});

test("sold Indie Auction films stay clickable in the auction list, awards, and filmography", () => {
  let { s, film, bid } = sellFilm(123, "Low Tide Letters", "royalty");
  const auctionHtml = screens(s, { ...helpers, festSubTab: "auction" }).views[3]();
  assert.match(auctionHtml, /Sold films/);
  assert.match(auctionHtml, filmLinkPattern(film));
  assert.match(auctionHtml, new RegExp(bid.studio.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  let guard = 0;
  while (guard < 40) {
    const live = soldIndieBuyerRelease(s, film);
    if (live?.weekly?.length) break;
    s = command(s, "advance", { weeks: 1 });
    guard++;
  }
  film = s.films.find((f) => f.id === film.id);

  const filmography = founderFilmography(s, { role: "All", includeUnreleased: true }).find((x) => x.id === film.id);
  assert.equal(filmography.soldTo, bid.studio);
  const careerHtml = personalCareerPanel(s, { careerSubTab: "filmography", careerFilmStatus: "All" }, helpers);
  assert.match(careerHtml, filmLinkPattern(film));
});

test("sold Indie Auction film detail shows the buyer deal, synced gross, and festival credit without studio-owner actions", () => {
  let { s, film, bid } = sellFilm(91, "Copper Line", "royalty");
  let html = soldIndieFilmDetailHtml(s, film, helpers, { tab: "overview" });
  assert.match(html, /Copper Line/);
  assert.match(html, /Sold/);
  assert.match(html, /Indie Auction sale/);
  assert.match(html, new RegExp(bid.studio.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(html, /Full film rights/);
  assert.match(html, /royalty/);
  assert.match(html, /Sundance Film Festival/);
  assert.match(html, /Festival honors/);
  assert.doesNotMatch(html, /Book release/);
  assert.doesNotMatch(html, /Submit for awards/);
  assert.doesNotMatch(html, /Open marketing campaign/);
  assert.doesNotMatch(html, /License for one year/);
  assert.doesNotMatch(html, /Save release plan/);
  assert.doesNotMatch(html, /Move booking/);

  for (const tab of ["creative", "production", "marketing", "distribution", "financial"]) {
    const tabHtml = soldIndieFilmDetailHtml(s, film, helpers, { tab });
    assert.doesNotMatch(tabHtml, /Book release/);
    assert.doesNotMatch(tabHtml, /Submit for awards/);
    assert.doesNotMatch(tabHtml, /Publish · \$30K/);
  }

  let guard = 0;
  while (guard < 40) {
    const live = soldIndieBuyerRelease(s, film);
    if (live?.weekly?.length) break;
    s = command(s, "advance", { weeks: 1 });
    guard++;
  }
  film = s.films.find((f) => f.id === film.id);
  const live = soldIndieBuyerRelease(s, film);
  html = soldIndieFilmDetailHtml(s, film, helpers, { tab: "financial" });
  assert.match(html, /Buyer box office/);
  assert.ok((film.dom || 0) + (film.int || 0) > 0 || (live.dom || 0) + (live.int || 0) > 0);
  assert.match(html, /Worldwide/);
  assert.doesNotMatch(html, /Book release/);
});
