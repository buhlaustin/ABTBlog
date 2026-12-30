import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { buildExecutiveOverviewData } from "../work/studio-empire/management.js";
import {
  applyMarketPeriod,
  defaultMarketView,
  executiveOverviewPanel,
  queryMarketCompetitors,
} from "../work/studio-empire/executive-overview-ui.js";
import { money } from "../work/studio-empire/currency.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (cols, rows) => cols + " :: " + (rows.length ? rows.map((r) => r.join(",")).join("; ") : "No entries yet."),
  select: (l, k, opts, v) => "<select name=" + k + ">" + (opts || []).length + ":" + v + "</select>",
  btn: (l, a, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + a + '" data-id="' + id + '">' + l + "</button>",
  form: (action, html, label) => "<form data-action=" + action + ">" + html + "<button>" + label + "</button></form>",
  esc: (x) => String(x ?? ""),
  money,
};

const SAMPLE = [
  { rank: 1, studio: "Walt Disney Pictures", isPlayer: false, annualGross: 900, rolling52WeekGross: 400, lifetimeBoxOffice: 5000, annualMarketShare: 30, rollingShare: 20 },
  { rank: 2, studio: "Universal Pictures", isPlayer: false, annualGross: 700, rolling52WeekGross: 800, lifetimeBoxOffice: 4200, annualMarketShare: 23.33, rollingShare: 40 },
  { rank: 3, studio: "Novux Pictures", isPlayer: true, annualGross: 500, rolling52WeekGross: 500, lifetimeBoxOffice: 500, annualMarketShare: 16.67, rollingShare: 25 },
  { rank: 4, studio: "Searchlight Pictures", isPlayer: false, annualGross: 200, rolling52WeekGross: 50, lifetimeBoxOffice: 1800, annualMarketShare: 6.67, rollingShare: 2.5 },
  { rank: 5, studio: "Zero Hour Films", isPlayer: false, annualGross: 0, rolling52WeekGross: 0, lifetimeBoxOffice: 0, annualMarketShare: 0, rollingShare: 0 },
  { rank: 6, studio: "Quiet Label", isPlayer: false, annualGross: 0, rolling52WeekGross: 10, lifetimeBoxOffice: 90, annualMarketShare: 0, rollingShare: 0.5 },
];

function names(result) {
  return result.rows.map((r) => r.studio);
}

test("search filters studios by name and keeps the player row when it matches", () => {
  const pict = queryMarketCompetitors(SAMPLE, { query: "Pict" });
  assert.deepEqual(names(pict), [
    "Walt Disney Pictures",
    "Universal Pictures",
    "Novux Pictures",
    "Searchlight Pictures",
  ]);
  assert.equal(pict.shown, 4);
  assert.equal(pict.total, 6);
  assert.equal(pict.playerVisible, true);

  const playerOnly = queryMarketCompetitors(SAMPLE, { query: "novux" });
  assert.deepEqual(names(playerOnly), ["Novux Pictures"]);
  assert.equal(playerOnly.playerVisible, true);

  const miss = queryMarketCompetitors(SAMPLE, { query: "no-such-studio" });
  assert.equal(miss.shown, 0);
  assert.equal(miss.playerVisible, false);
});

test("hiding $0 rows uses the selected period and keeps a matching player", () => {
  const annual = queryMarketCompetitors(SAMPLE, { hideZero: true, period: "annual" });
  assert.deepEqual(names(annual), [
    "Walt Disney Pictures",
    "Universal Pictures",
    "Novux Pictures",
    "Searchlight Pictures",
  ]);
  assert.equal(annual.playerVisible, true);

  const rolling = queryMarketCompetitors(SAMPLE, { hideZero: true, period: "rolling" });
  assert.ok(names(rolling).includes("Quiet Label"));
  assert.ok(!names(rolling).includes("Zero Hour Films"));
  assert.equal(rolling.playerVisible, true);

  const lifetime = queryMarketCompetitors(SAMPLE, { hideZero: true, period: "lifetime" });
  assert.ok(!names(lifetime).includes("Zero Hour Films"));
  assert.ok(names(lifetime).includes("Quiet Label"));

  const zeroPlayer = SAMPLE.map((row) =>
    row.isPlayer ? { ...row, annualGross: 0, rolling52WeekGross: 0, lifetimeBoxOffice: 0 } : row,
  );
  const hiddenPlayer = queryMarketCompetitors(zeroPlayer, { hideZero: true, period: "annual" });
  assert.equal(hiddenPlayer.playerVisible, false);
  const shownPlayer = queryMarketCompetitors(zeroPlayer, { hideZero: true, period: "annual", query: "Novux" });
  assert.equal(shownPlayer.playerVisible, false);
  const matchingPlayer = queryMarketCompetitors(SAMPLE, { hideZero: true, query: "Novux" });
  assert.equal(matchingPlayer.playerVisible, true);
  assert.deepEqual(names(matchingPlayer), ["Novux Pictures"]);
});

