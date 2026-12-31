import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, openingRange } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  MOONSHOTS,
  MOONSHOT_MAP,
  initMoonshots,
  startMoonshotResearch,
  fundMoonshotTranche,
  pauseMoonshotResearch,
  moonshotWeek,
  moonshotBuildQuote,
  moonshotLeasedShare,
  moonshotInternalShare,
  leaseMoonshotCapacity,
  recordMoonshotFilmUse,
  isMoonshotUnlocked,
  trancheAmount,
  moonshotPrereqStatus,
  moonshotCompletedCount,
  moonshotCatalogSize,
  MOONSHOT_LEASE_CAP,
} from "../work/studio-empire/moonshots.js";
import {
  initNovux,
  canLicenseTechToRivals,
  canLicenseTechToExhibitors,
  startResearch,
  novuxProductionModifiers,
  licenseTechToRival,
  signExhibitorContract,
} from "../work/studio-empire/novux.js";
import {
  buyRealEstate,
  leaseRealEstate,
  constructRealEstate,
  realEstateBonuses,
  realEstateBookValue,
  realEstateWeek,
  realEstateWeeklyUpkeep,
} from "../work/studio-empire/realestate.js";
import { studioValuation, filmingCapacity } from "../work/studio-empire/production.js";
import { currentEquityValuation } from "../work/studio-empire/ownership.js";
import { novuxPanel, realEstatePanel } from "../work/studio-empire/phase4a-ui.js";
import { money } from "../work/studio-empire/currency.js";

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
  form: (a, b, l) => '<form data-action="' + a + '">' + b + l + "</form>",
  field: (l, k) => "<label>" + l + '<input name="' + k + '"></label>',
  select: (l, k, opts) =>
    "<label>" +
    l +
    '<select name="' +
    k +
    '">' +
    opts
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return '<option value="' + id + '">' + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money,
};

function freshStudio(seed = 4242) {
  const s = create(
    {
      studio: "Moonshot Pictures",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: 8000000,
      mode: "Sandbox",
      unlimited: true,
      accept: true,
      rivals: 4,
    },
    seed,
  );
  s.cash = 20000000;
  s.rules = { ...(s.rules || {}), unlimited: true, accept: true, noIncident: true, noCapacity: true };
  initMoonshots(s);
  initNovux(s);
  return s;
}

function pay(s, _f, type, n) {
  s.cash += n;
  (s.ledger ??= []).push([s.week, type, n, 0]);
}

function unlockTech(s, id) {
  const n = initNovux(s);
  n.techs[id].unlocked = true;
  n.techs[id].level = 1;
  n.techs[id].researching = false;
}

function finishMoonshotResearch(s, id) {
  const m = initMoonshots(s);
  const spec = MOONSHOT_MAP[id];
  const p = m.projects[id];
  p.researching = false;
  p.paused = false;
  p.awaitingTranche = false;
  p.unlocked = true;
  p.weeksLeft = 0;
  p.weeksDone = spec.duration;
  p.tranchesPaid = spec.trancheCount;
  p.unlockedWeek = s.week || 0;
  const n = initNovux(s);
  n.techs[id].unlocked = true;
  n.techs[id].level = 1;
  n.techs[id].researching = false;
}

function sampleFilm() {
  return {
    title: "Forecast Film",
    genre: "Drama",
    budget: 8000,
    ads: 500,
    strategy: "Wide",
    quality: 62,
    script: 60,
    release: 12,
    brands: [],
  };
}

