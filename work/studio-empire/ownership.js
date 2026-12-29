import { check, clamp, num, news, sum } from "./world.js";
import { studioValuation } from "./production.js";
import { recordPersonalEarning } from "./career.js";
import { initCorporate } from "./corporate.js";
import { money } from "./currency.js";
import { publish } from "./editor.js";

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
const floatNum = (x, lo, hi) => {
  const n = Number(x);
  check(Number.isFinite(n) && n >= lo && n <= hi, "Enter a number from " + lo + " to " + hi);
  return n;
};

export const SHAREHOLDER_CATEGORIES = [
  "Founder",
  "Angel",
  "VC",
  "PE",
  "Strategic",
  "PublicFloat",
  "Executive",
  "Employee",
];

export const FUNDING_ROUND_TYPES = {
  angel: {
    id: "angel",
    label: "Angel Round",
    category: "Angel",
    defaultPct: 6,
    minAmount: 100,
    maxAmount: 2000,
    valMult: 0.9,
  },
  pre_seed: {
    id: "pre_seed",
    label: "Pre-Seed VC",
    category: "VC",
    defaultPct: 10,
    minAmount: 250,
    maxAmount: 3000,
    valMult: 1.0,
  },
  seed: {
    id: "seed",
    label: "Seed VC",
    category: "VC",
    defaultPct: 15,
    minAmount: 1000,
    maxAmount: 10000,
    valMult: 1.1,
  },
  series_a: {
    id: "series_a",
    label: "Series A+ VC",
    category: "VC",
    defaultPct: 18,
    minAmount: 5000,
    maxAmount: 5_000_000, // $5B — conglomerate Series A+ auto-size
    valMult: 1.25,
  },
  pe: {
    id: "pe",
    label: "Private Equity",
    category: "PE",
    defaultPct: 25,
    minAmount: 20000,
    maxAmount: 25_000_000, // $25B
    valMult: 1.15,
  },
  strategic: {
    id: "strategic",
    label: "Strategic Corporate",
    category: "Strategic",
    defaultPct: 15,
    minAmount: 5000,
    maxAmount: 15_000_000, // $15B
    valMult: 1.2,
  },
};

/** Manual Capital Structure funding-round amount ceiling ($50B in $K). */
export const FUNDING_ROUND_AMOUNT_MAX = 50_000_000;
/** Corporate bond principal ceiling ($100B in $K). Debt capacity still applies. */
export const CORPORATE_BOND_PRINCIPAL_MAX = 100_000_000;
/** Longest corporate-note term, matching 30-year real-world notes. */
export const CORPORATE_BOND_TERM_YEARS_MAX = 30;
/** Share-buyback spend ceiling ($100B in $K), aligned with dividends. */
export const SHARE_BUYBACK_AMOUNT_MAX = 100_000_000;

const SERIES_PATH_INDEX = {
  vc_series_a: 1,
  vc_series_b: 2,
  vc_series_c: 3,
};

export function parseSeriesIndex(text) {
  const raw = String(text || "");
  const overflow = raw.match(/series\s*z\s*\+\s*(\d+)/i);
  if (overflow) return 26 + Number(overflow[1]);
  const match = raw.match(/series\s*([a-z])(?:\b|\+)/i);
  if (!match) return 0;
  return match[1].toUpperCase().charCodeAt(0) - 64;
}

export function seriesLetterLabel(index) {
  const n = Math.max(1, Number(index) || 1);
  if (n <= 26) return "Series " + String.fromCharCode(64 + n);
  return "Series Z+" + (n - 26);
}

export function seriesRoundDisplayName(index) {
  return seriesLetterLabel(index) + " VC";
}

function isGenericSeriesALabel(text) {
  return /series\s*a\s*\+/i.test(String(text || ""));
}

export function highestClosedSeriesIndex(s) {
  let maxIdx = 0;
  const consider = (idx) => {
    const n = Number(idx) || 0;
    if (n > maxIdx) maxIdx = n;
  };

  const hubSeriesIds = new Set();
  for (const h of s?.startup?.fundingHistory || []) {
    const pathIdx = SERIES_PATH_INDEX[h.pathId] || 0;
    if (pathIdx) hubSeriesIds.add(h.pathId);
    consider(
      Math.max(pathIdx, parseSeriesIndex(h.name), parseSeriesIndex(h.roundName), parseSeriesIndex(h.pathGroup)),
    );
  }
  for (const pathId of Object.keys(s?.startup?.completedPrograms || {})) {
    const pathIdx = SERIES_PATH_INDEX[pathId] || 0;
    if (pathIdx) {
      hubSeriesIds.add(pathId);
      consider(pathIdx);
    }
  }

  let genericLegacyCloses = 0;
  for (const r of s?.ownership?.rounds || []) {
    const label = r.roundName || r.stage || r.name || "";
    consider(Math.max(parseSeriesIndex(label), parseSeriesIndex(r.round), parseSeriesIndex(r.type)));
    if (r.type === "series_a" && (isGenericSeriesALabel(label) || !parseSeriesIndex(label))) {
      genericLegacyCloses++;
    }
  }

  if (!((s?.ownership?.rounds || []).length)) {
    for (const h of s?.ownership?.shareholders || []) {
      consider(parseSeriesIndex(h.round));
      if (isGenericSeriesALabel(h.round)) genericLegacyCloses++;
    }
    for (const inv of s?.corporate?.investors || []) {
      consider(parseSeriesIndex(inv.round));
      if (isGenericSeriesALabel(inv.round)) genericLegacyCloses++;
    }
  } else {
    for (const h of s?.ownership?.shareholders || []) consider(parseSeriesIndex(h.round));
    for (const inv of s?.corporate?.investors || []) consider(parseSeriesIndex(inv.round));
  }

  // Legacy Capital Structure rounds were all stored as "Series A+ VC". Count those
  // closes together with Financing Hub Series rounds so the next label still advances.
  return Math.max(maxIdx, genericLegacyCloses + hubSeriesIds.size);
}

