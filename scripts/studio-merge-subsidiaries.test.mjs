import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  subsidiaryNameFor,
  subsidiaryForName,
  mergeTargetsFor,
  subsidiariesCanMerge,
  computeAuthoritativeFinancials,
  computeBalanceSheet,
} from "../work/studio-empire/corporate.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { subsidiaryPageHtml } from "../work/studio-empire/subsidiary-page-ui.js";
import { money } from "../work/studio-empire/currency.js";
import { initExecSuite, subsidiarySeatRole } from "../work/studio-empire/executives-p4c.js";
import { acquiredLibraryFilms } from "../work/studio-empire/acquired-library.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => '<div class="stats">' + rows.map(([k, v]) => k + ":" + v).join(" | ") + "</div>",
  table: (h, rows) => "<table><tbody>" + rows.map((r) => "<tr><td>" + r.join("</td><td>") + "</td></tr>").join("") + "</tbody></table>",
  btn: (label, action, id = "", cls = "") => '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  esc: (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  money,
};

function start() {
  return create(
    { studio: "Main Studio", producer: "Alex West", year: 2026, cash: 1000000, level: 1, mode: "Sandbox", unlimited: true, accept: true, rivals: 20 },
    4242,
  );
}

function found(s, name, kind = "Imprint") {
  const next = command(s, "createSubsidiary", { name, kind });
  return [next, next.corporate.subsidiaries.find((x) => x.name === name)];
}

function makeFilm(s, title, subsidiaryId, extra = {}) {
  const f = {
    id: ++s.seq,
    title,
    genre: "Drama",
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    runtime: 100,
    stage: "Marketing",
    budget: 4000,
    cost: 4200,
    revenue: 0,
    ads: 500,
    weekly: [],
    history: [],
    contracts: [],
    brands: [],
    deals: [],
    offers: [],
    spots: [],
    cast: [],
    crew: [],
    reviews: [],
    dom: 0,
    int: 0,
    subsidiaryId,
    ...extra,
  };
  s.films.push(f);
  return f;
}

function hireInto(s, roleId, poolRole) {
  initExecSuite(s);
  const cand = s.execSuite.candidates.find((c) => c.role === poolRole);
  assert.ok(cand, "candidate for " + poolRole);
  return command(s, "hireExecutive", { candidateId: cand.id, role: roleId, signingBonus: 0 });
}

const seat = (s, sub) => s.execSuite?.subsidiarySeats?.[String(sub.id)] ?? null;
const roundTrip = (s) => parseSaveFile(serializeSaveFile(s, 0)).state;
const byId = (s, id) => s.corporate.subsidiaries.find((x) => String(x.id) === String(id));

function twoLabels() {
  let s = start();
  let a, b, c;
  [s, a] = found(s, "Label A");
  [s, b] = found(s, "Label B", "Specialty Label");
  [s, c] = found(s, "Label C");
  return { s, a, b, c };
}

