import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, scheduleRivals } from "../work/studio-empire/engine.js";
import { availableExhibitors } from "../work/studio-empire/distribution.js";
import {
  NOVUX_TECHS,
  NOVUX_FORMATS,
  EXHIBITOR_LICENSE_TECH_IDS,
  EXHIBITOR_AUTO_CONTRACT_CAP,
  initNovux,
  isTechUnlocked,
  formatAvailability,
  canLicenseTechToRivals,
  canLicenseTechToExhibitors,
  licenseTechToRival,
  signEnterpriseContract,
  signExhibitorContract,
  quoteFilmLicense,
  quoteEnterpriseLicense,
  quoteExhibitorLicense,
  novuxWeek,
  activeExhibitorContracts,
  exhibitorAnnualRunRate,
  setNovuxAutoLicensing,
} from "../work/studio-empire/novux.js";
import {
  operatingDivisionMechanics,
  subsidiarySummary,
  computeAuthoritativeFinancials,
} from "../work/studio-empire/corporate.js";
import { studioValuation } from "../work/studio-empire/production.js";

function freshStudio(year = 2026) {
  const s = create(
    {
      studio: "Novux Pictures",
      producer: "Austin Buhl",
      level: "1",
      cash: "250000",
      year,
    },
    4242,
  );
  scheduleRivals(s);
  return s;
}

function pay(s, _f, _type, n) {
  s.cash += n;
  (s.ledger ??= []).push([s.week, _type, n, 0]);
}

function unlockTech(s, techId) {
  const n = initNovux(s);
  n.techs[techId].unlocked = true;
  n.techs[techId].level = Math.max(1, n.techs[techId].level || 0);
  n.techs[techId].researching = false;
}

test("Novux Immersion stays a player exhibition format and is not licensed film-by-film to rival studios", () => {
  const s = freshStudio();
  unlockTech(s, "novux_immersion");
  assert.equal(NOVUX_FORMATS.includes("Novux Immersion"), true);
  assert.equal(isTechUnlocked(s, "novux_immersion"), true);
  assert.equal(formatAvailability(s, "Novux Immersion").available, true);
  assert.equal(canLicenseTechToRivals(s, "novux_immersion"), false);
  assert.equal(canLicenseTechToExhibitors(s, "novux_immersion"), true);

  const marvelIdx = s.companies.findIndex((c) => /Marvel/i.test(c.label));
  assert.throws(
    () => quoteFilmLicense(s, { techId: "novux_immersion", companyIndex: marvelIdx, filmTitle: "Wicked" }),
    /cinema chains, not rival studios/,
  );
  assert.throws(
    () => quoteEnterpriseLicense(s, { techId: "novux_immersion", companyIndex: marvelIdx, termYears: 3 }),
    /cinema chains, not rival studios/,
  );
  assert.throws(
    () => licenseTechToRival(s, { techId: "novux_immersion", companyIndex: marvelIdx, filmTitle: "Moana 2" }, pay),
    /cinema chains, not rival studios/,
  );
  assert.throws(
    () => signEnterpriseContract(s, { techId: "novux_immersion", companyIndex: marvelIdx, termYears: 3 }, pay),
    /cinema chains, not rival studios/,
  );
  assert.equal(s.novux.licenses.length, 0);
  assert.equal(s.novux.enterpriseContracts.length, 0);
});

test("only exhibition-facing Novux techs can be licensed to cinema chains", () => {
  assert.deepEqual(EXHIBITOR_LICENSE_TECH_IDS.slice().sort(), [
    "accessibility_suite",
    "forensic_watermark",
    "novux_audio",
    "novux_immersion",
    "novux_vision",
    "novux_vr",
  ]);
  for (const tech of NOVUX_TECHS) {
    const expected = ["novux_immersion", "novux_vision", "novux_audio", "novux_vr", "forensic_watermark", "accessibility_suite"].includes(tech.id);
    assert.equal(Boolean(tech.exhibitorLicensable), expected, tech.id);
  }

  const s = freshStudio();
  for (const id of ["novux_immersion", "novux_vision", "novux_audio", "novux_vr", "novux_render", "novux_capture"]) {
    unlockTech(s, id);
  }
  assert.equal(canLicenseTechToExhibitors(s, "novux_render"), false);
  assert.equal(canLicenseTechToExhibitors(s, "novux_capture"), false);
  assert.throws(
    () => signExhibitorContract(s, { techId: "novux_render", exhibitorId: "amc", termYears: 3 }, pay),
    /theater and exhibition technologies/,
  );
  assert.throws(
    () => quoteExhibitorLicense(s, { techId: "novux_capture", exhibitorId: "amc", termYears: 3 }),
    /theater technology/,
  );

  const vision = signExhibitorContract(s, { techId: "novux_vision", exhibitorId: "amc", termYears: 3 }, pay);
  const audio = signExhibitorContract(s, { techId: "novux_audio", exhibitorId: "regal", termYears: 2 }, pay);
  assert.equal(vision.partnerType, "exhibitor");
  assert.ok(vision.licensedScreens > 0);
  assert.ok(audio.annualFee > 0);
});

