import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { buildExecutiveOverviewData } from "../work/studio-empire/management.js";
import { executiveOverviewPanel } from "../work/studio-empire/executive-overview-ui.js";
import { computeStudioMetrics, simDate, studioDisplayNameAt } from "../work/studio-empire/history.js";
import { money } from "../work/studio-empire/currency.js";

const mockHelpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (cols, rows) => cols + " :: " + (rows.length ? rows.map((r) => r.join(",")).join("; ") : "No entries yet."),
  select: (l, k, opts, v) => "<select name=" + k + ">" + (opts || []).length + ":" + v + "</select>",
  btn: (l, a, id = "") => "<button data-action=" + a + " data-id=" + id + ">" + l + "</button>",
  esc: (x) => String(x ?? ""),
  money,
};

const advance = (s, weeks) => {
  while (weeks > 0) {
    const step = Math.min(52, weeks);
    s = command(s, "advance", { weeks: step });
    weeks -= step;
  }
  return s;
};

const renderMarket = (s) =>
  executiveOverviewPanel(s, { execSubView: "market", execPeriod: "trailing_52w", execScope: "standalone" }, mockHelpers);

function assertHealthyMarket(s, mkt) {
  const rivals = (s.companies || []).length;
  assert.ok(mkt.totalStudios >= rivals + 1, "totalStudios must include player + rivals");
  assert.notEqual(mkt.totalStudios, 0);
  assert.ok(mkt.playerRank >= 1 && mkt.playerRank <= mkt.totalStudios, "playerRank within 1..totalStudios");
  assert.equal(mkt.competitors.length, mkt.totalStudios, "every ranked studio is listed (no truncation)");
  const players = mkt.competitors.filter((c) => c.isPlayer);
  assert.equal(players.length, 1, "player listed exactly once");
  assert.equal(players[0].rank, mkt.playerRank);
  assert.equal(players[0].studio, s.studio);
  // Every rival company appears, with its era-accurate name
  for (const c of s.companies || []) {
    const expected = studioDisplayNameAt(s, c.label, s.week || 0);
    assert.ok(mkt.competitors.some((r) => !r.isPlayer && r.studio === expected), "rival listed: " + expected);
  }
  // Ranks are 1..N sequential and sorted by annual gross descending
  mkt.competitors.forEach((c, i) => {
    assert.equal(c.rank, i + 1);
    if (i > 0) assert.ok(mkt.competitors[i - 1].annualGross >= c.annualGross, "sorted by annual gross desc");
  });
  const html = renderMarket(s);
  assert.ok(!html.includes("of 0"), "never renders '#1 of 0'");
  assert.ok(!html.includes("No entries yet."), "comparison table is populated");
  assert.ok(html.includes("Studio Industry Rank (Annual):#" + mkt.playerRank + " of " + mkt.totalStudios));
}

test("Market Position: fresh Day-1 save (week 0) lists player + rivals, never #1 of 0", () => {
  for (const opts of [{ mode: "Sandbox" }, {}, { mode: "Sandbox", timeline: "fictional" }]) {
    const s = create({ studio: "Novux Studios", producer: "Austin", year: 2016, level: 1, cash: 500000, ...opts }, 2016);
    assert.equal(s.week, 0);
    const mkt = buildExecutiveOverviewData(s).market;
    assertHealthyMarket(s, mkt);
    assert.equal(mkt.totalStudios, s.companies.length + 1);
  }
});