export function nextSeriesIndex(s) {
  return highestClosedSeriesIndex(s) + 1;
}

export function nextSeriesRoundLabel(s) {
  return seriesRoundDisplayName(nextSeriesIndex(s));
}

export function fundingRoundLabel(record, fallback = "Funding Round") {
  if (!record) return fallback;
  const candidates = [record.roundName, record.round, record.stage, record.name, record.pathGroup, record.label];
  for (const value of candidates) {
    const text = String(value || "").trim();
    if (text && text !== "undefined" && text !== "Undefined") return text;
  }
  const spec = FUNDING_ROUND_TYPES[record.type || record.roundType];
  if (spec?.id === "series_a") return seriesRoundDisplayName(1);
  if (spec?.label) return spec.label;
  return fallback;
}

export function fundingRoundInvestor(record, fallback = "outside investors") {
  if (!record) return fallback;
  const candidates = [record.investorName, record.investor, record.name];
  for (const value of candidates) {
    const text = String(value || "").trim();
    if (text && text !== "undefined" && text !== "Undefined") return text;
  }
  return fallback;
}

export function resolveFundingRoundLabel(s, spec) {
  if (spec?.id === "series_a") return nextSeriesRoundLabel(s);
  return spec?.label || "Funding Round";
}

export function fundingRoundDropdownLabel(s, spec) {
  const label = spec?.id === "series_a" ? nextSeriesRoundLabel(s) : spec?.label || "Funding Round";
  return label + " (default " + (spec?.defaultPct ?? 0) + "%)";
}

const INITIAL_SHARES = 10_000_000;

function makeTicker(studioName) {
  const letters = String(studioName || "STUD")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
  return (letters.slice(0, 4) || "STUD").padEnd(3, "X");
}

export function initOwnership(s) {
  if (!s.ownership) {
    const corp = initCorporate(s);
    const founderName = s.producer || "Founder";
    const shareholders = [];
    let seq = 0;

    // Migrate any pre-existing Phase 3A corporate investors into the cap table cleanly
    const existingInv = Array.isArray(corp.investors) ? corp.investors : [];
    const totalInvPct = Math.min(90, sum(existingInv, (i) => i.equityPct || 0));
    const founderPct = Math.max(0, 100 - totalInvPct);
    const founderShares = Math.round((INITIAL_SHARES * founderPct) / 100);

    shareholders.push({
      id: ++seq,
      name: founderName,
      category: "Founder",
      shares: founderShares,
      investedAmount: Math.max(0, s.cash || 0),
      round: "Founding",
      week: 0,
      dividendsPaid: 0,
    });

    let allocated = founderShares;
    existingInv.forEach((inv, idx) => {
      const shares =
        idx === existingInv.length - 1
          ? Math.max(1, INITIAL_SHARES - allocated)
          : Math.max(1, Math.round((INITIAL_SHARES * (inv.equityPct || 0)) / 100));
      allocated += shares;
      shareholders.push({
        id: ++seq,
        name: inv.name || "Investor",
        category: /private equity|pe/i.test(inv.round || "")
          ? "PE"
          : /strategic/i.test(inv.round || "")
            ? "Strategic"
            : /angel/i.test(inv.round || "")
              ? "Angel"
              : "VC",
        shares,
        investedAmount: inv.investedAmount || 0,
        round: inv.round || "Equity Round",
        week: inv.week || 0,
        dividendsPaid: inv.dividendsPaid || 0,
      });
    });

    const totalShares = sum(shareholders, (h) => h.shares) || INITIAL_SHARES;
    s.ownership = {
      seq,
      totalShares,
      shareholders,
      rounds: [],
      buybacks: [],
      dividends: [],
      bonds: [],
      acquisitionFinancings: [],
      publicCompany: {
        isPublic: false,
        ticker: makeTicker(s.studio),
        ipoWeek: null,
        ipoPrice: 0,
        sharePrice: 0,
        marketCap: 0,
        floatPct: 0,
        priceHistory: [],
        marketExpectation: 0,
        lastRevenueSnapshot: 0,
      },
    };
  }
  const o = s.ownership;
  if (!Array.isArray(o.shareholders) || !o.shareholders.length) {
    o.shareholders = [
      {
        id: 1,
        name: s.producer || "Founder",
        category: "Founder",
        shares: INITIAL_SHARES,
        investedAmount: Math.max(0, s.cash || 0),
        round: "Founding",
        week: 0,
        dividendsPaid: 0,
      },
    ];
    o.totalShares = INITIAL_SHARES;
    o.seq = Math.max(o.seq || 0, 1);
  }
  o.totalShares = sum(o.shareholders, (h) => Math.max(0, h.shares || 0)) || INITIAL_SHARES;
  if (!Array.isArray(o.rounds)) o.rounds = [];
  if (!Array.isArray(o.buybacks)) o.buybacks = [];
  if (!Array.isArray(o.dividends)) o.dividends = [];
  if (!Array.isArray(o.bonds)) o.bonds = [];
  if (!Array.isArray(o.acquisitionFinancings)) o.acquisitionFinancings = [];
  repairFundingRoundLabels(s, o);
  if (!o.publicCompany) {
    o.publicCompany = {
      isPublic: false,
      ticker: makeTicker(s.studio),
      ipoWeek: null,
      ipoPrice: 0,
      sharePrice: 0,
      marketCap: 0,
      floatPct: 0,
      priceHistory: [],
      marketExpectation: 0,
      lastRevenueSnapshot: 0,
    };
  }
  syncCorporateEquity(s);
  return o;
}

