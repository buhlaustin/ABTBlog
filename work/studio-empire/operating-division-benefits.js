export const POST_HOUSE_KIND = "Post-Production & VFX House";
export const TV_STUDIO_KIND = "Television Studio";
export const IP_ARM_KIND = "IP, Licensing & Consumer Products Arm";
export const VENUES_KIND = "Entertainment & Venues Division";
export const TECH_KIND = "Technology & R&D Division";
export const FACILITIES_KIND = "Studio Facilities & Lots Division";
export const GAMING_KIND = "Interactive & Gaming Division";
export const DISTRIBUTION_ARM_KIND = "Distribution Arm";
export const MARKETING_AGENCY_KIND = "Marketing & Publicity Agency";
export const MUSIC_LABEL_KIND = "Music & Soundtrack Label";
export const HOME_ENTERTAINMENT_KIND = "Home Entertainment Division";
export const INTERNATIONAL_SALES_KIND = "International Sales Agency";
export const TALENT_AGENCY_KIND = "Talent & Casting Agency";
export const FILM_FINANCE_KIND = "Film Finance Arm";

export const POST_HOUSE_SPEND_DISCOUNT = 0.15;
export const POST_HOUSE_QUALITY_BONUS = 2;
export const POST_HOUSE_CAPACITY_BONUS = 1;
export const POST_HOUSE_LEDGER_LABEL = "Post-production house · outside client work";
export const POST_HOUSE_COST_LABEL = "Post-production house · client work costs";
export const POST_HOUSE_DISCOUNT_KEYS = ["editing", "effects", "sound"];

export const TV_STUDIO_COST_DISCOUNT = 0.1;
export const TV_STUDIO_QUALITY_BONUS = 2;
export const IP_ARM_INCOME_BOOST = 0.15;
export const GAMING_LICENSE_BOOST = 0.25;
export const VENUES_EXHIBITOR_BOOST = 0.1;
export const VENUES_PREMIUM_RECEIPT_BOOST = 0.03;
export const TECH_RESEARCH_SPEED = 1.25;
export const TECH_LICENSE_BOOST = 0.1;
export const FACILITIES_UPKEEP_DISCOUNT = 0.15;
export const FACILITIES_LEASE_BOOST = 0.15;
export const DISTRIBUTION_FEE_CUT = 0.1;

export const MARKETING_SPEND_DISCOUNT = 0.15;
export const MARKETING_TRAILER_BOOST = 0.08;
export const MARKETING_SOCIAL_BOOST = 4;
export const MARKETING_AGENCY_LEDGER_LABEL = "Marketing agency · outside client fees";
export const MARKETING_AGENCY_COST_LABEL = "Marketing agency · client work costs";

export const MUSIC_SOUND_DISCOUNT = 0.1;
export const SOUNDTRACK_ROYALTY_RATE = 0.012;
export const SOUNDTRACK_ROYALTY_HALF_LIFE = 26;
export const SOUNDTRACK_LEDGER_LABEL = "Music label · soundtrack royalties";

export const HOME_ENTERTAINMENT_BOOST = 0.15;

export const INTERNATIONAL_BOX_OFFICE_BOOST = 0.05;
export const INTERNATIONAL_FEE_CUT = 0.08;

export const TALENT_QUOTE_DISCOUNT = 0.08;
export const CASTING_SPEED_WEEKS = 2;

export const FINANCE_RATE_CUT = 0.01;

export const DIVISION_OVERHEAD_LABEL_PREFIX = "Operating division overhead · ";

const POST_FACILITY_TYPES = new Set([
  "vfx_facility",
  "recording_studio",
  "post_facility",
  "foley_atmos_stage",
  "color_di_suite",
  "screening_theater",
]);

// Weekly overhead in $K. Modest versus a $250K founding cost, heavy if every
// division opens before the studio has the matching income.
export const OPERATING_DIVISION_WEEKLY_OVERHEAD = {
  [TV_STUDIO_KIND]: 14,
  [IP_ARM_KIND]: 11,
  [VENUES_KIND]: 12,
  [TECH_KIND]: 13,
  [FACILITIES_KIND]: 9,
  [GAMING_KIND]: 11,
  [POST_HOUSE_KIND]: 6,
  [DISTRIBUTION_ARM_KIND]: 14,
  [MARKETING_AGENCY_KIND]: 12,
  [MUSIC_LABEL_KIND]: 8,
  [HOME_ENTERTAINMENT_KIND]: 10,
  [INTERNATIONAL_SALES_KIND]: 11,
  [TALENT_AGENCY_KIND]: 9,
  [FILM_FINANCE_KIND]: 13,
};

