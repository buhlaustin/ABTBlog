import { check, num, sum, news } from "./world.js";
import { studioValuation, activeBondPrincipalOf } from "./production.js";
import { departmentOperationalEffects } from "./staffing.js";
import { money } from "./currency.js";
import { financeArmAdjustedRate, financeArmAdjustedInterest } from "./operating-division-benefits.js";

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));

export const term = (amount, week) => ({
  principal: amount,
  balance: amount,
  start: week,
  paid: 0,
});
export const loans = (s) => s.loans ?? (s.debt ? [term(s.debt, s.week)] : []);
export const installment = (loan, count = 1) =>
  Math.min(
    loan.balance,
    Math.round((loan.principal * Math.min(72, loan.paid + count)) / 72) -
      Math.round((loan.principal * loan.paid) / 72),
  );
export const due = (loan) => loan.start + 4 * (loan.paid + 1);

// ---------------------------------------------------------------------------
// Valuation-Tiered Studio Credit System (Amounts in $K)
// ---------------------------------------------------------------------------
export const CREDIT_VALUATION_TIERS = [
  {
    id: "under_1m",
    label: "Under $1M",
    minVal: 0,
    maxVal: 1_000,
    cardMin: 5,
    cardMax: 50,
    revolverMin: 25,
    revolverMax: 250,
    baseCardApr: 0.229,
    baseRevolverApr: 0.115,
    negotiated: false,
  },
  {
    id: "1m_10m",
    label: "$1M–$10M",
    minVal: 1_000,
    maxVal: 10_000,
    cardMin: 50,
    cardMax: 250,
    revolverMin: 250,
    revolverMax: 2_000,
    baseCardApr: 0.199,
    baseRevolverApr: 0.095,
    negotiated: false,
  },
  {
    id: "10m_100m",
    label: "$10M–$100M",
    minVal: 10_000,
    maxVal: 100_000,
    cardMin: 250,
    cardMax: 1_000,
    revolverMin: 2_000,
    revolverMax: 25_000,
    baseCardApr: 0.169,
    baseRevolverApr: 0.078,
    negotiated: false,
  },
  {
    id: "100m_1b",
    label: "$100M–$1B",
    minVal: 100_000,
    maxVal: 1_000_000,
    cardMin: 1_000,
    cardMax: 5_000,
    revolverMin: 25_000,
    revolverMax: 250_000,
    baseCardApr: 0.145,
    baseRevolverApr: 0.065,
    negotiated: false,
  },
  {
    id: "1b_5b",
    label: "$1B–$5B",
    minVal: 1_000_000,
    maxVal: 5_000_000,
    cardMin: 5_000,
    cardMax: 25_000,
    revolverMin: 250_000,
    revolverMax: 1_000_000,
    baseCardApr: 0.125,
    baseRevolverApr: 0.055,
    negotiated: false,
  },
  {
    id: "5b_20b",
    label: "$5B–$20B",
    minVal: 5_000_000,
    maxVal: 20_000_000,
    cardMin: 25_000,
    cardMax: 100_000,
    revolverMin: 1_000_000,
    revolverMax: 5_000_000,
    baseCardApr: 0.109,
    baseRevolverApr: 0.048,
    negotiated: false,
  },
  {
    id: "over_20b",
    label: "$20B+",
    minVal: 20_000_000,
    maxVal: Infinity,
    cardMin: 100_000,
    cardMax: Infinity,
    revolverMin: 5_000_000,
    revolverMax: Infinity,
    baseCardApr: 0.095,
    baseRevolverApr: 0.042,
    negotiated: true,
  },
];

export function creditTierForValuation(valK) {
  const v = Math.max(0, Number(valK) || 0);
  for (const tier of CREDIT_VALUATION_TIERS) {
    if (v >= tier.minVal && v < tier.maxVal) return tier;
  }
  return CREDIT_VALUATION_TIERS[CREDIT_VALUATION_TIERS.length - 1];
}

