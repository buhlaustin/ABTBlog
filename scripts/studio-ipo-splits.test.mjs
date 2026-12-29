import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  capTable,
  previewIPO,
  previewStockSplit,
  currentEquityValuation,
} from "../work/studio-empire/ownership.js";
import { capTableAndStartupPanel } from "../work/studio-empire/phase4c-ui.js";
import { money } from "../work/studio-empire/currency.js";
import {
  evaluateFinancingEligibility,
  evaluateFinancingOdds,
  financingRaisedDisplay,
  computeLifecycleProfile,
} from "../work/studio-empire/startup-finance.js";
import { grantEquityShares } from "../work/studio-empire/ownership.js";
import { setBenefitPolicy } from "../work/studio-empire/corporate-life.js";

function publicStudio(seed = 58441) {
  let s = create(
    { studio: "Northline Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    seed,
  );
  s.cash = 6_400_000;
  s = command(s, "launchIPO", { ticker: "NLX", floatPct: 15 });
  return s;
}

function holderPcts(s) {
  const ct = capTable(s);
  return ct.rows.map((r) => ({ id: r.id, name: r.name, category: r.category, pct: r.shares / ct.totalShares, shares: r.shares }));
}

function assertPctsUnchanged(before, after, label) {
  assert.equal(after.length, before.length, label + " holder count");
  for (const row of before) {
    const next = after.find((h) => h.id === row.id);
    assert.ok(next, label + " lost holder " + row.name);
    assert.ok(next.shares > 0, label + " dropped " + row.name + " to zero");
    assert.ok(Math.abs(next.pct - row.pct) < 1e-9, label + " changed " + row.name + " ownership");
  }
}

test("forward and reverse splits preserve market cap and every holder percentage", () => {
  let s = publicStudio();
  const cash = s.cash;
  const cap = s.ownership.publicCompany.marketCap;
  const floatPct = s.ownership.publicCompany.floatPct;
  const before = holderPcts(s);

  s = command(s, "executeStockSplit", { kind: "forward", factor: 4 });
  assert.equal(s.ownership.publicCompany.marketCap, cap);
  assert.equal(s.cash, cash);
  assert.equal(s.ownership.publicCompany.floatPct, floatPct);
  assertPctsUnchanged(before, holderPcts(s), "4:1");
  assert.ok(s.ownership.splits.length >= 1);
  assert.match(String(s.news[0]?.text || s.news[0] || ""), /split/i);

  s.week += 13;
  const mid = holderPcts(s);
  s = command(s, "executeStockSplit", { kind: "reverse", factor: 2 });
  assert.equal(s.ownership.publicCompany.marketCap, cap);
  assertPctsUnchanged(mid, holderPcts(s), "1:2 reverse");
});

test("share price stays correct after the following weekly tick", () => {
  let s = publicStudio(58442);
  s = command(s, "executeStockSplit", { kind: "forward", factor: 5 });
  const shares = s.ownership.totalShares;
  s = command(s, "advance", { weeks: 1 });
  const expected = Math.round(((s.ownership.publicCompany.marketCap * 1000) / shares) * 100) / 100;
  const actual = Math.round(((s.ownership.publicCompany.marketCap * 1000) / s.ownership.totalShares) * 100) / 100;
  assert.equal(s.ownership.totalShares, shares);
  assert.equal(s.ownership.publicCompany.sharePrice, actual);
  assert.ok(Math.abs(s.ownership.publicCompany.sharePrice - expected) < 0.011);
});

test("split-adjusted IPO price and history never look like a crash or gain", () => {
  let s = publicStudio(58443);
  s = command(s, "advance", { weeks: 4 });
  const ipoBefore = s.ownership.publicCompany.ipoPrice;
  const histBefore = s.ownership.publicCompany.priceHistory.map((p) => p.price);
  const lastBefore = s.ownership.publicCompany.sharePrice;
  const retBefore = (lastBefore - ipoBefore) / ipoBefore;

  s = command(s, "executeStockSplit", { kind: "forward", factor: 10 });
  const ipoAfter = s.ownership.publicCompany.ipoPrice;
  const lastAfter = s.ownership.publicCompany.sharePrice;
  const retAfter = (lastAfter - ipoAfter) / ipoAfter;
  assert.ok(Math.abs(ipoAfter - ipoBefore / 10) < 0.02);
  assert.ok(Math.abs(retAfter - retBefore) < 0.002);
  s.ownership.publicCompany.priceHistory.forEach((p, i) => {
    if (i < histBefore.length) assert.ok(Math.abs(p.price - histBefore[i] / 10) < 0.02);
  });
});

test("employee and executive equity stay consistent through a split", () => {
  let s = publicStudio(58444);
  grantEquityShares(s, { name: "Casey CFO", category: "Executive", targetPct: 1, role: "CFO" });
  s.rules = { ...(s.rules || {}), noInvestorPressure: true };
  try {
    setBenefitPolicy(s, { policyId: "equityIncentives", tierId: "pool_2" });
  } catch {
    // Some studios need Corporate Life enabled; grant a pool row directly if the policy is gated.
    if (!s.ownership.shareholders.some((h) => h.category === "Employee")) {
      s.ownership.shareholders.push({
        id: ++s.ownership.seq,
        name: "Employee Option Pool",
        category: "Employee",
        shares: Math.round(s.ownership.totalShares * 0.02),
        investedAmount: 0,
        round: "Employee Equity Incentive Pool",
        week: s.week,
        dividendsPaid: 0,
      });
      s.ownership.totalShares = s.ownership.shareholders.reduce((n, h) => n + h.shares, 0);
    }
  }
  const before = holderPcts(s);
  const execBefore = before.find((h) => h.category === "Executive");
  const empBefore = before.find((h) => h.category === "Employee");
  assert.ok(execBefore, "executive holder exists");
  s = command(s, "executeStockSplit", { kind: "forward", factor: 3 });
  const after = holderPcts(s);
  assertPctsUnchanged(before, after, "equity grants");
  const execAfter = after.find((h) => h.id === execBefore.id);
  assert.ok(Math.abs(execAfter.shares - execBefore.shares * 3) < 1e-6);
  if (empBefore) {
    const empAfter = after.find((h) => h.id === empBefore.id);
    assert.ok(Math.abs(empAfter.shares - empBefore.shares * 3) < 1e-6);
  }
  if (s.ownership.rounds[0]?.sharesIssued) {
    assert.ok(s.ownership.rounds[0].sharesIssued > 0);
  }
});

test("blank IPO target lists at the current price with no split", () => {
  let s = create(
    { studio: "Blank Target Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58453,
  );
  s.cash = 6_400_000;
  const blank = previewIPO(s, { ticker: "BLK", floatPct: 15 });
  const cleared = previewIPO(s, { ticker: "BLK", floatPct: 15, targetPriceLow: "", targetPriceHigh: "" });
  assert.equal(blank.splitRatio, 1);
  assert.equal(cleared.splitRatio, 1);
  assert.equal(blank.offerPrice, blank.naturalPrice);
  assert.match(blank.splitLabel, /No split before listing/);
  const launched = command(s, "launchIPO", { ticker: "BLK", floatPct: 15, targetPriceLow: "", targetPriceHigh: "" });
  assert.equal(launched.ownership.publicCompany.sharePrice, blank.naturalPrice);
  assert.equal(launched.ownership.totalShares, blank.totalSharesAfter);
  assert.equal((launched.ownership.splits || []).filter((sp) => sp.kind === "pre-ipo").length, 0);
});

test("IPO preview matches launch results", () => {
  let s = create(
    { studio: "Preview Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58445,
  );
  s.cash = 6_400_000;
  const d = { ticker: "PRV", floatPct: 15, targetPriceLow: 18, targetPriceHigh: 28 };
  const preview = previewIPO(s, d);
  s = command(s, "launchIPO", d);
  const ct = capTable(s);
  assert.equal(s.ownership.publicCompany.sharePrice, preview.offerPrice);
  assert.equal(s.ownership.publicCompany.marketCap, preview.postCap);
  assert.equal(s.ownership.publicCompany.ipoNetProceeds, preview.netProceeds);
  assert.ok(Math.abs((ct.byCategory.PublicFloat || 0) - preview.floatPct) < 0.05);
  assert.ok(Math.abs(ct.founderPct - preview.founderPctAfter) < 0.05);
  assert.equal(ct.totalShares, preview.totalSharesAfter);
});

test("same IPO at several target prices keeps value, proceeds, and ownership", () => {
  const base = create(
    { studio: "Range Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58446,
  );
  base.cash = 6_400_000;
  const targets = [
    { targetPriceLow: 12, targetPriceHigh: 16 },
    { targetPriceLow: 22, targetPriceHigh: 26 },
    { targetPriceLow: 40, targetPriceHigh: 48 },
    {},
  ];
  const results = targets.map((extra) => {
    const s = structuredClone(base);
    const d = { ticker: "RNG", floatPct: 15, ...extra };
    const preview = previewIPO(s, d);
    const launched = command(s, "launchIPO", d);
    const ct = capTable(launched);
    return { preview, launched, ct };
  });
  const ref = results[0];
  for (const row of results) {
    assert.equal(row.preview.preMoney, ref.preview.preMoney);
    assert.equal(row.preview.grossProceeds, ref.preview.grossProceeds);
    assert.equal(row.preview.underwritingFee, ref.preview.underwritingFee);
    assert.equal(row.preview.netProceeds, ref.preview.netProceeds);
    assert.equal(row.preview.postCap, ref.preview.postCap);
    assert.equal(row.launched.ownership.publicCompany.marketCap, ref.launched.ownership.publicCompany.marketCap);
    assert.ok(Math.abs(row.ct.founderPct - ref.ct.founderPct) < 0.05);
    assert.ok(Math.abs((row.ct.byCategory.PublicFloat || 0) - (ref.ct.byCategory.PublicFloat || 0)) < 0.05);
    const founder = row.ct.rows.find((r) => r.category === "Founder");
    const refFounder = ref.ct.rows.find((r) => r.category === "Founder");
    assert.ok(Math.abs(founder.impliedValue - refFounder.impliedValue) / Math.max(1, refFounder.impliedValue) < 0.002);
    for (const h of ref.preview.holdersBefore) {
      const other = row.preview.holdersBefore.find((x) => x.id === h.id);
      assert.ok(Math.abs(other.pct - h.pct) < 1e-9);
    }
  }
  assert.equal(results[3].preview.splitRatio, 1);
  assert.notEqual(results[0].launched.ownership.totalShares, results[3].launched.ownership.totalShares);
  assert.ok(results[0].preview.offerPrice < results[3].preview.naturalPrice);
  assert.match(results[0].preview.splitLabel, /split before listing/);
  for (const row of results) {
    const ratio = row.preview.splitRatio;
    if (ratio === 1) continue;
    if (ratio > 1) assert.equal(ratio, Math.round(ratio), "forward pre-IPO split must be a whole-number ratio");
    else assert.equal(1 / ratio, Math.round(1 / ratio), "reverse pre-IPO split must be a whole-number ratio");
    assert.doesNotMatch(row.preview.splitLabel, /\d+\.\d+:/);
  }
});

test("pre-IPO split picks the whole-number ratio closest to the target range", () => {
  const s = create(
    { studio: "Whole Ratio Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58454,
  );
  s.cash = 6_400_000;
  const preview = previewIPO(s, { ticker: "WHL", floatPct: 15, targetPriceLow: 18, targetPriceHigh: 28 });
  assert.ok(preview.splitRatio > 1);
  assert.equal(preview.splitRatio, Math.round(preview.splitRatio));
  assert.ok(preview.offerPrice > 0);
  const target = 23;
  const chosenDist = Math.abs(preview.offerPrice - target);
  for (const n of [preview.splitRatio - 1, preview.splitRatio + 1]) {
    if (n < 1) continue;
    const neighbor = previewIPO(s, {
      ticker: "WHL",
      floatPct: 15,
      targetPriceLow: preview.naturalPrice / n,
      targetPriceHigh: preview.naturalPrice / n,
    });
    // Force a neighboring whole-number split by asking for the price that ratio would naturally seek.
    if (neighbor.splitRatio === n) {
      const neighborInRange = neighbor.offerPrice >= 18 && neighbor.offerPrice <= 28;
      const chosenInRange = preview.offerPrice >= 18 && preview.offerPrice <= 28;
      if (chosenInRange) assert.ok(neighborInRange || chosenDist <= Math.abs(neighbor.offerPrice - target) + 0.02);
      else assert.ok(chosenDist <= Math.abs(neighbor.offerPrice - target) + 0.02);
    }
  }
});

test("private equity is rejected once public while follow-on and debt still work", () => {
  let s = publicStudio(58447);
  const blocked = [
    "inst_strategic_cofinance",
    "slate_equity_co_investor",
    "vc_series_c",
    "pe_growth_recap",
    "inst_growth_mezzanine",
    "accelerator_yc",
  ];
  for (const id of blocked) {
    const ev = evaluateFinancingEligibility(s, id);
    assert.equal(ev.eligible, false, id + " must be blocked when public");
    assert.throws(() => command(s, "applyForFinancing", { pathId: id }), /public markets/i);
  }
  assert.throws(
    () => command(s, "raiseFundingRound", { roundType: "pe", investorName: "Private Co", equityPct: 10 }),
    /public markets/i,
  );
  assert.throws(
    () => command(s, "raiseInvestment", { roundId: "vc" }),
    /public markets/i,
  );

  const follow = evaluateFinancingEligibility(s, "inst_public_follow_on");
  assert.equal(follow.eligible, true);
  s.rules = { ...(s.rules || {}), accept: true };
  const cashBeforeFollow = s.cash;
  s = command(s, "applyForFinancing", { pathId: "inst_public_follow_on" });
  assert.ok(s.cash > cashBeforeFollow);

  const bonds = evaluateFinancingEligibility(s, "inst_corporate_bonds");
  assert.equal(bonds.eligible, true);
  const cashBeforeBond = s.cash;
  s = command(s, "applyForFinancing", { pathId: "inst_corporate_bonds" });
  assert.ok(s.cash > cashBeforeBond);

  const credit = evaluateFinancingEligibility(s, "inst_revolving_credit");
  assert.equal(credit.eligible, true);
});

test("private studios keep Strategic Co-Financing pricing and access", () => {
  const s = create(
    { studio: "Private Conglomerate", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58448,
  );
  const ev = evaluateFinancingOdds(s, "inst_strategic_cofinance");
  assert.equal(ev.eligible, true);
  assert.equal(ev.equityPct, 10);
  assert.ok(ev.amount <= 15_000_000);
  const raised = financingRaisedDisplay(s);
  assert.equal(raised.ipo, 0);
});

test("IPO counts as one external round for new listings and backfilled saves", () => {
  let s = create(
    { studio: "Round Count Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58455,
  );
  s.cash = 6_400_000;
  const before = computeLifecycleProfile(s).factors.priorFunding.roundsCount;
  s = command(s, "launchIPO", { ticker: "RND", floatPct: 15 });
  const after = computeLifecycleProfile(s).factors.priorFunding.roundsCount;
  assert.equal(after, before + 1, "a new IPO must add exactly one external round");
  assert.equal(s.startup.fundingHistory.filter((h) => h.pathId === "ipo").length, 1);

  const legacy = structuredClone(s);
  legacy.startup.fundingHistory = legacy.startup.fundingHistory.filter((h) => h.pathId !== "ipo");
  const loaded = migrate(legacy);
  assert.equal(loaded.startup.fundingHistory.filter((h) => h.pathId === "ipo").length, 1);
  assert.equal(
    computeLifecycleProfile(loaded).factors.priorFunding.roundsCount,
    after,
    "backfilled IPO history must still count as one round",
  );
});

test("IPO proceeds appear in capital raised without changing maturity inputs", () => {
  let s = publicStudio(58449);
  const profile = computeLifecycleProfile(s);
  const raised = financingRaisedDisplay(s);
  assert.ok(s.ownership.publicCompany.ipoNetProceeds > 0);
  assert.ok(raised.ipo === s.ownership.publicCompany.ipoNetProceeds);
  assert.ok(raised.dilutive >= raised.ipo);
  assert.ok(raised.total >= raised.ipo);
  assert.equal(
    profile.factors.priorFunding.totalRaised,
    (s.startup.totalRaisedDilutive || 0) +
      (s.startup.totalRaisedNonDilutive || 0) +
      (s.ownership.rounds || []).reduce((n, r) => n + (r.amount || 0), 0) +
      (s.ownership.bonds || []).filter((b) => b.status === "Active").reduce((n, b) => n + (b.remainingPrincipal || 0), 0),
  );
});

test("loading an old public save does not split shares", () => {
  let s = publicStudio(58450);
  const shares = s.ownership.totalShares;
  const price = s.ownership.publicCompany.sharePrice;
  const holders = s.ownership.shareholders.map((h) => h.shares);
  delete s.ownership.splits;
  delete s.ownership.publicCompany.lastSplitWeek;
  delete s.ownership.publicCompany.ipoNetProceeds;
  const loaded = migrate(structuredClone(s));
  assert.equal(loaded.ownership.publicCompany.isPublic, true);
  assert.equal(loaded.ownership.totalShares, shares);
  assert.equal(loaded.ownership.publicCompany.sharePrice, price);
  assert.deepEqual(
    loaded.ownership.shareholders.map((h) => h.shares),
    holders,
  );
  assert.ok(Array.isArray(loaded.ownership.splits));
  assert.ok(loaded.ownership.publicCompany.ipoNetProceeds > 0);
});

test("split cooldown blocks spam", () => {
  let s = publicStudio(58451);
  s = command(s, "executeStockSplit", { kind: "forward", factor: 2 });
  assert.throws(() => command(s, "executeStockSplit", { kind: "forward", factor: 2 }), /13 weeks/);
  const preview = previewStockSplit(s, { kind: "forward", factor: 2 });
  assert.ok(preview.cooldownLeft > 0);
});

test("IPO planner leaves the target range blank by default", () => {
  const s = create(
    { studio: "Planner Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58456,
  );
  s.cash = 6_400_000;
  const esc = (x) => String(x ?? "");
  const html = capTableAndStartupPanel(
    s,
    {
      panel: (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>",
      stats: (items) => items.map(([a, b]) => a + ":" + b).join("|"),
      table: () => "",
      btn: () => "",
      form: () => "",
      field: (label, key, value = "") => `<label>${label}<input required name="${key}" value="${esc(value)}"></label>`,
      select: () => "",
      esc,
      money,
    },
    { capTableTab: "ipo", ipoTargetLow: "", ipoTargetHigh: "" },
  );
  assert.match(html, /name="targetPriceLow" value=""/);
  assert.match(html, /name="targetPriceHigh" value=""/);
  assert.match(html, /Leave the target range blank to list at the current price with no split/);
  assert.match(html, /No split before listing/);
  assert.doesNotMatch(html, /name="targetPriceLow"[^>]*required/);
});

test("sandbox noPublicMarkets still blocks IPO and splits", () => {
  let s = create(
    {
      studio: "Closed Market",
      producer: "Austin",
      year: 2026,
      level: 1,
      startPreset: "conglomerate",
      mode: "Sandbox",
    },
    58452,
  );
  s.rules = { ...(s.rules || {}), noPublicMarkets: true };
  s.cash = 6_400_000;
  assert.throws(() => command(s, "launchIPO", { ticker: "NOP", floatPct: 15 }), /disabled in Sandbox/i);
});