test("moonshot catalog matches the approved programs, costs, and scopes", () => {
  assert.equal(MOONSHOTS.length, 28);
  assert.equal(moonshotCatalogSize(), MOONSHOTS.length);
  assert.equal(MOONSHOT_MAP.atmosphere_dome.cost, 700000);
  assert.equal(MOONSHOT_MAP.atmosphere_dome.duration, 208);
  assert.equal(MOONSHOT_MAP.atmosphere_dome.buildCost, 1200000);
  assert.equal(MOONSHOT_MAP.atmosphere_dome.buildWeeks, 104);
  assert.equal(MOONSHOT_MAP.studio_supercomputer.cost, 1000000);
  assert.equal(MOONSHOT_MAP.studio_supercomputer.duration, 156);
  assert.equal(MOONSHOT_MAP.studio_supercomputer.buildCost, 800000);
  assert.equal(MOONSHOT_MAP.studio_supercomputer.buildWeeks, 78);
  assert.equal(MOONSHOT_MAP.digital_backlot.cost, 600000);
  assert.equal(MOONSHOT_MAP.generative_pipeline.cost, 1500000);
  assert.equal(MOONSHOT_MAP.generative_pipeline.licenseScope, "enterprise");
  assert.deepEqual(MOONSHOT_MAP.generative_pipeline.requiresTechs, ["novux_ai", "novux_render"]);
  assert.equal(MOONSHOT_MAP.synthetic_performers.licenseScope, "film");
  assert.equal(MOONSHOT_MAP.universal_voice_dubbing.licenseScope, "film");
  assert.equal(MOONSHOT_MAP.predictive_audience.licensable, false);
  assert.equal(MOONSHOT_MAP.personalized_streaming_cuts.requiresStreaming, true);
  assert.equal(MOONSHOTS.some((m) => /light-field/i.test(m.name)), false);
  assert.equal(MOONSHOT_MAP.neural_scene_reconstruction.cost, 900000);
  assert.equal(MOONSHOT_MAP.neural_scene_reconstruction.duration, 156);
  assert.deepEqual(MOONSHOT_MAP.neural_scene_reconstruction.requiresTechs, ["novux_render"]);
  assert.equal(MOONSHOT_MAP.neural_scene_reconstruction.licenseScope, "enterprise");
  assert.equal(MOONSHOT_MAP.real_time_final_pixel.cost, 1200000);
  assert.deepEqual(MOONSHOT_MAP.real_time_final_pixel.requiresBuilt, ["studio_supercomputer"]);
  assert.equal(MOONSHOT_MAP.emotion_adaptive_scoring.licenseScope, "film");
  assert.deepEqual(MOONSHOT_MAP.emotion_adaptive_scoring.requiresTechs, ["biometric_screenings"]);
  assert.equal(MOONSHOT_MAP.drone_swarm_cinematography.licensable, false);
  assert.equal(MOONSHOT_MAP.neural_edit_suite.licensable, false);
  assert.equal(MOONSHOT_MAP.legacy_likeness_vault.licenseScope, "film");
  assert.deepEqual(MOONSHOT_MAP.legacy_likeness_vault.requiresTechs, ["synthetic_performers"]);
  assert.equal(MOONSHOT_MAP.dynamic_product_placement.licenseScope, "enterprise");
  assert.equal(MOONSHOT_MAP.hologram_premieres.licenseScope, "exhibitor");
  assert.equal(MOONSHOT_MAP.hologram_premieres.exhibitorLicensable, true);
  assert.equal(MOONSHOT_MAP.quantum_secure_distribution.licenseScope, "enterprise");
  assert.equal(MOONSHOT_MAP.quantum_secure_distribution.exhibitorLicensable, true);
  assert.deepEqual(MOONSHOT_MAP.quantum_secure_distribution.requiresTechs, ["forensic_watermark"]);
  assert.equal(MOONSHOT_MAP.branching_streaming_films.requiresStreaming, true);
  assert.equal(MOONSHOT_MAP.branching_streaming_films.licensable, false);
  assert.deepEqual(MOONSHOT_MAP.satellite_location_twins.requiresBuilt, ["digital_backlot"]);
  assert.equal(MOONSHOT_MAP.haptic_cinema.licenseScope, "exhibitor");
  assert.deepEqual(MOONSHOT_MAP.haptic_cinema.requiresTechs, ["novux_immersion"]);
  assert.equal(MOONSHOT_MAP.volumetric_capture_arena.buildCost, 700000);
  assert.equal(MOONSHOT_MAP.volumetric_capture_arena.buildWeeks, 78);
  assert.equal(MOONSHOT_MAP.zero_g_stage.buildCost, 1000000);
  assert.equal(MOONSHOT_MAP.zero_g_stage.buildWeeks, 104);
  assert.equal(MOONSHOT_MAP.hologram_flagship_theater.buildCost, 600000);
  assert.equal(MOONSHOT_MAP.hologram_flagship_theater.buildWeeks, 78);
  assert.equal(MOONSHOT_MAP.lights_out_post_campus.buildCost, 900000);
  assert.equal(MOONSHOT_MAP.lights_out_post_campus.buildWeeks, 104);
  assert.equal(MOONSHOT_MAP.autonomous_story_engine.cost, 8000000);
  assert.equal(MOONSHOT_MAP.autonomous_story_engine.duration, 260);
  assert.equal(MOONSHOT_MAP.autonomous_story_engine.licensable, false);
  assert.deepEqual(MOONSHOT_MAP.autonomous_story_engine.requiresMoonshots, [
    "generative_pipeline",
    "real_time_final_pixel",
  ]);
  assert.equal(MOONSHOT_MAP.full_immersion_xr_venues.cost, 9000000);
  assert.equal(MOONSHOT_MAP.full_immersion_xr_venues.licenseScope, "exhibitor");
  assert.equal(MOONSHOT_MAP.full_immersion_xr_venues.exhibitorLicensable, true);
  assert.deepEqual(MOONSHOT_MAP.full_immersion_xr_venues.requiresMoonshots, ["haptic_cinema", "hologram_premieres"]);
  assert.equal(MOONSHOT_MAP.orbital_studio_station.cost, 6000000);
  assert.equal(MOONSHOT_MAP.orbital_studio_station.buildCost, 12000000);
  assert.equal(MOONSHOT_MAP.orbital_studio_station.buildWeeks, 208);
  assert.deepEqual(MOONSHOT_MAP.orbital_studio_station.requiresBuilt, ["zero_g_stage"]);
  assert.equal(MOONSHOT_MAP.fusion_studio_campus.cost, 7000000);
  assert.equal(MOONSHOT_MAP.fusion_studio_campus.buildCost, 10000000);
  assert.equal(MOONSHOT_MAP.fusion_studio_campus.buildWeeks, 208);
  assert.deepEqual(MOONSHOT_MAP.fusion_studio_campus.requiresBuilt, ["lights_out_post_campus"]);
  for (const spec of MOONSHOTS) {
    assert.ok(spec.trancheCount >= 3 && spec.trancheCount <= 8, spec.id);
    assert.ok(trancheAmount(spec) >= 100000, spec.id + " tranche should stay at least $100M");
    assert.ok(trancheAmount(spec) <= 1200000, spec.id + " tranche should stay at most $1.2B");
    if (spec.kind === "facility") assert.equal(spec.licensable, false);
    assert.equal(spec.unlockYear, undefined);
    assert.equal(spec.fromYear, undefined);
    assert.equal(spec.requiresYear, undefined);
  }
});

test("old saves backfill moonshot state", () => {
  const s = freshStudio();
  delete s.moonshots;
  migrate(s);
  const m = initMoonshots(s);
  assert.equal(Object.keys(m.projects).length, MOONSHOTS.length);
  assert.equal(m.projects.atmosphere_dome.unlocked, false);
  assert.equal(m.projects.neural_scene_reconstruction.unlocked, false);
  assert.equal(m.projects.volumetric_capture_arena.unlocked, false);
  assert.ok(s.novux.techs.generative_pipeline);
  assert.ok(s.novux.techs.haptic_cinema);
  assert.ok(s.novux.techs.lights_out_post_campus);
});

test("standard Novux research cannot start a moonshot, and moonshots cannot be bought or leased from the market", () => {
  const s = freshStudio();
  assert.throws(() => startResearch(s, "atmosphere_dome", pay, s.cash));
  assert.throws(() => buyRealEstate(s, "atmosphere_dome", pay, s.cash));
  assert.throws(() => leaseRealEstate(s, "studio_supercomputer", pay));
});

