// Dynamic rival-studio M&A valuation derived from fundamentals (all amounts in $K).
//
// Equity Buyout Price = Operating Value + Library & IP Portfolio + Streaming Platform
//                       + Cash Reserves − Assumed Debt + Control Premium
//
// Nothing here is a hardcoded buyout price: every component is computed from the
// studio's live box office, catalog, franchises, streaming platform, cash and leverage.

import { sum } from "./world.js";

import {
  simDate,
  historicalStudioLibrary,
  historicalValuationScale,
  eligibleHistoricalFilms,
} from "./history.js";
import { STREAMING_PLATFORMS, platformLive, platformName } from "./streamers.js";
import { ownedMarketplaceIpForStudio } from "./ma-owned-ip.js";

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// Structural tier economics. Multiples are EV/EBITDA-style operating multiples.
const TIER_ECON = {
  Indie: { mult: 6.0, margin: 0.14, libRate: 0.1, franchiseK: 25000, leverage: 0.12, premium: 0.2, cashFloorK: 40000, opFloorK: 30000, libFloorK: 60000 },
  "Boutique Subsidiary": { mult: 6.5, margin: 0.15, libRate: 0.11, franchiseK: 30000, leverage: 0.12, premium: 0.2, cashFloorK: 60000, opFloorK: 40000, libFloorK: 80000 },
  "Mid-Major": { mult: 8.0, margin: 0.16, libRate: 0.2, franchiseK: 150000, leverage: 0.32, premium: 0.25, cashFloorK: 150000, opFloorK: 150000, libFloorK: 2200000 },
  "Mid-Major Subsidiary": { mult: 8.0, margin: 0.16, libRate: 0.2, franchiseK: 150000, leverage: 0.25, premium: 0.25, cashFloorK: 150000, opFloorK: 150000, libFloorK: 2200000 },
  "Major Subsidiary": { mult: 11.0, margin: 0.24, libRate: 0.22, franchiseK: 300000, leverage: 0.12, premium: 0.28, cashFloorK: 300000, opFloorK: 400000, libFloorK: 8000000 },
  Major: { mult: 11.0, margin: 0.22, libRate: 0.40, franchiseK: 350000, leverage: 0.2, premium: 0.3, cashFloorK: 400000, opFloorK: 500000, libFloorK: 17500000 },
};

// Flagship studio that carries its parent conglomerate's streaming platform in a buyout.
const STREAMING_FLAGSHIP = {
  disney: "Walt Disney Pictures",
  hbomax: "Warner Bros. Pictures",
  peacock: "Universal Pictures",
  paramount: "Paramount Pictures",
  prime: "Metro-Goldwyn-Mayer",
};
// Amazon's Prime Video is a retail-bundled platform; only the studio-attributable share is valued.
const STREAMING_ATTRIBUTION = { prime: 0.12 };
const STREAMING_VALUE_PER_SUB_K = 0.3; // $300 per paid subscriber

// Conglomerate-scale assets held at the flagship label (parks/consumer-products halo,
// television & distribution arms). Scaled by era and by the flagship's own momentum.
const CONGLOMERATE_FLAGSHIP = {
  "Walt Disney Pictures": { baseK: 125000000, label: "Walt Disney Company conglomerate assets (parks, consumer products, TV networks)" },
};

const MEGA_THRESHOLD_K = 100000000; // $100B standalone enterprise value => Mega-Conglomerate

function roundK(v, step = 1000) {
  return Math.max(0, Math.round((Number(v) || 0) / step) * step);
}

function ceilK(v, step = 1000) {
  return Math.max(0, Math.ceil((Number(v) || 0) / step) * step);
}

function tierEcon(tier) {
  return TIER_ECON[tier] || TIER_ECON["Mid-Major"];
}

export function rivalStudioFundamentals(s, companyIndex) {
  const idx = Number(companyIndex);
  const company = s.companies?.[idx];
  if (!company) return null;
  const { year } = simDate(s);
  const week = s.week || 0;
  const hist = historicalStudioLibrary(s, company.label);
  const histFilms = eligibleHistoricalFilms(s).filter((f) => f.studio === company.label);
  const simFilms = (s.competition || []).filter((x) => x.company === idx && (x.release ?? 0) <= week);
  const grossOf = (x) => (x.dom || 0) + (x.int || 0);

  // Trailing 3-year annualized worldwide box office (historical pre-start + simulated).
  const recentHist = sum(histFilms.filter((f) => f.year >= year - 3 && f.year < year), (f) => f.gross || 0);
  const recentSim = sum(simFilms.filter((x) => (x.release ?? 0) > week - 156), grossOf);
  const recentAnnualGross = Math.round(recentHist / 3 + recentSim / Math.max(1, Math.min(3, week / 52 + 1))) ;
  // Prior 3-year window for momentum.
  const priorHist = sum(histFilms.filter((f) => f.year >= year - 6 && f.year < year - 3), (f) => f.gross || 0);
  const priorSim = sum(simFilms.filter((x) => (x.release ?? 0) <= week - 156 && (x.release ?? 0) > week - 312), grossOf);
  const priorAnnualGross = Math.round(priorHist / 3 + priorSim / 3);

  const simGross = sum(simFilms, grossOf);
  const lifetimeGross = (hist.lifetimeGross || 0) + simGross;
  const filmCount = hist.count + simFilms.length;
  const franchiseNames = new Set((company.brands || []).map((b) => b.title));
  for (const fn of hist.franchises || []) franchiseNames.add(fn);
  const franchiseRecognition = (company.brands || []).length
    ? sum(company.brands, (b) => b.recognition || 60) / company.brands.length
    : 70;

  return {
    idx,
    company,
    year,
    tier: hist.tier || "Mid-Major",
    prestige: company.prestige || 50,
    recentAnnualGross,
    priorAnnualGross,
    lifetimeGross,
    filmCount,
    franchiseCount: franchiseNames.size,
    franchiseRecognition,
    hist,
  };
}

