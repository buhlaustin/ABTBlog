import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  filmCoLabelIds,
  filmLabelIds,
  filmHasLabel,
  filmLabelShare,
  filmLabelsText,
  computeAuthoritativeFinancials,
} from "../work/studio-empire/corporate.js";
import { filmDetailHeaderHtml, filmCreditsHtml } from "../work/studio-empire/film-detail-ui.js";
import { filmLabelControlsHtml } from "../work/studio-empire/corporate-ui.js";
import { subsidiaryPageData } from "../work/studio-empire/subsidiary-page-ui.js";
import { buildVisualReleaseCalendar } from "../work/studio-empire/qol.js";
import { buildExecutiveOverviewData } from "../work/studio-empire/management.js";
import {
  agreementsForFilm,
  attachFilmToAgreement,
  attachedAgreement,
  listAgreements,
} from "../work/studio-empire/distribution.js";
import { filmDistributionChoices } from "../work/studio-empire/distribution-ui.js";

const helpers = {
  esc: (x) => String(x ?? ""),
  btn: (label, action, id = "", cls = "") => `<button class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`,
  form: (action, html, label, id = "") => `<form data-action="${action}" data-id="${id}">${html}<button>${label}</button></form>`,
  select: (label, key, opts, v) =>
    `<label>${label}<select name="${key}">${(opts || [])
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return `<option value="${id}" ${String(id) === String(v ?? "") ? "selected" : ""}>${t}</option>`;
      })
      .join("")}</select></label>`,
  person: () => "Crew",
};

function start() {
  const s = create({ studio: "Harborlight Studios", producer: "Alex West", year: 2016, cash: 500000, level: 1 }, 77);
  s.cash = 500000;
  return s;
}

let state = null;
function run(s, action, d) {
  state = command(s, action, d);
  return state;
}
function addLabel(s, name, kind = "Specialty Label") {
  const next = run(s, "createSubsidiary", { name, kind });
  return [next, next.corporate.subsidiaries.find((x) => x.name === name)];
}

function film(s, extra = {}) {
  const f = {
    id: ++s.seq,
    title: extra.title || "Tidewater",
    genre: "Drama",
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    runtime: 104,
    stage: extra.stage || "Marketing",
    budget: 4000,
    cost: extra.cost ?? 4200,
    revenue: extra.revenue ?? 0,
    ads: 500,
    weekly: extra.weekly || [],
    history: [],
    contracts: [],
    brands: [],
    deals: [],
    offers: [],
    spots: [],
    cast: [],
    crew: [],
    reviews: [],
    writer: s.people.find((p) => p.role === "Writer")?.id ?? s.people[0].id,
    dom: extra.dom || 0,
    int: extra.int || 0,
    ...extra,
  };
  s.films.push(f);
  return f;
}

function setup() {
  let s = start();
  let lead, co, third, arm;
  [s, lead] = addLabel(s, "Northwind Label");
  [s, co] = addLabel(s, "Bluecrest Label");
  [s, third] = addLabel(s, "Redcedar Label");
  [s, arm] = addLabel(s, "Harborlight Distribution Arm", "Distribution Arm");
  return { s, lead, co, third, arm };
}

function formAssign(s, f, leadId, coIds) {
  const d = { id: f.id, subsidiaryId: leadId == null ? "" : String(leadId), coLabelsPresent: "1" };
  for (const id of coIds) d["coLabel_" + id] = "on";
  const next = run(s, "assignFilmSubsidiary", d);
  return [next, next.films.find((x) => x.id === f.id)];
}

test("old saves normalize to no co-labels and invalid co-labels are dropped", () => {
  const { s, lead, co, arm } = setup();
  const old = film(s, { title: "Old Save Film", subsidiaryId: lead.id });
  const bad = film(s, { title: "Bad Co-labels", subsidiaryId: lead.id, coLabels: [co.id, co.id, lead.id, arm.id, 99999, null] });
  const notArray = film(s, { title: "Not Array", coLabels: "nope" });
  migrate(s);
  assert.equal(old.coLabels, undefined);
  assert.deepEqual(filmCoLabelIds(old), []);
  assert.deepEqual(bad.coLabels, [co.id]);
  assert.deepEqual(notArray.coLabels, []);
  assert.deepEqual(filmLabelIds(bad), [lead.id, co.id]);
});

