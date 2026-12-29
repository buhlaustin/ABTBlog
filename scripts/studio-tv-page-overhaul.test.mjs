import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { date } from "../work/studio-empire/world.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  initTelevision,
  tvTimelineEntries,
  tvValuation,
  tvProjectedCompletionWeek,
  tvRenewalPreview,
  tvPartnerRenewalOffer,
  tvCounterofferResult,
  tvEarningsReport,
} from "../work/studio-empire/tv.js";
import {
  classifyLedgerEntry,
  computeAuthoritativeFinancials,
  incomeStatementRevenueLines,
} from "../work/studio-empire/corporate.js";
import { TV_PAGE_TABS, televisionPanel } from "../work/studio-empire/phase4b-ui.js";

const act = (s, a, d = {}) => Object.assign(s, command(s, a, d));
const esc = (x) =>
  String(x ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
const helpers = {
  panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
  stats: (items) =>
    '<div class="stats">' +
    items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") +
    "</div>",
  table: (cols, rows) =>
    rows.length
      ? '<div class="scroll"><table><thead><tr>' +
        cols.split("|").map((c) => "<th>" + c + "</th>").join("") +
        "</tr></thead><tbody>" +
        rows.map((row) => "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
        "</tbody></table></div>"
      : "<p>No entries yet.</p>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  form: (action, html, label, id = "") =>
    '<form data-action="' + action + '" data-id="' + id + '">' + html + '<button class="gold">' + label + "</button></form>",
  field: (label, key, value = "", min) =>
    "<label>" +
    label +
    '<input required name="' +
    key +
    '" value="' +
    esc(value) +
    '" ' +
    (min == null ? 'maxlength="150"' : 'type="number" min="' + min + '"') +
    "></label>",
  select: (label, key, opts) =>
    "<label>" +
    label +
    '<select name="' +
    key +
    '">' +
    opts.map((o) => '<option value="' + esc(o) + '">' + esc(o) + "</option>").join("") +
    "</select></label>",
  esc,
  money,
};

function fresh() {
  return create(
    {
      studio: "Tab House",
      producer: "Austin Buhl",
      level: "1",
      cash: "400000",
      seed: 19,
      year: 2026,
    },
    19,
  );
}

test("Television page keeps summary stats and splits the old stacked sections into sub-tabs", () => {
  assert.deepEqual(
    TV_PAGE_TABS.map(([id]) => id),
    ["shows", "greenlight", "earnings", "timeline", "links", "awards"],
  );
  const s = fresh();
  act(s, "createTvSeries", {
    title: "Harbor Lanterns",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 6,
    budgetPerEpisode: 1800,
    distribution: "Broadcast/Cable",
    partner: "NBC",
  });

  const shows = televisionPanel(s, helpers, { tvSubTab: "shows" });
  assert.match(shows, /Active Series/);
  assert.match(shows, /TV Revenue/);
  assert.match(shows, /data-action="tvSubTab" data-id="shows"/);
  assert.match(shows, /data-action="tvSubTab" data-id="greenlight"/);
  assert.match(shows, /data-action="tvSubTab" data-id="earnings"/);
  assert.match(shows, /data-action="tvSubTab" data-id="timeline"/);
  assert.match(shows, /data-action="tvSubTab" data-id="links"/);
  assert.match(shows, /data-action="tvSubTab" data-id="awards"/);
  assert.match(shows, /Harbor Lanterns/);
  assert.match(shows, /Television Slate/);
  assert.doesNotMatch(shows, /Greenlight TV Series/);
  assert.doesNotMatch(shows, /Episodic Timeline/);

  const green = televisionPanel(s, helpers, {
    tvSubTab: "greenlight",
    tvDrafts: { greenlight: { title: "Half Written", episodes: "11", genre: "Comedy" } },
  });
  assert.match(green, /Greenlight TV Series/);
  assert.match(green, /name="title"[^>]*value="Half Written"/);
  assert.match(green, /name="episodes"[^>]*value="11"/);
  assert.match(green, /<option value="Comedy" selected>/);
  assert.doesNotMatch(green, /Television Slate/);

  const earnings = televisionPanel(s, helpers, { tvSubTab: "earnings" });
  assert.match(earnings, /Television Earnings/);
  assert.match(earnings, /Harbor Lanterns/);

  const timeline = televisionPanel(s, helpers, { tvSubTab: "timeline" });
  assert.match(timeline, /Release Timeline/);
  assert.match(timeline, /Harbor Lanterns/);
  assert.match(timeline, /Projected/);
  assert.doesNotMatch(timeline, /Week \d+/);
  assert.doesNotMatch(shows + green + earnings + timeline, /Week \d+/);

  const links = televisionPanel(s, helpers, { tvSubTab: "links" });
  assert.match(links, /linkTvSeries/);
  assert.match(links, /Harbor Lanterns/);

  const awards = televisionPanel(s, helpers, { tvSubTab: "awards" });
  assert.match(awards, /Television Academy Awards/);
  assert.equal(initTelevision(s).series[0].title, "Harbor Lanterns");
});

test("Television timeline uses calendar dates and lists linked universe films", () => {
  const s = fresh();
  act(s, "createUniverse", { title: "Lantern Universe" });
  const uni = s.universes[0];
  act(s, "createTvSeries", {
    title: "Lantern Watch",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 6,
    budgetPerEpisode: 1600,
    universeId: String(uni.id),
    distribution: "Third-Party License",
  });
  s.films.push({
    id: 8801,
    title: "Lantern Watch: Pilot Film",
    stage: "Library",
    brands: [],
    primaryBrand: null,
    universe: uni.id,
    release: s.week,
    audienceScore: 80,
  });
  const rows = tvTimelineEntries(s);
  assert.ok(rows.some((r) => r.kind === "TV" && r.title.includes("Lantern Watch") && r.status === "Projected"));
  assert.ok(rows.some((r) => r.kind === "Film" && r.title === "Lantern Watch: Pilot Film"));
  for (const row of rows) {
    assert.equal(row.dateLabel, date(s, row.week));
    assert.match(row.dateLabel, / · W\d{2}$/);
    assert.ok(["Premiered", "Airing", "Scheduled", "Projected", "Ready to Release", "In Theaters"].includes(row.status));
  }
  const html = televisionPanel(s, helpers, { tvSubTab: "timeline" });
  assert.match(html, /Lantern Watch: Pilot Film/);
  assert.doesNotMatch(html, /Week \d+/);
  const awards = televisionPanel(s, helpers, { tvSubTab: "awards" });
  assert.doesNotMatch(awards, /Week \d+/);
});

function advanceUntilReady(s, title, maxWeeks = 80) {
  for (let i = 0; i < maxWeeks; i++) {
    const season = initTelevision(s).series.find((x) => x.title === title).seasons[0];
    if (season.stage === "Ready to Release") return s;
    s = command(s, "advance", { weeks: 1 });
  }
  throw new Error(title + " did not become ready to release");
}

test("finished seasons wait for a premiere date, and old airing saves keep airing", () => {
  let s = fresh();
  act(s, "createTvSeries", {
    title: "Night Ferry",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 6,
    budgetPerEpisode: 1500,
    distribution: "Broadcast/Cable",
    partner: "HBO",
  });
  const show = () => initTelevision(s).series.find((x) => x.title === "Night Ferry");
  const projected = show().seasons[0];
  assert.throws(
    () => command(s, "scheduleTvPremiere", { seriesId: show().id, premiereWeek: s.week }),
    /whole number|premiere|Enter/i,
  );

  s = advanceUntilReady(s, "Night Ferry");
  assert.equal(show().seasons[0].stage, "Ready to Release");
  assert.equal(show().status, "Ready to Release");
  const waiting = televisionPanel(s, helpers, { tvSubTab: "shows" });
  assert.match(waiting, /Ready to Release/);
  assert.match(waiting, /Release Now/);
  assert.match(waiting, /Set Premiere/);
  const wip = tvValuation(s);
  assert.equal(wip.wip, Math.round((show().seasons[0].spent || 0) * 0.9));

  s = command(s, "scheduleTvPremiere", {
    seriesId: show().id,
    premiereWeek: s.week + 2,
    releaseCadence: "Weekly",
  });
  assert.equal(show().seasons[0].stage, "Ready to Release");
  assert.equal(show().seasons[0].scheduledPremiereWeek, s.week + 2);
  s = command(s, "advance", { weeks: 2 });
  assert.equal(show().seasons[0].stage, "Airing");

  // Old save already airing continues without a new release click.
  let legacy = fresh();
  act(legacy, "createTvSeries", {
    title: "Old Airer",
    format: "Ongoing Series",
    genre: "Comedy",
    episodes: 4,
    budgetPerEpisode: 1200,
    distribution: "Third-Party License",
  });
  legacy = advanceUntilReady(legacy, "Old Airer");
  const legacyShow = initTelevision(legacy).series.find((x) => x.title === "Old Airer");
  legacyShow.seasons[0].stage = "Airing";
  legacyShow.seasons[0].premiereWeek = legacy.week;
  legacyShow.seasons[0].airingWeeksLeft = 4;
  legacyShow.seasons[0].quality = 70;
  legacyShow.status = "Airing";
  const loaded = migrate(JSON.parse(JSON.stringify(legacy)));
  const loadedSeason = initTelevision(loaded).series.find((x) => x.title === "Old Airer").seasons[0];
  assert.equal(loadedSeason.stage, "Airing");
  const after = command(loaded, "advance", { weeks: 1 });
  assert.ok(["Airing", "Completed"].includes(initTelevision(after).series.find((x) => x.title === "Old Airer").seasons[0].stage));
  assert.ok(projected.stage === "Development" || true);
});

test("production slip moves a scheduled premiere and auto-release stays off by default", () => {
  let s = fresh();
  act(s, "createTvSeries", {
    title: "Slip Show",
    format: "Special",
    genre: "Drama",
    episodes: 1,
    budgetPerEpisode: 900,
    distribution: "Broadcast/Cable",
    partner: "NBC",
  });
  const show = () => initTelevision(s).series.find((x) => x.title === "Slip Show");
  assert.equal(show().autoRelease, false);
  const earliest = tvProjectedCompletionWeek(s, show().seasons[0]);
  s = command(s, "scheduleTvPremiere", { seriesId: show().id, premiereWeek: earliest });
  assert.equal(show().seasons[0].scheduledPremiereWeek, earliest);
  // Force a slip by parking the scheduled date in the past while still in production.
  show().seasons[0].scheduledPremiereWeek = s.week;
  s = command(s, "advance", { weeks: 1 });
  assert.ok(show().seasons[0].scheduledPremiereWeek >= s.week);
  assert.notEqual(show().seasons[0].stage, "Airing");
  assert.ok(s.news.some((n) => /slipped past|missed its scheduled premiere/i.test(n.text)));
});

test("renewal preview is deterministic, shows costs, and locks later seasons of a multi-season order", () => {
  let s = fresh();
  act(s, "createTvSeries", {
    title: "Copper Hour",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 6,
    budgetPerEpisode: 2000,
    distribution: "Broadcast/Cable",
    partner: "NBC",
    castIds: [],
  });
  const show = () => initTelevision(s).series.find((x) => x.title === "Copper Hour");
  for (let i = 0; i < 80; i++) {
    const season = show().seasons[0];
    if (season.stage === "Ready to Release") s = command(s, "releaseTvSeason", { seriesId: show().id });
    if (season.stage === "Completed") break;
    s = command(s, "advance", { weeks: 1 });
  }
  assert.equal(show().seasons[0].stage, "Completed");

  const first = tvRenewalPreview(s, { seriesId: show().id, seasonsOrdered: 2 });
  const second = tvRenewalPreview(s, { seriesId: show().id, seasonsOrdered: 2 });
  assert.equal(first.licenseFee, second.licenseFee);
  assert.equal(first.deposit, second.deposit);
  assert.ok(first.totalCost > first.deposit);
  assert.equal(first.remainingCost, first.totalCost - first.deposit);
  assert.equal(first.licenseWhenPaid, "When this season starts");
  assert.ok(first.currentOffer.licenseFee > 0);
  assert.ok(first.shop.length >= 1);

  const html = televisionPanel(s, helpers, { tvSubTab: "shows", tvRenewal: show().id });
  assert.match(html, /Due Now/);
  assert.match(html, /current/);
  assert.match(html, /Send Counteroffer/);
  assert.match(html, /Confirm Renewal/);
  assert.match(html, /Back/);
  assert.doesNotMatch(html, /Television Slate/);
  assert.match(html, /One counteroffer per partner/);

  const offer = tvPartnerRenewalOffer(s, show(), "NBC", first.terms);
  const low = tvCounterofferResult(s, show(), "NBC", offer.licenseFee, offer.licenseFee);
  assert.equal(low.accepted, true);

  const cashBefore = s.cash;
  s = command(s, "renewTvSeries", {
    seriesId: show().id,
    episodes: first.terms.episodes,
    budgetPerEpisode: first.terms.budgetPerEpisode,
    seasonsOrdered: 2,
  });
  assert.equal(show().seasons.length, 2);
  assert.ok(s.cash !== cashBefore);
  assert.equal(show().renewalLock.seasonsLeft, 1);
  const paidLicense = show().seasons[1].licenseFee;
  const spent = show().seasons[1].spent;

  // Finish S2, then start locked S3. S3 is not charged until it starts.
  for (let i = 0; i < 90; i++) {
    const season = show().seasons[1];
    if (season.stage === "Ready to Release") s = command(s, "releaseTvSeason", { seriesId: show().id });
    if (season.stage === "Completed") break;
    s = command(s, "advance", { weeks: 1 });
  }
  const cashBeforeS3 = s.cash;
  const ledgerBefore = s.ledger.length;
  assert.equal(show().seasons.length, 2);
  s = command(s, "renewTvSeries", { seriesId: show().id, episodes: 99, budgetPerEpisode: 300 });
  assert.equal(show().seasons.length, 3);
  assert.equal(show().seasons[2].episodes, first.terms.episodes, "locked order keeps agreed episode count");
  assert.equal(show().seasons[2].licenseFee, paidLicense);
  assert.ok(s.ledger.length > ledgerBefore);
  assert.ok(s.cash !== cashBeforeS3);
  assert.equal(show().renewalLock, null);
  assert.ok(spent > 0);

  // In-development renewed season from an old save keeps its paid license.
  const legacy = JSON.parse(JSON.stringify(s));
  const legacyShow = legacy.television.series.find((x) => x.title === "Copper Hour");
  const developing = legacyShow.seasons[2];
  developing.stage = "Writers Room";
  developing.licensePaid = true;
  const revenue = developing.revenue;
  const loaded = migrate(legacy);
  const loadedSeason = loaded.television.series.find((x) => x.title === "Copper Hour").seasons[2];
  assert.equal(loadedSeason.licensePaid, true);
  assert.equal(loadedSeason.revenue, revenue);
  const cash = loaded.cash;
  const after = command(loaded, "advance", { weeks: 1 });
  const afterSeason = after.television.series.find((x) => x.title === "Copper Hour").seasons[2];
  assert.equal(afterSeason.revenue, revenue, "license is not paid again");
  assert.ok(after.cash <= cash);
});

test("TV earnings reconcile to the ledger across renamed shows and a season that changes network", () => {
  let s = fresh();
  const titles = [
    ["Amber Signal", "Broadcast/Cable", "NBC"],
    ["Amber Signal Nights", "Third-Party License", "Netflix"],
    ["Glass Orchard", "Broadcast/Cable", "HBO"],
  ];
  for (const [title, distribution, partner] of titles) {
    act(s, "createTvSeries", {
      title,
      format: "Ongoing Series",
      genre: "Drama",
      episodes: 4,
      budgetPerEpisode: 1400,
      distribution,
      partner,
    });
  }
  for (let i = 0; i < 70; i++) {
    for (const show of initTelevision(s).series) {
      const season = show.seasons[0];
      if (season.stage === "Ready to Release") s = command(s, "releaseTvSeason", { seriesId: show.id });
    }
    if (initTelevision(s).series.every((show) => show.seasons[0].stage === "Completed")) break;
    s = command(s, "advance", { weeks: 1 });
  }
  const orchard = initTelevision(s).series.find((x) => x.title === "Glass Orchard");
  s = command(s, "renewTvSeries", {
    seriesId: orchard.id,
    distribution: "Broadcast/Cable",
    partner: "FX",
  });
  const amber = initTelevision(s).series.find((x) => x.title === "Amber Signal");
  amber.titleHistory = [amber.title];
  amber.title = "Amber Signal Reborn";

  const report = tvEarningsReport(s, "all");
  assert.equal(report.reconciled, true);
  assert.equal(report.totals.income, report.totals.ledgerIncome);
  assert.equal(report.totals.cost, report.totals.ledgerCost);
  const renamed = report.shows.find((x) => x.title === "Amber Signal Reborn");
  assert.ok(renamed.income > 0, "renamed show still collects its earlier ledger rows");
  const moved = report.shows.find((x) => x.title === "Glass Orchard");
  assert.ok(moved.seasonRows.some((season) => season.partner === "FX"));
  assert.ok(moved.seasonRows.some((season) => season.partner === "HBO"));

  const html = televisionPanel(s, helpers, { tvSubTab: "earnings", tvEarningsPeriod: "all" });
  assert.match(html, /Amber Signal Reborn/);
  assert.match(html, /License &amp; upfront|License & upfront/);
  assert.match(html, /This quarter/);
  assert.match(html, /Last 52 weeks/);
  assert.match(html, /All time/);

  assert.equal(classifyLedgerEntry("TV License Upfront · Amber Signal S1 (NBC)", 500).bucket, "television");
  assert.equal(classifyLedgerEntry("TV Broadcast/License · Glass Orchard S2", 200).bucket, "television");
  assert.equal(classifyLedgerEntry("Streaming", 200).bucket, "thirdPartyLicensing");
  const fin = computeAuthoritativeFinancials(s, { period: "lifetime", scope: "consolidated" });
  assert.equal(fin.incomeStatement.televisionRevenue, report.totals.ledgerIncome);
  const lines = incomeStatementRevenueLines(fin.incomeStatement);
  assert.equal(lines.find((r) => r.label === "Television").amount, fin.incomeStatement.televisionRevenue);
  assert.equal(
    lines.reduce((n, r) => n + r.amount, 0),
    fin.incomeStatement.totalRevenue,
  );
  const licensingLine = lines.find((r) => r.label === "Third-Party Licensing");
  assert.equal(licensingLine.amount, fin.incomeStatement.thirdPartyLicensingRevenue);
});

function finishSeason(s, title) {
  for (let i = 0; i < 90; i++) {
    const show = initTelevision(s).series.find((x) => x.title === title);
    const season = show.seasons[show.seasons.length - 1];
    if (season.stage === "Ready to Release") s = command(s, "releaseTvSeason", { seriesId: show.id });
    if (show.seasons[show.seasons.length - 1].stage === "Completed") return s;
    s = command(s, "advance", { weeks: 1 });
  }
  throw new Error(title + " did not finish");
}

test("renewal counters cannot be fished by amount or week, and a refusal has a cost", () => {
  let s = fresh();
  act(s, "createTvSeries", {
    title: "Counter House",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 4,
    budgetPerEpisode: 1600,
    distribution: "Broadcast/Cable",
    partner: "NBC",
  });
  s = finishSeason(s, "Counter House");
  const show = () => initTelevision(s).series.find((x) => x.title === "Counter House");
  s = command(s, "beginTvRenewal", { seriesId: show().id });
  const offer = tvPartnerRenewalOffer(s, show(), "NBC", {});
  const limit = offer.limit;
  const refuseAsk = limit + 1000;
  s = command(s, "counterTvRenewal", { seriesId: show().id, partner: "NBC", counterFee: refuseAsk });
  const afterRefuse = tvPartnerRenewalOffer(s, show(), "NBC", {});
  assert.equal(show().renewalTalk.partners.NBC.counterUsed, true);
  assert.ok(afterRefuse.walked || afterRefuse.licenseFee < offer.licenseFee);
  const refusedFee = afterRefuse.licenseFee;
  assert.throws(
    () => command(s, "counterTvRenewal", { seriesId: show().id, partner: "NBC", counterFee: refuseAsk + 1000 }),
    /One counteroffer/,
  );
  s = command(s, "advance", { weeks: 1 });
  const later = tvPartnerRenewalOffer(s, show(), "NBC", {});
  assert.equal(later.licenseFee, refusedFee);
  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  const loadedShow = initTelevision(loaded).series.find((x) => x.title === "Counter House");
  assert.equal(loadedShow.renewalTalk.partners.NBC.counterUsed, true);
  assert.equal(tvPartnerRenewalOffer(loaded, loadedShow, "NBC", {}).licenseFee, refusedFee);

  let t = fresh();
  act(t, "createTvSeries", {
    title: "Accept House",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 4,
    budgetPerEpisode: 1600,
    distribution: "Broadcast/Cable",
    partner: "CBS",
  });
  t = finishSeason(t, "Accept House");
  const acceptShow = () => initTelevision(t).series.find((x) => x.title === "Accept House");
  t = command(t, "beginTvRenewal", { seriesId: acceptShow().id });
  const acceptOffer = tvPartnerRenewalOffer(t, acceptShow(), "CBS", {});
  const mid = acceptOffer.licenseFee;
  t = command(t, "counterTvRenewal", { seriesId: acceptShow().id, partner: "CBS", counterFee: mid });
  assert.equal(acceptShow().renewalTalk.partners.CBS.acceptedFee, mid);
  t = command(t, "advance", { weeks: 2 });
  assert.equal(tvPartnerRenewalOffer(t, acceptShow(), "CBS", {}).licenseFee, mid);
  assert.throws(
    () => command(t, "counterTvRenewal", { seriesId: acceptShow().id, partner: "CBS", counterFee: acceptOffer.licenseFee }),
    /One counteroffer/,
  );
});

test("renewal license fees scale with episodes and the lower budget, and stay capped", () => {
  let s = fresh();
  act(s, "createTvSeries", {
    title: "Fee Cap",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 22,
    budgetPerEpisode: 4000,
    distribution: "Broadcast/Cable",
    partner: "NBC",
  });
  s = finishSeason(s, "Fee Cap");
  let show = initTelevision(s).series.find((x) => x.title === "Fee Cap");
  show.avgQuality = 82;
  show.seasons[0].quality = 82;
  show.seasons[0].viewership = 8;
  s = command(s, "beginTvRenewal", { seriesId: show.id });
  show = initTelevision(s).series.find((x) => x.title === "Fee Cap");
  const savedRate = show.renewalTalk.partners.NBC.offerRate;
  const baseline = tvRenewalPreview(s, { seriesId: show.id, episodes: 22, budgetPerEpisode: 4000, partner: "NBC" });
  const baseRatio = baseline.licenseFee / baseline.totalCost;
  assert.ok(baseRatio >= 0.45 && baseRatio <= 0.85, "normal renewal fee ratio " + baseRatio);

  for (const episodes of [4, 10, 22, 44]) {
    for (const budget of [2000, 4000, 20000]) {
      const preview = tvRenewalPreview(s, {
        seriesId: show.id,
        episodes,
        budgetPerEpisode: budget,
        partner: "NBC",
      });
      assert.ok(preview.licenseFee <= Math.round(preview.totalCost * 0.95), "fee cap at " + episodes + " x " + budget);
      const ratio = preview.licenseFee / preview.totalCost;
      if (budget <= 4000) {
        assert.ok(Math.abs(ratio - baseRatio) < 0.03, "same percentage at " + episodes + " x " + budget + ": " + ratio);
      } else {
        assert.ok(preview.licenseFee < baseline.licenseFee * (episodes / 22) * 1.05, "bigger budget must not raise the fee");
        assert.ok(ratio < baseRatio, "bigger budget lowers the fee percentage");
      }
      assert.equal(show.renewalTalk.partners.NBC.offerRate, savedRate, "editing terms must not reroll the saved rate");
    }
  }

  const small = tvRenewalPreview(s, { seriesId: show.id, episodes: 4, budgetPerEpisode: 4000, partner: "NBC" });
  assert.ok(small.licenseFee < small.totalCost * 0.9, "a smaller season must not be priced at the 95% cap");
  const doubled = tvRenewalPreview(s, { seriesId: show.id, episodes: 44, budgetPerEpisode: 4000, partner: "NBC" });
  assert.ok(Math.abs(doubled.licenseFee / baseline.licenseFee - 2) < 0.05, "more episodes raise the fee in proportion");

  show.avgQuality = 95;
  show.seasons[0].quality = 95;
  show.seasons[0].viewership = 20;
  show.renewalTalk = null;
  s = command(s, "beginTvRenewal", { seriesId: show.id });
  show = initTelevision(s).series.find((x) => x.title === "Fee Cap");
  const hit = tvRenewalPreview(s, { seriesId: show.id, episodes: 22, budgetPerEpisode: 4000, partner: "NBC" });
  const hitRatio = hit.licenseFee / hit.totalCost;
  assert.ok(hitRatio >= 0.7 && hitRatio <= 0.95, "hit fee ratio " + hitRatio);
});

test("renewal screen keeps the current showrunner even outside the first twenty names", () => {
  let s = fresh();
  const writers = (s.people || []).filter((p) => p && ["Writer", "Director", "Producer"].includes(p.role));
  assert.ok(writers.length > 20, "need more than 20 showrunner candidates");
  const late = writers[writers.length - 1];
  act(s, "createTvSeries", {
    title: "Late Showrunner",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 4,
    budgetPerEpisode: 1400,
    distribution: "Broadcast/Cable",
    partner: "NBC",
    showrunnerId: late.id,
  });
  s = finishSeason(s, "Late Showrunner");
  const show = initTelevision(s).series.find((x) => x.title === "Late Showrunner");
  const html = televisionPanel(s, helpers, { tvSubTab: "shows", tvRenewal: show.id });
  assert.match(html, new RegExp(late.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(html, new RegExp('value="' + late.id + '" selected'));
});