test("Generative Production Pipeline stays locked until Novux AI and Novux Render are unlocked", () => {
  const s = freshStudio();
  assert.throws(() => startMoonshotResearch(s, "generative_pipeline", pay, s.cash));
  unlockTech(s, "novux_ai");
  assert.throws(() => startMoonshotResearch(s, "generative_pipeline", pay, s.cash));
  unlockTech(s, "novux_render");
  startMoonshotResearch(s, "generative_pipeline", pay, s.cash);
  assert.equal(s.moonshots.projects.generative_pipeline.researching, true);
  assert.equal(s.moonshots.projects.generative_pipeline.tranchesPaid, 1);
});

test("Personalized Streaming Cuts requires a player-owned streaming service", () => {
  const s = freshStudio();
  assert.throws(() => startMoonshotResearch(s, "personalized_streaming_cuts", pay, s.cash));
  s.empire.service = { name: "Harbor Play", launch: 0, subs: 0 };
  startMoonshotResearch(s, "personalized_streaming_cuts", pay, s.cash);
  assert.equal(s.moonshots.projects.personalized_streaming_cuts.researching, true);
});

test("tranche funding can stall or break through, and stopping funding warns then lets rivals poach researchers", () => {
  const s = freshStudio(9001);
  const cashBefore = s.cash;
  startMoonshotResearch(s, "universal_voice_dubbing", pay, s.cash);
  const project = s.moonshots.projects.universal_voice_dubbing;
  assert.equal(cashBefore - s.cash, trancheAmount(MOONSHOT_MAP.universal_voice_dubbing));
  assert.ok(["Stall · +3 weeks", "Breakthrough · −3 weeks", "Steady progress"].includes(project.lastEvent));
  const afterStart = project.weeksLeft;

  let guard = 0;
  while (!project.awaitingTranche && project.researching && guard < 200) {
    s.week += 1;
    moonshotWeek(s, pay);
    guard += 1;
  }
  assert.equal(project.awaitingTranche, true);
  assert.match(project.lastEvent, /[Tt]ranche/);

  const weeksAtWait = project.weeksLeft;
  s.week += 1;
  moonshotWeek(s, pay);
  assert.equal(project.weeksLeft, weeksAtWait, "research must not advance while a tranche is unpaid");

  fundMoonshotTranche(s, "universal_voice_dubbing", pay, s.cash);
  assert.equal(project.awaitingTranche, false);
  assert.equal(project.tranchesPaid, 2);

  pauseMoonshotResearch(s, "universal_voice_dubbing");
  assert.equal(project.paused, true);
  const html = novuxPanel(s, helpers, { novuxTab: "moonshots", moonshotFocus: "universal_voice_dubbing" });
  assert.match(html, /poach the lead researchers/);

  let poached = false;
  for (let i = 0; i < 40; i++) {
    s.week += 1;
    moonshotWeek(s, pay);
    if (/poached/i.test(project.lastEvent)) {
      poached = true;
      break;
    }
  }
  assert.equal(poached, true, "paused funding should eventually let a rival poach researchers");
  assert.ok(project.weeksLeft > afterStart - 80);
});

test("research completion unlocks construction, and physical facility benefits wait until the build finishes", () => {
  const s = freshStudio();
  const before = realEstateBonuses(s);
  finishMoonshotResearch(s, "atmosphere_dome");
  assert.equal(isMoonshotUnlocked(s, "atmosphere_dome"), true);
  const researched = realEstateBonuses(s);
  assert.equal(researched.qualityBonus, before.qualityBonus);
  assert.equal(researched.costDiscount, before.costDiscount);
  assert.equal(novuxProductionModifiers(s).shootCostDisc, novuxProductionModifiers(freshStudio()).shootCostDisc);

  assert.throws(() => constructRealEstate(freshStudio(), "atmosphere_dome", pay, 20000000));
  const cashBefore = s.cash;
  const asset = constructRealEstate(s, "atmosphere_dome", pay, s.cash);
  assert.equal(asset.status, "Constructing");
  assert.equal(cashBefore - s.cash, 1200000);
  const constructing = realEstateBonuses(s);
  assert.equal(constructing.qualityBonus, before.qualityBonus);

  for (let i = 0; i < 104; i++) {
    s.week += 1;
    realEstateWeek(s, pay);
  }
  assert.equal(s.realEstate.assets.find((a) => a.id === asset.id).status, "Operational");
  const operational = realEstateBonuses(s);
  assert.ok(operational.qualityBonus > before.qualityBonus, "built dome must raise facility craft");
  assert.ok(operational.costDiscount > before.costDiscount, "built dome must lower shoot cost");

  const repeat = moonshotBuildQuote(s, "atmosphere_dome");
  assert.ok(repeat.cost < 1200000, "repeat dome builds cost less");
});

test("leasing moonshot capacity is capped at 50% and scales the internal benefit down", () => {
  const s = freshStudio();
  finishMoonshotResearch(s, "atmosphere_dome");
  const asset = constructRealEstate(s, "atmosphere_dome", pay, s.cash);
  asset.status = "Operational";
  asset.buildLeft = 0;
  const full = realEstateBonuses(s);
  const capBefore = filmingCapacity(s);
  leaseMoonshotCapacity(s, { assetId: asset.id, share: 0.5, companyIndex: 0, termWeeks: 12 }, pay);
  assert.equal(moonshotLeasedShare(s, asset.id), 0.5);
  assert.equal(moonshotInternalShare(s, asset), 0.5);
  assert.throws(() => leaseMoonshotCapacity(s, { assetId: asset.id, share: 0.25, companyIndex: 1, termWeeks: 12 }, pay));
  const leased = realEstateBonuses(s);
  assert.ok(leased.qualityBonus < full.qualityBonus);
  assert.ok(Math.abs(leased.qualityBonus - full.qualityBonus * 0.5) < 0.2);
  assert.ok(filmingCapacity(s) < capBefore, "leasing capacity must reduce internal filming slots");
  assert.equal(filmingCapacity(s), Math.round(capBefore * 0.5));
  const html = realEstatePanel(s, { realEstateSubTab: "leasing" }, helpers);
  assert.match(html, /50%/);
  const lease = s.realEstate.moonshotLeases[0];
  assert.ok(lease.weeklyRent > 0);
  const revenueHtml = realEstatePanel(s, { realEstateSubTab: "portfolio" }, helpers);
  assert.match(revenueHtml, /Lease revenue/);
  assert.match(revenueHtml, /50% moonshot/);
  assert.doesNotMatch(revenueHtml, /\$0\/wk · 0% occ/);

  const cashBefore = s.cash;
  realEstateWeek(s, pay);
  const paid = (s.ledger || []).filter((row) => String(row[1]).includes("Moonshot lease"));
  assert.equal(paid.length, 1, "moonshot lease rent must post once per week");
  assert.equal(paid[0][2], lease.weeklyRent);
  const upkeep = (s.ledger || []).filter((row) => row[1] === "Real estate upkeep & leases").at(-1)?.[2] || 0;
  assert.equal(s.cash - cashBefore, lease.weeklyRent + upkeep);
  realEstateWeek(s, pay);
  const paidTwice = (s.ledger || []).filter((row) => String(row[1]).includes("Moonshot lease"));
  assert.equal(paidTwice.length, 2);
  assert.equal(paidTwice[1][2], lease.weeklyRent);
});