test("co-label picker saves multiple labels, excludes the lead and rejects a Distribution Arm", () => {
  let { s, lead, co, third, arm } = setup();
  let f = film(s, { title: "Picker Film" });
  [s, f] = formAssign(s, f, lead.id, [co.id, third.id]);
  assert.equal(f.subsidiaryId, lead.id);
  assert.deepEqual(f.coLabels, [co.id, third.id]);
  [s, f] = formAssign(s, f, co.id, [co.id, third.id]);
  assert.equal(f.subsidiaryId, co.id);
  assert.deepEqual(f.coLabels, [third.id], "new lead is removed from co-labels");
  const before = s;
  assert.throws(() => formAssign(before, f, co.id, [arm.id]), /operating division|Distribution/);
  [s, f] = formAssign(s, f, co.id, []);
  assert.deepEqual(f.coLabels, []);
  const html = filmLabelControlsHtml(s, Object.assign(f, { subsidiaryId: lead.id, coLabels: [third.id] }), helpers);
  assert.match(html, /name="coLabelsPresent"/);
  assert.match(html, new RegExp('name="coLabel_' + co.id + '"'));
  assert.doesNotMatch(html, new RegExp('name="coLabel_' + lead.id + '"'), "lead is not offered as a co-label");
  assert.doesNotMatch(html, new RegExp('name="coLabel_' + arm.id + '"'), "Distribution Arm is not offered");
  assert.match(html, new RegExp('name="coLabel_' + third.id + '" checked'));
});

test("film header and credits list every label, lead first", () => {
  const { s, lead, co, third } = setup();
  const f = film(s, { title: "Header Film", subsidiaryId: lead.id, coLabels: [co.id, third.id] });
  assert.equal(filmLabelsText(s, f), "Northwind Label / Bluecrest Label / Redcedar Label");
  const header = filmDetailHeaderHtml(s, f, helpers);
  assert.match(header, /Northwind Label \/ Bluecrest Label \/ Redcedar Label/);
  const credits = filmCreditsHtml(s, f, helpers);
  assert.match(credits, /Production labels/);
  assert.match(credits, /Northwind Label \/ Bluecrest Label \/ Redcedar Label/);
  const solo = film(s, { title: "Solo Film", subsidiaryId: lead.id });
  assert.doesNotMatch(filmCreditsHtml(s, solo, helpers), /Production labels/);
  const parentLead = film(s, { title: "Parent Lead", coLabels: [co.id] });
  assert.equal(filmLabelsText(s, parentLead), "Harborlight Studios / Bluecrest Label");
});

test("film appears on each label's page and in per-label filters", () => {
  const { s, lead, co, third } = setup();
  const f = film(s, { title: "Shared Slate Film", subsidiaryId: lead.id, coLabels: [co.id], stage: "Marketing" });
  for (const sub of [lead, co]) {
    const data = subsidiaryPageData(s, sub);
    assert.ok(data.films.some((x) => x.id === f.id), sub.name + " lists the film");
  }
  assert.ok(!subsidiaryPageData(s, third).films.some((x) => x.id === f.id));
  assert.ok(filmHasLabel(f, co.id));
  f.stage = "Marketing";
  const unscheduledCo = buildVisualReleaseCalendar(s, { filters: { subsidiary: String(co.id) } }).unscheduled;
  const unscheduledThird = buildVisualReleaseCalendar(s, { filters: { subsidiary: String(third.id) } }).unscheduled;
  const unscheduledParent = buildVisualReleaseCalendar(s, { filters: { subsidiary: "parent" } }).unscheduled;
  assert.ok(unscheduledCo.some((x) => x.id === f.id), "co-label filter includes the film");
  assert.ok(!unscheduledThird.some((x) => x.id === f.id));
  assert.ok(!unscheduledParent.some((x) => x.id === f.id));
});

