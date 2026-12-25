import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, scheduleRivals, quote, gross } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { studioValuation } from "../work/studio-empire/production.js";
import { rankings } from "../work/studio-empire/records.js";
import { all } from "../work/studio-empire/season.js";
import {
  initCorporate,
  quoteRivalStudio,
  consolidatedParentSummary,
  computeBalanceSheet,
  studioFilmography,
  generateFinancialReport,
  formatFinancialReportText,
} from "../work/studio-empire/corporate.js";
import {
  productionBottlenecks,
  buildVisualReleaseCalendar,
  getContractExpirationAlerts,
  getFinancialCommitments,
} from "../work/studio-empire/qol.js";

function makeWorld(cash = 100000) {
  let s = create({ studio: "Apex Pictures", producer: "Austin Buhl", year: 2026, cash, level: 0 }, 424242);
  scheduleRivals(s);
  return s;
}

function makeFilm(s, title, budget = 4000) {
  s = command(s, "create", {
    title,
    genre: "Action",
    secondary: "Sci-Fi",
    premise: "High-stakes theatrical tentpole",
    audience: "Adults",
    rating: "PG-13",
    budget,
    brand: "",
    kind: "Original",
  });
  return { s, film: s.films.at(-1) };
}

test("1: External IP catalog acquisition adds subsidiary, IPs, brands, and pays quarterly catalog revenue", () => {
  let s = makeWorld(80000);
  const startCash = s.cash;
  const cat = s.corporate.ipCatalogs[0]; // Apex Comics Group
  s = command(s, "acquireIpCatalog", { catalogId: cat.id });

  assert.equal(s.cash, startCash - cat.askPrice);
  assert.equal(s.corporate.subsidiaries.length, 1);
  assert.equal(s.corporate.subsidiaries[0].name, cat.name);
  assert.equal(s.corporate.subsidiaries[0].kind, "IP Publisher");

  // All 4 comic properties transferred to player empire IPs and brands
  for (const prop of cat.properties) {
    assert.ok(s.empire.ips.some((ip) => ip.title === prop.title && ip.holder === s.studio));
    assert.ok(s.brands.some((b) => b.title === prop.title));
  }

  // Advance 13 weeks -> quarterly subsidiary catalog revenue hits ledger
  s = command(s, "advance", { weeks: 13 });
  const catRows = s.ledger.filter(([, type]) => type === "Subsidiary catalog · " + cat.name);
  assert.ok(catRows.length >= 1, "Expected quarterly subsidiary catalog revenue ledger entry");
  assert.ok(s.corporate.subsidiaries[0].totalRevenue > 0);
});

test("2: Rival studio acquisition transfers library & franchises with ZERO double-counting of historical box office", () => {
  let s = makeWorld(250000);
  s.cash = 2500000; // dynamic indie valuations can exceed the old $250M starting treasury
  s.rep = 50;
  // Seed historical rival film for company 0
  s.competition.push({
    id: -999,
    company: 19,
    title: "Rival Classic",
    genre: "Action",
    release: 0,
    budget: 20000,
    cost: 20000,
    dom: 80000,
    int: 120000,
    revenue: 90000,
    weekly: [{ total: 50000 }],
    crew: [0, 1, 2, 3],
    quality: 75,
    critics: 75,
    audienceScore: 78,
  });
  const totalIndustryFilmsBefore = all(s).length;
  const q = quoteRivalStudio(s, 19);
  const cashBefore = s.cash;

  s = command(s, "acquireRivalStudio", { companyIndex: 19 });

  assert.equal(s.cash, cashBefore - q.price, "Historical box office must NOT be booked as new cash");
  assert.equal(s.companies[19].acquired, true);
  assert.equal(all(s).length, totalIndustryFilmsBefore, "Historical rival films must NOT be duplicated into s.films");

  const acquiredFilm = s.competition.find((x) => x.id === -999);
  assert.equal(acquiredFilm.acquiredByPlayer, true);

  const cons = consolidatedParentSummary(s);
  assert.equal(cons.subsidiaryCount, 1);
  assert.equal(cons.acquiredCatalogFilmCount >= 1, true);
  assert.equal(cons.consolidatedWorldwideGross, 0, "Historical rival catalog gross must not double-count into new parent releases");
});

