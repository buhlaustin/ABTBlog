import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate, festivals } from "../work/studio-empire/calendar.js";
import { money } from "../work/studio-empire/currency.js";
import { screens } from "../work/studio-empire/industry-ui.js";
import { founderFilmography, initCareer } from "../work/studio-empire/career.js";
import {
  isEarlyIndieFilm,
  isEarlyIndiePlayer,
  splitSaleProceeds,
  buildIndieAuctionBids,
  interestedAuctionStudios,
  ROYALTY_MIN,
  ROYALTY_MAX,
} from "../work/studio-empire/indie-auction.js";

function helpers() {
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
    stats: () => "",
    panel: (t, b) => `<h3>${t}</h3>${b}`,
    go: (i, l) => `<button data-page="${i}">${l ?? ""}</button>`,
    money,
    person: () => "Director",
    filmLink: (f) => f.title,
  };
}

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
    history: [],
    contracts: [],
    weekly: [],
    cost: 1800,
    revenue: 0,
    dom: 0,
    int: 0,
    buzz: 10,
    ...extra,
  };
  s.films.push(film);
  return film;
}

function submitBeforeSundance(s, film) {
  const fest = festivals.findIndex((row) => row[0] === "Sundance Film Festival");
  assert.ok(fest >= 0);
  assert.ok(s.week % 52 < 3, "submission happens before Sundance starts");
  return command(s, "submit", { id: film.id, fest });
}

function runSundance(s) {
  const target = s.week + ((3 - (s.week % 52) + 52) % 52 || 52);
  return command(s, "advance", { weeks: Math.max(1, target - s.week) });
}

function festivalsHtml(s, festSubTab) {
  return screens(s, { ...helpers(), festSubTab }).views[3]();
}

test("early indie players can enter a first film before the festival starts and receive selection, reviews, and prizes", () => {
  let s = indieStudio();
  assert.equal(isEarlyIndiePlayer(s), true);
  const film = firstFilm(s, { override: { prize: true } });
  assert.equal(isEarlyIndieFilm(s, film), true);

  s = submitBeforeSundance(s, film);
  const entered = s.films.find((f) => f.id === film.id);
  assert.equal(entered.indieEntry, true);
  assert.equal(entered.attributedTo, "player");
  assert.equal(entered.filmmaker, "Rae Cole");
  assert.equal(entered.entry.label, "Sundance Film Festival");
  assert.ok(entered.entry.week > s.week, "entry is scheduled for the festival week");
  assert.ok(s.news.some((n) => /independent filmmaker/i.test(n.text || n)));

  const beforeHtml = festivalsHtml(s, "circuit");
  assert.match(beforeHtml, /Independent filmmaker/);
  assert.match(beforeHtml, /Rae Cole/);
  assert.match(beforeHtml, /Rae Cole · Awaiting Sundance Film Festival/);

  s = runSundance(s);
  const premiered = s.films.find((f) => f.id === film.id);
  assert.equal(premiered.premiere, "Sundance Film Festival");
  assert.ok(premiered.festivalReview >= 1);
  assert.ok((premiered.reviews || []).some((line) => /Sundance Film Festival premiere/.test(line)));
  assert.ok((premiered.reviews || []).some((line) => /Rae Cole/.test(line)));
  assert.ok((premiered.buzz || 0) > 10);
  assert.ok(premiered.honors >= 1, "jury prize is recorded");
  assert.ok((premiered.festivalHonors || []).some((h) => h.award && h.prize === "Jury prize"));
  assert.ok(s.career.awards.some((a) => a.filmId === film.id && a.category === "Jury prize" && a.won));

  const filmography = founderFilmography(s, { role: "All", includeUnreleased: true });
  const credit = filmography.find((x) => x.id === film.id);
  assert.ok(credit, "indie festival film appears in Personal Filmography");
  assert.ok(credit.roles.includes("Director"));
  assert.ok(credit.roles.includes("Writer"));
  assert.equal(credit.indieEntry, true);
  assert.equal(credit.filmmaker, "Rae Cole");
  assert.equal(credit.festival, "Sundance Film Festival");
  assert.ok(credit.honors >= 1);
  assert.ok(credit.wins >= 1);
});

test("Indie Auction bidder count follows premiere heat instead of film id", () => {
  const s = indieStudio();
  const venice = {
    title: "Lagoon Jury",
    genre: "Drama",
    quality: 100,
    festivalReview: 100,
    honors: 1,
    buzz: 28,
    premiere: "Venice International Film Festival",
  };

  for (const id of [1, 2, 3, 7, 42, 100, 101]) {
    const film = { ...venice, id };
    const bidders = interestedAuctionStudios(s, film, 100, true, 91);
    assert.ok(
      bidders.length >= 6 && bidders.length <= 8,
      "100/100 Venice Jury Prize film id " + id + " should draw 6-8 bidders, got " + bidders.length,
    );
  }

  const midTier = {
    id: 11,
    title: "Night Market",
    genre: "Drama",
    quality: 76,
    festivalReview: 74,
    honors: 0,
    buzz: 12,
    premiere: "SXSW Film Festival",
  };
  assert.equal(interestedAuctionStudios(s, midTier, 74, false, 58).length, 3);

  const lowerHeat = {
    id: 4,
    title: "Side Street",
    genre: "Drama",
    quality: 55,
    festivalReview: 52,
    honors: 0,
    buzz: 6,
    premiere: "Fantastic Fest",
  };
  assert.equal(interestedAuctionStudios(s, lowerHeat, 52, false, 55).length, 2);
});