test("merge moves every kind of record to the survivor and dedupes co-labels", () => {
  let { s, a, b, c } = twoLabels();
  const lead = makeFilm(s, "Lead Film", a.id);
  const released = makeFilm(s, "Released Film", a.id, { stage: "Library", release: 0, actualRelease: 0, dom: 5000, int: 3000, revenue: 2000 });
  const coOnly = makeFilm(s, "Co-label Film", c.id, { coLabels: [a.id] });
  const bothLabels = makeFilm(s, "Both Labels Film", a.id, { coLabels: [b.id, c.id] });
  const survivorLead = makeFilm(s, "Survivor Lead Film", b.id, { coLabels: [a.id] });
  s.television ??= { series: [] };
  s.television.series.push({ id: 9001, title: "Series A", subsidiaryId: a.id, seasons: [] });
  s.empire ??= { ips: [] };
  s.empire.ips.push({ id: 9101, title: "IP A", holder: s.studio, deal: "Purchase", subsidiaryId: a.id });
  byId(s, a.id).ipIds = [9101];
  const brandId = s.brands.length;
  s.brands.push({ id: brandId, title: "Brand A", genre: "Drama", recognition: 40, fatigue: 0, entries: 0, gross: 0, subsidiaryId: a.id });
  byId(s, a.id).brandIds = [brandId];
  s.corporate.acquiredLibrary ??= [];
  s.corporate.acquiredLibrary.push({ id: -1000901, acquiredCatalog: true, subsidiaryId: a.id, acquiredFrom: "Label A", stage: "Library", title: "Library Title A", brands: [], deals: [] });
  s.competition.push({ id: -901, title: "Rival Catalog A", subsidiaryId: a.id, company: 0 });
  s.distribution ??= {};
  s.distribution.agreements ??= [];
  s.distribution.agreements.push({ id: 9201, kind: "self", title: "Label A deal", status: "Active", entityId: a.id, filmIds: [], history: [] });
  s.distribution.bookings ??= [];
  s.distribution.bookings.push({ id: 9301, filmId: lead.id, agreementId: null, entityId: a.id, status: "Booked" });

  s = command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: b.id });
  const film = (title) => s.films.find((f) => f.title === title);
  assert.equal(film("Lead Film").subsidiaryId, b.id);
  assert.equal(film("Released Film").subsidiaryId, b.id);
  assert.equal(film("Released Film").releaseLabel, "Label A", "released film keeps its original release label");
  assert.deepEqual(film("Co-label Film").coLabels, [b.id]);
  assert.equal(film("Both Labels Film").subsidiaryId, b.id);
  assert.deepEqual(film("Both Labels Film").coLabels, [c.id], "survivor dropped from co-labels when it becomes the lead");
  assert.equal(film("Survivor Lead Film").subsidiaryId, b.id);
  assert.deepEqual(film("Survivor Lead Film").coLabels, [], "survivor is not its own co-label");
  assert.equal(s.television.series.find((x) => x.title === "Series A").subsidiaryId, b.id);
  assert.equal(s.empire.ips.find((x) => x.title === "IP A").subsidiaryId, b.id);
  assert.equal(s.brands.find((x) => x.title === "Brand A").subsidiaryId, b.id);
  assert.ok(byId(s, b.id).ipIds.includes(9101));
  assert.ok(byId(s, b.id).brandIds.includes(brandId));
  assert.equal(s.corporate.acquiredLibrary.find((x) => x.title === "Library Title A").subsidiaryId, b.id);
  assert.equal(s.competition.find((x) => x.title === "Rival Catalog A").subsidiaryId, b.id);
  assert.equal(s.distribution.agreements.find((x) => x.id === 9201).entityId, b.id);
  assert.equal(s.distribution.bookings.find((x) => x.id === 9301).entityId, b.id);

  const merged = byId(s, a.id);
  assert.equal(merged.active, false);
  assert.equal(merged.mergedInto, b.id);
  assert.equal(merged.mergedWeek, s.week);
  assert.equal(subsidiaryNameFor(s, a.id), "Label A (merged into Label B)");
  assert.equal(subsidiaryForName(s, "Label A")?.id, b.id, "old name resolves to the survivor");
  assert.ok(s.news.some((n) => /merged subsidiary Label A into Label B/.test(n.text)));
  assert.ok(s.opex.restructuringLog.some((r) => r.type === "Merger" && r.cost === 0));

  const page = subsidiaryPageHtml(s, { subsidiaryDetailId: b.id, subsidiaryDetailTab: "films" }, helpers);
  for (const title of ["Lead Film", "Released Film", "Co-label Film", "Both Labels Film", "Survivor Lead Film"]) assert.match(page, new RegExp(title));
  const overview = subsidiaryPageHtml(s, { subsidiaryDetailId: b.id, subsidiaryDetailTab: "overview" }, helpers);
  assert.match(overview, /Merged in: Label A/);
  assert.equal(subsidiaryPageHtml(s, { subsidiaryDetailId: a.id }, helpers), "", "merged subsidiary has no active page");
});