test("3: Subsidiary imprint creation & consolidated parent roll-up with zero double-counting", () => {
  let s = makeWorld(80000);
  s = command(s, "createSubsidiary", { name: "Apex Searchlight", kind: "Specialty Label" });
  const sub = s.corporate.subsidiaries[0];
  assert.equal(sub.name, "Apex Searchlight");

  let film1, film2;
  ({ s, film: film1 } = makeFilm(s, "Parent Tentpole", 5000));
  ({ s, film: film2 } = makeFilm(s, "Searchlight Indie", 1500));
  s = command(s, "assignFilmSubsidiary", { id: film2.id, subsidiaryId: sub.id });

  // Simulate released grosses directly on the two distinct films
  const f1 = s.films.find((f) => f.id === film1.id);
  const f2 = s.films.find((f) => f.id === film2.id);
  f1.dom = 40000; f1.int = 60000; f1.revenue = 45000; f1.stage = "Library";
  f2.dom = 12000; f2.int = 8000; f2.revenue = 9000; f2.stage = "Library";

  const cons = consolidatedParentSummary(s);
  assert.equal(cons.parentWorldwideGross, 100000);
  assert.equal(cons.subsidiaryNewWorldwideGross, 20000);
  assert.equal(cons.consolidatedWorldwideGross, 120000, "Consolidated WW gross must equal exact deduplicated sum");
  assert.equal(cons.parentFilmRevenue, 54000);
});

test("4: External investors, equity ownership, dividends, exec comp & Balance Sheet reconciliation", () => {
  let s = makeWorld(50000);
  const cashBefore = s.cash;

  // Raise Angel round (8% equity)
  s = command(s, "raiseInvestment", { roundId: "angel" });
  assert.ok(s.cash > cashBefore);
  assert.equal(s.corporate.founderEquityPct, 92);
  assert.equal(s.corporate.investors.length, 1);

  // Declare dividend of 1000 ($1M) -> 920 founder / 80 investor
  const cashBeforeDiv = s.cash;
  s = command(s, "declareDividend", { amount: 1000 });
  assert.equal(s.cash, cashBeforeDiv - 1000);
  assert.equal(s.corporate.dividends.length, 1);
  assert.equal(s.corporate.dividends[0].founderPayout, 920);
  assert.equal(s.corporate.dividends[0].investorPayout, 80);
  assert.equal(s.corporate.investors[0].dividendsPaid, 80);

  // Configure exec comp & pay bonus
  s = command(s, "configureExecComp", { ceoSalary: 520, bonusPoolPct: 10 });
  assert.equal(s.corporate.execComp.ceoSalary, 520);
  const cashBeforeBonus = s.cash;
  s = command(s, "payExecBonus", { amount: 300 });
  assert.equal(s.cash, cashBeforeBonus - 300);
  assert.equal(s.corporate.execComp.totalPaid, 300);

  // Upgrade facility so infrastructure appears on Balance Sheet
  s = command(s, "upgradeFacility", { kind: "soundstages" });

  // Balance Sheet reconciliation
  const bs = computeBalanceSheet(s);
  assert.equal(bs.reconciles, true, "Assets must equal Liabilities + Founder Equity + Investor Equity");
  assert.equal(
    bs.assets.total,
    bs.liabilities.total + bs.equity.founderEquity + bs.equity.externalInvestorEquity,
  );
  assert.ok(bs.assets.infrastructure > 0, "Facility investment must appear as persistent fixed asset");
  assert.equal(bs.equity.founderPct, 92);
  assert.equal(bs.equity.externalPct, 8);
  assert.equal(bs.studioValuationTotal, studioValuation(s).total);
});