export const OPERATING_DIVISION_BENEFIT_SPECS = {
  [POST_HOUSE_KIND]: {
    postSpendDiscount: POST_HOUSE_SPEND_DISCOUNT,
    postQualityBonus: POST_HOUSE_QUALITY_BONUS,
    postCapacityBonus: POST_HOUSE_CAPACITY_BONUS,
    weeklyOutsideClientWork: true,
    summary: "Post costs 15% less, +1 slot, +2 quality, client work",
  },
  [TV_STUDIO_KIND]: {
    tvCostDiscount: TV_STUDIO_COST_DISCOUNT,
    tvQualityBonus: TV_STUDIO_QUALITY_BONUS,
    summary: "Shows cost 10% less, +2 quality",
  },
  [IP_ARM_KIND]: {
    ipIncomeBoost: IP_ARM_INCOME_BOOST,
    summary: "+15% IP licensing and royalties (excl. games)",
  },
  [VENUES_KIND]: {
    exhibitorLicenseBoost: VENUES_EXHIBITOR_BOOST,
    premiumReceiptBoost: VENUES_PREMIUM_RECEIPT_BOOST,
    summary: "+10% cinema-chain licenses, +3% receipts on premium releases",
  },
  [TECH_KIND]: {
    researchSpeed: TECH_RESEARCH_SPEED,
    techLicenseBoost: TECH_LICENSE_BOOST,
    summary: "Research 20% faster, tech licenses +10%",
  },
  [FACILITIES_KIND]: {
    facilityUpkeepDiscount: FACILITIES_UPKEEP_DISCOUNT,
    facilityLeaseBoost: FACILITIES_LEASE_BOOST,
    summary: "Upkeep 15% lower, lease income 15% higher",
  },
  [GAMING_KIND]: {
    gameLicenseBoost: GAMING_LICENSE_BOOST,
    summary: "+25% video game license income",
  },
  [DISTRIBUTION_ARM_KIND]: {
    distributionFeeCut: DISTRIBUTION_FEE_CUT,
    selfDistributionReach: true,
    summary: "Wider self-distribution, 10% lower distributor fees",
  },
  [MARKETING_AGENCY_KIND]: {
    marketingSpendDiscount: MARKETING_SPEND_DISCOUNT,
    trailerViewsBoost: MARKETING_TRAILER_BOOST,
    socialEngagementBoost: MARKETING_SOCIAL_BOOST,
    weeklyOutsideClientFees: true,
    summary: "Marketing 15% cheaper, trailer and social lift, client fees",
  },
  [MUSIC_LABEL_KIND]: {
    soundPostDiscount: MUSIC_SOUND_DISCOUNT,
    soundtrackRoyalties: true,
    summary: "Sound and score 10% cheaper, soundtrack royalties",
  },
  [HOME_ENTERTAINMENT_KIND]: {
    homeEntertainmentBoost: HOME_ENTERTAINMENT_BOOST,
    summary: "Home video and digital +15%",
  },
  [INTERNATIONAL_SALES_KIND]: {
    internationalBoxOfficeBoost: INTERNATIONAL_BOX_OFFICE_BOOST,
    internationalFeeCut: INTERNATIONAL_FEE_CUT,
    summary: "International box office +5%, lower overseas fees",
  },
  [TALENT_AGENCY_KIND]: {
    talentQuoteDiscount: TALENT_QUOTE_DISCOUNT,
    castingSpeedWeeks: CASTING_SPEED_WEEKS,
    summary: "Talent quotes 8% cheaper, faster casting",
  },
  [FILM_FINANCE_KIND]: {
    financeRateCut: FINANCE_RATE_CUT,
    summary: "Production and acquisition interest 1 point lower",
  },
};