test("Indie Auction opens after the festival premiere with real studio bids and upfront vs royalty deals", () => {
  let s = indieStudio({}, 77);
  const film = firstFilm(s, { title: "Paper Boats", quality: 84 });
  s = submitBeforeSundance(s, film);
  const closedHtml = festivalsHtml(s, "auction");
  assert.match(closedHtml, /Indie Auction/);
  assert.match(closedHtml, /opens after a selected independent film premieres/);

  s = runSundance(s);
  const premiered = s.films.find((f) => f.id === film.id);
  assert.equal(premiered.premiere, "Sundance Film Festival");
  assert.equal(premiered.indieAuction?.open, true);
  assert.ok(premiered.indieAuction.bids.length >= 2 && premiered.indieAuction.bids.length <= 8);
  for (const bid of premiered.indieAuction.bids) {
    const studio = s.companies[bid.company];
    assert.ok(studio, "bid comes from a real competing studio");
    assert.equal(bid.studio, studio.label);
    assert.ok(s.companies.some((c) => c.label === bid.studio));
    assert.ok(bid.upfront > bid.royaltyUpfront, "cash buyout pays more upfront than the royalty deal");
    assert.ok(bid.royaltyPct >= ROYALTY_MIN && bid.royaltyPct <= ROYALTY_MAX);
    assert.ok(bid.royaltyPct <= 14, bid.studio + " royalty stays inside 8–14%");
  }

  const prizeFilm = s.films.find((f) => f.id === film.id);
  prizeFilm.quality = 100;
  prizeFilm.festivalReview = 100;
  prizeFilm.honors = 1;
  for (const bid of buildIndieAuctionBids(s, prizeFilm, { review: 100, award: true, prestige: 98 })) {
    assert.ok(bid.royaltyPct >= 8 && bid.royaltyPct <= 14, "high-prestige prize films still offer 8–14% royalties");
  }

  const html = festivalsHtml(s, "auction");
  assert.match(html, /data-action="festSubTab" data-id="auction"/);
  assert.match(html, /Indie Auction/);
  assert.match(html, /Accept \$[^<]+ cash/);
  assert.match(html, /Accept \$[^<]+ \+ \d+%/);
  assert.match(html, /Upfront cash/);
  assert.match(html, /royalty/);
  assert.match(html, /Keep the film/);
  assert.doesNotMatch(html, /Sell full rights/);
  assert.match(html, /<div class="fest-studio-head">/);
  assert.doesNotMatch(html, /<header class="fest-studio-head">/);
  for (const bid of premiered.indieAuction.bids) {
    assert.match(html, new RegExp(bid.studio.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  const circuit = festivalsHtml(s, "circuit");
  assert.match(circuit, /Festival Circuit/);
  assert.match(circuit, /Acquisitions Market/);
});

test("upfront Indie Auction sale transfers full rights and splits 90% studio / 10% president", () => {
  let s = indieStudio({}, 91);
  const film = firstFilm(s, { title: "Copper Line", quality: 86, override: { prize: true } });
  s = submitBeforeSundance(s, film);
  s = runSundance(s);
  const open = s.films.find((f) => f.id === film.id);
  const bid = open.indieAuction.bids[0];
  const cashBefore = s.cash;
  const personalBefore = s.career.personalWealth || 0;
  const split = splitSaleProceeds(bid.upfront);

  s = command(s, "indieAuctionAccept", { id: film.id, company: bid.company, deal: "upfront" });
  const sold = s.films.find((f) => f.id === film.id);
  assert.equal(sold.indieSale.deal, "upfront");
  assert.equal(sold.indieSale.rights, "Full film rights");
  assert.equal(sold.indieSale.buyer, bid.studio);
  assert.equal(sold.indieSale.upfront, bid.upfront);
  assert.equal(sold.indieSale.royaltyPct, 0);
  assert.equal(sold.stage, "Sold");
  assert.equal(sold.indieAuction.open, false);
  assert.equal(s.cash - cashBefore, split.studioShare);
  assert.equal((s.career.personalWealth || 0) - personalBefore, split.presidentShare);
  assert.equal(split.studioShare + split.presidentShare, bid.upfront);
  assert.ok(s.ledger.some((row) => row[1] === "Indie Auction sale · " + bid.studio && row[2] === split.studioShare));
  assert.ok(s.career.earningsLog.some((e) => e.filmId === film.id && e.amount === split.presidentShare && /Indie Auction sale/.test(e.source)));
  assert.ok(s.news.some((n) => String(n.text || n).includes(bid.studio) && /full rights/.test(n.text || n)));

  const buyerFilm = s.competition.find((x) => x.indieAuctionFilmId === film.id);
  assert.ok(buyerFilm, "buyer release is scheduled in competition");
  assert.equal(buyerFilm.company, bid.company);
  assert.equal(buyerFilm.title, film.title);
  assert.ok(buyerFilm.release > s.week);

  assert.throws(() => command(s, "market", { id: film.id, wait: 2, ads: 100, strategy: "Wide" }), /Indie Auction|Marketing|eligible|stage/i);

  const filmography = founderFilmography(s, { role: "All", includeUnreleased: true }).find((x) => x.id === film.id);
  assert.ok(filmography.roles.includes("Producer"));
  assert.equal(filmography.filmmaker, "Rae Cole");
  assert.equal(filmography.soldTo, bid.studio);
  assert.equal(filmography.festival, "Sundance Film Festival");
  assert.ok(filmography.honors >= 1);
});

test("upfront plus royalty sale splits the buyout 90/10 and pays ongoing royalties 90/10 after the buyer releases", () => {
  let s = indieStudio({}, 123);
  const film = firstFilm(s, { title: "Low Tide Letters", quality: 90, genre: "Drama" });
  s = submitBeforeSundance(s, film);
  s = runSundance(s);
  const open = s.films.find((f) => f.id === film.id);
  const bid = open.indieAuction.bids.find((b) => b.royaltyPct >= 8 && b.royaltyPct <= 14) || open.indieAuction.bids[0];
  const cashBefore = s.cash;
  const personalBefore = s.career.personalWealth || 0;
  const upfrontSplit = splitSaleProceeds(bid.royaltyUpfront);

  s = command(s, "indieAuctionAccept", { id: film.id, company: bid.company, deal: "royalty" });
  const sold = s.films.find((f) => f.id === film.id);
  assert.equal(sold.indieSale.deal, "royalty");
  assert.equal(sold.indieSale.royaltyPct, bid.royaltyPct);
  assert.ok(sold.indieSale.royaltyPct >= 8 && sold.indieSale.royaltyPct <= 14);
  assert.equal(s.cash - cashBefore, upfrontSplit.studioShare);
  assert.equal((s.career.personalWealth || 0) - personalBefore, upfrontSplit.presidentShare);

  const buyerFilm = s.competition.find((x) => x.indieAuctionFilmId === film.id);
  assert.ok(buyerFilm);
  assert.equal(buyerFilm.royaltyPct, bid.royaltyPct);

  let guard = 0;
  while (guard < 40) {
    const live = s.competition.find((x) => x.indieAuctionFilmId === film.id);
    const current = s.films.find((f) => f.id === film.id);
    if (live?.weekly?.length && (current.indieSale.royaltyPaid || 0) > 0) break;
    s = command(s, "advance", { weeks: 1 });
    guard++;
  }

  const after = s.films.find((f) => f.id === film.id);
  const released = s.competition.find((x) => x.indieAuctionFilmId === film.id);
  assert.ok(released.weekly.length >= 1, "buying studio released the film");
  assert.ok((after.indieSale.royaltyPaid || 0) > 0, "royalty payouts started");
  const royaltySplit = splitSaleProceeds(after.indieSale.royaltyPaid);
  assert.equal(after.indieSale.royaltyStudio, royaltySplit.studioShare);
  assert.equal(after.indieSale.royaltyPresident, royaltySplit.presidentShare);
  assert.ok(s.ledger.some((row) => /Indie Auction royalty/.test(row[1]) && row[2] > 0));
  assert.ok(s.career.earningsLog.some((e) => e.filmId === film.id && /Indie Auction royalty/.test(e.source)));
  assert.ok((after.dom || 0) + (after.int || 0) > 0, "buyer box office is tracked on the filmmaker's film");

  const filmography = founderFilmography(s, { role: "All", includeUnreleased: true }).find((x) => x.id === film.id);
  assert.equal(filmography.filmmaker, "Rae Cole");
  assert.ok(filmography.roles.includes("Director"));
  assert.equal(filmography.festival, "Sundance Film Festival");
  assert.equal(filmography.soldTo, bid.studio);
});

test("the filmmaker can decline the Indie Auction or let the window close and keep the film", () => {
  let s = indieStudio({}, 55);
  const film = firstFilm(s, { title: "Keep the Negative" });
  s = submitBeforeSundance(s, film);
  s = runSundance(s);
  s = command(s, "indieAuctionDecline", { id: film.id });
  const kept = s.films.find((f) => f.id === film.id);
  assert.equal(kept.indieAuction.status, "declined");
  assert.equal(kept.indieAuction.open, false);
  assert.equal(kept.indieSale, undefined);
  assert.equal(kept.stage, "Marketing");

  let t = indieStudio({}, 56);
  const other = firstFilm(t, { title: "Window Close" });
  t = submitBeforeSundance(t, other);
  t = runSundance(t);
  const closes = t.films.find((f) => f.id === other.id).indieAuction.closesWeek;
  t = command(t, "advance", { weeks: Math.max(1, closes - t.week) });
  const expired = t.films.find((f) => f.id === other.id);
  assert.equal(expired.indieAuction.open, false);
  assert.equal(expired.indieAuction.status, "expired");
  assert.equal(expired.stage, "Marketing");
});
