import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  initTelevision,
  tvEarningsReport,
  tvPartnerOptions,
  tvRevivePreview,
  tvReleaseSettingsEditable,
} from "../work/studio-empire/tv.js";
import { televisionPanel } from "../work/studio-empire/phase4b-ui.js";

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
      studio: "Cleanup House",
      producer: "Austin Buhl",
      level: "1",
      cash: "800000",
      seed: 23,
      year: 2026,
    },
    23,
  );
}

function greenlight(s, title, extra = {}) {
  const partner = extra.partner || tvPartnerOptions(s, extra.distribution || "Broadcast/Cable")[0];
  act(s, "createTvSeries", {
    title,
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 4,
    budgetPerEpisode: 1400,
    distribution: "Broadcast/Cable",
    partner,
    releaseCadence: "Weekly",
    ...extra,
  });
  return initTelevision(s).series.find((x) => x.title === title);
}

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

test("revive puts a cancelled series back into Development as a new season and keeps history", () => {
  let s = fresh();
  const show = greenlight(s, "River Archive");
  s = finishSeason(s, "River Archive");
  const finished = initTelevision(s).series.find((x) => x.id === show.id);
  const oldRevenue = finished.totalRevenue;
  const oldCost = finished.totalCost;
  const oldSeason = { ...finished.seasons[0] };
  act(s, "cancelTvSeries", { seriesId: show.id });

  const cancelled = initTelevision(s).series.find((x) => x.id === show.id);
  assert.equal(cancelled.status, "Cancelled");
  const preview = tvRevivePreview(s, { seriesId: show.id });
  assert.equal(preview.nextSeasonNumber, 2);
  assert.ok(preview.totalCost > 0);
  assert.ok(preview.depositDue > 0);

  const cashBefore = s.cash;
  s = command(s, "reviveTvSeries", { seriesId: show.id });
  const revived = initTelevision(s).series.find((x) => x.id === show.id);
  assert.equal(revived.status, "In Production");
  assert.equal(revived.seasons.length, 2);
  assert.equal(revived.seasons[0].stage, "Completed");
  assert.equal(revived.seasons[0].revenue, oldSeason.revenue);
  assert.equal(revived.seasons[0].quality, oldSeason.quality);
  assert.equal(revived.seasons[1].stage, "Development");
  assert.equal(revived.seasons[1].seasonNumber, 2);
  assert.ok(revived.totalRevenue >= oldRevenue);
  assert.ok(revived.totalCost > oldCost);
  assert.ok(s.cash !== cashBefore);

  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  const loadedShow = initTelevision(loaded).series.find((x) => x.title === "River Archive");
  assert.equal(loadedShow.seasons.length, 2);
  assert.equal(loadedShow.seasons[0].stage, "Completed");
  assert.equal(loadedShow.status, "In Production");
});

test("release settings can change before airing and lock after premiere", () => {
  let s = fresh();
  const show = greenlight(s, "Night Desk");
  const linear = tvPartnerOptions(s, "Broadcast/Cable");
  const nextPartner = linear.find((name) => name !== show.seasons[0].partner) || linear[0];
  assert.equal(tvReleaseSettingsEditable(initTelevision(s).series[0]), true);

  s = command(s, "updateTvReleaseSettings", {
    seriesId: show.id,
    releaseCadence: "Binge",
    distribution: "Broadcast/Cable",
    partner: nextPartner,
  });
  let season = initTelevision(s).series.find((x) => x.id === show.id).seasons[0];
  assert.equal(season.releaseCadence, "Binge");
  assert.equal(season.partner, nextPartner);
  assert.equal(season.distribution, "Broadcast/Cable");

  assert.throws(
    () =>
      command(s, "updateTvReleaseSettings", {
        seriesId: show.id,
        releaseCadence: "Weekend",
        distribution: "Broadcast/Cable",
        partner: nextPartner,
      }),
    /Weekly or Binge/,
  );
  assert.throws(
    () =>
      command(s, "updateTvReleaseSettings", {
        seriesId: show.id,
        distribution: "Satellite",
        partner: nextPartner,
      }),
    /valid distribution/,
  );

  for (let i = 0; i < 80; i++) {
    season = initTelevision(s).series.find((x) => x.id === show.id).seasons[0];
    if (season.stage === "Ready to Release") break;
    s = command(s, "advance", { weeks: 1 });
  }
  s = command(s, "releaseTvSeason", { seriesId: show.id });
  season = initTelevision(s).series.find((x) => x.id === show.id).seasons[0];
  assert.equal(season.stage, "Airing");
  assert.equal(tvReleaseSettingsEditable(initTelevision(s).series.find((x) => x.id === show.id)), false);
  assert.throws(
    () =>
      command(s, "updateTvReleaseSettings", {
        seriesId: show.id,
        releaseCadence: "Weekly",
        distribution: "Broadcast/Cable",
        partner: nextPartner,
      }),
    /lock once this season starts airing/,
  );

  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(initTelevision(loaded).series.find((x) => x.id === show.id).seasons[0].releaseCadence, "Binge");
});

