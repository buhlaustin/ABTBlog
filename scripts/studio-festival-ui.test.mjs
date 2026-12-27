import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate, festivals } from "../work/studio-empire/calendar.js";
import { money } from "../work/studio-empire/currency.js";
import { screens } from "../work/studio-empire/industry-ui.js";
import { founderFilmography, initCareer } from "../work/studio-empire/career.js";
import { listingPremise } from "../work/studio-empire/festival.js";
import { splitSaleProceeds } from "../work/studio-empire/indie-auction.js";

function helpers(overrides = {}) {
  return {
    esc: (x) => String(x ?? ""),
    btn: (l, a, v) => `<button data-action="${a}" data-id="${v}">${l}</button>`,
    form: (a, b, label, id) => `<form data-action="${a}" data-id="${id}">${b}<button>${label}</button></form>`,
    field: () => "",
    select: (label, key, values) =>
      `<label>${label}<select name="${key}">${(values || [])
        .map((x) => {
          const [id, t] = Array.isArray(x) ? x : [x, x];
          return `<option value="${id}">${t}</option>`;
        })
        .join("")}</select></label>`,
    table: () => "",
    stats: (items) => items.map(([k, v]) => k + ":" + v).join("|"),
    panel: (t, b) => `<h3>${t}</h3>${b}`,
    go: (i, l) => `<button data-page="${i}">${l ?? ""}</button>`,
    money,
    person: (id) => "Talent " + id,
    filmLink: (f) => f.title,
    ...overrides,
  };
}