function streamingFor(s, label, year) {
  const { month } = simDate(s);
  for (const [pid, flagship] of Object.entries(STREAMING_FLAGSHIP)) {
    if (flagship !== label) continue;
    const def = STREAMING_PLATFORMS.find((p) => p.id === pid);
    if (!def || !platformLive(def, year, month)) return null;
    const live = (s.empire?.networks || []).find((n) => n && n.platformId === pid);
    let subs;
    if (live && typeof live.subs === "number") subs = live.subs;
    else {
      const ageYears = Math.max(0, (year * 12 + month - (def.launch.year * 12 + def.launch.month)) / 12);
      subs = Math.round(def.subs * (1 + Math.min(1.5, ageYears * 0.12)));
    }
    const attribution = STREAMING_ATTRIBUTION[pid] ?? 1;
    return {
      platformId: pid,
      name: platformName(def, year, month),
      subscribers: subs,
      attribution,
      valueK: roundK(subs * STREAMING_VALUE_PER_SUB_K * attribution, 1000),
    };
  }
  return null;
}

export function computeRivalStudioValuation(s, companyIndex, opts = {}) {
  const f = rivalStudioFundamentals(s, companyIndex);
  if (!f) return null;
  const { company, year, tier } = f;
  const econ = tierEcon(tier);
  const eraScale = historicalValuationScale(year);
  const label = company.label;

  // Momentum: trailing 3y vs prior 3y box office (-1..+1), neutral when no history.
  const momentum = f.priorAnnualGross > 0
    ? clamp((f.recentAnnualGross - f.priorAnnualGross) / f.priorAnnualGross, -0.6, 0.6)
    : f.recentAnnualGross > 0 ? 0.1 : -0.2;

  // 1. Operating value: annual studio revenue (theatrical rentals ~45% of WW gross +
  //    library/TV licensing) -> EBITDA -> tier multiple adjusted for momentum.
  const theatricalRevenue = f.recentAnnualGross * 0.45;
  const licensingRevenue = f.lifetimeGross * 0.012 + f.filmCount * 600 + f.franchiseCount * 4000;
  const annualRevenue = Math.round(theatricalRevenue + licensingRevenue);
  let margin = econ.margin + momentum * 0.08;
  const cashRaw = typeof company.workingCapital === "number" ? company.workingCapital : null;
  const cashStrained = cashRaw != null && cashRaw < 0;
  if (cashStrained) margin -= 0.06;
  margin = clamp(margin, 0.03, 0.35);
  const ebitda = Math.round(annualRevenue * margin);
  const hasTrackRecord = f.lifetimeGross > 0 || f.filmCount > 0;
  const distressed =
    momentum <= -0.35 ||
    cashStrained ||
    (hasTrackRecord && f.recentAnnualGross <= 0 && f.lifetimeGross < 500000 && (tier === "Indie" || tier === "Boutique Subsidiary"));
  let multiple = econ.mult * (1 + momentum * 0.35);
  if (distressed) multiple *= 0.7;
  multiple = Math.round(multiple * 10) / 10;
  const operatingValue = roundK(Math.max(econ.opFloorK * eraScale, ebitda * multiple), 1000);

  // 2. Library & IP portfolio: released catalog + active franchises (+ conglomerate assets at flagship).
  const prestigeFactor = 0.8 + clamp(f.prestige, 20, 100) / 250;
  const recognitionFactor = 0.85 + clamp(f.franchiseRecognition, 0, 100) / 400;
  const catalogValue = f.lifetimeGross * econ.libRate * prestigeFactor;
  const franchiseValue = f.franchiseCount * econ.franchiseK * eraScale * recognitionFactor * (1 + momentum * 0.25);
  const conglomerate = CONGLOMERATE_FLAGSHIP[label];
  const conglomerateValue = conglomerate
    ? conglomerate.baseK * eraScale * clamp(1 + momentum * 0.3, 0.8, 1.25)
    : 0;
  // Structural library floor: a studio of this standing carries a baseline catalog even when the
  // timeline has no tracked historical films (fictional timeline) or the label predates its hits.
  const genericLibraryValue = roundK(
    Math.max(catalogValue + franchiseValue, (econ.libFloorK || 0) * eraScale) + conglomerateValue,
    1000,
  );
  const ownedIp = ownedMarketplaceIpForStudio(s, f.idx);
  const ownedIpValue = Math.max(0, Math.round(ownedIp.totalK) || 0);
  const catalogOnlyValue = roundK(catalogValue, 1000);
  // Real-world rights are worth at least what the IP Marketplace charges to buy
  // them one by one; keep the film catalog on top of that floor.
  const libraryValue = Math.max(
    genericLibraryValue,
    ceilK(ownedIpValue + catalogOnlyValue, 1000),
  );

  // 3. Streaming / DTC platform (flagship only, once launched).
  const streaming = streamingFor(s, label, year);
  const streamingValue = streaming ? streaming.valueK : 0;

  // 4. Balance sheet: cash reserves and debt.
  const cashReserves = roundK(cashRaw != null ? Math.max(0, cashRaw) : econ.cashFloorK * eraScale, 1000);
  const assetsBeforeDebt = operatingValue + libraryValue + streamingValue;
  let leverage = econ.leverage;
  const isConglomerateFlagship = label in CONGLOMERATE_FLAGSHIP;
  // A diversified conglomerate is not a fire sale: distress compresses it less than a standalone studio.
  if (distressed) leverage += isConglomerateFlagship ? 0.05 : 0.15;
  if (cashStrained) leverage += 0.1;
  const debtOverride = opts.debtK;
  const assumedDebt = roundK(
    debtOverride != null ? debtOverride : typeof company.corporateDebt === "number" ? company.corporateDebt : assetsBeforeDebt * leverage,
    1000,
  );

  const standaloneEquity = operatingValue + libraryValue + streamingValue + cashReserves - assumedDebt;
  const enterpriseValue = operatingValue + libraryValue + streamingValue + cashReserves;

  // 5. Control / takeover premium.
  let premiumRate = econ.premium;
  if (distressed) premiumRate = Math.min(premiumRate, isConglomerateFlagship ? 0.25 : 0.12);
  else if (momentum > 0.15) premiumRate += 0.03;
  if (opts.requiresParentApproval) premiumRate += 0.05;
  premiumRate = Math.round(clamp(premiumRate, 0.08, 0.38) * 100) / 100;
  const equityBase = Math.max(standaloneEquity, Math.round(enterpriseValue * 0.1));
  const controlPremium = roundK(equityBase * premiumRate, 1000);
  let equityBuyoutPrice = Math.max(50000, roundK(equityBase + controlPremium, 1000));
  // Buying the studio cannot be cheaper than buying its marketplace IP and still
  // paying the control premium on top of that rights package.
  if (ownedIpValue > 0) {
    equityBuyoutPrice = Math.max(equityBuyoutPrice, ceilK(ownedIpValue + Math.max(controlPremium, 1000), 1000));
  }

  // Tier / distress badge.
  let badge;
  const isMega = label in CONGLOMERATE_FLAGSHIP || enterpriseValue >= MEGA_THRESHOLD_K;
  if (isMega) badge = "Mega-Conglomerate";
  else if (distressed && (tier === "Indie" || tier === "Boutique Subsidiary")) badge = "Distressed Indie";
  else if (tier === "Indie") badge = "Boutique";
  else if (tier === "Boutique Subsidiary") badge = "Boutique";
  else if (tier === "Mid-Major" || tier === "Mid-Major Subsidiary") badge = distressed ? "Distressed Mini-Major" : "Mini-Major";
  else badge = distressed ? "Distressed Major" : "Major Studio";

  return {
    tier,
    badge,
    distressed,
    momentum: Math.round(momentum * 100) / 100,
    annualRevenue,
    theatricalRevenue: Math.round(theatricalRevenue),
    licensingRevenue: Math.round(licensingRevenue),
    ebitda,
    ebitdaMargin: Math.round(margin * 1000) / 1000,
    multiple,
    operatingValue,
    libraryValue,
    ownedIpValue,
    ownedIpTitles: ownedIp.titles,
    catalogValue: roundK(catalogValue, 1000),
    franchiseValue: roundK(franchiseValue, 1000),
    conglomerateValue: roundK(conglomerateValue, 1000),
    conglomerateLabel: conglomerate?.label || null,
    streaming,
    streamingValue,
    cashReserves,
    assumedDebt,
    leverage: Math.round(leverage * 100) / 100,
    enterpriseValue,
    standaloneEquity: Math.round(standaloneEquity),
    controlPremiumRate: premiumRate,
    controlPremium,
    equityBuyoutPrice,
    eraScale,
  };
}