test("merge compatibility: labels with labels, divisions only with the same kind", () => {
  let { s, a, b } = twoLabels();
  let arm1, arm2, lot1, lot2, tv;
  [s, arm1] = found(s, "Arm A", "Distribution Arm");
  [s, arm2] = found(s, "Arm B", "Distribution Arm");
  [s, lot1] = found(s, "Division A", "Studio Facilities & Lots Division");
  [s, lot2] = found(s, "Division B", "Studio Facilities & Lots Division");
  [s, tv] = found(s, "TV Label A", "Television Studio");
  const sub = (x) => byId(s, x.id);
  assert.equal(subsidiariesCanMerge(sub(a), sub(b)), true);
  assert.equal(subsidiariesCanMerge(sub(a), sub(tv)), true, "TV label is a label");
  assert.equal(subsidiariesCanMerge(sub(a), sub(arm1)), false, "Distribution Arm is not a film label");
  assert.equal(subsidiariesCanMerge(sub(arm1), sub(lot1)), false);
  assert.equal(subsidiariesCanMerge(sub(arm1), sub(arm2)), true);
  assert.equal(subsidiariesCanMerge(sub(lot1), sub(lot2)), true);
  assert.equal(subsidiariesCanMerge(sub(a), sub(a)), false);
  assert.deepEqual(mergeTargetsFor(s, arm1.id).map((x) => x.id), [arm2.id]);

  assert.throws(() => command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: arm1.id }), /only merge with/);
  assert.throws(() => command(s, "mergeSubsidiary", { subsidiaryId: arm1.id, targetId: lot1.id }), /same kind/);
  assert.throws(() => command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: a.id }), /itself/);
  assert.throws(() => command(s, "mergeSubsidiary", { subsidiaryId: a.id }), /Choose/);
  const ok = command(s, "mergeSubsidiary", { subsidiaryId: lot1.id, targetId: lot2.id });
  assert.equal(byId(ok, lot1.id).mergedInto, lot2.id);
  assert.throws(() => command(ok, "mergeSubsidiary", { subsidiaryId: lot1.id, targetId: lot2.id }), /not found/);
});

test("optional combined name is validated like rename", () => {
  let { s, a, b, c } = twoLabels();
  assert.throws(() => command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: b.id, name: "Label C" }), /already used/);
  assert.throws(() => command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: b.id, name: "X".repeat(61) }), /characters or fewer/);
  let m = command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: b.id, name: "Label A" });
  assert.equal(byId(m, b.id).name, "Label A", "combined company may take the merged label's name");
  assert.equal(subsidiaryForName(m, "Label B")?.id, b.id);
  m = command(m, "mergeSubsidiary", { subsidiaryId: c.id, targetId: b.id, name: "Label D" });
  assert.equal(byId(m, b.id).name, "Label D");
  assert.equal(subsidiaryForName(m, "Label A")?.id, b.id, "chained merges keep earlier names resolving");
  assert.equal(subsidiaryNameFor(m, a.id), "Label A (merged into Label D)");
});

test("the kept president stays and the other departs", () => {
  let { s, a, b, c } = twoLabels();
  const pool = subsidiarySeatRole(a.id);
  s = hireInto(s, pool, "Subsidiary President");
  s = hireInto(s, subsidiarySeatRole(b.id), "Subsidiary President");
  s = hireInto(s, subsidiarySeatRole(c.id), "Subsidiary President");
  const aName = seat(s, a).name;
  const bName = seat(s, b).name;
  const cName = seat(s, c).name;
  assert.notEqual(aName, bName);

  let m = command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: b.id, keepPresident: String(a.id) });
  assert.equal(seat(m, b)?.name, aName, "merged label's president kept");
  assert.equal(seat(m, b).subsidiaryId, b.id);
  assert.equal(seat(m, a), null);
  assert.ok(m.execSuite.history.some((h) => h.type === "Departed" && h.name === bName));

  m = command(m, "mergeSubsidiary", { subsidiaryId: c.id, targetId: b.id, keepPresident: String(b.id) });
  assert.equal(seat(m, b)?.name, aName, "survivor's president kept");
  assert.ok(m.execSuite.history.some((h) => h.type === "Departed" && h.name === cName));
  m = command(m, "advance", { weeks: 1 });
  assert.equal(seat(m, b)?.name, aName, "kept president survives weekly reconcile");
});