test("Predictive Audience Model only narrows the forecast band", () => {
  const s = freshStudio();
  const film = sampleFilm();
  const [lowBefore, highBefore] = openingRange(s, film, 12);
  const qualityBefore = novuxProductionModifiers(s, film).qualityBonus;
  const midBefore = Math.round((lowBefore + highBefore) / 2);
  finishMoonshotResearch(s, "predictive_audience");
  const [lowAfter, highAfter] = openingRange(s, film, 12);
  assert.ok(highAfter - lowAfter < highBefore - lowBefore, "forecast band should narrow");
  assert.equal(Math.round((lowAfter + highAfter) / 2), midBefore);
  assert.equal(novuxProductionModifiers(s, film).qualityBonus, qualityBefore);
  assert.equal(novuxProductionModifiers(s, film).forecastPrecision >= 0.28, true);
});

test("licensable moonshots use the Novux deal system and stay closed until a studio film has used them", () => {
  const s = freshStudio();
  finishMoonshotResearch(s, "universal_voice_dubbing");
  finishMoonshotResearch(s, "generative_pipeline");
  assert.equal(canLicenseTechToRivals(s, "universal_voice_dubbing"), false);
  assert.equal(canLicenseTechToRivals(s, "generative_pipeline"), false);
  const blockedHtml = novuxPanel(s, helpers, { novuxTab: "licensing", novuxDealTech: "universal_voice_dubbing" });
  assert.match(blockedHtml, /Universal Voice Dubbing/);
  assert.match(blockedHtml, /use on one of your films first/);
  assert.match(blockedHtml, /Not ready to license/);
  assert.match(blockedHtml, /<button class="gold" type="submit" disabled>Execute licensing deal<\/button>/);
  assert.throws(() =>
    licenseTechToRival(s, { techId: "universal_voice_dubbing", companyIndex: 0, filmTitle: "Rival Cut", expectedGross: 80000 }, pay),
  );
  recordMoonshotFilmUse(s, { id: 9, title: "Studio Cut", company: null });
  assert.equal(canLicenseTechToRivals(s, "universal_voice_dubbing"), true);
  assert.equal(canLicenseTechToRivals(s, "generative_pipeline"), true);
  const cashBefore = s.cash;
  const deal = licenseTechToRival(
    s,
    { techId: "universal_voice_dubbing", companyIndex: 0, filmTitle: "Rival Cut", expectedGross: 80000 },
    pay,
  );
  assert.ok(deal.totalFee > 0);
  assert.ok(s.cash > cashBefore);
  const licensingHtml = novuxPanel(s, helpers, { novuxTab: "licensing", novuxDealTech: "universal_voice_dubbing" });
  assert.match(licensingHtml, /Universal Voice Dubbing/);
  assert.doesNotMatch(licensingHtml, /Not ready to license/);
  assert.match(licensingHtml, /Quote preview/);
  assert.doesNotMatch(licensingHtml, /disabled>Execute licensing deal/);
});

test("research spend is not an asset, built facilities count once as real estate, and license income counts once", () => {
  const s = freshStudio();
  const val0 = studioValuation(s);
  const equity0 = currentEquityValuation(s);
  startMoonshotResearch(s, "predictive_audience", pay, s.cash);
  const valResearch = studioValuation(s);
  assert.ok(valResearch.cash < val0.cash);
  assert.equal(valResearch.facilities, val0.facilities);
  assert.ok(valResearch.book < val0.book, "research cash spend must not be capitalized as an asset");
  assert.ok(currentEquityValuation(s) <= equity0);

  finishMoonshotResearch(s, "atmosphere_dome");
  const valUnlocked = studioValuation(s);
  assert.equal(valUnlocked.facilities, valResearch.facilities, "research unlock alone is not a facility asset");

  const asset = constructRealEstate(s, "atmosphere_dome", pay, s.cash);
  asset.status = "Operational";
  asset.buildLeft = 0;
  const book = realEstateBookValue(s);
  const valBuilt = studioValuation(s);
  assert.ok(valBuilt.facilities > valUnlocked.facilities);
  assert.ok(valBuilt.facilities >= book);

  finishMoonshotResearch(s, "universal_voice_dubbing");
  recordMoonshotFilmUse(s, { id: 3, title: "Proof Cut" });
  const cashBeforeLicense = s.cash;
  const licensingBefore = s.novux.totalLicensingRevenue;
  const deal = licenseTechToRival(
    s,
    { techId: "universal_voice_dubbing", companyIndex: 0, filmTitle: "Licensed Cut", expectedGross: 90000 },
    pay,
  );
  assert.equal(s.cash - cashBeforeLicense, deal.totalFee);
  assert.equal(s.novux.totalLicensingRevenue - licensingBefore, deal.totalFee);
  const valLicensed = studioValuation(s);
  assert.equal(valLicensed.cash, s.cash);
});

