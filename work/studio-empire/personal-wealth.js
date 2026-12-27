// Personal Lifestyle & Personal Wealth spending.
// Everything here is paid strictly from the President's personal cash
// (s.career.personalWealth). Nothing in this module touches s.cash, the studio
// ledger, or studio operating expenses.
//
// Units: every internal amount is in thousands of dollars ($K), so
// $750/mo = $187.50/wk = 0.1875. Personal cash keeps cent precision.
import { check, news } from "./world.js";
import { money } from "./currency.js";
import { initCareer } from "./career.js";
import { quoteAssetFinance, originateSecuredLoan, settleCollateralLoan, collateralLoanFor } from "./personal-credit.js";

// Round to the nearest cent ($0.01 = 0.00001 $K) to avoid float drift.
export const roundCents = (n) => Math.round((Number(n) || 0) * 100000) / 100000;

// Personal money display that keeps cents for sub-$1K amounts, so the
// $187.50/wk apartment never renders as $188 or $0.
export function personalMoney(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "$0";
  const dollars = Math.round(Math.abs(v) * 100000) / 100;
  if (dollars === 0) return "$0";
  const sign = v < 0 ? "-" : "";
  // Always exact dollars so a $187.50 weekly cost is visible even on a multi-million balance.
  const frac = Math.abs(dollars - Math.round(dollars)) > 0.001;
  return sign + "$" + dollars.toLocaleString("en-US", { minimumFractionDigits: frac ? 2 : 0, maximumFractionDigits: 2 });
}

// Compact display for Personal Career KPI stat cards. Large balances shown as
// exact dollars (e.g. $10,549,596,300) overflow narrow cards and wrap
// mid-number, so $1M+ balances use the game's compact money() format
// ($10.55B), matching Career Box Office. Smaller amounts keep exact dollars
// (and cents). The exact value stays available in the title tooltip.
// Internal unit is $K, same as money() and personalMoney().
export function personalKpiMoney(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "$0";
  const exactText = personalMoney(v);
  if (Math.abs(v) * 1000 < 1e6) return exactText;
  return '<span class="stat-money" title="' + exactText + '">' + money(v) + "</span>";
}

const perWeek = (monthlyDollars) => roundCents(monthlyDollars / 4 / 1000);

