// Authoritative M&A Due Diligence engine for External IP Publishers/Catalogs and Rival Studios.
// All figures are derived deterministically from live game state and strictly date-gated to simDate(s).

import { clamp, sum, date } from "./world.js";
import {
  initCorporate,
  quoteRivalStudio,
  effectiveIpCatalogPrice,
} from "./corporate.js";
import {
  simDate,
  historicalStudioLibrary,
  historicalValuationScale,
  parentAtDate,
  studioDisplayName,
  studioFranchisesAtYear,
  eligibleHistoricalFilms,
  studioExecutive,
  studioProfile,
} from "./history.js";
import { platformForStudio, activeStreamingContract } from "./streamers.js";
import { borrowingLimit } from "./finance.js";
import {
  initOwnership,
  capTable,
  currentEquityValuation,
} from "./ownership.js";
import {
  filmDbIdForSim,
  filmDbIdForHistorical,
  findDatabaseFilm,
} from "./film-database.js";
import { money } from "./currency.js";

const CORE_STRATEGIC_STUDIOS = new Set([
  "Walt Disney Pictures",
  "Marvel Studios",
  "Pixar",
  "Lucasfilm",
  "Warner Bros. Pictures",
  "Universal Pictures",
  "Columbia Pictures",
  "Paramount Pictures",
  "20th Century Studios",
]);

function roundK(v, step = 100) {
  return Math.max(0, Math.round((Number(v) || 0) / step) * step);
}

function tierOperationsProfile(tier, prestige, valScale) {
  const pScale = 0.85 + (clamp(prestige || 50, 20, 100) / 100) * 0.3;
  if (tier === "Major") {
    return {
      headcount: Math.round(680 * pScale),
      departments: {
        creative: Math.round(135 * pScale),
        production: Math.round(240 * pScale),
        marketing: Math.round(185 * pScale),
        admin: Math.round(120 * pScale),
      },
      payrollAnnualK: roundK(78000 * pScale * valScale, 500),
      soundstages: Math.round(8 * pScale),
      lotDescription: "Major full-service studio lot, backlot, and post-production campus",
      facilitiesValueK: roundK(185000 * pScale * valScale, 1000),
      facilityUpkeepAnnualK: roundK(16500 * pScale * valScale, 500),
      debtRatio: 0.14,
      ebitdaMargin: 0.29,
    };
  }
  if (tier === "Mini-Major") {
    return {
      headcount: Math.round(260 * pScale),
      departments: {
        creative: Math.round(58 * pScale),
        production: Math.round(88 * pScale),
        marketing: Math.round(68 * pScale),
        admin: Math.round(46 * pScale),
      },
      payrollAnnualK: roundK(29500 * pScale * valScale, 500),
      soundstages: Math.max(2, Math.round(4 * pScale)),
      lotDescription: "Mid-scale production lot with dedicated soundstages and distribution offices",
      facilitiesValueK: roundK(62000 * pScale * valScale, 1000),
      facilityUpkeepAnnualK: roundK(6200 * pScale * valScale, 250),
      debtRatio: 0.11,
      ebitdaMargin: 0.31,
    };
  }
  if (tier === "Boutique Subsidiary") {
    return {
      headcount: Math.round(72 * pScale),
      departments: {
        creative: Math.round(24 * pScale),
        production: Math.round(20 * pScale),
        marketing: Math.round(16 * pScale),
        admin: Math.round(12 * pScale),
      },
      payrollAnnualK: roundK(8400 * pScale * valScale, 100),
      soundstages: Math.max(1, Math.round(1.5 * pScale)),
      lotDescription: "Specialty development headquarters with leased stage access",
      facilitiesValueK: roundK(14000 * pScale * valScale, 500),
      facilityUpkeepAnnualK: roundK(1800 * pScale * valScale, 100),
      debtRatio: 0.06,
      ebitdaMargin: 0.34,
    };
  }
  // Indie
  return {
    headcount: Math.round(34 * pScale),
    departments: {
      creative: Math.round(12 * pScale),
      production: Math.round(9 * pScale),
      marketing: Math.round(7 * pScale),
      admin: Math.round(6 * pScale),
    },
    payrollAnnualK: roundK(3800 * pScale * valScale, 100),
    soundstages: prestige >= 65 ? 1 : 0,
    lotDescription: prestige >= 65
      ? "Independent studio offices with boutique soundstage"
      : "Lean independent offices (project-by-project stage rentals)",
    facilitiesValueK: roundK((prestige >= 65 ? 6500 : 2200) * valScale, 100),
    facilityUpkeepAnnualK: roundK((prestige >= 65 ? 850 : 320) * valScale, 50),
    debtRatio: 0.04,
    ebitdaMargin: 0.36,
  };
}

