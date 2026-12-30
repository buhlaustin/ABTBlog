import { check, news, sum } from "./world.js";
import { money } from "./currency.js";
import {
  initOwnership,
  capTable,
  currentEquityValuation,
  fundamentalEquityValue,
  activeBondPrincipal,
  syncCorporateEquity,
  formatShareCount,
  recordPublicPrice,
} from "./ownership.js";
import { studioValuation } from "./production.js";
import { computeAuthoritativeFinancials } from "./corporate.js";
import { initStartupFinance, selectCommercialPartner, eligibleCommercialPartners } from "./startup-finance.js";
const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));

export const PLACEMENT_COOLDOWN_WEEKS = 26;
export const PLACEMENT_MAX_SHARE_PCT = 19.99;
export const EARNINGS_INTERVAL_WEEKS = 13;
export const PREMIUM_MIN = 0.5;
export const PREMIUM_MAX = 2;
export const PREMIUM_DRIFT = 0.04;
export const MARKET_CATCHUP = 0.18;

function roundPrice(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function initPublicMarkets(s) {
  const o = initOwnership(s);
  const pub = o.publicCompany;
  if (!Array.isArray(pub.earningsHistory)) pub.earningsHistory = [];
  if (!Array.isArray(pub.reactions)) pub.reactions = [];
  if (!Array.isArray(pub.reactedEvents)) pub.reactedEvents = [];
  if (!(pub.sentiment > 0)) pub.sentiment = 1;
  if (pub.lastPlacementWeek === undefined) pub.lastPlacementWeek = null;
  if (!Array.isArray(pub.quarterlyPriceHistory)) pub.quarterlyPriceHistory = [];
  if (!(pub.profitableMissDip > 0)) pub.profitableMissDip = 0;
  if (pub.isPublic) ensureInvestorPremium(s);
  if (pub.isPublic && pub.lockedQuarterExpectation == null) {
    lockQuarterExpectation(s, { fresh: true });
  }
  return pub;
}

export function ensureInvestorPremium(s) {
  const pub = s.ownership?.publicCompany;
  if (!pub?.isPublic) return 1;
  const fund = Math.max(1, fundamentalEquityValue(s));
  if (!(pub.investorPremium > 0)) {
    const observed = (pub.marketCap || fund) / fund;
    pub.investorPremium = clampNum(observed, PREMIUM_MIN, PREMIUM_MAX);
  }
  pub.investorPremium = clampNum(pub.investorPremium, PREMIUM_MIN, PREMIUM_MAX);
  return pub.investorPremium;
}

function unreleasedSlate(s) {
  const week = s.week || 0;
  return (s.films || []).filter(
    (f) =>
      f &&
      f.stage !== "Cancelled" &&
      f.stage !== "Library" &&
      (f.release == null || f.release > week),
  );
}

export function targetInvestorPremium(s) {
  const fund = Math.max(1, fundamentalEquityValue(s));
  const slate = sum(unreleasedSlate(s), (f) => Math.max(0, f.budget || f.cost || 0));
  const franchise = sum(s.brands || [], (b) => Math.max(0, b.heat || b.momentum || 0));
  const released = (s.films || []).filter((f) => f.stage === "Library" || f.stage === "In theaters");
  const hits = released.filter((f) => (f.dom || 0) + (f.int || 0) > (f.budget || f.cost || 1)).length;
  const track = released.length ? hits / released.length : 0.45;
  const trackWeight = released.length / (released.length + 8);
  const week = s.week || 0;
  const trailing = periodEarnings(s, week - 52, week);
  const priorYear = periodEarnings(s, week - 104, week - 52);
  let growthTerm = 0;
  if (week >= 104 && priorYear.revenue > 0) {
    const growth = (trailing.revenue - priorYear.revenue) / priorYear.revenue;
    const material = clampNum(trailing.revenue / fund, 0, 1);
    growthTerm = clampNum(growth, -0.2, 0.25) * material;
  }
  const profit = trailing.earnings / fund;
  const debt = ((s.debt || 0) + activeBondPrincipal(s)) / fund;
  const premium =
    1 +
    clampNum(slate / fund, 0, 0.85) +
    clampNum(franchise / 400, 0, 0.12) +
    (track - 0.45) * 0.25 * trackWeight +
    growthTerm +
    clampNum(profit * 1.4, -0.2, 0.25) -
    clampNum(debt * 0.35, 0, 0.3);
  return clampNum(premium, PREMIUM_MIN, PREMIUM_MAX);
}

export function shockInvestorPremium(s, delta) {
  const pub = initPublicMarkets(s);
  pub.investorPremium = clampNum((pub.investorPremium || 1) + delta, PREMIUM_MIN, PREMIUM_MAX);
  const fund = fundamentalEquityValue(s);
  const target = Math.max(5000, Math.round(fund * pub.investorPremium));
  pub.marketCap = Math.max(5000, Math.round((pub.marketCap || target) * 0.35 + target * 0.65));
  const o = initOwnership(s);
  pub.sharePrice = roundPrice((pub.marketCap * 1000) / Math.max(1, o.totalShares));
  return pub.investorPremium;
}

function trailingWindow(s) {
  const week = s.week || 0;
  const ipoWeek = s.ownership?.publicCompany?.ipoWeek;
  const listedWeeks = ipoWeek == null ? week : Math.max(0, week - ipoWeek);
  const lookback = Math.min(52, Math.max(1, listedWeeks || week || 1));
  return {
    lookback,
    label: lookback < 52 ? "Last " + lookback + " weeks" : "Trailing 52 weeks",
    afterWeek: week - lookback,
    endWeek: week,
  };
}

function periodEarnings(s, afterWeek, endWeek) {
  const auth = computeAuthoritativeFinancials(s, {
    afterWeek,
    endWeek,
    scope: "consolidated",
  });
  return {
    revenue: auth.incomeStatement.totalRevenue || 0,
    earnings: auth.incomeStatement.netOperatingIncome || 0,
  };
}

export function investorDashboard(s) {
  const o = initOwnership(s);
  const pub = initPublicMarkets(s);
  const win = trailingWindow(s);
  const fin = periodEarnings(s, win.afterWeek, win.endWeek);
  const shares = Math.max(1, o.totalShares || 1);
  const eps = (fin.earnings * 1000) / shares;
  const price = pub.sharePrice || 0;
  const pe = eps > 0 ? price / eps : null;
  const debt = (s.debt || 0) + activeBondPrincipal(s);
  const cash = s.cash || 0;
  const marketCap = pub.marketCap || 0;
  const dividends = sum(
    (o.dividends || []).filter((d) => (d.week || 0) > win.afterWeek && (d.week || 0) <= win.endWeek),
    (d) => d.totalAmount || 0,
  );
  const ct = capTable(s);
  const floatPct = ct.byCategory.PublicFloat || pub.floatPct || 0;
  return {
    marketCap,
    fundamentalValue: fundamentalEquityValue(s),
    premiumPct: Math.round(((marketCap / Math.max(1, fundamentalEquityValue(s))) - 1) * 1000) / 10,
    enterpriseValue: marketCap + debt - cash,
    debt,
    cash,
    earnings: fin.earnings,
    revenue: fin.revenue,
    eps,
    pe,
    peLabel: pe == null ? "N/A" : pe.toFixed(1),
    floatPct,
    insiderPct: Math.max(0, 100 - floatPct),
    dividendYield: marketCap > 0 ? (dividends / marketCap) * 100 : 0,
    dividends,
    periodLabel: win.label,
    lookbackWeeks: win.lookback,
    sharePrice: price,
    totalShares: shares,
  };
}

function quarterActual(s) {
  const week = s.week || 0;
  return periodEarnings(s, week - EARNINGS_INTERVAL_WEEKS, week).earnings;
}

function completedQuarterSamples(s) {
  const week = s.week || 0;
  const samples = [];
  for (let i = 0; i < 4; i++) {
    const end = week - i * EARNINGS_INTERVAL_WEEKS;
    if (end < 0) break;
    samples.push(periodEarnings(s, end - EARNINGS_INTERVAL_WEEKS, end).earnings);
  }
  return samples;
}

function smoothedQuarterBaseline(samples) {
  if (!samples.length) return 0;
  if (samples.length === 1) return samples[0];
  const sorted = samples.slice().sort((a, b) => a - b);
  const withoutBest = sorted.slice(0, -1);
  const typical = withoutBest.reduce((total, value) => total + value, 0) / withoutBest.length;
  const best = sorted[sorted.length - 1];
  // A one-off spike stays out of the bar until later quarters confirm it.
  if (best > Math.max(typical, 0) * 1.6 + 500) return typical;
  return samples.reduce((total, value) => total + value, 0) / samples.length;
}

function slateContribution(s) {
  const week = s.week || 0;
  return sum(
    (s.films || []).filter((f) => f.release != null && f.release > week && f.release <= week + 13),
    (f) => Math.max(0, (f.budget || 0) * 0.03),
  );
}

function studioDebtRatio(s) {
  const fund = Math.max(1, fundamentalEquityValue(s));
  return ((s.debt || 0) + activeBondPrincipal(s)) / fund;
}

function studioIsHealthy(s) {
  const recent = periodEarnings(s, (s.week || 0) - EARNINGS_INTERVAL_WEEKS, s.week || 0).earnings;
  return recent > 0 && studioDebtRatio(s) < 0.55 && (s.cash || 0) > 0;
}

export function lockQuarterExpectation(s, { fresh = false } = {}) {
  const pub = s.ownership?.publicCompany;
  if (!pub?.isPublic) return null;
  if (pub.lockedQuarterExpectation != null && !fresh) return pub.lockedQuarterExpectation;
  const baseline = smoothedQuarterBaseline(completedQuarterSamples(s));
  let expected = Math.round(baseline + slateContribution(s));
  const previous = Number(pub.marketExpectation);
  if (Number.isFinite(previous) && pub.expectationSetWeek != null && expected > previous) {
    const step = Math.max(500, Math.abs(previous) * 0.1);
    expected = Math.round(Math.min(expected, previous + step));
  }
  pub.lockedQuarterExpectation = expected;
  pub.marketExpectation = expected;
  pub.expectationSetWeek = s.week || 0;
  if (fresh) pub.earningsHistory = Array.isArray(pub.earningsHistory) ? pub.earningsHistory : [];
  return expected;
}

export function setQuarterExpectation(s, opts) {
  return lockQuarterExpectation(s, opts);
}

export function lockOpeningExpectations(s) {
  if (!s.ownership?.publicCompany?.isPublic) return;
  const released = (s.films || []).filter((f) => f.stage === "Library" || (f.weekly && f.weekly.length));
  const avg = released.length
    ? sum(released, (f) => ((f.dom || 0) + (f.int || 0)) / Math.max(1, f.budget || f.cost || 1)) / released.length
    : 1.1;
  for (const f of s.films || []) {
    if (!f || f.company != null || f.openingExpectation != null) continue;
    if (f.stage === "Cancelled") continue;
    if (f.release != null && f.release <= (s.week || 0) && f.weekly?.length) continue;
    const budget = Math.max(1, f.budget || f.cost || 1);
    f.openingExpectation = Math.round(budget * clampNum(avg, 0.6, 2.2));
    f.openingExpectationWeek = s.week || 0;
  }
}

function earningsMateriality(s, expected) {
  const fund = Math.max(1, fundamentalEquityValue(s));
  return Math.max(500, Math.abs(expected) * 0.08, fund * 0.002);
}

function classifyEarnings(actual, expected, s) {
  const delta = actual - expected;
  if (Math.abs(delta) <= earningsMateriality(s, expected)) return "in line";
  return delta > 0 ? "beat" : "miss";
}

function applyCashToMarketCap(s, delta) {
  const o = initOwnership(s);
  const pub = o.publicCompany;
  if (!pub?.isPublic || !delta) return;
  const next = Math.max(5000, Math.round((pub.marketCap || 0) + delta));
  pub.marketCap = next;
  pub.sharePrice = roundPrice((next * 1000) / Math.max(1, o.totalShares));
  const fund = Math.max(1, fundamentalEquityValue(s));
  pub.investorPremium = clampNum(next / fund, PREMIUM_MIN, PREMIUM_MAX);
}

function applyMarketCapMove(s, pct) {
  const o = initOwnership(s);
  const pub = o.publicCompany;
  if (!pub.isPublic || !pct) return 0;
  const before = pub.marketCap || 0;
  const next = Math.max(5000, Math.round(before * (1 + pct)));
  pub.marketCap = next;
  pub.sharePrice = roundPrice((next * 1000) / Math.max(1, o.totalShares));
  const fund = Math.max(1, fundamentalEquityValue(s));
  pub.investorPremium = clampNum(next / fund, PREMIUM_MIN, PREMIUM_MAX);
  return before > 0 ? next / before - 1 : 0;
}

function openingMoveThisQuarter(pub, week) {
  return sum(
    (pub.reactions || []).filter(
      (row) =>
        (row.week || 0) > week - EARNINGS_INTERVAL_WEEKS &&
        (row.week || 0) <= week &&
        /^Opening /.test(String(row.cause || "")),
    ),
    (row) => (Number(row.effectPct) || 0) / 100,
  );
}

function earningsMarketMove(s, actual, expected, result) {
  if (result === "in line") return 0;
  const fund = Math.max(1, fundamentalEquityValue(s));
  const debt = studioDebtRatio(s);
  if (actual > 0 && result === "miss") {
    const shortfall = (expected - actual) / Math.max(Math.abs(expected), Math.abs(actual), 500);
    return -Math.min(0.05, Math.max(0, shortfall) * 0.1);
  }
  if (actual > 0 && result === "beat") {
    const beat = (actual - expected) / Math.max(Math.abs(expected), 500);
    return Math.min(0.04, Math.max(0, beat) * 0.05);
  }
  if (result === "beat" && actual <= 0) {
    const relief = (actual - expected) / Math.max(Math.abs(expected), 500);
    return Math.min(0.06, Math.max(0.01, relief * 0.08));
  }
  const lossSeverity = Math.max(0, -actual) / fund;
  const missSeverity = Math.max(0, expected - actual) / Math.max(fund, Math.abs(expected), 500);
  let drop = lossSeverity * 2.2 + missSeverity * 0.8;
  if (drop < 0.002) return 0;
  drop = Math.min(0.16, drop);
  if (debt > 0.45) drop = Math.min(0.28, drop * (1 + (debt - 0.45) * 1.6));
  return -drop;
}

export function closeEarningsQuarter(s) {
  const pub = initPublicMarkets(s);
  if (!pub.isPublic || s.rules?.noPublicMarkets) return null;
  const week = s.week || 0;
  if (pub.ipoWeek != null && week - pub.ipoWeek < EARNINGS_INTERVAL_WEEKS) return null;
  if (pub.lastEarningsWeek != null && week - pub.lastEarningsWeek < EARNINGS_INTERVAL_WEEKS) return null;
  if (week > 0 && week % EARNINGS_INTERVAL_WEEKS !== 0) return null;

  const expected = Number(pub.lockedQuarterExpectation ?? pub.marketExpectation) || 0;
  const actual = quarterActual(s);
  const result = classifyEarnings(actual, expected, s);
  let move = earningsMarketMove(s, actual, expected, result);
  const already = openingMoveThisQuarter(pub, week);
  if (move < 0 && already < 0) move = Math.min(0, move - already);
  if (actual > 0 && move < 0) {
    const outstanding = Math.max(0, pub.profitableMissDip || 0);
    const room = Math.max(0, 0.05 - outstanding);
    move = -Math.min(-move, room);
    pub.profitableMissDip = outstanding + -move;
    pub.profitableMissDipWeek = week;
  }
  if (move) applyMarketCapMove(s, move);
  const entry = {
    week,
    expected,
    actual,
    result,
    movePct: Math.round(move * 1000) / 10,
  };
  pub.earningsHistory.push(entry);
  if (pub.earningsHistory.length > 40) pub.earningsHistory.shift();
  pub.lastEarningsWeek = week;
  pub.lockedQuarterExpectation = null;
  news(
    s,
    s.studio +
      " quarterly results " +
      result +
      " expectations (" +
      money(actual) +
      " vs " +
      money(expected) +
      ").",
  );
  lockQuarterExpectation(s, { fresh: true });
  return entry;
}

export function recordReaction(s, { id, cause, effect }) {
  const pub = initPublicMarkets(s);
  if (!pub.isPublic || s.rules?.noPublicMarkets) return null;
  const key = String(id);
  if (pub.reactedEvents.includes(key)) return null;
  const bounded = clampNum(effect, -0.18, 0.08);
  if (!bounded) {
    pub.reactedEvents.push(key);
    return null;
  }
  pub.reactedEvents.push(key);
  if (pub.reactedEvents.length > 200) pub.reactedEvents.shift();
  applyMarketCapMove(s, bounded);
  const entry = {
    week: s.week || 0,
    cause,
    effectPct: Math.round(bounded * 1000) / 10,
  };
  pub.reactions.unshift(entry);
  if (pub.reactions.length > 24) pub.reactions.length = 24;
  return entry;
}

export function reactToGreenlight(s, film) {
  if (!s.ownership?.publicCompany?.isPublic || !film) return null;
  const budget = Math.max(0, film.budget || film.cost || 0);
  const cash = Math.max(1, s.cash || 0);
  const cap = Math.max(1, s.ownership.publicCompany.marketCap || currentEquityValuation(s));
  const released = (s.films || []).filter((f) => f.stage === "Library").length;
  const track = clampNum(released / 8, 0.35, 1);
  const stress = (budget / cash) * 0.55 + (budget / cap) * 0.9;
  if (stress < 0.12) return null;
  const effect = -clampNum((stress / track) * 0.08, 0.01, 0.12);
  return recordReaction(s, {
    id: "greenlight-" + film.id,
    cause: "Greenlit a " + money(budget) + " production",
    effect,
  });
}

function openingResult(f) {
  const open = f.weekly?.[0]?.total ?? ((f.dom || 0) + (f.int || 0));
  const budget = Math.max(1, f.budget || f.cost || 1);
  return { open, budget, ratio: open / budget };
}

export function scanOpeningReactions(s) {
  if (!s.ownership?.publicCompany?.isPublic) return;
  for (const f of s.films || []) {
    if (f.release == null || f.release > (s.week || 0)) continue;
    if ((s.week || 0) - f.release > 2) continue;
    if (!f.weekly?.length && !((f.dom || 0) + (f.int || 0))) continue;
    const actual = openingResult(f).open;
    const expected = f.openingExpectation != null ? f.openingExpectation : openingResult(f).budget;
    const surprise = expected > 0 ? actual / expected : 1;
    if (surprise >= 1.15) {
      recordReaction(s, {
        id: "open-hit-" + f.id,
        cause: "Opening beat expectations for " + (f.title || "a release"),
        effect: clampNum((surprise - 1) * 0.12, 0.02, 0.08),
      });
    } else if (surprise <= 0.85) {
      const studio = Math.max(1, fundamentalEquityValue(s), s.ownership.publicCompany.marketCap || 0);
      const budget = openingResult(f).budget;
      const shortfall = Math.max(0, expected - actual);
      const relative = shortfall / studio;
      const size = budget / studio;
      const effect = -clampNum(relative * 3.2 + size * (1 - surprise) * 1.4, 0.001, 0.16);
      recordReaction(s, {
        id: "open-flop-" + f.id,
        cause: "Opening missed expectations for " + (f.title || "a release"),
        effect,
      });
    } else {
      initPublicMarkets(s).reactedEvents.push("open-hit-" + f.id);
      initPublicMarkets(s).reactedEvents.push("open-flop-" + f.id);
    }
  }
}

export function reactToCapitalEvent(s, kind, amount) {
  if (!s.ownership?.publicCompany?.isPublic) return null;
  const cap = Math.max(1, s.ownership.publicCompany.marketCap || 1);
  const size = Math.max(0, amount || 0) / cap;
  if (kind === "dividend") {
    applyCashToMarketCap(s, -Math.max(0, amount || 0));
    const afterCash = Math.max(1, s.ownership.publicCompany.marketCap || 1);
    return recordReaction(s, {
      id: "dividend-" + (s.week || 0) + "-" + Math.round(amount || 0),
      cause: "Dividend of " + money(amount),
      effect: clampNum(0.005 + (Math.max(0, amount || 0) / afterCash) * 0.4, 0.005, 0.03),
    });
  }
  if (kind === "buyback") {
    const paid = s.ownership?.buybacks?.at(-1)?.cost || Math.max(0, amount || 0);
    applyCashToMarketCap(s, -paid);
    const afterCash = Math.max(1, s.ownership.publicCompany.marketCap || 1);
    return recordReaction(s, {
      id: "buyback-" + (s.week || 0) + "-" + Math.round(paid),
      cause: "Share buyback of " + money(paid),
      effect: clampNum(0.004 + (paid / afterCash) * 0.35, 0.004, 0.025),
    });
  }
  if (kind === "issuance") {
    return recordReaction(s, {
      id: "issuance-" + (s.week || 0) + "-" + Math.round(amount || 0),
      cause: "New shares issued for " + money(amount),
      effect: -clampNum(0.008 + size * 0.5, 0.008, 0.06),
    });
  }
  if (kind === "founder-sale") {
    const sale = s.ownership?.secondarySales?.at(-1);
    const drop = Number(sale?.priceDrop) || 0;
    if (drop > 0) {
      const pub = initPublicMarkets(s);
      const key = "founder-sale-" + (s.week || 0) + "-" + Math.round(sale.shares || amount || 0);
      if (pub.reactedEvents.includes(key)) return null;
      pub.reactedEvents.push(key);
      if (pub.reactedEvents.length > 200) pub.reactedEvents.shift();
      const entry = {
        week: s.week || 0,
        cause:
          "$" +
          (pub.ticker || "PUB") +
          " fell " +
          (sale.priceDropPct || drop * 100).toFixed(1) +
          "% after the founder sold " +
          formatShareCount(sale.shares || 0) +
          " shares",
        effectPct: Math.round(-drop * 1000) / 10,
      };
      pub.reactions.unshift(entry);
      if (pub.reactions.length > 24) pub.reactions.length = 24;
      return entry;
    }
    if (size < 0.01) return null;
    return recordReaction(s, {
      id: "founder-sale-" + (s.week || 0) + "-" + Math.round(amount || 0),
      cause: "Founder sold " + money(amount) + " of stock",
      effect: -clampNum(0.01 + size * 0.6, 0.01, 0.08),
    });
  }
  return null;
}

function fadeProfitableMissDip(s) {
  const pub = s.ownership?.publicCompany;
  const dip = pub?.profitableMissDip || 0;
  if (!(dip > 0) || !studioIsHealthy(s)) return;
  if (pub.profitableMissDipWeek === (s.week || 0)) return;
  const restore = dip * 0.45;
  pub.profitableMissDip = dip - restore < 0.001 ? 0 : dip - restore;
  applyMarketCapMove(s, restore);
}

export function tickPublicMarket(s) {
  const o = initOwnership(s);
  const pub = o.publicCompany;
  if (!pub?.isPublic || s.rules?.noPublicMarkets) return;
  initPublicMarkets(s);
  lockOpeningExpectations(s);
  fadeProfitableMissDip(s);
  const fund = Math.max(1, fundamentalEquityValue(s));
  const targetPremium = targetInvestorPremium(s);
  pub.investorPremium = clampNum(
    pub.investorPremium + (targetPremium - pub.investorPremium) * PREMIUM_DRIFT,
    PREMIUM_MIN,
    PREMIUM_MAX,
  );
  const targetCap = Math.max(5000, Math.round(fund * pub.investorPremium));
  const nextCap = Math.max(
    5000,
    Math.round((pub.marketCap || targetCap) * (1 - MARKET_CATCHUP) + targetCap * MARKET_CATCHUP),
  );
  pub.marketCap = nextCap;
  pub.sharePrice = roundPrice((nextCap * 1000) / Math.max(1, o.totalShares));
  recordPublicPrice(pub, { week: s.week || 0, price: pub.sharePrice, marketCap: nextCap });
}

export function publicMarketsWeek(s) {
  const pub = s.ownership?.publicCompany;
  if (!pub?.isPublic || s.rules?.noPublicMarkets) return;
  initPublicMarkets(s);
  lockOpeningExpectations(s);
  scanOpeningReactions(s);
  closeEarningsQuarter(s);
  tickPublicMarket(s);
}

export function sentimentMultiplier(s) {
  return ensureInvestorPremium(s);
}

function placementDiscount(s) {
  const rep = clampNum(s.rep || 0, 0, 100);
  const recent = periodEarnings(s, (s.week || 0) - 13, s.week || 0).earnings;
  const results = recent > 0 ? 0.02 : 0;
  const discount = clampNum(0.1 - rep * 0.0005 - results, 0.03, 0.1);
  return Math.round(discount * 1000) / 1000;
}

export function previewPrivatePlacement(s, d = {}) {
  const o = initOwnership(s);
  const pub = initPublicMarkets(s);
  check(pub.isPublic, "Private placements are available after the studio is public");
  check(!s.rules?.noPublicMarkets, "Public markets disabled in Sandbox");
  const week = s.week || 0;
  const cooldownLeft =
    pub.lastPlacementWeek != null && week - pub.lastPlacementWeek < PLACEMENT_COOLDOWN_WEEKS
      ? PLACEMENT_COOLDOWN_WEEKS - (week - pub.lastPlacementWeek)
      : 0;
  const price = pub.sharePrice || 0;
  check(price > 0, "Share price is not available");
  const discount = placementDiscount(s);
  const dealPrice = roundPrice(price * (1 - discount));
  const maxShares = (o.totalShares || 0) * (PLACEMENT_MAX_SHARE_PCT / 100);
  let shares;
  if (d.shares != null && d.shares !== "") shares = Number(d.shares);
  else {
    const pct = Number(d.pct ?? 5);
    check(Number.isFinite(pct) && pct > 0, "Enter a placement size");
    shares = ((o.totalShares || 0) * pct) / 100;
  }
  check(Number.isFinite(shares) && shares > 0, "Enter a share count above zero");
  check(
    shares + 1e-6 < (o.totalShares || 0) * 0.2,
    "A placement must stay under 20% of existing shares",
  );
  shares = Math.floor(shares);
  check(shares > 0, "Enter a share count above zero");
  const proceeds = Math.max(1, Math.round((shares * dealPrice) / 1000));
  const founderPct = capTable(s).founderPct;
  const founderAfter = founderPct * ((o.totalShares || 1) / ((o.totalShares || 1) + shares));
  const eligible = eligibleCommercialPartners(s);
  const requested = d.partner == null ? "" : String(d.partner).trim();
  let partner;
  if (requested) {
    check(eligible.includes(requested), "Pick an eligible partner");
    partner = requested;
  } else {
    partner = selectCommercialPartner(s, (o.placements || []).length + 1);
  }
  return {
    partner,
    shares,
    sharePrice: price,
    discount,
    discountPct: Math.round(discount * 1000) / 10,
    dealPrice,
    proceeds,
    founderPctBefore: founderPct,
    founderPctAfter: founderAfter,
    maxShares,
    cooldownLeft,
    totalShares: o.totalShares,
  };
}

export function executePrivatePlacement(s, d, pay) {
  const preview = previewPrivatePlacement(s, d);
  check(preview.cooldownLeft <= 0, "Private placements can be done once every " + PLACEMENT_COOLDOWN_WEEKS + " weeks");
  const o = initOwnership(s);
  const holder = {
    id: ++o.seq,
    name: preview.partner,
    category: "Strategic",
    shares: preview.shares,
    investedAmount: preview.proceeds,
    round: "Private Placement",
    week: s.week || 0,
    dividendsPaid: 0,
  };
  o.shareholders.push(holder);
  o.totalShares = sum(o.shareholders, (h) => Math.max(0, h.shares || 0));
  syncCorporateEquity(s);
  pay(s, null, "Private Placement · " + preview.partner, preview.proceeds);
  if (o.publicCompany.isPublic) {
    o.publicCompany.marketCap = (o.publicCompany.marketCap || 0) + preview.proceeds;
    o.publicCompany.sharePrice = roundPrice((o.publicCompany.marketCap * 1000) / Math.max(1, o.totalShares));
    o.publicCompany.floatPct = capTable(s).byCategory.PublicFloat || o.publicCompany.floatPct;
    o.publicCompany.lastPlacementWeek = s.week || 0;
  }
  const st = initStartupFinance(s);
  st.totalRaisedDilutive = (st.totalRaisedDilutive || 0) + preview.proceeds;
  if (!Array.isArray(st.fundingHistory)) st.fundingHistory = [];
  st.fundingHistory.push({
    id: st.fundingHistory.length + 1,
    week: s.week || 0,
    year: (s.year || 2026) + Math.floor((s.week || 0) / 52),
    pathId: "private_placement",
    pathGroup: "Public Capital Markets",
    name: "Private Placement",
    investor: preview.partner,
    amount: preview.proceeds,
    equityPct: Math.round((preview.shares / o.totalShares) * 10000) / 100,
    dilutive: true,
    financingKind: "public_equity",
    notes: "New shares sold to a strategic partner",
  });
  o.placements.push({
    week: s.week || 0,
    partner: preview.partner,
    shares: preview.shares,
    dealPrice: preview.dealPrice,
    proceeds: preview.proceeds,
    discount: preview.discount,
  });
  news(
    s,
    s.studio +
      " sold " +
      formatShareCount(preview.shares) +
      " new shares to " +
      preview.partner +
      " at $" +
      preview.dealPrice.toFixed(2) +
      ".",
  );
  reactToCapitalEvent(s, "issuance", preview.proceeds);
  return preview;
}

export function publicMarketsAction(s, a, d, pay) {
  switch (a) {
    case "previewPrivatePlacement":
      previewPrivatePlacement(s, d);
      return true;
    case "executePrivatePlacement":
      executePrivatePlacement(s, d, pay);
      return true;
    default:
      return false;
  }
}