export function initCreditFacilities(s) {
  if (!s.creditProfile || typeof s.creditProfile !== "object") {
    const val = studioValuation(s);
    const effVal = val.total;
    s.creditProfile = {
      cardBalance: 0,
      cardBoostMult: 1,
      revolverBoostMult: 1,
      personalGuarantee: effVal < 10_000,
      personalGuaranteeReleasedWeek: null,
      onTimeRepayments: 0,
      totalRepaid: 0,
      missedPayments: 0,
      lastReviewWeek: s.week || 0,
      lastIncreaseRequestWeek: -999,
      reviewHistory: [],
    };
  }
  const cp = s.creditProfile;
  if (!Number.isFinite(cp.cardBalance)) cp.cardBalance = 0;
  if (!Number.isFinite(cp.cardBoostMult)) cp.cardBoostMult = 1;
  if (!Number.isFinite(cp.revolverBoostMult)) cp.revolverBoostMult = 1;
  if (typeof cp.personalGuarantee !== "boolean") cp.personalGuarantee = true;
  if (cp.personalGuaranteeReleasedWeek === undefined) cp.personalGuaranteeReleasedWeek = null;
  if (!Number.isFinite(cp.onTimeRepayments)) cp.onTimeRepayments = 0;
  if (!Number.isFinite(cp.totalRepaid)) cp.totalRepaid = 0;
  if (!Number.isFinite(cp.missedPayments)) cp.missedPayments = 0;
  if (!Number.isFinite(cp.lastReviewWeek)) cp.lastReviewWeek = 0;
  if (!Number.isFinite(cp.lastIncreaseRequestWeek)) cp.lastIncreaseRequestWeek = -999;
  if (!Array.isArray(cp.reviewHistory)) cp.reviewHistory = [];
  return cp;
}

const OUTLOOK_NON_OP =
  /^(Capital$|Sandbox capital$|Sandbox adjustment$|Loan$|Repayment$|Credit draw$|Credit payment$|Credit line|Corporate Card draw$|Corporate Card payment$|Funding Round|Equity Round|IPO Proceeds|Follow-On Equity|Dividend distribution|Share Repurchase|Corporate Bond Issuance|Corporate Bond Maturity|Corporate Bond Redemption|IP Acquisition|Studio Acquisition|Acquisition Cash|Subsidiary formation|Subsidiary Divestiture|Franchise sale|Platform launch|Facility ·|Office Upgrade|Office Consolidation Exit Fee|Virtual Stage)|^Real estate · (Purchase|Construct|Upgrade|Sale of|Lease deposit)/i;
const OUTLOOK_DILUTIVE_STARTUP =
  /Y Combinator|Techstars|Angel|Friends & Family|Local Angel|Indie Film Micro-Fund|Venture Capital|Pre-Seed|Seed VC|Series [A-C]|Growth Equity|Growth Recap|Private Equity|Mezzanine|Strategic|Co-Financing|Slate Equity|Follow-On/i;

function trailingOperatingNet(s, lookbackWeeks = 52) {
  const w = s.week || 0;
  const minW = Math.max(0, w - lookbackWeeks);
  let net = 0;
  for (const [wk, tRaw, amt] of s.ledger || []) {
    if (wk < minW || wk > w) continue;
    const t = String(tRaw || "");
    if (OUTLOOK_NON_OP.test(t)) continue;
    if (t.startsWith("Startup Financing") && OUTLOOK_DILUTIVE_STARTUP.test(t)) continue;
    net += amt || 0;
  }
  return net;
}

