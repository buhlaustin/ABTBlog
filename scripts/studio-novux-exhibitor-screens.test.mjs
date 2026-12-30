import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command, scheduleRivals } from "../work/studio-empire/engine.js";
import { convert } from "../work/studio-empire/sandbox.js";
import { CINEMA_CHAINS } from "../work/studio-empire/distribution.js";
import {
  NOVUX_TECH_MAP,
  EXHIBITOR_VOLUME_EXPONENT,
  initNovux,
  exhibitorLicensedScreens,
  exhibitorScreenLimits,
  lastExhibitorContractFor,
  quoteExhibitorLicense,
  signExhibitorContract,
  novuxWeek,
  setNovuxAutoLicensing,
} from "../work/studio-empire/novux.js";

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

function sandboxStudio() {
  return convert(freshStudio());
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

function amc() {
  return CINEMA_CHAINS.find((c) => c.id === "amc");
}

function todayDefaultQuote(s, techId, exhibitorId, termYears = 3) {
  const chain = CINEMA_CHAINS.find((c) => c.id === exhibitorId);
  const spec = NOVUX_TECH_MAP[techId];
  const licensedScreens = exhibitorLicensedScreens(chain, techId);
  const screenFactor = Math.max(0.12, Math.min(2.2, licensedScreens / 48));
  const reach = Math.max(0.65, Math.min(1.15, Number(chain?.reach) || 0.85));
  const scale = Math.round(screenFactor * reach * 1000) / 1000;
  const techLicBoost = 0;
  const tier = (spec?.cost || 0) >= 50000 ? 1.35 : (spec?.cost || 0) >= 25000 ? 1.15 : 1;
  const feeBase = spec.baseLicenseFee * (1 + techLicBoost) * scale * tier;
  const upfrontFee = Math.max(40, Math.round(feeBase * (0.9 + termYears * 0.22)));
  const annualFee = Math.max(40, Math.round(feeBase * 0.72));
  return { licensedScreens, upfrontFee, annualFee, quarterlyFee: Math.max(1, Math.round(annualFee / 4)), scale };
}

function expireContract(s, contract) {
  contract.autoRenew = false;
  s.week = contract.endWeek;
  novuxWeek(s, pay);
  assert.equal(contract.status, "expired");
  assert.ok(
    s.novux.exhibitorContracts.some((c) => c.id === contract.id && c.status === "expired"),
    "expired exhibitor contracts stay on the save",
  );
}

test("default exhibitor quotes stay identical when screens are omitted or set to today's count", () => {
  const s = freshStudio();
  unlockTech(s, "novux_vr");
  unlockTech(s, "novux_immersion");
  const expected = todayDefaultQuote(s, "novux_vr", "amc", 3);
  assert.equal(expected.licensedScreens, 69);

  const omitted = quoteExhibitorLicense(s, { techId: "novux_vr", exhibitorId: "amc", termYears: 3 });
  const explicit = quoteExhibitorLicense(s, {
    techId: "novux_vr",
    exhibitorId: "amc",
    termYears: 3,
    licensedScreens: 69,
  });
  assert.equal(omitted.licensedScreens, 69);
  assert.equal(omitted.upfrontFee, expected.upfrontFee);
  assert.equal(omitted.annualFee, expected.annualFee);
  assert.equal(omitted.quarterlyFee, expected.quarterlyFee);
  assert.equal(omitted.exhibitorScale, expected.scale);
  assert.equal(explicit.upfrontFee, omitted.upfrontFee);
  assert.equal(explicit.annualFee, omitted.annualFee);
  assert.equal(explicit.quarterlyFee, omitted.quarterlyFee);

  const signed = signExhibitorContract(s, { techId: "novux_vr", exhibitorId: "amc", termYears: 3 }, pay);
  assert.equal(signed.licensedScreens, 69);
  assert.equal(signed.annualFee, omitted.annualFee);
  assert.equal(signed.upfrontFee, omitted.upfrontFee);
});

test("below-default fees scale per screen and above-default fees rise with a volume discount", () => {
  const s = freshStudio();
  unlockTech(s, "novux_vr");
  const base = quoteExhibitorLicense(s, { techId: "novux_vr", exhibitorId: "amc", termYears: 3 });
  const one = quoteExhibitorLicense(s, {
    techId: "novux_vr",
    exhibitorId: "amc",
    termYears: 3,
    licensedScreens: 1,
  });
  const half = quoteExhibitorLicense(s, {
    techId: "novux_vr",
    exhibitorId: "amc",
    termYears: 3,
    licensedScreens: 34,
  });
  assert.equal(one.annualFee, Math.max(1, Math.round(base.annualFee * (1 / 69))));
  assert.equal(one.upfrontFee, Math.max(1, Math.round(base.upfrontFee * (1 / 69))));
  assert.ok(one.annualFee < base.annualFee / 10, "1 screen must not pay like a floored multi-screen deal");
  assert.ok(half.annualFee < base.annualFee);
  assert.ok(half.annualFee > one.annualFee);
  assert.equal(half.annualFee, Math.max(1, Math.round(base.annualFee * (34 / 69))));

  const extra = quoteExhibitorLicense(s, {
    techId: "novux_vr",
    exhibitorId: "amc",
    termYears: 3,
    licensedScreens: 70,
  });
  const careerMax = quoteExhibitorLicense(s, {
    techId: "novux_vr",
    exhibitorId: "amc",
    termYears: 3,
    licensedScreens: 207,
  });
  assert.ok(extra.annualFee > base.annualFee);
  assert.ok(careerMax.annualFee > extra.annualFee);
  assert.ok(careerMax.upfrontFee > extra.upfrontFee);
  const linear207 = base.annualFee * (207 / 69);
  const curved207 = base.annualFee * Math.pow(207 / 69, EXHIBITOR_VOLUME_EXPONENT);
  assert.ok(careerMax.annualFee < linear207, "extra screens should earn a volume discount");
  assert.equal(careerMax.annualFee, Math.max(1, Math.round(curved207)));
  assert.ok(careerMax.annualFee / 207 < base.annualFee / 69);
  assert.ok(extra.annualFee / 70 < base.annualFee / 69);

  let prev = base.annualFee;
  for (let n = 70; n <= 90; n++) {
    const q = quoteExhibitorLicense(s, {
      techId: "novux_vr",
      exhibitorId: "amc",
      termYears: 3,
      licensedScreens: n,
    });
    assert.ok(q.annualFee >= prev, "annual fee must not fall at " + n + " screens");
    prev = q.annualFee;
  }
});

test("Novux Audio at AMC follows the volume curve instead of a forced per-screen bump", () => {
  const career = freshStudio();
  unlockTech(career, "novux_audio");
  const base = quoteExhibitorLicense(career, { techId: "novux_audio", exhibitorId: "amc", termYears: 3 });
  assert.equal(base.licensedScreens, 605);
  assert.ok(base.annualFee < 605, "AMC Audio default annual fee should be under $1K per screen");

  const careerMax = exhibitorScreenLimits(career, "amc", "novux_audio").maxScreens;
  const above = quoteExhibitorLicense(career, {
    techId: "novux_audio",
    exhibitorId: "amc",
    termYears: 3,
    licensedScreens: careerMax,
  });
  const curved = Math.max(1, Math.round(base.annualFee * Math.pow(careerMax / 605, EXHIBITOR_VOLUME_EXPONENT)));
  assert.equal(above.annualFee, curved);
  assert.ok(above.annualFee / careerMax < base.annualFee / 605);
  assert.ok(above.annualFee < base.annualFee + (careerMax - 605), "forced +$1K per extra screen must not apply");

  let prevAnnual = base.annualFee;
  let prevUpfront = base.upfrontFee;
  for (let n = 606; n <= careerMax; n += 17) {
    const q = quoteExhibitorLicense(career, {
      techId: "novux_audio",
      exhibitorId: "amc",
      termYears: 3,
      licensedScreens: n,
    });
    assert.equal(q.annualFee, Math.max(1, Math.round(base.annualFee * Math.pow(n / 605, EXHIBITOR_VOLUME_EXPONENT))));
    assert.ok(q.annualFee >= prevAnnual, "annual fee must not fall at " + n + " screens");
    assert.ok(q.upfrontFee >= prevUpfront, "upfront fee must not fall at " + n + " screens");
    prevAnnual = q.annualFee;
    prevUpfront = q.upfrontFee;
  }

  const sandbox = sandboxStudio();
  unlockTech(sandbox, "novux_audio");
  const full = quoteExhibitorLicense(sandbox, {
    techId: "novux_audio",
    exhibitorId: "amc",
    termYears: 3,
    licensedScreens: 8000,
  });
  const fullCurve = Math.max(1, Math.round(base.annualFee * Math.pow(8000 / 605, EXHIBITOR_VOLUME_EXPONENT)));
  assert.equal(full.annualFee, fullCurve);
  assert.ok(full.annualFee < 4000, "8,000 Audio screens should stay near the curve total, not a $1K-per-screen ramp");
  assert.ok(full.annualFee / 8000 < base.annualFee / 605);
});

test("Career and Sandbox enforce screen limits in quotes and signing", () => {
  const career = freshStudio();
  unlockTech(career, "novux_vr");
  const careerLimits = exhibitorScreenLimits(career, "amc", "novux_vr");
  assert.equal(careerLimits.defaultScreens, 69);
  assert.equal(careerLimits.minScreens, 1);
  assert.equal(careerLimits.maxScreens, 207);
  assert.equal(careerLimits.prefillScreens, 69);
  assert.throws(
    () => quoteExhibitorLicense(career, { techId: "novux_vr", exhibitorId: "amc", licensedScreens: 0 }),
    /whole number|at least 1/,
  );
  assert.throws(
    () => quoteExhibitorLicense(career, { techId: "novux_vr", exhibitorId: "amc", licensedScreens: 1.5 }),
    /whole number/,
  );
  assert.throws(
    () => quoteExhibitorLicense(career, { techId: "novux_vr", exhibitorId: "amc", licensedScreens: 208 }),
    /at most 207/,
  );
  assert.throws(
    () => signExhibitorContract(career, { techId: "novux_vr", exhibitorId: "amc", licensedScreens: 208 }, pay),
    /at most 207/,
  );
  const signed = signExhibitorContract(
    career,
    { techId: "novux_vr", exhibitorId: "amc", termYears: 3, licensedScreens: 207 },
    pay,
  );
  assert.equal(signed.licensedScreens, 207);

  const sandbox = sandboxStudio();
  unlockTech(sandbox, "novux_vr");
  const sandboxLimits = exhibitorScreenLimits(sandbox, "amc", "novux_vr");
  assert.equal(sandbox.mode, "Sandbox");
  assert.equal(sandboxLimits.maxScreens, 8000);
  assert.equal(sandboxLimits.prefillScreens, 69);
  const full = quoteExhibitorLicense(sandbox, {
    techId: "novux_vr",
    exhibitorId: "amc",
    termYears: 3,
    licensedScreens: 8000,
  });
  assert.equal(full.licensedScreens, 8000);
  assert.ok(full.annualFee > quoteExhibitorLicense(sandbox, { techId: "novux_vr", exhibitorId: "amc" }).annualFee);
  assert.throws(
    () => quoteExhibitorLicense(sandbox, { techId: "novux_vr", exhibitorId: "amc", licensedScreens: 8001 }),
    /at most 8,000|only has 8,000/,
  );
});

test("Career re-sign max progresses 69 to 207 to 621 and prefills the last count", () => {
  const s = freshStudio();
  unlockTech(s, "novux_vr");
  assert.equal(exhibitorScreenLimits(s, "amc", "novux_vr").maxScreens, 207);

  const first = signExhibitorContract(
    s,
    { techId: "novux_vr", exhibitorId: "amc", termYears: 1, licensedScreens: 207 },
    pay,
  );
  expireContract(s, first);
  const afterFirst = exhibitorScreenLimits(s, "amc", "novux_vr");
  assert.equal(afterFirst.lastScreens, 207);
  assert.equal(afterFirst.prefillScreens, 207);
  assert.equal(afterFirst.maxScreens, 621);
  assert.throws(
    () => quoteExhibitorLicense(s, { techId: "novux_vr", exhibitorId: "amc", licensedScreens: 622 }),
    /at most 621/,
  );

  const second = signExhibitorContract(
    s,
    { techId: "novux_vr", exhibitorId: "amc", termYears: 1, licensedScreens: 621 },
    pay,
  );
  expireContract(s, second);
  const afterSecond = exhibitorScreenLimits(s, "amc", "novux_vr");
  assert.equal(afterSecond.lastScreens, 621);
  assert.equal(afterSecond.prefillScreens, 621);
  assert.equal(afterSecond.maxScreens, 1863);
  assert.equal(lastExhibitorContractFor(s, "amc", "novux_vr").licensedScreens, 621);

  const floor = freshStudio();
  unlockTech(floor, "novux_vr");
  const tiny = signExhibitorContract(
    floor,
    { techId: "novux_vr", exhibitorId: "amc", termYears: 1, licensedScreens: 10 },
    pay,
  );
  expireContract(floor, tiny);
  const floorLimits = exhibitorScreenLimits(floor, "amc", "novux_vr");
  assert.equal(floorLimits.prefillScreens, 10);
  assert.equal(floorLimits.maxScreens, 207, "Career max never drops below 3x the default");
});

test("renewals keep the chosen screen count and price it from the original default", () => {
  let s = freshStudio();
  unlockTech(s, "novux_vr");
  const custom = quoteExhibitorLicense(s, {
    techId: "novux_vr",
    exhibitorId: "amc",
    termYears: 1,
    licensedScreens: 40,
  });
  s = command(s, "licenseNovuxToRival", {
    partnerType: "exhibitor",
    techId: "novux_vr",
    exhibitorId: "amc",
    termYears: 1,
    licensedScreens: 40,
  });
  const contract = s.novux.exhibitorContracts.find((c) => c.exhibitorId === "amc" && c.techId === "novux_vr");
  assert.equal(contract.licensedScreens, 40);
  assert.equal(contract.annualFee, custom.annualFee);
  assert.equal(contract.upfrontFee, custom.upfrontFee);

  setNovuxAutoLicensing(s, true);
  contract.autoRenew = true;
  s.week = contract.endWeek;
  novuxWeek(s, pay);
  assert.equal(contract.status, "active");
  assert.equal(contract.licensedScreens, 40);
  assert.equal(contract.annualFee, custom.annualFee);
  assert.equal(contract.upfrontFee, custom.upfrontFee);
  assert.equal(contract.renewals, 1);

  const auto = freshStudio();
  unlockTech(auto, "novux_immersion");
  setNovuxAutoLicensing(auto, true);
  auto.week = 8;
  for (let i = 0; i < 80; i++) {
    auto.week += 1;
    novuxWeek(auto, pay);
  }
  assert.ok(auto.novux.exhibitorContracts.length > 0);
  for (const c of auto.novux.exhibitorContracts) {
    const chain = CINEMA_CHAINS.find((x) => x.id === c.exhibitorId);
    assert.equal(c.licensedScreens, exhibitorLicensedScreens(chain, c.techId));
  }
});