test("exhibitor contracts respect historical fromYear, scale with chain screens, and stay economically bounded", () => {
  const early = freshStudio(1980);
  unlockTech(early, "novux_immersion");
  const earlyChains = availableExhibitors(early).map((c) => c.id);
  assert.equal(earlyChains.includes("amc"), true);
  assert.equal(earlyChains.includes("regal"), false, "Regal Cinemas should not be available in 1980");
  assert.throws(
    () => signExhibitorContract(early, { techId: "novux_immersion", exhibitorId: "regal", termYears: 3 }, pay),
    /not operating yet/,
  );

  const s = freshStudio(2026);
  unlockTech(s, "novux_immersion");
  const amc = quoteExhibitorLicense(s, { techId: "novux_immersion", exhibitorId: "amc", termYears: 3 });
  const landmark = quoteExhibitorLicense(s, { techId: "novux_immersion", exhibitorId: "landmark", termYears: 3 });
  assert.ok(amc.licensedScreens > landmark.licensedScreens);
  assert.ok(amc.annualFee > landmark.annualFee);
  assert.ok(amc.annualFee < 20000, "AMC Immersion annual fee should stay in a realistic band, got " + amc.annualFee);
  assert.ok(landmark.annualFee < 2000, "a small circuit must not print major-chain fees");
  assert.ok(landmark.upfrontFee < 5000);

  const cashBefore = s.cash;
  const contract = signExhibitorContract(s, { techId: "novux_immersion", exhibitorId: "amc", termYears: 3 }, pay);
  assert.equal(contract.scope, "exhibitor");
  assert.equal(contract.partnerName, "AMC Theatres");
  assert.equal(contract.licensedScreens, amc.licensedScreens);
  assert.ok(s.cash > cashBefore);
  assert.equal(activeExhibitorContracts(s).length, 1);
  assert.equal(exhibitorAnnualRunRate(s), contract.annualFee);
  assert.throws(
    () => signExhibitorContract(s, { techId: "novux_immersion", exhibitorId: "amc", termYears: 3 }, pay),
    /already holds an active/,
  );
});

test("manual and auto exhibitor contracts collect recurring annual revenue and pause with auto-licensing", () => {
  let s = freshStudio();
  unlockTech(s, "novux_immersion");
  unlockTech(s, "novux_vision");
  s = command(s, "signNovuxExhibitor", { techId: "novux_immersion", exhibitorId: "cinemark", termYears: 3 });
  const live = s.novux.exhibitorContracts.find((c) => c.exhibitorId === "cinemark");
  assert.ok(live);
  const collectedBefore = live.collected;
  const revenueBefore = s.novux.totalLicensingRevenue;
  s.week = live.nextPaymentWeek;
  novuxWeek(s, pay);
  assert.ok(live.collected > collectedBefore, "quarterly exhibitor fees should collect on schedule");
  assert.ok(s.novux.totalLicensingRevenue > revenueBefore);
  assert.ok(s.novux.totalExhibitorLicensingRevenue > 0);

  const auto = freshStudio();
  unlockTech(auto, "novux_immersion");
  unlockTech(auto, "novux_audio");
  setNovuxAutoLicensing(auto, true);
  auto.week = 8;
  for (let i = 0; i < 80; i++) {
    auto.week += 1;
    novuxWeek(auto, pay);
  }
  assert.ok(auto.novux.exhibitorContracts.length > 0, "auto-licensing should sign cinema-chain contracts");
  assert.ok(auto.novux.exhibitorContracts.length <= EXHIBITOR_AUTO_CONTRACT_CAP + 4);
  assert.ok(
    auto.novux.exhibitorContracts.every((c) => ["novux_immersion", "novux_vision", "novux_audio", "novux_vr", "forensic_watermark", "accessibility_suite"].includes(c.techId)),
  );
  const annual = exhibitorAnnualRunRate(auto);
  assert.ok(annual < 80000, "auto exhibitor run-rate must stay bounded, got " + annual);

  setNovuxAutoLicensing(auto, false);
  const count = auto.novux.exhibitorContracts.length;
  for (let i = 0; i < 24; i++) {
    auto.week += 1;
    novuxWeek(auto, pay);
  }
  assert.equal(auto.novux.exhibitorContracts.length, count, "paused auto-licensing must not sign new exhibitor contracts");
});

test("exhibitor Immersion licensing lifts Venues display valuation without changing parent studio finances", () => {
  let s = freshStudio();
  s.cash = 1000000;
  s = command(s, "createSubsidiary", { name: "Venue Co", kind: "Entertainment & Venues Division" });
  const sub = s.corporate.subsidiaries.find((x) => x.name === "Venue Co");
  const floor = subsidiarySummary(s, sub);
  assert.equal(floor.displayValuation, 250);

  unlockTech(s, "novux_immersion");
  signExhibitorContract(s, { techId: "novux_immersion", exhibitorId: "amc", termYears: 5 }, pay);
  signExhibitorContract(s, { techId: "novux_immersion", exhibitorId: "regal", termYears: 3 }, pay);

  const afterSignValuation = studioValuation(s).total;
  const afterSignFinancials = computeAuthoritativeFinancials(s).consolidated.totalSubsidiaryValuation;
  const after = subsidiarySummary(s, sub);
  const mechanics = operatingDivisionMechanics(s, "Entertainment & Venues Division");
  assert.equal(after.valuation, 250);
  assert.ok(after.displayValuation > floor.displayValuation);
  assert.ok(after.displayValuation < 180000);
  assert.match(after.valuationDriver, /Novux Immersion/);
  assert.ok(mechanics.immersionScreens > 0);
  assert.equal(studioValuation(s).total, afterSignValuation, "reading Venues display valuation does not change parent studioValuation");
  assert.equal(
    computeAuthoritativeFinancials(s).consolidated.totalSubsidiaryValuation,
    afterSignFinancials,
    "authoritative subsidiary carrying value stays on the founding stake",
  );
  assert.equal(afterSignFinancials, 250);
});