function studio(opts = {}, seed = 2026) {
  const s = migrate(
    create(
      {
        studio: "Harbor Pictures",
        producer: "Rae Cole",
        year: 2026,
        cash: 250000,
        level: 1,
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

function page(s, extra = {}) {
  return screens(s, helpers(extra)).views[3]();
}

test("Film Festivals opens on Festival Circuit with three sub-tabs and live badge counts", () => {
  let s = studio();
  s = command(s, "advance", { weeks: 4 });
  const html = page(s);
  assert.match(html, /data-action="festSubTab" data-id="circuit"/);
  assert.match(html, /data-action="festSubTab" data-id="market"/);
  assert.match(html, /data-action="festSubTab" data-id="auction"/);
  assert.match(html, /Festival Circuit/);
  assert.match(html, /Acquisitions Market/);
  assert.match(html, /Indie Auction/);
  assert.match(html, /aria-selected="true"[^>]*data-id="circuit"|data-id="circuit"[^>]*aria-selected="true"/);
  assert.match(html, /fest-tab-badge/);
  assert.match(html, /data-fest-circuit-cards/);
  assert.doesNotMatch(html, /data-fest-market/);
});

test("Festival Circuit cards show prestige, dates, deadlines, prizes, and status pills", () => {
  const html = page(studio(), { festSubTab: "circuit" });
  assert.match(html, /data-fest-circuit-card="Sundance Film Festival"/);
  assert.match(html, /Submission Open/);
  assert.match(html, /Festival dates/);
  assert.match(html, /Submission deadline/);
  assert.match(html, /Jury prize/);
  assert.match(html, /Prestige|★/);
  assert.match(html, /Week /);
  assert.match(html, /<table data-fest-circuit>/);
});

test("festival submissions are credited to the player filmmaker rather than the studio", () => {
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
  assert.equal(entered.filmmaker, "Rae Cole");
  assert.equal(entered.indieEntry, undefined);
  assert.ok(s.news.some((n) => String(n.text || n).includes("Rae Cole enters Late Slate")));
  assert.ok(!s.news.some((n) => /Harbor Pictures enters Late Slate/.test(String(n.text || n))));

  const html = page(s, { festSubTab: "circuit" });
  assert.match(html, /Submitted by Rae Cole/);
  assert.match(html, /Rae Cole · Awaiting Sundance Film Festival/);
  assert.doesNotMatch(html, /Harbor Pictures · Awaiting/);

  const target = s.week + ((3 - (s.week % 52) + 52) % 52 || 52);
  s = command(s, "advance", { weeks: Math.max(1, target - s.week) });
  const premiered = s.films.find((f) => f.id === film.id);
  assert.equal(premiered.premiere, "Sundance Film Festival");
  assert.ok((premiered.reviews || []).some((line) => /Rae Cole/.test(line)));
  assert.equal(premiered.indieAuction, undefined);
  const credit = founderFilmography(s, { role: "All", includeUnreleased: true }).find((x) => x.id === film.id);
  assert.equal(credit.filmmaker, "Rae Cole");
  assert.equal(credit.playerCredit, true);
  assert.equal(credit.festival, "Sundance Film Festival");
});

test("Acquisitions Market detail view replaces the list and keeps acquire controls", () => {
  let s = studio();
  s = command(s, "advance", { weeks: 4 });
  const listing = (s.markets || []).find((m) => s.week < m.end && !m.sold);
  assert.ok(listing, "festival market should have an open listing");
  const listHtml = page(s, { festSubTab: "market" });
  assert.match(listHtml, /data-fest-market/);
  assert.match(listHtml, /data-action="festAcqOpen"/);
  assert.match(listHtml, /View details/);
  assert.match(listHtml, /form data-action="acquire"/);

  const detailHtml = page(s, { festSubTab: "market", festAcqDetailId: listing.id });
  assert.match(detailHtml, /data-fest-acq-detail="/);
  assert.match(detailHtml, /<div class="fest-acq-hero">/);
  assert.doesNotMatch(detailHtml, /<header class="fest-acq-hero">/);
  assert.match(detailHtml, /Back to Acquisitions Market/);
  assert.doesNotMatch(detailHtml, /data-fest-grid/);
  assert.doesNotMatch(detailHtml, /data-fest-market/);
  assert.match(detailHtml, new RegExp(listing.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(detailHtml, /Synopsis/);
  assert.match(detailHtml, /Director, cast, and talent/);
  assert.match(detailHtml, /Available rights packages/);
  assert.match(detailHtml, /Theatrical|Streaming|IP/);
  assert.match(detailHtml, /Projected outlook/);
  assert.match(detailHtml, /form data-action="acquire"/);
  assert.ok(listingPremise(listing).length > 20);
});

test("Indie Auction cards show studio badges, deal types, royalty terms, and the 90/10 split", () => {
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
  const target = s.week + ((3 - (s.week % 52) + 52) % 52 || 52);
  s = command(s, "advance", { weeks: Math.max(1, target - s.week) });
  const open = s.films.find((f) => f.id === film.id);
  assert.equal(open.indieAuction?.open, true);
  const html = page(s, { festSubTab: "auction" });
  assert.match(html, /fest-studio-badge/);
  assert.match(html, /<div class="fest-studio-head">/);
  assert.doesNotMatch(html, /<header class="fest-studio-head">/);
  assert.match(html, /Upfront cash/);
  assert.match(html, /Upfront \+ royalty/);
  assert.match(html, /90%/);
  assert.match(html, /10%/);
  assert.match(html, /Future royalties also split 90% studio \/ 10% president/);
  assert.match(html, /Top cash offer/);
  const bid = open.indieAuction.bids[0];
  const split = splitSaleProceeds(bid.upfront);
  assert.match(html, new RegExp(money(split.studioShare).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(html, new RegExp(money(split.presidentShare).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(html, /Keep the film/);
  assert.match(html, /Accept \$[^<]+ cash/);
  assert.match(html, /Accept \$[^<]+ \+ \d+%/);
  assert.match(html, /form data-action="indieAuctionAccept"/);
  assert.match(html, /name="deal" value="upfront"/);
  assert.match(html, /name="deal" value="royalty"/);
  assert.doesNotMatch(html, /Sell full rights/);
  assert.doesNotMatch(html, /<select name="deal">/);
});