export function syncCorporateEquity(s) {
  const o = s.ownership;
  if (!o) return;
  const c = initCorporate(s);
  const total = o.totalShares || 1;
  const founderShares = sum(
    o.shareholders.filter((h) => h.category === "Founder"),
    (h) => h.shares || 0,
  );
  c.founderEquityPct = Math.round((founderShares / total) * 10000) / 100;
}

export function capTable(s) {
  const o = initOwnership(s);
  const total = o.totalShares || 1;
  const val = currentEquityValuation(s);
  const rows = o.shareholders
    .filter((h) => h.shares > 0)
    .map((h) => {
      const fraction = h.shares / total;
      const pct = Math.round(fraction * 10000) / 100;
      return {
        ...h,
        fraction,
        pct,
        impliedValue: Math.round(val * fraction),
      };
    });
  const byCategory = {};
  for (const cat of SHAREHOLDER_CATEGORIES) byCategory[cat] = 0;
  for (const r of rows) {
    byCategory[r.category] = (byCategory[r.category] || 0) + r.fraction * 100;
  }
  for (const k of Object.keys(byCategory)) {
    byCategory[k] = Math.round(byCategory[k] * 100) / 100;
  }
  const exactTotalPct = sum(rows, (r) => r.fraction) * 100;
  return {
    totalShares: total,
    valuation: val,
    sharePrice: total > 0 ? Math.round(((val * 1000) / total) * 100) / 100 : 0, // dollars per share
    rows,
    byCategory,
    founderPct: byCategory.Founder || 0,
    exactTotalPct: Math.round(exactTotalPct * 10000) / 10000,
    isPublic: Boolean(o.publicCompany.isPublic),
    ticker: o.publicCompany.ticker,
  };
}

export function activeBondPrincipal(s) {
  const o = initOwnership(s);
  return sum(
    o.bonds.filter((b) => b.status === "Active"),
    (b) => b.remainingPrincipal || 0,
  );
}

export function currentEquityValuation(s) {
  const o = s.ownership;
  if (o?.publicCompany?.isPublic && o.publicCompany.marketCap > 0) {
    return o.publicCompany.marketCap;
  }
  const base = studioValuation(s).total;
  const bondDebt = o ? activeBondPrincipal(s) : 0;
  return Math.max(500, Math.round(base - bondDebt * 0.5));
}

// Issue newly created shares so the recipient holds targetPct% post-money, diluting all existing holders proportionally.
export function issueNewShares(s, { name, category, targetPct, investedAmount = 0, round = "Issuance", role = null }) {
  const o = initOwnership(s);
  check(SHAREHOLDER_CATEGORIES.includes(category), "Invalid shareholder category");
  const pct = floatNum(targetPct, 0.05, 80);
  const newShares = Math.max(1, Math.round((o.totalShares * pct) / (100 - pct)));
  o.totalShares += newShares;

  // Merge into PublicFloat or same-name Executive/Employee grant if applicable, else add new row
  let holder =
    category === "PublicFloat"
      ? o.shareholders.find((h) => h.category === "PublicFloat")
      : null;
  if (holder) {
    holder.shares += newShares;
    holder.investedAmount = (holder.investedAmount || 0) + investedAmount;
  } else {
    holder = {
      id: ++o.seq,
      name: String(name || category).trim(),
      category,
      shares: newShares,
      investedAmount: Math.max(0, Math.round(investedAmount)),
      round,
      week: s.week || 0,
      dividendsPaid: 0,
      ...(investedAmount > 0 && pct > 0 ? { postMoneyAtEntry: Math.round((investedAmount * 100) / pct) } : {}),
      ...(role ? { role } : {}),
    };
    o.shareholders.push(holder);
  }
  syncCorporateEquity(s);
  return { holder, newShares, postPct: Math.round((newShares / o.totalShares) * 10000) / 100 };
}