test("Moonshots UI lists programs on a compact sub-tab", () => {
  const s = freshStudio();
  const html = novuxPanel(s, helpers, { novuxTab: "moonshots" });
  assert.match(html, /Moonshots/);
  assert.match(html, /Atmosphere Dome/);
  assert.match(html, /Predictive Audience Model/);
  assert.match(html, /Moonshots completed/);
  assert.match(html, /novux-kpis/);
  assert.match(html, new RegExp("0 \\/ " + MOONSHOTS.length));
  assert.match(html, /Neural Scene Reconstruction/);
  assert.match(html, /Volumetric Capture Arena/);
  assert.match(html, /Research/);
  assert.match(html, /Buildings/);
  assert.doesNotMatch(html, /Light-Field/);
  startMoonshotResearch(s, "predictive_audience", pay, s.cash);
  const detail = novuxPanel(s, helpers, { novuxTab: "moonshots", moonshotFocus: "predictive_audience" });
  assert.match(detail, /Tranche 1/);
  assert.match(detail, /Funded/);
});

test("command path starts moonshot research and Digital Backlot library grows after the stages open", () => {
  let s = freshStudio();
  s = command(s, "startMoonshotResearch", { techId: "digital_backlot" });
  assert.equal(s.moonshots.projects.digital_backlot.researching, true);
  finishMoonshotResearch(s, "digital_backlot");
  const asset = constructRealEstate(s, "digital_backlot", pay, s.cash);
  asset.status = "Operational";
  asset.buildLeft = 0;
  asset.locationLibrary = 0;
  const early = realEstateBonuses(s).costDiscount;
  for (let i = 0; i < 20; i++) {
    s.week += 1;
    moonshotWeek(s, pay);
  }
  assert.equal(asset.locationLibrary, 20);
  assert.ok(realEstateBonuses(s).costDiscount > early);
});

test("new moonshots unlock only through prerequisites, never by calendar year", () => {
  const s = freshStudio();
  s.year = 2026;
  s.week = 0;
  for (const spec of MOONSHOTS) {
    const blob = JSON.stringify(spec);
    assert.doesNotMatch(blob, /2030|unlocks in|fromYear|unlockYear/i);
  }

  assert.throws(() => startMoonshotResearch(s, "neural_scene_reconstruction", pay, s.cash));
  unlockTech(s, "novux_render");
  startMoonshotResearch(s, "neural_scene_reconstruction", pay, s.cash);
  assert.equal(s.moonshots.projects.neural_scene_reconstruction.researching, true);

  const later = freshStudio();
  later.year = 2040;
  later.week = 52 * 20;
  unlockTech(later, "novux_render");
  startMoonshotResearch(later, "neural_scene_reconstruction", pay, later.cash);
  assert.equal(later.moonshots.projects.neural_scene_reconstruction.researching, true);

  assert.throws(() => startMoonshotResearch(freshStudio(), "emotion_adaptive_scoring", pay, 20000000));
  const bio = freshStudio();
  unlockTech(bio, "biometric_screenings");
  startMoonshotResearch(bio, "emotion_adaptive_scoring", pay, bio.cash);

  assert.throws(() => startMoonshotResearch(freshStudio(), "legacy_likeness_vault", pay, 20000000));
  const likeness = freshStudio();
  finishMoonshotResearch(likeness, "synthetic_performers");
  startMoonshotResearch(likeness, "legacy_likeness_vault", pay, likeness.cash);

  assert.throws(() => startMoonshotResearch(freshStudio(), "quantum_secure_distribution", pay, 20000000));
  const quantum = freshStudio();
  unlockTech(quantum, "forensic_watermark");
  startMoonshotResearch(quantum, "quantum_secure_distribution", pay, quantum.cash);

  assert.throws(() => startMoonshotResearch(freshStudio(), "haptic_cinema", pay, 20000000));
  const haptic = freshStudio();
  unlockTech(haptic, "novux_immersion");
  startMoonshotResearch(haptic, "haptic_cinema", pay, haptic.cash);

  assert.throws(() => startMoonshotResearch(freshStudio(), "branching_streaming_films", pay, 20000000));
  const stream = freshStudio();
  stream.empire.service = { name: "Harbor Play", launch: 0, subs: 0 };
  startMoonshotResearch(stream, "branching_streaming_films", pay, stream.cash);

  const pixel = freshStudio();
  finishMoonshotResearch(pixel, "studio_supercomputer");
  assert.equal(moonshotPrereqStatus(pixel, MOONSHOT_MAP.real_time_final_pixel).ok, false);
  assert.throws(() => startMoonshotResearch(pixel, "real_time_final_pixel", pay, pixel.cash));
  const computer = constructRealEstate(pixel, "studio_supercomputer", pay, pixel.cash);
  computer.status = "Operational";
  computer.buildLeft = 0;
  startMoonshotResearch(pixel, "real_time_final_pixel", pay, pixel.cash);

  const twins = freshStudio();
  finishMoonshotResearch(twins, "digital_backlot");
  assert.throws(() => startMoonshotResearch(twins, "satellite_location_twins", pay, twins.cash));
  const backlot = constructRealEstate(twins, "digital_backlot", pay, twins.cash);
  backlot.status = "Operational";
  backlot.buildLeft = 0;
  startMoonshotResearch(twins, "satellite_location_twins", pay, twins.cash);

  startMoonshotResearch(freshStudio(), "drone_swarm_cinematography", pay, 20000000);
  const lockedHtml = novuxPanel(freshStudio(), helpers, { novuxTab: "moonshots" });
  assert.match(lockedHtml, /Needs Novux Render/);
  assert.match(lockedHtml, />Locked</);
  assert.doesNotMatch(lockedHtml, /Not started · Needs/);
});