// Lifestyle tiers, modeled on the office selector in Finances. Monthly rent is
// billed as 4 weekly payments (Austin: "Apartment - $750/4 per week").
// Existing IDs and monthly costs stay unchanged so old saves keep the same home.
export const LIFESTYLE_TIERS = [
  { id: "home", label: "Home / Dorm", monthly: 0, blurb: "Crash at home or in a dorm room. Free, humble, and perfectly fine while you build." },
  { id: "roommates", label: "Shared House / Roommates", monthly: 400, blurb: "Split a house with roommates. Shared kitchen, thin walls, and a shorter commute." },
  { id: "studio-apartment", label: "Studio Apartment", monthly: 550, blurb: "A compact studio of your own. One room, a kitchenette, and a door that locks." },
  { id: "apartment", label: "Apartment", monthly: 750, blurb: "A one-bedroom near the studios. Your own kitchen and a parking spot." },
  { id: "valley-one-bed", label: "Valley 1-BR", monthly: 1200, blurb: "A one-bedroom over the hill. More space, a quieter street, and a longer drive in." },
  { id: "suburban-starter", label: "Suburban Starter Home", monthly: 1800, blurb: "A small house with a yard, a garage, and room to host a table read." },
  { id: "condo", label: "Condo / Townhouse", monthly: 2400, blurb: "A Westside condo with a doorman and a view of the hills." },
  { id: "eastside-bungalow", label: "Silver Lake / Eastside Bungalow", monthly: 3600, blurb: "A bungalow with a porch, a lemon tree, and neighbors who work in the business." },
  { id: "hills", label: "Hollywood Hills Home", monthly: 8000, blurb: "A hillside house with a pool, a screening room, and city lights below." },
  { id: "santa-monica", label: "Santa Monica Beach Condo", monthly: 14000, blurb: "A beach condo with ocean air, a bike to the pier, and a guest parking pass." },
  { id: "brentwood", label: "Brentwood Family Residence", monthly: 18000, blurb: "A family house with a garden, a pool, and quiet streets west of the 405." },
  { id: "beverly", label: "Beverly Hills Mansion", monthly: 25000, blurb: "Gated grounds, guest house, and a driveway built for premieres." },
  { id: "bel-air", label: "Bel Air Villa", monthly: 55000, blurb: "A gated villa with staff quarters, a tennis court, and canyon privacy." },
  { id: "malibu", label: "Malibu Compound / Mogul Estate", monthly: 80000, blurb: "Oceanfront acreage, staff quarters, and room for the whole slate party." },
  { id: "holmby-estate", label: "Holmby Hills Historic Estate", monthly: 160000, blurb: "A historic estate with formal gardens, a screening wing, and a full household staff." },
  { id: "jetset", label: "Global Jet-Set Lifestyle", monthly: 250000, blurb: "Residences in LA, New York, London, and Cannes, kept ready year-round." },
  { id: "multi-continent", label: "Multi-Continent Residence Portfolio", monthly: 400000, blurb: "Staffed homes across several continents, each kept ready for a same-week arrival." },
  { id: "sovereign-compound", label: "Sovereign Private Compound & Full Household Staff", monthly: 650000, blurb: "A private compound with full household staff, security, and residences that travel with you." },
].map((t, index) => ({ ...t, index, weekly: perWeek(t.monthly) }));

export const LIFESTYLE_BY_ID = Object.fromEntries(LIFESTYLE_TIERS.map((t) => [t.id, t]));

import { ownedPersonalAssetsValue } from "./personal-assets-catalog.js";
import {
  PERSONAL_ASSET_CATEGORIES,
  PERSONAL_ASSETS,
  PERSONAL_ASSET_BY_ID,
  PERSONAL_ASSET_PRICE_BANDS,
  personalAssetPriceBand,
} from "./personal-assets-catalog.js";
export {
  PERSONAL_ASSET_CATEGORIES,
  PERSONAL_ASSETS,
  PERSONAL_ASSET_BY_ID,
  PERSONAL_ASSET_PRICE_BANDS,
  personalAssetPriceBand,
};

const LOG_LIMIT = 120;

export function initPersonalLife(s) {
  const c = initCareer(s);
  if (!LIFESTYLE_BY_ID[c.lifestyle]) c.lifestyle = "home";
  if (!Array.isArray(c.personalAssets)) c.personalAssets = [];
  c.personalAssets = c.personalAssets.filter((x) => x && PERSONAL_ASSET_BY_ID[x.id]);
  if (!Array.isArray(c.personalSpendLog)) c.personalSpendLog = [];
  if (typeof c.personalLifestylePaid !== "number") c.personalLifestylePaid = 0;
  if (typeof c.personalAssetUpkeepPaid !== "number") c.personalAssetUpkeepPaid = 0;
  return c;
}

function logSpend(c, s, kind, label, delta) {
  c.personalSpendLog.unshift({
    week: s.week || 0,
    kind,
    label,
    amount: roundCents(delta),
    balanceAfter: roundCents(c.personalWealth || 0),
  });
  if (c.personalSpendLog.length > LOG_LIMIT) c.personalSpendLog.length = LOG_LIMIT;
}

export function ownedPersonalAssets(s) {
  const c = initPersonalLife(s);
  return c.personalAssets.map((o) => ({ ...o, spec: PERSONAL_ASSET_BY_ID[o.id] }));
}

export function personalAssetsValue(s) {
  initPersonalLife(s);
  return ownedPersonalAssetsValue(s.career);
}