test("consolidated totals are unchanged by a merge", () => {
  let { s, a, b } = twoLabels();
  makeFilm(s, "Lead Film", a.id, { stage: "Library", release: 0, actualRelease: 0, dom: 5000, int: 3000, revenue: 2000 });
  makeFilm(s, "Lead Film B", b.id, { stage: "Library", release: 0, actualRelease: 0, dom: 1000, int: 500, revenue: 400 });
  s.ledger.push([0, "Subsidiary catalog · Label A", 300, null]);
  s = command(s, "advance", { weeks: 2 });
  const before = computeAuthoritativeFinancials(s, { period: "trailing_52w", scope: "consolidated" });
  const bsBefore = computeBalanceSheet(s);
  const cashBefore = s.cash;
  const m = command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: b.id });
  const after = computeAuthoritativeFinancials(m, { period: "trailing_52w", scope: "consolidated" });
  assert.equal(m.cash, cashBefore);
  assert.deepEqual(after.incomeStatement, before.incomeStatement);
  assert.deepEqual(computeBalanceSheet(m).totalAssets, bsBefore.totalAssets);
  const scoped = computeAuthoritativeFinancials(m, { period: "trailing_52w", scope: "subsidiary:" + b.id });
  assert.ok((scoped.incomeStatement.catalogSubsidiaryRevenue || 0) >= 300, "merged label's catalog revenue rolls into the survivor");
});

test("acquired catalogs keep syncing after their subsidiary is merged", () => {
  let s = start();
  const idx = s.companies.findIndex((c) => !c.acquired);
  s = command(s, "acquireRivalStudio", { companyIndex: idx });
  const acquired = s.corporate.subsidiaries.at(-1);
  let label;
  [s, label] = found(s, "Label A");
  const countBefore = acquiredLibraryFilms(s).length;
  assert.ok(countBefore > 0);
  s = command(s, "mergeSubsidiary", { subsidiaryId: acquired.id, targetId: label.id });
  const lib = acquiredLibraryFilms(s);
  assert.equal(lib.length, countBefore, "catalog titles stay owned");
  assert.ok(lib.every((f) => String(f.subsidiaryId) === String(label.id)));
  s = command(s, "advance", { weeks: 28 });
  assert.equal(acquiredLibraryFilms(s).length >= countBefore, true);
});

test("save/load round trip and 28 weekly ticks after a merge", () => {
  let { s, a, b } = twoLabels();
  makeFilm(s, "Lead Film", a.id, { coLabels: [] });
  makeFilm(s, "Co Film", b.id, { coLabels: [a.id] });
  s = command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: b.id, name: "Label D" });
  let loaded = migrate(roundTrip(s));
  assert.equal(byId(loaded, a.id).mergedInto, b.id);
  assert.equal(byId(loaded, b.id).name, "Label D");
  assert.equal(loaded.films.find((f) => f.title === "Lead Film").subsidiaryId, b.id);
  assert.equal(subsidiaryForName(loaded, "Label A")?.id, b.id);
  for (let i = 0; i < 7; i++) loaded = command(loaded, "advance", { weeks: 4 });
  assert.equal(loaded.films.find((f) => f.title === "Lead Film").subsidiaryId, b.id);
  assert.deepEqual(loaded.films.find((f) => f.title === "Co Film").coLabels ?? [], []);
  assert.equal(byId(loaded, a.id).active, false);
});

test("existing saves without merges are unaffected", () => {
  let { s, a } = twoLabels();
  makeFilm(s, "Lead Film", a.id);
  const loaded = migrate(roundTrip(s));
  assert.equal(loaded.corporate.subsidiaries.length, 3);
  for (const sub of loaded.corporate.subsidiaries) {
    assert.equal(sub.mergedInto, undefined);
    assert.equal(sub.absorbedNames, undefined);
    assert.equal(sub.active, true);
  }
  assert.equal(loaded.films.find((f) => f.title === "Lead Film").subsidiaryId, a.id);
  assert.equal(subsidiaryNameFor(loaded, a.id), "Label A");
  const page = subsidiaryPageHtml(loaded, { subsidiaryDetailId: a.id, subsidiaryDetailTab: "overview" }, helpers);
  assert.match(page, /Merge into…/);
  assert.doesNotMatch(page, /Merged in:/);
});

