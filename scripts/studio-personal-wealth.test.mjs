import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { encode, serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { computeCareerStats } from "../work/studio-empire/career.js";
import {
  LIFESTYLE_BY_ID,
  PERSONAL_ASSET_BY_ID,
  personalLifeSummary,
  personalMoney,
} from "../work/studio-empire/personal-wealth.js";

function fresh(personal = 0) {
  const s = create(
    { studio: "Atlas", producer: "Jo", year: 2026, level: 1, cash: 100000, mode: "Sandbox", noIncident: true, rivals: 0, accept: true },
    7,
  );
  s.career.personalWealth = personal;
  if (s.execSuite?.seats?.President) s.execSuite.seats.President.baseSalary = 0;
  return s;
}
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, (msg || "") + ` expected ${b}, got ${a}`);

test("lifestyle tiers match the requested pricing", () => {
  assert.equal(LIFESTYLE_BY_ID.home.weekly, 0);
  assert.equal(LIFESTYLE_BY_ID.apartment.weekly, 0.1875);
  assert.equal(personalMoney(0.1875), "$187.50");
  assert.equal(personalMoney(0), "$0");
});

test("existing saves default to Home / Dorm", () => {
  const s = fresh(10);
  delete s.career.lifestyle;
  const p = personalLifeSummary(s);
  assert.equal(p.tier.id, "home");
  const next = command(s, "advance", { weeks: 1 });
  near(next.career.personalWealth, s.career.personalWealth, "home costs nothing");
});

test("weekly lifestyle cost comes out of personal cash only", () => {
  let s = fresh(40);
  const base = command(fresh(40), "advance", { weeks: 1 });
  s = command(s, "setPersonalLifestyle", { tier: "apartment" });
  assert.equal(s.career.lifestyle, "apartment");
  s = command(s, "advance", { weeks: 1 });
  near(s.career.personalWealth, 40 - 0.1875, "apartment costs $187.50/wk");
  assert.equal(s.cash, base.cash, "studio cash matches a week without lifestyle spending");
  s = command(s, "setPersonalLifestyle", { tier: "beverly" });
  s = command(s, "advance", { weeks: 2 });
  near(s.career.personalWealth, 40 - 0.1875 - 2 * 6.25, "Beverly Hills is $6.25K/wk");
  assert.equal(computeCareerStats(s).personalCash, s.career.personalWealth, "stats keep cents");
});

test("business cash and studio ledger ignore personal lifestyle and purchases", () => {
  let a = fresh(50000);
  let b = fresh(50000);
  b = command(b, "setPersonalLifestyle", { tier: "jetset" });
  b = command(b, "buyPersonalAsset", { id: "custom-yacht" });
  b = command(b, "buyPersonalAsset", { id: "lakefront-cabin" });
  for (let i = 0; i < 6; i++) {
    a = command(a, "advance", { weeks: 1 });
    b = command(b, "advance", { weeks: 1 });
  }
  assert.equal(b.cash, a.cash, "studio cash unchanged");
  assert.deepEqual(b.ledger, a.ledger, "studio ledger unchanged");
  assert.ok(b.career.personalWealth < a.career.personalWealth, "personal cash paid for lifestyle");
});

test("unaffordable lifestyle auto-downgrades to the best affordable tier", () => {
  let s = fresh(0.7);
  s = command(s, "setPersonalLifestyle", { tier: "beverly" });
  s = command(s, "advance", { weeks: 1 });
  // $700 personal cash can't pay $6,250/wk, but covers the $600/wk condo.
  assert.equal(s.career.lifestyle, "condo");
  near(s.career.personalWealth, 0.1);
  assert.ok(s.career.personalSpendLog.some((e) => e.kind === "downgrade"));
  assert.match(s.career.personalLifestyleNotice.text, /Condo/);
});

test("downgrade falls back to Home / Dorm with zero personal cash and no salary", () => {
  let s = fresh(0);
  // Make sure no salary arrives.
  if (s.execSuite?.seats?.President) s.execSuite.seats.President.baseSalary = 0;
  s = command(s, "setPersonalLifestyle", { tier: "malibu" });
  s = command(s, "advance", { weeks: 1 });
  assert.equal(s.career.lifestyle, "home");
  near(s.career.personalWealth, 0);
  assert.ok(s.career.personalSpendLog.some((e) => e.kind === "downgrade"));
});