const EMPTY_BENEFITS = {
  postSpendDiscount: 0,
  postQualityBonus: 0,
  postCapacityBonus: 0,
  weeklyOutsideClientWork: false,
  tvCostDiscount: 0,
  tvQualityBonus: 0,
  ipIncomeBoost: 0,
  gameLicenseBoost: 0,
  exhibitorLicenseBoost: 0,
  premiumReceiptBoost: 0,
  researchSpeed: 1,
  techLicenseBoost: 0,
  facilityUpkeepDiscount: 0,
  facilityLeaseBoost: 0,
  distributionFeeCut: 0,
  marketingSpendDiscount: 0,
  trailerViewsBoost: 0,
  socialEngagementBoost: 0,
  weeklyOutsideClientFees: false,
  soundPostDiscount: 0,
  soundtrackRoyalties: false,
  homeEntertainmentBoost: 0,
  internationalBoxOfficeBoost: 0,
  internationalFeeCut: 0,
  talentQuoteDiscount: 0,
  castingSpeedWeeks: 0,
  financeRateCut: 0,
  activeKinds: [],
};

function diminishing(count, halfLife) {
  const n = Math.max(0, Number(count) || 0);
  return n / (n + halfLife);
}

export function roundMoney(amount) {
  return Math.max(0, Math.round(Number(amount) || 0));
}

export function boostAmount(amount, boost) {
  const b = Math.max(0, Number(boost) || 0);
  if (!b) return amount;
  return roundMoney(roundMoney(amount) * (1 + b));
}

export function cutAmount(amount, cut) {
  const c = Math.max(0, Math.min(0.9, Number(cut) || 0));
  if (!c) return amount;
  return roundMoney(roundMoney(amount) * (1 - c));
}

export function hasActiveOperatingDivision(s, kind) {
  return (s?.corporate?.subsidiaries || []).some(
    (sub) => sub && sub.active !== false && sub.kind === kind,
  );
}

export function activeOperatingDivisionKinds(s) {
  const kinds = new Set();
  for (const sub of s?.corporate?.subsidiaries || []) {
    if (!sub || sub.active === false) continue;
    if (OPERATING_DIVISION_BENEFIT_SPECS[sub.kind]) kinds.add(sub.kind);
  }
  return kinds;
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
    benefits.tvCostDiscount = Math.max(benefits.tvCostDiscount, spec.tvCostDiscount || 0);
    benefits.tvQualityBonus = Math.max(benefits.tvQualityBonus, spec.tvQualityBonus || 0);
    benefits.ipIncomeBoost = Math.max(benefits.ipIncomeBoost, spec.ipIncomeBoost || 0);
    benefits.gameLicenseBoost = Math.max(benefits.gameLicenseBoost, spec.gameLicenseBoost || 0);
    benefits.exhibitorLicenseBoost = Math.max(benefits.exhibitorLicenseBoost, spec.exhibitorLicenseBoost || 0);
    benefits.premiumReceiptBoost = Math.max(benefits.premiumReceiptBoost, spec.premiumReceiptBoost || 0);
    benefits.researchSpeed = Math.max(benefits.researchSpeed, spec.researchSpeed || 1);
    benefits.techLicenseBoost = Math.max(benefits.techLicenseBoost, spec.techLicenseBoost || 0);
    benefits.facilityUpkeepDiscount = Math.max(benefits.facilityUpkeepDiscount, spec.facilityUpkeepDiscount || 0);
    benefits.facilityLeaseBoost = Math.max(benefits.facilityLeaseBoost, spec.facilityLeaseBoost || 0);
    benefits.distributionFeeCut = Math.max(benefits.distributionFeeCut, spec.distributionFeeCut || 0);
    benefits.marketingSpendDiscount = Math.max(benefits.marketingSpendDiscount, spec.marketingSpendDiscount || 0);
    benefits.trailerViewsBoost = Math.max(benefits.trailerViewsBoost, spec.trailerViewsBoost || 0);
    benefits.socialEngagementBoost = Math.max(benefits.socialEngagementBoost, spec.socialEngagementBoost || 0);
    benefits.weeklyOutsideClientFees = benefits.weeklyOutsideClientFees || Boolean(spec.weeklyOutsideClientFees);
    benefits.soundPostDiscount = Math.max(benefits.soundPostDiscount, spec.soundPostDiscount || 0);
    benefits.soundtrackRoyalties = benefits.soundtrackRoyalties || Boolean(spec.soundtrackRoyalties);
    benefits.homeEntertainmentBoost = Math.max(benefits.homeEntertainmentBoost, spec.homeEntertainmentBoost || 0);
    benefits.internationalBoxOfficeBoost = Math.max(benefits.internationalBoxOfficeBoost, spec.internationalBoxOfficeBoost || 0);
    benefits.internationalFeeCut = Math.max(benefits.internationalFeeCut, spec.internationalFeeCut || 0);
    benefits.talentQuoteDiscount = Math.max(benefits.talentQuoteDiscount, spec.talentQuoteDiscount || 0);
    benefits.castingSpeedWeeks = Math.max(benefits.castingSpeedWeeks, spec.castingSpeedWeeks || 0);
    benefits.financeRateCut = Math.max(benefits.financeRateCut, spec.financeRateCut || 0);
  }
  return benefits;
}