export function computeAcquisitionFinancingOptions(s, { price, targetName, eligible = true, eligibilityReason = "", alreadyOwned = false }) {
  initOwnership(s);
  const cap = capTable(s);
  const equityVal = Math.max(2000, currentEquityValuation(s));
  const cashOnHand = Math.max(0, Math.round(s.cash || 0));
  const unlimited = Boolean(s.mode === "Sandbox" && s.rules?.unlimited);
  const creditLimit = borrowingLimit(s);
  const currentDebt = Math.max(0, Math.round(s.debt || 0));
  const creditHeadroom = Math.max(0, creditLimit - currentDebt);
  const founderPctBefore = Number(cap.founderPct || 100);
  const maxDebtSupported = unlimited
    ? price
    : Math.max(creditHeadroom, Math.round(equityVal * 0.65));

  const presets = [
    {
      id: "all-cash",
      label: "All-Cash Close",
      subtitle: "100% Cash · Zero new debt, zero dilution",
      cashPct: 100,
      debtPct: 0,
      equityPct: 0,
    },
    {
      id: "cash-debt",
      label: "Cash + Acquisition Debt",
      subtitle: "50% Cash / 50% Senior Acquisition Bond (6.8% coupon, 5-yr term)",
      cashPct: 50,
      debtPct: 50,
      equityPct: 0,
    },
    {
      id: "blended",
      label: "Blended Cash + Debt + Equity",
      subtitle: "40% Cash / 30% Acquisition Bond / 30% Seller Equity Consideration",
      cashPct: 40,
      debtPct: 30,
      equityPct: 30,
    },
  ];

  const options = presets.map((p) => {
    const cashRequired = Math.round((price * p.cashPct) / 100);
    const debtIssued = Math.round((price * p.debtPct) / 100);
    const equityIssued = price - cashRequired - debtIssued;
    const annualDebtService = Math.round(debtIssued * 0.068);
    const rawEqPct = equityIssued > 0
      ? clamp((equityIssued / (equityVal + equityIssued)) * 100, 0.5, 45)
      : 0;
    const equityDilutionPct = Math.round(rawEqPct * 10) / 10;
    const founderPctAfter = Math.round(founderPctBefore * (1 - equityDilutionPct / 100) * 10) / 10;

    let feasible = !alreadyOwned && eligible;
    let reason = alreadyOwned
      ? "Already owned subsidiary"
      : !eligible
        ? (eligibilityReason || "Acquisition prerequisites not met")
        : "Ready to execute";

    if (feasible && !unlimited) {
      if (cashRequired > cashOnHand) {
        feasible = false;
        reason = "Short " + money(cashRequired - cashOnHand) + " cash";
      } else if (debtIssued > maxDebtSupported && p.debtPct > 0) {
        feasible = false;
        reason = "Exceeds acquisition bond capacity (" + money(maxDebtSupported) + ")";
      } else if (equityIssued > 0 && (equityIssued / (equityVal + equityIssued)) * 100 > 45) {
        feasible = false;
        reason = "Equity consideration exceeds 45% dilution cap";
      }
    }

    return {
      ...p,
      targetName,
      totalPrice: price,
      cashRequired,
      debtIssued,
      equityIssued,
      annualDebtService,
      equityDilutionPct,
      founderPctBefore,
      founderPctAfter,
      feasible,
      reason,
    };
  });

  return {
    cashOnHand,
    unlimited,
    creditLimit,
    currentDebt,
    creditHeadroom,
    acquisitionBondCapacity: maxDebtSupported,
    currentEquityValuation: equityVal,
    founderPctBefore,
    options,
  };
}

