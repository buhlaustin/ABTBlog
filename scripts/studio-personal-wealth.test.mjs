import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { encode, serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { computeCareerStats } from "../work/studio-empire/career.js";
import {
  LIFESTYLE_BY_ID,
  LIFESTYLE_TIERS,
  PERSONAL_ASSETS,
  PERSONAL_ASSET_BY_ID,
  PERSONAL_ASSET_CATEGORIES,
  personalAssetPriceBand,
  personalLifeSummary,
  personalMoney,
} from "../work/studio-empire/personal-wealth.js";
import { personalLifestylePanel } from "../work/studio-empire/personal-wealth-ui.js";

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
  near(p.cash + p.assetsValue + (p.receivables || 0) - (p.debt || 0) + st.unrealizedEquityValue, st.estimatedNetWorth, "Lifestyle tab total equals Personal Career");
  s = command(s, "sellPersonalAsset", { id: "classic-sports-car" });
  near(computeCareerStats(s).estimatedNetWorth, st.estimatedNetWorth, "selling at resale value keeps net worth");
});

const EXISTING_LIFESTYLE = {
  home: { monthly: 0, weekly: 0 },
  apartment: { monthly: 750, weekly: 0.1875 },
  condo: { monthly: 2400, weekly: 0.6 },
  hills: { monthly: 8000, weekly: 2 },
  beverly: { monthly: 25000, weekly: 6.25 },
  malibu: { monthly: 80000, weekly: 20 },
  jetset: { monthly: 250000, weekly: 62.5 },
};

const EXISTING_ASSETS = {
  "classic-sports-car": { cost: 185, resale: 0.7, upkeep: 0.1 },
  "exotic-supercar": { cost: 450, resale: 0.6, upkeep: 0.4 },
  "custom-yacht": { cost: 12000, resale: 0.65, upkeep: 12 },
  "private-jet": { cost: 25000, resale: 0.6, upkeep: 30 },
  "lakefront-cabin": { cost: 850, resale: 0.9, upkeep: 0.3 },
  "aspen-ski-chalet": { cost: 6500, resale: 0.9, upkeep: 2.5 },
  "manhattan-penthouse": { cost: 18000, resale: 0.9, upkeep: 6 },
  "private-island": { cost: 60000, resale: 0.85, upkeep: 25 },
  "vintage-watches": { cost: 250, resale: 0.8, upkeep: 0 },
  "cinema-memorabilia": { cost: 600, resale: 0.75, upkeep: 0 },
  "fine-art-portfolio": { cost: 3000, resale: 0.85, upkeep: 0.5 },
  "film-school-scholarship": { cost: 100, resale: 0, upkeep: 0 },
  "indie-cinema-grant": { cost: 500, resale: 0, upkeep: 0 },
  "studio-museum-wing": { cost: 10000, resale: 0, upkeep: 0 },
};

test("expanded housing keeps the original seven lifestyle IDs and costs", () => {
  assert.ok(LIFESTYLE_TIERS.length >= 14 && LIFESTYLE_TIERS.length <= 18, "housing ladder should have 14–18 tiers");
  const ids = LIFESTYLE_TIERS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, "lifestyle IDs must be unique");
  for (const [id, spec] of Object.entries(EXISTING_LIFESTYLE)) {
    assert.equal(LIFESTYLE_BY_ID[id].monthly, spec.monthly, id + " monthly");
    assert.equal(LIFESTYLE_BY_ID[id].weekly, spec.weekly, id + " weekly");
  }
  for (let i = 1; i < LIFESTYLE_TIERS.length; i++) {
    const prev = LIFESTYLE_TIERS[i - 1];
    const cur = LIFESTYLE_TIERS[i];
    assert.equal(cur.index, i);
    assert.ok(cur.monthly > prev.monthly, cur.id + " should cost more than " + prev.id);
    near(cur.weekly, Math.round((cur.monthly / 4 / 1000) * 100000) / 100000, cur.id + " weekly math");
  }
  assert.ok(LIFESTYLE_BY_ID.roommates.monthly < LIFESTYLE_BY_ID.apartment.monthly);
  assert.ok(LIFESTYLE_BY_ID["sovereign-compound"].monthly > LIFESTYLE_BY_ID.jetset.monthly);
});

