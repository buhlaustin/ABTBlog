import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { date, monthIndex } from "../work/studio-empire/world.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { computeAuthoritativeFinancials, classifyLedgerEntry } from "../work/studio-empire/corporate.js";
import {
  LEDGER_CATEGORIES,
  decorateLedger,
  defaultLedgerView,
  invalidateLedgerCache,
  labelLedgerAccount,
  labelLedgerProject,
  labelTvLedgerRow,
  ledgerCalendarQuarter,
  ledgerCalendarYear,
  ledgerCategoriesPresent,
  ledgerCategory,
  ledgerPanel,
  ledgerSum,
  ledgerYearsWithEntries,
  queryLedger,
  signedExact,
} from "../work/studio-empire/ledger-ui.js";
import { resolveReportingWindow } from "../work/studio-empire/corporate.js";

const h = {
  panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  esc: (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"),
  filmLink: (f) => (f ? String(f.title) : "Studio"),
};

function fresh(seed = 41) {
  return create(
    {
      studio: "Ledger House",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: 400000,
    },
    seed,
  );
}

function snapshotLedger(s) {
  return JSON.stringify(s.ledger);
}

test("signed ledger amounts always show a sign and all-time net equals the ledger sum", () => {
  const s = fresh();
  s.ledger.push([1, "Theatrical", 250, 0]);
  s.ledger.push([2, "Marketing", -40, 0]);
  const before = snapshotLedger(s);
  const result = queryLedger(s, defaultLedgerView());
  assert.equal(result.totals.net, ledgerSum(s));
  assert.equal(result.totals.moneyIn - result.totals.moneyOut, ledgerSum(s));
  assert.equal(result.matched.length, s.ledger.length);
  assert.equal(signedExact(250), "+$250,000");
  assert.equal(signedExact(-40), "-$40,000");
  const html = ledgerPanel(s, defaultLedgerView(), h);
  assert.match(html, /\+\$250,000/);
  assert.match(html, /-\$40,000/);
  assert.match(html, /ledger-in/);
  assert.match(html, /ledger-out/);
  assert.equal(snapshotLedger(s), before);
});

test("every ledger row lands in exactly one category and none are hidden without a filter", () => {
  const s = fresh();
  const samples = [
    [1, "Theatrical", 100, 0],
    [1, "TV Broadcast/License · Night Ferry S1", 80, 0],
    [1, "Subscriptions", 50, 0],
    [1, "Streaming", 40, 0],
    [1, "Executive · President Salary", -20, 0],
    [1, "Real estate upkeep & leases", -15, 0],
    [1, "Credit draw", 300, 0],
    [1, "Tax write-off", 12, 0],
    [1, "Overhead & interest", -8, 0],
    [1, "TV advertising", -5, 0],
  ];
  for (const row of samples) s.ledger.push(row);
  const seen = new Set();
  for (const [, type, amount] of s.ledger) {
    const cat = ledgerCategory(type, amount);
    assert.ok(LEDGER_CATEGORIES.includes(cat), type + " -> " + cat);
    seen.add(cat);
  }
  assert.equal(ledgerCategory("TV advertising", -5), "Film");
  assert.equal(ledgerCategory("TV Broadcast/License · Night Ferry S1", 80), "Television");
  assert.equal(ledgerCategory("Overhead & interest", -8), "Overhead");
  const all = queryLedger(s, defaultLedgerView());
  assert.equal(all.matched.length, s.ledger.length);
  const html = ledgerPanel(s, defaultLedgerView(), h);
  assert.match(html, /entries match/);
  assert.doesNotMatch(html, /in-repo|registry|lineage|not a forecast/i);
});

test("filters, sort, grouping, and paging operate on the full match set", () => {
  const s = fresh();
  s.films.push({ id: 9, title: "Copper Line", stage: "Library" });
  for (let i = 1; i <= 40; i++) {
    s.ledger.push([i, i % 2 ? "Theatrical" : "Marketing", i % 2 ? 10 + i : -(5 + i), 9]);
  }
  const newest = queryLedger(s, { ...defaultLedgerView(), sort: "date", dir: "desc" });
  assert.ok(newest.matched[0].week >= newest.matched[1].week);
  const searched = queryLedger(s, { ...defaultLedgerView(), query: "copper" });
  assert.ok(searched.matched.length > 0);
  assert.ok(searched.matched.every((r) => /copper/i.test(r.project)));
  const outgoing = queryLedger(s, { ...defaultLedgerView(), flow: "out" });
  assert.ok(outgoing.matched.every((r) => r.amount < 0));
  assert.equal(outgoing.totals.net, outgoing.matched.reduce((n, r) => n + r.amount, 0));
  const film = queryLedger(s, { ...defaultLedgerView(), category: "Film" });
  assert.ok(film.matched.every((r) => r.category === "Film"));
  const grouped = queryLedger(s, { ...defaultLedgerView(), group: "category" });
  const subtotal = grouped.groups.reduce((n, g) => n + g.totals.net, 0);
  assert.equal(subtotal, grouped.totals.net);
  assert.equal(grouped.totals.net, ledgerSum(s) - queryLedger(s, { ...defaultLedgerView(), category: "Other" }).totals.net + queryLedger(s, { ...defaultLedgerView(), category: "Other" }).totals.net);
  const page1 = queryLedger(s, { ...defaultLedgerView(), page: 1 });
  const page2 = queryLedger(s, { ...defaultLedgerView(), page: 2 });
  assert.equal(page1.pageItems.length, 25);
  assert.ok(page2.pageItems.length > 0);
  assert.ok(page2.pageItems.length <= 25);
  const html = ledgerPanel(s, { ...defaultLedgerView(), query: "no-such-row" }, h);
  assert.match(html, /No entries match these filters/);
});

test("group subtotals add up to the filtered total for month, category, and project", () => {
  const s = fresh();
  s.ledger.push([1, "Theatrical", 100, 0]);
  s.ledger.push([8, "Marketing", -30, 0]);
  s.ledger.push([20, "Credit draw", 50, 0]);
  s.ledger.push([30, "Overhead & interest", -10, 0]);
  for (const group of ["month", "category", "project"]) {
    const result = queryLedger(s, { ...defaultLedgerView(), group });
    const sum = result.groups.reduce((n, g) => n + g.totals.net, 0);
    assert.equal(sum, result.totals.net, group);
    assert.equal(result.totals.net, ledgerSum(s));
  }
});

test("display labels do not change ledger rows or financial report totals", () => {
  let s = fresh(19);
  s = command(s, "advance", { weeks: 3 });
  const beforeLedger = snapshotLedger(s);
  const beforeFin = computeAuthoritativeFinancials(s, { period: "lifetime", scope: "consolidated" });
  decorateLedger(s);
  queryLedger(s, { ...defaultLedgerView(), category: "Film", group: "month" });
  ledgerPanel(s, defaultLedgerView(), h);
  const afterFin = computeAuthoritativeFinancials(s, { period: "lifetime", scope: "consolidated" });
  assert.equal(snapshotLedger(s), beforeLedger);
  assert.equal(afterFin.incomeStatement.totalRevenue, beforeFin.incomeStatement.totalRevenue);
  assert.equal(afterFin.incomeStatement.totalExpenses, beforeFin.incomeStatement.totalExpenses);
  assert.equal(afterFin.cashFlow.closingCash, beforeFin.cashFlow.closingCash);
  assert.equal(classifyLedgerEntry("TV Renewal License · Glass Orchard S2", 200).bucket, "television");
});

test("television rows relabel from invented shows, renamed titles, and season networks", () => {
  let s = fresh(19);
  const titles = [
    ["Harbor Watch", "Broadcast/Cable", "Northline"],
    ["Copper Hour", "Third-Party License", "Bluebird Play"],
    ["Glass Orchard", "Broadcast/Cable", "Amber Circuit"],
  ];
  for (const [title, distribution, partner] of titles) {
    s = command(s, "createTvSeries", {
      title,
      format: "Ongoing Series",
      genre: "Drama",
      episodes: 4,
      budgetPerEpisode: 1400,
      distribution,
      partner,
    });
  }
  for (let i = 0; i < 80; i++) {
    for (const show of s.television.series) {
      const season = show.seasons[0];
      if (season.stage === "Ready to Release") s = command(s, "releaseTvSeason", { seriesId: show.id });
    }
    if (s.television.series.every((show) => show.seasons[0].stage === "Completed")) break;
    s = command(s, "advance", { weeks: 1 });
  }
  const orchard = s.television.series.find((x) => x.title === "Glass Orchard");
  s = command(s, "renewTvSeries", {
    seriesId: orchard.id,
    distribution: "Broadcast/Cable",
    partner: "Red Lantern",
  });
  const harbor = s.television.series.find((x) => x.title === "Harbor Watch");
  harbor.titleHistory = [harbor.title];
  harbor.title = "Harbor Watch Reborn";
  s = command(s, "syndicateTvSeries", { seriesId: harbor.id, partner: "Night Desk" });
  for (let i = 0; i < 16; i++) s = command(s, "advance", { weeks: 1 });

  const before = snapshotLedger(s);
  invalidateLedgerCache();
  const rows = decorateLedger(s);
  const tvRows = rows.filter((r) => /^TV (Greenlight|License Upfront|Renewal License|Renewal|Production Wrap|Production|Broadcast\/License|Syndication Upfront|Syndication)\b/.test(r.type));
  assert.ok(tvRows.length > 8, "fixture must include several TV ledger types");

  const typesSeen = new Set();
  for (const row of tvRows) {
    typesSeen.add(row.type.split(" · ")[0]);
    const labeled = labelTvLedgerRow(s, row.type);
    assert.equal(labeled.matched, true, row.type);
    assert.equal(row.account, labeled.account);
    assert.notEqual(row.project, "Studio", row.type);
    assert.doesNotMatch(row.account, /Harbor Watch|Copper Hour|Glass Orchard|Harbor Watch Reborn/);
  }

  const renewalLicense = tvRows.find((r) => r.type === "TV Renewal License · Glass Orchard S2");
  assert.ok(renewalLicense, "renewal license row exists");
  assert.equal(renewalLicense.account, "TV Renewal License · Red Lantern · S2");
  assert.equal(renewalLicense.project, "Glass Orchard");

  const renewalDeposit = tvRows.find((r) => r.type === "TV Renewal · Glass Orchard S2");
  assert.ok(renewalDeposit);
  assert.equal(renewalDeposit.account, "TV Renewal · Production Deposit · S2");
  assert.equal(renewalDeposit.project, "Glass Orchard");

  const s1License = tvRows.find((r) => r.type.startsWith("TV License Upfront · Glass Orchard S1"));
  assert.ok(s1License);
  assert.equal(s1License.account, "TV License Upfront · Amber Circuit · S1");
  assert.equal(s1License.project, "Glass Orchard");

  const renamed = tvRows.find((r) => r.type.includes("Harbor Watch") && r.type.startsWith("TV Greenlight"));
  assert.ok(renamed);
  assert.equal(renamed.account, "TV Greenlight · Production Deposit · S1");
  assert.equal(renamed.project, "Harbor Watch Reborn");

  const airing = tvRows.find((r) => r.type === "TV Broadcast/License · Glass Orchard S1");
  if (airing) {
    assert.equal(airing.account, "TV Broadcast/License · Amber Circuit · S1");
    assert.equal(airing.project, "Glass Orchard");
  }
  const prod = tvRows.find((r) => r.type.startsWith("TV Production · Copper Hour"));
  assert.ok(prod);
  assert.equal(prod.account, "TV Production · S1");
  const wrap = tvRows.find((r) => r.type.startsWith("TV Production Wrap ·"));
  if (wrap) assert.match(wrap.account, /^TV Production Wrap · S\d+$/);

  const syndUp = tvRows.find((r) => r.type.startsWith("TV Syndication Upfront · Harbor Watch"));
  assert.ok(syndUp);
  assert.equal(syndUp.account, "TV Syndication Upfront · Night Desk");
  assert.equal(syndUp.project, "Harbor Watch Reborn");

  assert.ok(typesSeen.has("TV Greenlight"));
  assert.ok(typesSeen.has("TV License Upfront"));
  assert.ok(typesSeen.has("TV Renewal"));
  assert.ok(typesSeen.has("TV Renewal License"));
  assert.ok(typesSeen.has("TV Production"));

  const unmatched = labelTvLedgerRow(s, "TV Renewal License · Unknown Serial S4");
  assert.equal(unmatched.matched, false);
  assert.equal(unmatched.account, "TV Renewal License · Unknown Serial S4");
  assert.equal(labelLedgerAccount(s, "TV Renewal License · Unknown Serial S4"), "TV Renewal License · Unknown Serial S4");

  const html = ledgerPanel(s, { ...defaultLedgerView(), category: "Television", query: "Red Lantern" }, h);
  assert.match(html, /TV Renewal License · Red Lantern · S2/);
  assert.match(html, /Glass Orchard/);
  assert.doesNotMatch(html, /Glass Orchard S2/);
  assert.equal(snapshotLedger(s), before);

  const legacy = migrate(JSON.parse(JSON.stringify(s)));
  invalidateLedgerCache();
  const legacyRow = decorateLedger(legacy).find((r) => r.type === "TV Renewal License · Glass Orchard S2");
  assert.equal(legacyRow.account, "TV Renewal License · Red Lantern · S2");
  assert.equal(legacyRow.project, "Glass Orchard");
});

test("display categories stay the same for money in and money out", () => {
  const pairs = [
    ["Private Placement · Northline Capital", "Financing"],
    ["Startup Financing · Harbor Fund", "Financing"],
    ["Distribution credit interest", "Financing"],
    ["Corporate Card interest", "Financing"],
    ["Corporate Bond Coupon · Series A", "Financing"],
    ["IP License Upfront · Atlas Folio (World)", "Licensing"],
    ["IP Royalties · Atlas Folio (World)", "Licensing"],
  ];
  for (const [type, category] of pairs) {
    assert.equal(ledgerCategory(type, 250), category, type + " in");
    assert.equal(ledgerCategory(type, -250), category, type + " out");
  }
  const before = classifyLedgerEntry("Distribution credit interest", -40);
  assert.equal(before.section, "operatingExpense");
});

test("grouped pages count entries only and repeat a continued group header", () => {
  const s = fresh();
  s.ledger = [];
  for (let i = 1; i <= 40; i++) {
    s.ledger.push([i, "Theatrical", 10, 0]);
  }
  const page1 = queryLedger(s, { ...defaultLedgerView(), group: "project", page: 1 });
  const page2 = queryLedger(s, { ...defaultLedgerView(), group: "project", page: 2 });
  assert.equal(page1.totals.count, 40);
  assert.equal(page1.totalPages, 2);
  assert.equal(page1.pageItems.filter((x) => x.kind === "row").length, 25);
  assert.equal(page2.pageItems.filter((x) => x.kind === "row").length, 15);
  assert.equal(page2.pageItems[0].kind, "group");
  assert.equal(page2.start, 25);
  const html = ledgerPanel(s, { ...defaultLedgerView(), group: "project", page: 2 }, h);
  assert.match(html, /Showing 26–40 of 40/);
  assert.match(html, /ledger-amount/);
  assert.equal(page1.groups[0].totals.net, 400);
});

test("film, property, and subsidiary names replace Studio when the row can be matched", () => {
  const s = fresh();
  s.films.push({ id: 3, title: "Silver Pier", stage: "Library" });
  s.ledger.push([1, "Marketing", -20, 3]);
  s.ledger.push([1, "IP Acquisition · Atlas Folio", -50, 0]);
  s.ledger.push([1, "Subsidiary catalog · North Label", 25, 0]);
  s.ledger.push([1, "Overhead & interest", -9, 0]);
  assert.equal(labelLedgerProject(s, "Marketing", 3), "Silver Pier");
  assert.equal(labelLedgerProject(s, "IP Acquisition · Atlas Folio", 0), "Atlas Folio");
  assert.equal(labelLedgerProject(s, "Subsidiary catalog · North Label", 0), "North Label");
  assert.equal(labelLedgerProject(s, "Overhead & interest", 0), "Studio");
});

function nearDuplicateProjects(projects) {
  const names = [...new Set(projects.filter((name) => name && name !== "Studio"))];
  const hits = [];
  for (const base of names) {
    for (const other of names) {
      if (base === other) continue;
      if (other.startsWith(base + " S") && / S\d+$/.test(other)) hits.push(base + " | " + other);
      if (other.startsWith(base + " (") && other.endsWith(")")) hits.push(base + " | " + other);
      if (other.startsWith(base + " · S") && / · S\d+$/.test(other)) hits.push(base + " | " + other);
    }
  }
  return hits;
}

test("project filter keeps one name per property, show, IP, and subsidiary", () => {
  const s = fresh();
  s.realEstate = {
    assets: [
      { id: 1, name: "Abbey Scoring Stage", type: "recording_studio", tier: 4 },
      { id: 2, name: "Dual LED Volume Complex", type: "virtual_production", tier: 2 },
    ],
  };
  s.television = {
    series: [
      {
        id: 1,
        title: "Glass Orchard",
        titleHistory: [],
        seasons: [
          { seasonNumber: 1, partner: "Amber Circuit" },
          { seasonNumber: 2, partner: "Red Lantern" },
        ],
      },
    ],
  };
  s.ipPortfolio = { entries: [{ id: "ip_1", title: "Atlas Folio" }] };
  s.empire = { ...(s.empire || {}), ips: [{ id: 1, title: "Atlas Folio" }] };
  s.corporate = {
    ...(s.corporate || {}),
    subsidiaries: [{ id: 1, name: "North Label" }],
    ipCatalogs: [{ id: "atlas", name: "Atlas Folio" }],
  };
  s.films.push({ id: 9, title: "Silver Pier", stage: "Library" });
  s.ledger = [
    [1, "Real estate · Purchase Abbey Scoring Stage", -80, 0],
    [2, "Real estate · Upgrade Abbey Scoring Stage (Tier 4)", -40, 0],
    [3, "Real estate · Sale of Abbey Scoring Stage", 50, 0],
    [4, "Facility · LED Volume Stage", -20, 0],
    [5, "Facility · Dual LED Volume Complex", -30, 0],
    [6, "TV Greenlight · Glass Orchard S1", -15, 0],
    [7, "TV Renewal License · Glass Orchard S2", 25, 0],
    [8, "TV Production · Glass Orchard S2", -10, 0],
    [9, "IP Acquisition · Atlas Folio", -60, 0],
    [10, "IP · Atlas Folio", -12, 0],
    [11, "IP upgrade · Atlas Folio (Worldwide)", -8, 0],
    [12, "IP License Upfront · Atlas Folio (World)", 18, 0],
    [13, "IP Royalties · Atlas Folio (World)", 6, 0],
    [14, "Original IP Commission · Atlas Folio", -9, 0],
    [15, "Subsidiary formation · North Label", -5, 0],
    [16, "Subsidiary catalog · North Label", 11, 0],
    [17, "Subsidiary Divestiture · North Label", 22, 0],
    [18, "Studio Acquisition · Rival House", -90, 0],
    [19, "Acquisition Cash · Rival House", -30, 0],
    [20, "Marketing", -7, 9],
    [21, "Festival advance", 14, 9],
    [22, "Office Upgrade · Studio HQ Building", -16, 0],
    [23, "Office Consolidation Exit Fee · Shared Co-Working Suite", -4, 0],
  ];
  invalidateLedgerCache();

  assert.equal(labelLedgerProject(s, "Real estate · Purchase Abbey Scoring Stage", 0), "Abbey Scoring Stage");
  assert.equal(labelLedgerProject(s, "Real estate · Upgrade Abbey Scoring Stage (Tier 4)", 0), "Abbey Scoring Stage");
  assert.equal(labelLedgerProject(s, "TV Renewal License · Glass Orchard S2", 0), "Glass Orchard");
  assert.equal(labelTvLedgerRow(s, "TV Renewal License · Glass Orchard S2").account, "TV Renewal License · Red Lantern · S2");
  assert.equal(labelLedgerProject(s, "IP upgrade · Atlas Folio (Worldwide)", 0), "Atlas Folio");
  assert.equal(labelLedgerProject(s, "IP License Upfront · Atlas Folio (World)", 0), "Atlas Folio");
  assert.equal(labelLedgerProject(s, "Facility · LED Volume Stage", 0), "Dual LED Volume Complex");
  assert.equal(labelLedgerProject(s, "Office Upgrade · Studio HQ Building", 0), "Headquarters");

  const result = queryLedger(s, defaultLedgerView());
  const abbey = queryLedger(s, { ...defaultLedgerView(), project: "Abbey Scoring Stage" });
  assert.equal(abbey.matched.length, 3);
  assert.ok(abbey.matched.some((row) => row.type === "Real estate · Purchase Abbey Scoring Stage"));
  assert.ok(abbey.matched.some((row) => row.type === "Real estate · Upgrade Abbey Scoring Stage (Tier 4)"));
  const orchard = queryLedger(s, { ...defaultLedgerView(), project: "Glass Orchard" });
  assert.equal(orchard.matched.length, 3);
  assert.deepEqual(nearDuplicateProjects(result.projects), []);
  assert.ok(result.projects.includes("Abbey Scoring Stage"));
  assert.ok(!result.projects.includes("Abbey Scoring Stage (Tier 4)"));
  assert.ok(result.projects.includes("Glass Orchard"));
  assert.ok(!result.projects.includes("Glass Orchard S1"));
  assert.ok(!result.projects.includes("Glass Orchard S2"));
  assert.ok(result.projects.includes("Atlas Folio"));
  assert.ok(!result.projects.includes("Atlas Folio (Worldwide)"));
  assert.ok(!result.projects.includes("Atlas Folio (World)"));

  const html = ledgerPanel(s, { ...defaultLedgerView(), project: "Abbey Scoring Stage" }, h);
  assert.match(html, /Real estate · Purchase Abbey Scoring Stage/);
  assert.match(html, /Real estate · Upgrade Abbey Scoring Stage \(Tier 4\)/);
  assert.match(html, /<option value="Abbey Scoring Stage"/);
  assert.doesNotMatch(html, /Abbey Scoring Stage \(Tier 4\)<\/option>/);
});

test("ledger dates use the game calendar and 50,000 rows stay page-sized", () => {
  const s = fresh();
  s.ledger = [];
  for (let i = 0; i < 50000; i++) {
    s.ledger.push([(i % 80) + 1, i % 2 ? "Theatrical" : "Marketing", i % 2 ? 3 : -2, 0]);
  }
  invalidateLedgerCache();
  const t0 = Date.now();
  const result = queryLedger(s, defaultLedgerView());
  const html = ledgerPanel(s, defaultLedgerView(), h);
  const elapsed = Date.now() - t0;
  assert.equal(result.matched.length, 50000);
  assert.equal(result.totals.net, ledgerSum(s));
  assert.equal((html.match(/<tr>/g) || []).length, 26);
  assert.ok(elapsed < 1500, "ledger query+render took " + elapsed + "ms");
  assert.match(html, new RegExp(date(s, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("ledger UI source stays in its own module and ui.js persists view state", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  const ledger = readFileSync(new URL("../work/studio-empire/ledger-ui.js", import.meta.url), "utf8");
  assert.match(ui, /ledgerView/);
  assert.equal((ui.match(/ledgerQuery/g) || []).length >= 2, true);
  assert.equal((ui.match(/if \(name === "ledgerQuery"\)/g) || []).length, 1);
  assert.doesNotMatch(ui, /e\.target\.name === "ledgerQuery"/);
  assert.match(ui, /ledgerSearchActive/);
  assert.match(ledger, /classifyLedgerEntry/);
  assert.doesNotMatch(ledger, /NBC|Netflix|HBO|Harbor Watch/);
  const html = ledgerPanel(fresh(), defaultLedgerView(), h);
  assert.match(html, /data-ledger-toolbar/);
  assert.match(html, /Clear Filters/);
  assert.match(html, /Money In/);
  assert.match(html, /This Quarter/);
  assert.match(html, /This Year/);
  assert.match(html, /Last Year/);
  assert.match(html, /All Time/);
  assert.match(html, /Any year/);
  assert.match(html, /Any quarter/);
  assert.doesNotMatch(html, /ledgerFromWeek|ledgerToWeek|Last 52/);
  assert.match(ui, /ledgerYear/);
  assert.match(ui, /ledgerQuarter/);
  assert.doesNotMatch(ui, /ledgerFromWeek|ledgerToWeek/);
});

function multiYearSave({ year = 2026, week = 120, mode } = {}) {
  const s = create(
    {
      studio: "Ledger House",
      producer: "Austin Buhl",
      year,
      level: 1,
      cash: 400000,
      ...(mode ? { mode } : {}),
    },
    41,
  );
  s.week = week;
  s.ledger = [
    [0, "Capital", 400000, 0],
    [4, "Theatrical", 80, 0],
    [20, "Marketing", -12, 0],
    [40, "Overhead & interest", -9, 0],
    [52, "Festival advance", 30, 0],
    [60, "Festival advance repayment", -30, 0],
    [80, "Subscriptions", 15, 0],
    [110, "Credit draw", 50, 0],
    [week, "TV advertising", -6, 0],
  ];
  invalidateLedgerCache();
  return s;
}

function weeksInReportingWindow(s, period) {
  const win = resolveReportingWindow(s, { period });
  return (s.ledger || [])
    .map((row) => Number(row[0]) || 0)
    .filter((week) => week > win.afterWeek && week <= win.endWeek);
}

test("ledger calendar year and quarter match the Date column", () => {
  const s = fresh();
  s.year = 2020;
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  for (let w = 0; w <= 260; w++) {
    const label = date(s, w);
    const year = Number(label.match(/ (\d{4}) · /)[1]);
    const month = months.findIndex((name) => label.startsWith(name));
    assert.equal(ledgerCalendarYear(s, w), year, "year at week " + w + " · " + label);
    assert.equal(ledgerCalendarQuarter(w), Math.floor(monthIndex(w) / 3) + 1, "quarter at week " + w);
    assert.equal(ledgerCalendarQuarter(w), Math.floor(month / 3) + 1, "quarter from date month at week " + w);
  }
  assert.equal(date(s, 52), "January 2021 · W01");
  assert.equal(ledgerCalendarYear(s, 52), 2021);
  assert.equal(ledgerCalendarQuarter(52), 1);
});

test("period buttons follow the game reporting windows on a multi-year save", () => {
  const s = multiYearSave({ year: 2026, week: 120 });
  const before = snapshotLedger(s);
  const cases = [
    ["quarter", "current_quarter"],
    ["year", "calendar"],
    ["lastYear", "calendar"],
    ["all", "lifetime"],
  ];
  for (const [period, reportPeriod] of cases) {
    const result = queryLedger(s, { ...defaultLedgerView(), period });
    if (period === "all") {
      assert.equal(result.matched.length, s.ledger.length, period);
      assert.equal(result.totals.net, ledgerSum(s));
    } else if (period === "year" || period === "lastYear") {
      const currentYear = ledgerCalendarYear(s, s.week);
      const want = period === "year" ? currentYear : currentYear - 1;
      assert.ok(result.matched.every((r) => ledgerCalendarYear(s, r.week) === want), period);
      const expected = (s.ledger || [])
        .map((row) => Number(row[0]) || 0)
        .filter((week) => ledgerCalendarYear(s, week) === want)
        .sort((a, b) => a - b);
      assert.deepEqual(
        result.matched.map((r) => r.week).sort((a, b) => a - b),
        expected,
        period,
      );
    } else {
      const expected = weeksInReportingWindow(s, reportPeriod);
      assert.deepEqual(
        result.matched.map((r) => r.week).sort((a, b) => a - b),
        expected.sort((a, b) => a - b),
        period,
      );
    }
    const html = ledgerPanel(s, { ...defaultLedgerView(), period }, h);
    assert.match(html, new RegExp('data-id="' + period + '"[^>]*>' + (period === "quarter" ? "This Quarter" : period === "year" ? "This Year" : period === "lastYear" ? "Last Year" : "All Time")));
  }
  const early = multiYearSave({ year: 2026, week: 10 });
  const lastYearEarly = queryLedger(early, { ...defaultLedgerView(), period: "lastYear" });
  assert.equal(lastYearEarly.matched.length, 0);
  assert.equal(lastYearEarly.totals.count, 0);
  const htmlEarly = ledgerPanel(early, { ...defaultLedgerView(), period: "lastYear" }, h);
  assert.match(htmlEarly, /No entries match these filters/);
  assert.doesNotMatch(htmlEarly, /error/i);
  assert.equal(snapshotLedger(s), before);
});

test("sandbox saves that start in 2020 list those calendar years and honor year and quarter selects", () => {
  const s = multiYearSave({ year: 2020, week: 120, mode: "Sandbox" });
  assert.equal(s.year, 2020);
  const years = ledgerYearsWithEntries(s);
  assert.deepEqual(years, [2022, 2021, 2020]);
  assert.equal(ledgerCalendarYear(s, 0), 2020);
  assert.equal(ledgerCalendarYear(s, 52), 2021);
  assert.equal(ledgerCalendarYear(s, 53), 2021);
  assert.equal(date(s, 52), "January 2021 · W01");
  assert.equal(ledgerCalendarQuarter(0), 1);
  assert.equal(ledgerCalendarQuarter(52), 1);
  const html = ledgerPanel(s, defaultLedgerView(), h);
  assert.match(html, /<option value="2022"/);
  assert.match(html, /<option value="2021"/);
  assert.match(html, /<option value="2020"/);
  assert.match(html, /Any year/);
  assert.match(html, /name="ledgerQuarter" disabled/);
  const yearOnly = queryLedger(s, { ...defaultLedgerView(), year: "2021" });
  assert.ok(yearOnly.matched.length > 0);
  assert.ok(yearOnly.matched.every((r) => ledgerCalendarYear(s, r.week) === 2021));
  const q2 = queryLedger(s, { ...defaultLedgerView(), year: "2020", quarter: "2" });
  assert.ok(q2.matched.every((r) => ledgerCalendarYear(s, r.week) === 2020 && ledgerCalendarQuarter(r.week) === 2));
  const picked = ledgerPanel(s, { ...defaultLedgerView(), year: "2020", quarter: "2", period: "year" }, h);
  assert.match(picked, /<option value="2020" selected>/);
  assert.match(picked, /<option value="2" selected>/);
  assert.doesNotMatch(picked, /name="ledgerQuarter" disabled/);
  assert.doesNotMatch(picked, /data-id="year" class="selected"|class="selected" data-id="year"/);
  const stale = queryLedger(s, { period: "custom", fromWeek: "3", toWeek: "9" });
  const staleTrailing = queryLedger(s, { period: "trailing52" });
  assert.equal(staleTrailing.view.period, "all");
  assert.equal(stale.view.period, "all");
  assert.equal(stale.view.fromWeek, undefined);
  assert.equal(stale.matched.length, s.ledger.length);
  const missingYear = queryLedger(s, { ...defaultLedgerView(), year: "1999", quarter: "1" });
  assert.equal(missingYear.view.year, "");
  assert.equal(missingYear.matched.length, s.ledger.length);
});

test("category list shows only categories present in the whole ledger", () => {
  const s = fresh();
  s.ledger = [
    [0, "Capital", 400000, 0],
    [1, "Theatrical", 40, 0],
    [2, "Overhead & interest", -8, 0],
    [3, "Festival advance", 12, 0],
  ];
  invalidateLedgerCache();
  const present = ledgerCategoriesPresent(s);
  assert.deepEqual(present, ["Film", "Financing", "Overhead"]);
  const html = ledgerPanel(s, defaultLedgerView(), h);
  assert.match(html, /All categories/);
  assert.match(html, />Film</);
  assert.match(html, />Overhead</);
  assert.match(html, />Financing</);
  assert.doesNotMatch(html, />Television</);
  assert.doesNotMatch(html, />Payroll</);
  const filtered = ledgerPanel(s, { ...defaultLedgerView(), category: "Film", query: "zzzz" }, h);
  assert.match(filtered, />Overhead</);
  assert.match(filtered, />Financing</);
  const missing = queryLedger(s, { ...defaultLedgerView(), category: "Television" });
  assert.equal(missing.view.category, "all");
  assert.equal(missing.matched.length, 4);
});

test("reclassified ledger rows land in the corrected display categories", () => {
  const pairs = [
    ["Overhead & interest", "Overhead"],
    ["Festival advance", "Film"],
    ["Festival advance repayment", "Film"],
    ["Operating Expenses · Employee Benefits", "Overhead"],
    ["Operating Expenses · Culture Initiatives", "Overhead"],
    ["R&D · Workflow Automation L1", "Overhead"],
    ["Novux R&D · StageCraft", "Overhead"],
    ["Digital rental · Northstar", "Licensing"],
    ["Physical media · Northstar", "Licensing"],
    ["Merchandise · Northstar", "Licensing"],
    ["Novux enterprise license · StageCraft (Rival)", "Licensing"],
    ["Franchise sale", "Licensing"],
    ["Digital ads", "Film"],
    ["CinemaCon", "Film"],
    ["testing", "Film"],
    ["Contract appearance · Ada Cole", "Film"],
    ["Indie Auction sale · Rival House", "Film"],
    ["Ownership", "Film"],
  ];
  for (const [type, category] of pairs) {
    assert.equal(ledgerCategory(type, 250), category, type + " in");
    assert.equal(ledgerCategory(type, -250), category, type + " out");
  }
  assert.equal(classifyLedgerEntry("Festival advance", 30).bucket, "thirdPartyLicensing");
  assert.equal(classifyLedgerEntry("Overhead & interest", -8).bucket, "overheadAndInterest");
});

test("all-time ledger totals still equal the sum of the ledger", () => {
  const s = multiYearSave({ year: 2020, week: 120, mode: "Sandbox" });
  const result = queryLedger(s, { ...defaultLedgerView(), period: "all" });
  assert.equal(result.totals.net, ledgerSum(s));
  assert.equal(result.totals.moneyIn - result.totals.moneyOut, ledgerSum(s));
  assert.equal(result.matched.length, s.ledger.length);
  const html = ledgerPanel(s, defaultLedgerView(), h);
  assert.match(html, /All Time/);
});