export function grantEquityShares(s, { name, category = "Executive", targetPct, role = null }) {
  const o = initOwnership(s);
  const pct = Math.round(floatNum(targetPct, 0.05, 15) * 100) / 100;
  if (!s.rules?.noInvestorPressure) {
    const founderNow = capTable(s).founderPct;
    check(founderNow * (1 - pct / 100) >= 5, "Founder equity cannot dilute below 5%");
  }
  return issueNewShares(s, {
    name,
    category,
    targetPct: pct,
    investedAmount: 0,
    round: role ? "Executive Grant · " + role : "Equity Grant",
    role,
  });
}

function repairFundingRoundLabels(s, o) {
  for (const r of o.rounds || []) {
    const label = fundingRoundLabel(r);
    if (!r.roundName || r.roundName === "undefined" || r.roundName === "Undefined") r.roundName = label;
    if (!r.stage || r.stage === "undefined" || r.stage === "Undefined") r.stage = r.roundName;
    const investor = fundingRoundInvestor(r, "");
    if (investor) {
      if (!r.investorName || r.investorName === "undefined") r.investorName = investor;
      if (!r.investor || r.investor === "undefined") r.investor = investor;
    }
  }
  for (const h of o.shareholders || []) {
    if (!h.round || h.round === "undefined" || h.round === "Undefined") {
      h.round = h.category === "Founder" ? "Founding" : "Equity Round";
    }
  }
  if (o.lastRoundOutcome) {
    const last = o.rounds[o.rounds.length - 1];
    o.lastRoundOutcome.roundName = fundingRoundLabel(o.lastRoundOutcome, fundingRoundLabel(last));
    if (!o.lastRoundOutcome.investorName || o.lastRoundOutcome.investorName === "undefined") {
      o.lastRoundOutcome.investorName = fundingRoundInvestor(o.lastRoundOutcome, fundingRoundInvestor(last));
    }
  }
  const investors = s?.corporate?.investors;
  if (Array.isArray(investors)) {
    for (const inv of investors) {
      if (!inv.round || inv.round === "undefined" || inv.round === "Undefined") inv.round = "Equity Round";
    }
  }
}

export function raiseFundingRound(s, d, pay) {
  const o = initOwnership(s);
  const spec = FUNDING_ROUND_TYPES[d.roundType] || FUNDING_ROUND_TYPES.seed;
  const roundLabel = resolveFundingRoundLabel(s, spec);
  const targetPct = Math.round(floatNum(d.equityPct ?? spec.defaultPct, 0.5, 49) * 100) / 100;
  const baseVal = Math.max(1000, currentEquityValuation(s));
  const preMoney = Math.round(baseVal * spec.valMult);
  const defaultAmt = Math.max(
    spec.minAmount,
    Math.min(spec.maxAmount, Math.round((preMoney * targetPct) / (100 - targetPct))),
  );
  const amount = d.amount != null && d.amount !== "" ? num(d.amount, 50, FUNDING_ROUND_AMOUNT_MAX) : defaultAmt;

  if (!s.rules?.noInvestorPressure) {
    const founderPost = capTable(s).founderPct * (1 - targetPct / 100);
    check(founderPost >= 10, "Founder must retain at least 10% ownership");
  }

  const investorName = String(d.investorName || d.name || roundLabel + " Partners").trim();
  const { holder, newShares, postPct } = issueNewShares(s, {
    name: investorName,
    category: spec.category,
    targetPct,
    investedAmount: amount,
    round: roundLabel,
  });

  pay(s, null, "Funding Round · " + roundLabel + " (" + investorName + ")", amount);
  snapshotPricedRoundBook(s);
  const postMoney = Math.round((amount * 100) / Math.max(0.1, postPct));
  const record = {
    id: o.rounds.length + 1,
    type: spec.id,
    roundName: roundLabel,
    stage: roundLabel,
    investorName,
    investor: investorName,
    category: spec.category,
    amount,
    preMoney: Math.max(0, postMoney - amount),
    postMoney,
    sharesIssued: newShares,
    equityPct: postPct,
    week: s.week || 0,
  };
  o.rounds.push(record);

  // Mirror into legacy corporate investors for balance-sheet compatibility
  const c = initCorporate(s);
  c.investors.push({
    id: ++c.seq,
    name: investorName,
    round: roundLabel,
    equityPct: postPct,
    investedAmount: amount,
    week: s.week || 0,
    expectation: "Scale studio valuation and operating cash flow",
    valuationAtRound: postMoney,
    dividendsPaid: 0,
  });

  o.lastRoundOutcome = {
    week: s.week || 0,
    roundName: roundLabel,
    investorName,
    amount,
    equityPct: postPct,
    postMoney,
  };
  news(
    s,
    s.studio +
      " closed " +
      money(amount) +
      " " +
      roundLabel +
      " from " +
      investorName +
      " (" +
      postPct +
      "% post-money)",
  );
  publish(s, {
    source: "funding-round/" + record.id,
    week: s.week || 0,
    section: "Business",
    score: 89,
    angle: "funding-round",
    refs: [],
    heads: [
      s.studio + " closes " + money(amount) + " " + roundLabel + " led by " + investorName,
      investorName + " leads " + money(amount) + " " + roundLabel + " in " + s.studio,
    ],
    body: [
      s.studio +
        " has closed a " +
        money(amount) +
        " " +
        roundLabel +
        " backed by " +
        investorName +
        " for " +
        postPct +
        "% post-money equity at a " +
        money(postMoney) +
        " valuation.",
      "Founder " +
        (s.producer || "leadership") +
        " plans to deploy the proceeds across studio operations, talent, and upcoming releases.",
    ],
  });
  recordCapitalStructureFundingHistory(s, record);
  return { record, holder };
}