function subsidiaryCollateralValue(s) {
  return sum(s.corporate?.subsidiaries || [], (sub) => {
    // A merged subsidiary's catalog value lives on inside the surviving subsidiary.
    if (!sub || (sub.active === false && sub.mergedInto == null)) return 0;
    if (sub.kind === "Rival Studio") {
      return Math.round((sub.annualCatalogRevenue || 0) * 3.5 + (sub.libraryFilmIds?.length || 0) * 180);
    }
    if (sub.kind === "IP Publisher") {
      return Math.round((sub.annualCatalogRevenue || 0) * 2.5);
    }
    return Math.round(sub.valuation || 0);
  });
}

function roundLimit(n, step) {
  return Math.max(step, Math.round(n / step) * step);
}

export function computeCreditProfile(s) {
  const cp = initCreditFacilities(s);
  const val = studioValuation(s);
  const subValue = subsidiaryCollateralValue(s);
  const effectiveValuation = Math.max(0, val.total);
  const tier = creditTierForValuation(effectiveValuation);

  const operatingCashFlow = trailingOperatingNet(s, 52);
  const libraryAndIpValue = Math.max(0, (val.library || 0) + (val.ip || 0) + subValue);
  const collateralValue = Math.max(0, (val.facilities || 0) + libraryAndIpValue);
  const bondsPayable = activeBondPrincipalOf(s);
  const totalDebt = Math.max(0, (s.debt || 0) + bondsPayable);
  const upcomingCommitments = sum(s.films || [], (f) => Math.max(0, f.remaining || 0));
  const cash = s.cash || 0;
  const rep = s.rep || 0;
  const cardBalance = Math.max(0, cp.cardBalance || 0);
  const revolverDrawn = Math.max(0, s.drawn || 0);

  // Financial distress check (used for APR, credit-review tightening, and PG eligibility)
  const highLeverage = effectiveValuation > 0 && totalDebt > effectiveValuation * 1.1;
  const negativeCashDistress = cash < -Math.max(250, effectiveValuation * 0.05);
  const distressed = Boolean(s.bankrupt || negativeCashDistress || highLeverage || cp.missedPayments >= 2);

  // Structural underwriting score (0..100) — stable during normal draw/repay cycles
  let baseScore = 50;
  baseScore += clampNum((rep - 20) * 0.35, -10, 26);
  if (operatingCashFlow > 0) {
    baseScore += clampNum(Math.log10(1 + operatingCashFlow / 100) * 7, 0, 14);
  } else if (operatingCashFlow < -200) {
    baseScore -= clampNum(Math.log10(1 + Math.abs(operatingCashFlow) / 200) * 6, 0, 14);
  }
  if (libraryAndIpValue > 0) {
    baseScore += clampNum(Math.log10(1 + libraryAndIpValue / 500) * 6, 0, 15);
  }
  baseScore -= clampNum(cp.missedPayments * 12, 0, 30);
  if (upcomingCommitments > Math.max(500, Math.max(0, cash - totalDebt) + effectiveValuation * 0.45)) {
    baseScore -= 8;
  }
  if (cp.personalGuarantee && effectiveValuation < 10_000) {
    baseScore += 8;
  }

  // Live credit score also reflects current leverage & distress (governs APR & review outcomes)
  let liveScore = baseScore + clampNum(cp.onTimeRepayments * 3, 0, 12);
  if (effectiveValuation > 0) {
    const debtRatio = totalDebt / effectiveValuation;
    if (debtRatio > 0.75) liveScore -= clampNum((debtRatio - 0.75) * 28, 0, 24);
    else if (debtRatio < 0.25 && totalDebt > 0) liveScore += 4;
  } else if (totalDebt > 250) {
    liveScore -= 10;
  }
  if (distressed) liveScore -= 22;
  const creditScore = Math.round(clampNum(liveScore, 5, 100));

  // Position within valuation tier (0..1)
  let valProgress = 0.5;
  if (Number.isFinite(tier.maxVal) && tier.maxVal > tier.minVal) {
    valProgress = clampNum((effectiveValuation - tier.minVal) / (tier.maxVal - tier.minVal), 0, 1);
  }
  const structuralFactor = clampNum((baseScore - 15) / 70, 0, 1);
  const libraryLift =
    effectiveValuation > 0
      ? clampNum((libraryAndIpValue / Math.max(1_000, effectiveValuation)) * 0.25, 0, 0.22)
      : 0;
  const liquidityLift =
    effectiveValuation >= 100_000 && Math.max(0, cash - totalDebt) >= effectiveValuation * 0.5
      ? 0.38
      : 0;
  const severeDistressMult = s.bankrupt || cp.missedPayments >= 2 ? 0.65 : 1;

  // Compute Corporate Credit Card Limit within tier
  let rawCardLimit;
  if (tier.negotiated) {
    const valScale = effectiveValuation * (0.005 + structuralFactor * 0.004);
    rawCardLimit = Math.max(tier.cardMin, valScale) * (cp.cardBoostMult || 1) * severeDistressMult;
    rawCardLimit = Math.max(tier.cardMin, rawCardLimit);
  } else {
    const blend = clampNum(valProgress * 0.5 + structuralFactor * 0.5 + libraryLift * 0.4 + liquidityLift * 0.5, 0, 1);
    rawCardLimit =
      (tier.cardMin + (tier.cardMax - tier.cardMin) * blend) *
      (cp.cardBoostMult || 1) *
      severeDistressMult;
    rawCardLimit = clampNum(rawCardLimit, tier.cardMin, tier.cardMax);
  }
  const cardStep = rawCardLimit >= 10_000 ? 500 : rawCardLimit >= 1_000 ? 50 : 5;
  const cardLimit = Math.max(cardBalance, roundLimit(rawCardLimit, cardStep));

  // Compute Revolving Credit Facility Limit within tier
  let rawRevolverLimit;
  if (tier.negotiated) {
    const valScale = effectiveValuation * (0.25 + structuralFactor * 0.1) + libraryAndIpValue * 0.2;
    rawRevolverLimit = Math.max(tier.revolverMin, valScale) * (cp.revolverBoostMult || 1) * severeDistressMult;
    rawRevolverLimit = Math.max(tier.revolverMin, rawRevolverLimit);
  } else {
    const blend = clampNum(valProgress * 0.45 + structuralFactor * 0.55 + libraryLift + liquidityLift, 0, 1);
    rawRevolverLimit =
      (tier.revolverMin + (tier.revolverMax - tier.revolverMin) * blend) *
      (cp.revolverBoostMult || 1) *
      severeDistressMult;
    rawRevolverLimit = clampNum(rawRevolverLimit, tier.revolverMin, tier.revolverMax);
  }

  // Preserve classic starting-mode calibration for non-bootstrapped early saves (< $10M)
  const isBootstrapped = s.startup?.preset === "bootstrapped";
  if (!isBootstrapped && effectiveValuation < 10_000) {
    const legacyBase = Math.max(500, 3000 - (s.level || 0) * 1000 + rep * 100);
    if (effectiveValuation <= 1_050 && (s.level || 0) >= 2 && rep === 0 && (cp.revolverBoostMult || 1) <= 1) {
      rawRevolverLimit = legacyBase;
    } else {
      rawRevolverLimit = Math.max(rawRevolverLimit, Math.min(2_000, legacyBase));
    }
  }

  const revStep = rawRevolverLimit >= 100_000 ? 5_000 : rawRevolverLimit >= 10_000 ? 500 : rawRevolverLimit >= 1_000 ? 100 : 25;
  const revolverLimit = roundLimit(rawRevolverLimit, revStep);

  // Utilization & APR pricing
  const totalLimit = cardLimit + revolverLimit;
  const totalDrawn = cardBalance + revolverDrawn;
  const utilizationPct = totalLimit > 0 ? Math.round((totalDrawn / totalLimit) * 100) : 0;

  const disc = departmentOperationalEffects(s).interestRateDiscount || 0;
  const riskAdj = (55 - creditScore) * 0.0008 + (distressed ? 0.035 : 0) + (utilizationPct > 75 ? 0.015 : 0);
  const pgDiscount = cp.personalGuarantee && effectiveValuation < 10_000 ? -0.01 : 0;
  const cardApr = Math.round(financeArmAdjustedRate(s, clampNum((tier.baseCardApr + riskAdj + pgDiscount) * (1 - disc * 0.5), 0.075, 0.299), { floor: 0.075, cap: 0.299 }) * 1000) / 1000;
  const revolverApr = Math.round(financeArmAdjustedRate(s, clampNum((tier.baseRevolverApr + riskAdj * 0.7 + pgDiscount * 0.5) * (1 - disc), 0.035, 0.165), { floor: 0.035, cap: 0.165 }) * 1000) / 1000;

  // Personal Guarantee release eligibility
  const debtToVal = effectiveValuation > 0 ? totalDebt / effectiveValuation : totalDebt > 0 ? 99 : 0;
  const pgValOk = effectiveValuation >= 10_000;
  const pgRepayOk = cp.onTimeRepayments >= 2 || cp.totalRepaid >= 500 || cash >= 2_000;
  const pgSolvencyOk = !distressed && debtToVal <= 0.65;
  const pgEligible = cp.personalGuarantee && pgValOk && pgRepayOk && pgSolvencyOk;
  const pgMissing = [];
  if (!pgValOk) pgMissing.push("$10M+ valuation (currently " + money(effectiveValuation) + ")");
  if (!pgRepayOk) pgMissing.push("2+ on-time repayments, $500K+ repaid, or $2M+ cash");
  if (!pgSolvencyOk) pgMissing.push("healthy solvency (debt ≤ 65% of valuation, not distressed)");

  // Manual Credit Increase Request eligibility
  const week = s.week || 0;
  const increaseCooldownUntil = (cp.lastIncreaseRequestWeek ?? -999) + 12;
  const increaseEligible = week >= increaseCooldownUntil && !distressed;
  const increaseReason = distressed
    ? "Resolve financial distress before requesting a credit limit increase."
    : week < increaseCooldownUntil
      ? "Next credit increase request available in Week " + increaseCooldownUntil + "."
      : "Ready to request underwriting review for higher Card & Revolving Credit limits.";

  return {
    valuation: effectiveValuation,
    tier,
    creditScore,
    distressed,
    cardLimit,
    cardBalance,
    cardAvailable: Math.max(0, cardLimit - cardBalance),
    cardApr,
    revolverLimit,
    revolverDrawn,
    revolverAvailable: Math.max(0, revolverLimit - revolverDrawn),
    revolverApr,
    utilizationPct,
    factors: {
      valuation: effectiveValuation,
      operatingCashFlow,
      libraryAndIpValue,
      collateralValue,
      outstandingDebt: totalDebt,
      upcomingCommitments,
      onTimeRepayments: cp.onTimeRepayments,
      totalRepaid: cp.totalRepaid,
      missedPayments: cp.missedPayments,
    },
    personalGuarantee: {
      active: cp.personalGuarantee,
      releasedWeek: cp.personalGuaranteeReleasedWeek,
      eligibleForRelease: pgEligible,
      reason: !cp.personalGuarantee
        ? "Released" + (cp.personalGuaranteeReleasedWeek != null ? " in Week " + cp.personalGuaranteeReleasedWeek : " (institutional credit)")
        : pgEligible
          ? "Qualified for formal Personal Guarantee release."
          : "Requires: " + pgMissing.join("; ") + ".",
    },
    creditIncrease: {
      eligible: increaseEligible,
      cooldownUntil: increaseCooldownUntil,
      reason: increaseReason,
    },
    lastReviewWeek: cp.lastReviewWeek,
    nextAutoReviewWeek: (Math.floor(week / 26) + 1) * 26,
    reviewHistory: cp.reviewHistory,
  };
}

