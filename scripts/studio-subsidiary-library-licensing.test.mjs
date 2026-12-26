import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { eligibility, library, availableOn } from "../work/studio-empire/network.js";
import { licenseBook } from "../work/studio-empire/industry-ui.js";
import { seedAcquiredLibraryOffers } from "../work/studio-empire/commerce.js";
import { computeCareerStats, founderFilmography } from "../work/studio-empire/career.js";
import { computeAuthoritativeFinancials } from "../work/studio-empire/corporate.js";
import { historicalStudioLibrary } from "../work/studio-empire/history.js";

const roundTrip = (s) => migrate(JSON.parse(JSON.stringify(s)));

function fresh() {
  return create({ studio: "Novux Studios", producer: "Austin Buhl", level: "1", cash: "1000000", seed: 91, year: 2016, mode: "Sandbox", unlimited: true, rivals: 20 });
}
function advance(s, weeks) {
  for (let i = 0; i < weeks; i++) s = command(s, "advance", { weeks: 1 });
  return s;
}
const idxOf = (s, label) => s.companies.findIndex((c) => c.label === label);
const acquired = (s) => library(s).filter((f) => f.acquiredCatalog);

test("acquiring Lionsgate populates Streaming eligibility from its historical + simulated catalog", () => {
  let s = advance(fresh(), 80);
  const lg = idxOf(s, "Lionsgate");
  assert.deepEqual([eligibility(s).features, eligibility(s).available], [0, 0]);
  const hist = historicalStudioLibrary(s, "Lionsgate").count;
  const simReleased = s.competition.filter((x) => x.company === lg && x.release <= s.week).length;
  const simUpcoming = s.competition.filter((x) => x.company === lg && x.release > s.week).length;
  assert.ok(hist >= 15, "Lionsgate has a historical pre-start catalog");
  s = command(s, "acquireRivalStudio", { companyIndex: lg });
  const e = eligibility(s);
  assert.equal(e.features, hist + simReleased);
  assert.equal(e.available, hist + simReleased);
  assert.equal(acquired(s).length, hist + simReleased);
  assert.ok(acquired(s).some((f) => f.source === "historical" && f.title === "John Wick"));
  if (simReleased) assert.ok(acquired(s).some((f) => f.source === "competition"));
  // Pre-acquisition box office stays out of s.films.
  assert.equal(s.films.length, 0);
  if (simUpcoming) {
    const before = eligibility(s).features;
    s = advance(s, 60);
    const releasedLater = s.competition.filter((x) => x.company === lg && x.release <= s.week).length;
    assert.equal(eligibility(s).features, hist + releasedLater);
    assert.ok(eligibility(s).features >= before);
  }
});

test("honored exclusive streaming contracts count as released but not as clear rights until they expire", () => {
  let s = advance(fresh(), 80);
  const wb = idxOf(s, "Warner Bros. Pictures");
  const rel = s.competition.filter((x) => x.company === wb && x.release <= s.week);
  assert.ok(rel.length >= 1);
  rel[0].rightsEnd = s.week + 20;
  rel[0].streamingPlatform = "Max";
  s = command(s, "acquireRivalStudio", { companyIndex: wb });
  const e = eligibility(s);
  assert.equal(e.available, e.features - 1);
  const locked = acquired(s).find((f) => f.competitionId === rel[0].id);
  assert.ok(locked);
  assert.equal(availableOn(s, locked), s.week + 20);
  // Cannot place the locked title on the service or license it exclusively while honoured.
  seedAcquiredLibraryOffers(s);
  assert.equal((locked.offers || []).length, 0);
  assert.throws(() => command(s, "accept", { id: locked.id, index: 0 }), /Rights unavailable/);
  s = advance(s, 21);
  const freed = acquired(s).find((f) => f.id === locked.id);
  assert.ok(availableOn(s, freed) <= s.week);
  assert.equal(eligibility(s).available, eligibility(s).features);
});

test("launching a streaming service with acquired subsidiary films includes them in the service library", () => {
  let s = advance(fresh(), 80);
  const wb = idxOf(s, "Warner Bros. Pictures");
  s = command(s, "acquireRivalStudio", { companyIndex: wb });
  const count = acquired(s).length;
  assert.ok(count >= 25);
  s.rep = 70;
  s.cash = 500000;
  s = command(s, "launch", { title: "Novux Play", wait: 1, price: 11, territories: 1, marketing: 80, content: 60, initial: "All" });
  assert.equal(s.empire.service.name, "Novux Play");
  assert.equal(library(s).filter((f) => f.onAir != null).length, count);
  s = advance(s, 3);
  assert.equal(s.empire.service.library, count);
  // Later window placement on an acquired title works too.
  const f = acquired(s)[0];
  s = command(s, "removeWindow", { id: f.id });
  assert.equal(library(s).find((x) => x.id === f.id).onAir, undefined);
  s = command(s, "window", { id: f.id, wait: 0, exclusive: "No" });
  assert.notEqual(library(s).find((x) => x.id === f.id).onAir, undefined);
  s = roundTrip(s);
  assert.equal(library(s).filter((x) => x.onAir != null).length, count);
});