function recordCapitalStructureFundingHistory(s, record) {
  if (!s.startup) return;
  if (!Array.isArray(s.startup.fundingHistory)) s.startup.fundingHistory = [];
  const already = s.startup.fundingHistory.some(
    (h) =>
      h.source === "capital-structure" &&
      Number(h.roundId) === Number(record.id) &&
      Number(h.week) === Number(record.week),
  );
  if (already) return;
  const week = record.week || 0;
  s.startup.fundingHistory.push({
    id: s.startup.fundingHistory.length + 1,
    week,
    year: (s.year || 2026) + Math.floor(week / 52),
    pathId: "capital_" + (record.type || "round"),
    pathGroup: record.roundName,
    name: record.roundName,
    roundName: record.roundName,
    investor: record.investorName,
    amount: record.amount,
    equityPct: record.equityPct,
    dilutive: true,
    financingKind: "equity",
    source: "capital-structure",
    roundId: record.id,
    notes: record.roundName + " · " + record.equityPct + "% equity",
  });
}

export function buybackShares(s, d, pay, availableCash) {
  const o = initOwnership(s);
  const nonFounder = o.shareholders.filter((h) => h.category !== "Founder" && h.shares > 0);
  check(nonFounder.length > 0, "No outside shares available to repurchase");

  const target = d.holderId
    ? nonFounder.find((h) => h.id === Number(d.holderId))
    : nonFounder.find((h) => h.category === "PublicFloat") || nonFounder[0];
  check(target, "Select a valid outside shareholder for share repurchase");

  const val = currentEquityValuation(s);
  const spend = num(d.amount, 50, SHARE_BUYBACK_AMOUNT_MAX);
  if (!s.rules?.unlimited) {
    check(spend <= (availableCash ?? s.cash), "Insufficient available cash for share buyback");
  }

  const pricePerShareK = val / Math.max(1, o.totalShares);
  const sharesToBuy = Math.min(target.shares, Math.max(1, Math.round(spend / Math.max(1e-9, pricePerShareK))));
  const actualCost = Math.min(spend, Math.max(1, Math.round(sharesToBuy * pricePerShareK)));

  target.shares -= sharesToBuy;
  o.totalShares = sum(o.shareholders, (h) => Math.max(0, h.shares || 0));
  if (o.publicCompany.isPublic) {
    const pub = o.shareholders.find((h) => h.category === "PublicFloat");
    o.publicCompany.floatPct = pub ? Math.round((pub.shares / o.totalShares) * 10000) / 100 : 0;
  }
  syncCorporateEquity(s);

  pay(s, null, "Share Repurchase · " + target.name, -actualCost);
  const entry = {
    id: o.buybacks.length + 1,
    holderName: target.name,
    category: target.category,
    sharesRetired: sharesToBuy,
    cost: actualCost,
    week: s.week || 0,
  };
  o.buybacks.push(entry);
  news(
    s,
    s.studio +
      " repurchased and retired " +
      sharesToBuy.toLocaleString("en-US") +
      " shares from " +
      target.name +
      " for " +
      money(actualCost),
  );
  return entry;
}