export function borrowingLimit(s) {
  return computeCreditProfile(s).revolverLimit;
}

// ---------------------------------------------------------------------------
// Corporate Credit Card, Credit Review & Personal Guarantee Actions
// ---------------------------------------------------------------------------
export function drawCorporateCard(s, amount, pay) {
  const cp = initCreditFacilities(s);
  const prof = computeCreditProfile(s);
  check(prof.cardAvailable > 0, "Corporate Credit Card limit reached — repay balance to replenish available credit");
  const n = num(amount, 1, prof.cardAvailable);
  pay(s, null, "Corporate Card draw", n);
  cp.cardBalance = (cp.cardBalance || 0) + n;
  s.debt = (s.debt || 0) + n;
  return n;
}

export function payCorporateCard(s, amount, pay) {
  const cp = initCreditFacilities(s);
  check((cp.cardBalance || 0) > 0, "No Corporate Credit Card balance to repay");
  const n = num(amount, 1, cp.cardBalance);
  pay(s, null, "Corporate Card payment", -n);
  cp.cardBalance = Math.max(0, (cp.cardBalance || 0) - n);
  s.debt = Math.max(0, (s.debt || 0) - n);
  cp.onTimeRepayments = (cp.onTimeRepayments || 0) + 1;
  cp.totalRepaid = (cp.totalRepaid || 0) + n;
  return n;
}

