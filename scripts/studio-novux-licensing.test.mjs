import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command, scheduleRivals } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  NOVUX_TECHS,
  NOVUX_TECH_MAP,
  FILM_LICENSE_TECH_IDS,
  ENTERPRISE_LICENSE_TECH_IDS,
  initNovux,
  canLicenseTechToRivals,
  recordNovuxSphereProof,
  licenseTechToRival,
  signEnterpriseContract,
  quoteFilmLicense,
  quoteEnterpriseLicense,
  novuxWeek,
  rivalFilmGross,
  activeEnterpriseContracts,
  enterpriseAnnualRunRate,
  setNovuxAutoLicensing,
  setNovuxStudioAutoLicensing,
  studioAutoLicensingEnabled,
  isFilmLicenseTech,
  isEnterpriseLicenseTech,
} from "../work/studio-empire/novux.js";

function freshStudio() {
  const s = create({
    studio: "Novux Pictures",
    producer: "Austin Buhl",
    level: "1",
    cash: "250000",
    year: 2026,
  }, 4242);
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

function proveSphere(s) {
  s.week = Math.max(s.week || 0, 10);
  recordNovuxSphereProof(s, { dom: 90000, int: 110000, quality: 82 });
}

test("all 26 Novux technologies are classified as film/format, studio-wide enterprise, or cinema-chain licenses", () => {
  assert.equal(NOVUX_TECHS.length, 26);
  assert.deepEqual(FILM_LICENSE_TECH_IDS.sort(), ["digital_deaging", "novux_vision", "novux_vr"].sort());
  for (const tech of NOVUX_TECHS) {
    assert.ok(
      tech.licenseScope === "film" || tech.licenseScope === "enterprise" || tech.licenseScope === "exhibitor",
      tech.id + " missing licenseScope",
    );
    if (["novux_vision", "novux_vr", "digital_deaging"].includes(tech.id)) {
      assert.equal(tech.licenseScope, "film", tech.id + " should be a per-film license");
      assert.equal(isFilmLicenseTech(tech.id), true);
    } else if (tech.id === "novux_immersion") {
      assert.equal(tech.licenseScope, "exhibitor", "Novux Immersion is licensed to cinema chains, not rival studios");
      assert.equal(isFilmLicenseTech(tech.id), false);
      assert.equal(isEnterpriseLicenseTech(tech.id), false);
    } else {
      assert.equal(tech.licenseScope, "enterprise", tech.id + " should be a studio-wide enterprise license");
      assert.equal(isEnterpriseLicenseTech(tech.id), true);
    }
  }
  for (const id of ["novux_sync", "novux_render", "novux_sphere", "novux_audio", "novux_ai", "novux_world"]) {
    assert.equal(NOVUX_TECH_MAP[id].licenseScope, "enterprise");
  }
  assert.equal(ENTERPRISE_LICENSE_TECH_IDS.length, 22);
  assert.equal(NOVUX_TECH_MAP.novux_immersion.exhibitorLicensable, true);
});

test("custom film/format deals use the partner film's real box office scale and enterprise deals quote multi-year studio fees", () => {
  const s = freshStudio();
  unlockTech(s, "novux_vision");
  unlockTech(s, "novux_render");
  const marvelIdx = s.companies.findIndex((c) => /Marvel/i.test(c.label));
  assert.ok(marvelIdx >= 0);
  const film = {
    id: -9001,
    company: marvelIdx,
    title: "Harbor Protocol",
    release: s.week + 3,
    power: 9000,
    dom: 0,
    int: 0,
  };
  s.competition.push(film);

  const filmQuote = quoteFilmLicense(s, {
    techId: "novux_vision",
    companyIndex: marvelIdx,
    filmId: film.id,
  });
  assert.equal(filmQuote.filmTitle, "Harbor Protocol");
  assert.equal(filmQuote.expectedGross, rivalFilmGross(film));
  assert.ok(filmQuote.royaltyFee > 0);
  assert.equal(filmQuote.totalFee, filmQuote.upfrontFee + filmQuote.royaltyFee);

  const cashBeforeFilm = s.cash;
  const deal = licenseTechToRival(
    s,
    { techId: "novux_vision", companyIndex: marvelIdx, filmId: film.id, filmTitle: film.title },
    pay,
  );
  assert.equal(deal.scope, "film");
  assert.equal(deal.filmTitle, "Harbor Protocol");
  assert.ok(s.cash > cashBeforeFilm);
  assert.equal(s.novux.licenses.at(-1).filmTitle, "Harbor Protocol");

  const enterpriseQuote = quoteEnterpriseLicense(s, {
    techId: "novux_render",
    companyIndex: marvelIdx,
    termYears: 5,
  });
  assert.equal(enterpriseQuote.termYears, 5);
  assert.ok(enterpriseQuote.upfrontFee > NOVUX_TECH_MAP.novux_render.baseLicenseFee);
  assert.ok(enterpriseQuote.annualFee > 0);
  assert.ok(enterpriseQuote.quarterlyFee > 0);
  assert.equal(enterpriseQuote.contractValue, enterpriseQuote.upfrontFee + enterpriseQuote.annualFee * 5);

  const contract = signEnterpriseContract(s, { techId: "novux_render", companyIndex: marvelIdx, termYears: 5 }, pay);
  assert.equal(contract.scope, "enterprise");
  assert.equal(contract.termYears, 5);
  assert.equal(contract.endWeek, s.week + 260);
  assert.equal(activeEnterpriseContracts(s).length, 1);
  assert.equal(enterpriseAnnualRunRate(s), contract.annualFee);
});

test("novuxWeek auto-licenses film/format deals and multi-year enterprise contracts, collects recurring fees, and respects the auto-licensing toggle", () => {
  const s = freshStudio();
  proveSphere(s);
  unlockTech(s, "novux_vision");
  unlockTech(s, "novux_render");
  unlockTech(s, "novux_sync");
  const n = initNovux(s);
  assert.equal(n.autoLicensing, false);
  setNovuxAutoLicensing(s, true);
  assert.equal(s.novux.autoLicensing, true);

  const marvelIdx = s.companies.findIndex((c) => /Marvel/i.test(c.label));
  s.competition.push({
    id: -9100,
    company: marvelIdx,
    title: "Northline",
    release: s.week,
    power: 12000,
    dom: 180000,
    int: 220000,
  });

  const licensesBefore = n.licenses.length;
  const revenueBefore = n.totalLicensingRevenue;
  for (let i = 0; i < 24; i++) {
    s.week += 1;
    novuxWeek(s, pay);
  }
  assert.ok(
    s.novux.licenses.length > licensesBefore || s.novux.enterpriseContracts.length > 0,
    "Auto-licensing should sign film/format deals or enterprise contracts",
  );

  // Force a deterministic enterprise contract, then collect a quarterly installment.
  if (!s.novux.enterpriseContracts.some((c) => c.status === "active")) {
    signEnterpriseContract(s, { techId: "novux_render", companyIndex: marvelIdx, termYears: 3 }, pay);
  }
  const live = s.novux.enterpriseContracts.find((c) => c.status === "active");
  const collectedBefore = live.collected;
  const revenueMid = s.novux.totalLicensingRevenue;
  s.week = live.nextPaymentWeek;
  novuxWeek(s, pay);
  assert.ok(live.collected > collectedBefore, "Quarterly enterprise fees should collect on schedule");
  assert.ok(s.novux.totalLicensingRevenue > revenueMid);

  setNovuxAutoLicensing(s, false);
  const filmCount = s.novux.licenses.length;
  const enterpriseCount = s.novux.enterpriseContracts.length;
  s.competition.push({
    id: -9101,
    company: marvelIdx,
    title: "Southline",
    release: s.week,
    power: 14000,
    dom: 200000,
    int: 240000,
  });
  for (let i = 0; i < 16; i++) {
    s.week += 1;
    novuxWeek(s, pay);
  }
  assert.equal(s.novux.licenses.length, filmCount, "Paused auto-licensing must not sign new film deals");
  assert.equal(s.novux.enterpriseContracts.length, enterpriseCount, "Paused auto-licensing must not sign new enterprise contracts");
  assert.ok(s.novux.totalLicensingRevenue >= revenueBefore);
});

test("existing saves migrate cleanly without losing licenses or lifetime licensing revenue", () => {
  const s = freshStudio();
  s.novux = {
    techs: {},
    licenses: [
      {
        id: 7,
        techId: "novux_vision",
        techName: "NovuxVision",
        partnerCompany: 1,
        partnerName: "Marvel Studios",
        filmTitle: "Legacy Tentpole",
        week: 12,
        upfrontFee: 3200,
        royaltyFee: 9000,
        totalFee: 12200,
      },
    ],
    totalLicensingRevenue: 12200,
    nextLicenseId: 8,
  };
  const n = initNovux(s);
  assert.equal(n.licenses.length, 1);
  assert.equal(n.licenses[0].filmTitle, "Legacy Tentpole");
  assert.equal(n.totalLicensingRevenue, 12200);
  assert.equal(n.nextLicenseId, 8);
  assert.deepEqual(n.enterpriseContracts, []);
  assert.deepEqual(n.exhibitorContracts, []);
  assert.equal(n.autoLicensing, false);
  assert.equal(n.autoLicensingDefaultOffMigrated, true);
  assert.equal(typeof n.autoLicensingByStudio, "object");

  const migrated = migrate({
    ...freshStudio(),
    novux: {
      techs: {},
      licenses: n.licenses,
      totalLicensingRevenue: 12200,
      nextLicenseId: 8,
    },
  });
  assert.equal(migrated.novux.licenses.length, 1);
  assert.equal(migrated.novux.totalLicensingRevenue, 12200);
  assert.ok(Array.isArray(migrated.novux.enterpriseContracts));
  assert.equal(migrated.novux.autoLicensing, false);
  assert.equal(migrated.novux.autoLicensingDefaultOffMigrated, true);
});

test("custom deal UI no longer hardcodes a default partner film title", () => {
  const ui = readFileSync(new URL("../work/studio-empire/phase4a-ui.js", import.meta.url), "utf8");
  assert.equal(ui.includes("Avengers: Secret Wars"), false);
  assert.match(ui, /Make Custom Licensing Deal/);
  assert.match(ui, /R&D Portfolio/);
  assert.match(ui, /Enterprise & Format Licensing/);
  assert.match(ui, /Enable Auto-Licensing/);
  assert.match(ui, /AUTO-LICENSING IS OFF/);
  assert.match(ui, /deals need manual signing/);
  assert.match(ui, /Pause Auto-Licensing/);
  assert.equal(ui.includes("Resume Auto-Licensing"), false);
  assert.match(ui, /Licensing History/);
  assert.match(ui, /Active Enterprise Contracts/);
  assert.match(ui, /Annual Enterprise Run-Rate/);
  assert.match(ui, /Active Cinema Chain \/ Exhibitor Contracts/);
  assert.match(ui, /Cinema Chain \/ Exhibitor/);
  assert.match(ui, /Partner Type/);
  const engineSrc = readFileSync(new URL("../work/studio-empire/novux.js", import.meta.url), "utf8");
  assert.equal(engineSrc.includes("expectedGross = 250000"), false);
  assert.equal(engineSrc.includes("Number(d.expectedGross) || 250000"), false);
});

test("command path signs custom enterprise and film deals from the licensing action", () => {
  let s = freshStudio();
  proveSphere(s);
  s = command(s, "startNovuxResearch", { techId: "novux_vision" });
  s.novux.techs.novux_vision.researching = false;
  s.novux.techs.novux_vision.unlocked = true;
  s.novux.techs.novux_vision.weeksLeft = 0;
  s.novux.techs.novux_render.unlocked = true;
  const marvelIdx = s.companies.findIndex((c) => /Marvel/i.test(c.label));
  s.competition.push({
    id: -9200,
    company: marvelIdx,
    title: "Westline",
    release: s.week + 2,
    power: 11000,
    dom: 0,
    int: 0,
  });
  const cashBefore = s.cash;
  s = command(s, "licenseNovuxToRival", {
    techId: "novux_vision",
    companyIndex: marvelIdx,
    filmId: -9200,
  });
  assert.ok(s.novux.licenses.some((l) => l.filmTitle === "Westline" && l.techId === "novux_vision"));
  s = command(s, "licenseNovuxToRival", {
    techId: "novux_render",
    companyIndex: marvelIdx,
    termYears: 2,
  });
  assert.ok(s.novux.enterpriseContracts.some((c) => c.techId === "novux_render" && c.termYears === 2));
  assert.ok(s.cash > cashBefore);
  assert.equal(s.novux.autoLicensing, false);
  s = command(s, "setNovuxAutoLicensing", { enabled: true });
  assert.equal(s.novux.autoLicensing, true);
  s = command(s, "setNovuxAutoLicensing", { enabled: false });
  assert.equal(s.novux.autoLicensing, false);
  assert.equal(canLicenseTechToRivals(s, "novux_sphere"), true);
});

test("Novux R&D auto-licensing is off by default, migrates old saves once, and keeps the player's later choice", () => {
  const fresh = freshStudio();
  const n = initNovux(fresh);
  assert.equal(n.autoLicensing, false);
  assert.equal(n.autoLicensingDefaultOffMigrated, true);
  assert.equal(studioAutoLicensingEnabled(fresh, 0), false);

  const missing = freshStudio();
  missing.novux = { techs: {}, licenses: [], totalLicensingRevenue: 0, nextLicenseId: 1 };
  assert.equal(initNovux(missing).autoLicensing, false);
  assert.equal(missing.novux.autoLicensingDefaultOffMigrated, true);

  const nonBoolean = freshStudio();
  nonBoolean.novux = {
    techs: {},
    licenses: [],
    autoLicensing: "yes",
    autoLicensingDefaultOffMigrated: true,
  };
  assert.equal(initNovux(nonBoolean).autoLicensing, false);

  const legacyOn = freshStudio();
  legacyOn.novux = {
    techs: {},
    licenses: [],
    autoLicensing: true,
    autoLicensingByStudio: { 0: true },
  };
  const migrated = initNovux(legacyOn);
  assert.equal(migrated.autoLicensing, false, "old default-on saves should flip off once");
  assert.equal(migrated.autoLicensingDefaultOffMigrated, true);
  assert.equal(migrated.autoLicensingByStudio[0], true, "per-studio partner flags stay as saved");

  setNovuxAutoLicensing(legacyOn, true);
  assert.equal(initNovux(legacyOn).autoLicensing, true, "after the one-time migration, the player's choice persists");
  const remigrated = migrate(legacyOn);
  assert.equal(remigrated.novux.autoLicensing, true);
  assert.equal(remigrated.novux.autoLicensingDefaultOffMigrated, true);

  const gated = freshStudio();
  gated.novux = { techs: {}, licenses: [], autoLicensing: true };
  assert.equal(studioAutoLicensingEnabled(gated, 0), false, "gates require autoLicensing === true after default-off migration");
});

test("paused Novux auto-licensing does not sign new deals, while partner toggles still apply when auto-licensing is on", () => {
  const s = freshStudio();
  proveSphere(s);
  unlockTech(s, "novux_vision");
  unlockTech(s, "novux_render");
  const marvelIdx = s.companies.findIndex((c) => /Marvel/i.test(c.label));
  s.competition.push({
    id: -9300,
    company: marvelIdx,
    title: "Eastline",
    release: s.week,
    power: 14000,
    dom: 210000,
    int: 250000,
  });
  const licensesBefore = s.novux.licenses.length;
  const enterpriseBefore = (s.novux.enterpriseContracts || []).length;
  for (let i = 0; i < 24; i++) {
    s.week += 1;
    novuxWeek(s, pay);
  }
  assert.equal(s.novux.licenses.length, licensesBefore, "default-off auto-licensing must not sign film deals");
  assert.equal(s.novux.enterpriseContracts.length, enterpriseBefore, "default-off auto-licensing must not sign enterprise contracts");

  setNovuxAutoLicensing(s, true);
  setNovuxStudioAutoLicensing(s, marvelIdx, false);
  assert.equal(studioAutoLicensingEnabled(s, marvelIdx), false);
  const otherIdx = s.companies.findIndex((_, i) => i !== marvelIdx);
  assert.equal(studioAutoLicensingEnabled(s, otherIdx), true);
  setNovuxStudioAutoLicensing(s, marvelIdx, true);
  assert.equal(studioAutoLicensingEnabled(s, marvelIdx), true);
});