test("acquired subsidiary films can be licensed for real post-acquisition cash", () => {
  let s = advance(fresh(), 80);
  s = command(s, "acquireRivalStudio", { companyIndex: idxOf(s, "Lionsgate") });
  seedAcquiredLibraryOffers(s);
  const book = licenseBook(s, "Offers", "", 0);
  assert.ok(book.groups.Offers.length > 0, "Film Licensing lists acquired catalog offers");
  assert.ok(book.groups.Offers.every(({ f }) => f.acquiredCatalog));
  const { f, i } = book.groups.Offers.find(({ x }) => x.channel === "Exclusive streaming") || book.groups.Offers[0];
  const cash = s.cash;
  s = command(s, "accept", { id: f.id, index: i });
  assert.ok(s.cash > cash, "licensing pays cash");
  const after = library(s).find((x) => x.id === f.id);
  assert.equal(after.deals.length, 1);
  assert.equal(licenseBook(s, "Active", "", 0).groups.Active.length, 1);
  // Exclusive third-party license keeps the title off the player's own service until it ends.
  if (after.deals[0].exclusive && after.deals[0].channel.includes("streaming")) assert.ok(availableOn(s, after) > s.week);
  const ledger = s.ledger.at(-1);
  assert.equal(ledger[3], f.id);
  s = advance(s, 8);
  assert.equal(computeAuthoritativeFinancials(s).balanceSheet.unreconciled, 0);
  assert.equal(s.films.length, 0);
});

test("pre-acquisition box office never leaks into Personal Career or player films; books reconcile", () => {
  let s = advance(fresh(), 80);
  const before = computeCareerStats(s);
  const unrBefore = computeAuthoritativeFinancials(s).balanceSheet.unreconciled;
  s = command(s, "acquireRivalStudio", { companyIndex: idxOf(s, "Warner Bros. Pictures") });
  seedAcquiredLibraryOffers(s);
  const f = acquired(s).find((x) => x.offers?.length);
  s = command(s, "accept", { id: f.id, index: 0 });
  s = advance(s, 30);
  const after = computeCareerStats(s);
  assert.equal(after.totalGross, before.totalGross);
  assert.equal(after.totalCredits, before.totalCredits);
  assert.equal(founderFilmography(s).length, 0);
  assert.equal(s.films.length, 0);
  assert.equal(unrBefore, 0);
  assert.equal(computeAuthoritativeFinancials(s).balanceSheet.unreconciled, 0);
  // No passive catalogue residuals for acquired titles (subsidiary catalog revenue already pays quarterly).
  assert.ok(!s.ledger.some(([, type, , id]) => type === "Catalogue residuals" && id <= -1000000));
});

test("existing saves that already own a subsidiary are backfilled on load", () => {
  let s = advance(fresh(), 80);
  s = command(s, "acquireRivalStudio", { companyIndex: idxOf(s, "Lionsgate") });
  const expected = eligibility(s).features;
  assert.ok(expected > 0);
  const raw = JSON.parse(JSON.stringify(s));
  delete raw.corporate.acquiredLibrary;
  delete raw.corporate.acquiredLibrarySeq;
  const loaded = migrate(raw);
  assert.equal(eligibility(loaded).features, expected);
  assert.equal(acquired(loaded).length, expected);
  seedAcquiredLibraryOffers(loaded);
  assert.ok(licenseBook(loaded, "Offers", "", 0).groups.Offers.some(({ f }) => f.acquiredCatalog));
  // Idempotent: reloading does not duplicate titles or change ids.
  const ids = acquired(loaded).map((f) => f.id).sort();
  const again = roundTrip(loaded);
  assert.deepEqual(acquired(again).map((f) => f.id).sort(), ids);
});

test("divesting a subsidiary removes its acquired catalog from Streaming and Licensing", () => {
  let s = advance(fresh(), 80);
  s = command(s, "acquireRivalStudio", { companyIndex: idxOf(s, "Warner Bros. Pictures") });
  s.rep = 70;
  s.cash = 500000;
  s = command(s, "launch", { title: "Novux Play", wait: 1, price: 11, territories: 1, marketing: 80, content: 60, initial: "All" });
  s = advance(s, 2);
  assert.ok(s.empire.service.library > 0);
  const sub = s.corporate.subsidiaries[0];
  s = command(s, "divestSubsidiary", { id: sub.id, subsidiaryId: sub.id });
  assert.equal(eligibility(s).features, 0);
  assert.equal(acquired(s).length, 0);
  seedAcquiredLibraryOffers(s);
  assert.equal(licenseBook(s, "Offers", "", 0).groups.Offers.filter(({ f }) => f.acquiredCatalog).length, 0);
  s = advance(s, 1);
  assert.equal(s.empire.service.library, 0);
  assert.equal(roundTrip(s).corporate.subsidiaries[0].active, false);
});
