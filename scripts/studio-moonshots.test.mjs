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
} from "../work/studio-empire/moonshots.js";
import {
  initNovux,
  canLicenseTechToRivals,
  startResearch,
  novuxProductionModifiers,
  licenseTechToRival,
} from "../work/studio-empire/novux.js";
import {
  buyRealEstate,
  leaseRealEstate,
  constructRealEstate,
  realEstateBonuses,
  realEstateBookValue,
  realEstateWeek,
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
  assert.equal(MOONSHOTS.length, 8);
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
  for (const spec of MOONSHOTS) {
    assert.ok(spec.trancheCount === 3 || spec.trancheCount === 4, spec.id);
    if (spec.kind === "facility") assert.equal(spec.licensable, false);
  }
});

test("old saves backfill moonshot state", () => {
  const s = freshStudio();
  delete s.moonshots;
  migrate(s);
  const m = initMoonshots(s);
  assert.equal(Object.keys(m.projects).length, 8);
  assert.equal(m.projects.atmosphere_dome.unlocked, false);
  assert.ok(s.novux.techs.generative_pipeline);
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
  assert.match(html, /0 \/ 8/);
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