export function personalAssetUpkeepWeekly(s) {
  return roundCents(ownedPersonalAssets(s).reduce((n, o) => n + (o.spec.upkeep || 0), 0));
}

export function personalLifeSummary(s) {
  const c = initPersonalLife(s);
  const tier = LIFESTYLE_BY_ID[c.lifestyle];
  const cash = roundCents(c.personalWealth || 0);
  const assetsValue = personalAssetsValue(s);
  const assetUpkeep = personalAssetUpkeepWeekly(s);
  const pc = c.personalCredit && typeof c.personalCredit === "object" ? c.personalCredit : null;
  const debt = pc
    ? roundCents((Number(pc.line?.drawn) || 0) + (Number(pc.card?.balance) || 0) + (Array.isArray(pc.loans) ? pc.loans.reduce((n, loan) => n + (Number(loan?.balance) || 0), 0) : 0))
    : 0;
  const receivables = pc && Array.isArray(pc.ownerLoans)
    ? roundCents(pc.ownerLoans.reduce((n, loan) => n + (Number(loan?.balance) || 0), 0))
    : 0;
  return {
    tier,
    cash,
    assetsValue,
    debt,
    receivables,
    netWorth: roundCents(cash + assetsValue + receivables - debt),
    lifestyleWeekly: tier.weekly,
    assetUpkeepWeekly: assetUpkeep,
    weeklyBurn: roundCents(tier.weekly + assetUpkeep),
    owned: ownedPersonalAssets(s),
    log: c.personalSpendLog,
    lifestylePaid: roundCents(c.personalLifestylePaid),
    upkeepPaid: roundCents(c.personalAssetUpkeepPaid),
    notice: c.personalLifestyleNotice || null,
  };
}

export function setPersonalLifestyle(s, tierId) {
  const c = initPersonalLife(s);
  const tier = LIFESTYLE_BY_ID[tierId];
  check(tier, "Choose a valid lifestyle");
  check(c.lifestyle !== tier.id, "Already living the " + tier.label + " lifestyle");
  const prev = LIFESTYLE_BY_ID[c.lifestyle];
  c.lifestyle = tier.id;
  c.personalLifestyleNotice = null;
  logSpend(c, s, "lifestyle", "Lifestyle changed: " + prev.label + " → " + tier.label, 0);
  return tier;
}

export function buyPersonalAsset(s, itemId, opts = {}) {
  const c = initPersonalLife(s);
  const spec = PERSONAL_ASSET_BY_ID[itemId];
  check(spec, "Choose a valid personal purchase");
  check(!c.personalAssets.some((o) => o.id === spec.id), "You already own the " + spec.label);
  const cash = roundCents(c.personalWealth || 0);
  const finance = opts.finance === "auto" || opts.finance === "mortgage" || opts.finance === true || opts.finance === "1";
  if (finance) {
    const quote = quoteAssetFinance(s, spec, opts.term ?? opts.termWeeks);
    check(quote, spec.label + " cannot be financed");
    check(quote.eligible, quote.reason);
    check(
      cash + 1e-9 >= quote.downPayment,
      "Need " + personalMoney(quote.downPayment) + " down payment for the " + spec.label + ", you have " + personalMoney(cash),
    );
    c.personalWealth = roundCents(cash - quote.downPayment);
    c.personalAssets.push({ id: spec.id, week: s.week || 0, paid: spec.cost, financed: true });
    originateSecuredLoan(s, spec, quote);
    logSpend(c, s, "purchase", "Financed " + spec.label + " · down payment", -quote.downPayment);
    return spec;
  }
  check(
    cash + 1e-9 >= spec.cost,
    "Insufficient personal cash for the " + spec.label + ": needs " + personalMoney(spec.cost) + ", you have " + personalMoney(cash) + " in personal cash",
  );
  c.personalWealth = roundCents(cash - spec.cost);
  c.personalAssets.push({ id: spec.id, week: s.week || 0, paid: spec.cost });
  logSpend(c, s, spec.resale > 0 ? "purchase" : "gift", (spec.resale > 0 ? "Bought " : "Funded ") + spec.label, -spec.cost);
  return spec;
}