function buildRivalStudioDueDiligence(s, companyIndex) {
  const idx = Number(companyIndex);
  const company = s.companies?.[idx];
  if (!company) return null;

  const q = quoteRivalStudio(s, idx);
  if (!q) return null;

  const { year, month } = simDate(s);
  const valScale = historicalValuationScale(year);
  const hist = historicalStudioLibrary(s, company.label);
  const ops = tierOperationsProfile(q.tier, q.prestige, valScale);
  const simFilms = (s.competition || []).filter(
    (x) => x.company === idx && (x.release ?? 0) <= (s.week ?? 0),
  );
  const histFilms = eligibleHistoricalFilms(s).filter((f) => f.studio === company.label);

  // 1. Financial Performance & Valuation Breakdown (reconciles cleanly to q.price)
  const simGross = sum(simFilms, (x) => (x.dom || 0) + (x.int || 0));
  const histGross = hist.lifetimeGross || 0;
  const recentSimGross = sum(
    simFilms.filter((x) => (x.release ?? 0) >= Math.max(0, (s.week ?? 0) - 52)),
    (x) => (x.dom || 0) + (x.int || 0),
  );
  const recentHistGross = sum(
    histFilms.filter((f) => f.year >= year - 2 && f.year <= year),
    (f) => f.gross || 0,
  );
  const recentAnnualizedGross = Math.round(recentSimGross + recentHistGross / 3);

  const assumedDebt = roundK(q.price * ops.debtRatio, 500);
  const enterpriseValue = q.price + assumedDebt;
  const workingCapital = roundK(q.annualCatalogRevenue * 0.25, 100);

  const rawIpVal = roundK(
    q.brandCount *
      (q.tier === "Indie" ? 4500 : q.tier === "Boutique Subsidiary" ? 8000 : 85000) *
      valScale,
    500,
  );
  const rawLibraryVal = roundK(
    simGross * 0.08 + simFilms.length * 450 + histGross * 0.045 + hist.count * 2500,
    500,
  );
  const rawFacilitiesVal = ops.facilitiesValueK;

  // Normalize asset components so Ip + Library + Facilities + WorkingCapital + Brand - AssumedDebt === q.price
  const targetGrossAssets = q.price + assumedDebt;
  const sumKnown = rawIpVal + rawLibraryVal + rawFacilitiesVal + workingCapital;
  let ipValue = rawIpVal;
  let libraryValue = rawLibraryVal;
  let facilitiesValue = rawFacilitiesVal;
  let studioBrandValue = 0;

  if (sumKnown <= targetGrossAssets) {
    studioBrandValue = targetGrossAssets - sumKnown;
  } else {
    const scaleDown = (targetGrossAssets - workingCapital) / Math.max(1, rawIpVal + rawLibraryVal + rawFacilitiesVal);
    ipValue = Math.round(rawIpVal * scaleDown);
    libraryValue = Math.round(rawLibraryVal * scaleDown);
    facilitiesValue = Math.max(0, targetGrossAssets - workingCapital - ipValue - libraryValue);
    studioBrandValue = 0;
  }

  const estimatedAnnualRevenue = Math.max(
    q.annualCatalogRevenue,
    roundK(q.annualCatalogRevenue + recentAnnualizedGross * 0.14, 100),
  );
  const estimatedAnnualEbitda = Math.max(
    roundK(q.annualCatalogRevenue * 0.55, 100),
    roundK(estimatedAnnualRevenue * ops.ebitdaMargin, 100),
  );

  const financialPerformance = {
    askingPrice: q.price,
    enterpriseValue,
    historicalValuationScale: valScale,
    valuationBreakdown: {
      ipAndFranchises: ipValue,
      filmLibrary: libraryValue,
      facilitiesAndRealEstate: facilitiesValue,
      workingCapital,
      studioBrandAndGoodwill: studioBrandValue,
      lessAssumedDebt: assumedDebt,
      netEquityPurchasePrice: ipValue + libraryValue + facilitiesValue + workingCapital + studioBrandValue - assumedDebt,
    },
    lifetimeWorldwideGross: q.libraryGross,
    simulatedWorldwideGross: simGross,
    historicalWorldwideGross: histGross,
    recentAnnualizedBoxOffice: recentAnnualizedGross,
    annualCatalogRevenue: q.annualCatalogRevenue,
    estimatedAnnualRevenue,
    estimatedAnnualEbitda,
    impliedEbitdaMultiple:
      estimatedAnnualEbitda > 0
        ? Math.round((enterpriseValue / estimatedAnnualEbitda) * 10) / 10
        : 0,
  };

  // 2. Complete IP & Film Library (strictly date-gated + clickable Film Database IDs)
  const dateGatedFranchises = studioFranchisesAtYear(company.label, year, s.timeline);
  const mergedFranchiseSet = new Set([
    ...(company.brands || []).map((b) => b.title),
    ...dateGatedFranchises,
  ]);
  const franchises = [...mergedFranchiseSet].map((title) => {
    const simBrand = (company.brands || []).find((b) => b.title === title);
    return {
      title,
      genre: simBrand?.genre || q.focus || "Action",
      recognition: simBrand?.recognition || 72,
      source: simBrand ? "Active Studio Brand" : "Historical Franchise",
    };
  });

  const simFilmRows = simFilms.map((x) => {
    const dbId = filmDbIdForSim(x.id);
    const dbMatch = findDatabaseFilm(s, dbId);
    const relDate = simDate(s, x.release ?? 0);
    return {
      title: x.title,
      year: relDate.year,
      genre: x.genre || q.focus || "Drama",
      worldwideGross: (x.dom || 0) + (x.int || 0),
      critics: dbMatch?.rating?.criticsScore ?? Math.round(x.quality || 68),
      source: "Simulated",
      dbId: dbMatch ? dbMatch.id : dbId,
      clickable: Boolean(dbMatch),
    };
  });

  const histFilmRows = histFilms.map((f) => {
    const dbId = filmDbIdForHistorical(f.title, f.year);
    const dbMatch = findDatabaseFilm(s, dbId);
    return {
      title: f.title,
      year: f.year,
      genre: f.genre || q.focus || "Drama",
      worldwideGross: f.gross || 0,
      critics: dbMatch?.rating?.criticsScore ?? Math.round(f.quality || 72),
      source: "Historical",
      dbId: dbMatch ? dbMatch.id : dbId,
      clickable: Boolean(dbMatch),
    };
  });

  const films = [...simFilmRows, ...histFilmRows].sort(
    (a, b) => b.worldwideGross - a.worldwideGross || b.year - a.year,
  );

  const ipAndLibrary = {
    franchiseCount: franchises.length,
    franchises,
    totalFilmCount: films.length,
    historicalFilmCount: histFilmRows.length,
    simulatedFilmCount: simFilmRows.length,
    totalLibraryGross: q.libraryGross,
    films,
  };

  // 3. Existing Licensing & Streaming Obligations
  const activeContracts = [];
  for (const x of simFilms) {
    const c = activeStreamingContract(s, x);
    if (c) {
      activeContracts.push({
        title: x.title,
        platform: c.platform || "Third-party streaming licensee",
        exclusive: Boolean(c.exclusive),
        expiryWeek: c.end,
        expiryLabel: date({ ...s, week: c.end }),
        annualValueK: roundK(Math.max(150, ((x.dom || 0) + (x.int || 0)) * 0.04), 50),
        constraint: c.exclusive
          ? "Exclusive window survives acquisition until expiry"
          : "Non-exclusive license survives until expiry",
      });
    } else if ((x.rightsEnd || 0) > (s.week || 0)) {
      activeContracts.push({
        title: x.title,
        platform: x.streamingPlatform || "Third-party streaming licensee",
        exclusive: true,
        expiryWeek: x.rightsEnd,
        expiryLabel: date({ ...s, week: x.rightsEnd }),
        annualValueK: roundK(Math.max(150, ((x.dom || 0) + (x.int || 0)) * 0.04), 50),
        constraint: "Exclusive window survives acquisition until expiry",
      });
    }
  }

  const parentPlatform = platformForStudio(s, idx);
  const subRecord = (s.corporate?.subsidiaries || []).find((sub) => sub.companyIndex === idx);
  const honoredCount = subRecord?.honoredStreamingContracts?.length || activeContracts.length;

  const licensingAndStreaming = {
    currentParentPlatform: parentPlatform ? parentPlatform.name : null,
    activeContracts,
    activeContractCount: activeContracts.length,
    honoredCount,
    annualLicensingRevenueK: q.annualCatalogRevenue,
    summaryNote: activeContracts.length
      ? activeContracts.length +
        " active third-party streaming contract(s) remain binding until expiration; post-acquisition releases follow buyer distribution."
      : parentPlatform
        ? "Currently aligned with " +
          parentPlatform.name +
          " under " +
          q.parentCompany +
          ". Upon close, future releases transition to buyer distribution while any legacy library windows run off."
        : "No restrictive third-party exclusive streaming locks on file; full catalog and future output transition cleanly to buyer.",
  };

  // 4. Employees, Executives & Facilities
  const exec = studioExecutive(s, company);
  const prof = studioProfile(company.label);
  const employeesAndFacilities = {
    executive: exec
      ? {
          name: exec.name,
          title: exec.title || "President, " + q.displayName,
          age: exec.age || 50,
          skill: exec.skill || 80,
          reputation: exec.reputation || 80,
          dualProducer: Boolean(exec.dualProducer),
          sinceYear: exec.tenures?.[exec.tenures.length - 1]?.startYear || year,
        }
      : null,
    headcount: ops.headcount,
    departments: ops.departments,
    estimatedAnnualPayrollK: ops.payrollAnnualK,
    soundstages: ops.soundstages,
    lotDescription: ops.lotDescription,
    facilitiesValueK: facilitiesValue,
    estimatedAnnualFacilityUpkeepK: ops.facilityUpkeepAnnualK,
    releaseCadence: prof?.cadence || company.cadence || 6,
  };

  // 5. Debt & Liabilities
  const annualDebtServiceK = roundK(assumedDebt * 0.068, 50);
  const contingentParticipationsK = roundK(recentAnnualizedGross * 0.035, 100);
  const totalAssumedLiabilitiesK = assumedDebt + contingentParticipationsK;
  const buyerDebtBefore = Math.max(0, Math.round(s.debt || 0));
  const debtAndLiabilities = {
    assumedCorporateDebtK: assumedDebt,
    estimatedCouponPct: 6.8,
    annualDebtServiceK,
    contingentParticipationsK,
    totalAssumedLiabilitiesK,
    buyerDebtBeforeK: buyerDebtBefore,
    netEquityImpactSummary:
      assumedDebt > 0
        ? "Acquiring " +
          q.displayName +
          " adds " +
          money(assumedDebt) +
          " in assumed studio debt (" +
          money(annualDebtServiceK) +
          "/yr interest) plus " +
          money(contingentParticipationsK) +
          " in backend participation reserves."
        : "Clean balance-sheet transfer with minimal assumed debt obligations.",
  };

  // 6. Parent Company Willingness to Sell
  let willingnessScore = 82;
  let willingnessLabel = "Independent · Open to Sale";
  let willingnessTone = "ok";
  let willingnessRationale =
    q.displayName +
    " operates independently and its board is open to strategic acquisition offers from qualified studios.";

  if (q.acquired) {
    willingnessScore = 100;
    willingnessLabel = "Owned Subsidiary";
    willingnessTone = "ok";
    willingnessRationale = q.displayName + " is already consolidated as your studio's subsidiary.";
  } else if (q.requiresParentApproval) {
    const isCore = CORE_STRATEGIC_STUDIOS.has(company.label) || q.tier === "Major";
    if (isCore) {
      willingnessScore = clamp(Math.round(34 - ((q.prestige || 70) - 70) * 0.35), 18, 42);
      willingnessLabel = "Core Strategic Asset — Reluctant";
      willingnessTone = "warn";
      willingnessRationale =
        q.parentCompany +
        " treats " +
        q.displayName +
        " as a flagship asset. A divestiture requires a 15% strategic premium (included in quote), Studio Reputation 65+, and acquirer scale >= 45% of deal value.";
    } else if (q.tier === "Boutique Subsidiary") {
      willingnessScore = 58;
      willingnessLabel = "Selective Divestiture Possible";
      willingnessTone = "gold";
      willingnessRationale =
        q.parentCompany +
        " may divest specialty label " +
        q.displayName +
        " at a 15% parent-approval premium to a well-capitalized acquirer (Rep 65+).";
    } else {
      willingnessScore = 48;
      willingnessLabel = "Reluctant — Premium Required";
      willingnessTone = "gold";
      willingnessRationale =
        q.parentCompany +
        " requires board divestiture approval, a 15% control premium, and strong acquirer credentials.";
    }
  } else if ((q.prestige || 50) >= 80) {
    willingnessScore = 68;
    willingnessLabel = "Independent · Selective";
    willingnessTone = "gold";
    willingnessRationale =
      "High-prestige independent studio; founders are selective about creative autonomy and acquirer scale.";
  }

  const parentWillingness = {
    parentCompany: q.parentCompany,
    requiresParentApproval: q.requiresParentApproval,
    score: willingnessScore,
    label: willingnessLabel,
    tone: willingnessTone,
    eligible: q.eligible,
    eligibilityReason: q.eligibilityReason,
    rationale: willingnessRationale,
  };

  // 7. Available Acquisition Financing Options
  const financing = computeAcquisitionFinancingOptions(s, {
    price: q.price,
    targetName: q.displayName,
    eligible: q.eligible,
    eligibilityReason: q.eligibilityReason,
    alreadyOwned: q.acquired,
  });

  return {
    kind: "studio",
    id: String(idx),
    companyIndex: idx,
    name: q.displayName,
    canonicalLabel: company.label,
    subtitle: q.tier + " · " + q.focus + " · " + q.parentCompany,
    category: q.tier,
    focus: q.focus,
    acquired: q.acquired,
    eligible: q.eligible,
    eligibilityReason: q.eligibilityReason,
    simYear: year,
    financialPerformance,
    ipAndLibrary,
    licensingAndStreaming,
    employeesAndFacilities,
    debtAndLiabilities,
    parentWillingness,
    financing,
  };
}