test("auto-downgrade walks the expanded housing ladder", () => {
  let s = fresh(1);
  if (s.execSuite?.seats?.President) s.execSuite.seats.President.baseSalary = 0;
  s = command(s, "setPersonalLifestyle", { tier: "sovereign-compound" });
  s = command(s, "advance", { weeks: 1 });
  // $1,000 personal cash covers the $900/wk Eastside bungalow, not the $2,000/wk hills house.
  assert.equal(s.career.lifestyle, "eastside-bungalow");
  near(s.career.personalWealth, 0.1);
  assert.match(s.career.personalLifestyleNotice.text, /Eastside Bungalow/);

  s = fresh(0.5);
  if (s.execSuite?.seats?.President) s.execSuite.seats.President.baseSalary = 0;
  s = command(s, "setPersonalLifestyle", { tier: "beverly" });
  s = command(s, "advance", { weeks: 1 });
  // $500 covers the $450/wk suburban starter, not the $600/wk condo.
  assert.equal(s.career.lifestyle, "suburban-starter");
  near(s.career.personalWealth, 0.05);
});

test("expanded catalog keeps existing asset IDs, prices, and adds cheaper and mogul items", () => {
  const ids = PERSONAL_ASSETS.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length, "asset IDs must be unique");
  for (const [id, spec] of Object.entries(EXISTING_ASSETS)) {
    const item = PERSONAL_ASSET_BY_ID[id];
    assert.ok(item, "missing existing asset " + id);
    assert.equal(item.cost, spec.cost, id + " cost");
    assert.equal(item.resale, spec.resale, id + " resale");
    assert.equal(item.upkeep, spec.upkeep, id + " upkeep");
  }
  assert.ok(PERSONAL_ASSETS.some((a) => a.cost > 0 && a.cost < 50), "need items under $50K");
  assert.ok(PERSONAL_ASSETS.some((a) => a.cost >= 1.5 && a.cost <= 150), "need early-career items");
  assert.ok(PERSONAL_ASSETS.some((a) => a.cost >= 50000), "need mogul items at $50M+");
  assert.ok(PERSONAL_ASSET_CATEGORIES.some(([id]) => id === "passion"));
  assert.equal(personalAssetPriceBand(8), "starter");
  assert.equal(personalAssetPriceBand(95), "enthusiast");
  assert.equal(personalAssetPriceBand(185), "luxury");
  assert.equal(personalAssetPriceBand(500000), "mogul");
  const cats = new Set(PERSONAL_ASSETS.map((a) => a.category));
  for (const [id] of PERSONAL_ASSET_CATEGORIES) assert.ok(cats.has(id), "empty category " + id);
});

