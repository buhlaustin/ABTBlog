import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, quote, openingRange, free, fee, scheduleRivals } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  NOVUX_TECHS,
  NOVUX_TECH_MAP,
  initNovux,
  startResearch,
  novuxWeek,
  novuxProductionModifiers,
  completionBondFee,
  isDeagingEligibleFilm,
  canLicenseTechToRivals,
  canLicenseTechToExhibitors,
  quoteEnterpriseLicense,
  quoteFilmLicense,
  quoteExhibitorLicense,
  signEnterpriseContract,
  licenseTechToRival,
  signExhibitorContract,
} from "../work/studio-empire/novux.js";
import { computeOpexBreakdown } from "../work/studio-empire/opex.js";
import { realEstateWeeklyUpkeep, initRealEstate } from "../work/studio-empire/realestate.js";
import { facilityWeeklyUpkeep } from "../work/studio-empire/production.js";
import { offers } from "../work/studio-empire/commerce.js";
import { novuxPanel } from "../work/studio-empire/phase4a-ui.js";
import { money } from "../work/studio-empire/currency.js";

const NEW_TECHS = [
  ["previs_lab", 12000, 26],
  ["digital_deaging", 40000, 52],
  ["creature_shop", 18000, 30],
  ["motion_control", 15000, 26],
  ["forensic_watermark", 8000, 16],
  ["biometric_screenings", 10000, 20],
  ["cloud_dailies", 14000, 24],
  ["green_stage", 20000, 40],
  ["accessibility_suite", 6000, 12],
];

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) =>
    "<table><thead><tr><th>" +
    h.split("|").join("</th><th>") +
    "</th></tr></thead><tbody>" +
    rows.map((r) => "<tr><td>" + r.join("</td><td>") + "</td></tr>").join("") +
    "</tbody></table>",
  btn: (label, action, id = "") =>
    '<button data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  form: (a, b, l) => "<form data-action=\"" + a + "\">" + b + l + "</form>",
  field: (l, k) => "<label>" + l + "<input name=\"" + k + "\"></label>",
  select: (l, k, opts) =>
    "<label>" +
    l +
    "<select name=\"" +
    k +
    "\">" +
    opts.map((o) => {
      const [id, t] = Array.isArray(o) ? o : [o, o];
      return "<option value=\"" + id + "\">" + t + "</option>";
    }).join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money,
};

function freshStudio(opts = {}) {
  const s = create(
    {
      studio: "Lab Pictures",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: opts.sandbox ? 2000000 : 800000,
      mode: opts.sandbox ? "Sandbox" : "Career",
      unlimited: Boolean(opts.sandbox),
      accept: true,
      rivals: 4,
    },
    opts.seed || 4242,
  );
  s.cash = 2000000;
  s.rules = { ...(s.rules || {}), unlimited: true, accept: true, noIncident: true, noCapacity: true };
  return s;
}

function pay(s, _f, type, n) {
  s.cash += n;
  (s.ledger ??= []).push([s.week, type, n, 0]);
}

function unlock(s, id) {
  const n = initNovux(s);
  n.techs[id].unlocked = true;
  n.techs[id].level = 1;
  n.techs[id].researching = false;
}

function pickFree(s, role, count = 1) {
  return s.people.filter((p) => p.role === role && free(s, p)).slice(0, count);
}

function developToCasting(s, opts = {}) {
  s = command(s, "create", {
    title: opts.title || "Lab Film",
    genre: opts.genre || "Drama",
    premise: "R&D lab test",
    audience: "Adults",
    rating: "PG-13",
    budget: opts.budget || 4000,
    kind: opts.kind || "Original",
    brand: opts.brand ?? "",
  });
  const filmId = s.films.at(-1).id;
  const writer = pickFree(s, "Writer", 1)[0];
  s = command(s, "write", {
    id: filmId,
    writer: writer.id,
    price: Math.max(50, fee(writer) * 2),
    weeks: opts.writeWeeks || 6,
  });
  const film = () => s.films.find((f) => f.id === filmId);
  while (film().stage === "Writing") s = command(s, "advance", { weeks: 1 });
  s = command(s, "approve", { id: filmId });
  return { s, filmId };
}

function startShoot(s, filmId, opts = {}) {
  const dir = pickFree(s, "Director", 1)[0];
  const [a1, a2] = pickFree(s, "Actor", 2);
  return command(s, "shoot", {
    id: filmId,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    budget: opts.budget || 4000,
    weeks: opts.weeks || 6,
  });
}