test("new buildings research, build, and lease up to the 50% cap", () => {
  const s = freshStudio();
  assert.equal(MOONSHOT_LEASE_CAP, 0.5);
  for (const id of [
    "volumetric_capture_arena",
    "zero_g_stage",
    "hologram_flagship_theater",
    "lights_out_post_campus",
  ]) {
    const spec = MOONSHOT_MAP[id];
    assert.equal(spec.kind, "facility");
    assert.equal(spec.licensable, false);
    assert.throws(() => constructRealEstate(s, spec.facilityType, pay, s.cash));
    finishMoonshotResearch(s, id);
    const before = realEstateBonuses(s);
    const asset = constructRealEstate(s, spec.facilityType, pay, s.cash);
    assert.equal(asset.status, "Constructing");
    asset.status = "Operational";
    asset.buildLeft = 0;
    const built = realEstateBonuses(s);
    assert.ok(
      built.qualityBonus > before.qualityBonus ||
        built.costDiscount > before.costDiscount ||
        built.postSlots > before.postSlots ||
        built.filmingSlots > before.filmingSlots ||
        (built.theatricalLift || 0) > (before.theatricalLift || 0),
      spec.name + " must change a facility modifier after it opens",
    );
    leaseMoonshotCapacity(s, { assetId: asset.id, share: 0.5, companyIndex: 0, termWeeks: 12 }, pay);
    assert.equal(moonshotLeasedShare(s, asset.id), 0.5);
    assert.equal(moonshotInternalShare(s, asset), 0.5);
    assert.throws(() => leaseMoonshotCapacity(s, { assetId: asset.id, share: 0.25, companyIndex: 1, termWeeks: 12 }, pay));
    const leased = realEstateBonuses(s);
    assert.ok(
      leased.qualityBonus < built.qualityBonus ||
        leased.filmingSlots < built.filmingSlots ||
        leased.postSlots < built.postSlots ||
        (leased.theatricalLift || 0) < (built.theatricalLift || 0),
      spec.name + " lease must reduce the studio's own benefit",
    );
  }
  const acquire = realEstatePanel(s, { realEstateSubTab: "acquire" }, helpers);
  assert.match(acquire, /Volumetric Capture Arena|Zero-G Stage|Hologram Flagship Theater|Lights-Out Post Campus/);
  const leasing = realEstatePanel(s, { realEstateSubTab: "leasing" }, helpers);
  assert.match(leasing, /50%/);
  const portfolio = realEstatePanel(s, { realEstateSubTab: "portfolio" }, helpers);
  assert.match(portfolio, /Lease revenue/);
});

test("new licensable moonshots keep studio, film, and theater scopes and stay closed until proven", () => {
  const s = freshStudio();
  finishMoonshotResearch(s, "neural_scene_reconstruction");
  finishMoonshotResearch(s, "emotion_adaptive_scoring");
  finishMoonshotResearch(s, "hologram_premieres");
  finishMoonshotResearch(s, "quantum_secure_distribution");
  assert.equal(canLicenseTechToRivals(s, "neural_scene_reconstruction"), false);
  assert.equal(canLicenseTechToRivals(s, "emotion_adaptive_scoring"), false);
  assert.equal(canLicenseTechToRivals(s, "hologram_premieres"), false);
  assert.equal(canLicenseTechToExhibitors(s, "hologram_premieres"), false);
  assert.equal(canLicenseTechToExhibitors(s, "quantum_secure_distribution"), false);
  assert.throws(() =>
    licenseTechToRival(s, { techId: "neural_scene_reconstruction", companyIndex: 0, termYears: 3 }, pay),
  );
  assert.throws(() =>
    licenseTechToRival(
      s,
      { techId: "emotion_adaptive_scoring", companyIndex: 0, filmTitle: "Rival Cut", expectedGross: 80000 },
      pay,
    ),
  );
  assert.throws(() => signExhibitorContract(s, { techId: "hologram_premieres", exhibitorId: null, termYears: 3 }, pay));

  recordMoonshotFilmUse(s, { id: 21, title: "Studio Cut", company: null, strategy: "Wide" });
  assert.equal(canLicenseTechToRivals(s, "neural_scene_reconstruction"), true);
  assert.equal(canLicenseTechToRivals(s, "emotion_adaptive_scoring"), true);
  assert.equal(canLicenseTechToExhibitors(s, "hologram_premieres"), true);
  assert.equal(canLicenseTechToRivals(s, "quantum_secure_distribution"), true);
  assert.equal(canLicenseTechToExhibitors(s, "quantum_secure_distribution"), true);

  const studioDeal = licenseTechToRival(s, { techId: "neural_scene_reconstruction", companyIndex: 0, termYears: 3 }, pay);
  assert.ok(studioDeal.upfrontFee > 0 || studioDeal.annualFee > 0);
  const filmDeal = licenseTechToRival(
    s,
    { techId: "emotion_adaptive_scoring", companyIndex: 0, filmTitle: "Rival Cut", expectedGross: 80000 },
    pay,
  );
  assert.ok(filmDeal.totalFee > 0);
  const theaterDeal = signExhibitorContract(s, { techId: "hologram_premieres", termYears: 3 }, pay);
  assert.ok((theaterDeal.upfrontFee || 0) + (theaterDeal.annualFee || 0) > 0);

  const blocked = novuxPanel(freshStudio(), helpers, { novuxTab: "licensing" });
  void blocked;
  const provenStudio = freshStudio();
  finishMoonshotResearch(provenStudio, "neural_scene_reconstruction");
  const blockedHtml = novuxPanel(provenStudio, helpers, {
    novuxTab: "licensing",
    novuxDealTech: "neural_scene_reconstruction",
  });
  assert.match(blockedHtml, /use on one of your films first/);
  assert.match(blockedHtml, /disabled>Execute licensing deal/);
});

test("Legacy Likeness Vault rolls a modest controversy when a studio film uses it", () => {
  const s = freshStudio();
  finishMoonshotResearch(s, "synthetic_performers");
  finishMoonshotResearch(s, "legacy_likeness_vault");
  s.rep = 60;
  s.trust = 60;
  let hit = null;
  let clean = null;
  for (let id = 1; id <= 240; id++) {
    const film = { id, title: "Likeness Cut " + id, company: null, strategy: "Wide" };
    const beforeRep = s.rep;
    const beforeTrust = s.trust;
    recordMoonshotFilmUse(s, film);
    if (film.likenessControversy) {
      hit = { film, repDrop: beforeRep - s.rep, trustDrop: beforeTrust - s.trust };
    } else if (!clean) {
      clean = film;
    }
    if (hit && clean) break;
  }
  assert.ok(clean, "some uses should pass without controversy");
  assert.ok(hit, "some uses should trigger the controversy roll");
  assert.ok(hit.repDrop > 0 && hit.repDrop <= 3);
  assert.ok(hit.trustDrop > 0 && hit.trustDrop <= 4);
  assert.ok(s.moonshots.provenFilms.legacy_likeness_vault >= 1);
});