export function sellPersonalAsset(s, itemId) {
  const c = initPersonalLife(s);
  const spec = PERSONAL_ASSET_BY_ID[itemId];
  check(spec, "Choose a valid personal asset");
  const idx = c.personalAssets.findIndex((o) => o.id === spec.id);
  check(idx >= 0, "You don't own the " + spec.label);
  check(spec.resale > 0, spec.label + " is a gift and can't be sold");
  const owned = c.personalAssets[idx];
  const proceeds = roundCents((owned.paid ?? spec.cost) * spec.resale);
  const lien = collateralLoanFor(s, spec.id);
  if (lien) {
    const cash = roundCents(c.personalWealth || 0);
    const shortfall = roundCents(Math.max(0, lien.balance - proceeds));
    check(
      cash + 1e-9 >= shortfall,
      "Selling the " + spec.label + " needs " + personalMoney(shortfall) + " more personal cash to settle the remaining loan",
    );
  }
  c.personalAssets.splice(idx, 1);
  const settled = settleCollateralLoan(s, spec.id, proceeds);
  c.personalWealth = roundCents((c.personalWealth || 0) + settled.proceeds);
  logSpend(c, s, "sale", "Sold " + spec.label + (settled.settled ? " and settled the loan" : ""), settled.proceeds);
  return settled.proceeds;
}

// Called once per advanced week, after the President's weekly salary is credited.
export function personalLifeWeek(s) {
  const c = initPersonalLife(s);
  let cash = roundCents(c.personalWealth || 0);
  let tier = LIFESTYLE_BY_ID[c.lifestyle];
  if (tier.weekly > cash + 1e-9) {
    const affordable = [...LIFESTYLE_TIERS].reverse().find((t) => t.index < tier.index && t.weekly <= cash + 1e-9) || LIFESTYLE_TIERS[0];
    const note =
      "Personal cash (" + personalMoney(cash) + ") couldn't cover the " + tier.label + " lifestyle (" +
      personalMoney(tier.weekly) + "/wk), so you moved to " + affordable.label + ".";
    logSpend(c, s, "downgrade", "Lifestyle downgraded: " + tier.label + " → " + affordable.label, 0);
    news(s, (s.producer || "The President") + ": " + note);
    c.lifestyle = affordable.id;
    c.personalLifestyleNotice = { week: s.week || 0, text: note };
    tier = affordable;
  }
  if (tier.weekly > 0) {
    cash = roundCents(cash - tier.weekly);
    c.personalLifestylePaid = roundCents(c.personalLifestylePaid + tier.weekly);
  }
  const upkeep = personalAssetUpkeepWeekly(s);
  if (upkeep > 0) {
    if (upkeep <= cash + 1e-9) {
      cash = roundCents(cash - upkeep);
      c.personalAssetUpkeepPaid = roundCents(c.personalAssetUpkeepPaid + upkeep);
    } else {
      logSpend(c, s, "upkeep-missed", "Personal asset upkeep (" + personalMoney(upkeep) + ") skipped: not enough personal cash", 0);
    }
  }
  c.personalWealth = Math.max(0, cash);
  return { lifestyle: tier.id, paid: tier.weekly };
}

export function personalWealthAction(s, action, d = {}) {
  switch (action) {
    case "setPersonalLifestyle":
      setPersonalLifestyle(s, d.tier ?? d.targetTier);
      return true;
    case "buyPersonalAsset":
      buyPersonalAsset(s, d.item ?? d.id, d);
      return true;
    case "sellPersonalAsset":
      sellPersonalAsset(s, d.item ?? d.id);
      return true;
    default:
      return false;
  }
}