test("nine studio-lab technologies match the approved costs, durations, and generic names", () => {
  assert.equal(NOVUX_TECHS.length, 26);
  for (const [id, cost, duration] of NEW_TECHS) {
    const spec = NOVUX_TECH_MAP[id];
    assert.ok(spec, id + " missing");
    assert.equal(spec.cost, cost);
    assert.equal(spec.duration, duration);
    assert.equal(spec.name.startsWith("Novux"), false, spec.name + " should use a generic name");
    assert.ok(spec.capability);
    assert.ok(spec.effects && Object.keys(spec.effects).length);
  }
  const licensing = {
    previs_lab: { licensable: true, licenseScope: "enterprise", exhibitorLicensable: false, baseLicenseFee: 320 },
    digital_deaging: { licensable: true, licenseScope: "film", exhibitorLicensable: false, baseLicenseFee: 1100 },
    creature_shop: { licensable: false, licenseScope: "enterprise", exhibitorLicensable: false, baseLicenseFee: 0 },
    motion_control: { licensable: false, licenseScope: "enterprise", exhibitorLicensable: false, baseLicenseFee: 0 },
    forensic_watermark: { licensable: true, licenseScope: "enterprise", exhibitorLicensable: true, baseLicenseFee: 240 },
    biometric_screenings: { licensable: true, licenseScope: "enterprise", exhibitorLicensable: false, baseLicenseFee: 300 },
    cloud_dailies: { licensable: true, licenseScope: "enterprise", exhibitorLicensable: false, baseLicenseFee: 360 },
    green_stage: { licensable: false, licenseScope: "enterprise", exhibitorLicensable: false, baseLicenseFee: 0 },
    accessibility_suite: { licensable: true, licenseScope: "enterprise", exhibitorLicensable: true, baseLicenseFee: 150 },
  };
  for (const [id, expected] of Object.entries(licensing)) {
    const spec = NOVUX_TECH_MAP[id];
    assert.equal(spec.licensable, expected.licensable, id + " licensable");
    assert.equal(spec.licenseScope, expected.licenseScope, id + " licenseScope");
    assert.equal(spec.exhibitorLicensable, expected.exhibitorLicensable, id + " exhibitorLicensable");
    assert.equal(spec.baseLicenseFee, expected.baseLicenseFee, id + " baseLicenseFee");
  }
});

test("each new technology can be researched and completed", () => {
  let s = freshStudio({ sandbox: true });
  s.cash = 5000000;
  for (const [id, , duration] of NEW_TECHS) {
    s = command(s, "startNovuxResearch", { techId: id });
    assert.equal(s.novux.techs[id].researching, true, id + " should enter R&D");
    s = command(s, "advance", { weeks: duration });
    assert.equal(s.novux.techs[id].unlocked, true, id + " should unlock after " + duration + " weeks");
    assert.equal(s.novux.techs[id].researching, false);
  }
});

test("old saves without the new tech keys load and backfill locked lab entries", () => {
  const s = freshStudio();
  initNovux(s);
  for (const [id] of NEW_TECHS) delete s.novux.techs[id];
  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  for (const [id] of NEW_TECHS) {
    assert.ok(loaded.novux.techs[id], id + " should be restored on load");
    assert.equal(loaded.novux.techs[id].unlocked, false);
    assert.equal(loaded.novux.techs[id].researching, false);
  }
  assert.equal(loaded.novux.techs.novux_sphere.unlocked, true);
});

test("sandbox studios list the new R&D items on the research panel", () => {
  const s = freshStudio({ sandbox: true });
  const html = novuxPanel(s, helpers, { novuxTab: "rd" });
  assert.match(html, /\/ 26/);
  for (const [id] of NEW_TECHS) {
    assert.match(html, new RegExp(NOVUX_TECH_MAP[id].name));
  }
});

function writingDuration(s, title, weeks) {
  s = command(s, "create", {
    title,
    genre: "Drama",
    premise: "R&D lab test",
    audience: "Adults",
    rating: "PG-13",
    budget: 4000,
  });
  const filmId = s.films.at(-1).id;
  const writer = pickFree(s, "Writer", 1)[0];
  s = command(s, "write", {
    id: filmId,
    writer: writer.id,
    price: Math.max(50, fee(writer) * 2),
    weeks,
  });
  return { s, duration: s.films.find((f) => f.id === filmId).duration };
}