test("merge form lists only compatible survivors and offers the president choice", () => {
  let { s, a, b } = twoLabels();
  let arm;
  [s, arm] = found(s, "Arm A", "Distribution Arm");
  s = hireInto(s, subsidiarySeatRole(a.id), "Subsidiary President");
  const closed = subsidiaryPageHtml(s, { subsidiaryDetailId: a.id }, helpers);
  assert.match(closed, /data-action="requestMergeSubsidiary"/);
  assert.doesNotMatch(closed, /data-action="mergeSubsidiary"/);
  const open = subsidiaryPageHtml(s, { subsidiaryDetailId: a.id, subsidiaryMergeOpen: true }, helpers);
  assert.match(open, /data-action="mergeSubsidiary"/);
  assert.match(open, new RegExp('<option value="' + b.id + '"'));
  assert.doesNotMatch(open, new RegExp('<option value="' + arm.id + '"'));
  assert.match(open, /name="keepPresident"/);
  assert.match(open, /name="name"/);
  assert.doesNotMatch(open, /requestFoldSubsidiary/);
  const armOpen = subsidiaryPageHtml(s, { subsidiaryDetailId: arm.id, subsidiaryMergeOpen: true }, helpers);
  assert.doesNotMatch(armOpen, /data-action="mergeSubsidiary"/, "no compatible division to merge with");
});

test("president picker lists both presidents with their subsidiary, and handles vacant seats", () => {
  let { s, a, b } = twoLabels();
  const vacantOpen = subsidiaryPageHtml(s, { subsidiaryDetailId: a.id, subsidiaryMergeOpen: true }, helpers);
  assert.match(vacantOpen, /President who leads the merged company/);
  assert.match(vacantOpen, /Vacant seat · from Label B/);
  assert.match(vacantOpen, /Vacant seat · from Label A/);
  assert.match(vacantOpen, /value="none"[^>]*> Leave vacant/);

  s = hireInto(s, subsidiarySeatRole(a.id), "Subsidiary President");
  const aName = seat(s, a).name;
  const oneOpen = subsidiaryPageHtml(s, { subsidiaryDetailId: a.id, subsidiaryMergeOpen: true }, helpers);
  assert.ok(oneOpen.includes(aName + " · from Label A"));
  assert.match(oneOpen, /Vacant seat · from Label B/);
  assert.doesNotMatch(oneOpen, /Leave vacant/, "leave vacant only offered when both seats are vacant");

  s = hireInto(s, subsidiarySeatRole(b.id), "Subsidiary President");
  const bName = seat(s, b).name;
  const bothOpen = subsidiaryPageHtml(s, { subsidiaryDetailId: a.id, subsidiaryMergeOpen: true }, helpers);
  assert.ok(bothOpen.includes(aName + " · from Label A"));
  assert.ok(bothOpen.includes(bName + " · from Label B"));
});

test("choosing the merged subsidiary's president moves that seat to the survivor", () => {
  let { s, a, b } = twoLabels();
  s = hireInto(s, subsidiarySeatRole(a.id), "Subsidiary President");
  s = hireInto(s, subsidiarySeatRole(b.id), "Subsidiary President");
  const aName = seat(s, a).name;
  const bName = seat(s, b).name;
  const m = command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: b.id, keepPresident: String(a.id) });
  assert.equal(seat(m, b)?.name, aName);
  assert.equal(String(seat(m, b).subsidiaryId), String(b.id));
  assert.equal(seat(m, a), null);
  assert.ok(m.execSuite.history.some((h) => h.type === "Departed" && h.name === bName));
});

