import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate, festivals } from "../work/studio-empire/calendar.js";
import { money } from "../work/studio-empire/currency.js";
import { founderFilmography, initCareer } from "../work/studio-empire/career.js";
import {
  personalCareerPanel,
  formatPersonalFilmographyText,
} from "../work/studio-empire/phase4a-ui.js";
import { isFestivalAcquisition } from "../work/studio-empire/festival.js";
import {
  creditFestivalSubmissionToPlayer,
  isEarlyIndieFilm,
  isPlayerAttributedFestivalFilm,
  markIndieFestivalEntry,
  migrateIndieAuction,
} from "../work/studio-empire/indie-auction.js";

function helpers() {
  const esc = (x) => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const btn = (label, action, id = "", cls = "") =>
    '<button data-action="' + action + '" data-id="' + id + '" class="' + cls + '">' + label + "</button>";
  const table = (cols, rows) =>
    "<table><thead><tr>" +
    cols.split("|").map((c) => "<th>" + c + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</tbody></table>";
  const stats = (items) =>
    '<div class="stats">' + items.map(([k, v]) => "<div><span>" + k + "</span><strong>" + v + "</strong></div>").join("") + "</div>";
  const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
  const select = () => "<select></select>";
  const filmLink = (f) => btn(esc(f.title), "film", f.id, "link");
  return { esc, btn, table, stats, panel, select, money, filmLink };
}

function studio(opts = {}, seed = 2026) {
  const s = migrate(
    create(
      {
        studio: "Buhl Pictures",
        producer: "Austin Buhl",
        year: 2026,
        cash: 500000,
        level: 1,
        ...opts,
      },
      seed,
    ),
  );
  s.cash = Math.max(s.cash, 500000);
  s.rules = { ...(s.rules || {}), festivals: true };
  initCareer(s);
  return s;
}

function advanceToFestival(s, weekOfYear) {
  const target = s.week + ((weekOfYear - (s.week % 52) + 52) % 52 || 52);
  return command(s, "advance", { weeks: Math.max(1, target - s.week) });
}

function filmographyPanel(html) {
  const start = html.indexOf("Personal Filmography (");
  assert.ok(start >= 0, "Personal Filmography panel rendered");
  return html.slice(start);
}

function titleCell(html, title) {
  const rows = [...filmographyPanel(html).matchAll(/<tr>(.*?)<\/tr>/g)].map((m) => m[1]);
  return rows.find((r) => r.includes(">" + title) || r.includes(title));
}

function acquireListing(s, rights) {
  const listing = (s.markets || []).find(
    (m) => !m.sold && s.week < m.end && (m.availableRights || []).includes(rights),
  );
  assert.ok(listing, "open listing offering " + rights);
  s = command(s, "acquire", { id: listing.id, rights });
  const film = s.films.at(-1);
  film.founderRoles = ["Executive Producer"];
  film.release = s.week;
  film.actualRelease = s.week;
  film.stage = "Library";
  film.dom = 12000;
  film.int = 8000;
  return { s, film, listing };
}

function assertNoFilmmakerCredit(s, film, label) {
  const row = founderFilmography(s, { role: "All", includeUnreleased: true }).find((x) => x.id === film.id);
  assert.ok(row, label + " appears in Personal Filmography");
  assert.equal(row.filmmaker, null, label + " is not credited as filmmaker");
  assert.equal(row.playerCredit, false, label + " has no player filmmaker credit");
  assert.equal(row.indieEntry, false, label + " is not an indie filmmaker entry");
  assert.ok(row.roles.includes("Executive Producer"), label + " keeps Executive Producer");

  const html = personalCareerPanel(s, { careerSubTab: "filmography", careerFilmViewAll: true }, helpers());
  const cell = titleCell(html, film.title);
  assert.ok(cell, label + " title appears in Personal Filmography UI");
  assert.match(cell, /Executive Producer/);
  assert.doesNotMatch(cell, /Filmmaker/i);
  assert.doesNotMatch(cell, /Austin Buhl/);

  const copy = formatPersonalFilmographyText(
    founderFilmography(s, { role: "All", includeUnreleased: true }),
    { founderName: "Austin Buhl", money },
  );
  const block = copy.split(/\n(?=\d+\. )/).find((part) => part.includes(film.title));
  assert.ok(block, label + " appears in Copy as text");
  assert.match(block, /Roles: Executive Producer/);
  assert.doesNotMatch(block, /Filmmaker/i);
  assert.doesNotMatch(block, /Credit:/);
}

test("distribution-only and full-rights festival acquisitions stay Executive Producer credits, not filmmaker credits", () => {
  let s = studio({}, 44);
  s = advanceToFestival(s, 3);

  const leased = acquireListing(s, "Worldwide theatrical");
  s = leased.s;
  assert.equal(leased.film.distributionOnly, true);
  assert.equal(leased.film.festivalAcquisition, true);
  assert.equal(isFestivalAcquisition(leased.film), true);
  assert.equal(leased.film.attributedTo, undefined);
  assert.equal(leased.film.filmmaker, undefined);
  assertNoFilmmakerCredit(s, leased.film, "distribution-only acquisition");

  const ownedListing = (s.markets || []).find(
    (m) => !m.sold && s.week < m.end && (m.availableRights || []).includes("Full film ownership"),
  );
  assert.ok(ownedListing, "open listing offering Full film ownership");
  const owned = acquireListing(s, "Full film ownership");
  s = owned.s;
  assert.equal(owned.film.distributionOnly, false);
  assert.equal(owned.film.festivalAcquisition, true);
  assert.equal(isFestivalAcquisition(owned.film), true);
  assertNoFilmmakerCredit(s, owned.film, "full-rights acquisition");

  assert.equal(creditFestivalSubmissionToPlayer(s, owned.film), false);
  assert.equal(markIndieFestivalEntry(s, owned.film), false);
  assert.equal(isEarlyIndieFilm(s, owned.film), false);
  assert.equal(isPlayerAttributedFestivalFilm(owned.film), false);
  assert.equal(owned.film.attributedTo, undefined);
  assert.equal(owned.film.filmmaker, undefined);
});

test("legacy festival acquisitions lose stamped player filmmaker fields on migrate", () => {
  const s = studio({}, 12);
  s.films.push(
    {
      id: ++s.seq,
      title: "Cold Cipher",
      genre: "Thriller",
      company: null,
      stage: "Library",
      release: 4,
      actualRelease: 4,
      premiere: "Venice International Film Festival",
      distributionOnly: true,
      rightsPackage: "Worldwide theatrical",
      acquisitionCost: 840,
      history: ["Venice International Film Festival acquisition · Worldwide theatrical"],
      attributedTo: "player",
      filmmaker: "Austin Buhl",
      indieEntry: true,
      indieFilmmaker: true,
      founderRoles: ["Executive Producer"],
      reviews: [],
      contracts: [],
      weekly: [],
      dom: 9000,
      int: 4000,
    },
    {
      id: ++s.seq,
      title: "A Tender Devotion",
      genre: "Drama",
      company: null,
      stage: "Library",
      release: 6,
      actualRelease: 6,
      premiere: "Venice International Film Festival",
      distributionOnly: false,
      rightsPackage: "Full film ownership",
      acquisitionCost: 2100,
      history: ["Venice International Film Festival acquisition · Full film ownership"],
      attributedTo: "player",
      filmmaker: "Austin Buhl",
      founderRoles: ["Executive Producer"],
      reviews: [],
      contracts: [],
      weekly: [],
      dom: 15000,
      int: 11000,
    },
  );
  s.week = 20;

  const migrated = migrate(JSON.parse(JSON.stringify(s)));
  for (const title of ["Cold Cipher", "A Tender Devotion"]) {
    const film = migrated.films.find((f) => f.title === title);
    assert.ok(film, title + " survives migrate");
    assert.equal(film.festivalAcquisition, true);
    assert.equal(film.attributedTo, undefined);
    assert.equal(film.filmmaker, undefined);
    assert.equal(film.indieEntry, undefined);
    assert.equal(film.indieFilmmaker, undefined);
    assertNoFilmmakerCredit(migrated, film, title);
  }

  const dirty = JSON.parse(JSON.stringify(s));
  migrateIndieAuction(dirty);
  for (const title of ["Cold Cipher", "A Tender Devotion"]) {
    const film = dirty.films.find((f) => f.title === title);
    assert.equal(film.attributedTo, undefined);
    assert.equal(film.filmmaker, undefined);
    assert.equal(film.indieEntry, undefined);
    assert.equal(film.indieFilmmaker, undefined);
  }
});

test("original player festival entries still show filmmaker attribution", () => {
  let s = studio({ startPreset: "standard" }, 44);
  for (let i = 0; i < 3; i++) {
    s.films.push({
      id: ++s.seq,
      title: "Released " + i,
      genre: "Drama",
      stage: "Library",
      budget: 4000,
      quality: 60,
      series: false,
      release: 0,
      founderRoles: ["Producer"],
      reviews: [],
      history: [],
      contracts: [],
      weekly: [],
    });
  }
  const film = {
    id: ++s.seq,
    title: "Late Slate",
    genre: "Drama",
    stage: "Marketing",
    budget: 4000,
    quality: 72,
    series: false,
    founderRoles: ["Producer"],
    writer: 1,
    cast: [2, 3],
    reviews: [],
    history: [],
    contracts: [],
    weekly: [],
  };
  s.films.push(film);
  const fest = festivals.findIndex((row) => row[0] === "Sundance Film Festival");
  s = command(s, "submit", { id: film.id, fest });
  const entered = s.films.find((f) => f.id === film.id);
  assert.equal(entered.attributedTo, "player");
  assert.equal(entered.filmmaker, "Austin Buhl");
  assert.equal(isFestivalAcquisition(entered), false);

  const target = s.week + ((3 - (s.week % 52) + 52) % 52 || 52);
  s = command(s, "advance", { weeks: Math.max(1, target - s.week) });
  const premiered = s.films.find((f) => f.id === film.id);
  premiered.release = s.week;
  premiered.actualRelease = s.week;
  premiered.stage = "Library";
  premiered.dom = 5000;
  premiered.int = 2000;

  const credit = founderFilmography(s, { role: "All", includeUnreleased: true }).find((x) => x.id === film.id);
  assert.equal(credit.filmmaker, "Austin Buhl");
  assert.equal(credit.playerCredit, true);
  assert.equal(isPlayerAttributedFestivalFilm(premiered), true);

  const html = personalCareerPanel(s, { careerSubTab: "filmography", careerFilmViewAll: true }, helpers());
  const cell = titleCell(html, "Late Slate");
  assert.ok(cell);
  assert.match(cell, /Filmmaker · Austin Buhl/);

  const copy = formatPersonalFilmographyText(
    founderFilmography(s, { role: "All", includeUnreleased: true }),
    { founderName: "Austin Buhl", money },
  );
  assert.match(copy, /Late Slate[\s\S]*Credit: Filmmaker · Austin Buhl/);
});

test("early indie festival entries still show Independent filmmaker attribution", () => {
  let s = studio({ startPreset: "indie" }, 77);
  const film = {
    id: ++s.seq,
    title: "Paper Boats",
    genre: "Drama",
    stage: "Marketing",
    budget: 1800,
    quality: 84,
    series: false,
    founderRoles: ["Producer", "Director", "Writer"],
    writer: "PLAYER",
    cast: ["PLAYER"],
    reviews: [],
    history: [],
    contracts: [],
    weekly: [],
    buzz: 10,
  };
  s.films.push(film);
  const fest = festivals.findIndex((row) => row[0] === "Sundance Film Festival");
  s = command(s, "submit", { id: film.id, fest });
  const entered = s.films.find((f) => f.id === film.id);
  assert.equal(entered.indieEntry, true);
  assert.equal(entered.filmmaker, "Austin Buhl");
  assert.equal(isFestivalAcquisition(entered), false);

  const target = s.week + ((3 - (s.week % 52) + 52) % 52 || 52);
  s = command(s, "advance", { weeks: Math.max(1, target - s.week) });
  const premiered = s.films.find((f) => f.id === film.id);
  premiered.release = s.week;
  premiered.actualRelease = s.week;
  if (premiered.stage !== "Sold") premiered.stage = premiered.stage === "Marketing" ? "Library" : premiered.stage;
  premiered.dom = premiered.dom || 3000;
  premiered.int = premiered.int || 1000;

  const credit = founderFilmography(s, { role: "All", includeUnreleased: true }).find((x) => x.id === film.id);
  assert.ok(credit, "indie festival film appears in Personal Filmography");
  assert.equal(credit.indieEntry, true);
  assert.equal(credit.filmmaker, "Austin Buhl");
  assert.equal(credit.playerCredit, true);

  const html = personalCareerPanel(s, { careerSubTab: "filmography", careerFilmViewAll: true }, helpers());
  const cell = titleCell(html, "Paper Boats");
  assert.ok(cell);
  assert.match(cell, /Independent filmmaker · Austin Buhl/);

  const copy = formatPersonalFilmographyText(
    founderFilmography(s, { role: "All", includeUnreleased: true }),
    { founderName: "Austin Buhl", money },
  );
  assert.match(copy, /Paper Boats[\s\S]*Credit: Independent filmmaker · Austin Buhl/);

  if (premiered.indieAuction?.open) {
    const bid = premiered.indieAuction.bids[0];
    s = command(s, "indieAuctionAccept", { id: film.id, company: bid.company, deal: "upfront" });
    const sold = s.films.find((f) => f.id === film.id);
    assert.equal(isFestivalAcquisition(sold), false);
    const soldCredit = founderFilmography(s, { role: "All", includeUnreleased: true }).find((x) => x.id === film.id);
    assert.equal(soldCredit.filmmaker, "Austin Buhl");
    assert.equal(soldCredit.playerCredit, true);
    assert.equal(soldCredit.indieEntry, true);
    const soldHtml = personalCareerPanel(s, { careerSubTab: "filmography", careerFilmViewAll: true }, helpers());
    assert.match(titleCell(soldHtml, "Paper Boats"), /Independent filmmaker · Austin Buhl/);
  }
});