export function operatingDivisionBenefitSummary(kind) {
  return OPERATING_DIVISION_BENEFIT_SPECS[kind]?.summary || "";
}

export function operatingDivisionWeeklyOverhead(kind) {
  return Math.max(0, Number(OPERATING_DIVISION_WEEKLY_OVERHEAD[kind]) || 0);
}

export function operatingDivisionOverheadKinds(s) {
  return [...activeOperatingDivisionKinds(s)].filter((kind) => operatingDivisionWeeklyOverhead(kind) > 0);
}

export function operatingDivisionWeeklyOverheadTotal(s) {
  return operatingDivisionOverheadKinds(s).reduce((n, kind) => n + operatingDivisionWeeklyOverhead(kind), 0);
}

export function discountedPostSpend(amount, discount) {
  return cutAmount(amount, discount);
}

export function ipLicenseIncomeBoost(s, category) {
  const benefits = operatingDivisionBenefits(s);
  if (category === "video_game") return benefits.gameLicenseBoost || 0;
  return benefits.ipIncomeBoost || 0;
}

export function boostedIpLicenseIncome(s, category, amount) {
  return boostAmount(amount, ipLicenseIncomeBoost(s, category));
}

export function showAssignedToTvStudio(s, show) {
  if (!show || show.subsidiaryId == null || show.subsidiaryId === "") return false;
  if (!hasActiveOperatingDivision(s, TV_STUDIO_KIND)) return false;
  const sub = (s.corporate?.subsidiaries || []).find((x) => x && String(x.id) === String(show.subsidiaryId));
  return Boolean(sub && sub.active !== false && sub.kind === TV_STUDIO_KIND);
}

export function tvStudioProductionCharge(s, show, amount) {
  const n = roundMoney(amount);
  if (!showAssignedToTvStudio(s, show)) return n;
  return cutAmount(n, TV_STUDIO_COST_DISCOUNT);
}

export function tvStudioQualityBonus(s, show) {
  return showAssignedToTvStudio(s, show) ? TV_STUDIO_QUALITY_BONUS : 0;
}

export function discountedFacilityUpkeep(s, amount) {
  return cutAmount(amount, operatingDivisionBenefits(s).facilityUpkeepDiscount);
}

export function boostedFacilityLeaseIncome(s, amount) {
  return boostAmount(amount, operatingDivisionBenefits(s).facilityLeaseBoost);
}

export function boostedTechLicenseIncome(s, amount) {
  return boostAmount(amount, operatingDivisionBenefits(s).techLicenseBoost);
}

export function boostedExhibitorLicenseIncome(s, amount) {
  return boostAmount(amount, operatingDivisionBenefits(s).exhibitorLicenseBoost);
}

export function researchSpeedMultiplier(s) {
  return operatingDivisionBenefits(s).researchSpeed || 1;
}

export function agreementCoversInternational(agreement) {
  if (!agreement) return false;
  return agreement.territories?.international === true || agreement.terms?.international === true;
}

export function effectiveDistributionFee(s, fee, agreement = null) {
  const stored = Math.max(0, Number(fee) || 0);
  const benefits = operatingDivisionBenefits(s);
  let cut = benefits.distributionFeeCut || 0;
  if (agreementCoversInternational(agreement)) cut += benefits.internationalFeeCut || 0;
  cut = Math.max(0, Math.min(0.9, cut));
  if (!stored || !cut) return stored;
  return Math.round(stored * (1 - cut) * 1000) / 1000;
}