test("choosing the survivor's president keeps it and the merged president departs", () => {
  let { s, a, b } = twoLabels();
  s = hireInto(s, subsidiarySeatRole(a.id), "Subsidiary President");
  s = hireInto(s, subsidiarySeatRole(b.id), "Subsidiary President");
  const aName = seat(s, a).name;
  const bName = seat(s, b).name;
  const m = command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: b.id, keepPresident: String(b.id) });
  assert.equal(seat(m, b)?.name, bName);
  assert.equal(seat(m, a), null);
  assert.ok(m.execSuite.history.some((h) => h.type === "Departed" && h.name === aName));
});

test("vacant-seat cases: keeping a vacant seat leaves the survivor vacant, and both vacant can stay vacant", () => {
  let { s, a, b, c } = twoLabels();
  s = hireInto(s, subsidiarySeatRole(a.id), "Subsidiary President");
  const aName = seat(s, a).name;
  // Survivor vacant, merged label led: default keeps the only president.
  let m = command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: b.id });
  assert.equal(seat(m, b)?.name, aName, "the only president moves to the survivor by default");

  // Survivor vacant chosen explicitly while merged label has a president: that president departs.
  let { s: s2, a: a2, b: b2 } = twoLabels();
  s2 = hireInto(s2, subsidiarySeatRole(a2.id), "Subsidiary President");
  const a2Name = seat(s2, a2).name;
  let m2 = command(s2, "mergeSubsidiary", { subsidiaryId: a2.id, targetId: b2.id, keepPresident: String(b2.id) });
  assert.equal(seat(m2, b2), null, "choosing the vacant survivor seat leaves it vacant");
  assert.ok(m2.execSuite.history.some((h) => h.type === "Departed" && h.name === a2Name));

  // Merged label vacant chosen while survivor has a president: survivor president departs.
  let { s: s3, a: a3, b: b3 } = twoLabels();
  s3 = hireInto(s3, subsidiarySeatRole(b3.id), "Subsidiary President");
  const b3Name = seat(s3, b3).name;
  let m3 = command(s3, "mergeSubsidiary", { subsidiaryId: a3.id, targetId: b3.id, keepPresident: String(a3.id) });
  assert.equal(seat(m3, b3), null);
  assert.ok(m3.execSuite.history.some((h) => h.type === "Departed" && h.name === b3Name));

  // Both vacant, leave vacant.
  let { s: s4, a: a4, b: b4 } = twoLabels();
  initExecSuite(s4);
  let m4 = command(s4, "mergeSubsidiary", { subsidiaryId: a4.id, targetId: b4.id, keepPresident: "none" });
  assert.equal(seat(m4, b4) ?? null, null);
  m4 = command(m4, "advance", { weeks: 1 });
  assert.equal(seat(m4, b4) ?? null, null, "vacant survivor stays vacant after a weekly tick");
  void c;
});

test("a producer serving as label president is treated like any other seat holder", () => {
  let { s, a, b } = twoLabels();
  initExecSuite(s);
  s.execSuite.subsidiarySeats[String(a.id)] = {
    id: "producer-president-a",
    role: subsidiarySeatRole(a.id),
    title: "President, Label A",
    holderType: "producer",
    name: "Producer President A",
    baseSalary: 100,
    severanceMonths: 6,
    subsidiaryId: a.id,
  };
  s.execSuite.subsidiarySeats[String(b.id)] = {
    id: "producer-president-b",
    role: subsidiarySeatRole(b.id),
    title: "President, Label B",
    holderType: "producer",
    name: "Producer President B",
    baseSalary: 100,
    severanceMonths: 6,
    subsidiaryId: b.id,
  };
  const open = subsidiaryPageHtml(s, { subsidiaryDetailId: a.id, subsidiaryMergeOpen: true }, helpers);
  assert.ok(open.includes("Producer President A · from Label A"));
  assert.ok(open.includes("Producer President B · from Label B"));
  const m = command(s, "mergeSubsidiary", { subsidiaryId: a.id, targetId: b.id, keepPresident: String(a.id) });
  assert.equal(seat(m, b)?.name, "Producer President A");
  assert.equal(seat(m, b).holderType, "producer");
  assert.ok(m.execSuite.history.some((h) => h.type === "Departed" && h.name === "Producer President B"));
});