test("Previs Lab shortens writing by 1 week and lowers overtime overrun cost", () => {
  const baseline = writingDuration(freshStudio({ seed: 11 }), "Previs Base", 6);
  assert.equal(baseline.duration, 6);

  let lab = freshStudio({ seed: 11 });
  unlock(lab, "previs_lab");
  const cut = writingDuration(lab, "Previs Lab Cut", 6);
  assert.equal(cut.duration, 5);
  assert.equal(novuxProductionModifiers(cut.s).preWeekCut, 1);
  assert.equal(novuxProductionModifiers(cut.s).overrunRiskCut, 0.1);
  assert.equal(novuxProductionModifiers(cut.s).overrunCostCut, 0.18);
});

test("Digital De-Aging adds craft on period and sequel films and eases older-star fit", () => {
  const s = freshStudio();
  const period = { genre: "Historical Epic", kind: "Original", brands: [] };
  const sequel = { genre: "Drama", kind: "Sequel", brands: [0] };
  const modern = { genre: "Comedy", kind: "Original", brands: [] };
  assert.equal(isDeagingEligibleFilm(s, period), true);
  assert.equal(isDeagingEligibleFilm(s, sequel), true);
  assert.equal(isDeagingEligibleFilm(s, modern), false);
  const beforePeriod = novuxProductionModifiers(s, period).qualityBonus;
  const beforeModern = novuxProductionModifiers(s, modern).qualityBonus;
  unlock(s, "digital_deaging");
  assert.equal(novuxProductionModifiers(s, period).qualityBonus, beforePeriod + 4);
  assert.equal(novuxProductionModifiers(s, modern).qualityBonus, beforeModern);
  assert.equal(novuxProductionModifiers(s, sequel).deagingFitBonus, 3);
  assert.equal(novuxProductionModifiers(s, modern).deagingFitBonus, 0);
});

test("Creature Shop discounts Horror/Fantasy/Sci-Fi shoots and adds craft", () => {
  let s = freshStudio();
  let developed = developToCasting(s, { title: "Creature Base", genre: "Horror", budget: 4000 });
  s = developed.s;
  const film = s.films.find((f) => f.id === developed.filmId);
  const dir = pickFree(s, "Director", 1)[0];
  const [a1, a2] = pickFree(s, "Actor", 2);
  const before = quote(s, {
    id: film.id,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    budget: 4000,
    weeks: 6,
  });
  unlock(s, "creature_shop");
  const after = quote(s, {
    id: film.id,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    budget: 4000,
    weeks: 6,
  });
  assert.ok(after.remaining < before.remaining, "Creature Shop should lower Horror shoot cost");
  assert.equal(
    novuxProductionModifiers(s, film).shootCostDisc,
    Math.round((novuxProductionModifiers({ ...s, novux: undefined }, film).shootCostDisc + 0.05) * 1000) / 1000,
  );
  const dramaDisc = novuxProductionModifiers(s, { ...film, genre: "Drama" }).shootCostDisc;
  const horrorDisc = novuxProductionModifiers(s, film).shootCostDisc;
  assert.equal(horrorDisc, Math.round((dramaDisc + 0.05) * 1000) / 1000);
});

test("Motion-Control Rigs lower completion bond and production insurance, and boost Action craft", () => {
  let s = freshStudio();
  const baseBond = completionBondFee(s, 10000);
  unlock(s, "motion_control");
  const cutBond = completionBondFee(s, 10000);
  assert.equal(cutBond, Math.round(baseBond * 0.85));
  const actionBonus = novuxProductionModifiers(s, { genre: "Action" }).qualityBonus;
  const dramaBonus = novuxProductionModifiers(s, { genre: "Drama" }).qualityBonus;
  assert.equal(actionBonus, dramaBonus + 3);

  let developed = developToCasting(s, { title: "Bond Film", genre: "Action" });
  s = developed.s;
  s.films.find((f) => f.id === developed.filmId); // keep film in Casting so insurance has an active footprint after shoot
  const beforeInsureStudio = freshStudio();
  let d1 = developToCasting(beforeInsureStudio, { title: "Insure Base", genre: "Action" });
  let baseShoot = startShoot(d1.s, d1.filmId, { budget: 4000, weeks: 6 });
  const baseIns = computeOpexBreakdown(baseShoot).categories.insurance;

  let motionStudio = freshStudio();
  unlock(motionStudio, "motion_control");
  let d2 = developToCasting(motionStudio, { title: "Insure Motion", genre: "Action" });
  let motionShoot = startShoot(d2.s, d2.filmId, { budget: 4000, weeks: 6 });
  const motionIns = computeOpexBreakdown(motionShoot).categories.insurance;
  assert.ok(motionIns < baseIns, "Motion-Control should lower production insurance");
});