test("cheap and mogul purchases use personal cash, resale, upkeep, and net worth", () => {
  let s = fresh(600000);
  const studioCash = s.cash;
  s = command(s, "buyPersonalAsset", { id: "used-daily-driver" });
  near(s.career.personalWealth, 600000 - 8);
  near(personalLifeSummary(s).assetsValue, 8 * 0.55);
  s = command(s, "buyPersonalAsset", { id: "sports-team-control" });
  near(s.career.personalWealth, 600000 - 8 - 500000);
  const p = personalLifeSummary(s);
  near(p.assetsValue, 8 * 0.55 + 500000 * 0.7);
  const st = computeCareerStats(s);
  near(st.estimatedNetWorth, st.personalCash + p.assetsValue + st.unrealizedEquityValue - (st.personalDebt || 0) + (st.ownerLoanReceivable || 0));
  near(p.cash + p.assetsValue + (p.receivables || 0) - (p.debt || 0) + st.unrealizedEquityValue, st.estimatedNetWorth);
  assert.equal(s.cash, studioCash, "purchases never touch studio cash");

  if (s.execSuite?.seats?.President) s.execSuite.seats.President.baseSalary = 0;
  const beforeUpkeep = s.career.personalWealth;
  s = command(s, "advance", { weeks: 1 });
  near(
    s.career.personalWealth,
    beforeUpkeep - PERSONAL_ASSET_BY_ID["used-daily-driver"].upkeep - PERSONAL_ASSET_BY_ID["sports-team-control"].upkeep,
  );

  const studioAfterWeek = s.cash;
  const beforeSell = s.career.personalWealth;
  s = command(s, "sellPersonalAsset", { id: "used-daily-driver" });
  near(s.career.personalWealth, beforeSell + 8 * 0.55);
  s = command(s, "sellPersonalAsset", { id: "sports-team-control" });
  near(personalLifeSummary(s).assetsValue, 0);
  assert.equal(s.cash, studioAfterWeek, "sales never touch studio cash");
});

test("old saves keep existing lifestyle and owned assets after the catalog expansion", () => {
  let s = fresh(70000);
  s = command(s, "setPersonalLifestyle", { tier: "malibu" });
  s = command(s, "buyPersonalAsset", { id: "classic-sports-car" });
  s = command(s, "buyPersonalAsset", { id: "private-island" });
  const loaded = migrate(parseSaveFile(serializeSaveFile(s, 4), 4).state);
  assert.equal(loaded.career.lifestyle, "malibu");
  assert.deepEqual(
    loaded.career.personalAssets.map((o) => o.id).sort(),
    ["classic-sports-car", "private-island"],
  );
  near(loaded.career.personalAssets[0].paid, 185);
  near(personalLifeSummary(loaded).assetsValue, 185 * 0.7 + 60000 * 0.85);
  near(loaded.career.personalWealth, s.career.personalWealth);

  const legacy = fresh(12);
  legacy.career.lifestyle = "apartment";
  legacy.career.personalAssets = [{ id: "exotic-supercar", week: 3, paid: 450 }];
  const revived = migrate(legacy);
  const summary = personalLifeSummary(revived);
  assert.equal(summary.tier.id, "apartment");
  assert.equal(summary.tier.weekly, 0.1875);
  assert.equal(summary.owned[0].id, "exotic-supercar");
  near(summary.assetsValue, 450 * 0.6);
});

test("lifestyle panel lists the expanded housing ladder and catalog filters", () => {
  const s = fresh(20);
  const helpers = {
    stats: (items) => items.map(([a, b]) => a + ":" + b).join("|"),
    table: (_h, rows) => rows.map((r) => r.join(" ")).join("\n"),
    panel: (title, body) => title + "\n" + body,
  };
  const html = personalLifestylePanel(s, helpers);
  assert.match(html, /Shared House \/ Roommates/);
  assert.match(html, /Sovereign Private Compound/);
  assert.match(html, /data-personal-lifestyle-select/);
  const lifestyleSelect = html.match(/data-personal-lifestyle-select[\s\S]*?<\/select>/);
  assert.ok(lifestyleSelect, "lifestyle select present");
  assert.equal((lifestyleSelect[0].match(/<option /g) || []).length, LIFESTYLE_TIERS.length);
  assert.match(html, /data-personal-wealth-filters/);
  assert.match(html, /Affordable only/);
  assert.match(html, /Under \$50K/);
  assert.match(html, /data-personal-item="used-daily-driver"/);
  assert.match(html, /data-personal-item="sports-team-control"/);
  assert.match(html, /data-personal-item="classic-sports-car"/);
  assert.match(html, /Finance \(Auto Loan\)/);
  assert.match(html, /Finance \(Mortgage\)/);
  assert.match(html, /Pay cash/);
  assert.match(html, /data-pw-band="starter"/);
  assert.match(html, /data-pw-band="mogul"/);
  assert.match(html, /personal-wealth-price/);
});