export function payOwnershipDividend(s, amountInput, pay, availableCash) {
  const o = initOwnership(s);
  const amount = num(amountInput, 50, 100000000);
  if (!s.rules?.unlimited) {
    check(amount <= (availableCash ?? s.cash), "Insufficient available cash to declare dividend");
  }
  pay(s, null, "Dividend distribution", -amount);

  const total = o.totalShares || 1;
  const activeHolders = o.shareholders.filter((h) => h.shares > 0);
  let distributed = 0;
  let founderPayout = 0;
  const payouts = [];

  activeHolders.forEach((h, idx) => {
    const shareAmt =
      idx === activeHolders.length - 1
        ? amount - distributed
        : Math.round((amount * h.shares) / total);
    distributed += shareAmt;
    h.dividendsPaid = (h.dividendsPaid || 0) + shareAmt;
    if (h.category === "Founder") founderPayout += shareAmt;
    payouts.push({ id: h.id, name: h.name, category: h.category, amount: shareAmt });
  });

  const founderPct = capTable(s).founderPct;
  const entry = {
    week: s.week || 0,
    totalAmount: amount,
    founderPayout,
    outsidePayout: amount - founderPayout,
    founderPct,
    payouts,
  };
  o.dividends.push(entry);

  // Mirror into corporate.dividends for legacy reports
  const c = initCorporate(s);
  c.dividends.push({
    week: s.week || 0,
    totalAmount: amount,
    founderPayout,
    investorPayout: amount - founderPayout,
    founderPct,
  });

  if (founderPayout > 0) {
    recordPersonalEarning(s, {
      amount: founderPayout,
      role: "Producer",
      source: "Studio Dividend (" + founderPct + "% ownership)",
    });
  }
  news(
    s,
    s.studio +
      " paid " +
      money(amount) +
      " dividend (Founder: " +
      money(founderPayout) +
      ", Other holders: " +
      money(amount - founderPayout) +
      ")",
  );
  return entry;
}

export function issueCorporateBond(s, d, pay) {
  const o = initOwnership(s);
  const principal = num(d.principal ?? d.amount, 500, CORPORATE_BOND_PRINCIPAL_MAX);
  const val = currentEquityValuation(s);
  const currentBonds = activeBondPrincipal(s);
  if (!s.rules?.unlimited && !s.rules?.noInvestorPressure) {
    check(
      currentBonds + principal <= Math.max(10000, val * 1.5),
      "Bond issuance exceeds debt capacity (1.5x valuation)",
    );
  }
  const termYears = num(d.termYears ?? 3, 1, CORPORATE_BOND_TERM_YEARS_MAX);
  // Coupon rate reflects creditworthiness (5% to 10%)
  const leverage = (currentBonds + principal + (s.debt || 0)) / Math.max(5000, val);
  const couponRate =
    d.couponRate != null && d.couponRate !== ""
      ? floatNum(d.couponRate, 3, 15) / 100
      : Math.round(clampNum(5.2 + leverage * 2.5 - (s.rep || 0) * 0.015, 4.5, 11.5) * 10) / 1000;

  const bond = {
    id: ++o.seq,
    label: String(d.label || "Senior Notes " + (o.bonds.length + 1)).trim(),
    principal,
    remainingPrincipal: principal,
    couponRate,
    issuedWeek: s.week || 0,
    maturityWeek: (s.week || 0) + termYears * 52,
    couponPaidTotal: 0,
    status: "Active",
  };
  o.bonds.push(bond);
  pay(s, null, "Corporate Bond Issuance · " + bond.label, principal);
  news(
    s,
    s.studio +
      " issued " +
      money(principal) +
      " corporate bond (" +
      (couponRate * 100).toFixed(1) +
      "% coupon, " +
      termYears +
      "y maturity)",
  );
  return bond;
}

export function repayCorporateBond(s, bondId, pay, availableCash) {
  const o = initOwnership(s);
  const bond = o.bonds.find((b) => b.id === Number(bondId) && b.status === "Active");
  check(bond, "Active corporate bond not found");
  const amt = bond.remainingPrincipal;
  if (!s.rules?.unlimited) {
    check(amt <= (availableCash ?? s.cash), "Insufficient cash to redeem bond");
  }
  pay(s, null, "Corporate Bond Redemption · " + bond.label, -amt);
  bond.remainingPrincipal = 0;
  bond.status = "Retired";
  news(s, s.studio + " redeemed " + bond.label + " (" + money(amt) + ")");
  return bond;
}