test("Forensic Watermarking lifts streaming and home-entertainment offers", () => {
  let s = freshStudio();
  let developed = developToCasting(s, { title: "Watermark Film" });
  s = startShoot(developed.s, developed.filmId);
  const filmId = developed.filmId;
  const film = () => s.films.find((f) => f.id === filmId);
  while (film().stage === "Filming") {
    if (film().event) s = command(s, "resolve", { id: filmId, choice: "pay" });
    s = command(s, "advance", { weeks: 1 });
  }
  s = command(s, "post", { id: filmId, editing: 120, effects: 80, sound: 60, testing: 40, reshoots: 0 });
  while (film().stage === "Finishing") s = command(s, "advance", { weeks: 1 });
  s = command(s, "market", { id: filmId, strategy: "Streaming", ads: 800, wait: 1 });
  while (film().stage === "Scheduled" || film().stage === "Streaming") {
    s = command(s, "advance", { weeks: 1 });
  }
  const released = film();
  const seed = s.seed;
  released.offers = [];
  offers(s, released);
  const baseStream = released.offers.find((o) => o.channel.includes("streaming"));
  const baseHome = released.offers.find((o) => o.channel === "Physical media");
  assert.ok(baseStream && baseHome);

  unlock(s, "forensic_watermark");
  s.seed = seed;
  released.offers = [];
  offers(s, released);
  const liftedStream = released.offers.find((o) => o.channel.includes("streaming"));
  const liftedHome = released.offers.find((o) => o.channel === "Physical media");
  assert.ok(liftedStream.upfront > baseStream.upfront);
  assert.ok(liftedHome.upfront > baseHome.upfront);
  assert.equal(novuxProductionModifiers(s).streamRevLift, 0.04);
  assert.equal(novuxProductionModifiers(s).homeRevLift, 0.05);
});

test("Biometric Test Screenings tighten forecasts and improve reshoot cost and gain", () => {
  let s = freshStudio({ seed: 99 });
  let developed = developToCasting(s, { title: "Bio Film" });
  s = startShoot(developed.s, developed.filmId);
  const filmId = developed.filmId;
  const film = () => s.films.find((f) => f.id === filmId);
  while (film().stage === "Filming") {
    if (film().event) s = command(s, "resolve", { id: filmId, choice: "pay" });
    s = command(s, "advance", { weeks: 1 });
  }
  s = command(s, "post", { id: filmId, editing: 120, effects: 80, sound: 60, testing: 40, reshoots: 0 });
  while (film().stage === "Finishing") s = command(s, "advance", { weeks: 1 });
  const [baseLow, baseHigh] = openingRange(s, film(), s.week + 4);
  const baseSpread = baseHigh - baseLow;
  unlock(s, "biometric_screenings");
  const [labLow, labHigh] = openingRange(s, film(), s.week + 4);
  assert.ok(labHigh - labLow < baseSpread, "forecast range should tighten");
  assert.equal(novuxProductionModifiers(s).forecastPrecision, 0.22);

  s = command(s, "testScreen", { id: filmId, cost: 150 });
  const beforeQuality = film().quality;
  const cashBefore = s.cash;
  s = command(s, "reshoot", { id: filmId, scale: "Targeted", focus: film().testScreening.weakestArea });
  const paid = cashBefore - s.cash;
  const expected = Math.max(1, Math.ceil(film().budget * 0.08 * 0.9));
  assert.equal(paid, expected);
  assert.ok(film().quality >= beforeQuality + 1);
  assert.equal(film().reshootHistory.at(-1).gain >= 3, true);
});