test("5: Studio Co-Productions split budget, marketing & receipts with zero WW gross double-counting & dual-studio Best Picture credit", () => {
  let s = makeWorld(120000);
  let f;
  ({ s, film: f } = makeFilm(s, "Spider-Man: Shared Horizon", 10000));

  // Configure 50% budget / 40% marketing / 60% receipts co-production with rival studio 0
  s = command(s, "configureCoProduction", {
    id: f.id,
    partnerCompany: 0,
    budgetSplitPct: 50,
    marketingSplitPct: 40,
    revenueSplitPct: 60,
    ipOwner: "Partner",
  });
  f = s.films.find((x) => x.id === f.id);
  assert.equal(f.coProduction.partnerName, s.companies[0].label);
  assert.equal(f.coProduction.budgetSplitPct, 50);
  assert.equal(f.coProduction.marketingSplitPct, 40);
  assert.equal(f.coProduction.revenueSplitPct, 60);
  assert.ok(f.coProduction.eligibleProducers.some((p) => p.studio === s.studio));
  assert.ok(f.coProduction.eligibleProducers.some((p) => p.studio === s.companies[0].label));

  // Compare shoot quote against solo film of same budget
  const director = s.people.find((p) => p.role === "Director" && !p.job && !p.retired);
  const actors = s.people.filter((p) => p.role === "Actor" && !p.job && !p.retired).slice(0, 2);
  const castInput = {
    id: f.id,
    director: director.id,
    actor_1: actors[0].id,
    role_1: "Lead",
    actor_2: actors[1].id,
    role_2: "Supporting",
    budget: 10000,
    weeks: 6,
  };
  const coProdQuote = quote(s, castInput);
  // Temporarily check solo quote on a fresh film
  const { s: sSolo, film: fSolo } = makeFilm(s, "Solo Comparison", 10000);
  const soloQuote = quote(sSolo, { ...castInput, id: fSolo.id });
  assert.ok(
    Math.abs(coProdQuote.remaining - Math.round(soloQuote.remaining * 0.5)) <= 2,
    "Player should only pay 50% of production shoot cost on 50% budget split",
  );

  // Move co-production to Marketing stage and verify 40% marketing split & 60% receipts split
  f.stage = "Marketing";
  f.quality = 80;
  f.script = 80;
  f.writer = s.people.find((p) => p.role === "Writer").id;
  f.cast = [director.id, actors[0].id, actors[1].id];
  f.chemistry = 10;
  const cashBeforeMkt = s.cash;
  s = command(s, "market", { id: f.id, wait: 4, ads: 2000, strategy: "Wide" });
  f = s.films.find((x) => x.id === f.id);
  // Player should have paid 40% of 2000 = 800 for ads (+ 40% of distribution)
  assert.equal(f.adsPaid, 800, "Marketing ads outlay must match 40% marketing split");
  assert.ok(s.cash > cashBeforeMkt - 2000, "Total marketing + distribution must be discounted by split");

  // Advance through theatrical run
  s = command(s, "advance", { weeks: 10 });
  f = s.films.find((x) => x.id === f.id);
  const ww = gross(f);
  assert.ok(ww > 0, "Co-production should generate worldwide box office");

  // Verify receipts reflect ~60% of 45% theatrical rentals (not 100%)
  const rentalRows = s.ledger.filter(([, type, , fid]) => fid === f.id && type === "Theatrical rentals");
  const totalRentalCash = rentalRows.reduce((n, r) => n + r[2], 0);
  const expectedRentalCash = Math.round(ww * 0.45 * 0.6);
  assert.ok(
    Math.abs(totalRentalCash - expectedRentalCash) < Math.max(50, expectedRentalCash * 0.05),
    "Player theatrical receipts should match 60% split",
  );

  // Zero WW gross double-counting across industry records & filmographies
  const matchingInAll = all(s).filter((x) => x.title === "Spider-Man: Shared Horizon");
  assert.equal(matchingInAll.length, 1, "Co-production must appear ONCE in all(s) industry totals");
  const rk = rankings(s);
  const matchingInRankings = (rk.Worldwide || []).filter((r) => r.label.includes("Spider-Man: Shared Horizon"));
  assert.equal(matchingInRankings.length, 1, "Co-production must appear ONCE in Worldwide rankings");

  // Appears in BOTH studios' filmographies with Co-Production badge
  const playerFilmo = studioFilmography(s, -1);
  const partnerFilmo = studioFilmography(s, 0);
  assert.ok(playerFilmo.some((x) => x.id === f.id && x.isCoProduction && x.coProdBadge.includes("60%")));
  assert.ok(partnerFilmo.some((x) => x.id === f.id && x.isCoProduction && x.coProdBadge.includes("40%")));
});

