import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { money } from "../work/studio-empire/currency.js";
import {
  FILM_DETAIL_TABS,
  filmDetailHeaderHtml,
  filmDetailTabsHtml,
  filmCreditsHtml,
  filmFinanceKpisHtml,
  filmReleaseMetricsHtml,
  nearbyCompetitionHtml,
  listNearbyReleases,
} from "../work/studio-empire/film-detail-ui.js";

const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const btn = (label, action, id = "", cls = "") =>
  `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`;
const person = (id) => `<button type="button" class="link" data-action="openPerson" data-id="${id}">Person ${id}</button>`;
const filmLink = (f) => btn(esc(f.title), "film", f.id, "link");
const helpers = { esc, btn, person, money, filmLink };

function world() {
  const s = create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 120000, level: 1 },
    2016,
  );
  s.week = 10;
  const writer = s.people.find((p) => p.role === "Writer") || s.people[0];
  const director = s.people.find((p) => p.role === "Director") || s.people[1];
  const lead = s.people.find((p) => p.role === "Actor") || s.people[2];
  const support = s.people.filter((p) => p.role === "Actor")[1] || s.people[3];
  const film = {
    id: ++s.seq,
    title: "Night Harbor",
    genre: "Thriller",
    secondary: "Drama",
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    runtime: 112,
    premise: "A harbor town uncovers a buried secret.",
    stage: "Marketing",
    budget: 4000,
    cost: 4200,
    revenue: 0,
    ads: 500,
    weekly: [],
    history: ["Wrapped photography"],
    contracts: [],
    brands: [],
    deals: [],
    offers: [],
    spots: [],
    writer: writer.id,
    script: 74,
    draftComplete: true,
    producer: null,
    cast: [director.id, lead.id, support.id],
    castMeta: [
      { role: "Lead", character: "Mara" },
      { role: "Supporting", character: "Ellis" },
    ],
    crew: [director.id, writer.id, lead.id, support.id],
    founderRoles: ["Executive Producer"],
    targetWeek: 16,
    estimate: 18000,
    trailerViews: 12,
    socialEngagement: 61,
    advanceTickets: 240,
    dom: 0,
    int: 0,
  };
  s.films.push(film);
  s.competition = [
    { id: 9001, title: "Same Week Rival", genre: "Thriller", company: 0, release: 16, stage: "Scheduled", strategy: "Wide", weekly: [] },
    { id: 9002, title: "Next Week Rival", genre: "Drama", company: 0, release: 17, stage: "Scheduled", strategy: "Wide", weekly: [] },
    { id: 9003, title: "Far Rival", genre: "Comedy", company: 0, release: 30, stage: "Scheduled", strategy: "Wide", weekly: [] },
    { id: 9004, title: "Streamer", genre: "Drama", company: 0, release: 16, stage: "Scheduled", strategy: "Streaming", weekly: [] },
  ];
  if (!s.companies?.[0]) s.companies = [{ label: "Rival House" }];
  return { s, film };
}

test("film detail tabs cover the six dedicated views", () => {
  assert.deepEqual(
    FILM_DETAIL_TABS.map(([, label]) => label),
    ["Overview", "Creative Team", "Production", "Marketing", "Distribution", "Financial Performance"],
  );
  const html = filmDetailTabsHtml("distribution", helpers);
  assert.match(html, /role="tablist"/);
  assert.match(html, /data-action="filmDetailTab"/);
  assert.match(html, /data-id="distribution"[^>]*class="selected"|class="selected"[^>]*data-id="distribution"/);
  for (const [, label] of FILM_DETAIL_TABS) assert.match(html, new RegExp(label));
});

