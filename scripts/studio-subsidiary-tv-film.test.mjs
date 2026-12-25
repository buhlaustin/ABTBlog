import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  subsidiarySummary,
  consolidatedParentSummary,
  computeAuthoritativeFinancials,
  tvSubsidiaryIdForLedgerType,
} from "../work/studio-empire/corporate.js";

const roundTrip = (s) => migrate(JSON.parse(JSON.stringify(s)));

function fresh() {
  return create({ studio: "Novux Studios", producer: "Austin Buhl", level: "1", cash: "500000", seed: 91, year: 2016 });
}

function makeFilm(s, title, subsidiaryId) {
  const d = { title, genre: "Drama", premise: "Subsidiary test", audience: "Adults", rating: "PG-13", budget: 2000, brand: "", kind: "Original" };
  if (subsidiaryId !== undefined) d.subsidiaryId = subsidiaryId;
  s = command(s, "create", d);
  return { s, film: s.films.at(-1) };
}

function makeShow(s, title, subsidiaryId) {
  const d = { title, format: "Ongoing Series", genre: "Drama", episodes: 8, budgetPerEpisode: 1000, distribution: "Broadcast/Cable", partner: "NBC" };
  if (subsidiaryId !== undefined) d.subsidiaryId = subsidiaryId;
  s = command(s, "createTvSeries", d);
  return { s, show: s.television.series.at(-1) };
}

function setup() {
  let s = fresh();
  s = command(s, "createSubsidiary", { name: "Novux Spotlight", kind: "Specialty Label" });
  s = command(s, "createSubsidiary", { name: "Novux Animation", kind: "Animation Division" });
  return { s, a: s.corporate.subsidiaries[0], b: s.corporate.subsidiaries[1] };
}

test("films: assign, reassign, return to Main Studio, and create directly under a subsidiary", () => {
  let { s, a, b } = setup();
  let film;
  ({ s, film } = makeFilm(s, "Parent Drama"));
  assert.equal(film.subsidiaryId, undefined);

  s = command(s, "assignFilmSubsidiary", { id: film.id, subsidiaryId: String(a.id) });
  assert.equal(s.films.find((f) => f.id === film.id).subsidiaryId, a.id);

  s = command(s, "assignFilmSubsidiary", { id: film.id, subsidiaryId: String(b.id) });
  assert.equal(s.films.find((f) => f.id === film.id).subsidiaryId, b.id);

  s = command(s, "assignFilmSubsidiary", { id: film.id, subsidiaryId: "" });
  assert.equal(s.films.find((f) => f.id === film.id).subsidiaryId, undefined);

  let direct;
  ({ s, film: direct } = makeFilm(s, "Label Original", String(a.id)));
  assert.equal(direct.subsidiaryId, a.id);

  let main;
  ({ s, film: main } = makeFilm(s, "Main Original", ""));
  assert.equal(main.subsidiaryId, undefined);

  assert.throws(() => command(s, "assignFilmSubsidiary", { id: film.id, subsidiaryId: "999" }), /Invalid subsidiary/);
});

test("TV: assign, reassign, return to Main Studio, and greenlight directly under a subsidiary", () => {
  let { s, a, b } = setup();
  let show;
  ({ s, show } = makeShow(s, "Main Series"));
  assert.equal(show.subsidiaryId, null, "new series default to Main Studio");

  s = command(s, "assignTvSubsidiary", { id: show.id, seriesId: show.id, subsidiaryId: String(a.id) });
  assert.equal(s.television.series.find((x) => x.id === show.id).subsidiaryId, a.id);

  s = command(s, "assignTvSubsidiary", { seriesId: show.id, subsidiaryId: String(b.id) });
  assert.equal(s.television.series.find((x) => x.id === show.id).subsidiaryId, b.id);

  s = command(s, "assignTvSubsidiary", { seriesId: show.id, subsidiaryId: "" });
  assert.equal(s.television.series.find((x) => x.id === show.id).subsidiaryId, null);

  let direct;
  ({ s, show: direct } = makeShow(s, "Spotlight Series", String(a.id)));
  assert.equal(direct.subsidiaryId, a.id);

  assert.throws(() => command(s, "assignTvSubsidiary", { seriesId: "tv_999", subsidiaryId: String(a.id) }), /TV series not found/);
  assert.throws(() => makeShow(s, "Bad Label Show", "999"), /Invalid subsidiary/);
});