export function recordDebtRepaymentHistory(s, amount) {
  const cp = initCreditFacilities(s);
  if (amount > 0) {
    cp.onTimeRepayments = (cp.onTimeRepayments || 0) + 1;
    cp.totalRepaid = (cp.totalRepaid || 0) + amount;
  }
}

export function runCreditReview(s, { trigger = "automatic" } = {}) {
  const cp = initCreditFacilities(s);
  const before = computeCreditProfile(s);

  if (before.distressed) {
    cp.cardBoostMult = Math.max(0.85, (cp.cardBoostMult || 1) * 0.92);
    cp.revolverBoostMult = Math.max(0.85, (cp.revolverBoostMult || 1) * 0.92);
  } else if (before.creditScore >= 60) {
    const bump = trigger === "manual_request" ? 1.15 : 1.06;
    cp.cardBoostMult = clampNum((cp.cardBoostMult || 1) * bump, 1, 1.35);
    cp.revolverBoostMult = clampNum((cp.revolverBoostMult || 1) * bump, 1, 1.35);
  } else if (trigger === "manual_request" && before.creditScore >= 42) {
    cp.cardBoostMult = clampNum((cp.cardBoostMult || 1) * 1.08, 1, 1.35);
    cp.revolverBoostMult = clampNum((cp.revolverBoostMult || 1) * 1.08, 1, 1.35);
  }

  cp.lastReviewWeek = s.week || 0;
  const after = computeCreditProfile(s);

  const entry = {
    week: s.week || 0,
    trigger,
    tierLabel: after.tier.label,
    creditScore: after.creditScore,
    prevCardLimit: before.cardLimit,
    newCardLimit: after.cardLimit,
    prevRevolverLimit: before.revolverLimit,
    newRevolverLimit: after.revolverLimit,
    note:
      after.revolverLimit > before.revolverLimit || after.cardLimit > before.cardLimit
        ? "Approved limit increase (" + after.tier.label + " tier): Card " + money(after.cardLimit) + ", Revolver " + money(after.revolverLimit) + "."
        : before.distressed
          ? "Credit review tightened terms due to financial distress."
          : "Credit lines reaffirmed at current tier ceiling (" + after.tier.label + ").",
  };
  cp.reviewHistory.push(entry);
  if (cp.reviewHistory.length > 20) cp.reviewHistory = cp.reviewHistory.slice(-20);

  if (trigger === "manual_request" || after.revolverLimit !== before.revolverLimit || after.cardLimit !== before.cardLimit) {
    news(s, "Credit Review (" + after.tier.label + "): " + entry.note);
  }
  return entry;
}

