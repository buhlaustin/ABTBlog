import { check, clamp, num, news, sum } from "./world.js";
import { studioValuation } from "./production.js";
import { recordPersonalEarning, recordPersonalShareSale } from "./career.js";
import { initCorporate } from "./corporate.js";
import { money } from "./currency.js";
import { publish } from "./editor.js";
import { financeArmAdjustedRate } from "./operating-division-benefits.js";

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
/** Corporate bond principal ceiling ($100B in $K). */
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
      splits: [],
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
        lastSplitWeek: null,
        ipoNetProceeds: 0,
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
  if (!Array.isArray(o.splits)) o.splits = [];
  if (!Array.isArray(o.secondarySales)) o.secondarySales = [];
  if (!Array.isArray(o.placements)) o.placements = [];
  repairFundingRoundLabels(s, o);
  repairDuplicateExecutiveHolders(o);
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
      lastSplitWeek: null,
      ipoNetProceeds: 0,
    };
  }
  if (o.publicCompany.lastSplitWeek === undefined) o.publicCompany.lastSplitWeek = null;
  if (o.publicCompany.ipoNetProceeds == null) {
    o.publicCompany.ipoNetProceeds = o.publicCompany.isPublic ? ipoProceedsFromLedger(s) : 0;
  }
  syncCorporateEquity(s);
  return o;
}

export const PUBLIC_EQUITY_BLOCK_REASON =
  "This studio now raises equity through public markets.";

export const FORWARD_SPLIT_RATIOS = [2, 3, 4, 5, 10];
export const REVERSE_SPLIT_RATIOS = [2, 3, 4, 5, 10];
export const SPLIT_COOLDOWN_WEEKS = 13;
export const SUGGESTED_IPO_TARGET_LOW = 18;
export const SUGGESTED_IPO_TARGET_HIGH = 28;

export function isPublicStudio(s) {
  return Boolean(s?.ownership?.publicCompany?.isPublic);
}

