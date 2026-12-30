import { REAL_ESTATE_CATALOG } from "./realestate.js";

export const POST_HOUSE_KIND = "Post-Production & VFX House";
export const POST_HOUSE_SPEND_DISCOUNT = 0.15;
export const POST_HOUSE_QUALITY_BONUS = 2;
export const POST_HOUSE_CAPACITY_BONUS = 1;
export const POST_HOUSE_LEDGER_LABEL = "Post-production house · outside client work";
export const POST_HOUSE_DISCOUNT_KEYS = ["editing", "effects", "sound"];

// Per-kind benefit specs. Other operating divisions stay empty until they get benefits.
export const OPERATING_DIVISION_BENEFIT_SPECS = {
  [POST_HOUSE_KIND]: {
    postSpendDiscount: POST_HOUSE_SPEND_DISCOUNT,
    postQualityBonus: POST_HOUSE_QUALITY_BONUS,
    postCapacityBonus: POST_HOUSE_CAPACITY_BONUS,
    weeklyOutsideClientWork: true,
  },
};

const EMPTY_BENEFITS = {
  postSpendDiscount: 0,
  postQualityBonus: 0,
  postCapacityBonus: 0,
  weeklyOutsideClientWork: false,
  activeKinds: [],
};

function diminishing(count, halfLife) {
  const n = Math.max(0, Number(count) || 0);
  return n / (n + halfLife);
}

export function activeOperatingDivisionKinds(s) {
  const kinds = new Set();
  for (const sub of s?.corporate?.subsidiaries || []) {
    if (!sub || sub.active === false) continue;
    if (OPERATING_DIVISION_BENEFIT_SPECS[sub.kind]) kinds.add(sub.kind);
  }
  return kinds;
}

export function hasActiveOperatingDivision(s, kind) {
  return (s?.corporate?.subsidiaries || []).some(
    (sub) => sub && sub.active !== false && sub.kind === kind,
  );
}

export function operatingDivisionBenefits(s) {
  const activeKinds = [...activeOperatingDivisionKinds(s)];
  if (!activeKinds.length) return { ...EMPTY_BENEFITS };
  const benefits = { ...EMPTY_BENEFITS, activeKinds };
  for (const kind of activeKinds) {
    const spec = OPERATING_DIVISION_BENEFIT_SPECS[kind] || {};
    benefits.postSpendDiscount = Math.max(benefits.postSpendDiscount, spec.postSpendDiscount || 0);
    benefits.postQualityBonus = Math.max(benefits.postQualityBonus, spec.postQualityBonus || 0);
    benefits.postCapacityBonus = Math.max(benefits.postCapacityBonus, spec.postCapacityBonus || 0);
    benefits.weeklyOutsideClientWork = benefits.weeklyOutsideClientWork || Boolean(spec.weeklyOutsideClientWork);
  }
  return benefits;
}

export function discountedPostSpend(amount, discount) {
  const n = Math.max(0, Number(amount) || 0);
  const d = Math.max(0, Math.min(0.9, Number(discount) || 0));
  if (!d) return n;
  return Math.max(0, Math.round(n * (1 - d)));
}

export function ownedPostSoundFacilityCount(s) {
  const assets = s?.realEstate?.assets || [];
  let count = 0;
  for (const asset of assets) {
    if (!asset || asset.status !== "Operational" || asset.ownership !== "Owned") continue;
    const spec = REAL_ESTATE_CATALOG[asset.type];
    if (spec?.category === "post") count += 1;
  }
  return count;
}

export function ensurePostHouseState(s) {
  if (!s) return null;
  s.corporate ??= {};
  const house = (s.corporate.postHouse ??= {});
  house.filmsFinished = Math.max(0, Number(house.filmsFinished) || 0);
  house.totalOutsideRevenue = Math.max(0, Number(house.totalOutsideRevenue) || 0);
  house.weeklyOutsideRevenue = Math.max(0, Number(house.weeklyOutsideRevenue) || 0);
  house.totalInHouseDiscount = Math.max(0, Number(house.totalInHouseDiscount) || 0);
  return house;
}

export function postHouseFilmsFinished(s) {
  return Math.max(0, Number(s?.corporate?.postHouse?.filmsFinished) || 0);
}

export function postHouseWeeklyQuote(s) {
  const facilities = ownedPostSoundFacilityCount(s);
  const films = postHouseFilmsFinished(s);
  const facilityScore = diminishing(facilities, 3);
  const filmScore = diminishing(films, 6);
  const gross = Math.round(28 * facilityScore + 18 * filmScore);
  const costs = Math.round(gross * 0.35);
  const net = Math.min(32, Math.max(0, gross - costs));
  return { facilities, films, facilityScore, filmScore, gross, costs, net };
}

export function recordPostHouseFilmFinished(s, discountSaved = 0) {
  if (!hasActiveOperatingDivision(s, POST_HOUSE_KIND)) return null;
  const house = ensurePostHouseState(s);
  house.filmsFinished += 1;
  house.totalInHouseDiscount += Math.max(0, Number(discountSaved) || 0);
  return house;
}

export function tickOperatingDivisionBenefits(s, pay) {
  const benefits = operatingDivisionBenefits(s);
  const house = s?.corporate ? ensurePostHouseState(s) : null;
  if (!benefits.weeklyOutsideClientWork) {
    if (house) house.weeklyOutsideRevenue = 0;
    return { paid: 0, quote: postHouseWeeklyQuote(s) };
  }
  const quote = postHouseWeeklyQuote(s);
  if (house) house.weeklyOutsideRevenue = quote.net;
  if (quote.net > 0 && typeof pay === "function") {
    pay(s, null, POST_HOUSE_LEDGER_LABEL, quote.net, true);
    if (house) house.totalOutsideRevenue += quote.net;
  }
  return { paid: quote.net, quote };
}