test("each sort key orders rows in both directions", () => {
  const keys = [
    ["rank", (a, b) => a.rank - b.rank],
    ["studio", (a, b) => a.studio.localeCompare(b.studio)],
    ["annualGross", (a, b) => a.annualGross - b.annualGross],
    ["rolling52WeekGross", (a, b) => a.rolling52WeekGross - b.rolling52WeekGross],
    ["share", (a, b) => a.share - b.share],
    ["lifetimeBoxOffice", (a, b) => a.lifetimeBoxOffice - b.lifetimeBoxOffice],
  ];
  for (const [key, cmp] of keys) {
    for (const dir of ["asc", "desc"]) {
      const result = queryMarketCompetitors(SAMPLE, { sort: key, dir, period: "annual" });
      const rows = result.rows;
      for (let i = 1; i < rows.length; i++) {
        const delta = cmp(rows[i - 1], rows[i]);
        if (dir === "asc") assert.ok(delta <= 0, key + " asc at " + i);
        else assert.ok(delta >= 0, key + " desc at " + i);
      }
    }
  }
});

test("period rank is computed over every studio before search or hide filters", () => {
  const lifetime = queryMarketCompetitors(SAMPLE, { period: "lifetime", sort: "lifetimeBoxOffice", dir: "desc" });
  assert.deepEqual(
    lifetime.rows.map((r) => r.rank),
    [1, 2, 3, 4, 5, 6],
  );
  assert.equal(lifetime.rows[0].studio, "Walt Disney Pictures");
  assert.equal(lifetime.rows.find((r) => r.studio === "Searchlight Pictures").rank, 3);

  const searched = queryMarketCompetitors(SAMPLE, {
    period: "lifetime",
    sort: "lifetimeBoxOffice",
    dir: "desc",
    query: "Pict",
  });
  assert.deepEqual(
    searched.rows.map((r) => [r.studio, r.rank]),
    [
      ["Walt Disney Pictures", 1],
      ["Universal Pictures", 2],
      ["Searchlight Pictures", 3],
      ["Novux Pictures", 4],
    ],
  );

  const hidden = queryMarketCompetitors(SAMPLE, {
    period: "lifetime",
    hideZero: true,
    sort: "rank",
    dir: "asc",
  });
  assert.deepEqual(
    hidden.rows.map((r) => r.rank),
    [1, 2, 3, 4, 5],
  );
  assert.ok(!hidden.rows.some((r) => r.studio === "Zero Hour Films"));
  assert.equal(hidden.rows.find((r) => r.studio === "Quiet Label").rank, 5);
});

test("period select drives sort metric and the share shown", () => {
  const annual = applyMarketPeriod(defaultMarketView(), "annual");
  assert.equal(annual.sort, "annualGross");
  assert.equal(annual.dir, "desc");
  const rolling = applyMarketPeriod(annual, "rolling");
  assert.equal(rolling.period, "rolling");
  assert.equal(rolling.sort, "rolling52WeekGross");
  const lifetime = applyMarketPeriod(rolling, "lifetime");
  assert.equal(lifetime.sort, "lifetimeBoxOffice");

  const annualRows = queryMarketCompetitors(SAMPLE, { period: "annual", sort: "share", dir: "desc" });
  assert.equal(annualRows.rows[0].share, 30);

  const rollingRows = queryMarketCompetitors(SAMPLE, { period: "rolling", sort: "rolling52WeekGross", dir: "desc" });
  assert.equal(rollingRows.rows[0].studio, "Universal Pictures");
  assert.equal(rollingRows.rows.find((r) => r.studio === "Universal Pictures").share, 40);

  const lifetimeRows = queryMarketCompetitors(SAMPLE, { period: "lifetime", sort: "lifetimeBoxOffice", dir: "desc" });
  assert.equal(lifetimeRows.rows[0].studio, "Walt Disney Pictures");
  const lifetimeTotal = SAMPLE.reduce((n, r) => n + r.lifetimeBoxOffice, 0);
  assert.equal(
    lifetimeRows.rows[0].share,
    Number(((100 * 5000) / lifetimeTotal).toFixed(2)),
  );
});

