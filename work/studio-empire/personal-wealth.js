// Personal Lifestyle & Personal Wealth spending.
// Everything here is paid strictly from the President's personal cash
// (s.career.personalWealth). Nothing in this module touches s.cash, the studio
// ledger, or studio operating expenses.
//
// Units: every internal amount is in thousands of dollars ($K), so
// $750/mo = $187.50/wk = 0.1875. Personal cash keeps cent precision.
import { check, news } from "./world.js";
import { initCareer } from "./career.js";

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

const perWeek = (monthlyDollars) => roundCents(monthlyDollars / 4 / 1000);

// Lifestyle tiers, modeled on the office selector in Finances. Monthly rent is
// billed as 4 weekly payments (Austin: "Apartment - $750/4 per week").
export const LIFESTYLE_TIERS = [
  { id: "home", label: "Home / Dorm", monthly: 0, blurb: "Crash at home or in a dorm room. Free, humble, and perfectly fine while you build." },
  { id: "apartment", label: "Apartment", monthly: 750, blurb: "A one-bedroom near the studios. Your own kitchen and a parking spot." },
  { id: "condo", label: "Condo / Townhouse", monthly: 2400, blurb: "A Westside condo with a doorman and a view of the hills." },
  { id: "hills", label: "Hollywood Hills Home", monthly: 8000, blurb: "A hillside house with a pool, a screening room, and city lights below." },
  { id: "beverly", label: "Beverly Hills Mansion", monthly: 25000, blurb: "Gated grounds, guest house, and a driveway built for premieres." },
  { id: "malibu", label: "Malibu Compound / Mogul Estate", monthly: 80000, blurb: "Oceanfront acreage, staff quarters, and room for the whole slate party." },
  { id: "jetset", label: "Global Jet-Set Lifestyle", monthly: 250000, blurb: "Residences in LA, New York, London, and Cannes, kept ready year-round." },
].map((t, index) => ({ ...t, index, weekly: perWeek(t.monthly) }));

export const LIFESTYLE_BY_ID = Object.fromEntries(LIFESTYLE_TIERS.map((t) => [t.id, t]));

// Personal wealth catalog. cost/upkeep are $K. resale is the share of cost
// recovered when sold (0 = experience or gift, not sellable).
export const PERSONAL_ASSET_CATEGORIES = [
  ["vehicles", "Vehicles & Toys"],
  ["realestate", "Real Estate"],
  ["collectibles", "Collectibles & Luxury"],
  ["legacy", "Legacy & Philanthropy"],
];

export const PERSONAL_ASSETS = [
  { id: "classic-sports-car", category: "vehicles", label: "Classic Sports Car", cost: 185, resale: 0.7, upkeep: 0.1, blurb: "A restored 1960s roadster for Sunday canyon drives." },
  { id: "exotic-supercar", category: "vehicles", label: "Exotic Supercar", cost: 450, resale: 0.6, upkeep: 0.4, blurb: "Mid-engine, loud, and parked where everyone can see it." },
  { id: "custom-yacht", category: "vehicles", label: "Custom Yacht", cost: 12000, resale: 0.65, upkeep: 12, blurb: "A 150-foot yacht with a crew, a cinema deck, and a Cannes berth." },
  { id: "private-jet", category: "vehicles", label: "Private Jet", cost: 25000, resale: 0.6, upkeep: 30, blurb: "Long-range jet for festivals, premieres, and location scouting." },
  { id: "lakefront-cabin", category: "realestate", label: "Lakefront Cabin", cost: 850, resale: 0.9, upkeep: 0.3, blurb: "A quiet writing retreat on the water." },
  { id: "aspen-ski-chalet", category: "realestate", label: "Aspen Ski Chalet", cost: 6500, resale: 0.9, upkeep: 2.5, blurb: "Slopeside chalet for festival-season downtime." },
  { id: "manhattan-penthouse", category: "realestate", label: "Manhattan Penthouse", cost: 18000, resale: 0.9, upkeep: 6, blurb: "Top-floor penthouse for awards season and East Coast premieres." },
  { id: "private-island", category: "realestate", label: "Private Island", cost: 60000, resale: 0.85, upkeep: 25, blurb: "Your own island, airstrip included." },
  { id: "vintage-watches", category: "collectibles", label: "Vintage Watch Collection", cost: 250, resale: 0.8, upkeep: 0, blurb: "A vault of rare chronographs." },
  { id: "cinema-memorabilia", category: "collectibles", label: "Cinema Memorabilia Archive", cost: 600, resale: 0.75, upkeep: 0, blurb: "Original posters, props, and signed scripts from Hollywood history." },
  { id: "fine-art-portfolio", category: "collectibles", label: "Fine Art Portfolio", cost: 3000, resale: 0.85, upkeep: 0.5, blurb: "Museum-grade paintings, insured and climate controlled." },
  { id: "film-school-scholarship", category: "legacy", label: "Film School Scholarship", cost: 100, resale: 0, upkeep: 0, blurb: "Fund a year of tuition for emerging filmmakers. A gift, not an asset." },
  { id: "indie-cinema-grant", category: "legacy", label: "Indie Cinema Grant", cost: 500, resale: 0, upkeep: 0, blurb: "Back independent theaters and first-time directors. A gift, not an asset." },
  { id: "studio-museum-wing", category: "legacy", label: "Studio Museum Wing", cost: 10000, resale: 0, upkeep: 0, blurb: "Endow a museum wing in your name. A gift, not an asset." },
];

export const PERSONAL_ASSET_BY_ID = Object.fromEntries(PERSONAL_ASSETS.map((a) => [a.id, a]));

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
  return roundCents(
    ownedPersonalAssets(s).reduce((n, o) => n + (o.paid ?? o.spec.cost) * o.spec.resale, 0),
  );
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
  return {
    tier,
    cash,
    assetsValue,
    netWorth: roundCents(cash + assetsValue),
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

export function buyPersonalAsset(s, itemId) {
  const c = initPersonalLife(s);
  const spec = PERSONAL_ASSET_BY_ID[itemId];
  check(spec, "Choose a valid personal purchase");
  check(!c.personalAssets.some((o) => o.id === spec.id), "You already own the " + spec.label);
  const cash = roundCents(c.personalWealth || 0);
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
  c.personalAssets.splice(idx, 1);
  c.personalWealth = roundCents((c.personalWealth || 0) + proceeds);
  logSpend(c, s, "sale", "Sold " + spec.label, proceeds);
  return proceeds;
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
      buyPersonalAsset(s, d.item ?? d.id);
      return true;
    case "sellPersonalAsset":
      sellPersonalAsset(s, d.item ?? d.id);
      return true;
    default:
      return false;
  }
}