test("per-label P&L splits a co-labeled film evenly and consolidated totals stay unchanged", () => {
  const { s, lead, co } = setup();
  const f = film(s, { title: "Split Film", subsidiaryId: lead.id, stage: "Library", release: 1, actualRelease: 1, weekly: [{ total: 1000 }], revenue: 9000, dom: 6000, int: 3000 });
  s.week = Math.max(s.week, 10);
  s.ledger.push([5, "Box office receipts · Split Film", 9000, f.id]);
  s.ledger.push([6, "Production · Split Film", -3000, f.id]);
  const before = {
    consolidated: computeAuthoritativeFinancials(s, { period: "lifetime", scope: "consolidated" }),
    lead: computeAuthoritativeFinancials(s, { period: "lifetime", scope: "subsidiary:" + lead.id }),
  };
  f.coLabels = [co.id];
  const after = {
    consolidated: computeAuthoritativeFinancials(s, { period: "lifetime", scope: "consolidated" }),
    lead: computeAuthoritativeFinancials(s, { period: "lifetime", scope: "subsidiary:" + lead.id }),
    co: computeAuthoritativeFinancials(s, { period: "lifetime", scope: "subsidiary:" + co.id }),
    parent: computeAuthoritativeFinancials(s, { period: "lifetime", scope: "parent" }),
  };
  assert.deepEqual(after.consolidated.incomeStatement, before.consolidated.incomeStatement);
  assert.deepEqual(after.consolidated.cashFlow, before.consolidated.cashFlow);
  assert.equal(before.lead.incomeStatement.totalRevenue, 9000);
  assert.equal(after.lead.incomeStatement.totalRevenue, 4500);
  assert.equal(after.co.incomeStatement.totalRevenue, 4500);
  assert.equal(after.lead.incomeStatement.totalExpenses, 1500);
  assert.equal(after.co.incomeStatement.totalExpenses, 1500);
  assert.equal(after.parent.incomeStatement.totalRevenue, 0);
  const breakdown = after.consolidated.entityBreakdown.subsidiaries;
  const leadRow = breakdown.find((x) => String(x.id) === String(lead.id));
  const coRow = breakdown.find((x) => String(x.id) === String(co.id));
  assert.equal(leadRow.revenue, 4500);
  assert.equal(coRow.revenue, 4500);
  assert.equal(filmLabelShare(f, lead.id), 0.5);

  const parentLead = film(s, { title: "Parent Split", coLabels: [co.id] });
  s.ledger.push([7, "Box office receipts · Parent Split", 1000, parentLead.id]);
  const p = computeAuthoritativeFinancials(s, { period: "lifetime", scope: "parent" });
  const c = computeAuthoritativeFinancials(s, { period: "lifetime", scope: "subsidiary:" + co.id });
  assert.equal(filmLabelShare(parentLead, null), 0.5);
  assert.ok(p.incomeStatement.totalRevenue >= 500);
  assert.equal(c.incomeStatement.totalRevenue, 5000);

  const overview = buildExecutiveOverviewData(s, { period: "lifetime", scope: "subsidiary:" + co.id });
  assert.ok(overview.operations.scopedFilms.some((x) => x.id === f.id));
});

test("folding or divesting a label cleans co-labels; a removed lead returns the film to the Main Studio", () => {
  let { s, lead, co, third } = setup();
  let a = film(s, { title: "Co Removed", subsidiaryId: lead.id, coLabels: [co.id, third.id] });
  let b = film(s, { title: "Lead Removed", subsidiaryId: co.id, coLabels: [third.id] });
  s = run(s, "foldSubsidiary", { subsidiaryId: co.id });
  a = s.films.find((x) => x.title === "Co Removed");
  b = s.films.find((x) => x.title === "Lead Removed");
  assert.deepEqual(a.coLabels, [third.id]);
  assert.equal(a.subsidiaryId, lead.id);
  assert.equal(b.subsidiaryId, undefined, "removed lead returns to Main Studio, not promoted");
  assert.deepEqual(b.coLabels, [third.id], "remaining co-labels stay");

  let c = film(s, { title: "Divested Co", subsidiaryId: lead.id, coLabels: [third.id] });
  s = run(s, "divestSubsidiary", { subsidiaryId: third.id });
  a = s.films.find((x) => x.title === "Co Removed");
  b = s.films.find((x) => x.title === "Lead Removed");
  c = s.films.find((x) => x.title === "Divested Co");
  assert.deepEqual(c.coLabels, []);
  assert.deepEqual(a.coLabels, []);
  assert.deepEqual(b.coLabels, []);
  assert.equal(b.subsidiaryId, undefined);
});

function signDeal(holder, entityId, exhibitor) {
  holder.s = run(holder.s, "distNegotiate", {
    kind: "exhibition",
    exhibitor,
    entityId,
    studioShare: 45,
    exhibitorShare: 55,
    guaranteedFilms: 2,
    optionalFilms: 2,
    domestic: true,
    international: true,
  });
  return listAgreements(holder.s).at(-1);
}