test("film header renders title, status, pills, and logline", () => {
  const { s, film } = world();
  const html = filmDetailHeaderHtml(s, film, helpers);
  assert.match(html, /Night Harbor/);
  assert.match(html, /Marketing/);
  assert.match(html, /Thriller/);
  assert.match(html, /PG-13/);
  assert.match(html, /112 min/);
  assert.match(html, /Adults/);
  assert.match(html, /film-pill-label/);
  assert.match(html, /film-pill-distributor/);
  assert.match(html, /Quartz \(dist\.\)/);
  assert.match(html, /Quartz/);
  assert.match(html, /A harbor town uncovers a buried secret/);
  assert.doesNotMatch(html, /Written by/);
  assert.doesNotMatch(html, /Directed by/);
});

test("credits render as a structured block with role badges", () => {
  const { s, film } = world();
  const html = filmCreditsHtml(s, film, helpers);
  assert.match(html, /<small>Writer<\/small>/);
  assert.match(html, /<small>Director<\/small>/);
  assert.match(html, /<small>Cast \(2\)<\/small>/);
  assert.match(html, /Draft 74\/100/);
  assert.match(html, /film-role-badge/);
  assert.match(html, /Lead/);
  assert.match(html, /Supporting/);
  assert.match(html, /President credits/);
  assert.match(html, /Executive Producer/);
  assert.doesNotMatch(html, /Written by/);
  assert.doesNotMatch(html, /Directed by/);
  assert.doesNotMatch(html, /Cast \(2\):/);
});

test("co-directed films credit both directors", () => {
  const { s, film } = world();
  const co = s.people.find((p) => p.role === "Director" && p.id !== film.cast[0]) || s.people[4];
  film.coDirector = co.id;
  const html = filmCreditsHtml(s, film, helpers);
  const header = filmDetailHeaderHtml(s, film, helpers);
  assert.doesNotMatch(html, /Directed by/);
  assert.match(html, /&amp;/);
  assert.match(header, /Directed by/);
  assert.match(header, new RegExp(co.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("financial and release metrics use card grids", () => {
  const { s, film } = world();
  const finance = filmFinanceKpisHtml(film, helpers);
  const metrics = filmReleaseMetricsHtml(s, film, helpers);
  for (const label of ["Cost", "Studio receipts", "Profit", "Budget"]) {
    assert.match(finance, new RegExp(label));
  }
  for (const label of ["Projected", "Critics", "Audience", "Opening", "Domestic", "International", "Worldwide", "Trailer views", "Social engagement", "Advance tickets"]) {
    assert.match(metrics, new RegExp(label));
  }
});

test("nearby competition only lists the selected window, not the full slate", () => {
  const { s, film } = world();
  const rows = listNearbyReleases(s, film, 16, 2);
  const titles = rows.map((row) => row.title);
  assert.ok(titles.includes("Same Week Rival"));
  assert.ok(titles.includes("Next Week Rival"));
  assert.equal(titles.includes("Far Rival"), false);
  assert.equal(titles.includes("Streamer"), false);
  const html = nearbyCompetitionHtml(s, film, 16, helpers);
  assert.match(html, /Nearby competition/);
  assert.match(html, /Same Week Rival/);
  assert.match(html, /Next Week Rival/);
  assert.doesNotMatch(html, /Far Rival/);
  assert.match(html, /Open Release Calendar/);
  assert.match(html, /data-action="page" data-id="5"/);
});

test("film page source no longer dumps the full release calendar under booking", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.match(ui, /filmDetailTab/);
  assert.match(ui, /firstRunBookingPanel/);
  assert.match(ui, /nearbyCompetitionHtml/);
  assert.doesNotMatch(ui, /calendar\(\) \+\s*detailBox\(\s*"Shelve completed film"/);
  assert.match(ui, /"Book release"/);
  assert.doesNotMatch(ui, /filmActionBarHtml/);
  assert.ok(ui.includes('f.hold ? panel("On hold", filmControls()) : stageControls()'));
});

test("film header is a static block, not the sticky app header", () => {
  const { s, film } = world();
  const html = filmDetailHeaderHtml(s, film, helpers);
  assert.match(html, /class="film-detail-header"/);
  assert.doesNotMatch(html, /<header/);
});