test("Cloud Dailies shorten post by 1 week and discount large-production shoots", () => {
  let s = freshStudio();
  let developed = developToCasting(s, { title: "Dailies Film", budget: 12000 });
  s = startShoot(developed.s, developed.filmId, { budget: 12000, weeks: 6 });
  const filmId = developed.filmId;
  const film = () => s.films.find((f) => f.id === filmId);
  while (film().stage === "Filming") {
    if (film().event) s = command(s, "resolve", { id: filmId, choice: "pay" });
    s = command(s, "advance", { weeks: 1 });
  }
  s = command(s, "post", { id: filmId, editing: 120, effects: 80, sound: 60, testing: 40, reshoots: 0 });
  const baseWeeks = film().duration;

  let lab = freshStudio();
  unlock(lab, "cloud_dailies");
  developed = developToCasting(lab, { title: "Dailies Lab", budget: 12000 });
  lab = developed.s;
  const dir = pickFree(lab, "Director", 1)[0];
  const [a1, a2] = pickFree(lab, "Actor", 2);
  const beforeQuoteStudio = freshStudio();
  let qdev = developToCasting(beforeQuoteStudio, { title: "Dailies Quote", budget: 12000 });
  const qfilm = qdev.s.films.find((f) => f.id === qdev.filmId);
  const qdir = pickFree(qdev.s, "Director", 1)[0];
  const [qa1, qa2] = pickFree(qdev.s, "Actor", 2);
  const baseQuote = quote(qdev.s, {
    id: qfilm.id,
    director: qdir.id,
    lead: qa1.id,
    support: qa2.id,
    budget: 12000,
    weeks: 6,
  });
  unlock(qdev.s, "cloud_dailies");
  const labQuote = quote(qdev.s, {
    id: qfilm.id,
    director: qdir.id,
    lead: qa1.id,
    support: qa2.id,
    budget: 12000,
    weeks: 6,
  });
  assert.ok(labQuote.remaining < baseQuote.remaining);

  lab = command(lab, "shoot", {
    id: developed.filmId,
    director: dir.id,
    lead: a1.id,
    support: a2.id,
    budget: 12000,
    weeks: 6,
  });
  const labFilm = () => lab.films.find((f) => f.id === developed.filmId);
  while (labFilm().stage === "Filming") {
    if (labFilm().event) lab = command(lab, "resolve", { id: developed.filmId, choice: "pay" });
    lab = command(lab, "advance", { weeks: 1 });
  }
  lab = command(lab, "post", { id: developed.filmId, editing: 120, effects: 80, sound: 60, testing: 40, reshoots: 0 });
  assert.equal(labFilm().duration, Math.max(2, baseWeeks - 1));
});

test("Green Stage Power lowers facility upkeep and grants a one-time reputation boost", () => {
  const s = freshStudio();
  initRealEstate(s);
  s.facilities.crews = 6;
  const baseCrew = facilityWeeklyUpkeep(s);
  const baseRe = realEstateWeeklyUpkeep(s);
  const n = initNovux(s);
  n.techs.green_stage.researching = true;
  n.techs.green_stage.weeksLeft = 1;
  n.techs.green_stage.totalWeeks = 40;
  const repBefore = s.rep || 0;
  novuxWeek(s, pay);
  assert.equal(s.novux.techs.green_stage.unlocked, true);
  assert.equal(s.rep, Math.min(100, repBefore + 2));
  assert.ok(facilityWeeklyUpkeep(s) < baseCrew);
  if (baseRe > 0) assert.ok(realEstateWeeklyUpkeep(s) < baseRe);
  const repAfter = s.rep;
  novuxWeek(s, pay);
  assert.equal(s.rep, repAfter);
});

test("Accessibility Suite lifts international reach and streaming revenue", () => {
  const s = freshStudio();
  const before = novuxProductionModifiers(s);
  unlock(s, "accessibility_suite");
  const after = novuxProductionModifiers(s);
  assert.equal(after.intlReachBoost, Math.round((before.intlReachBoost + 0.06) * 1000) / 1000);
  assert.equal(after.streamRevLift, 0.04);
});