test("Market Position: 2016 Sandbox advanced to July 2018 (W29) with $0 player gross ranks player last among real rivals", () => {
  let s = create({ studio: "Novux Studios", producer: "Austin Buhl", year: 2016, level: 1, mode: "Sandbox", cash: 500000 }, 2016);
  s = advance(s, 132);
  const d = simDate(s);
  assert.equal(d.year, 2018);
  assert.equal(d.month, 7);
  assert.equal(s.week, 132);

  const mkt = buildExecutiveOverviewData(s).market;
  assertHealthyMarket(s, mkt);
  assert.equal(mkt.totalStudios, 6, "Sandbox default: 5 rivals + player");
  assert.equal(mkt.playerWwGross, 0);

  const rivals = mkt.competitors.filter((c) => !c.isPlayer);
  assert.ok(rivals.some((c) => c.annualGross > 0), "rivals have real annual WW gross");
  assert.ok(rivals.some((c) => c.rolling52WeekGross > 0), "rivals have real rolling 52W gross");
  assert.ok(rivals.some((c) => c.annualMarketShare > 0), "rivals have real annual share");
  assert.ok(rivals.some((c) => c.rollingShare > 0), "rivals have real rolling share");
  assert.ok(rivals.every((c) => c.lifetimeBoxOffice > 0), "rivals carry lifetime WW gross");
  assert.ok(mkt.competitors.some((c) => c.studio === "20th Century Fox"), "era-accurate 2018 name: 20th Century Fox");
  assert.ok(!mkt.competitors.some((c) => c.studio === "20th Century Studios"));

  // Player with no releases sits at the bottom
  assert.equal(mkt.playerRank, mkt.totalStudios);
  assert.equal(mkt.annualMarketShare, 0);
  assert.equal(mkt.rollingShare, 0);

  // Numbers match the authoritative studio metrics (rival simulated + live historical releases)
  const { rows } = computeStudioMetrics(s);
  for (const c of s.companies) {
    const src = rows.find((r) => r.companyIndex === s.companies.indexOf(c));
    const out = mkt.competitors.find((r) => r.studio === studioDisplayNameAt(s, c.label, s.week));
    assert.equal(out.annualGross, src.annualGross);
    assert.equal(out.rolling52WeekGross, src.rolling52WeekGross);
    assert.equal(out.lifetimeBoxOffice, src.lifetimeBoxOffice);
    assert.equal(out.annualMarketShare, src.annualMarketShare);
    assert.equal(out.rollingShare, src.rolling52WeekMarketShare);
  }
  const releasedRivalGross = s.competition
    .filter((x) => x.release != null && x.release <= s.week)
    .reduce((n, x) => n + (x.dom || 0) + (x.int || 0), 0);
  assert.ok(releasedRivalGross > 0);
});

test("Market Position: player with released films — WW gross, operating revenue, shares and rank accurate and separated", () => {
  let s = create({ studio: "Novux Studios", producer: "Austin", year: 2016, level: 1, cash: 500000 }, 2016);
  s = advance(s, 132);
  s.films.push({ id: 9001, title: "Test Hit", release: s.week - 5, stage: "Library", brands: [], dom: 150000, int: 100000, revenue: 112500, cost: 20000, genre: "Drama" });
  s.ledger.push([s.week - 4, "Theatrical", 112500, 1]);

  const data = buildExecutiveOverviewData(s);
  const mkt = data.market;
  assertHealthyMarket(s, mkt);
  assert.equal(mkt.totalStudios, 21, "Career: 20 rivals + player");

  const player = mkt.competitors.find((c) => c.isPlayer);
  assert.equal(mkt.playerWwGross, 250000);
  assert.equal(player.annualGross, 250000);
  assert.equal(player.rolling52WeekGross, 250000);
  assert.equal(player.lifetimeBoxOffice, 250000);
  assert.equal(mkt.playerRank, 1);
  assert.ok(mkt.annualMarketShare > 0);
  assert.ok(mkt.rollingShare > 0);
  assert.equal(mkt.annualMarketShare, player.annualMarketShare);

  // Operating revenue comes from the authoritative income statement, never WW gross
  assert.ok(mkt.playerStudioRevenue > 0, "player operating revenue recorded");
  assert.equal(mkt.playerStudioRevenue, data.financials.incomeStatement.totalRevenue);
  assert.equal(player.studioRevenue, mkt.playerStudioRevenue);
  assert.notEqual(mkt.playerStudioRevenue, mkt.playerWwGross);

  const html = renderMarket(s);
  assert.ok(html.includes("#1 of 21"));
  assert.ok(html.includes("Fox Searchlight Pictures"), "era-accurate 2018 Searchlight name");
});
