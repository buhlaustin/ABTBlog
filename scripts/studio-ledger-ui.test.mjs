import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { date } from "../work/studio-empire/world.js";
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
  ledgerCategory,
  ledgerPanel,
  ledgerSum,
  queryLedger,
  signedExact,
} from "../work/studio-empire/ledger-ui.js";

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
  assert.equal(renewalLicense.account, "TV Renewal License · Red Lantern");
  assert.equal(renewalLicense.project, "Glass Orchard S2");

  const renewalDeposit = tvRows.find((r) => r.type === "TV Renewal · Glass Orchard S2");
  assert.ok(renewalDeposit);
  assert.equal(renewalDeposit.account, "TV Renewal · Production Deposit");
  assert.equal(renewalDeposit.project, "Glass Orchard S2");

  const s1License = tvRows.find((r) => r.type.startsWith("TV License Upfront · Glass Orchard S1"));
  assert.ok(s1License);
  assert.equal(s1License.account, "TV License Upfront · Amber Circuit");
  assert.equal(s1License.project, "Glass Orchard S1");

  const renamed = tvRows.find((r) => r.type.includes("Harbor Watch") && r.type.startsWith("TV Greenlight"));
  assert.ok(renamed);
  assert.equal(renamed.account, "TV Greenlight · Production Deposit");
  assert.equal(renamed.project, "Harbor Watch Reborn S1");

  const airing = tvRows.find((r) => r.type === "TV Broadcast/License · Glass Orchard S1");
  if (airing) {
    assert.equal(airing.account, "TV Broadcast/License · Amber Circuit");
    assert.equal(airing.project, "Glass Orchard S1");
  }
  const prod = tvRows.find((r) => r.type.startsWith("TV Production · Copper Hour"));
  assert.ok(prod);
  assert.equal(prod.account, "TV Production");
  const wrap = tvRows.find((r) => r.type.startsWith("TV Production Wrap ·"));
  if (wrap) assert.equal(wrap.account, "TV Production Wrap");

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
  assert.match(html, /TV Renewal License · Red Lantern/);
  assert.match(html, /Glass Orchard S2/);
  assert.equal(snapshotLedger(s), before);

  const legacy = migrate(JSON.parse(JSON.stringify(s)));
  invalidateLedgerCache();
  const legacyRow = decorateLedger(legacy).find((r) => r.type === "TV Renewal License · Glass Orchard S2");
  assert.equal(legacyRow.account, "TV Renewal License · Red Lantern");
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
});