test("subsidiary catalog, overview and valuation include assigned TV series and films; main cash gets 100% of revenue", () => {
  let { s, a } = setup();
  let film, show;
  ({ s, film } = makeFilm(s, "Label Film", String(a.id)));
  ({ s, show } = makeShow(s, "Label Show", String(a.id)));
  let parentShow;
  ({ s, show: parentShow } = makeShow(s, "Label"));

  const sub = () => s.corporate.subsidiaries.find((x) => x.id === a.id);
  let sum = subsidiarySummary(s, sub());
  assert.equal(sum.newFilmCount, 1);
  assert.equal(sum.tvSeriesCount, 1);
  assert.deepEqual(sum.filmTitles, ["Label Film"]);
  assert.deepEqual(sum.tvTitles, ["Label Show"]);

  // Ledger attribution: TV lines for the tagged show go to the subsidiary, prefix-similar parent titles do not.
  assert.equal(tvSubsidiaryIdForLedgerType(s, "TV Broadcast/License · Label Show S1"), a.id);
  assert.equal(tvSubsidiaryIdForLedgerType(s, "TV Syndication Upfront · Label Show (TBS)"), a.id);
  assert.equal(tvSubsidiaryIdForLedgerType(s, "TV Broadcast/License · Label S1"), null);
  assert.equal(tvSubsidiaryIdForLedgerType(s, "TV License Upfront · Label Show S1 (NBC)"), a.id);

  for (let i = 0; i < 30; i++) s = command(s, "advance", { weeks: 1 });
  const tagged = s.television.series.find((x) => x.id === show.id);
  assert.ok(tagged.totalRevenue > 0, "tagged TV series should have earned revenue");

  sum = subsidiarySummary(s, sub());
  assert.equal(sum.tvRevenue, tagged.totalRevenue);
  const base = subsidiarySummary({ ...s, television: { ...s.television, series: [] } }, sub());
  assert.ok(sum.valuation >= base.valuation, "TV revenue contributes to subsidiary valuation");
  if (tagged.totalRevenue >= 4) assert.ok(sum.valuation > base.valuation, "valuation rises with subsidiary TV revenue");

  const fin = computeAuthoritativeFinancials(s, { scope: "subsidiary:" + a.id });
  const subRow = fin.entityBreakdown.subsidiaries.find((x) => x.id === a.id);
  assert.ok(subRow, "subsidiary appears in consolidated entity breakdown");
  const tvRows = (s.ledger || []).filter(([, t, amt]) => amt > 0 && /^TV /.test(String(t)) && String(t).includes(" · Label Show"));
  assert.ok(tvRows.length > 0, "TV revenue ledger rows exist for the tagged show");
  assert.ok(subRow.revenue > 0, "subsidiary entity revenue includes its TV revenue");

  // 100% of cash lands in the main studio balance: cash equals the ledger sum, no separate subsidiary cash.
  assert.equal(sub().cash, undefined, "subsidiaries hold no separate cash balance");

  const cons = consolidatedParentSummary(s);
  assert.equal(cons.subsidiaries.find((x) => x.id === a.id).tvSeriesCount, 1);
});