test("new research moonshots change production or release math", () => {
  const drone = freshStudio();
  const beforeShoot = novuxProductionModifiers(drone).shootCostDisc;
  finishMoonshotResearch(drone, "drone_swarm_cinematography");
  assert.ok(novuxProductionModifiers(drone).shootCostDisc > beforeShoot);
  assert.ok(novuxProductionModifiers(drone).shootWeekCut >= 1);

  const edit = freshStudio();
  finishMoonshotResearch(edit, "neural_edit_suite");
  assert.ok(novuxProductionModifiers(edit).postCostDisc > 0);
  assert.ok(novuxProductionModifiers(edit).postWeekCut >= 1);

  const place = freshStudio();
  finishMoonshotResearch(place, "dynamic_product_placement");
  assert.ok(novuxProductionModifiers(place).marketingLift >= 0.05);

  const holo = freshStudio();
  finishMoonshotResearch(holo, "hologram_premieres");
  assert.ok(novuxProductionModifiers(holo, { strategy: "Wide" }).theatricalLift >= 0.05);
  assert.equal(novuxProductionModifiers(holo, { strategy: "Streaming" }).theatricalLift, 0);

  const branch = freshStudio();
  branch.empire.service = { name: "Harbor Play", launch: 0, subs: 0 };
  finishMoonshotResearch(branch, "branching_streaming_films");
  assert.ok(novuxProductionModifiers(branch, { strategy: "Streaming" }).streamRevLift >= 0.07);

  const done = freshStudio();
  finishMoonshotResearch(done, "predictive_audience");
  assert.equal(moonshotCompletedCount(done), 1);
  const html = novuxPanel(done, helpers, { novuxTab: "moonshots", moonshotGroup: "research", moonshotStatus: "complete" });
  assert.match(html, /Predictive Audience Model/);
  assert.doesNotMatch(html, /Atmosphere Dome/);
});

test("Hologram Flagship Theater lifts theatrical openings and leaves streaming releases unchanged", () => {
  const s = freshStudio();
  const wide = { ...sampleFilm(), strategy: "Wide" };
  const stream = { ...sampleFilm(), strategy: "Streaming" };
  const [wideLowBefore, wideHighBefore] = openingRange(s, wide, 12);
  const [streamLowBefore, streamHighBefore] = openingRange(s, stream, 12);
  finishMoonshotResearch(s, "hologram_flagship_theater");
  const asset = constructRealEstate(s, "hologram_flagship_theater", pay, s.cash);
  asset.status = "Operational";
  asset.buildLeft = 0;
  assert.ok((realEstateBonuses(s).theatricalLift || 0) >= 0.05);
  assert.equal(realEstateBonuses(s, null, { strategy: "Streaming" }).theatricalLift || 0, 0);
  const [wideLowAfter, wideHighAfter] = openingRange(s, wide, 12);
  const [streamLowAfter, streamHighAfter] = openingRange(s, stream, 12);
  assert.ok(
    Math.round((wideLowAfter + wideHighAfter) / 2) > Math.round((wideLowBefore + wideHighBefore) / 2),
    "theatrical openings should rise after the flagship theater opens",
  );
  assert.equal(Math.round((streamLowAfter + streamHighAfter) / 2), Math.round((streamLowBefore + streamHighBefore) / 2));
  assert.equal(streamLowAfter, streamLowBefore);
  assert.equal(streamHighAfter, streamHighBefore);
});

test("endgame moonshots stay locked until their prerequisite chains are complete", () => {
  const s = freshStudio();
  s.year = 2055;
  assert.throws(() => startMoonshotResearch(s, "autonomous_story_engine", pay, s.cash));
  finishMoonshotResearch(s, "generative_pipeline");
  assert.throws(() => startMoonshotResearch(s, "autonomous_story_engine", pay, s.cash));
  finishMoonshotResearch(s, "real_time_final_pixel");
  startMoonshotResearch(s, "autonomous_story_engine", pay, s.cash);
  assert.equal(s.moonshots.projects.autonomous_story_engine.researching, true);
  assert.equal(trancheAmount(MOONSHOT_MAP.autonomous_story_engine), 1000000);

  const xr = freshStudio();
  assert.throws(() => startMoonshotResearch(xr, "full_immersion_xr_venues", pay, xr.cash));
  finishMoonshotResearch(xr, "haptic_cinema");
  assert.throws(() => startMoonshotResearch(xr, "full_immersion_xr_venues", pay, xr.cash));
  finishMoonshotResearch(xr, "hologram_premieres");
  startMoonshotResearch(xr, "full_immersion_xr_venues", pay, xr.cash);

  const orbital = freshStudio();
  finishMoonshotResearch(orbital, "zero_g_stage");
  assert.equal(moonshotPrereqStatus(orbital, MOONSHOT_MAP.orbital_studio_station).ok, false);
  assert.throws(() => startMoonshotResearch(orbital, "orbital_studio_station", pay, orbital.cash));
  const stage = constructRealEstate(orbital, "zero_g_stage", pay, orbital.cash);
  stage.status = "Operational";
  stage.buildLeft = 0;
  startMoonshotResearch(orbital, "orbital_studio_station", pay, orbital.cash);

  const fusion = freshStudio();
  finishMoonshotResearch(fusion, "lights_out_post_campus");
  assert.throws(() => startMoonshotResearch(fusion, "fusion_studio_campus", pay, fusion.cash));
  const campus = constructRealEstate(fusion, "lights_out_post_campus", pay, fusion.cash);
  campus.status = "Operational";
  campus.buildLeft = 0;
  startMoonshotResearch(fusion, "fusion_studio_campus", pay, fusion.cash);

  const lockedHtml = novuxPanel(freshStudio(), helpers, { novuxTab: "moonshots", moonshotStatus: "locked" });
  assert.match(lockedHtml, /Autonomous Story Engine/);
  assert.match(lockedHtml, /Needs Generative Production Pipeline \+ Real-Time Final Pixel/);
  assert.match(lockedHtml, /Needs Haptic Cinema \+ Hologram Premieres/);
  assert.match(lockedHtml, /Needs a built Zero-G Stage/);
  assert.match(lockedHtml, /Needs a built Lights-Out Post Campus/);
  assert.doesNotMatch(lockedHtml, /2030|unlocks in/i);
});

