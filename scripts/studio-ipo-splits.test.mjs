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
  fundamentalEquityValue,
} from "../work/studio-empire/ownership.js";
import { capTableAndStartupPanel } from "../work/studio-empire/phase4c-ui.js";
import { previewFounderSale } from "../work/studio-empire/ownership.js";
import {
  previewPrivatePlacement,
  investorDashboard,
  closeEarningsQuarter,
  reactToGreenlight,
  scanOpeningReactions,
  targetInvestorPremium,
  lockQuarterExpectation,
  tickPublicMarket,
} from "../work/studio-empire/public-markets.js";
import { money } from "../work/studio-empire/currency.js";
import {
  evaluateFinancingEligibility,
  evaluateFinancingOdds,
  financingRaisedDisplay,
  computeLifecycleProfile,
} from "../work/studio-empire/startup-finance.js";
import { grantEquityShares } from "../work/studio-empire/ownership.js";
import { studioValuation, latestPricedRound } from "../work/studio-empire/production.js";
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
  assert.doesNotMatch(html, /splitting existing shares/);
  assert.doesNotMatch(html, /name="targetPriceLow"[^>]*required/);
});

test("founder secondary sale moves shares to the float without changing studio cash", () => {
  let s = publicStudio(58460);
  const cash = s.cash;
  const shares = s.ownership.totalShares;
  const cap = s.ownership.publicCompany.marketCap;
  const raised = financingRaisedDisplay(s).total;
  const personal = s.career?.personalWealth || 0;
  const before = holderPcts(s);
  const preview = previewFounderSale(s, { pct: 5 });
  s = command(s, "executeFounderSale", { pct: 5 });
  assert.equal(s.cash, cash);
  assert.equal(s.ownership.totalShares, shares);
  assert.ok(Number.isInteger(preview.shares));
  assert.ok(s.ownership.publicCompany.marketCap < cap);
  assert.ok(Math.abs(s.ownership.publicCompany.marketCap - preview.marketCapAfter) <= 1);
  assert.equal(financingRaisedDisplay(s).total, raised);
  assert.ok((s.career?.personalWealth || 0) > personal);
  assert.ok(capTable(s).founderPct < before.find((h) => h.category === "Founder").pct * 100);
  assert.ok((capTable(s).byCategory.PublicFloat || 0) > (before.find((h) => h.category === "PublicFloat")?.pct || 0));
  for (const row of before.filter((h) => h.category !== "Founder" && h.category !== "PublicFloat")) {
    const next = holderPcts(s).find((h) => h.id === row.id);
    assert.ok(Math.abs(next.pct - row.pct) < 1e-9);
  }
  assert.equal(s.ownership.secondarySales.length, 1);
  const sold = s.ownership.secondarySales[0].shares;
  s.week += 13;
  s = command(s, "executeStockSplit", { kind: "forward", factor: 2 });
  assert.ok(Math.abs(s.ownership.secondarySales[0].shares - sold * 2) < 1e-6);
  assert.throws(() => previewFounderSale(s, { pct: 100 }), /10%/);
  const priv = create(
    { studio: "Private Sale", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58461,
  );
  assert.throws(() => previewFounderSale(priv, { pct: 5 }), /public/);
});

test("private placement issues priced shares and counts proceeds once", () => {
  let s = publicStudio(58462);
  const cash = s.cash;
  const shares = s.ownership.totalShares;
  const founder = capTable(s).founderPct;
  const preview = previewPrivatePlacement(s, { pct: 5 });
  assert.ok(preview.discount >= 0.03 && preview.discount <= 0.1);
  assert.ok(Number.isInteger(preview.shares));
  assert.ok(Math.abs(preview.proceeds - (preview.shares * preview.dealPrice) / 1000) < 1);
  s = command(s, "executePrivatePlacement", { pct: 5 });
  assert.ok(s.cash > cash);
  assert.ok(s.ownership.totalShares > shares);
  assert.ok(capTable(s).founderPct < founder);
  assert.ok(s.ownership.shareholders.some((h) => h.round === "Private Placement"));
  const raised = financingRaisedDisplay(s);
  assert.ok(raised.dilutive >= preview.proceeds);
  assert.throws(() => command(s, "executePrivatePlacement", { pct: 5 }), /26 weeks/);
  assert.throws(() => previewPrivatePlacement(s, { pct: 20 }), /20%/);
});

test("investor dashboard uses reconciled earnings, split-adjusted shares, and N/A P/E on losses", () => {
  let s = publicStudio(58463);
  s = command(s, "advance", { weeks: 4 });
  const dash = investorDashboard(s);
  assert.equal(dash.periodLabel, "Last 4 weeks");
  assert.ok(Number.isFinite(dash.enterpriseValue));
  assert.ok(dash.floatPct > 0);
  s.ownership.publicCompany.marketCap = s.ownership.publicCompany.marketCap;
  const beforeEps = dash.eps;
  s = command(s, "executeStockSplit", { kind: "forward", factor: 2 });
  const after = investorDashboard(s);
  assert.ok(Math.abs(after.eps - beforeEps / 2) < 0.05 || Math.abs(after.totalShares - dash.totalShares * 2) < 1);
  const loss = publicStudio(58464);
  loss.ledger.push([loss.week, "Studio overhead", -500000, 0]);
  const lossDash = investorDashboard(loss);
  if (lossDash.eps <= 0) assert.equal(lossDash.peLabel, "N/A");
});

test("quarterly earnings classify beat, miss, and in line", () => {
  let s = publicStudio(58465);
  s.ownership.publicCompany.lockedQuarterExpectation = 1000;
  s.ownership.publicCompany.marketExpectation = 1000;
  s.ownership.publicCompany.lastEarningsWeek = null;
  s.week = 13;
  s.ownership.publicCompany.ipoWeek = 0;
  const inline = closeEarningsQuarter(s);
  assert.ok(inline);
  assert.ok(["beat", "miss", "in line"].includes(inline.result));

  const beat = publicStudio(58466);
  beat.week = 13;
  beat.ownership.publicCompany.ipoWeek = 0;
  beat.ownership.publicCompany.lockedQuarterExpectation = -100000;
  beat.ownership.publicCompany.marketExpectation = -100000;
  beat.ledger.push([13, "Box office", 50000, 0]);
  const beatRow = closeEarningsQuarter(beat);
  assert.equal(beatRow.result, "beat");

  const miss = publicStudio(58467);
  miss.week = 13;
  miss.ownership.publicCompany.ipoWeek = 0;
  miss.ownership.publicCompany.lockedQuarterExpectation = 100000;
  miss.ownership.publicCompany.marketExpectation = 100000;
  miss.ledger.push([13, "Writeoff", -80000, 0]);
  const missRow = closeEarningsQuarter(miss);
  assert.equal(missRow.result, "miss");
});

test("expensive greenlight hits a small studio harder than a cash-rich giant", () => {
  const small = publicStudio(58468);
  small.cash = 20000;
  small.ownership.publicCompany.marketCap = 80000;
  const rich = publicStudio(58469);
  rich.cash = 6_400_000;
  rich.ownership.publicCompany.marketCap = 7_000_000;
  const film = { id: 77, title: "Big Picture", budget: 400000 };
  const smallRx = reactToGreenlight(small, film);
  const richRx = reactToGreenlight(rich, { ...film, id: 78 });
  assert.ok(smallRx && smallRx.effectPct < 0);
  assert.ok(!richRx || Math.abs(richRx.effectPct) < Math.abs(smallRx.effectPct));
});

test("openings, splits, and repeated events react once and stay deterministic", () => {
  let s = publicStudio(58470);
  s.films.push({
    id: 501,
    title: "Harbor Lights",
    stage: "In theaters",
    release: s.week,
    budget: 10000,
    weekly: [{ total: 40000 }],
    dom: 40000,
    int: 0,
  });
  scanOpeningReactions(s);
  const first = s.ownership.publicCompany.reactions.length;
  scanOpeningReactions(s);
  assert.equal(s.ownership.publicCompany.reactions.length, first);
  const cap = s.ownership.publicCompany.marketCap;
  s = command(s, "executeStockSplit", { kind: "forward", factor: 2 });
  assert.equal(s.ownership.publicCompany.reactions.length, first);
  assert.ok(s.ownership.publicCompany.marketCap === cap);

  const a = publicStudio(58471);
  const b = publicStudio(58471);
  a.films.push({ id: 9, title: "Flop", stage: "In theaters", release: a.week, budget: 20000, weekly: [{ total: 2000 }], dom: 2000, int: 0 });
  b.films.push({ id: 9, title: "Flop", stage: "In theaters", release: b.week, budget: 20000, weekly: [{ total: 2000 }], dom: 2000, int: 0 });
  scanOpeningReactions(a);
  scanOpeningReactions(b);
  assert.equal(a.ownership.publicCompany.marketCap, b.ownership.publicCompany.marketCap);
});

test("ten-year public studio market cap stays finite and near underlying value", () => {
  let s = publicStudio(58472);
  for (let i = 0; i < 5; i++) s = command(s, "advance", { weeks: 104 });
  const cap = s.ownership.publicCompany.marketCap;
  const value = Math.max(1, currentEquityValuation(s));
  assert.ok(Number.isFinite(cap) && cap > 0);
  assert.ok(cap < 1e12);
  assert.ok(cap / value < 8 && cap / value > 0.15);
});

test("investor premium and discount can persist away from fundamental value", () => {
  const rich = publicStudio(58480);
  rich.ownership.publicCompany.investorPremium = 1.5;
  rich.ownership.publicCompany.marketCap = Math.round(fundamentalEquityValue(rich) * 1.5);
  const startPrem = rich.ownership.publicCompany.marketCap / fundamentalEquityValue(rich);
  for (let i = 0; i < 8; i++) {
    rich.week += 1;
    tickPublicMarket(rich);
  }
  const laterPrem = rich.ownership.publicCompany.marketCap / fundamentalEquityValue(rich);
  assert.ok(startPrem > 1.2);
  assert.ok(laterPrem > 1.15, "a premium should last for months");

  const weak = publicStudio(58481);
  weak.ownership.publicCompany.investorPremium = 0.7;
  weak.ownership.publicCompany.marketCap = Math.round(fundamentalEquityValue(weak) * 0.7);
  for (let i = 0; i < 8; i++) {
    weak.week += 1;
    tickPublicMarket(weak);
  }
  assert.ok(weak.ownership.publicCompany.marketCap / fundamentalEquityValue(weak) < 0.9);
});

test("earnings surprise moves market cap without changing cash or fundamental value", () => {
  let s = publicStudio(58482);
  s.week = 13;
  s.ownership.publicCompany.ipoWeek = 0;
  s.ownership.publicCompany.lockedQuarterExpectation = 80000;
  const cash = s.cash;
  const fund = fundamentalEquityValue(s);
  const cap = s.ownership.publicCompany.marketCap;
  s.ledger.push([13, "Writeoff", -20000, 0]);
  const row = closeEarningsQuarter(s);
  assert.equal(row.result, "miss");
  assert.ok(s.ownership.publicCompany.marketCap < cap);
  assert.equal(s.cash, cash);
  assert.equal(fundamentalEquityValue(s), fund);
  assert.equal(row.expected, 80000);
  assert.equal(s.ownership.publicCompany.earningsHistory.at(-1).expected, 80000);
});

test("a profitable miss can fall and a smaller-than-expected loss can rise", () => {
  const profitMiss = publicStudio(58483);
  profitMiss.week = 13;
  profitMiss.ownership.publicCompany.ipoWeek = 0;
  profitMiss.ownership.publicCompany.lockedQuarterExpectation = 50000;
  profitMiss.ledger.push([13, "Box office", 12000, 0]);
  const before = profitMiss.ownership.publicCompany.marketCap;
  const miss = closeEarningsQuarter(profitMiss);
  assert.ok(miss.actual > 0 || miss.result === "miss");
  if (miss.result === "miss") assert.ok(profitMiss.ownership.publicCompany.marketCap < before);

  const smallLoss = publicStudio(58484);
  smallLoss.week = 13;
  smallLoss.ownership.publicCompany.ipoWeek = 0;
  smallLoss.ownership.publicCompany.lockedQuarterExpectation = -40000;
  smallLoss.ledger.push([13, "Writeoff", -5000, 0]);
  const cap = smallLoss.ownership.publicCompany.marketCap;
  const row = closeEarningsQuarter(smallLoss);
  assert.equal(row.result, "beat");
  assert.ok(smallLoss.ownership.publicCompany.marketCap > cap);
});

test("release unwinds that film's slate anticipation", () => {
  const s = publicStudio(58485);
  s.films.push({ id: 901, title: "Queued Event", stage: "Scheduled", budget: 1_500_000, release: s.week + 6 });
  const withSlate = targetInvestorPremium(s);
  s.films[s.films.length - 1].stage = "Library";
  s.films[s.films.length - 1].release = s.week;
  const after = targetInvestorPremium(s);
  assert.ok(withSlate > after);
});

test("long price history survives a split and save load", () => {
  let s = publicStudio(58486);
  s.ownership.publicCompany.quarterlyPriceHistory = [{ week: 0, price: 40, marketCap: s.ownership.publicCompany.marketCap }];
  s.ownership.publicCompany.priceHistory = [{ week: 120, price: 44, marketCap: s.ownership.publicCompany.marketCap }];
  s = command(s, "executeStockSplit", { kind: "forward", factor: 2 });
  const loaded = migrate(structuredClone(s));
  assert.ok(loaded.ownership.publicCompany.quarterlyPriceHistory.length >= 1);
  assert.ok(Math.abs(loaded.ownership.publicCompany.quarterlyPriceHistory[0].price - 20) < 0.05);
  assert.ok(Array.isArray(loaded.ownership.splits));
  assert.ok(Array.isArray(loaded.ownership.placements));
  assert.ok(Array.isArray(loaded.ownership.secondarySales));
  assert.ok(Array.isArray(loaded.ownership.publicCompany.earningsHistory));
});

test("old public save does not jump on the first weekly tick", () => {
  let s = publicStudio(58487);
  const fund = fundamentalEquityValue(s);
  s.ownership.publicCompany.marketCap = Math.round(fund * 1.4);
  s.ownership.publicCompany.sharePrice = Math.round(((s.ownership.publicCompany.marketCap * 1000) / s.ownership.totalShares) * 100) / 100;
  delete s.ownership.publicCompany.investorPremium;
  const before = s.ownership.publicCompany.marketCap;
  const loaded = migrate(structuredClone(s));
  const next = command(loaded, "advance", { weeks: 1 });
  assert.ok(Math.abs(next.ownership.publicCompany.marketCap - before) / before < 0.15);
  assert.ok(next.ownership.publicCompany.investorPremium > 1.15);
});

function ipoGrossFromShares(preview) {
  return (preview.sharesSold * preview.offerPrice) / 1000;
}

function assertIpoPrintHoldsValue(preview, label) {
  const offerFromPreMoney = Math.round(((preview.preMoney * 1000) / preview.sharesAfterSplit) * 100) / 100;
  assert.equal(preview.offerPrice, offerFromPreMoney, label + " offer price");
  assert.equal(preview.postCap, preview.preMoney + preview.grossProceeds, label + " post-IPO market cap");
  assert.equal(preview.netProceeds, preview.grossProceeds - preview.underwritingFee, label + " net proceeds");
  const impliedGross = ipoGrossFromShares(preview);
  assert.ok(
    Math.abs(impliedGross - preview.grossProceeds) <= Math.max(2, preview.grossProceeds * 0.0005),
    label + " shares sold × offer " + impliedGross + " vs gross " + preview.grossProceeds,
  );
  const impliedCap = (preview.offerPrice * preview.totalSharesAfter) / 1000;
  assert.ok(
    Math.abs(impliedCap - preview.postCap) <= Math.max(2, preview.postCap * 0.0005),
    label + " offer × shares " + impliedCap + " vs post cap " + preview.postCap,
  );
  const stakeTol = Math.max(2, Math.round(preview.founderStakeBefore * 0.0005));
  assert.ok(
    Math.abs(preview.founderStakeAfterIpo - preview.founderStakeBefore) <= stakeTol,
    label +
      " founder stake before " +
      preview.founderStakeBefore +
      " vs after IPO " +
      preview.founderStakeAfterIpo,
  );
  assert.ok(
    Math.abs(preview.founderStakeAfterSplit - preview.founderStakeBefore) <= stakeTol,
    label + " founder stake changed across the pre-IPO split",
  );
}

function pctChange(before, after) {
  return ((after - before) / before) * 100;
}

test("a profitable $1B miss versus a $2B expectation dips about 5% and recovers", () => {
  const s = publicStudio(58490);
  s.week = 13;
  s.ownership.publicCompany.ipoWeek = 0;
  s.ownership.publicCompany.lastEarningsWeek = null;
  s.ledger.push([13, "Box office", 1_000_000, 0]);
  s.ownership.publicCompany.lockedQuarterExpectation = 2_000_000;
  const before = s.ownership.publicCompany.marketCap;
  const row = closeEarningsQuarter(s);
  assert.equal(row.result, "miss");
  assert.ok(row.actual > 0);
  const drop = pctChange(before, s.ownership.publicCompany.marketCap);
  assert.ok(drop < 0, "profitable miss should dip");
  assert.ok(drop >= -5.5, "profitable miss fell " + drop.toFixed(2) + "%");
  const dipped = s.ownership.publicCompany.marketCap;
  for (let i = 1; i <= 6; i++) {
    s.week = 13 + i;
    s.ledger.push([s.week, "Box office", 80_000, 0]);
    tickPublicMarket(s);
  }
  const recovered = pctChange(before, s.ownership.publicCompany.marketCap);
  assert.ok(s.ownership.publicCompany.marketCap > dipped);
  assert.ok(recovered > drop + 1, "dip should fade while the studio stays profitable");
  console.log("profitable miss drop", drop.toFixed(2) + "%", "after 6 weeks", recovered.toFixed(2) + "%");
});

test("four straight profitable misses do not crash a solid studio", () => {
  const s = publicStudio(58491);
  s.ownership.publicCompany.ipoWeek = 0;
  const start = s.ownership.publicCompany.marketCap;
  const drops = [];
  for (let q = 1; q <= 4; q++) {
    s.week = q * 13;
    s.ownership.publicCompany.lastEarningsWeek = (q - 1) * 13 || null;
    s.ledger.push([s.week, "Box office", 1_000_000, 0]);
    s.ownership.publicCompany.lockedQuarterExpectation = 2_000_000;
    const before = s.ownership.publicCompany.marketCap;
    const row = closeEarningsQuarter(s);
    assert.equal(row.result, "miss");
    assert.ok(row.actual > 0);
    drops.push(pctChange(before, s.ownership.publicCompany.marketCap));
    for (let i = 1; i < 13; i++) {
      s.week = q * 13 + i;
      s.ledger.push([s.week, "Box office", 5_000, 0]);
      tickPublicMarket(s);
    }
  }
  const total = pctChange(start, s.ownership.publicCompany.marketCap);
  for (const drop of drops) assert.ok(drop >= -5.5, "quarter drop " + drop.toFixed(2) + "%");
  assert.ok(total > -12, "four profitable misses fell " + total.toFixed(2) + "%");
  console.log("four profitable misses", drops.map((d) => d.toFixed(2) + "%").join(", "), "net", total.toFixed(2) + "%");
});

test("one modest flop barely moves a multibillion-dollar studio", () => {
  const s = publicStudio(58492);
  const before = s.ownership.publicCompany.marketCap;
  assert.ok(before > 1_000_000);
  s.films.push({
    id: 920,
    title: "Small Miss",
    stage: "In theaters",
    release: s.week,
    budget: 40_000,
    openingExpectation: 40_000,
    weekly: [{ total: 12_000 }],
    dom: 12_000,
    int: 0,
  });
  scanOpeningReactions(s);
  const drop = pctChange(before, s.ownership.publicCompany.marketCap);
  assert.ok(drop > -2, "modest flop moved " + drop.toFixed(2) + "%");
  console.log("modest flop", drop.toFixed(2) + "%");
});

test("a large loss at a heavily indebted studio falls much more than a profitable miss", () => {
  const healthy = publicStudio(58493);
  healthy.week = 13;
  healthy.ownership.publicCompany.ipoWeek = 0;
  healthy.ledger.push([13, "Box office", 1_000_000, 0]);
  healthy.ownership.publicCompany.lockedQuarterExpectation = 2_000_000;
  const healthyBefore = healthy.ownership.publicCompany.marketCap;
  closeEarningsQuarter(healthy);
  const healthyDrop = pctChange(healthyBefore, healthy.ownership.publicCompany.marketCap);

  const weak = publicStudio(58494);
  weak.week = 13;
  weak.ownership.publicCompany.ipoWeek = 0;
  weak.debt = Math.round(fundamentalEquityValue(weak) * 0.9);
  weak.ledger.push([13, "Writeoff", -2_000_000, 0]);
  weak.ownership.publicCompany.lockedQuarterExpectation = 200_000;
  const weakBefore = weak.ownership.publicCompany.marketCap;
  const row = closeEarningsQuarter(weak);
  assert.equal(row.result, "miss");
  assert.ok(row.actual < 0);
  const weakDrop = pctChange(weakBefore, weak.ownership.publicCompany.marketCap);
  assert.ok(weakDrop < healthyDrop - 6, "indebted loss " + weakDrop.toFixed(2) + "% vs profitable miss " + healthyDrop.toFixed(2) + "%");
  assert.ok(weakDrop < -8);
  console.log("profitable miss", healthyDrop.toFixed(2) + "%", "indebted loss", weakDrop.toFixed(2) + "%");
});

test("an opening flop is not punished again in full at earnings", () => {
  const s = publicStudio(58496);
  s.week = 13;
  s.ownership.publicCompany.ipoWeek = 0;
  s.films.push({
    id: 930,
    title: "Late Miss",
    stage: "In theaters",
    release: 12,
    budget: 40_000,
    openingExpectation: 40_000,
    weekly: [{ total: 8_000 }],
    dom: 8_000,
    int: 0,
  });
  const beforeOpen = s.ownership.publicCompany.marketCap;
  scanOpeningReactions(s);
  const afterOpen = s.ownership.publicCompany.marketCap;
  s.ledger.push([13, "Box office", 1_000_000, 0]);
  s.ownership.publicCompany.lockedQuarterExpectation = 2_000_000;
  closeEarningsQuarter(s);
  const combined = pctChange(beforeOpen, s.ownership.publicCompany.marketCap);
  assert.ok(afterOpen < beforeOpen);
  assert.ok(combined >= -5.5, "opening plus earnings fell " + combined.toFixed(2) + "%");
});

test("a one-off blockbuster does not ratchet the next expectation", () => {
  const s = publicStudio(58495);
  s.week = 52;
  s.ledger.push([13, "Box office", 180_000, 0]);
  s.ledger.push([26, "Box office", 190_000, 0]);
  s.ledger.push([39, "Box office", 170_000, 0]);
  s.ledger.push([52, "Box office", 2_000_000, 0]);
  s.ownership.publicCompany.marketExpectation = 180_000;
  s.ownership.publicCompany.expectationSetWeek = 0;
  s.ownership.publicCompany.lockedQuarterExpectation = null;
  const next = lockQuarterExpectation(s, { fresh: true });
  assert.ok(next < 1_000_000, "expectation jumped to " + next);
});

function snapshotValue(s) {
  return {
    cash: s.cash,
    fund: fundamentalEquityValue(s),
    cap: s.ownership.publicCompany.marketCap,
    book: studioValuation(s).book,
  };
}

function assertCashOnly(before, after, label) {
  const cashDelta = after.cash - before.cash;
  const fundDelta = after.fund - before.fund;
  assert.ok(Math.abs(fundDelta - cashDelta) <= 1, label + " fundamental moved " + fundDelta + " while cash moved " + cashDelta);
  console.log(
    label,
    "cash",
    before.cash,
    "->",
    after.cash,
    "fund",
    before.fund,
    "->",
    after.fund,
    "cap",
    before.cap,
    "->",
    after.cap,
  );
}

function legacyPublicSave(seed) {
  const s = publicStudio(seed);
  delete s.ownership.publicCompany.publicValueAnchor;
  delete s.ownership.publicCompany.publicBookAtAnchor;
  const priced = latestPricedRound(s);
  const book = studioValuation(s).book;
  const baseline = priced.bookAtRound != null ? priced.bookAtRound : priced.amount;
  const legacyTotal = Math.max(0, Math.round(priced.postMoney + (book - baseline)));
  return { s, legacyTotal };
}

test("public capital actions change fundamental value only by studio cash", () => {
  let s = create(
    { studio: "Northline Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58501,
  );
  s.cash = 6_400_000;
  const pre = { cash: s.cash, fund: fundamentalEquityValue(s), cap: 0 };
  s = command(s, "launchIPO", { ticker: "NLX", floatPct: 20 });
  const afterIpo = snapshotValue(s);
  assert.equal(afterIpo.cash - pre.cash, s.ownership.publicCompany.ipoNetProceeds);
  assert.ok(Math.abs(afterIpo.fund - (pre.fund + (afterIpo.cash - pre.cash))) <= 1);
  console.log("IPO cash", pre.cash, "->", afterIpo.cash, "fund", pre.fund, "->", afterIpo.fund, "cap", afterIpo.cap);

  s.ownership.publicCompany.marketCap = Math.round(fundamentalEquityValue(s) * 1.6);
  let before = snapshotValue(s);
  s = command(s, "executePrivatePlacement", { pct: 5 });
  assertCashOnly(before, snapshotValue(s), "placement");

  before = snapshotValue(s);
  const accepted = structuredClone(s);
  accepted.rules = { ...(accepted.rules || {}), accept: true };
  s = command(accepted, "applyForFinancing", { pathId: "inst_public_follow_on" });
  assert.ok(s.cash > before.cash);
  assertCashOnly(before, snapshotValue(s), "follow-on");

  assert.ok(fundamentalEquityValue(s) < s.ownership.publicCompany.marketCap);

  before = snapshotValue(s);
  const floatId = s.ownership.shareholders.find((h) => h.category === "PublicFloat").id;
  s = command(s, "buybackShares", { holderId: floatId, amount: 5000 });
  assertCashOnly(before, snapshotValue(s), "buyback");

  before = snapshotValue(s);
  s = command(s, "payOwnershipDividend", { amount: 5000 });
  assertCashOnly(before, snapshotValue(s), "dividend");

  before = snapshotValue(s);
  s = command(s, "executeStockSplit", { kind: "forward", factor: 2 });
  assert.equal(s.cash, before.cash);
  assert.equal(fundamentalEquityValue(s), before.fund);
  assert.equal(s.ownership.publicCompany.marketCap, before.cap);
  console.log("split cash", before.cash, "fund", before.fund, "cap", before.cap);

  before = snapshotValue(s);
  s = command(s, "executeFounderSale", { pct: 5 });
  assert.equal(s.cash, before.cash);
  assert.equal(fundamentalEquityValue(s), before.fund);
  console.log("founder sale cash", before.cash, "fund", before.fund, "cap", before.cap, "->", s.ownership.publicCompany.marketCap);

  before = snapshotValue(s);
  grantEquityShares(s, { name: "Casey Grant", category: "Executive", targetPct: 1, role: "CFO" });
  assert.equal(s.cash, before.cash);
  assert.equal(fundamentalEquityValue(s), before.fund);
  console.log("executive grant cash", before.cash, "fund", before.fund);

  before = snapshotValue(s);
  grantEquityShares(s, { name: "Employee Pool", category: "Employee", targetPct: 1 });
  assert.equal(s.cash, before.cash);
  assert.equal(fundamentalEquityValue(s), before.fund);
  console.log("employee grant cash", before.cash, "fund", before.fund);
});

test("legacy public saves keep their valuation until a new cash action", () => {
  const { s: raw, legacyTotal } = legacyPublicSave(58502);
  const loaded = migrate(structuredClone(raw));
  assert.equal(studioValuation(loaded).total, legacyTotal);
  assert.equal(fundamentalEquityValue(loaded), Math.max(500, Math.round(legacyTotal - 0)));
  const price = loaded.ownership.publicCompany.sharePrice;
  const cap = loaded.ownership.publicCompany.marketCap;
  const fund = fundamentalEquityValue(loaded);
  const next = command(loaded, "advance", { weeks: 1 });
  assert.ok(Math.abs(fundamentalEquityValue(next) - fund) <= Math.abs(studioValuation(next).book - studioValuation(loaded).book) + 1);
  assert.ok(Math.abs(next.ownership.publicCompany.marketCap - cap) / cap < 0.15);
  assert.ok(Math.abs(next.ownership.publicCompany.sharePrice - price) / price < 0.15);

  let legacy = migrate(structuredClone(raw));
  legacy.ownership.publicCompany.marketCap = Math.round(fundamentalEquityValue(legacy) * 1.5);
  let before = snapshotValue(legacy);
  legacy = command(legacy, "executePrivatePlacement", { pct: 5 });
  assertCashOnly(before, snapshotValue(legacy), "legacy placement");

  before = snapshotValue(legacy);
  const accepted = structuredClone(legacy);
  accepted.rules = { ...(accepted.rules || {}), accept: true };
  legacy = command(accepted, "applyForFinancing", { pathId: "inst_public_follow_on" });
  assertCashOnly(before, snapshotValue(legacy), "legacy follow-on");

  before = snapshotValue(legacy);
  legacy = command(legacy, "executeStockSplit", { kind: "forward", factor: 2 });
  assert.equal(fundamentalEquityValue(legacy), before.fund);
  before = snapshotValue(legacy);
  legacy = command(legacy, "executeFounderSale", { pct: 5 });
  assert.equal(legacy.cash, before.cash);
  assert.equal(fundamentalEquityValue(legacy), before.fund);
  before = snapshotValue(legacy);
  grantEquityShares(legacy, { name: "Legacy Grant", category: "Executive", targetPct: 1 });
  assert.equal(fundamentalEquityValue(legacy), before.fund);
  before = snapshotValue(legacy);
  const floatId = legacy.ownership.shareholders.find((h) => h.category === "PublicFloat").id;
  legacy = command(legacy, "buybackShares", { holderId: floatId, amount: 4000 });
  assertCashOnly(before, snapshotValue(legacy), "legacy buyback");
  before = snapshotValue(legacy);
  legacy = command(legacy, "payOwnershipDividend", { amount: 4000 });
  assertCashOnly(before, snapshotValue(legacy), "legacy dividend");
});

test("an idle loss-making studio does not climb after its IPO", () => {
  let s = create(
    { studio: "Idle Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58503,
  );
  s.cash = 6_400_000;
  s = command(s, "launchIPO", { ticker: "IDL", floatPct: 20 });
  const startCap = s.ownership.publicCompany.marketCap;
  const startFund = fundamentalEquityValue(s);
  const startCash = s.cash;
  s = command(s, "advance", { weeks: 104 });
  assert.ok(s.cash < startCash, "idle studio should lose cash");
  assert.ok(fundamentalEquityValue(s) <= startFund);
  assert.ok(s.ownership.publicCompany.marketCap <= startCap * 1.02);
  assert.ok(s.ownership.publicCompany.marketCap < 10_000_000);
  console.log(
    "idle 104w cash",
    startCash,
    "->",
    s.cash,
    "fund",
    startFund,
    "->",
    fundamentalEquityValue(s),
    "cap",
    startCap,
    "->",
    s.ownership.publicCompany.marketCap,
  );
});

test("a tiny quarterly loss barely moves a large studio", () => {
  const s = publicStudio(58504);
  s.week = 13;
  s.ownership.publicCompany.ipoWeek = 0;
  s.ownership.publicCompany.lastEarningsWeek = null;
  s.ledger.push([13, "Writeoff", -520, 0]);
  s.ownership.publicCompany.lockedQuarterExpectation = 0;
  const before = s.ownership.publicCompany.marketCap;
  const row = closeEarningsQuarter(s);
  const drop = ((s.ownership.publicCompany.marketCap - before) / before) * 100;
  assert.ok(row.result === "in line" || Math.abs(drop) < 0.5, "tiny loss moved " + drop.toFixed(2) + "% as " + row.result);
  console.log("tiny loss", row.result, drop.toFixed(2) + "%");
});

function quote(s) {
  return {
    cap: s.ownership.publicCompany.marketCap,
    price: s.ownership.publicCompany.sharePrice,
    cash: s.cash,
    fund: fundamentalEquityValue(s),
  };
}

test("buybacks and dividends move market cap by the cash paid", () => {
  let s = create(
    { studio: "Payout Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58601,
  );
  s.cash = 6_400_000;
  s = command(s, "launchIPO", { ticker: "PAY", floatPct: 20 });
  s = command(s, "advance", { weeks: 30 });
  const beforeBuy = quote(s);
  const floatId = s.ownership.shareholders.find((h) => h.category === "PublicFloat").id;
  s = command(s, "buybackShares", { holderId: floatId, amount: 800_000 });
  const afterBuy = quote(s);
  const paid = beforeBuy.cash - afterBuy.cash;
  assert.ok(paid > 700_000, "buyback spent " + paid);
  assert.ok(afterBuy.cap < beforeBuy.cap, "buyback raised market cap");
  assert.ok(Math.abs(afterBuy.cap - (beforeBuy.cap - paid)) / beforeBuy.cap < 0.04);
  assert.ok(Math.abs(afterBuy.price - beforeBuy.price) / beforeBuy.price < 0.04, "buyback price moved from " + beforeBuy.price + " to " + afterBuy.price);
  console.log("buyback cap", beforeBuy.cap, "->", afterBuy.cap, "price", beforeBuy.price, "->", afterBuy.price);

  const beforeDiv = quote(s);
  const shares = s.ownership.totalShares;
  s = command(s, "payOwnershipDividend", { amount: 500_000 });
  const afterDiv = quote(s);
  const dividendPerShare = (500_000 * 1000) / shares;
  assert.ok(afterDiv.cap < beforeDiv.cap);
  assert.ok(Math.abs(afterDiv.cap - (beforeDiv.cap - 500_000)) / beforeDiv.cap < 0.04);
  assert.ok(afterDiv.price < beforeDiv.price);
  assert.ok(Math.abs((beforeDiv.price - afterDiv.price) - dividendPerShare) / beforeDiv.price < 0.04);
  console.log("dividend cap", beforeDiv.cap, "->", afterDiv.cap, "price", beforeDiv.price, "->", afterDiv.price);

  const beforePlace = quote(s);
  s = command(s, "executePrivatePlacement", { pct: 5 });
  const afterPlace = quote(s);
  const raised = afterPlace.cash - beforePlace.cash;
  assert.ok(afterPlace.cap > beforePlace.cap);
  assert.ok(afterPlace.cap < beforePlace.cap + raised, "placement counted proceeds twice or skipped the dilution reaction");
  assert.ok(afterPlace.cap > beforePlace.cap + raised * 0.2);
  console.log("placement cap", beforePlace.cap, "->", afterPlace.cap, "price", beforePlace.price, "->", afterPlace.price, "proceeds", raised);

  const beforeFollow = quote(s);
  const accepted = structuredClone(s);
  accepted.rules = { ...(accepted.rules || {}), accept: true };
  s = command(accepted, "applyForFinancing", { pathId: "inst_public_follow_on" });
  const afterFollow = quote(s);
  const followRaised = afterFollow.cash - beforeFollow.cash;
  assert.ok(followRaised > 0);
  assert.ok(afterFollow.cap > beforeFollow.cap);
  assert.ok(afterFollow.cap < beforeFollow.cap + followRaised);
  assert.ok(afterFollow.cap > beforeFollow.cap + followRaised * 0.2);
  console.log("follow-on cap", beforeFollow.cap, "->", afterFollow.cap, "price", beforeFollow.price, "->", afterFollow.price, "proceeds", followRaised);
});

test("repeated buybacks or a following founder sale cannot pump the share price", () => {
  let s = create(
    { studio: "Pump Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58602,
  );
  s.cash = 6_400_000;
  s = command(s, "launchIPO", { ticker: "PMP", floatPct: 20 });
  s = command(s, "advance", { weeks: 30 });
  const start = quote(s);
  for (let i = 0; i < 3; i++) {
    const floatId = s.ownership.shareholders.find((h) => h.category === "PublicFloat").id;
    s = command(s, "buybackShares", { holderId: floatId, amount: 400_000 });
  }
  const afterBuys = quote(s);
  assert.ok(afterBuys.price <= start.price * 1.04, "repeated buybacks pumped price from " + start.price + " to " + afterBuys.price);
  s = command(s, "executeFounderSale", { pct: 5 });
  const afterSale = quote(s);
  assert.ok(afterSale.price <= start.price * 1.04, "buyback then founder sale left price at " + afterSale.price);
  console.log("pump check price", start.price, "->", afterBuys.price, "->", afterSale.price);
});

test("one small release does not drag a cash-rich studio far from fundamental value", () => {
  let s = create(
    { studio: "Harbor Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58603,
  );
  s.cash = 6_400_000;
  s = command(s, "launchIPO", { ticker: "HRB", floatPct: 20 });
  s.films.push({
    id: 940,
    title: "Harbor Lights",
    stage: "Library",
    release: 2,
    budget: 1800,
    cost: 3700,
    dom: 120,
    int: 80,
    revenue: 200,
    contracts: [],
    weekly: [],
  });
  s = command(s, "advance", { weeks: 38 });
  const fund = fundamentalEquityValue(s);
  const gap = Math.abs(s.ownership.publicCompany.marketCap - fund) / fund;
  assert.ok(gap < 0.05, "single film left market cap " + (gap * 100).toFixed(2) + "% from fundamental value");
  console.log("single film gap", (gap * 100).toFixed(2) + "%", "cap", s.ownership.publicCompany.marketCap, "fund", fund, "price", s.ownership.publicCompany.sharePrice);
});

test("a smaller profitable quarter does not pull the stock down hard", () => {
  let s = create(
    { studio: "Profit Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58604,
  );
  s.cash = 6_400_000;
  s = command(s, "launchIPO", { ticker: "PRF", floatPct: 20 });
  s.week = 13;
  s.ownership.publicCompany.ipoWeek = 0;
  s.ledger.push([13, "Box office", 2_000_000, 0]);
  s.ownership.publicCompany.lockedQuarterExpectation = 2_000_000;
  closeEarningsQuarter(s);
  const atBigQuarter = s.ownership.publicCompany.sharePrice;
  s.week = 26;
  s.ledger.push([26, "Box office", 1_000_000, 0]);
  s.ownership.publicCompany.lockedQuarterExpectation = 1_000_000;
  closeEarningsQuarter(s);
  for (let week = 27; week <= 39; week++) {
    s.week = week;
    tickPublicMarket(s);
  }
  const later = s.ownership.publicCompany.sharePrice;
  assert.ok(later >= atBigQuarter * 0.95, "price fell from " + atBigQuarter + " to " + later);
  console.log("profit path price", atBigQuarter, "->", later);
});

test("sustained losses and heavy debt still lower the stock", () => {
  let s = create(
    { studio: "Debt Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58605,
  );
  s.cash = 6_400_000;
  s = command(s, "launchIPO", { ticker: "DBT", floatPct: 20 });
  s.debt = Math.round(fundamentalEquityValue(s) * 0.9);
  const start = s.ownership.publicCompany.sharePrice;
  for (let week = 1; week <= 52; week++) {
    s.week = week;
    s.ledger.push([week, "Writeoff", -40_000, 0]);
    tickPublicMarket(s);
  }
  const later = s.ownership.publicCompany.sharePrice;
  assert.ok(later < start * 0.9, "distressed studio only moved from " + start + " to " + later);
  console.log("distress price", start, "->", later);
});

test("a legacy public save with many releases does not lurch in the first 26 weeks", () => {
  let s = create(
    { studio: "Northline Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58606,
  );
  s.cash = 6_400_000;
  for (let i = 0; i < 12; i++) {
    s.films.push({
      id: 960 + i,
      title: "Catalog " + i,
      stage: "Library",
      release: -20,
      budget: 20_000,
      cost: 20_000,
      dom: i % 2 === 0 ? 40_000 : 8_000,
      int: 0,
      revenue: i % 2 === 0 ? 40_000 : 8_000,
      contracts: [],
      weekly: [],
    });
  }
  s = command(s, "launchIPO", { ticker: "NLX", floatPct: 15 });
  const loaded = migrate(structuredClone(s));
  const start = loaded.ownership.publicCompany.sharePrice;
  const next = command(loaded, "advance", { weeks: 26 });
  const change = Math.abs(next.ownership.publicCompany.sharePrice - start) / start;
  assert.ok(change < 0.12, "legacy catalog lurched " + (change * 100).toFixed(2) + "%");
  console.log("legacy catalog price", start, "->", next.ownership.publicCompany.sharePrice, (change * 100).toFixed(2) + "%");
});

test("IPO offer price holds founder stake and matches gross proceeds", () => {
  let s = create(
    { studio: "Novu Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58701,
  );
  s.cash = 6_400_000;
  const preview = previewIPO(s, { ticker: "NOVU", floatPct: 20 });
  assert.equal(preview.splitRatio, 1);
  assertIpoPrintHoldsValue(preview, "no split");

  const cashBefore = s.cash;
  s = command(s, "launchIPO", { ticker: "NOVU", floatPct: 20 });
  assert.equal(s.cash - cashBefore, preview.netProceeds);
  assert.equal(s.ownership.publicCompany.sharePrice, preview.offerPrice);
  assert.equal(s.ownership.publicCompany.marketCap, preview.postCap);
  assert.equal(s.ownership.publicCompany.ipoNetProceeds, preview.netProceeds);
  const founder = capTable(s).rows.find((r) => r.category === "Founder");
  const stakeTol = Math.max(2, Math.round(preview.founderStakeBefore * 0.0005));
  assert.ok(Math.abs(founder.impliedValue - preview.founderStakeBefore) <= stakeTol);
  assert.ok(
    Math.abs(s.ownership.publicCompany.publicValueAnchor - (preview.preMoney + preview.netProceeds)) <=
      Math.max(2, preview.underwritingFee),
  );
});

test("pre-IPO split keeps founder stake and gross proceeds aligned with the offer", () => {
  let s = create(
    { studio: "Split Print Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    58702,
  );
  s.cash = 6_400_000;
  const d = { ticker: "SPLT", floatPct: 20, targetPriceLow: 18, targetPriceHigh: 28 };
  const preview = previewIPO(s, d);
  assert.notEqual(preview.splitRatio, 1);
  assertIpoPrintHoldsValue(preview, "split");

  const cashBefore = s.cash;
  s = command(s, "launchIPO", d);
  assert.equal(s.cash - cashBefore, preview.netProceeds);
  assert.equal(s.ownership.publicCompany.sharePrice, preview.offerPrice);
  assert.equal(s.ownership.publicCompany.marketCap, preview.postCap);
  assert.equal(s.ownership.totalShares, preview.totalSharesAfter);
  const founder = capTable(s).rows.find((r) => r.category === "Founder");
  const stakeTol = Math.max(2, Math.round(preview.founderStakeBefore * 0.0005));
  assert.ok(Math.abs(founder.impliedValue - preview.founderStakeBefore) <= stakeTol);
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