test("main studio cash receives all TV revenue regardless of subsidiary tag", () => {
  let { s, a } = setup();
  let show;
  ({ s, show } = makeShow(s, "Cash Show"));
  const before = s.cash;
  s = command(s, "assignTvSubsidiary", { seriesId: show.id, subsidiaryId: String(a.id) });
  assert.equal(s.cash, before, "assigning a label moves no cash");
  for (let i = 0; i < 30; i++) s = command(s, "advance", { weeks: 1 });
  const tagged = s.television.series.find((x) => x.id === show.id);
  assert.ok(tagged.totalRevenue > 0);
  const tvIncome = (s.ledger || []).filter(([, t, amt]) => amt > 0 && /^TV /.test(String(t)) && String(t).includes(" · Cash Show"));
  assert.ok(tvIncome.length > 0, "TV revenue is booked to the main studio ledger");
  assert.equal(tvIncome.reduce((acc, r) => acc + r[2], 0), tagged.totalRevenue, "every TV dollar is booked in the main ledger");
  // Main cash reconciles exactly with the main ledger: nothing is parked in a subsidiary balance.
  const opening = fresh();
  const openingLedger = (opening.ledger || []).reduce((acc, r) => acc + (Number(r[2]) || 0), 0);
  const ledgerDelta = (s.ledger || []).reduce((acc, r) => acc + (Number(r[2]) || 0), 0) - openingLedger;
  assert.equal(s.cash - opening.cash, ledgerDelta, "main studio cash equals opening cash plus every ledger entry");
  assert.ok(s.corporate.subsidiaries.every((x) => x.cash === undefined), "subsidiaries hold no separate cash balance");
});

test("divesting a subsidiary returns its films and TV series to Main Studio without dangling ids", () => {
  let { s, a, b } = setup();
  let film, show, keep;
  ({ s, film } = makeFilm(s, "Divest Film", String(a.id)));
  ({ s, show } = makeShow(s, "Divest Show", String(a.id)));
  ({ s, show: keep } = makeShow(s, "Keep Show", String(b.id)));

  s = command(s, "divestSubsidiary", { subsidiaryId: a.id });
  assert.equal(s.corporate.subsidiaries.find((x) => x.id === a.id).active, false);
  assert.equal(s.films.find((f) => f.id === film.id).subsidiaryId, undefined);
  assert.equal(s.television.series.find((x) => x.id === show.id).subsidiaryId, null);
  assert.equal(s.television.series.find((x) => x.id === keep.id).subsidiaryId, b.id);

  assert.throws(() => command(s, "assignTvSubsidiary", { seriesId: show.id, subsidiaryId: String(a.id) }), /divested/);
  for (let i = 0; i < 5; i++) s = command(s, "advance", { weeks: 1 });
  const cons = consolidatedParentSummary(s);
  assert.ok(cons.subsidiaries.every((x) => Number.isFinite(x.valuation)));
  const loaded = roundTrip(s);
  assert.equal(loaded.television.series.find((x) => x.id === show.id).subsidiaryId, null);
});

test("save/load round-trip persists tags and older saves without show.subsidiaryId stay compatible", () => {
  let { s, a } = setup();
  let film, show, legacy;
  ({ s, film } = makeFilm(s, "Saved Film", String(a.id)));
  ({ s, show } = makeShow(s, "Saved Show", String(a.id)));
  ({ s, show: legacy } = makeShow(s, "Legacy Show"));

  let loaded = roundTrip(s);
  assert.equal(loaded.films.find((f) => f.id === film.id).subsidiaryId, a.id);
  assert.equal(loaded.television.series.find((x) => x.id === show.id).subsidiaryId, a.id);

  // Older save: TV series predate subsidiary tagging.
  const old = JSON.parse(JSON.stringify(s));
  for (const sh of old.television.series) delete sh.subsidiaryId;
  loaded = migrate(old);
  for (const sh of loaded.television.series) assert.equal(sh.subsidiaryId, null);
  loaded = command(loaded, "assignTvSubsidiary", { seriesId: legacy.id, subsidiaryId: String(a.id) });
  assert.equal(loaded.television.series.find((x) => x.id === legacy.id).subsidiaryId, a.id);

  // Dangling tag to a nonexistent subsidiary is cleared on load.
  const dangling = JSON.parse(JSON.stringify(s));
  dangling.television.series[0].subsidiaryId = 4242;
  dangling.films.find((f) => f.id === film.id).subsidiaryId = 4242;
  loaded = migrate(dangling);
  assert.equal(loaded.television.series[0].subsidiaryId, null);
  assert.equal(loaded.films.find((f) => f.id === film.id).subsidiaryId, undefined);
});