test("market table toolbar, sortable headers, player highlight, and persisted view render together", () => {
  let s = create({ studio: "Novux Pictures", producer: "Austin", year: 2016, level: 1, cash: 500000 }, 2016);
  s = command(s, "advance", { weeks: 8 });
  s.films.push({
    id: 9001,
    title: "Test Hit",
    release: s.week - 2,
    stage: "Library",
    brands: [],
    dom: 150000,
    int: 100000,
    revenue: 112500,
    cost: 20000,
    genre: "Drama",
  });
  const html = executiveOverviewPanel(
    s,
    {
      execSubView: "market",
      marketQuery: "Pict",
      marketHideZero: true,
      marketPeriod: "lifetime",
      marketSort: "lifetimeBoxOffice",
      marketDir: "desc",
    },
    helpers,
  );
  assert.match(html, /data-market-toolbar/);
  assert.match(html, /name="marketQuery"/);
  assert.match(html, /name="marketHideZero"/);
  assert.match(html, /name="marketPeriod"/);
  assert.match(html, /Hide \$0/);
  assert.match(html, /of \d+ studios/);
  assert.match(html, /Lifetime Share/);
  assert.match(html, /Lifetime WW Gross ↓/);
  assert.match(html, /Studio Industry Rank \(Annual\)/);
  assert.match(html, /data-action="marketSort"/);
  assert.match(html, /market-player-row/);
  assert.match(html, /Novux Pictures \(You\)/);
  assert.doesNotMatch(html, /Studio Identity/);
  assert.doesNotMatch(html, /not a forecast|illustrative|in-repo/i);

  const data = buildExecutiveOverviewData(s).market;
  const filtered = queryMarketCompetitors(data.competitors, {
    query: "Pict",
    hideZero: true,
    period: "lifetime",
    sort: "lifetimeBoxOffice",
    dir: "desc",
  });
  assert.equal(filtered.playerVisible, true);
  assert.match(html, new RegExp(filtered.shown + " of " + filtered.total + " studios"));
});

test("Studio Identity renders only on the Overview sub-tab and rename markup stays there", () => {
  const s = create({ studio: "Novux Studios", producer: "Austin", year: 2026, level: 1, cash: 50000 }, 7);
  const overview = executiveOverviewPanel(s, { execSubView: "overview" }, helpers);
  assert.match(overview, /Studio Identity/);
  assert.match(overview, /Rename Studio/);
  assert.match(overview, /data-action="renameStudio"/);
  assert.match(overview, /Current studio name: <strong>Novux Studios<\/strong>/);

  for (const sub of ["financials", "workforce", "operations", "market", "assets"]) {
    const html = executiveOverviewPanel(s, { execSubView: sub }, helpers);
    assert.doesNotMatch(html, /Studio Identity/, sub + " must omit Studio Identity");
    assert.doesNotMatch(html, /Rename Studio/, sub + " must omit rename form");
  }
  const workforce = executiveOverviewPanel(s, { execSubView: "workforce" }, helpers);
  assert.match(workforce, /dept-headcount-table/);
  assert.match(workforce, /Staff \(In \/ Contr\.\)/);
  assert.doesNotMatch(workforce, /Staff \(In-House \/ Contractors\)/);

  const renamed = command(s, "renameStudio", { newName: "Novux Entertainment" });
  const after = executiveOverviewPanel(renamed, { execSubView: "overview" }, helpers);
  assert.match(after, /Current studio name: <strong>Novux Entertainment<\/strong>/);
  assert.match(after, /Novux Studios/);
});

test("ui.js keeps Market Position filter state and no longer appends Studio Identity on every Company tab", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.match(ui, /marketQuery/);
  assert.match(ui, /marketHideZero/);
  assert.match(ui, /marketPeriod/);
  assert.match(ui, /marketSort/);
  assert.match(ui, /if \(name === "marketQuery"\)/);
  assert.match(ui, /case "marketSort"/);
  assert.match(ui, /marketSearchActive/);
  assert.doesNotMatch(ui, /studioIdentityPanel/);
  assert.match(
    ui,
    /managementHubPanel\(s, p4dState, \{ panel, stats, table, select, btn, esc, money \}\),/,
  );
});
