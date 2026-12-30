import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate, festivals } from "../work/studio-empire/calendar.js";
import { money } from "../work/studio-empire/currency.js";
import { initCareer } from "../work/studio-empire/career.js";
import { compensationSummary, initPresidentComp } from "../work/studio-empire/president-comp.js";
import { compensationTrackerPanel, personalCareerPanel } from "../work/studio-empire/phase4a-ui.js";
import { splitSaleProceeds } from "../work/studio-empire/indie-auction.js";

function helpers() {
  const esc = (x) => String(x ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const table = (cols, rows) =>
    "<table><thead><tr>" +
    cols.split("|").map((c) => "<th>" + c + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</tbody></table>";
  return {
    esc,
    btn: (l, a, v) => `<button data-action="${a}" data-id="${v}">${l}</button>`,
    form: (a, b, label, id) => `<form data-action="${a}" data-id="${id}">${b}<button>${label}</button></form>`,
    field: () => "",
    select: () => "<select></select>",
    table,
    stats: (items) => '<div class="stats">' + items.map(([k, v]) => "<div><span>" + k + "</span><strong>" + v + "</strong></div>").join("") + "</div>",
    panel: (t, b) => `<section><h3>${t}</h3>${b}</section>`,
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
  if (s.execSuite?.seats?.President) {
    s.execSuite.seats.President.baseSalary = 0;
    s.execSuite.seats.President.deferredComp = true;
  }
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

function wealthHtml(s) {
  return personalCareerPanel(s, { careerSubTab: "wealth", wealthSubTab: "credited" }, helpers());
}

function trackerHtml(s) {
  return compensationTrackerPanel(s, helpers()) + personalCareerPanel(s, { careerSubTab: "wealth", wealthSubTab: "credited" }, helpers());
}

function sellRoyaltyFilm(title, seed) {
  let s = indieStudio({}, seed);
  const film = firstFilm(s, { title, quality: 90, genre: "Drama" });
  s = submitBeforeSundance(s, film);
  s = runSundance(s);
  const open = s.films.find((f) => f.id === film.id);
  const bid = open.indieAuction.bids.find((b) => b.royaltyPct >= 8 && b.royaltyPct <= 14) || open.indieAuction.bids[0];
  const personalBefore = s.career.personalWealth || 0;
  const cashBefore = s.cash;
  s = command(s, "indieAuctionAccept", { id: film.id, company: bid.company, deal: "royalty" });
  return { s, film, bid, personalBefore, cashBefore };
}

test("Indie Auction royalty payments classify as backend participation, not upfront producer fees", () => {
  const sold = sellRoyaltyFilm("Broke AF", 123);
  let { s, film, bid, personalBefore, cashBefore } = sold;
  const upfrontSplit = splitSaleProceeds(bid.royaltyUpfront);
  assert.equal((s.career.personalWealth || 0) - personalBefore, upfrontSplit.presidentShare);
  assert.equal(s.cash - cashBefore, upfrontSplit.studioShare);

  const afterSale = compensationSummary(s);
  const saleRows = afterSale.rows.filter((r) => /Indie Auction sale/.test(r.source));
  assert.equal(saleRows.length, 1);
  assert.equal(saleRows[0].amount, upfrontSplit.presidentShare);
  assert.notEqual(saleRows[0].bucket, "backend");
  assert.equal(afterSale.lifetime.backend, 0);
  assert.equal(afterSale.lifetime.producing + afterSale.lifetime.directing + afterSale.lifetime.writing + afterSale.lifetime.acting, upfrontSplit.presidentShare);

  let guard = 0;
  while (guard < 40) {
    const live = s.competition.find((x) => x.indieAuctionFilmId === film.id);
    const current = s.films.find((f) => f.id === film.id);
    if (live?.weekly?.length && (current.indieSale.royaltyPaid || 0) > 0) break;
    s = command(s, "advance", { weeks: 1 });
    guard++;
  }

  const after = s.films.find((f) => f.id === film.id);
  assert.ok((after.indieSale.royaltyPaid || 0) > 0, "royalty payouts started");
  const royaltySplit = splitSaleProceeds(after.indieSale.royaltyPaid);
  assert.equal(after.indieSale.royaltyPresident, royaltySplit.presidentShare);
  assert.equal(after.indieSale.royaltyStudio, royaltySplit.studioShare);

  const royaltyLogs = s.career.earningsLog.filter((e) => e.filmId === film.id && /Indie Auction royalty/.test(e.source));
  assert.ok(royaltyLogs.length >= 1);
  const royaltyLogged = royaltyLogs.reduce((n, e) => n + e.amount, 0);
  assert.equal(royaltyLogged, royaltySplit.presidentShare);
  assert.ok(royaltyLogs.every((e) => e.bucket === "backend"));
  assert.ok(royaltyLogs.every((e) => e.projectTitle === "Broke AF"));
  assert.ok(royaltyLogs.every((e) => e.source.includes("Broke AF") && /Indie Auction royalty \(/.test(e.source)));

  const cs = compensationSummary(s);
  const royaltyRows = cs.rows.filter((r) => /Indie Auction royalty/.test(r.source));
  assert.ok(royaltyRows.length >= 1);
  assert.ok(royaltyRows.every((r) => r.bucket === "backend"));
  assert.ok(royaltyRows.every((r) => r.projectTitle === "Broke AF"));
  assert.ok(royaltyRows.every((r) => r.source === "Indie Auction royalty (" + bid.studio + ")"));
  assert.equal(royaltyRows.reduce((n, r) => n + r.amount, 0), royaltySplit.presidentShare);
  assert.equal(cs.lifetime.backend, royaltySplit.presidentShare);
  assert.equal(
    cs.lifetime.producing + cs.lifetime.directing + cs.lifetime.writing + cs.lifetime.acting + cs.lifetime.showrunning,
    upfrontSplit.presidentShare,
  );
  assert.equal(cs.lifetime.totalCompensation, upfrontSplit.presidentShare + royaltySplit.presidentShare);
  assert.equal(s.career.personalWealth - personalBefore, upfrontSplit.presidentShare + royaltySplit.presidentShare);

  const credit = cs.credits.find((c) => c.id === "film-" + film.id);
  assert.ok(credit, "sold film appears in credited projects");
  assert.equal(credit.title, "Broke AF");
  assert.equal(credit.upfront, upfrontSplit.presidentShare);
  assert.equal(credit.backend, royaltySplit.presidentShare);

  const html = trackerHtml(s);
  assert.match(html, /Broke AF/);
  assert.match(html, /Indie Auction royalty \(/);
  assert.match(html, /Creative backend participation/);
  assert.match(html, /Backend participation/);
  assert.doesNotMatch(html, /Indie Auction royalty · /);
  const wealth = wealthHtml(s);
  assert.match(wealth, /Broke AF/);
  assert.match(wealth, /Indie Auction sale \(/);
  assert.match(wealth, /Indie Auction royalty \(/);
});

test("Indie Auction sale and royalty compensation entries display the film title", () => {
  let s = indieStudio({}, 91);
  const film = firstFilm(s, { title: "Copper Line", quality: 86, override: { prize: true } });
  s = submitBeforeSundance(s, film);
  s = runSundance(s);
  const open = s.films.find((f) => f.id === film.id);
  const bid = open.indieAuction.bids[0];
  const personalBefore = s.career.personalWealth || 0;
  const split = splitSaleProceeds(bid.upfront);
  s = command(s, "indieAuctionAccept", { id: film.id, company: bid.company, deal: "upfront" });

  const log = s.career.earningsLog.find((e) => e.filmId === film.id && /Indie Auction sale/.test(e.source));
  assert.ok(log);
  assert.equal(log.amount, split.presidentShare);
  assert.equal(log.projectTitle, "Copper Line");
  assert.match(log.source, /Copper Line · Indie Auction sale \(/);
  assert.equal((s.career.personalWealth || 0) - personalBefore, split.presidentShare);

  const cs = compensationSummary(s);
  const row = cs.rows.find((r) => /Indie Auction sale/.test(r.source));
  assert.equal(row.projectTitle, "Copper Line");
  assert.equal(row.source, "Indie Auction sale (" + bid.studio + ")");
  assert.equal(row.amount, split.presidentShare);
  const credit = cs.credits.find((c) => c.id === "film-" + film.id);
  assert.equal(credit.title, "Copper Line");

  const html = trackerHtml(s);
  assert.match(html, /Title \/ Project/);
  assert.match(html, /Copper Line/);
  assert.match(html, new RegExp("Indie Auction sale \\(" + bid.studio.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\)"));
  assert.doesNotMatch(html, /<strong>Indie Auction sale<\/strong>/);
});

test("legacy Indie Auction earningsLog and ledger rows keep amounts and show film titles", () => {
  const s = indieStudio({}, 77);
  const film = firstFilm(s, { title: "Broke AF", stage: "Sold", indieSale: { buyer: "A24", deal: "royalty", royaltyPct: 10 } });
  const c = initCareer(s);
  const k = initPresidentComp(s);
  c.personalWealth = 250;
  c.earningsLog.push(
    { week: 4, role: "Producer", amount: 100, source: "Indie Auction sale · A24", filmId: film.id },
    { week: 12, role: "Producer", amount: 40, source: "Indie Auction royalty · A24", filmId: film.id },
  );
  k.ledger.push({
    week: 13,
    year: 2026,
    bucket: "producing",
    role: "Producer",
    source: "Indie Auction royalty · A24",
    amount: 25,
    projectId: "film-" + film.id,
    projectTitle: null,
    projectKind: "Film",
  });
  c.personalWealth += 25;

  const cs = compensationSummary(s);
  const sale = cs.rows.find((r) => r.amount === 100);
  const royaltyLog = cs.rows.find((r) => r.amount === 40);
  const royaltyLedger = cs.rows.find((r) => r.amount === 25);
  assert.equal(sale.projectTitle, "Broke AF");
  assert.equal(sale.source, "Indie Auction sale (A24)");
  assert.equal(sale.bucket, "producing");
  assert.equal(royaltyLog.projectTitle, "Broke AF");
  assert.equal(royaltyLog.source, "Indie Auction royalty (A24)");
  assert.equal(royaltyLog.bucket, "backend");
  assert.equal(royaltyLedger.projectTitle, "Broke AF");
  assert.equal(royaltyLedger.source, "Indie Auction royalty (A24)");
  assert.equal(royaltyLedger.bucket, "backend");
  assert.equal(cs.lifetime.producing, 100);
  assert.equal(cs.lifetime.backend, 65);
  assert.equal(cs.lifetime.totalCompensation, 165);
  assert.equal(c.personalWealth, 275);

  const credit = cs.credits.find((row) => row.id === "film-" + film.id);
  assert.equal(credit.title, "Broke AF");
  assert.equal(credit.upfront, 100);
  assert.equal(credit.backend, 65);
  assert.equal(credit.total, 165);

  const html = trackerHtml(s);
  assert.match(html, /Broke AF/);
  assert.match(html, /Indie Auction sale \(A24\)/);
  assert.match(html, /Indie Auction royalty \(A24\)/);
  assert.match(html, /Creative backend participation/);
  assert.doesNotMatch(html, /Indie Auction sale · A24/);
  assert.doesNotMatch(html, /Indie Auction royalty · A24/);
  const wealth = wealthHtml(s);
  assert.match(wealth, /Broke AF/);
  assert.match(wealth, /Indie Auction royalty \(A24\)/);
});