test("6: Bulk production management, bottlenecks, visual release calendar, expiration alerts & financial commitments", () => {
  let s = makeWorld(90000);
  let f1, f2;
  ({ s, film: f1 } = makeFilm(s, "Bulk Alpha", 3000));
  ({ s, film: f2 } = makeFilm(s, "Bulk Beta", 3500));

  s = command(s, "bulkProduction", { filmIds: [f1.id, f2.id], op: "setPriority", priority: "High" });
  s = command(s, "bulkProduction", { filmIds: [f1.id, f2.id], op: "setMarketingTier", tier: "Tentpole" });
  s = command(s, "bulkProduction", { filmIds: [f1.id, f2.id], op: "toggleAutoLicense", enabled: true });

  for (const id of [f1.id, f2.id]) {
    const f = s.films.find((x) => x.id === id);
    assert.equal(f.priority, "High");
    assert.equal(f.marketingTier, "Tentpole");
    assert.equal(f.autoLicense, true);
  }

  // Toggle hold -> shows up in productionBottlenecks
  s = command(s, "bulkProduction", { filmIds: [f1.id], op: "toggleHold", hold: true });
  const bottlenecks = productionBottlenecks(s);
  assert.ok(bottlenecks.some((b) => b.filmId === f1.id && b.reason.includes("hold")));

  // Visual release calendar: schedule player film on same week as a rival release to verify conflict detection
  const rivalRelease = s.competition.find((x) => x.release > s.week);
  const pf = s.films.find((x) => x.id === f2.id);
  pf.release = rivalRelease ? rivalRelease.release : s.week + 10;
  pf.stage = "Scheduled";
  const cal = buildVisualReleaseCalendar(s, {
    year: s.year + Math.floor(pf.release / 52),
  });
  assert.equal(cal.months.length, 12);
  assert.equal(cal.quarters.length, 4);
  assert.ok(cal.totalPlayerReleases >= 1);
  if (rivalRelease) {
    assert.ok(cal.totalConflicts >= 1, "Expected conflict warning when sharing week with rival release");
  }

  // Contract expiration notifications: add expiring agreement + expiring IP right
  s.agreements.push({
    id: 999,
    person: 0,
    kind: "Multi-picture",
    status: "Active",
    start: s.week,
    end: s.week + 10,
    pictures: 3,
    used: 1,
    salary: 400,
  });
  if (s.empire.ips[0]) {
    s.empire.ips[0].deal = "License";
    s.empire.ips[0].end = s.week + 8;
  }
  const alerts = getContractExpirationAlerts(s, 26);
  assert.ok(alerts.some((a) => a.kind === "Talent Agreement"));
  assert.ok(alerts.some((a) => a.kind === "IP Rights"));

  // Upcoming financial commitments calendar
  const comm = getFinancialCommitments(s, 26);
  assert.ok(comm.byPeriod.next4Weeks > 0);
  assert.ok(comm.byPeriod.next13Weeks >= comm.byPeriod.next4Weeks);
  assert.ok(comm.byPeriod.next26Weeks >= comm.byPeriod.next13Weeks);
  assert.ok(comm.buckets.length >= 6);
});

test("7: Automatic licensing renewals & Branded Financial Reports", () => {
  let s = makeWorld(80000);
  let f;
  ({ s, film: f } = makeFilm(s, "Evergreen Catalog Hit", 4000));
  const target = s.films.find((x) => x.id === f.id);
  target.stage = "Library";
  target.release = 0;
  target.license = 1;
  target.dom = 50000;
  target.int = 60000;
  target.audienceScore = 82;
  target.critics = 78;
  target.deals = [];
  target.offers = [];

  // Enable studio-wide auto-licensing and advance 2 weeks
  s = command(s, "setAutoLicenseDefault", { enabled: true });
  assert.equal(s.corporate.autoLicenseDefault, true);
  s = command(s, "advance", { weeks: 2 });

  const updated = s.films.find((x) => x.id === f.id);
  assert.ok((updated.deals || []).some((d) => d.autoRenewed), "Library film should auto-renew licensing deal");
  assert.ok(s.corporate.autoLicenseLog.length >= 1, "Auto-license log should record renewal");
  assert.ok(s.ledger.some(([, type]) => String(type).startsWith("Auto-License · ")));

  // Branded Financial Report (Quarterly, Annual, All-Time)
  for (const period of ["Quarterly", "Annual", "All-Time"]) {
    const rep = generateFinancialReport(s, period);
    assert.equal(rep.branding.studio, s.studio);
    assert.equal(rep.branding.period, period);
    assert.equal(rep.balanceSheet.reconciles, true);
    const txt = formatFinancialReportText(rep);
    assert.match(txt, /EXECUTIVE FINANCIAL REPORT/);
    assert.match(txt, /INCOME STATEMENT/);
    assert.match(txt, /BALANCE SHEET/);
    assert.match(txt, /CASH FLOW SUMMARY/);
  }
});

test("8: Idempotent save migration preserves pre-Phase-3A saves without mutating historical films or advancing RNG", () => {
  let s = makeWorld(60000);
  const { s: s2, film } = makeFilm(s, "Legacy Classic", 3000);
  s = s2;
  const f = s.films.find((x) => x.id === film.id);
  f.stage = "Library";
  f.dom = 25000;
  f.int = 30000;

  // Simulate pre-Phase-3A save by deleting s.corporate
  delete s.corporate;
  const seedBefore = s.seed;
  const peopleCountBefore = s.people.length;

  migrate(s);
  assert.ok(s.corporate, "migrate(s) must initialize s.corporate");
  assert.equal(s.seed, seedBefore, "migrate(s) must NOT advance RNG");
  assert.equal(s.people.length, peopleCountBefore);
  assert.equal(s.films.find((x) => x.id === film.id).dom, 25000, "Historical films must not be mutated");

  const snap1 = JSON.stringify(s.corporate);
  migrate(s);
  assert.equal(JSON.stringify(s.corporate), snap1, "migrate(s) must be idempotent");
});