export function discountedMarketingSpend(s, amount) {
  return cutAmount(amount, operatingDivisionBenefits(s).marketingSpendDiscount);
}

export function boostedTrailerViews(s, views) {
  const n = Math.max(0, Number(views) || 0);
  const boost = operatingDivisionBenefits(s).trailerViewsBoost || 0;
  if (!boost) return n;
  return Math.round(n * (1 + boost) * 10) / 10;
}

export function boostedSocialEngagement(s, social) {
  const n = Math.max(0, Number(social) || 0);
  const boost = operatingDivisionBenefits(s).socialEngagementBoost || 0;
  if (!boost) return n;
  return Math.min(100, Math.round(n + boost));
}

export function discountedSoundPostSpend(s, amount) {
  return cutAmount(amount, operatingDivisionBenefits(s).soundPostDiscount);
}

export function boostedHomeEntertainmentIncome(s, amount) {
  return boostAmount(amount, operatingDivisionBenefits(s).homeEntertainmentBoost);
}

export function boostedInternationalGross(s, amount) {
  const n = Math.max(0, Math.round(Number(amount) || 0));
  const boost = operatingDivisionBenefits(s).internationalBoxOfficeBoost || 0;
  if (!boost) return n;
  return Math.round(n * (1 + boost));
}

export function discountedTalentQuote(s, amount) {
  const n = Math.max(0, Number(amount) || 0);
  if (!n) return 0;
  const cut = operatingDivisionBenefits(s).talentQuoteDiscount || 0;
  if (!cut) return n;
  return Math.max(1, Math.ceil(n * (1 - cut)));
}

export function castingSpeedWeeks(s) {
  let speed = 0;
  for (const sub of s?.corporate?.subsidiaries || []) {
    if (!sub || sub.active === false) continue;
    const spec = OPERATING_DIVISION_BENEFIT_SPECS[sub.kind];
    if (spec?.castingSpeedWeeks) speed = Math.max(speed, Number(spec.castingSpeedWeeks) || 0);
  }
  return speed;
}

export function talentAvailableWeek(s, until) {
  const bookedUntil = Math.max(0, Number(until) || 0);
  const speed = castingSpeedWeeks(s);
  if (!speed) return bookedUntil;
  return Math.max(0, bookedUntil - speed);
}

export function financeArmAdjustedRate(s, rate, { floor = 0, cap = Infinity } = {}) {
  const n = Math.max(0, Number(rate) || 0);
  const cut = operatingDivisionBenefits(s).financeRateCut || 0;
  if (!cut) return Math.min(cap, Math.max(Math.max(0, floor), n));
  const next = n - cut;
  const adjFloor = Math.max(0, (Number(floor) || 0) - cut);
  return Math.min(cap, Math.max(adjFloor, next, 0));
}

export function financeArmAdjustedInterest(s, charged, impliedApr) {
  const amount = Math.max(0, Number(charged) || 0);
  if (!amount) return 0;
  const cut = operatingDivisionBenefits(s).financeRateCut || 0;
  if (!cut) return amount;
  const apr = Math.max(0, Number(impliedApr) || 0);
  if (!apr) return amount;
  const nextApr = Math.max(0, apr - cut);
  return Math.max(0, Math.round(amount * (nextApr / apr)));
}

function playerReleasedFilmCount(s) {
  return (s?.films || []).filter(
    (f) => f && f.company == null && f.release != null && f.release <= (s.week || 0),
  ).length;
}

export function ensureMarketingAgencyState(s) {
  if (!s) return null;
  s.corporate ??= {};
  const agency = (s.corporate.marketingAgency ??= {});
  agency.totalOutsideRevenue = Math.max(0, Number(agency.totalOutsideRevenue) || 0);
  agency.weeklyOutsideRevenue = Math.max(0, Number(agency.weeklyOutsideRevenue) || 0);
  return agency;
}

export function marketingAgencyWeeklyQuote(s) {
  const films = playerReleasedFilmCount(s);
  const filmScore = diminishing(films, 5);
  const gross = Math.round(28 * filmScore);
  const costs = Math.round(gross * 0.35);
  const net = Math.min(24, Math.max(0, gross - costs));
  return { films, filmScore, gross, costs, net };
}