export function formatShareCount(n) {
  const v = Number(n) || 0;
  if (Math.abs(v - Math.round(v)) < 0.001) return Math.round(v).toLocaleString("en-US");
  return v.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

function roundPrice(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function ipoProceedsFromLedger(s) {
  let total = 0;
  for (const row of s?.ledger || []) {
    if (/^IPO Proceeds/i.test(String(row?.[1] || "")) && row[2] > 0) total += row[2];
  }
  return total;
}

export function ipoProceedsRaised(s) {
  const o = s?.ownership;
  if (!o?.publicCompany?.isPublic) return 0;
  if (o.publicCompany.ipoNetProceeds > 0) return o.publicCompany.ipoNetProceeds;
  return ipoProceedsFromLedger(s);
}

function founderShareCount(o) {
  return sum(
    (o.shareholders || []).filter((h) => h.category === "Founder"),
    (h) => h.shares || 0,
  );
}

function snapshotHolders(o) {
  const total = o.totalShares || 1;
  return (o.shareholders || []).map((h) => ({
    id: h.id,
    name: h.name,
    category: h.category,
    shares: h.shares || 0,
    pct: ((h.shares || 0) / total) * 100,
  }));
}

export function formatSplitRatioLabel(ratio, { beforeListing = false } = {}) {
  const r = Number(ratio) || 1;
  if (Math.abs(r - 1) < 1e-9) return beforeListing ? "No split before listing" : "No split";
  const suffix = beforeListing ? " before listing" : "";
  if (r > 1) {
    const n = Math.abs(r - Math.round(r)) < 0.005 ? String(Math.round(r)) : r.toFixed(2);
    return n + ":1 split" + suffix;
  }
  const inv = 1 / r;
  const n = Math.abs(inv - Math.round(inv)) < 0.005 ? String(Math.round(inv)) : inv.toFixed(2);
  return "1:" + n + " reverse split" + suffix;
}

function parseSplitRatio(d = {}) {
  if (d.ratio != null && d.ratio !== "") {
    const r = Number(d.ratio);
    check(Number.isFinite(r) && r > 0 && r !== 1, "Choose a valid split ratio");
    return r;
  }
  const kind = String(d.kind || d.splitKind || "forward").toLowerCase();
  const factor = Number(d.factor ?? d.splitFactor);
  if (kind === "reverse") {
    check(REVERSE_SPLIT_RATIOS.includes(factor), "Choose a reverse split of 1:2, 1:3, 1:4, 1:5, or 1:10");
    return 1 / factor;
  }
  check(FORWARD_SPLIT_RATIOS.includes(factor), "Choose a forward split of 2:1, 3:1, 4:1, 5:1, or 10:1");
  return factor;
}

function allocateSplitShares(holders, ratio, { integer = false } = {}) {
  const active = holders.filter((h) => h.shares > 0);
  if (!integer) {
    return holders.map((h) => (h.shares > 0 ? h.shares * ratio : h.shares));
  }
  const exact = active.map((h) => h.shares * ratio);
  const floors = exact.map((v) => Math.max(1, Math.floor(v)));
  let remain = Math.max(0, Math.round(sum(exact, (v) => v)) - sum(floors, (v) => v));
  const order = exact
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  for (const row of order) {
    if (remain <= 0) break;
    floors[row.i] += 1;
    remain -= 1;
  }
  const nextById = new Map(active.map((h, i) => [h.id, floors[i]]));
  return holders.map((h) => (h.shares > 0 ? nextById.get(h.id) : h.shares));
}

function applyShareRatio(s, ratio, { integer = false } = {}) {
  const o = initOwnership(s);
  check(Number.isFinite(ratio) && ratio > 0, "Split ratio must be positive");
  const oldTotal = o.totalShares || 1;
  const nextShares = allocateSplitShares(o.shareholders, ratio, { integer });
  o.shareholders.forEach((h, i) => {
    if (!(h.shares > 0)) return;
    check(nextShares[i] > 0, "A split cannot drop a holder to zero shares");
    h.shares = nextShares[i];
  });
  o.totalShares = sum(o.shareholders, (h) => Math.max(0, h.shares || 0));
  const actualRatio = o.totalShares / oldTotal;
  for (const r of o.rounds || []) {
    if (r.sharesIssued > 0) r.sharesIssued = r.sharesIssued * actualRatio;
  }
  for (const b of o.buybacks || []) {
    if (b.sharesRetired > 0) b.sharesRetired = b.sharesRetired * actualRatio;
  }
  for (const sale of o.secondarySales || []) {
    if (sale.shares > 0) sale.shares = sale.shares * actualRatio;
    if (sale.sharePrice > 0) sale.sharePrice = roundPrice(sale.sharePrice / actualRatio);
    if (sale.effectivePrice > 0) sale.effectivePrice = roundPrice(sale.effectivePrice / actualRatio);
    if (sale.sharePriceAfter > 0) sale.sharePriceAfter = roundPrice(sale.sharePriceAfter / actualRatio);
  }
  for (const deal of o.placements || []) {
    if (deal.shares > 0) deal.shares = deal.shares * actualRatio;
    if (deal.dealPrice > 0) deal.dealPrice = roundPrice(deal.dealPrice / actualRatio);
  }
  ratio = actualRatio;
  const pub = o.publicCompany;
  if (pub.ipoPrice > 0) pub.ipoPrice = roundPrice(pub.ipoPrice / ratio);
  if (pub.sharePrice > 0) pub.sharePrice = roundPrice(pub.sharePrice / ratio);
  for (const series of [pub.priceHistory, pub.quarterlyPriceHistory]) {
    if (!Array.isArray(series)) continue;
    for (const pt of series) {
      if (pt && pt.price > 0) pt.price = roundPrice(pt.price / ratio);
    }
  }
  if (pub.isPublic && pub.marketCap > 0 && o.totalShares > 0) {
    pub.sharePrice = roundPrice((pub.marketCap * 1000) / o.totalShares);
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

export function fundamentalEquityValue(s) {
  const o = s.ownership;
  const base = studioValuation(s).total;
  const bondDebt = o ? activeBondPrincipal(s) : 0;
  return Math.max(500, Math.round(base - bondDebt * 0.5));
}

export function currentEquityValuation(s) {
  const o = s.ownership;
  if (o?.publicCompany?.isPublic && o.publicCompany.marketCap > 0) {
    return o.publicCompany.marketCap;
  }
  return fundamentalEquityValue(s);
}

export function debtCapacityValuation(s) {
  return fundamentalEquityValue(s);
}

const EMPLOYEE_OPTION_POOL_NAME = "Employee Option Pool";

function shareholderBaseName(name) {
  return String(name || "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();
}

function shareholderNamesMatch(a, b) {
  const left = shareholderBaseName(a).toLowerCase();
  const right = shareholderBaseName(b).toLowerCase();
  return Boolean(left) && left === right;
}

function isEmployeeOptionPoolName(name) {
  return String(name || "").trim() === EMPLOYEE_OPTION_POOL_NAME;
}

function isNamedGrantHolder(holder) {
  if (!holder) return false;
  if (holder.category === "Executive") return true;
  return holder.category === "Employee" && !isEmployeeOptionPoolName(holder.name);
}

function namedGrantHoldersMatch(existing, incoming) {
  if (!isNamedGrantHolder(existing) || !incoming) return false;
  if (existing.category !== incoming.category) return false;
  if (incoming.category === "Employee" && isEmployeeOptionPoolName(incoming.name)) return false;
  if (existing.role && incoming.role) {
    return String(existing.role) === String(incoming.role) && shareholderNamesMatch(existing.name, incoming.name);
  }
  return shareholderNamesMatch(existing.name, incoming.name);
}

function findExistingGrantHolder(shareholders, spec) {
  if (spec.category === "PublicFloat") {
    return shareholders.find((h) => h.category === "PublicFloat") || null;
  }
  if (spec.category !== "Executive" && !(spec.category === "Employee" && !isEmployeeOptionPoolName(spec.name))) {
    return null;
  }
  return shareholders.find((h) => namedGrantHoldersMatch(h, spec)) || null;
}

function repairDuplicateExecutiveHolders(o) {
  const holders = Array.isArray(o.shareholders) ? o.shareholders : [];
  const execIndexes = [];
  holders.forEach((h, i) => {
    if (h?.category === "Executive") execIndexes.push(i);
  });
  if (execIndexes.length < 2) return;

  const parent = execIndexes.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a, b) => {
    const pa = find(a);
    const pb = find(b);
    if (pa !== pb) parent[pb] = pa;
  };

  for (let i = 0; i < execIndexes.length; i++) {
    for (let j = i + 1; j < execIndexes.length; j++) {
      if (namedGrantHoldersMatch(holders[execIndexes[i]], holders[execIndexes[j]])) union(i, j);
    }
  }

  const groups = new Map();
  for (let i = 0; i < execIndexes.length; i++) {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(execIndexes[i]);
  }

  const drop = new Set();
  for (const indexes of groups.values()) {
    if (indexes.length < 2) continue;
    indexes.sort((a, b) => a - b);
    const keeper = holders[indexes[0]];
    for (let k = 1; k < indexes.length; k++) {
      const extra = holders[indexes[k]];
      keeper.shares = (keeper.shares || 0) + (extra.shares || 0);
      keeper.investedAmount = (keeper.investedAmount || 0) + (extra.investedAmount || 0);
      keeper.dividendsPaid = (keeper.dividendsPaid || 0) + (extra.dividendsPaid || 0);
      if (!keeper.role && extra.role) keeper.role = extra.role;
      drop.add(indexes[k]);
    }
    const plain = shareholderBaseName(keeper.name);
    if (plain) keeper.name = plain;
  }
  if (drop.size) o.shareholders = holders.filter((_, i) => !drop.has(i));
}

// Issue newly created shares so the recipient holds targetPct% post-money, diluting all existing holders proportionally.
export function issueNewShares(s, { name, category, targetPct, investedAmount = 0, round = "Issuance", role = null }) {
  const o = initOwnership(s);
  check(SHAREHOLDER_CATEGORIES.includes(category), "Invalid shareholder category");
  const pct = floatNum(targetPct, 0.05, 80);
  const newShares = Math.max(1, Math.round((o.totalShares * pct) / (100 - pct)));
  o.totalShares += newShares;

  // Merge into PublicFloat or an existing Executive/named-Employee grant, else add new row
  let holder = findExistingGrantHolder(o.shareholders, { name, category, role });
  if (holder) {
    holder.shares += newShares;
    holder.investedAmount = (holder.investedAmount || 0) + investedAmount;
    if (role && !holder.role) holder.role = role;
    const plain = shareholderBaseName(holder.name);
    if (plain && holder.category === "Executive") holder.name = plain;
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
  check(!o.publicCompany.isPublic, PUBLIC_EQUITY_BLOCK_REASON);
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
  const val = debtCapacityValuation(s);
  const currentBonds = activeBondPrincipal(s);
  const termYears = num(d.termYears ?? 3, 1, CORPORATE_BOND_TERM_YEARS_MAX);
  // Coupon rate reflects creditworthiness (5% to 10%)
  const leverage = (currentBonds + principal + (s.debt || 0)) / Math.max(5000, val);
  const couponRate =
    d.couponRate != null && d.couponRate !== ""
      ? floatNum(d.couponRate, 3, 15) / 100
      : financeArmAdjustedRate(
          s,
          Math.round(clampNum(5.2 + leverage * 2.5 - (s.rep || 0) * 0.015, 4.5, 11.5) * 10) / 1000,
          { floor: 0.045, cap: 0.115 },
        );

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
      couponRate: financeArmAdjustedRate(s, 0.068, { floor: 0, cap: 0.14 }),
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

function parseOptionalPrice(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  check(Number.isFinite(n) && n > 0, "Enter a share price above $0");
  return n;
}

function ipoTargetPrice(d = {}) {
  const single = parseOptionalPrice(d.targetPrice);
  const low = parseOptionalPrice(d.targetPriceLow ?? d.targetLow);
  const high = parseOptionalPrice(d.targetPriceHigh ?? d.targetHigh);
  if (low != null && high != null) {
    check(high >= low, "Target offer price range must have a high price at least as large as the low price");
    return { low, high, target: (low + high) / 2 };
  }
  if (single != null) return { low: single, high: single, target: single };
  if (low != null) return { low, high: low, target: low };
  if (high != null) return { low: high, high, target: high };
  return { low: null, high: null, target: null };
}

function simulateFloatIssue(totalShares, floatPct) {
  const newShares = Math.max(1, Math.round((totalShares * floatPct) / (100 - floatPct)));
  return { newShares, postTotal: totalShares + newShares };
}

function offerPriceFromPreMoney(preMoney, shares) {
  return roundPrice((preMoney * 1000) / Math.max(1, shares));
}

function offerPriceAfterSplit(s, preMoney, ratio) {
  const o = initOwnership(s);
  const splitShareList = allocateSplitShares(o.shareholders, ratio, {
    integer: Math.abs(ratio - 1) > 1e-12,
  });
  const sharesAfterSplit = sum(splitShareList, (n) => Math.max(0, n || 0));
  return offerPriceFromPreMoney(preMoney, sharesAfterSplit);
}

function plannedPreIpoSplitRatio(s, preMoney, targetInfo, naturalPrice) {
  if (!(targetInfo.target > 0) || !(preMoney > 0)) return 1;
  if (
    targetInfo.low != null &&
    targetInfo.high != null &&
    naturalPrice >= targetInfo.low &&
    naturalPrice <= targetInfo.high
  ) {
    return 1;
  }

  const candidates = [1];
  for (let n = 2; n <= 1000; n++) {
    candidates.push(n);
    candidates.push(1 / n);
  }

  let best = 1;
  let bestScore = Infinity;
  let bestInRange = false;
  for (const ratio of candidates) {
    const price = offerPriceAfterSplit(s, preMoney, ratio);
    if (!(price > 0)) continue;
    const inRange =
      targetInfo.low != null &&
      targetInfo.high != null &&
      price >= targetInfo.low &&
      price <= targetInfo.high;
    const dist = Math.abs(price - targetInfo.target);
    const better =
      (inRange && !bestInRange) ||
      (inRange === bestInRange && dist < bestScore - 1e-9) ||
      (inRange === bestInRange && Math.abs(dist - bestScore) < 1e-9 && Math.abs(ratio - 1) < Math.abs(best - 1));
    if (better) {
      best = ratio;
      bestScore = dist;
      bestInRange = inRange;
    }
  }
  return best;
}

export function previewIPO(s, d = {}) {
  const o = initOwnership(s);
  const eligibility = canGoPublic(s);
  const ticker = String(d.ticker || o.publicCompany.ticker || makeTicker(s.studio))
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 5);
  const floatPct = Math.max(10, Math.min(45, Math.round(Number(d.floatPct ?? 20) || 20)));
  const preMoney = Math.max(50000, currentEquityValuation(s));
  const grossProceeds = Math.round((preMoney * floatPct) / (100 - floatPct));
  const underwritingFee = Math.round(grossProceeds * 0.05);
  const netProceeds = grossProceeds - underwritingFee;
  // Opening market cap is the IPO print: pre-money plus the gross raise.
  // The 5% underwriting fee is a cash cost, not a markdown of existing shares.
  const postCap = preMoney + grossProceeds;
  const targetInfo = ipoTargetPrice(d);
  const naturalPrice = offerPriceFromPreMoney(preMoney, o.totalShares);
  const splitRatio = plannedPreIpoSplitRatio(s, preMoney, targetInfo, naturalPrice);

  const founderBefore = founderShareCount(o);
  const founderPctBefore = (founderBefore / Math.max(1, o.totalShares)) * 100;
  const founderStakeBefore = Math.round(preMoney * (founderBefore / Math.max(1, o.totalShares)));
  const sharesBefore = o.totalShares;

  const splitShareList = allocateSplitShares(o.shareholders, splitRatio, { integer: Math.abs(splitRatio - 1) > 1e-12 });
  const splitHolders = o.shareholders.map((h, i) => ({
    ...h,
    shares: splitShareList[i],
  }));
  const sharesAfterSplit = sum(splitHolders, (h) => Math.max(0, h.shares || 0));
  const founderAfterSplit = sum(
    splitHolders.filter((h) => h.category === "Founder"),
    (h) => h.shares || 0,
  );
  const founderStakeAfterSplit = Math.round(preMoney * (founderAfterSplit / Math.max(1, sharesAfterSplit)));
  const issued = simulateFloatIssue(sharesAfterSplit, floatPct);
  const offerPrice = offerPriceFromPreMoney(preMoney, sharesAfterSplit);
  const founderSharesAfterIpo = founderAfterSplit;
  const founderPctAfter = (founderSharesAfterIpo / Math.max(1, issued.postTotal)) * 100;
  const founderStakeAfterIpo = Math.round((offerPrice * founderSharesAfterIpo) / 1000);

  return {
    eligible: eligibility.eligible,
    reason: eligibility.reason || "",
    ticker,
    floatPct,
    preMoney,
    grossProceeds,
    underwritingFee,
    netProceeds,
    postCap,
    sharesSold: issued.newShares,
    offerPrice,
    naturalPrice,
    targetLow: targetInfo.low,
    targetHigh: targetInfo.high,
    targetPrice: targetInfo.target,
    splitRatio,
    splitLabel: formatSplitRatioLabel(splitRatio, { beforeListing: true }),
    sharesBefore,
    sharesAfterSplit,
    totalSharesAfter: issued.postTotal,
    founderSharesBefore: founderBefore,
    founderSharesAfterSplit: founderAfterSplit,
    founderPctBefore,
    founderPctAfter,
    founderStakeBefore,
    founderStakeAfterSplit,
    founderStakeAfterIpo,
    holdersBefore: snapshotHolders(o),
  };
}

export function launchIPO(s, d, pay) {
  const o = initOwnership(s);
  const checkElig = canGoPublic(s);
  check(checkElig.eligible, checkElig.reason || "Not eligible for IPO");

  const plan = previewIPO(s, d);
  check(plan.ticker.length >= 2, "Enter a 2-5 letter ticker symbol");
  const preIpoValue = studioValuation(s).total;

  if (Math.abs(plan.splitRatio - 1) > 1e-12) {
    applyShareRatio(s, plan.splitRatio, { integer: true });
    const impliedBefore = plan.sharesBefore > 0 ? roundPrice((plan.preMoney * 1000) / plan.sharesBefore) : 0;
    const impliedAfter = o.totalShares > 0 ? roundPrice((plan.preMoney * 1000) / o.totalShares) : 0;
    o.splits.push({
      week: s.week || 0,
      ratio: plan.splitRatio,
      label: plan.splitLabel,
      kind: "pre-ipo",
      priceBefore: impliedBefore,
      priceAfter: impliedAfter,
      sharesBefore: plan.sharesBefore,
      sharesAfter: o.totalShares,
    });
  }

  issueNewShares(s, {
    name: "Public Float (" + plan.ticker + ")",
    category: "PublicFloat",
    targetPct: plan.floatPct,
    investedAmount: plan.grossProceeds,
    round: "IPO",
  });

  pay(s, null, "IPO Proceeds (" + plan.ticker + ")", plan.netProceeds);

  const sharePrice = plan.offerPrice;
  o.publicCompany = {
    isPublic: true,
    ticker: plan.ticker,
    ipoWeek: s.week || 0,
    ipoPrice: sharePrice,
    sharePrice,
    marketCap: plan.postCap,
    floatPct: capTable(s).byCategory.PublicFloat || plan.floatPct,
    priceHistory: [{ week: s.week || 0, price: sharePrice, marketCap: plan.postCap }],
    marketExpectation: Math.round(plan.postCap * 0.015), // expected quarterly revenue/growth proxy
    lastRevenueSnapshot: sum(s.ledger.slice(-13), (x) => (x[2] > 0 ? x[2] : 0)),
    lastSplitWeek: o.publicCompany.lastSplitWeek ?? null,
    ipoNetProceeds: plan.netProceeds,
    earningsHistory: [],
    reactions: [],
    reactedEvents: [],
    sentiment: 1,
    lastPlacementWeek: null,
    expectationSetWeek: null,
    lastEarningsWeek: null,
    publicValueAnchor: Math.round(preIpoValue + plan.netProceeds),
    publicBookAtAnchor: studioValuation(s).book,
  };

  if (s.startup) {
    if (!Array.isArray(s.startup.fundingHistory)) s.startup.fundingHistory = [];
    const already = s.startup.fundingHistory.some((h) => h.pathId === "ipo");
    if (!already) {
      s.startup.fundingHistory.push({
        id: s.startup.fundingHistory.length + 1,
        week: s.week || 0,
        year: (s.year || 2026) + Math.floor((s.week || 0) / 52),
        pathId: "ipo",
        pathGroup: "Public Capital Markets",
        name: "Initial Public Offering",
        investor: "Public Float ($" + plan.ticker + ")",
        amount: plan.netProceeds,
        equityPct: o.publicCompany.floatPct,
        dilutive: true,
        financingKind: "public_equity",
        notes: "IPO net proceeds after underwriting fee",
      });
    }
  }

  news(
    s,
    s.studio +
      " completed its IPO as $" +
      plan.ticker +
      " raising " +
      money(plan.netProceeds) +
      " at $" +
      sharePrice.toFixed(2) +
      "/share",
  );
  return o.publicCompany;
}

export function previewStockSplit(s, d = {}) {
  const o = initOwnership(s);
  check(o.publicCompany.isPublic, "Stock splits are available after the studio is public");
  check(!s.rules?.noPublicMarkets, "Public markets disabled in Sandbox");
  const ratio = parseSplitRatio(d);
  const last = o.publicCompany.lastSplitWeek;
  const week = s.week || 0;
  const cooldownLeft =
    last != null && week - last < SPLIT_COOLDOWN_WEEKS ? SPLIT_COOLDOWN_WEEKS - (week - last) : 0;
  const founderShares = founderShareCount(o);
  const price = o.publicCompany.sharePrice || capTable(s).sharePrice;
  const afterShares = o.totalShares * ratio;
  const afterFounder = founderShares * ratio;
  const afterPrice = roundPrice(price / ratio);
  return {
    ratio,
    label: formatSplitRatioLabel(ratio),
    cooldownLeft,
    marketCap: o.publicCompany.marketCap,
    floatPct: o.publicCompany.floatPct,
    cash: s.cash || 0,
    before: {
      price,
      totalShares: o.totalShares,
      founderShares,
      founderPct: capTable(s).founderPct,
    },
    after: {
      price: afterPrice,
      totalShares: afterShares,
      founderShares: afterFounder,
      founderPct: capTable(s).founderPct,
    },
    holders: snapshotHolders(o).map((h) => ({
      ...h,
      sharesAfter: h.shares * ratio,
    })),
  };
}

export function executeStockSplit(s, d = {}) {
  const preview = previewStockSplit(s, d);
  check(preview.cooldownLeft <= 0, "Stock splits can be done once every " + SPLIT_COOLDOWN_WEEKS + " weeks");
  const o = applyShareRatio(s, preview.ratio);
  o.publicCompany.lastSplitWeek = s.week || 0;
  const entry = {
    week: s.week || 0,
    ratio: preview.ratio,
    label: preview.label,
    kind: preview.ratio >= 1 ? "forward" : "reverse",
    priceBefore: preview.before.price,
    priceAfter: o.publicCompany.sharePrice,
    sharesBefore: preview.before.totalShares,
    sharesAfter: o.totalShares,
  };
  o.splits.push(entry);
  news(
    s,
    s.studio +
      " completed a " +
      preview.label +
      ". $" +
      (o.publicCompany.ticker || "PUB") +
      " now trades at $" +
      o.publicCompany.sharePrice.toFixed(2) +
      " with " +
      formatShareCount(o.totalShares) +
      " shares outstanding.",
  );
  return entry;
}

export function combinedPriceHistory(pub) {
  const older = Array.isArray(pub?.quarterlyPriceHistory) ? pub.quarterlyPriceHistory : [];
  const recent = Array.isArray(pub?.priceHistory) ? pub.priceHistory : [];
  return older.concat(recent);
}

export function recordPublicPrice(pub, point) {
  if (!Array.isArray(pub.priceHistory)) pub.priceHistory = [];
  if (!Array.isArray(pub.quarterlyPriceHistory)) pub.quarterlyPriceHistory = [];
  pub.priceHistory.push(point);
  while (pub.priceHistory.length > 104) {
    const dropped = pub.priceHistory.shift();
    if (!dropped) break;
    const lastQ = pub.quarterlyPriceHistory[pub.quarterlyPriceHistory.length - 1];
    if (!lastQ || (dropped.week || 0) - (lastQ.week || 0) >= 13) {
      pub.quarterlyPriceHistory.push(dropped);
    } else {
      pub.quarterlyPriceHistory[pub.quarterlyPriceHistory.length - 1] = dropped;
    }
  }
}

export function publicCompanySnapshot(s) {
  const o = initOwnership(s);
  const pub = o.publicCompany;
  const history = combinedPriceHistory(pub);
  const prices = history.map((p) => Number(p.price) || 0).filter((p) => p > 0);
  const last = prices.length ? prices[prices.length - 1] : pub.sharePrice || 0;
  const prev = prices.length > 1 ? prices[prices.length - 2] : pub.ipoPrice || last;
  const window = prices.slice(-52);
  const high52 = window.length ? Math.max(...window) : last;
  const low52 = window.length ? Math.min(...window) : last;
  const ipo = pub.ipoPrice || 0;
  const ret = ipo > 0 ? ((last - ipo) / ipo) * 100 : 0;
  const weekly = prev > 0 ? ((last - prev) / prev) * 100 : 0;
  const founderShares = founderShareCount(o);
  const founderStake = Math.round((pub.marketCap || 0) * (founderShares / Math.max(1, o.totalShares)));
  return {
    ticker: pub.ticker,
    sharePrice: last,
    ipoPrice: ipo,
    marketCap: pub.marketCap || 0,
    floatPct: pub.floatPct || 0,
    returnSinceIpo: ret,
    weeklyChange: weekly,
    high52,
    low52,
    founderShares,
    founderStake,
    totalShares: o.totalShares,
    history,
    splits: o.splits || [],
  };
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

  // Weekly market pricing lives in public-markets.js so market cap can stay
  // apart from fundamental studio value.
}

function founderHolders(o) {
  return (o.shareholders || []).filter((h) => h.category === "Founder" && h.shares > 0);
}

function resolveSaleShares(s, d, founderShares) {
  let shares;
  if (d.shares != null && d.shares !== "") {
    shares = Number(d.shares);
    check(Number.isFinite(shares) && shares > 0, "Enter a share count above zero");
  } else {
    const pct = Number(d.pct ?? d.percent ?? d.founderPct);
    check(Number.isFinite(pct) && pct > 0, "Enter a percentage of the founder holding");
    check(pct <= 100, "Cannot sell more than the founder owns");
    shares = (founderShares * pct) / 100;
  }
  shares = Math.floor(shares);
  check(shares > 0, "Enter a share count above zero");
  return shares;
}

// Block discount as a fraction of the live share price. pctOfShares is the
// sold block as a percent of shares outstanding (5 = 5%). Tiny blocks start
// near 2% and the rate rises smoothly to a 15% cap.
export function founderSaleDiscount(pctOfShares) {
  const pct = Math.max(0, Number(pctOfShares) || 0);
  return Math.min(0.15, 0.02 + 0.015 * pct);
}

// Immediate post-sale price drop as a fraction of the live share price.
// drop% = min(20%, 1.0 × block as % of shares outstanding).
export function founderSalePriceDrop(pctOfShares) {
  const pct = Math.max(0, Number(pctOfShares) || 0);
  return Math.min(0.2, 0.01 * pct);
}

function applyFounderSaleMarketImpact(s, drop) {
  const o = initOwnership(s);
  const pub = o.publicCompany;
  if (!pub?.isPublic || !(drop > 0)) return { sharePriceAfter: pub?.sharePrice || 0, marketCapAfter: pub?.marketCap || 0 };
  const before = pub.marketCap || 0;
  const next = Math.max(5000, Math.round(before * (1 - drop)));
  pub.marketCap = next;
  pub.sharePrice = roundPrice((next * 1000) / Math.max(1, o.totalShares));
  const fund = Math.max(1, fundamentalEquityValue(s));
  pub.investorPremium = clampNum(next / fund, 0.5, 2);
  recordPublicPrice(pub, { week: s.week || 0, price: pub.sharePrice, marketCap: next });
  return { sharePriceAfter: pub.sharePrice, marketCapAfter: next };
}

export function previewFounderSale(s, d = {}) {
  const o = initOwnership(s);
  check(o.publicCompany.isPublic, "Founder share sales are available after the studio is public");
  check(!s.rules?.noPublicMarkets, "Public markets disabled in Sandbox");
  const founderShares = founderShareCount(o);
  check(founderShares > 0, "The founder has no shares to sell");
  const shares = resolveSaleShares(s, d, founderShares);
  check(shares <= founderShares, "Cannot sell more than the founder owns");
  const price = o.publicCompany.sharePrice || 0;
  check(price > 0, "Share price is not available");
  const total = o.totalShares || 1;
  const soldPct = (shares / total) * 100;
  const discount = founderSaleDiscount(soldPct);
  const effectivePrice = roundPrice(price * (1 - discount));
  const proceeds = Math.round(((shares * effectivePrice) / 1000) * 100) / 100;
  const priceDrop = founderSalePriceDrop(soldPct);
  const marketCap = o.publicCompany.marketCap || 0;
  const marketCapAfter = Math.max(5000, Math.round(marketCap * (1 - priceDrop)));
  const sharePriceAfter = roundPrice((marketCapAfter * 1000) / Math.max(1, total));
  const founderAfter = founderShares - shares;
  const founderPctBefore = (founderShares / total) * 100;
  const founderPctAfter = (founderAfter / total) * 100;
  if (!s.rules?.noInvestorPressure) {
    check(founderPctAfter >= 10 - 1e-9, "Founder must retain at least 10% ownership");
  }
  const floatBefore = capTable(s).byCategory.PublicFloat || 0;
  return {
    shares,
    sharePrice: price,
    discount,
    discountPct: Math.round(discount * 1000) / 10,
    effectivePrice,
    proceeds,
    pctOfShares: soldPct,
    priceDrop,
    priceDropPct: Math.round(priceDrop * 1000) / 10,
    sharePriceAfter,
    marketCapAfter,
    founderSharesBefore: founderShares,
    founderSharesAfter: founderAfter,
    founderPctBefore,
    founderPctAfter,
    founderStakeBefore: Math.round(marketCap * (founderShares / total)),
    founderStakeAfter: Math.round(marketCapAfter * (founderAfter / total)),
    floatBefore,
    floatAfter: floatBefore + soldPct,
    totalShares: total,
    marketCap,
  };
}

export function executeFounderSale(s, d = {}) {
  const preview = previewFounderSale(s, d);
  const o = initOwnership(s);
  let remaining = preview.shares;
  for (const h of founderHolders(o)) {
    if (remaining <= 0) break;
    const take = Math.min(h.shares, remaining);
    h.shares -= take;
    remaining -= take;
  }
  let floatHolder = o.shareholders.find((h) => h.category === "PublicFloat");
  if (!floatHolder) {
    floatHolder = {
      id: ++o.seq,
      name: "Public Float (" + (o.publicCompany.ticker || "PUB") + ")",
      category: "PublicFloat",
      shares: 0,
      investedAmount: 0,
      round: "Secondary Sale",
      week: s.week || 0,
      dividendsPaid: 0,
    };
    o.shareholders.push(floatHolder);
  }
  floatHolder.shares += preview.shares;
  o.totalShares = sum(o.shareholders, (h) => Math.max(0, h.shares || 0));
  o.publicCompany.floatPct = capTable(s).byCategory.PublicFloat || preview.floatAfter;
  syncCorporateEquity(s);
  recordPersonalShareSale(s, preview.proceeds);
  const impact = applyFounderSaleMarketImpact(s, preview.priceDrop);
  const ticker = o.publicCompany.ticker || "PUB";
  const entry = {
    week: s.week || 0,
    shares: preview.shares,
    sharePrice: preview.sharePrice,
    discount: preview.discount,
    discountPct: preview.discountPct,
    effectivePrice: preview.effectivePrice,
    proceeds: preview.proceeds,
    founderProceeds: preview.proceeds,
    pctOfShares: preview.pctOfShares,
    priceDrop: preview.priceDrop,
    priceDropPct: preview.priceDropPct,
    sharePriceAfter: impact.sharePriceAfter,
    marketCapAfter: impact.marketCapAfter,
    type: "secondary-sale",
    founderPctBefore: preview.founderPctBefore,
    founderPctAfter: preview.founderPctAfter,
  };
  o.secondarySales.push(entry);
  if (!Array.isArray(o.history)) o.history = [];
  o.history.push(entry);
  news(
    s,
    (s.producer || "The founder") +
      " sold " +
      formatShareCount(preview.shares) +
      " shares of $" +
      ticker +
      " to the public for " +
      money(preview.proceeds) +
      ".",
  );
  news(
    s,
    "$" +
      ticker +
      " fell " +
      preview.priceDropPct.toFixed(1) +
      "% after the founder sold " +
      formatShareCount(preview.shares) +
      " shares.",
  );
  return entry;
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
    case "previewStockSplit":
      previewStockSplit(s, d);
      return true;
    case "executeStockSplit":
      executeStockSplit(s, d);
      return true;
    case "previewFounderSale":
      previewFounderSale(s, d);
      return true;
    case "executeFounderSale":
      executeFounderSale(s, d);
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