// Structured acquisition financing (cash / debt / equity mix)
export function financeAcquisition(s, { targetName, price, cashPct = 50, debtPct = 30, equityPct = 20 }, pay, availableCash) {
  const o = initOwnership(s);
  // Up to $1T: mega-conglomerate buyouts (Disney $100B+) must be financeable.
  const total = num(price, 100, 1000000000);
  const cPct = num(cashPct, 0, 100);
  const dPct = num(debtPct, 0, 100);
  const ePct = num(equityPct, 0, 100);
  check(Math.abs(cPct + dPct + ePct - 100) < 0.01, "Cash + Debt + Equity percentages must sum to 100%");

  const cashPart = Math.round((total * cPct) / 100);
  const debtPart = Math.round((total * dPct) / 100);
  const equityPart = total - cashPart - debtPart;

  if (!s.rules?.unlimited && cashPart > 0) {
    check(cashPart <= (availableCash ?? s.cash), "Insufficient cash for cash portion of acquisition");
  }
  if (cashPart > 0) {
    pay(s, null, "Acquisition Cash · " + targetName, -cashPart);
  }
  let bond = null;
  if (debtPart > 0) {
    bond = {
      id: ++o.seq,
      label: "Acquisition Debt · " + targetName,
      principal: debtPart,
      remainingPrincipal: debtPart,
      couponRate: 0.068,
      issuedWeek: s.week || 0,
      maturityWeek: (s.week || 0) + 260,
      couponPaidTotal: 0,
      status: "Active",
    };
    o.bonds.push(bond);
  }
  let issued = null;
  if (equityPart > 0) {
    const val = Math.max(2000, currentEquityValuation(s));
    const eqPct = clampNum((equityPart / (val + equityPart)) * 100, 0.5, 45);
    issued = issueNewShares(s, {
      name: targetName + " Sellers",
      category: "Strategic",
      targetPct: eqPct,
      investedAmount: equityPart,
      round: "Acquisition Consideration",
    });
  }
  const rec = {
    id: o.acquisitionFinancings.length + 1,
    targetName,
    total,
    cashPart,
    debtPart,
    equityPart,
    equityIssuedPct: issued?.postPct || 0,
    bondId: bond?.id || null,
    week: s.week || 0,
  };
  o.acquisitionFinancings.push(rec);
  return rec;
}

export function canGoPublic(s) {
  const o = initOwnership(s);
  if (s.rules?.noPublicMarkets) return { eligible: false, reason: "Public markets disabled in Sandbox" };
  if (o.publicCompany.isPublic) return { eligible: false, reason: "Already a public company" };
  const val = currentEquityValuation(s);
  if (!s.rules?.unlimited && val < 50000) {
    return { eligible: false, reason: "Requires at least $50M valuation (current: " + money(val) + ")" };
  }
  return { eligible: true, valuation: val };
}

export function launchIPO(s, d, pay) {
  const o = initOwnership(s);
  const checkElig = canGoPublic(s);
  check(checkElig.eligible, checkElig.reason || "Not eligible for IPO");

  const ticker = String(d.ticker || o.publicCompany.ticker || makeTicker(s.studio))
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 5);
  check(ticker.length >= 2, "Enter a 2-5 letter ticker symbol");

  const floatPct = num(d.floatPct ?? 20, 10, 45);
  const preMoney = Math.max(50000, currentEquityValuation(s));
  const grossProceeds = Math.round((preMoney * floatPct) / (100 - floatPct));
  const underwritingFee = Math.round(grossProceeds * 0.05);
  const netProceeds = grossProceeds - underwritingFee;

  issueNewShares(s, {
    name: "Public Float (" + ticker + ")",
    category: "PublicFloat",
    targetPct: floatPct,
    investedAmount: grossProceeds,
    round: "IPO",
  });

  pay(s, null, "IPO Proceeds (" + ticker + ")", netProceeds);

  const postCap = preMoney + netProceeds;
  const sharePrice = Math.round(((postCap * 1000) / o.totalShares) * 100) / 100;
  o.publicCompany = {
    isPublic: true,
    ticker,
    ipoWeek: s.week || 0,
    ipoPrice: sharePrice,
    sharePrice,
    marketCap: postCap,
    floatPct: capTable(s).byCategory.PublicFloat || floatPct,
    priceHistory: [{ week: s.week || 0, price: sharePrice, marketCap: postCap }],
    marketExpectation: Math.round(postCap * 0.015), // expected quarterly revenue/growth proxy
    lastRevenueSnapshot: sum(s.ledger.slice(-13), (x) => (x[2] > 0 ? x[2] : 0)),
  };

  news(
    s,
    s.studio +
      " completed its IPO as $" +
      ticker +
      " raising " +
      money(netProceeds) +
      " at $" +
      sharePrice.toFixed(2) +
      "/share",
  );
  return o.publicCompany;
}