export function requestCreditIncrease(s) {
  const cp = initCreditFacilities(s);
  const prof = computeCreditProfile(s);
  check(prof.creditIncrease.eligible, prof.creditIncrease.reason);
  cp.lastIncreaseRequestWeek = s.week || 0;
  return runCreditReview(s, { trigger: "manual_request" });
}

export function releasePersonalGuarantee(s) {
  const cp = initCreditFacilities(s);
  const prof = computeCreditProfile(s);
  check(cp.personalGuarantee, "Personal guarantee is already released.");
  check(prof.personalGuarantee.eligibleForRelease, prof.personalGuarantee.reason);
  cp.personalGuarantee = false;
  cp.personalGuaranteeReleasedWeek = s.week || 0;
  const entry = {
    week: s.week || 0,
    trigger: "pg_release",
    tierLabel: prof.tier.label,
    creditScore: prof.creditScore,
    prevCardLimit: prof.cardLimit,
    newCardLimit: prof.cardLimit,
    prevRevolverLimit: prof.revolverLimit,
    newRevolverLimit: prof.revolverLimit,
    note: "Founder Personal Guarantee formally released — studio now borrows on standalone corporate credit.",
  };
  cp.reviewHistory.push(entry);
  news(s, s.studio + " secured formal release of Founder Personal Guarantees on corporate credit facilities.");
  return entry;
}