export function soundtrackRoyaltyTaper(weeksSinceRelease) {
  const weeks = Math.max(0, Number(weeksSinceRelease) || 0);
  return 1 / (1 + weeks / SOUNDTRACK_ROYALTY_HALF_LIFE);
}

export function soundtrackRoyaltyForFilm(s, f) {
  if (!f || f.company != null) return 0;
  if (f.release == null || f.release > (s?.week || 0)) return 0;
  const weeks = Math.max(0, (s.week || 0) - f.release);
  const taper = soundtrackRoyaltyTaper(weeks);
  const weeklyGross = Math.max(0, Number(f.weekly?.at(-1)?.total) || 0);
  const catalogGross = Math.max(0, (Number(f.dom) || 0) + (Number(f.int) || 0));
  const inTheaters = f.stage === "In theaters" && weeklyGross > 0;
  const base = inTheaters ? weeklyGross : catalogGross / 520;
  return Math.max(0, Math.round(base * SOUNDTRACK_ROYALTY_RATE * taper));
}

export function soundtrackRoyaltyTotal(s) {
  return (s?.films || []).reduce((n, f) => n + soundtrackRoyaltyForFilm(s, f), 0);
}

const PREMIUM_FORMAT_NAMES = new Set([
  "IMAX",
  "Dolby Cinema",
  "3D",
  "4DX",
  "NovuxVision",
  "Novux VR",
  "Novux Immersion",
]);

export function premiumFormatReceiptBoost(s, formats) {
  const boost = operatingDivisionBenefits(s).premiumReceiptBoost || 0;
  if (!boost) return 0;
  return (formats || []).some((fmt) => PREMIUM_FORMAT_NAMES.has(fmt)) ? boost : 0;
}

export function ownedPostSoundFacilityCount(s) {
  const assets = s?.realEstate?.assets || [];
  let count = 0;
  for (const asset of assets) {
    if (!asset || asset.status !== "Operational" || asset.ownership !== "Owned") continue;
    if (POST_FACILITY_TYPES.has(asset.type)) count += 1;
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
  const gross = Math.round(46 * facilityScore + 22 * filmScore);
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
  let paid = 0;
  let quote = postHouseWeeklyQuote(s);
  if (!benefits.weeklyOutsideClientWork) {
    if (house) house.weeklyOutsideRevenue = 0;
  } else {
    quote = postHouseWeeklyQuote(s);
    if (house) house.weeklyOutsideRevenue = quote.net;
    if (quote.gross > 0 && typeof pay === "function") {
      pay(s, null, POST_HOUSE_LEDGER_LABEL, quote.gross, true);
      if (quote.costs > 0) pay(s, null, POST_HOUSE_COST_LABEL, -quote.costs, true);
      if (house) house.totalOutsideRevenue += quote.net;
      paid = quote.net;
    }
  }
  const agency = s?.corporate ? ensureMarketingAgencyState(s) : null;
  let agencyQuote = marketingAgencyWeeklyQuote(s);
  if (!benefits.weeklyOutsideClientFees) {
    if (agency) agency.weeklyOutsideRevenue = 0;
  } else {
    agencyQuote = marketingAgencyWeeklyQuote(s);
    if (agency) agency.weeklyOutsideRevenue = agencyQuote.net;
    if (agencyQuote.gross > 0 && typeof pay === "function") {
      pay(s, null, MARKETING_AGENCY_LEDGER_LABEL, agencyQuote.gross, true);
      if (agencyQuote.costs > 0) pay(s, null, MARKETING_AGENCY_COST_LABEL, -agencyQuote.costs, true);
      if (agency) agency.totalOutsideRevenue += agencyQuote.net;
    }
  }
  if (benefits.soundtrackRoyalties && typeof pay === "function") {
    for (const film of s.films || []) {
      const royalty = soundtrackRoyaltyForFilm(s, film);
      if (royalty > 0) pay(s, film, SOUNDTRACK_LEDGER_LABEL, royalty, true);
    }
  }
  if (typeof pay === "function") {
    for (const kind of operatingDivisionOverheadKinds(s)) {
      const overhead = operatingDivisionWeeklyOverhead(kind);
      if (overhead > 0) pay(s, null, DIVISION_OVERHEAD_LABEL_PREFIX + kind, -overhead, true);
    }
  }
  return { paid, quote, agencyQuote };
}