test("licensable lab technologies can be signed with rivals or exhibitors and earn income", () => {
  const s = freshStudio();
  scheduleRivals(s);
  s.cash = 2000000;
  const marvelIdx = s.companies.findIndex((c) => /Marvel/i.test(c.label));
  assert.ok(marvelIdx >= 0);

  for (const id of ["previs_lab", "biometric_screenings", "cloud_dailies", "forensic_watermark", "accessibility_suite", "digital_deaging"]) {
    unlock(s, id);
    assert.equal(canLicenseTechToRivals(s, id), true, id + " should be licensable to rivals");
  }
  assert.equal(canLicenseTechToExhibitors(s, "forensic_watermark"), true);
  assert.equal(canLicenseTechToExhibitors(s, "accessibility_suite"), true);
  assert.equal(canLicenseTechToExhibitors(s, "previs_lab"), false);

  const enterprise = signEnterpriseContract(s, { techId: "previs_lab", companyIndex: marvelIdx, termYears: 3 }, pay);
  assert.ok(enterprise.upfrontFee > 0);
  assert.equal(s.novux.totalLicensingRevenue >= enterprise.collected, true);

  const bioQuote = quoteEnterpriseLicense(s, { techId: "biometric_screenings", companyIndex: marvelIdx, termYears: 2 });
  assert.ok(bioQuote.upfrontFee > 0 && bioQuote.annualFee > 0);
  const cloud = signEnterpriseContract(s, { techId: "cloud_dailies", companyIndex: marvelIdx, termYears: 2 }, pay);
  assert.ok(cloud.annualFee > 0);

  const filmDeal = licenseTechToRival(
    s,
    { techId: "digital_deaging", companyIndex: marvelIdx, filmTitle: "Legacy Return", expectedGross: 180000 },
    pay,
  );
  assert.equal(filmDeal.scope, "film");
  assert.ok(filmDeal.totalFee > 0);
  const filmQuote = quoteFilmLicense(s, { techId: "digital_deaging", companyIndex: marvelIdx, filmTitle: "Legacy Return", expectedGross: 180000 });
  assert.equal(filmQuote.upfrontFee > 0, true);

  const watermark = signExhibitorContract(s, { techId: "forensic_watermark", exhibitorId: "amc", termYears: 3 }, pay);
  const access = signExhibitorContract(s, { techId: "accessibility_suite", exhibitorId: "regal", termYears: 2 }, pay);
  assert.ok(watermark.upfrontFee > 0 && access.annualFee > 0);
  assert.ok(s.novux.totalExhibitorLicensingRevenue > 0);
  const exhibitorQuote = quoteExhibitorLicense(s, { techId: "forensic_watermark", exhibitorId: "amc", termYears: 3 });
  assert.ok(exhibitorQuote.upfrontFee > 0);

  const licensingHtml = novuxPanel(s, helpers, { novuxTab: "licensing", novuxDealTech: "previs_lab" });
  assert.match(licensingHtml, /Previs Lab/);
  assert.match(licensingHtml, /Digital De-Aging/);
  assert.match(licensingHtml, /Forensic Watermarking/);
  assert.match(licensingHtml, /Accessibility Suite/);
  assert.match(licensingHtml, /Biometric Test Screenings/);
  assert.match(licensingHtml, /Cloud Dailies/);
});

test("internal lab technologies are marked internal and are not offered for licensing", () => {
  const s = freshStudio();
  scheduleRivals(s);
  for (const id of ["creature_shop", "motion_control", "green_stage"]) {
    unlock(s, id);
    assert.equal(canLicenseTechToRivals(s, id), false, id + " must stay internal");
    assert.equal(canLicenseTechToExhibitors(s, id), false, id + " must not go to exhibitors");
    assert.throws(() => quoteEnterpriseLicense(s, { techId: id, companyIndex: 0, termYears: 3 }));
    assert.throws(() => signEnterpriseContract(s, { techId: id, companyIndex: 0, termYears: 3 }, pay));
  }
  const rdHtml = novuxPanel(s, helpers, { novuxTab: "rd" });
  assert.match(rdHtml, /Creature Shop/);
  assert.match(rdHtml, /Motion-Control Rigs/);
  assert.match(rdHtml, /Green Stage Power/);
  assert.match(rdHtml, /Internal only/);
  const licensingHtml = novuxPanel(s, helpers, { novuxTab: "licensing" });
  assert.doesNotMatch(licensingHtml, /Creature Shop/);
  assert.doesNotMatch(licensingHtml, /Motion-Control Rigs/);
  assert.doesNotMatch(licensingHtml, /Green Stage Power/);
});

test("startResearch still rejects unknown ids and charges the listed lab cost", () => {
  const s = freshStudio();
  s.cash = 20000;
  assert.throws(() => startResearch(s, "not_a_tech", pay, s.cash));
  const cashBefore = s.cash;
  startResearch(s, "accessibility_suite", pay, s.cash);
  assert.equal(cashBefore - s.cash, 6000);
});