export function creditFacilitiesWeek(s, pay) {
  const cp = initCreditFacilities(s);
  if ((cp.cardBalance || 0) > 0) {
    const prof = computeCreditProfile(s);
    const weeklyInterest = Math.max(1, Math.round((cp.cardBalance * prof.cardApr) / 52));
    pay(s, null, "Corporate Card interest", -weeklyInterest, true);
  }
  if ((s.week || 0) > 0 && (s.week || 0) % 26 === 0 && cp.lastReviewWeek !== s.week) {
    runCreditReview(s, { trigger: "automatic" });
  }
}

export const interest = (s) => {
  const cardBal = Math.min(s.debt || 0, s.creditProfile?.cardBalance || 0);
  const nonCardDebt = Math.max(0, (s.debt || 0) - cardBal);
  const raw = Math.ceil((nonCardDebt * (2 + s.level) + (s.drawn || 0)) / 1000);
  if (raw <= 0) return 0;
  const disc = departmentOperationalEffects(s).interestRateDiscount || 0;
  const charged = Math.max(1, Math.round(raw * (1 - disc)));
  const impliedApr = ((2 + (s.level || 0)) / 1000) * 52;
  return Math.max(0, financeArmAdjustedInterest(s, charged, impliedApr));
};

export function serviceDebt(s, pay) {
  for (const loan of s.loans) {
    if (s.week < due(loan)) continue;
    const amount = installment(loan);
    pay(s, null, "Repayment", -amount, true);
    loan.balance -= amount;
    loan.paid++;
    s.debt -= amount;
    recordDebtRepaymentHistory(s, amount);
    if (!loan.balance) news(s, "Term loan paid in full.");
  }
  s.loans = s.loans.filter((x) => x.balance);
}

export function outlook(s) {
  const rows = (s.ledger || []).filter(([w, tRaw]) => {
    if (w <= s.week - 4) return false;
    const t = String(tRaw || "");
    if (OUTLOOK_NON_OP.test(t)) return false;
    if (t.startsWith("Startup Financing") && OUTLOOK_DILUTIVE_STARTUP.test(t)) return false;
    return true;
  });
  return {
    income: sum(rows, (r) => Math.max(0, r[2])),
    expenses: sum(rows, (r) => Math.max(0, -r[2])),
    principal: sum(loans(s), (x) => installment(x)),
  };
}