test("Autonomous Story Engine rolls guild backlash and cuts production cost and time within caps", () => {
  const s = freshStudio();
  finishMoonshotResearch(s, "autonomous_story_engine");
  const fx = novuxProductionModifiers(s);
  assert.ok(fx.shootCostDisc >= 0.14);
  assert.ok(fx.postCostDisc >= 0.14);
  assert.ok(fx.shootWeekCut >= 2);
  assert.ok(fx.shootCostDisc <= 0.45);
  assert.ok(fx.postCostDisc <= 0.4);
  assert.ok(fx.shootWeekCut <= 4);
  assert.ok(fx.postWeekCut <= 2);

  s.rep = 60;
  s.trust = 60;
  let hit = null;
  let clean = null;
  for (let id = 1; id <= 240; id++) {
    const film = { id, title: "Engine Cut " + id, company: null, strategy: "Wide" };
    const beforeRep = s.rep;
    const beforeTrust = s.trust;
    recordMoonshotFilmUse(s, film);
    if (film.storyEngineBacklash) hit = { repDrop: beforeRep - s.rep, trustDrop: beforeTrust - s.trust };
    else if (!clean) clean = film;
    if (hit && clean) break;
  }
  assert.ok(clean, "some uses should pass without guild backlash");
  assert.ok(hit, "some uses should trigger the guild backlash roll");
  assert.ok(hit.repDrop > 0 && hit.repDrop <= 4);
  assert.ok(hit.trustDrop > 0 && hit.trustDrop <= 5);
});

test("Full-Immersion XR Venues lift theatrical openings only and stay closed to theaters until proven", () => {
  const s = freshStudio();
  finishMoonshotResearch(s, "full_immersion_xr_venues");
  assert.equal(canLicenseTechToExhibitors(s, "full_immersion_xr_venues"), false);
  assert.equal(canLicenseTechToRivals(s, "full_immersion_xr_venues"), false);
  assert.ok(novuxProductionModifiers(s, { strategy: "Wide" }).theatricalLift >= 0.08);
  assert.equal(novuxProductionModifiers(s, { strategy: "Streaming" }).theatricalLift, 0);

  const wide = { ...sampleFilm(), strategy: "Wide" };
  const stream = { ...sampleFilm(), strategy: "Streaming" };
  const before = freshStudio();
  const [wideLowBefore, wideHighBefore] = openingRange(before, wide, 12);
  const [streamLowBefore, streamHighBefore] = openingRange(before, stream, 12);
  const [wideLowAfter, wideHighAfter] = openingRange(s, wide, 12);
  const [streamLowAfter, streamHighAfter] = openingRange(s, stream, 12);
  assert.ok(Math.round((wideLowAfter + wideHighAfter) / 2) > Math.round((wideLowBefore + wideHighBefore) / 2));
  assert.equal(streamLowAfter, streamLowBefore);
  assert.equal(streamHighAfter, streamHighBefore);

  recordMoonshotFilmUse(s, { id: 44, title: "Venue Cut", company: null, strategy: "Wide" });
  assert.equal(canLicenseTechToExhibitors(s, "full_immersion_xr_venues"), true);
  const deal = signExhibitorContract(s, { techId: "full_immersion_xr_venues", termYears: 3 }, pay);
  assert.ok((deal.upfrontFee || 0) + (deal.annualFee || 0) > 0);
});

test("endgame buildings lease at the 50% cap and fusion upkeep scales with the leased share", () => {
  const s = freshStudio();
  finishMoonshotResearch(s, "orbital_studio_station");
  const orbital = constructRealEstate(s, "orbital_studio_station", pay, s.cash);
  orbital.status = "Operational";
  orbital.buildLeft = 0;
  const orbitalFull = realEstateBonuses(s);
  assert.ok(orbitalFull.filmingSlots >= 3);
  assert.ok(orbitalFull.qualityBonus > 0);
  leaseMoonshotCapacity(s, { assetId: orbital.id, share: 0.5, companyIndex: 0, termWeeks: 12 }, pay);
  assert.equal(moonshotLeasedShare(s, orbital.id), 0.5);
  assert.throws(() => leaseMoonshotCapacity(s, { assetId: orbital.id, share: 0.25, companyIndex: 1, termWeeks: 12 }, pay));
  const orbitalLeased = realEstateBonuses(s);
  assert.ok(orbitalLeased.filmingSlots < orbitalFull.filmingSlots || orbitalLeased.qualityBonus < orbitalFull.qualityBonus);

  finishMoonshotResearch(s, "fusion_studio_campus");
  const fusion = constructRealEstate(s, "fusion_studio_campus", pay, s.cash);
  fusion.status = "Operational";
  fusion.buildLeft = 0;
  assert.ok(realEstateBonuses(s).postSlots >= 4);
  const fullDisc = novuxProductionModifiers(s).facilityUpkeepDisc;
  const fullUpkeep = realEstateWeeklyUpkeep(s);
  assert.ok(fullDisc >= 0.12);
  leaseMoonshotCapacity(s, { assetId: fusion.id, share: 0.5, companyIndex: 0, termWeeks: 12 }, pay);
  assert.equal(moonshotLeasedShare(s, fusion.id), 0.5);
  assert.throws(() => leaseMoonshotCapacity(s, { assetId: fusion.id, share: 0.25, companyIndex: 1, termWeeks: 12 }, pay));
  const leasedDisc = novuxProductionModifiers(s).facilityUpkeepDisc;
  const leasedUpkeep = realEstateWeeklyUpkeep(s);
  assert.ok(leasedDisc < fullDisc, "leasing fusion capacity must shrink the upkeep cut");
  assert.ok(Math.abs(leasedDisc - fullDisc * 0.5) < 0.011);
  assert.ok(leasedUpkeep > fullUpkeep, "a smaller upkeep cut must raise weekly facility upkeep");
  assert.equal(MOONSHOT_LEASE_CAP, 0.5);
});