export function ownershipWeek(s, pay) {
  const o = initOwnership(s);

  // 1. Corporate bond quarterly coupon interest & maturity repayment
  for (const b of o.bonds) {
    if (b.status !== "Active") continue;
    const elapsed = (s.week || 0) - (b.issuedWeek || 0);
    if (elapsed > 0 && elapsed % 13 === 0) {
      const coupon = Math.max(1, Math.round((b.remainingPrincipal * b.couponRate) / 4));
      pay(s, null, "Corporate Bond Coupon · " + b.label, -coupon, true);
      b.couponPaidTotal = (b.couponPaidTotal || 0) + coupon;
    }
    if ((s.week || 0) >= b.maturityWeek) {
      if (s.cash >= b.remainingPrincipal || s.rules?.unlimited) {
        pay(s, null, "Corporate Bond Maturity · " + b.label, -b.remainingPrincipal, true);
        b.remainingPrincipal = 0;
        b.status = "Retired";
        news(s, b.label + " matured and was repaid in full");
      } else {
        // Auto-refinance for 2 years at +1.5% spread if cash tight
        b.maturityWeek = (s.week || 0) + 104;
        b.couponRate = Math.min(0.14, b.couponRate + 0.015);
        news(s, b.label + " refinanced for 2 years at " + (b.couponRate * 100).toFixed(1) + "%");
      }
    }
  }

  // 2. Public company weekly share price simulation
  const pub = o.publicCompany;
  if (pub.isPublic && !s.rules?.noPublicMarkets) {
    const val = studioValuation(s);
    const totalDebt = (s.debt || 0) + activeBondPrincipal(s);
    const debtRatio = totalDebt / Math.max(10000, val.total + totalDebt);

    // Recent financial performance (last 13 weeks net receipts vs prior)
    const recentRev = sum(
      (s.ledger || []).filter((x) => x[0] > (s.week || 0) - 13 && x[2] > 0),
      (x) => x[2],
    );
    const recentExp = sum(
      (s.ledger || []).filter((x) => x[0] > (s.week || 0) - 13 && x[2] < 0),
      (x) => -x[2],
    );
    const profitMargin = recentRev > 0 ? (recentRev - recentExp) / Math.max(1000, recentRev) : -0.05;
    const growthDelta =
      pub.lastRevenueSnapshot > 0
        ? clampNum((recentRev - pub.lastRevenueSnapshot) / Math.max(2000, pub.lastRevenueSnapshot), -0.3, 0.4)
        : 0;

    // Major recent releases & acquisitions catalysts
    const recentHits = (s.films || []).filter(
      (f) => f.release && (s.week || 0) - f.release >= 0 && (s.week || 0) - f.release <= 6 && (f.dom || 0) + (f.int || 0) > (f.budget || 0) * 1.5,
    ).length;
    const recentAcq = (s.corporate?.subsidiaries || []).filter(
      (sub) => (s.week || 0) - (sub.acquiredWeek || 0) <= 8,
    ).length;

    // Deterministic weekly sentiment noise (-1.5% to +1.5%)
    const hash = Math.sin(((s.seed || 1) + (s.week || 1) * 7919) * 0.017) * 0.015;

    const targetCap = Math.max(
      10000,
      Math.round(
        val.total *
          (1 +
            clampNum(profitMargin * 0.18, -0.15, 0.25) +
            growthDelta * 0.15 +
            recentHits * 0.04 +
            recentAcq * 0.03 -
            debtRatio * 0.22 +
            hash),
      ),
    );
    // Smooth convergence toward fundamental targetCap
    const nextCap = Math.max(
      5000,
      Math.round((pub.marketCap || targetCap) * 0.8 + targetCap * 0.2),
    );
    pub.marketCap = nextCap;
    pub.sharePrice = Math.round(((nextCap * 1000) / Math.max(1, o.totalShares)) * 100) / 100;
    pub.lastRevenueSnapshot = recentRev;
    pub.priceHistory.push({ week: s.week || 0, price: pub.sharePrice, marketCap: nextCap });
    if (pub.priceHistory.length > 260) pub.priceHistory.shift();
  }
}

export function ownershipAction(s, a, d, pay, availableCash) {
  switch (a) {
    case "raiseFundingRound":
      raiseFundingRound(s, d, pay);
      return true;
    case "buybackShares":
      buybackShares(s, d, pay, availableCash);
      return true;
    case "payOwnershipDividend":
      payOwnershipDividend(s, d.amount, pay, availableCash);
      return true;
    case "issueCorporateBond":
      issueCorporateBond(s, d, pay);
      return true;
    case "repayCorporateBond":
      repayCorporateBond(s, d.bondId ?? d.id, pay, availableCash);
      return true;
    case "launchIPO":
      launchIPO(s, d, pay);
      return true;
    default:
      return false;
  }
}

// Record the studio book value right after a priced round closes, so later
// performance is measured against the studio as it stood when investors priced it.
export function snapshotPricedRoundBook(s) {
  const o = initOwnership(s);
  const book = studioValuation(s).book;
  const wk = s.week || 0;
  const last = o.rounds[o.rounds.length - 1];
  if (last && (last.week || 0) === wk && last.bookAtRound == null) last.bookAtRound = book;
  for (const h of o.shareholders) {
    if (h.category !== "Founder" && (h.week || 0) === wk && h.investedAmount > 0 && h.bookAtRound == null) h.bookAtRound = book;
  }
  for (const inv of s.corporate?.investors || []) {
    if ((inv.week || 0) === wk && inv.valuationAtRound > 0 && inv.bookAtRound == null) inv.bookAtRound = book;
  }
}