test("buying and selling personal assets uses personal cash only", () => {
  let s = fresh(1000);
  const studioCash = s.cash;
  s = command(s, "buyPersonalAsset", { id: "classic-sports-car" });
  near(s.career.personalWealth, 1000 - 185);
  assert.equal(s.cash, studioCash);
  assert.equal(s.career.personalAssets.length, 1);
  const p = personalLifeSummary(s);
  near(p.assetsValue, 185 * 0.7);
  near(p.netWorth, 815 + 185 * 0.7);
  assert.throws(() => command(s, "buyPersonalAsset", { id: "classic-sports-car" }), /already own/);
  s = command(s, "sellPersonalAsset", { id: "classic-sports-car" });
  near(s.career.personalWealth, 815 + 185 * 0.7);
  assert.equal(s.career.personalAssets.length, 0);
  assert.equal(s.cash, studioCash);
});

test("purchases beyond personal cash are rejected", () => {
  const s = fresh(100);
  assert.throws(() => command(s, "buyPersonalAsset", { id: "private-jet" }), /Insufficient personal cash/);
  assert.equal(s.career.personalWealth, 100);
  assert.throws(() => command(s, "buyPersonalAsset", { id: "nope" }), /valid/);
});

test("philanthropy is a gift that cannot be sold", () => {
  let s = fresh(1000);
  s = command(s, "buyPersonalAsset", { id: "film-school-scholarship" });
  near(s.career.personalWealth, 900);
  near(personalLifeSummary(s).assetsValue, 0);
  assert.throws(() => command(s, "sellPersonalAsset", { id: "film-school-scholarship" }), /gift/);
});

test("asset upkeep is charged weekly from personal cash", () => {
  let s = fresh(20000);
  if (s.execSuite?.seats?.President) s.execSuite.seats.President.baseSalary = 0;
  s = command(s, "buyPersonalAsset", { id: "custom-yacht" });
  const before = s.career.personalWealth;
  s = command(s, "advance", { weeks: 1 });
  near(s.career.personalWealth, before - PERSONAL_ASSET_BY_ID["custom-yacht"].upkeep);
});

test("save/load round trip keeps lifestyle and assets; old saves load cleanly", () => {
  let s = fresh(50000);
  s = command(s, "setPersonalLifestyle", { tier: "hills" });
  s = command(s, "buyPersonalAsset", { id: "exotic-supercar" });
  const parsed = parseSaveFile(serializeSaveFile(s, 4), 4);
  const loaded = migrate(parsed.state);
  assert.equal(loaded.career.lifestyle, "hills");
  assert.equal(loaded.career.personalAssets.length, 1);
  assert.equal(loaded.career.personalAssets[0].id, "exotic-supercar");
  near(loaded.career.personalWealth, s.career.personalWealth);
  assert.ok(encode(s).length > 0);

  const old = fresh(5);
  delete old.career.lifestyle;
  delete old.career.personalAssets;
  delete old.career.personalSpendLog;
  const oldLoaded = migrate(parseSaveFile(serializeSaveFile(old, 4), 4).state);
  const p = personalLifeSummary(oldLoaded);
  assert.equal(p.tier.id, "home");
  assert.equal(p.owned.length, 0);
  assert.equal(computeCareerStats(oldLoaded).personalCash, 5);
});

test("net worth includes owned assets and studio equity, matching Personal Career", () => {
  let s = fresh(1000);
  const before = computeCareerStats(s);
  s = command(s, "buyPersonalAsset", { id: "classic-sports-car" });
  const st = computeCareerStats(s);
  near(st.ownedPersonalAssetsValue, 185 * 0.7);
  near(st.estimatedNetWorth, st.personalCash + 185 * 0.7 + st.unrealizedEquityValue);
  near(st.estimatedNetWorth, before.estimatedNetWorth - 185 + 185 * 0.7, "buying converts cash to resale value");
  const p = personalLifeSummary(s);
  near(p.cash + p.assetsValue + st.unrealizedEquityValue, st.estimatedNetWorth, "Lifestyle tab total equals Personal Career");
  s = command(s, "sellPersonalAsset", { id: "classic-sports-car" });
  near(computeCareerStats(s).estimatedNetWorth, st.estimatedNetWorth, "selling at resale value keeps net worth");
});