test("cancelled shows stay out of open commitments and earnings groups seasons under one row", () => {
  let s = fresh();
  const multi = greenlight(s, "Second Dawn");
  s = finishSeason(s, "Second Dawn");
  s = command(s, "renewTvSeries", { seriesId: multi.id });
  const cancelled = greenlight(s, "Quiet Harbor");
  act(s, "cancelTvSeries", { seriesId: cancelled.id });

  const report = tvEarningsReport(s, "all");
  const cancelledRow = report.shows.find((x) => x.title === "Quiet Harbor");
  assert.equal(cancelledRow.cancelled, true);
  const multiRow = report.shows.find((x) => x.title === "Second Dawn");
  assert.ok(multiRow.seasonRows.length >= 2);

  const collapsed = televisionPanel(s, helpers, { tvSubTab: "earnings", tvEarningsPeriod: "all" });
  const showRows = [...collapsed.matchAll(/<tr class="tv-earn-show[^"]*"[^>]*>[\s\S]*?<strong>([^<]+)<\/strong>/g)].map((m) => m[1]);
  assert.equal(showRows.filter((title) => title === "Second Dawn").length, 1);
  assert.doesNotMatch(collapsed, /Season 1 ·/);
  assert.match(collapsed, /tv-earn-toggle/);
  assert.match(collapsed, /▸/);
  assert.doesNotMatch(collapsed, />Show seasons</);
  assert.doesNotMatch(collapsed, />Hide seasons</);
  assert.match(collapsed, /Open commitments/);
  const commitments = collapsed.split("Open commitments")[1] || "";
  assert.doesNotMatch(commitments, /Quiet Harbor/);
  assert.match(commitments, /Second Dawn/);

  const expanded = televisionPanel(s, helpers, {
    tvSubTab: "earnings",
    tvEarningsPeriod: "all",
    tvEarningsOpen: [multi.id],
    tvEarningsShowAll: true,
  });
  assert.match(expanded, /Season 1/);
  assert.match(expanded, /Season 2/);
  assert.match(expanded, /▾/);
  assert.equal([...expanded.matchAll(/<strong>Second Dawn<\/strong>/g)].length, 1);

  const shows = televisionPanel(s, helpers, { tvSubTab: "shows" });
  assert.match(shows, /data-action="tvShowsTab" data-id="active"/);
  assert.match(shows, /data-action="tvShowsTab" data-id="cancelled"/);
  assert.match(shows, /Second Dawn/);
  assert.doesNotMatch(shows, /Quiet Harbor/);
  assert.doesNotMatch(shows, /data-action="assignTvSubsidiary"/);
  assert.match(shows, /data-action="openTvEdit"/);
  assert.doesNotMatch(shows, /data-action="cancelTvSeries"/);
  assert.doesNotMatch(shows, /Standalone<\/span><br><small>—<\/small>/);
  assert.match(shows, /Release format is set in Edit/);
  assert.doesNotMatch(shows, /Release Dates[\s\S]*name="releaseCadence"/);

  const cancelledTab = televisionPanel(s, helpers, { tvSubTab: "shows", tvShowsTab: "cancelled" });
  assert.match(cancelledTab, /Quiet Harbor/);
  assert.match(cancelledTab, /Revive/);
  assert.doesNotMatch(cancelledTab, /<strong>Second Dawn<\/strong>/);
  assert.doesNotMatch(cancelledTab, /Release Dates/);

  s = command(s, "createSubsidiary", { name: "Harbor Label", kind: "Specialty Label" });
  const edit = televisionPanel(s, helpers, { tvSubTab: "shows", tvEditSeriesId: multi.id });
  assert.match(edit, /Save release settings/);
  assert.match(edit, /assignTvSubsidiary/);
  assert.match(edit, /Harbor Label/);
  assert.match(edit, /Syndicate/);
  assert.match(edit, /Cancel series/);
  s = command(s, "assignTvSubsidiary", { seriesId: multi.id, subsidiaryId: String(s.corporate.subsidiaries[0].id) });
  const showsAfterLabel = televisionPanel(s, helpers, { tvSubTab: "shows" });
  assert.doesNotMatch(showsAfterLabel, /data-action="assignTvSubsidiary"/);
  assert.match(showsAfterLabel, /Harbor Label/);

  const links = televisionPanel(s, helpers, { tvSubTab: "links" });
  assert.match(links, /Franchise Links/);
  assert.match(links, /Standalone/);
  assert.match(links, /Second Dawn/);
  assert.match(links, /Quiet Harbor/);
  assert.match(links, />Cancelled</);
  assert.doesNotMatch(links, /<details class="tv-link-edit"/);
});

test("old cancelled saves still load and can be revived", () => {
  let s = fresh();
  const show = greenlight(s, "Legacy Signal");
  act(s, "cancelTvSeries", { seriesId: show.id });
  const raw = JSON.parse(JSON.stringify(s));
  delete raw.television.series[0].autoRelease;
  const loaded = migrate(raw);
  const loadedShow = initTelevision(loaded).series.find((x) => x.title === "Legacy Signal");
  assert.equal(loadedShow.status, "Cancelled");
  const revived = command(loaded, "reviveTvSeries", { seriesId: loadedShow.id });
  const next = initTelevision(revived).series.find((x) => x.title === "Legacy Signal");
  assert.equal(next.status, "In Production");
  assert.equal(next.seasons.at(-1).stage, "Development");
  assert.equal(next.seasons[0].stage, "Cancelled");
});