test("co-label and parent agreements apply, ordered lead, co-labels, then parent, without double fulfillment", () => {
  let { s, lead, co, third } = setup();
  const holder = { s };
  const parentId = signDeal(holder, "", "regal").id;
  const leadDealId = signDeal(holder, lead.id, "amc").id;
  const coDealId = signDeal(holder, co.id, "cinemark").id;
  const otherDealId = signDeal(holder, third.id, "regal").id;
  s = holder.s;
  const live = (id) => listAgreements(s).find((a) => a.id === id);
  const parentDeal = live(parentId);
  const leadDeal = live(leadDealId);
  const coDeal = live(coDealId);
  const otherDeal = live(otherDealId);
  assert.equal(String(parentDeal.entityId ?? ""), "");

  let f = film(s, { title: "Booking Film", subsidiaryId: lead.id, coLabels: [co.id] });
  const ids = agreementsForFilm(s, f).map((a) => a.id);
  assert.deepEqual(ids, [leadDeal.id, coDeal.id, parentDeal.id]);
  assert.ok(!ids.includes(otherDeal.id));

  attachFilmToAgreement(s, coDeal.id, f.id);
  assert.equal(attachedAgreement(s, f).id, coDeal.id);
  assert.ok(coDeal.filmIds.includes(f.id));
  assert.ok(!leadDeal.filmIds.includes(f.id));
  assert.ok(!parentDeal.filmIds.includes(f.id));
  const counted = [leadDeal, coDeal, parentDeal, otherDeal].filter((a) => (a.filmIds || []).includes(f.id));
  assert.equal(counted.length, 1, "film counts toward only the agreement it is booked under");

  s = run(s, "distAssign", { filmId: f.id, agreementId: parentDeal.id });
  f = s.films.find((x) => x.title === "Booking Film");
  for (const a of [parentDeal, coDeal, leadDeal, otherDeal]) Object.assign(a, listAgreements(s).find((x) => x.id === a.id));
  assert.equal(attachedAgreement(s, f).id, parentDeal.id);
  assert.ok(!coDeal.filmIds.includes(f.id), "moving agreements releases the previous slot");

  const choices = filmDistributionChoices(s, f).map(([, label]) => label);
  assert.ok(choices.some((t) => t.includes("Bluecrest Label")));
  assert.ok(choices.some((t) => t.includes("Parent")));

  const unlabeled = film(s, { title: "Unlabeled Film" });
  assert.deepEqual(agreementsForFilm(s, unlabeled).map((a) => a.id), [parentDeal.id]);
  assert.throws(() => attachFilmToAgreement(s, coDeal.id, unlabeled.id), /different studio label/);

  const parentLead = film(s, { title: "Parent Lead Film", coLabels: [co.id] });
  assert.deepEqual(agreementsForFilm(s, parentLead).map((a) => a.id), [parentDeal.id, coDeal.id]);

  const labeledOnly = film(s, { title: "Lead Only", subsidiaryId: lead.id });
  assert.deepEqual(agreementsForFilm(s, labeledOnly).map((a) => a.id), [leadDeal.id, parentDeal.id]);
});

test("rival co-production keeps working alongside internal co-labels", () => {
  let { s, lead, co } = setup();
  let f = film(s, { title: "Rival Co Film", subsidiaryId: lead.id, stage: "Development" });
  [s, f] = formAssign(s, f, lead.id, [co.id]);
  const partner = (s.companies || []).findIndex((c) => !c.acquired);
  assert.ok(partner >= 0, "needs a rival");
  s = run(s, "configureCoProduction", { id: f.id, partnerCompany: String(partner), budgetSplitPct: 60, marketingSplitPct: 50, revenueSplitPct: 55, ipOwner: "Shared" });
  f = s.films.find((x) => x.title === "Rival Co Film");
  assert.ok(f.coProduction);
  assert.equal(f.coProduction.budgetSplitPct, 60);
  assert.deepEqual(f.coLabels, [co.id]);
  assert.equal(f.subsidiaryId, lead.id);
  [s, f] = formAssign(s, f, lead.id, []);
  assert.deepEqual(f.coLabels, []);
  assert.ok(f.coProduction, "clearing co-labels leaves the rival co-production");
});