function buildPublisherDueDiligence(s, catalogId) {
  const c = initCorporate(s);
  const cat = c.ipCatalogs.find((x) => x.id === catalogId);
  if (!cat) return null;

  const { year } = simDate(s);
  const valScale = historicalValuationScale(year);
  const price = effectiveIpCatalogPrice(s, cat);
  const annualCatalogRevenue = Math.max(
    100,
    roundK(cat.annualCatalogRevenue * valScale, 20),
  );
  const propCount = cat.properties.length;
  const avgPop = propCount
    ? Math.round(sum(cat.properties, (p) => p.pop || 60) / propCount)
    : 60;

  // 1. Financial Performance & Valuation Breakdown (reconciles cleanly to price)
  const assumedDebt = price >= 20000 ? roundK(price * 0.05, 100) : 0;
  const enterpriseValue = price + assumedDebt;
  const workingCapital = roundK(annualCatalogRevenue * 0.15, 20);
  const rawIpSum = roundK(
    sum(cat.properties, (p) => (p.value || 1000) * valScale),
    50,
  );
  const rawBacklist = roundK(annualCatalogRevenue * 2.2, 50);
  const targetGrossAssets = price + assumedDebt;

  let ipValue = Math.min(rawIpSum, Math.round(targetGrossAssets * 0.72));
  let libraryValue = Math.min(rawBacklist, Math.max(0, targetGrossAssets - workingCapital - ipValue));
  const facilitiesValue = 0;
  const studioBrandValue = Math.max(0, targetGrossAssets - workingCapital - ipValue - libraryValue);

  const estimatedAnnualRevenue = annualCatalogRevenue;
  const estimatedAnnualEbitda = roundK(annualCatalogRevenue * 0.68, 20);

  const financialPerformance = {
    askingPrice: price,
    enterpriseValue,
    historicalValuationScale: valScale,
    valuationBreakdown: {
      ipAndFranchises: ipValue,
      filmLibrary: libraryValue,
      facilitiesAndRealEstate: facilitiesValue,
      workingCapital,
      studioBrandAndGoodwill: studioBrandValue,
      lessAssumedDebt: assumedDebt,
      netEquityPurchasePrice: ipValue + libraryValue + facilitiesValue + workingCapital + studioBrandValue - assumedDebt,
    },
    lifetimeWorldwideGross: 0,
    simulatedWorldwideGross: 0,
    historicalWorldwideGross: 0,
    recentAnnualizedBoxOffice: 0,
    annualCatalogRevenue,
    estimatedAnnualRevenue,
    estimatedAnnualEbitda,
    impliedEbitdaMultiple:
      estimatedAnnualEbitda > 0
        ? Math.round((enterpriseValue / estimatedAnnualEbitda) * 10) / 10
        : 0,
  };

  // 2. Complete IP & Film Library
  const franchises = cat.properties.map((p) => ({
    title: p.title,
    hero: p.hero,
    type: p.type,
    genre: p.genre,
    recognition: p.pop,
    standaloneValueK: roundK((p.value || 1000) * valScale, 50),
    description: p.description,
    source: p.type || "IP Property",
  }));

  const propTitleSet = new Set(cat.properties.map((p) => p.title.toLowerCase()));
  const adaptedFilms = (s.films || [])
    .filter((f) => f.released && propTitleSet.has((f.brandTitle || f.title || "").toLowerCase()))
    .map((f) => {
      const dbId = filmDbIdForSim(f.id);
      const dbMatch = findDatabaseFilm(s, dbId);
      return {
        title: f.title,
        year: simDate(s, f.release ?? 0).year,
        genre: f.genre || "Action",
        worldwideGross: (f.dom || 0) + (f.int || 0),
        critics: dbMatch?.rating?.criticsScore ?? Math.round(f.quality || 70),
        source: "Adapted",
        dbId: dbMatch ? dbMatch.id : dbId,
        clickable: Boolean(dbMatch),
      };
    });

  const ipAndLibrary = {
    franchiseCount: franchises.length,
    franchises,
    totalFilmCount: adaptedFilms.length,
    historicalFilmCount: 0,
    simulatedFilmCount: adaptedFilms.length,
    totalLibraryGross: sum(adaptedFilms, (f) => f.worldwideGross),
    averagePopularity: avgPop,
    films: adaptedFilms,
  };

  // 3. Existing Licensing & Streaming Obligations
  const licensingAndStreaming = {
    currentParentPlatform: null,
    activeContracts: [
      {
        title: cat.name + " Print & Backlist Distribution",
        platform: "Publishing & Retail Syndication",
        exclusive: false,
        expiryWeek: null,
        expiryLabel: "Evergreen (non-exclusive)",
        annualValueK: annualCatalogRevenue,
        constraint: "Non-exclusive print/publishing distribution; full theatrical, TV & streaming adaptation rights transfer unencumbered.",
      },
    ],
    activeContractCount: 1,
    honoredCount: 0,
    annualLicensingRevenueK: annualCatalogRevenue,
    summaryNote:
      "All " +
      propCount +
      " properties transfer with full theatrical, television, and streaming adaptation rights. Existing print/backlist licensing continues generating " +
      money(annualCatalogRevenue) +
      "/yr.",
  };

  // 4. Employees, Executives & Facilities
  const headcount = clamp(Math.round(6 + propCount * 3.5 + price / 3000), 6, 48);
  const payrollAnnualK = roundK(headcount * 95 * valScale, 50);
  const employeesAndFacilities = {
    executive: {
      name: cat.name.split(" ")[0] + " Editorial Board",
      title: "Publisher & Rights Management",
      age: null,
      skill: clamp(Math.round(avgPop + 6), 60, 95),
      reputation: clamp(avgPop, 55, 95),
      dualProducer: false,
      sinceYear: Math.max(1985, year - 12),
    },
    headcount,
    departments: {
      creative: Math.round(headcount * 0.45),
      production: Math.round(headcount * 0.15),
      marketing: Math.round(headcount * 0.2),
      admin: Math.max(1, headcount - Math.round(headcount * 0.8)),
    },
    estimatedAnnualPayrollK: payrollAnnualK,
    soundstages: 0,
    lotDescription: "Leased editorial offices & IP rights archive (zero soundstage overhead)",
    facilitiesValueK: 0,
    estimatedAnnualFacilityUpkeepK: roundK(headcount * 12 * valScale, 20),
    releaseCadence: null,
  };

  // 5. Debt & Liabilities
  const annualDebtServiceK = roundK(assumedDebt * 0.065, 20);
  const contingentParticipationsK = roundK(annualCatalogRevenue * 0.12, 20);
  const debtAndLiabilities = {
    assumedCorporateDebtK: assumedDebt,
    estimatedCouponPct: assumedDebt > 0 ? 6.5 : 0,
    annualDebtServiceK,
    contingentParticipationsK,
    totalAssumedLiabilitiesK: assumedDebt + contingentParticipationsK,
    buyerDebtBeforeK: Math.max(0, Math.round(s.debt || 0)),
    netEquityImpactSummary:
      assumedDebt > 0
        ? "Modest publishing credit facility of " +
          money(assumedDebt) +
          " plus " +
          money(contingentParticipationsK) +
          " in creator royalty reserves."
        : "Clean IP catalog purchase with $0 assumed corporate debt and minimal creator royalty reserves (" +
          money(contingentParticipationsK) +
          ").",
  };

  // 6. Parent Company Willingness to Sell
  const parentWillingness = {
    parentCompany: "Independent Publisher",
    requiresParentApproval: false,
    score: cat.acquired ? 100 : 88,
    label: cat.acquired ? "Owned Subsidiary" : "Open to Sale",
    tone: "ok",
    eligible: !cat.acquired,
    eligibilityReason: cat.acquired
      ? "Owned Subsidiary"
      : "Independent · Open to immediate buyout",
    rationale: cat.acquired
      ? cat.name + " is already consolidated under your studio."
      : cat.name +
        " is an independent rights holder actively seeking a studio buyer to adapt its " +
        propCount +
        " properties for film and television.",
  };

  // 7. Available Acquisition Financing Options
  const financing = computeAcquisitionFinancingOptions(s, {
    price,
    targetName: cat.name,
    eligible: !cat.acquired,
    eligibilityReason: cat.acquired ? "Owned Subsidiary" : "",
    alreadyOwned: Boolean(cat.acquired),
  });

  return {
    kind: "publisher",
    id: cat.id,
    catalogId: cat.id,
    name: cat.name,
    canonicalLabel: cat.name,
    subtitle: cat.category + " · " + propCount + " IP Properties",
    category: cat.category,
    description: cat.description,
    acquired: Boolean(cat.acquired),
    eligible: !cat.acquired,
    eligibilityReason: cat.acquired ? "Owned Subsidiary" : "Eligible",
    simYear: year,
    financialPerformance,
    ipAndLibrary,
    licensingAndStreaming,
    employeesAndFacilities,
    debtAndLiabilities,
    parentWillingness,
    financing,
  };
}

export function buildAcquisitionDueDiligence(s, target) {
  if (!s || !target) return null;
  if (target.kind === "studio") {
    return buildRivalStudioDueDiligence(s, target.companyIndex ?? target.id);
  }
  if (target.kind === "publisher") {
    return buildPublisherDueDiligence(s, target.catalogId ?? target.id);
  }
  return null;
}
