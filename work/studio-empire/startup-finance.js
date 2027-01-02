import { check, num, news, sum } from "./world.js";
import {
  initOwnership,
  capTable,
  issueNewShares,
  currentEquityValuation,
  debtCapacityValuation,
  snapshotPricedRoundBook,
  activeBondPrincipal,
  ipoProceedsRaised,
  PUBLIC_EQUITY_BLOCK_REASON,
} from "./ownership.js";
import { initExecSuite } from "./executives-p4c.js";
import { initNovux, isTechUnlocked } from "./novux.js";
import { initOpex } from "./opex.js";
import { studioValuation } from "./production.js";
import { money } from "./currency.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { publish } from "./editor.js";
import { financeArmAdjustedRate } from "./operating-division-benefits.js";

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));

// Dollar ceilings for dilutive equity raises that scale with studio valuation.
// When a raise hits its cap, listed equity % is scaled down to fair post-money pricing.
const DILUTIVE_EQUITY_RAISE_CAPS = {
  vc_series_a: 25000,
  vc_series_b: 75000,
  vc_series_c: 180000,
  slate_equity_co_investor: 150000,
  pe_growth_recap: 400000,
  inst_strategic_cofinance: 15000000,
  inst_growth_mezzanine: 1000000,
  inst_public_follow_on: 15000000, // gross cap before the 3% underwriting fee
};

function fairCappedEquityPct(raiseAmount, preMoney, listedPct) {
  const raise = Math.max(0, Number(raiseAmount) || 0);
  const pre = Math.max(0, Number(preMoney) || 0);
  const listed = Math.max(0, Number(listedPct) || 0);
  if (!(raise > 0) || !(listed > 0)) return listed;
  const fair = (raise / (pre + raise)) * 100;
  if (!(fair < listed)) return listed;
  return clampNum(Math.round(fair * 100) / 100, 0.1, listed);
}

// ---------------------------------------------------------------------------
// Corporate Lifecycle Stages (Multi-Factor Maturity & Startup Graduation)
// ---------------------------------------------------------------------------
export const LIFECYCLE_STAGES = [
  {
    id: "pre_seed",
    rank: 0,
    label: "Bootstrapped / Pre-Seed",
    isStartup: true,
    summary: "Founding-stage studio building initial slate, pitch readiness, and first capital.",
  },
  {
    id: "early_startup",
    rank: 1,
    label: "Early-Stage Startup",
    isStartup: true,
    summary: "Initial backing secured; eligible for accelerators, early grants, project crowdfunding, and seed VC.",
  },
  {
    id: "growth_studio",
    rank: 2,
    label: "Growth Studio",
    isStartup: false,
    summary: "Graduated from startup programs; scaling slate via Series A/B/C, syndicated debt, and strategic partnerships.",
  },
  {
    id: "mid_major",
    rank: 3,
    label: "Mid-Major / Established",
    isStartup: false,
    summary: "Established studio accessing investment-grade bonds, institutional credit, growth equity, and IPO markets.",
  },
  {
    id: "conglomerate",
    rank: 4,
    label: "Major / Conglomerate",
    isStartup: false,
    summary: "Conglomerate-scale media enterprise financed through corporate bonds, syndicated facilities, and public capital markets.",
  },
];

export const LIFECYCLE_STAGE_MAP = Object.fromEntries(
  LIFECYCLE_STAGES.map((st) => [st.id, st]),
);

const CROWDFUND_ELIGIBLE_STAGES = new Set([
  "Concept",
  "Development",
  "Writing",
  "Review",
  "Casting",
  "Pre-Production",
  "Greenlit",
  "Prep",
  "Queued",
]);

const PRODUCTION_ACTIVE_STAGES = new Set([
  "Filming",
  "Finishing",
  "Post",
  "Scheduled",
  "In theaters",
  "Library",
]);

const VC_LADDER = ["vc_pre_seed", "vc_seed", "vc_series_a", "vc_series_b", "vc_series_c"];

const PATH_ALIASES = {
  vc: "vc_pre_seed",
  rival_strategic: "inst_strategic_cofinance",
  grant_emerging_media: "gov_grant",
};

// 6 Starting Presets for New Game & Sandbox
export const START_PRESETS = {
  bootstrapped: {
    id: "bootstrapped",
    label: "Bootstrapped Founder ($0)",
    cash: 0,
    dilutionPct: 0,
    investorName: null,
    investorCategory: null,
    officeTier: "garage",
    deferredComp: true,
    startupProtection: true,
    defaultDeptLevels: {
      corporate_admin: 0,
      finance_accounting: 0,
      legal_compliance: 0,
      production: 0,
      marketing: 0,
      rd: 0,
      tech_ops: 0,
      distribution: 0,
      streaming_ops: 0,
      hr: 0,
    },
    description:
      "$0 capital, 100% founder ownership, Day-1 proprietary virtual stage IP, garage office ($0/wk), deferred founder comp, no auto-bankruptcy before funding.",
  },
  indie: {
    id: "indie",
    label: "Independent Filmmaker ($100K)",
    cash: 100,
    dilutionPct: 0,
    investorName: null,
    investorCategory: null,
    officeTier: "garage",
    deferredComp: true,
    startupProtection: false,
    defaultDeptLevels: {
      corporate_admin: 1,
      finance_accounting: 0,
      legal_compliance: 0,
      production: 1,
      marketing: 0,
      rd: 0,
      tech_ops: 0,
      distribution: 0,
      streaming_ops: 0,
      hr: 0,
    },
    description: "$100K seed savings, 100% ownership, lean indie footprint.",
  },
  accelerator: {
    id: "accelerator",
    label: "Accelerator Graduate ($500K)",
    cash: 500,
    dilutionPct: 7,
    investorName: "Y Combinator",
    investorCategory: "VC",
    officeTier: "shared",
    deferredComp: false,
    startupProtection: false,
    defaultDeptLevels: {
      corporate_admin: 1,
      finance_accounting: 1,
      legal_compliance: 0,
      production: 1,
      marketing: 1,
      rd: 1,
      tech_ops: 1,
      distribution: 0,
      streaming_ops: 0,
      hr: 0,
    },
    description: "$500K accelerator check (7% equity), shared office, ready to pitch & build.",
  },
  venture: {
    id: "venture",
    label: "Venture-Backed Startup ($3.5M)",
    cash: 3500,
    dilutionPct: 20,
    investorName: "Sequoia Media Ventures",
    investorCategory: "VC",
    officeTier: "small_office",
    deferredComp: false,
    startupProtection: false,
    defaultDeptLevels: {
      corporate_admin: 1,
      finance_accounting: 1,
      legal_compliance: 1,
      production: 1,
      marketing: 1,
      rd: 1,
      tech_ops: 1,
      distribution: 0,
      streaming_ops: 0,
      hr: 1,
    },
    description: "$3.5M Seed round (20% dilution), small office & core startup departments.",
  },
  established: {
    id: "established",
    label: "Established Studio ($50M)",
    cash: 50000,
    dilutionPct: 0,
    investorName: null,
    investorCategory: null,
    officeTier: "studio_hq",
    deferredComp: false,
    startupProtection: false,
    defaultDeptLevels: {
      corporate_admin: 2,
      finance_accounting: 2,
      legal_compliance: 2,
      production: 2,
      marketing: 2,
      rd: 1,
      tech_ops: 1,
      distribution: 2,
      streaming_ops: 0,
      hr: 1,
    },
    description: "$50M balance sheet, Studio HQ, full mid-major operating departments.",
  },
  conglomerate: {
    id: "conglomerate",
    label: "Hollywood Conglomerate ($1B)",
    cash: 1000000,
    dilutionPct: 0,
    investorName: null,
    investorCategory: null,
    officeTier: "campus_hq",
    deferredComp: false,
    startupProtection: false,
    defaultDeptLevels: {
      corporate_admin: 3,
      finance_accounting: 3,
      legal_compliance: 3,
      production: 3,
      marketing: 3,
      rd: 2,
      tech_ops: 2,
      distribution: 3,
      streaming_ops: 2,
      hr: 2,
    },
    description: "$1B war chest, Campus HQ, conglomerate-scale multi-division footprint.",
  },
};

export const START_PRESET_LIST = Object.values(START_PRESETS);

// ---------------------------------------------------------------------------
// Financing Programs across the Full Corporate Lifecycle
// ---------------------------------------------------------------------------
export const FINANCING_PATHS = [
  // 1. Accelerators (Strictly One-Time Acceptance, Early-Stage Only)
  {
    id: "accelerator_yc",
    pathGroup: "Accelerators",
    name: "Y Combinator",
    amount: 500,
    equityPct: 7,
    dilutive: true,
    financingKind: "equity",
    category: "VC",
    baseOdds: 0.24,
    cooldownWeeks: 12,
    repBoost: 6,
    eligibleStages: ["pre_seed", "early_startup"],
    oneTimeAcceptance: true,
    privateOnly: true,
    description:
      "$500K standard accelerator deal for 7% equity (one-time per company). Favors proprietary studio tech & sharp pitch.",
  },
  {
    id: "accelerator_techstars",
    pathGroup: "Accelerators",
    name: "Techstars",
    amount: 120,
    equityPct: 6,
    dilutive: true,
    financingKind: "equity",
    category: "VC",
    baseOdds: 0.42,
    cooldownWeeks: 8,
    repBoost: 3,
    eligibleStages: ["pre_seed", "early_startup"],
    oneTimeAcceptance: true,
    privateOnly: true,
    description:
      "$120K accelerator deal for 6% equity (one-time per company). Accessible early institutional backing.",
  },

  // 2. Angel Syndicate (Early-Stage Only, One-Time)
  {
    id: "angel",
    pathGroup: "Angel Investors",
    name: "Angel Syndicate",
    amount: 300,
    equityPct: 8,
    dilutive: true,
    financingKind: "equity",
    category: "Angel",
    baseOdds: 0.5,
    cooldownWeeks: 6,
    repBoost: 2,
    eligibleStages: ["pre_seed", "early_startup"],
    oneTimeAcceptance: true,
    privateOnly: true,
    description:
      "$300K angel syndicate round for 8% equity. Early-stage only; responds well to founder pitch & concept readiness.",
  },
  {
    id: "friends_and_family",
    pathGroup: "Angel Investors",
    name: "Friends & Family Round",
    amount: 90,
    equityPct: 4,
    dilutive: true,
    financingKind: "equity",
    category: "Angel",
    baseOdds: 0.72,
    cooldownWeeks: 4,
    repBoost: 1,
    eligibleStages: ["pre_seed", "early_startup"],
    oneTimeAcceptance: true,
    privateOnly: true,
    description:
      "$90K–$160K first-check equity round for 4% ownership (one-time). Low-dilution starter capital available immediately at $0 cash.",
  },
  {
    id: "local_angel",
    pathGroup: "Angel Investors",
    name: "Local Angel Check",
    amount: 175,
    equityPct: 5,
    dilutive: true,
    financingKind: "equity",
    category: "Angel",
    baseOdds: 0.62,
    cooldownWeeks: 6,
    repBoost: 1,
    eligibleStages: ["pre_seed", "early_startup"],
    oneTimeAcceptance: true,
    privateOnly: true,
    description:
      "$175K–$320K individual angel check for 5% equity (one-time). Faster close and lighter dilution than a full syndicate.",
  },
  {
    id: "indie_film_fund",
    pathGroup: "Angel Investors",
    name: "Indie Film Micro-Fund",
    amount: 450,
    equityPct: 9,
    dilutive: true,
    financingKind: "equity",
    category: "VC",
    baseOdds: 0.48,
    cooldownWeeks: 8,
    repBoost: 2,
    eligibleStages: ["pre_seed", "early_startup"],
    oneTimeAcceptance: true,
    privateOnly: true,
    description:
      "$450K–$900K specialist indie film fund check for 9% equity (one-time). Rewards strong concept readiness and early scripts.",
  },

  // 3. Distinct Government Grant Programs (Annual Cycles, Milestone Gates, Caps)
  {
    id: "arts_micro_grant",
    pathGroup: "Government Grants",
    name: "Emerging Filmmaker Arts Grant",
    amount: 85,
    equityPct: 0,
    dilutive: false,
    financingKind: "grant",
    category: null,
    baseOdds: 0.68,
    cooldownWeeks: 8,
    annualCycle: true,
    maxAwards: 2,
    repBoost: 1,
    eligibleStages: ["pre_seed", "early_startup"],
    description:
      "$85K–$140K non-dilutive starter arts grant (0% equity, no repayment, annual cycle, max 2 awards). Open immediately at $0 cash.",
  },
  {
    id: "grant_indie_dev",
    pathGroup: "Government Grants",
    name: "Indie Film Development Grant",
    amount: 150,
    equityPct: 0,
    dilutive: false,
    financingKind: "grant",
    category: null,
    baseOdds: 0.52,
    cooldownWeeks: 12,
    annualCycle: true,
    maxAwards: 1,
    repBoost: 2,
    eligibleStages: ["pre_seed", "early_startup"],
    description:
      "$150K non-dilutive arts & development grant (one-time, annual cycle). Requires Pitch Readiness ≥ 40 or an active film in development.",
  },
  {
    id: "gov_grant",
    pathGroup: "Government Grants",
    name: "Emerging Media R&D Grant",
    amount: 350,
    equityPct: 0,
    dilutive: false,
    financingKind: "grant",
    category: null,
    baseOdds: 0.46,
    cooldownWeeks: 12,
    annualCycle: true,
    maxAwards: 2,
    repBoost: 2,
    eligibleStages: ["pre_seed", "early_startup", "growth_studio"],
    description:
      "$350K non-dilutive R&D grant (annual cycle, max 2 awards). Requires unlocked studio R&D technology (3+ techs for 2nd award).",
  },
  {
    id: "grant_regional_prod",
    pathGroup: "Government Grants",
    name: "Regional Production Incentive Grant",
    amount: 600,
    equityPct: 0,
    dilutive: false,
    financingKind: "grant",
    category: null,
    baseOdds: 0.48,
    cooldownWeeks: 12,
    annualCycle: true,
    maxAwards: 2,
    repBoost: 2,
    eligibleStages: ["early_startup", "growth_studio", "mid_major"],
    description:
      "$600K non-dilutive filming & location incentive (annual cycle, max 2 awards). Requires at least one film in active production or released.",
  },
  {
    id: "grant_advanced_tech",
    pathGroup: "Government Grants",
    name: "Advanced Virtual & Tech Innovation Grant",
    amount: 900,
    equityPct: 0,
    dilutive: false,
    financingKind: "grant",
    category: null,
    baseOdds: 0.4,
    cooldownWeeks: 16,
    annualCycle: true,
    maxAwards: 1,
    repBoost: 3,
    eligibleStages: ["growth_studio", "mid_major"],
    description:
      "$900K non-dilutive deep-tech media grant (one-time, annual cycle). Requires at least 3 unlocked studio R&D technologies.",
  },

  // 4. Project-Specific Crowdfunding (Early-Stage, Once per Eligible Indie Project)
  {
    id: "crowdfunding",
    pathGroup: "Film Crowdfunding",
    name: "Film Crowdfunding Campaign",
    amount: 180,
    equityPct: 0,
    dilutive: false,
    financingKind: "crowdfunding",
    category: null,
    baseOdds: 0.55,
    cooldownWeeks: 6,
    repBoost: 2,
    eligibleStages: ["pre_seed", "early_startup"],
    requiresProject: true,
    maxProjectBudget: 15000,
    description:
      "$180K non-dilutive audience campaign tied to a specific indie film in development/pre-production (budget ≤ $15M, max once per project).",
  },

  // 5. Progressive Venture Capital Stages (One-Time Ladder Progression)
  {
    id: "vc_pre_seed",
    pathGroup: "Venture Capital",
    name: "Pre-Seed VC",
    amount: 750,
    equityPct: 10,
    dilutive: true,
    financingKind: "equity",
    category: "VC",
    vcStageIndex: 0,
    baseOdds: 0.44,
    cooldownWeeks: 8,
    repBoost: 3,
    eligibleStages: ["pre_seed", "early_startup"],
    oneTimeAcceptance: true,
    privateOnly: true,
    description:
      "$750K institutional Pre-Seed round for 10% equity (one-time). First rung of the venture ladder.",
  },
  {
    id: "vc_seed",
    pathGroup: "Venture Capital",
    name: "Seed VC",
    amount: 3000,
    equityPct: 15,
    dilutive: true,
    financingKind: "equity",
    category: "VC",
    vcStageIndex: 1,
    baseOdds: 0.36,
    cooldownWeeks: 10,
    repBoost: 4,
    eligibleStages: ["pre_seed", "early_startup"],
    oneTimeAcceptance: true,
    privateOnly: true,
    description:
      "$3M Seed round for 15% equity (one-time). Requires Pitch Readiness ≥ 45, prior early backing, or an active production.",
  },
  {
    id: "vc_series_a",
    pathGroup: "Venture Capital",
    name: "Series A VC",
    amount: 12000,
    equityPct: 16,
    dilutive: true,
    financingKind: "equity",
    category: "VC",
    vcStageIndex: 2,
    baseOdds: 0.32,
    cooldownWeeks: 12,
    repBoost: 5,
    eligibleStages: ["early_startup", "growth_studio"],
    oneTimeAcceptance: true,
    privateOnly: true,
    description:
      "$12M–$25M Series A round (up to 16% equity, scaled to valuation, one-time). Requires Seed/prior institutional backing, $10M+ valuation, or a released film.",
  },
  {
    id: "vc_series_b",
    pathGroup: "Venture Capital",
    name: "Series B VC",
    amount: 35000,
    equityPct: 14,
    dilutive: true,
    financingKind: "equity",
    category: "VC",
    vcStageIndex: 3,
    baseOdds: 0.3,
    cooldownWeeks: 14,
    repBoost: 5,
    eligibleStages: ["growth_studio", "mid_major"],
    oneTimeAcceptance: true,
    privateOnly: true,
    description:
      "$35M–$75M Series B expansion round (up to 14% equity, scaled to valuation, one-time). Requires Series A or $30M+ valuation with commercial traction.",
  },
  {
    id: "vc_series_c",
    pathGroup: "Venture Capital",
    name: "Series C / Growth Equity",
    amount: 80000,
    equityPct: 12,
    dilutive: true,
    financingKind: "equity",
    category: "VC",
    vcStageIndex: 4,
    baseOdds: 0.28,
    cooldownWeeks: 16,
    repBoost: 6,
    eligibleStages: ["growth_studio", "mid_major"],
    oneTimeAcceptance: true,
    privateOnly: true,
    description:
      "$80M–$180M late-stage Series C round (up to 12% equity, scaled to valuation, one-time). Requires Series B or $75M+ valuation.",
  },

  // 6. Partner-Backed Studio Technology Pre-Licensing (Zero Hardcoded Brand Names)
  {
    id: "tech_prelicense",
    pathGroup: "Tech Pre-Licensing Agreements",
    name: "Studio Tech Pre-Licensing Agreement",
    amount: 1200,
    equityPct: 0,
    dilutive: false,
    financingKind: "prelicense",
    category: null,
    baseOdds: 0.48,
    cooldownWeeks: 16,
    repBoost: 3,
    eligibleStages: ["pre_seed", "early_startup", "growth_studio", "mid_major"],
    description:
      "$1.2M+ non-dilutive upfront licensing advance with a commercial studio/tech partner. Requires unlocked R&D technologies (capped by portfolio size).",
  },

  // 7. Film Distribution Advances
  {
    id: "distribution_advance",
    pathGroup: "Film Distribution Advances",
    name: "Film Distribution Advance",
    amount: 900,
    equityPct: 0,
    dilutive: false,
    financingKind: "advance",
    category: null,
    baseOdds: 0.38,
    cooldownWeeks: 16,
    repBoost: 1,
    eligibleStages: ["early_startup", "growth_studio"],
    description:
      "$900K+ non-dilutive distribution advance against an active production slate or mature concept package.",
  },
  {
    id: "tax_credit_advance",
    pathGroup: "Tax Credits & Advances",
    name: "State Film Tax-Credit Advance",
    amount: 200,
    equityPct: 0,
    dilutive: false,
    financingKind: "advance",
    category: null,
    baseOdds: 0.6,
    cooldownWeeks: 14,
    maxAwards: 4,
    repBoost: 1,
    eligibleStages: ["pre_seed", "early_startup", "growth_studio"],
    description:
      "$200K–$2.5M non-dilutive state filming incentive advance (0% equity, max 4 draws). Starts at $200K at $0 and scales with active slate.",
  },
  {
    id: "micro_bridge_line",
    pathGroup: "Production & Bridge Debt",
    name: "Equipment & Micro-Bridge Line",
    amount: 250,
    equityPct: 0,
    dilutive: false,
    financingKind: "debt",
    category: null,
    baseOdds: 0.66,
    cooldownWeeks: 12,
    maxAwards: 2,
    termYears: 2,
    repBoost: 1,
    eligibleStages: ["pre_seed", "early_startup"],
    description:
      "$250K–$600K non-dilutive 2-year equipment & development bridge note (0% equity, repayable debt). Available immediately at $0 cash.",
  },
  {
    id: "foreign_presale_advance",
    pathGroup: "Tax Credits & Advances",
    name: "Foreign Territory Presale Advance",
    amount: 300,
    equityPct: 0,
    dilutive: false,
    financingKind: "advance",
    category: null,
    baseOdds: 0.54,
    cooldownWeeks: 16,
    repBoost: 2,
    eligibleStages: ["pre_seed", "early_startup", "growth_studio", "mid_major"],
    description:
      "$300K–$8M non-dilutive international territory presale advance (0% equity). First indie presale open at $0; scales with slate & hits.",
  },
  {
    id: "gap_completion_financing",
    pathGroup: "Production & Bridge Debt",
    name: "Gap & Completion Financing",
    amount: 1500,
    equityPct: 0,
    dilutive: false,
    financingKind: "debt",
    category: null,
    baseOdds: 0.58,
    cooldownWeeks: 14,
    termYears: 3,
    repBoost: 2,
    eligibleStages: ["early_startup", "growth_studio", "mid_major"],
    description:
      "$1.5M–$50M non-dilutive 3-year production gap & completion debt backed by active budgets and unsold territories.",
  },
  {
    id: "library_revolving_credit",
    pathGroup: "Institutional Debt & Credit",
    name: "Library & IP-Backed Revolving Credit",
    amount: 2500,
    equityPct: 0,
    dilutive: false,
    financingKind: "debt",
    category: null,
    baseOdds: 0.64,
    cooldownWeeks: 14,
    termYears: 4,
    repBoost: 3,
    eligibleStages: ["early_startup", "growth_studio", "mid_major", "conglomerate"],
    description:
      "Non-dilutive 4-year catalog facility collateralized by your film library & franchise IP ($1M–$1.5B scaling directly with library/IP value).",
  },
  {
    id: "slate_debt_facility",
    pathGroup: "Production & Bridge Debt",
    name: "Multi-Picture Slate Financing Facility",
    amount: 8000,
    equityPct: 0,
    dilutive: false,
    financingKind: "debt",
    category: null,
    baseOdds: 0.6,
    cooldownWeeks: 18,
    termYears: 4,
    repBoost: 3,
    eligibleStages: ["growth_studio", "mid_major", "conglomerate"],
    description:
      "Dedicated multi-film slate debt facility ($8M–$1.5B) financing multiple productions in parallel without diluting studio ownership.",
  },
  {
    id: "slate_equity_co_investor",
    pathGroup: "Strategic Co-Financing",
    name: "Slate Equity Co-Investor",
    amount: 2500,
    equityPct: 8,
    dilutive: true,
    financingKind: "equity",
    category: "Strategic",
    baseOdds: 0.5,
    cooldownWeeks: 18,
    maxAwards: 3,
    repBoost: 3,
    eligibleStages: ["early_startup", "growth_studio", "mid_major"],
    privateOnly: true,
    description:
      "$2.5M–$150M slate co-investment (up to 8% equity, scaled to valuation, max 3 rounds). Unlocks with an active/released film or $5M+ valuation.",
  },
  {
    id: "pe_growth_recap",
    pathGroup: "Growth Equity & Mezzanine",
    name: "Private Equity Growth Recap",
    amount: 30000,
    equityPct: 14,
    dilutive: true,
    financingKind: "equity",
    category: "PE",
    baseOdds: 0.46,
    cooldownWeeks: 24,
    repBoost: 4,
    eligibleStages: ["growth_studio", "mid_major"],
    privateOnly: true,
    description:
      "$30M–$400M private equity growth recapitalization (up to 14% equity, scaled to valuation). Unlocks at $25M+ valuation with 2+ released films.",
  },

  // 8. Mature Institutional Financing Replacements (Growth Studio -> Conglomerate)
  {
    id: "inst_revolving_credit",
    pathGroup: "Institutional Debt & Credit",
    name: "Syndicated Revolving Credit Facility",
    amount: 15000,
    equityPct: 0,
    dilutive: false,
    financingKind: "debt",
    category: null,
    baseOdds: 0.62,
    cooldownWeeks: 16,
    repBoost: 2,
    eligibleStages: ["growth_studio", "mid_major", "conglomerate"],
    description:
      "Multi-bank syndicated debt facility (scales with valuation & library up to $2.5B) with prime institutional terms. Replaces early startup capital.",
  },
  {
    id: "inst_corporate_bonds",
    pathGroup: "Corporate Bond Markets",
    name: "Investment-Grade Corporate Bonds",
    amount: 50000,
    equityPct: 0,
    dilutive: false,
    financingKind: "debt",
    category: null,
    baseOdds: 0.66,
    cooldownWeeks: 20,
    repBoost: 3,
    eligibleStages: ["mid_major", "conglomerate"],
    description:
      "Fixed-rate institutional corporate notes (25% of valuation, $25M–$3B) issued at investment-grade coupons with 5-year maturity.",
  },
  {
    id: "inst_strategic_cofinance",
    pathGroup: "Strategic Co-Financing",
    name: "Strategic Co-Financing / Studio Partnership",
    amount: 20000,
    equityPct: 10,
    dilutive: true,
    financingKind: "equity",
    category: "Strategic",
    baseOdds: 0.44,
    cooldownWeeks: 20,
    repBoost: 4,
    eligibleStages: ["growth_studio", "mid_major", "conglomerate"],
    privateOnly: true,
    description:
      "Partner-backed slate & corporate co-investment (up to $15B, up to 10% equity scaled to valuation) with a major entertainment or media conglomerate.",
  },
  {
    id: "inst_growth_mezzanine",
    pathGroup: "Growth Equity & Mezzanine",
    name: "Growth Equity / Mezzanine Financing",
    amount: 35000,
    equityPct: 10,
    dilutive: true,
    financingKind: "equity",
    category: "PE",
    baseOdds: 0.48,
    cooldownWeeks: 24,
    repBoost: 3,
    eligibleStages: ["growth_studio", "mid_major"],
    privateOnly: true,
    description:
      "Late-stage private equity & mezzanine capital ($25M–$1B, up to 10% equity scaled to valuation) for scaling private studios preparing for IPO or M&A.",
  },
  {
    id: "inst_public_follow_on",
    pathGroup: "Public Capital Markets",
    name: "Follow-On Public Equity Offering",
    amount: 60000,
    equityPct: 6,
    dilutive: true,
    financingKind: "public_equity",
    category: "PublicFloat",
    baseOdds: 0.72,
    cooldownWeeks: 26,
    repBoost: 3,
    eligibleStages: ["mid_major", "conglomerate"],
    publicOnly: true,
    description:
      "Secondary public stock offering (up to 6% new float scaled to valuation, 3% underwriting fee, up to $15B gross) for publicly traded studios raising large-scale expansion capital.",
  },
];

export const FINANCING_PATH_MAP = Object.fromEntries(
  FINANCING_PATHS.map((p) => [p.id, p]),
);

function resolvePathId(pathId) {
  return PATH_ALIASES[pathId] || pathId;
}

function detRoll(seed, salt) {
  let x = (seed ^ (salt * 2654435761)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function simYear(s, week = s.week || 0) {
  return (s.year || 2026) + Math.floor((week || 0) / 52);
}

// ---------------------------------------------------------------------------
// Multi-Factor Corporate Lifecycle Computation (NEVER Valuation Alone)
// ---------------------------------------------------------------------------
const NON_OPERATING_REVENUE_RE = /^(Capital$|Funding Round|Equity Round|IPO Proceeds|Follow-On Equity|Loan$|Credit draw$|Corporate Card draw$|Corporate Bond Issuance|Sandbox capital|Startup Financing)/i;
function trailingOperatingRevenue(s, lookbackWeeks = 52) {
  const w = s.week || 0;
  const minW = Math.max(0, w - lookbackWeeks);
  let total = 0;
  const ledger = s.ledger || [];
  for (let i = 0; i < ledger.length; i++) {
    const row = ledger[i];
    const wk = row[0];
    if (wk < minW || wk > w) continue;
    const amt = row[2];
    if (!(amt > 0)) continue;
    const lbl = String(row[1] || "");
    if (NON_OPERATING_REVENUE_RE.test(lbl)) continue;
    total += amt;
  }
  return total;
}

function releasedCreditsCount(s) {
  const w = s.week || 0;
  const films = (s.films || []).filter(
    (f) => !isSoldStudioFilm(f) && (f.stage === "Library" || f.stage === "In theaters" || (f.release != null && f.release <= w && f.stage !== "Cancelled")),
  ).length;
  const tv = (s.tv?.series || []).filter(
    (sh) => sh.status === "Airing" || sh.status === "Ended" || (sh.seasons || []).length > 0,
  ).length;
  return films + tv;
}

export function computeLifecycleProfile(s) {
  const st = s.startup || {};
  const own = s.ownership || {};
  const valuation = Math.max(0, currentEquityValuation(s));
  const annualRevenue = trailingOperatingRevenue(s, 52);
  const cash = Math.max(0, s.cash || 0);
  const operatingWeeks = Math.max(0, s.week || 0);
  const operatingYears = Math.round((operatingWeeks / 52) * 10) / 10;
  const releasedCredits = releasedCreditsCount(s);
  const isPublic = Boolean(own.publicCompany?.isPublic);

  const fundingHistory = Array.isArray(st.fundingHistory) ? st.fundingHistory : [];
  const ownershipRounds = Array.isArray(own.rounds) ? own.rounds : [];
  const hubFundingHistory = fundingHistory.filter((h) => h.source !== "capital-structure");
  const activeBonds = activeBondPrincipal(s);
  const totalFundingRaised =
    (st.totalRaisedDilutive || 0) +
    (st.totalRaisedNonDilutive || 0) +
    sum(ownershipRounds, (r) => r.amount || 0) +
    activeBonds;
  const externalRoundsCount =
    hubFundingHistory.filter(
      (h) =>
        h.pathId !== "ipo" &&
        (h.dilutive || h.financingKind === "debt" || h.financingKind === "public_equity"),
    ).length +
    ownershipRounds.length +
    (isPublic ? 1 : 0);

  // 5 Independent Maturity Factor Scores (0..4 each)
  const valuationScore =
    valuation >= 400000 ? 4 : valuation >= 75000 ? 3 : valuation >= 15000 ? 2 : valuation >= 3000 ? 1 : 0;
  const revenueScore =
    annualRevenue >= 150000 ? 4 : annualRevenue >= 30000 ? 3 : annualRevenue >= 5000 ? 2 : annualRevenue >= 500 ? 1 : 0;
  const cashScore =
    cash >= 250000 ? 4 : cash >= 25000 ? 3 : cash >= 4000 ? 2 : cash >= 250 ? 1 : 0;
  const historyScore =
    (operatingWeeks >= 260 && releasedCredits >= 12) || operatingWeeks >= 416
      ? 4
      : (operatingWeeks >= 156 && releasedCredits >= 5) || operatingWeeks >= 260
        ? 3
        : (operatingWeeks >= 78 && releasedCredits >= 2) || operatingWeeks >= 104
          ? 2
          : operatingWeeks >= 26 || releasedCredits >= 1
            ? 1
            : 0;
  const fundingScore =
    (isPublic && totalFundingRaised >= 150000) || totalFundingRaised >= 250000
      ? 4
      : externalRoundsCount >= 3 || totalFundingRaised >= 35000 || isPublic
        ? 3
        : externalRoundsCount >= 2 || totalFundingRaised >= 5000
          ? 2
          : externalRoundsCount >= 1 || totalFundingRaised >= 250
            ? 1
            : 0;

  const scores = [valuationScore, revenueScore, cashScore, historyScore, fundingScore];
  const composite =
    valuationScore * 0.25 +
    revenueScore * 0.25 +
    cashScore * 0.2 +
    historyScore * 0.15 +
    fundingScore * 0.15;
  const maturityScore = Math.round((composite / 4) * 100);

  const growthFactorsMet = scores.filter((x) => x >= 2).length;
  const midMajorFactorsMet = scores.filter((x) => x >= 3).length;
  const conglomerateFactorsMet = scores.filter((x) => x >= 4).length;

  let computedStageId = "pre_seed";
  if (
    (composite >= 3.2 && conglomerateFactorsMet >= 2) ||
    (valuationScore >= 4 && cashScore >= 4) ||
    (isPublic && valuation >= 400000)
  ) {
    computedStageId = "conglomerate";
  } else if (
    (composite >= 2.35 && midMajorFactorsMet >= 2) ||
    (valuationScore >= 3 && cashScore >= 3) ||
    (valuation >= 45000 && cash >= 25000) ||
    isPublic
  ) {
    computedStageId = "mid_major";
  } else if (composite >= 1.45 && growthFactorsMet >= 2) {
    computedStageId = "growth_studio";
  } else if (composite >= 0.45 || st.initialFundingClosed || cash >= 250) {
    computedStageId = "early_startup";
  }

  // Graduation is permanent once achieved (never regress a graduated company back into startup programs)
  const prevRank = st.lifecycle?.highestStageRank ?? 0;
  const computedStage = LIFECYCLE_STAGE_MAP[computedStageId];
  const effectiveRank = Math.max(computedStage.rank, prevRank >= 2 ? prevRank : computedStage.rank);
  const effectiveStage = LIFECYCLE_STAGES[effectiveRank] || computedStage;
  const graduatedFromStartup = effectiveStage.rank >= 2 || Boolean(st.lifecycle?.graduatedFromStartup);

  const nextStage = LIFECYCLE_STAGES[effectiveStage.rank + 1] || null;
  let nextStageHint = "Top conglomerate tier reached — full access to institutional debt, corporate bonds, and public capital markets.";
  if (nextStage?.id === "early_startup") {
    nextStageHint = "Close initial capital ($250K+) or build operating traction to enter Early-Stage Startup.";
  } else if (nextStage?.id === "growth_studio") {
    nextStageHint =
      "Graduate from startup programs by achieving at least 2 Growth-tier milestones (e.g., $15M+ valuation, $5M+ annual revenue, $4M+ cash, 2+ years/2+ releases, or $5M+ raised).";
  } else if (nextStage?.id === "mid_major") {
    nextStageHint =
      "Reach Mid-Major status via $45M+ valuation with $25M+ cash, an IPO, or 2+ Mid-Major milestones ($75M+ val, $30M+ rev, 3+ yrs / 5+ films).";
  } else if (nextStage?.id === "conglomerate") {
    nextStageHint =
      "Reach Major / Conglomerate scale via $400M+ valuation with $250M+ cash or public listing at $400M+ market cap.";
  }

  return {
    stageId: effectiveStage.id,
    stageLabel: effectiveStage.label,
    stageRank: effectiveStage.rank,
    stageSummary: effectiveStage.summary,
    isStartup: !graduatedFromStartup,
    graduatedFromStartup,
    maturityScore,
    composite: Math.round(composite * 100) / 100,
    nextStageId: nextStage?.id || null,
    nextStageLabel: nextStage?.label || null,
    nextStageHint,
    factors: {
      valuation: { value: valuation, score: valuationScore },
      annualRevenue: { value: annualRevenue, score: revenueScore },
      cash: { value: cash, score: cashScore },
      operatingHistory: { weeks: operatingWeeks, years: operatingYears, releasedCredits, score: historyScore },
      priorFunding: { totalRaised: totalFundingRaised, roundsCount: externalRoundsCount, isPublic, score: fundingScore },
    },
  };
}

export function syncLifecycleStage(s, { silent = false } = {}) {
  const st = initStartupFinance(s);
  const profile = computeLifecycleProfile(s);
  const lc = st.lifecycle;
  const prevRank = lc.highestStageRank ?? 0;
  const prevStageId = lc.stage || "pre_seed";

  lc.stage = profile.stageId;
  lc.stageLabel = profile.stageLabel;

  if (profile.stageRank > prevRank) {
    lc.highestStageRank = profile.stageRank;
    const fromLabel = LIFECYCLE_STAGE_MAP[prevStageId]?.label || prevStageId;
    const milestone = {
      week: s.week || 0,
      year: simYear(s),
      fromStage: prevStageId,
      toStage: profile.stageId,
      label: "Corporate Maturity: " + profile.stageLabel,
      summary:
        profile.stageRank >= 2 && prevRank < 2
          ? s.studio +
            " graduated from early-stage startup programs to " +
            profile.stageLabel +
            " (unlocking institutional debt, strategic co-financing, and growth capital)."
          : s.studio + " advanced from " + fromLabel + " to " + profile.stageLabel + ".",
    };
    lc.milestones.push(milestone);

    if (profile.stageRank >= 2 && !lc.graduatedFromStartup) {
      lc.graduatedFromStartup = true;
      lc.graduatedWeek = s.week || 0;
    }

    if (!silent) {
      if (Array.isArray(s.milestones)) {
        const key = "lifecycle:" + profile.stageId;
        if (!s.milestones.some((m) => m?.key === key)) {
          s.milestones.push({
            key,
            week: s.week || 0,
            title: milestone.label,
            detail: milestone.summary,
          });
        }
      }
      news(s, milestone.summary);
      if (profile.stageRank >= 2 && prevRank < 2) {
        publish(s, {
          source: "lifecycle/graduation/" + profile.stageId,
          week: s.week || 0,
          section: "Business",
          score: 86,
          angle: "lifecycle",
          refs: [],
          heads: [
            s.studio + " graduates to " + profile.stageLabel + " tier",
            s.studio + " outgrows startup programs, unlocks institutional capital markets",
          ],
          body: [
            milestone.summary,
            "Early-stage accelerators, angel syndicates, and indie crowdfunding programs have been retired in favor of institutional credit facilities, bonds, and growth capital.",
          ],
        });
      }
    }
  } else if (profile.stageRank >= 2 && !lc.graduatedFromStartup) {
    lc.graduatedFromStartup = true;
    lc.graduatedWeek = lc.graduatedWeek ?? (s.week || 0);
  }

  return profile;
}

export function startupFinanceWeek(s) {
  if (!s.startup) initStartupFinance(s);
  return syncLifecycleStage(s, { silent: false });
}

// ---------------------------------------------------------------------------
// State Initialization & Migration Backfill
// ---------------------------------------------------------------------------
function backfillIpoFundingHistory(s, st) {
  if (!s?.ownership?.publicCompany?.isPublic) return;
  const proceeds = ipoProceedsRaised(s);
  if (!(proceeds > 0)) return;
  if (st.fundingHistory.some((h) => h.pathId === "ipo")) return;
  const week = s.ownership.publicCompany.ipoWeek || 0;
  st.fundingHistory.push({
    id: st.fundingHistory.length + 1,
    week,
    year: simYear(s, week),
    pathId: "ipo",
    pathGroup: "Public Capital Markets",
    name: "Initial Public Offering",
    investor: "Public Float ($" + (s.ownership.publicCompany.ticker || "PUB") + ")",
    amount: proceeds,
    equityPct: s.ownership.publicCompany.floatPct || 0,
    dilutive: true,
    financingKind: "public_equity",
    notes: "IPO net proceeds after underwriting fee",
  });
}

export function financingRaisedDisplay(s) {
  const st = s.startup || {};
  const ipo = ipoProceedsRaised(s);
  const dilutive = (st.totalRaisedDilutive || 0) + ipo;
  const nonDilutive = st.totalRaisedNonDilutive || 0;
  const rounds = sum(s.ownership?.rounds || [], (r) => r.amount || 0);
  const bonds = activeBondPrincipal(s);
  return {
    dilutive,
    nonDilutive,
    ipo,
    total: dilutive + nonDilutive + rounds + bonds,
  };
}

export function initStartupFinance(s) {
  if (!s.startup) {
    s.startup = {
      preset: s.startPreset || "custom",
      initialFundingClosed: (s.cash || 0) > 0,
      pitchScore: 35,
      conceptReadiness: 30,
      pitchPrepCount: 0,
      conceptPlanCount: 0,
      applications: [],
      cooldowns: {},
      completedPrograms: {},
      crowdfundedProjectIds: [],
      fundingHistory: [],
      totalRaisedNonDilutive: 0,
      totalRaisedDilutive: 0,
      lifecycle: null,
    };
  }
  const st = s.startup;
  if (!Array.isArray(st.applications)) st.applications = [];
  if (!st.cooldowns || typeof st.cooldowns !== "object") st.cooldowns = {};
  if (!st.completedPrograms || typeof st.completedPrograms !== "object") st.completedPrograms = {};
  if (!Array.isArray(st.crowdfundedProjectIds)) st.crowdfundedProjectIds = [];
  if (!Array.isArray(st.fundingHistory)) st.fundingHistory = [];
  for (const h of st.fundingHistory) {
    if (!h.pathGroup || h.pathGroup === "undefined" || h.pathGroup === "Undefined") {
      h.pathGroup = h.roundName || h.name || h.pathId || "Financing";
    }
    if (!h.name || h.name === "undefined" || h.name === "Undefined") {
      h.name = h.roundName || h.pathGroup || "Financing";
    }
  }
  if (typeof st.pitchScore !== "number") st.pitchScore = 35;
  if (typeof st.conceptReadiness !== "number") st.conceptReadiness = 30;

  // Backfill completedPrograms & fundingHistory from legacy applications on save migration
  if (st.applications.length > 0 && st.fundingHistory.length === 0) {
    for (const app of st.applications) {
      if (!app.approved) continue;
      const canonicalId = resolvePathId(app.pathId);
      const p = FINANCING_PATH_MAP[canonicalId];
      const rec = st.completedPrograms[canonicalId] || {
        count: 0,
        lastWeek: app.week || 0,
        totalAmount: 0,
        lastInvestor: app.name,
      };
      rec.count += 1;
      rec.lastWeek = Math.max(rec.lastWeek, app.week || 0);
      rec.totalAmount += app.amount || 0;
      rec.lastInvestor = app.name || rec.lastInvestor;
      st.completedPrograms[canonicalId] = rec;
      st.fundingHistory.push({
        id: app.id || st.fundingHistory.length + 1,
        week: app.week || 0,
        year: simYear(s, app.week || 0),
        pathId: canonicalId,
        pathGroup: p?.pathGroup || app.pathGroup || "Financing",
        name: p?.name || app.name,
        investor: app.name,
        amount: app.amount || 0,
        equityPct: app.equityPct || 0,
        dilutive: Boolean(app.dilutive),
        financingKind: p?.financingKind || (app.dilutive ? "equity" : "grant"),
        stageAtTime: st.lifecycle?.stage || "early_startup",
        notes: app.reason || "",
      });
    }
  }

  backfillIpoFundingHistory(s, st);

  if (!st.lifecycle || typeof st.lifecycle !== "object") {
    const initialProfile = computeLifecycleProfile(s);
    st.lifecycle = {
      stage: initialProfile.stageId,
      stageLabel: initialProfile.stageLabel,
      highestStageRank: initialProfile.stageRank,
      graduatedFromStartup: initialProfile.graduatedFromStartup,
      graduatedWeek: initialProfile.graduatedFromStartup ? s.week || 0 : null,
      milestones: [
        {
          week: 0,
          year: simYear(s, 0),
          fromStage: null,
          toStage: initialProfile.stageId,
          label: "Founded at " + initialProfile.stageLabel + " Stage",
          summary: s.studio + " established at " + initialProfile.stageLabel + " corporate maturity.",
        },
      ],
    };
  }
  if (!Array.isArray(st.lifecycle.milestones)) st.lifecycle.milestones = [];
  return st;
}

// Apply a starting preset cleanly on New Game
export function applyStartPreset(s, presetId) {
  const preset = START_PRESETS[presetId];
  if (!preset) return null;

  s.startPreset = preset.id;
  s.cash = preset.cash;
  if (Array.isArray(s.ledger) && s.ledger.length && s.ledger[0][1] === "Capital") {
    s.ledger[0][2] = preset.cash;
  }

  initNovux(s); // Ensures Day-1 proprietary virtual production stage IP is unlocked
  const st = initStartupFinance(s);
  st.preset = preset.id;
  st.initialFundingClosed = preset.cash > 0;

  const o = initOwnership(s);
  if (preset.dilutionPct > 0 && preset.investorName) {
    const founderHolder = o.shareholders.find((h) => h.category === "Founder");
    if (founderHolder) founderHolder.investedAmount = 0;
    issueNewShares(s, {
      name: preset.investorName,
      category: preset.investorCategory || "VC",
      targetPct: preset.dilutionPct,
      investedAmount: preset.cash,
      round: preset.label,
    });
    snapshotPricedRoundBook(s);
  }

  // Record founding accelerator / seed rounds so presets can't double-dip on their own founding program
  if (preset.id === "accelerator") {
    st.completedPrograms.accelerator_yc = {
      count: 1,
      lastWeek: 0,
      totalAmount: preset.cash,
      lastInvestor: preset.investorName,
    };
    st.fundingHistory.push({
      id: st.fundingHistory.length + 1,
      week: 0,
      year: simYear(s, 0),
      pathId: "accelerator_yc",
      pathGroup: "Accelerators",
      name: "Y Combinator",
      investor: preset.investorName,
      amount: preset.cash,
      equityPct: preset.dilutionPct,
      dilutive: true,
      financingKind: "equity",
      stageAtTime: "early_startup",
      notes: "Founding accelerator cohort (" + preset.dilutionPct + "% equity)",
    });
    st.totalRaisedDilutive = (st.totalRaisedDilutive || 0) + preset.cash;
  } else if (preset.id === "venture") {
    st.completedPrograms.vc_pre_seed = {
      count: 1,
      lastWeek: 0,
      totalAmount: 0,
      lastInvestor: preset.investorName,
    };
    st.completedPrograms.vc_seed = {
      count: 1,
      lastWeek: 0,
      totalAmount: preset.cash,
      lastInvestor: preset.investorName,
    };
    st.fundingHistory.push({
      id: st.fundingHistory.length + 1,
      week: 0,
      year: simYear(s, 0),
      pathId: "vc_seed",
      pathGroup: "Venture Capital",
      name: "Seed VC",
      investor: preset.investorName,
      amount: preset.cash,
      equityPct: preset.dilutionPct,
      dilutive: true,
      financingKind: "equity",
      stageAtTime: "early_startup",
      notes: "Founding Seed round (" + preset.dilutionPct + "% equity)",
    });
    st.totalRaisedDilutive = (st.totalRaisedDilutive || 0) + preset.cash;
  }

  const ex = initExecSuite(s);
  if (ex.seats.President) {
    ex.seats.President.deferredComp = Boolean(preset.deferredComp);
    if (preset.deferredComp) ex.seats.President.baseSalary = 0;
  }

  const op = initOpex(s);
  op.officeTier = preset.officeTier || "garage";
  for (const [deptId, lvl] of Object.entries(preset.defaultDeptLevels || {})) {
    if (op.departments[deptId]) {
      op.departments[deptId].level = lvl;
    }
  }

  // Recompute initial lifecycle stage silently based on the preset's capital & structure
  const prof = computeLifecycleProfile(s);
  st.lifecycle = {
    stage: prof.stageId,
    stageLabel: prof.stageLabel,
    highestStageRank: prof.stageRank,
    graduatedFromStartup: prof.graduatedFromStartup,
    graduatedWeek: prof.graduatedFromStartup ? 0 : null,
    milestones: [
      {
        week: 0,
        year: simYear(s, 0),
        fromStage: null,
        toStage: prof.stageId,
        label: "Founded at " + prof.stageLabel + " Stage",
        summary: s.studio + " launched under " + preset.label + " (" + prof.stageLabel + ").",
      },
    ],
  };

  if (preset.id === "bootstrapped") {
    news(
      s,
      s.studio +
        " launched as a $0 Bootstrapped Founder with 100% ownership and Day-1 proprietary virtual stage IP",
    );
  } else {
    news(s, s.studio + " founded under preset: " + preset.label);
  }
  return preset;
}

// True while a $0 bootstrapped founder has not yet raised initial funding -> NO auto-bankruptcy!
export function isPreFundingProtected(s) {
  const st = s.startup;
  if (!st) return false;
  if (st.initialFundingClosed) return false;
  return st.preset === "bootstrapped" || s.startPreset === "bootstrapped" || (s.cash || 0) === 0;
}

// Free pitch preparation ($0 cost)
export function preparePitch(s) {
  const st = initStartupFinance(s);
  const gain = st.pitchScore < 70 ? 12 : st.pitchScore < 90 ? 7 : 3;
  st.pitchScore = clampNum(st.pitchScore + gain, 0, 100);
  st.pitchPrepCount = (st.pitchPrepCount || 0) + 1;
  news(s, s.studio + " refined investor pitch deck (Pitch Readiness: " + st.pitchScore + "/100)");
  return { pitchScore: st.pitchScore, gain };
}

// Free conceptual planning ($0 cost)
export function conceptualPlan(s) {
  const st = initStartupFinance(s);
  const gain = st.conceptReadiness < 70 ? 12 : st.conceptReadiness < 90 ? 7 : 3;
  st.conceptReadiness = clampNum(st.conceptReadiness + gain, 0, 100);
  st.conceptPlanCount = (st.conceptPlanCount || 0) + 1;
  news(
    s,
    s.studio +
      " completed slate & tech concept planning (Concept Readiness: " +
      st.conceptReadiness +
      "/100)",
  );
  return { conceptReadiness: st.conceptReadiness, gain };
}

// ---------------------------------------------------------------------------
// Project-Specific Crowdfunding & Partner Matching Helpers
// ---------------------------------------------------------------------------
export function eligibleCrowdfundingProjects(s) {
  const st = initStartupFinance(s);
  const used = new Set(st.crowdfundedProjectIds || []);
  return (s.films || []).filter(
    (f) =>
      f &&
      CROWDFUND_ELIGIBLE_STAGES.has(f.stage) &&
      (f.budget || 0) <= 15000 &&
      !used.has(f.id),
  );
}

const COMMERCIAL_PARTNER_FALLBACK = [
  "Apex Media Group",
  "Meridian Entertainment",
  "Pacific Broadcast Systems",
  "Vertex Cinema Tech",
];

function commercialPartnerCompanies(s) {
  return (s.companies || []).filter((c) => c && !c.acquired && c.label && c.active !== false);
}

/** Eligible strategic partners for commercial deals and private placements. */
export function eligibleCommercialPartners(s) {
  const seen = new Set();
  const labels = [];
  for (const company of commercialPartnerCompanies(s)) {
    const label = String(company.label);
    if (!label || seen.has(label)) continue;
    seen.add(label);
    labels.push(label);
  }
  const pool = labels.length ? labels : COMMERCIAL_PARTNER_FALLBACK.slice();
  pool.sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
  return pool;
}

export function selectCommercialPartner(s, attemptIdx, fallbackPrefix = "Commercial Media Partner") {
  const rivals = commercialPartnerCompanies(s);
  if (rivals.length) {
    return rivals[(attemptIdx + (s.week || 0)) % rivals.length].label;
  }
  return COMMERCIAL_PARTNER_FALLBACK[(attemptIdx + (s.week || 0)) % COMMERCIAL_PARTNER_FALLBACK.length] || fallbackPrefix;
}

function highestCompletedVcIndex(st) {
  let hi = -1;
  VC_LADDER.forEach((id, idx) => {
    if ((st.completedPrograms?.[id]?.count || 0) > 0) hi = Math.max(hi, idx);
  });
  return hi;
}

// ---------------------------------------------------------------------------
// Financing Eligibility & Odds Evaluation
// ---------------------------------------------------------------------------
export function evaluateFinancingEligibility(s, rawPathId, d = {}) {
  const st = initStartupFinance(s);
  const pathId = resolvePathId(rawPathId);
  const path = FINANCING_PATH_MAP[pathId];
  check(path, "Select a valid financing program");

  const profile = computeLifecycleProfile(s);
  const sandboxBypass = Boolean(s.rules?.bypassFinancingEligibility);
  const completed = st.completedPrograms[pathId] || null;
  const completedCount = completed?.count || 0;
  const week = s.week || 0;

  const unlockedTechs = Object.values(initNovux(s).techs || {}).filter((t) => t.unlocked && !String(t.id || "").match(/^(atmosphere_dome|studio_supercomputer|digital_backlot|generative_pipeline|synthetic_performers|universal_voice_dubbing|predictive_audience|personalized_streaming_cuts)$/));
  const unlockedTechCount = unlockedTechs.length;
  const activeFilms = (s.films || []).filter((f) => !isSoldStudioFilm(f) && f.stage !== "Cancelled" && f.stage !== "Shelved");
  const productionOrReleasedFilms = (s.films || []).filter((f) => PRODUCTION_ACTIVE_STAGES.has(f.stage));
  const releasedFilms = (s.films || []).filter(
    (f) => !isSoldStudioFilm(f) && (f.stage === "Library" || f.stage === "In theaters" || (f.release != null && f.release <= week)),
  );
  const isPublic = Boolean(s.ownership?.publicCompany?.isPublic);
  const val = currentEquityValuation(s);
  const crowdProjects = eligibleCrowdfundingProjects(s);

  let eligible = true;
  let status = "available"; // available | completed | retired | locked | cooldown
  let lockReason = "";

  // 1. One-time acceptance completion check
  if (path.oneTimeAcceptance && completedCount >= 1) {
    eligible = false;
    status = "completed";
    lockReason = path.name + " is a one-time program (already completed in Week " + completed.lastWeek + ").";
  }

  // 2. VC ladder supersession (cannot go backward to Pre-Seed after closing Seed/Series A)
  if (eligible && path.vcStageIndex != null) {
    const hiVc = highestCompletedVcIndex(st);
    if (hiVc >= path.vcStageIndex) {
      eligible = false;
      status = "completed";
      lockReason = "Superseded by later Venture Capital stage.";
    }
  }

  // 3. Grant lifetime caps & annual cycle enforcement
  if (eligible && path.maxAwards && completedCount >= path.maxAwards) {
    eligible = false;
    status = "completed";
    lockReason = path.name + " lifetime award limit reached (" + completedCount + "/" + path.maxAwards + ").";
  }
  if (eligible && path.annualCycle && completed && week - completed.lastWeek < 52) {
    const nextW = completed.lastWeek + 52;
    eligible = false;
    status = "cooldown";
    lockReason = "Annual grant cycle: next application window opens Week " + nextW + ".";
  }

  // 4. Corporate maturity stage eligibility (startup graduation retires early-stage programs)
  if (eligible && Array.isArray(path.eligibleStages) && !path.eligibleStages.includes(profile.stageId)) {
    const minStageRank = Math.min(...path.eligibleStages.map((id) => LIFECYCLE_STAGE_MAP[id].rank));
    const maxStageRank = Math.max(...path.eligibleStages.map((id) => LIFECYCLE_STAGE_MAP[id].rank));
    eligible = false;
    if (profile.stageRank > maxStageRank) {
      status = "retired";
      lockReason =
        "Retired upon graduating to " +
        profile.stageLabel +
        " — replaced by institutional capital programs.";
    } else {
      status = "locked";
      const targetStage = LIFECYCLE_STAGES[minStageRank]?.label || "higher stage";
      lockReason = "Requires " + targetStage + " corporate maturity (currently " + profile.stageLabel + ").";
    }
  }

  // 5. Public vs Private market constraints
  if (eligible && path.publicOnly && !isPublic) {
    eligible = false;
    status = "locked";
    lockReason = "Requires public listing (complete an IPO first).";
  }
  if (eligible && path.privateOnly && isPublic) {
    eligible = false;
    status = "retired";
    lockReason = PUBLIC_EQUITY_BLOCK_REASON;
  }

  // 6. Program-specific milestone / asset / project gates
  if (eligible) {
    if (pathId === "grant_indie_dev") {
      if (st.pitchScore < 40 && activeFilms.length === 0) {
        eligible = false;
        status = "locked";
        lockReason = "Requires Pitch Readiness ≥ 40 or an active film project in development.";
      }
    } else if (pathId === "gov_grant") {
      const reqTechs = completedCount === 0 ? 1 : 3;
      if (unlockedTechCount < reqTechs) {
        eligible = false;
        status = "locked";
        lockReason =
          "Requires at least " +
          reqTechs +
          " unlocked studio R&D technolog" +
          (reqTechs === 1 ? "y" : "ies") +
          " (currently " +
          unlockedTechCount +
          ").";
      }
    } else if (pathId === "grant_regional_prod") {
      if (productionOrReleasedFilms.length === 0) {
        eligible = false;
        status = "locked";
        lockReason = "Requires at least one film in active production, post, or released.";
      }
    } else if (pathId === "grant_advanced_tech") {
      if (unlockedTechCount < 3) {
        eligible = false;
        status = "locked";
        lockReason = "Requires at least 3 unlocked studio R&D technologies (currently " + unlockedTechCount + ").";
      }
    } else if (pathId === "crowdfunding") {
      if (crowdProjects.length === 0) {
        eligible = false;
        status = "locked";
        lockReason =
          "Requires an eligible active indie film in development/pre-production (budget ≤ $15M) not yet crowdfunded.";
      } else if (d.filmId != null && d.filmId !== "") {
        const chosen = crowdProjects.find((f) => f.id === Number(d.filmId));
        if (!chosen) {
          eligible = false;
          status = "locked";
          lockReason = "Selected project is ineligible or has already run a crowdfunding campaign.";
        }
      }
    } else if (pathId === "tech_prelicense") {
      const maxDeals = unlockedTechCount * 2;
      if (unlockedTechCount < 1) {
        eligible = false;
        status = "locked";
        lockReason = "Requires at least 1 unlocked studio R&D technology to pre-license.";
      } else if (completedCount >= maxDeals) {
        eligible = false;
        status = "locked";
        lockReason =
          "Partner pre-licensing cap reached (" +
          completedCount +
          "/" +
          maxDeals +
          " deals). Unlock additional R&D technologies to expand capacity.";
      }
    } else if (pathId === "vc_seed") {
      const hasPrior =
        (st.completedPrograms.vc_pre_seed?.count || 0) > 0 ||
        (st.completedPrograms.accelerator_yc?.count || 0) > 0 ||
        (st.completedPrograms.accelerator_techstars?.count || 0) > 0 ||
        (st.completedPrograms.angel?.count || 0) > 0;
      if (!hasPrior && st.pitchScore < 45 && activeFilms.length === 0) {
        eligible = false;
        status = "locked";
        lockReason = "Requires Pitch Readiness ≥ 45, prior early backing, or an active film project.";
      }
    } else if (pathId === "vc_series_a") {
      const hasSeedOrEarly =
        (st.completedPrograms.vc_seed?.count || 0) > 0 ||
        (st.completedPrograms.accelerator_yc?.count || 0) > 0 ||
        (s.ownership?.rounds || []).length > 0;
      if (!hasSeedOrEarly && val < 10000 && releasedFilms.length === 0) {
        eligible = false;
        status = "locked";
        lockReason = "Requires prior Seed/institutional round, $10M+ valuation, or a released film.";
      }
    } else if (pathId === "vc_series_b") {
      const hasA = (st.completedPrograms.vc_series_a?.count || 0) > 0;
      if (!hasA && (val < 30000 || (releasedFilms.length === 0 && profile.factors.annualRevenue.value < 5000))) {
        eligible = false;
        status = "locked";
        lockReason = "Requires Series A or $30M+ valuation with released credits / $5M+ annual revenue.";
      }
    } else if (pathId === "vc_series_c") {
      const hasB = (st.completedPrograms.vc_series_b?.count || 0) > 0;
      if (!hasB && val < 75000) {
        eligible = false;
        status = "locked";
        lockReason = "Requires Series B or $75M+ studio valuation.";
      }
    } else if (pathId === "distribution_advance") {
      if (activeFilms.length === 0 && st.conceptReadiness < 55) {
        eligible = false;
        status = "locked";
        lockReason = "Requires an active film project or Concept Readiness ≥ 55.";
      }
    } else if (pathId === "arts_micro_grant") {
      if (completedCount >= 1 && st.pitchScore < 45 && activeFilms.length === 0) {
        eligible = false;
        status = "locked";
        lockReason = "2nd Arts Grant award requires Pitch Readiness ≥ 45 or an active film project.";
      }
    } else if (pathId === "foreign_presale_advance") {
      if (completedCount >= 1 && activeFilms.length === 0 && releasedFilms.length === 0) {
        eligible = false;
        status = "locked";
        lockReason = "Additional territory presales require an active or released film project.";
      }
    } else if (pathId === "micro_bridge_line") {
      if (!s.rules?.unlimited && !s.rules?.noInvestorPressure) {
        const cap = Math.max(1500, debtCapacityValuation(s) * 1.5);
        if (activeBondPrincipal(s) >= cap) {
          eligible = false;
          status = "locked";
          lockReason = "Early-stage bridge debt capacity reached (" + money(cap) + " limit).";
        }
      }
    } else if (pathId === "gap_completion_financing") {
      if (activeFilms.length === 0 && releasedFilms.length === 0) {
        eligible = false;
        status = "locked";
        lockReason = "Requires an active film in development/production or a released film.";
      } else if (!s.rules?.unlimited && !s.rules?.noInvestorPressure) {
        const cap = Math.max(10000, debtCapacityValuation(s) * 1.5);
        if (activeBondPrincipal(s) >= cap) {
          eligible = false;
          status = "locked";
          lockReason = "Production debt capacity reached (1.5x valuation limit).";
        }
      }
    } else if (pathId === "library_revolving_credit") {
      const sv = studioValuation(s);
      const libFilms = (s.films || []).filter((f) => f.stage === "Library").length;
      const libAndIp = (sv.library || 0) + (sv.ip || 0);
      if (libFilms < 2 && libAndIp < 5000) {
        eligible = false;
        status = "locked";
        lockReason = "Requires 2+ released Library films or $5M+ combined Library & IP value.";
      } else if (!s.rules?.unlimited && !s.rules?.noInvestorPressure) {
        const effVal = debtCapacityValuation(s);
        const cap = Math.max(10000, effVal * 1.5 + libAndIp * 0.5);
        if (activeBondPrincipal(s) >= cap) {
          eligible = false;
          status = "locked";
          lockReason = "Library credit capacity reached.";
        }
      }
    } else if (pathId === "slate_debt_facility") {
      if (releasedFilms.length < 3 && val < 20000) {
        eligible = false;
        status = "locked";
        lockReason = "Requires 3+ released films or $20M+ studio valuation.";
      } else if (!s.rules?.unlimited && !s.rules?.noInvestorPressure) {
        const effVal = debtCapacityValuation(s);
        const cap = Math.max(25000, effVal * 1.5);
        if (activeBondPrincipal(s) >= cap) {
          eligible = false;
          status = "locked";
          lockReason = "Slate debt capacity reached (1.5x valuation limit).";
        }
      }
    } else if (pathId === "slate_equity_co_investor") {
      if (activeFilms.length === 0 && releasedFilms.length === 0 && val < 5000) {
        eligible = false;
        status = "locked";
        lockReason = "Requires an active/released film project or $5M+ studio valuation.";
      }
    } else if (pathId === "pe_growth_recap") {
      if (val < 25000 || releasedFilms.length < 2) {
        eligible = false;
        status = "locked";
        lockReason = "Requires $25M+ studio valuation and at least 2 released films.";
      }
    } else if (pathId === "inst_revolving_credit" || pathId === "inst_corporate_bonds") {
      if (!s.rules?.unlimited && !s.rules?.noInvestorPressure) {
        const effVal = debtCapacityValuation(s);
        const cap = Math.max(10000, effVal * 1.5);
        if (activeBondPrincipal(s) >= cap) {
          eligible = false;
          status = "locked";
          lockReason = "Institutional debt capacity reached (1.5x valuation limit).";
        }
      }
    }
  }

  // 7. Standard rejection / cycle cooldown
  const cooldownUntil = st.cooldowns[pathId] || 0;
  const onCooldown = week < cooldownUntil;
  if (eligible && onCooldown) {
    eligible = false;
    status = "cooldown";
    lockReason = path.name + " on cooldown until Week " + cooldownUntil + ".";
  }

  // Sandbox override toggle (only when explicitly enabled in Sandbox rules)
  if (!eligible && sandboxBypass) {
    eligible = true;
    status = "available";
  }

  // Public studios raise equity on public markets even if Sandbox bypasses other locks.
  if (isPublic && path.dilutive && path.financingKind === "equity") {
    eligible = false;
    status = "retired";
    lockReason = PUBLIC_EQUITY_BLOCK_REASON;
  }

  return {
    pathId,
    path,
    eligible,
    status,
    lockReason,
    sandboxOverride: sandboxBypass && Boolean(lockReason),
    onCooldown,
    cooldownUntil,
    completedCount,
    profile,
    eligibleProjects: pathId === "crowdfunding" ? crowdProjects : [],
  };
}

export function evaluateFinancingOdds(s, rawPathId, d = {}) {
  const st = initStartupFinance(s);
  const elig = evaluateFinancingEligibility(s, rawPathId, d);
  const path = elig.path;
  const pathId = elig.pathId;

  const hasVirtualStageTech = isTechUnlocked(s, "novux_sphere");
  const unlockedTechCount = Object.values(initNovux(s).techs || {}).filter((t) => t.unlocked && !["atmosphere_dome", "studio_supercomputer", "digital_backlot", "generative_pipeline", "synthetic_performers", "universal_voice_dubbing", "predictive_audience", "personalized_streaming_cuts"].includes(t.id)).length;
  const releasedFilms = (s.films || []).filter((f) => !isSoldStudioFilm(f) && f.release && f.release <= (s.week || 0)).length;
  const activeProjects = (s.films || []).filter((f) => !isSoldStudioFilm(f) && f.stage !== "Cancelled").length;
  const val = currentEquityValuation(s);

  let odds = path.baseOdds;
  const factors = [];

  const pitchBonus = ((st.pitchScore - 40) / 100) * 0.28;
  const conceptBonus = ((st.conceptReadiness - 40) / 100) * 0.18;
  odds += pitchBonus + conceptBonus;

  if (pathId === "accelerator_yc" || pathId === "accelerator_techstars") {
    if (hasVirtualStageTech) {
      odds += 0.14;
      factors.push("+14% proprietary virtual-stage deep-tech moat");
    }
    if (st.pitchScore < 55) factors.push("Pitch deck needs sharpening (<55)");
  } else if (pathId === "gov_grant" || pathId === "grant_advanced_tech" || pathId === "tech_prelicense") {
    if (hasVirtualStageTech) {
      odds += 0.18;
      factors.push("+18% proprietary studio R&D qualification");
    }
    odds += Math.min(0.15, Math.max(0, unlockedTechCount - 1) * 0.04);
  } else if (pathId.startsWith("vc_") || pathId === "inst_strategic_cofinance" || pathId === "inst_growth_mezzanine") {
    if (releasedFilms > 0) {
      odds += Math.min(0.2, releasedFilms * 0.08);
      factors.push("Released film track record");
    } else {
      factors.push("No released films yet (higher diligence bar)");
    }
    if (val >= 15000) odds += 0.1;
  } else if (pathId === "distribution_advance" || pathId === "grant_regional_prod") {
    if (activeProjects > 0 || st.conceptReadiness >= 55) {
      odds += 0.16;
      factors.push("Active slate / production package");
    }
  } else if (pathId === "crowdfunding" || pathId === "grant_indie_dev") {
    odds += clampNum((s.rep || 0) * 0.003, 0, 0.15);
  } else if (pathId === "inst_revolving_credit" || pathId === "inst_corporate_bonds" || pathId === "inst_public_follow_on") {
    odds += clampNum((s.rep || 0) * 0.0025, 0, 0.14);
    if (elig.profile.factors.annualRevenue.value >= 15000) {
      odds += 0.08;
      factors.push("Strong institutional revenue coverage");
    }
  }

  odds += clampNum((s.rep || 0) * 0.002, 0, 0.12);

  // NEVER guaranteed (capped at 0.88) unless Sandbox accept is explicitly enabled
  const finalOdds = s.rules?.accept ? 0.99 : clampNum(Math.round(odds * 100) / 100, 0.08, 0.88);

  // Dynamic amount scaling by program, valuation, library, IP, reputation, and active slate
  const sv = studioValuation(s);
  const effectiveVal = Math.max(val, s.ownership?.publicCompany?.marketCap || 0);
  const libraryVal = Math.max(0, sv.library || 0);
  const ipVal = Math.max(0, sv.ip || 0);
  const activeBudgets = sum(
    (s.films || []).filter((f) => !isSoldStudioFilm(f) && f.stage !== "Cancelled" && f.stage !== "Shelved" && f.stage !== "Library"),
    (f) => Math.max(0, f.budget || f.cost || 0),
  );
  const repMult = 1 + clampNum((s.rep || 0) / 150, 0, 0.5);

  let amount = path.amount;
  let followOnGross = null;
  if (pathId === "friends_and_family") {
    amount = clampNum(Math.round(90 + (st.pitchScore || 0) * 0.6 + (s.rep || 0) * 0.5), 90, 160);
  } else if (pathId === "local_angel") {
    amount = clampNum(Math.round(175 + (st.pitchScore || 0) * 1.1 + effectiveVal * 0.04), 175, 320);
  } else if (pathId === "indie_film_fund") {
    amount = clampNum(Math.round(450 + (st.conceptReadiness || 0) * 3.5 + effectiveVal * 0.08), 450, 900);
  } else if (pathId === "arts_micro_grant") {
    amount = clampNum(Math.round(85 + (st.pitchScore || 0) * 0.4 + (s.rep || 0) * 0.3), 85, 140);
  } else if (pathId === "tax_credit_advance") {
    amount = clampNum(Math.round(200 + activeBudgets * 0.12 + effectiveVal * 0.03), 200, 2500);
  } else if (pathId === "micro_bridge_line") {
    amount = clampNum(Math.round(250 + (s.rep || 0) * 3 + effectiveVal * 0.08), 250, 600);
  } else if (pathId === "foreign_presale_advance") {
    amount = clampNum(
      Math.round((300 + activeBudgets * 0.18 + releasedFilms * 250 + effectiveVal * 0.05) * repMult),
      300,
      8000,
    );
  } else if (pathId === "distribution_advance") {
    amount = clampNum(Math.round(Math.max(900, activeBudgets * 0.25 + effectiveVal * 0.08)), 900, 25000);
  } else if (pathId === "gap_completion_financing") {
    amount = clampNum(Math.round(Math.max(1500, activeBudgets * 0.35 + effectiveVal * 0.1)), 1500, 50000);
  } else if (pathId === "library_revolving_credit") {
    amount = clampNum(Math.round(Math.max(1000, libraryVal * 0.5 + ipVal * 0.35 + effectiveVal * 0.08)), 1000, 1500000);
  } else if (pathId === "slate_debt_facility") {
    amount = clampNum(Math.round(Math.max(8000, effectiveVal * 0.18 + activeBudgets * 0.4 + libraryVal * 0.15)), 8000, 1500000);
  } else if (pathId === "slate_equity_co_investor") {
    amount = clampNum(Math.round(Math.max(2500, effectiveVal * 0.1 + activeBudgets * 0.25)), 2500, 150000);
  } else if (pathId === "pe_growth_recap") {
    amount = clampNum(Math.round(Math.max(30000, effectiveVal * 0.18)), 30000, 400000);
  } else if (pathId === "vc_series_a") {
    amount = clampNum(Math.round(Math.max(12000, effectiveVal * 0.22)), 12000, 25000);
  } else if (pathId === "vc_series_b") {
    amount = clampNum(Math.round(Math.max(35000, effectiveVal * 0.2)), 35000, 75000);
  } else if (pathId === "vc_series_c") {
    amount = clampNum(Math.round(Math.max(80000, effectiveVal * 0.18)), 80000, 180000);
  } else if (pathId === "tech_prelicense") {
    amount = Math.round(path.amount * (1 + Math.max(0, unlockedTechCount - 1) * 0.35));
  } else if (pathId === "inst_revolving_credit") {
    amount = clampNum(Math.round(effectiveVal * 0.22 + libraryVal * 0.35), 10000, 2500000);
  } else if (pathId === "inst_corporate_bonds") {
    amount = clampNum(Math.round(effectiveVal * 0.25), 25000, 3000000);
  } else if (pathId === "inst_strategic_cofinance") {
    amount = clampNum(Math.round(effectiveVal * 0.12), 15000, 15000000);
  } else if (pathId === "inst_growth_mezzanine") {
    amount = clampNum(Math.round(effectiveVal * 0.14), 25000, 1000000);
  } else if (pathId === "inst_public_follow_on") {
    followOnGross = clampNum(Math.round((effectiveVal * path.equityPct) / (100 - path.equityPct)), 15000, 15000000);
    amount = Math.round(followOnGross * 0.97); // net of 3% underwriting fee
  }

  let equityPct = path.equityPct;
  const raiseCap = DILUTIVE_EQUITY_RAISE_CAPS[pathId];
  if (path.dilutive && path.equityPct > 0 && raiseCap != null) {
    const raiseForPricing = followOnGross != null ? followOnGross : amount;
    if (raiseForPricing >= raiseCap) {
      equityPct = fairCappedEquityPct(raiseForPricing, effectiveVal, path.equityPct);
    }
  }

  return {
    ...elig,
    odds: finalOdds,
    amount,
    equityPct,
    dilutive: path.dilutive,
    factors,
  };
}

export function eligibleFinancingPaths(s) {
  const all = FINANCING_PATHS.map((p) => evaluateFinancingOdds(s, p.id));
  return {
    profile: computeLifecycleProfile(s),
    available: all.filter((e) => e.status === "available" || e.status === "cooldown"),
    upcoming: all.filter((e) => e.status === "locked"),
    completed: all.filter((e) => e.status === "completed"),
    retired: all.filter((e) => e.status === "retired"),
    all,
  };
}

// ---------------------------------------------------------------------------
// Apply for Financing Action
// ---------------------------------------------------------------------------
export function applyForFinancing(s, rawPathId, d = {}, pay) {
  const st = initStartupFinance(s);
  const evalInfo = evaluateFinancingOdds(s, rawPathId, d);
  const pathId = evalInfo.pathId;
  const path = evalInfo.path;

  check(
    evalInfo.eligible,
    evalInfo.lockReason || path.name + " is not currently eligible for " + s.studio,
  );
  if (s.ownership?.publicCompany?.isPublic && path.dilutive && path.financingKind === "equity") {
    check(false, PUBLIC_EQUITY_BLOCK_REASON);
  }

  // Resolve project for project-specific crowdfunding
  let targetProject = null;
  if (path.requiresProject) {
    const eligibleProjs = evalInfo.eligibleProjects || eligibleCrowdfundingProjects(s);
    if (d.filmId != null && d.filmId !== "") {
      targetProject = eligibleProjs.find((f) => f.id === Number(d.filmId)) || null;
      check(targetProject, "Select an eligible un-crowdfunded indie film project (budget ≤ $15M)");
    } else {
      targetProject = eligibleProjs[0] || null;
      if (!s.rules?.bypassFinancingEligibility) {
        check(targetProject, "Requires an eligible indie film in development/pre-production (budget ≤ $15M)");
      }
    }
  }

  const attemptIdx = st.applications.length + 1;
  const r = detRoll(
    (s.seed || 1337) + (s.week || 0) * 31 + attemptIdx * 97,
    pathId.length * 13 + attemptIdx,
  );
  const approved = r < evalInfo.odds;

  const entry = {
    id: attemptIdx,
    week: s.week || 0,
    pathId,
    pathGroup: path.pathGroup,
    name: path.name,
    amount: evalInfo.amount,
    equityPct: evalInfo.equityPct,
    dilutive: evalInfo.dilutive,
    financingKind: path.financingKind,
    odds: evalInfo.odds,
    roll: Math.round(r * 100) / 100,
    approved,
    projectId: targetProject?.id || null,
    projectTitle: targetProject?.title || null,
    reason: "",
  };

  if (!approved) {
    st.cooldowns[pathId] = (s.week || 0) + path.cooldownWeeks;
    const reasons = [];
    if (st.pitchScore < 65) reasons.push("strengthen pitch deck (currently " + st.pitchScore + "/100)");
    if (st.conceptReadiness < 60) reasons.push("develop slate/concept planning (" + st.conceptReadiness + "/100)");
    if ((s.films || []).filter((f) => f.release).length === 0 && (pathId.startsWith("vc_") || pathId === "inst_strategic_cofinance")) {
      reasons.push("demonstrate film or proprietary technology commercial traction");
    }
    if (!reasons.length) reasons.push("competitive applicant pool this cycle");
    entry.reason =
      "Declined: " + reasons.join("; ") + ". Reapply in " + path.cooldownWeeks + " weeks.";
    st.applications.push(entry);
    st.lastOutcome = {
      week: s.week || 0,
      pathId,
      name: path.name,
      approved: false,
      amount: evalInfo.amount,
      equityPct: evalInfo.equityPct,
      dilutive: evalInfo.dilutive,
      cooldownUntil: st.cooldowns[pathId],
      reason: entry.reason,
    };
    news(s, path.name + " passed on " + s.studio + " (" + entry.reason + ")");
    return entry;
  }

  // Approved! Execute the capital transaction cleanly into ownership / debt / cash
  const amount = evalInfo.amount;
  let investorLabel = path.name;
  let partnerName = null;

  if (pathId === "inst_strategic_cofinance") {
    partnerName = selectCommercialPartner(s, attemptIdx);
    investorLabel = partnerName + " (Strategic Co-Financing)";
  } else if (pathId === "tech_prelicense") {
    partnerName = selectCommercialPartner(s, attemptIdx);
    investorLabel = path.name + " · " + partnerName;
  } else if (pathId === "crowdfunding" && targetProject) {
    investorLabel = path.name + " (" + targetProject.title + ")";
  } else if (pathId === "inst_revolving_credit") {
    partnerName = selectCommercialPartner(s, attemptIdx, "Syndicated Bank Group");
    investorLabel = "Syndicated Credit Facility · " + partnerName;
  } else if (pathId === "inst_corporate_bonds") {
    const o = initOwnership(s);
    investorLabel = "Investment-Grade Notes " + (o.bonds.length + 1);
  } else if (pathId === "inst_growth_mezzanine") {
    investorLabel = "Institutional Growth Equity";
  } else if (pathId === "inst_public_follow_on") {
    const o = initOwnership(s);
    investorLabel = "Follow-On Public Offering ($" + (o.publicCompany.ticker || "PUB") + ")";
  }

  if (path.financingKind === "debt") {
    const o = initOwnership(s);
    const val = debtCapacityValuation(s);
    const leverage = (activeBondPrincipal(s) + amount + (s.debt || 0)) / Math.max(10000, val);
    const termYears = path.termYears || 5;
    let couponRate;
    if (pathId === "inst_corporate_bonds") {
      couponRate = financeArmAdjustedRate(s, Math.round(clampNum(4.6 + leverage * 1.8 - (s.rep || 0) * 0.012, 4.2, 7.8) * 10) / 1000, { floor: 0.042, cap: 0.078 });
    } else if (pathId === "micro_bridge_line") {
      couponRate = financeArmAdjustedRate(s, Math.round(clampNum(8.2 + leverage * 1.2 - (s.rep || 0) * 0.015, 6.8, 10.5) * 10) / 1000, { floor: 0.068, cap: 0.105 });
    } else if (pathId === "gap_completion_financing") {
      couponRate = financeArmAdjustedRate(s, Math.round(clampNum(7.0 + leverage * 1.6 - (s.rep || 0) * 0.012, 5.8, 9.5) * 10) / 1000, { floor: 0.058, cap: 0.095 });
    } else if (pathId === "library_revolving_credit") {
      couponRate = financeArmAdjustedRate(s, Math.round(clampNum(5.2 + leverage * 1.4 - (s.rep || 0) * 0.012, 4.4, 8.0) * 10) / 1000, { floor: 0.044, cap: 0.08 });
    } else if (pathId === "slate_debt_facility") {
      couponRate = financeArmAdjustedRate(s, Math.round(clampNum(5.6 + leverage * 1.6 - (s.rep || 0) * 0.012, 4.8, 8.4) * 10) / 1000, { floor: 0.048, cap: 0.084 });
    } else {
      couponRate = financeArmAdjustedRate(s, Math.round(clampNum(5.0 + leverage * 2.0 - (s.rep || 0) * 0.012, 4.5, 8.8) * 10) / 1000, { floor: 0.045, cap: 0.088 });
    }
    const bond = {
      id: ++o.seq,
      label: investorLabel,
      principal: amount,
      remainingPrincipal: amount,
      couponRate,
      issuedWeek: s.week || 0,
      maturityWeek: (s.week || 0) + termYears * 52,
      couponPaidTotal: 0,
      status: "Active",
    };
    o.bonds.push(bond);
    pay(s, null, "Corporate Bond Issuance · " + bond.label, amount);
    st.totalRaisedNonDilutive = (st.totalRaisedNonDilutive || 0) + amount;
  } else if (path.financingKind === "public_equity") {
    const o = initOwnership(s);
    const ticker = o.publicCompany?.ticker || "PUB";
    issueNewShares(s, {
      name: "Public Float (" + ticker + ")",
      category: "PublicFloat",
      targetPct: evalInfo.equityPct,
      investedAmount: amount,
      round: "Follow-On Offering",
    });
    pay(s, null, "Follow-On Equity Offering ($" + ticker + ")", amount);
    if (o.publicCompany?.isPublic) {
      o.publicCompany.marketCap = (o.publicCompany.marketCap || currentEquityValuation(s)) + amount;
      o.publicCompany.floatPct = capTable(s).byCategory.PublicFloat || o.publicCompany.floatPct;
      o.publicCompany.sharePrice =
        Math.round(((o.publicCompany.marketCap * 1000) / Math.max(1, o.totalShares)) * 100) / 100;
    }
    st.totalRaisedDilutive = (st.totalRaisedDilutive || 0) + amount;
  } else if (evalInfo.dilutive && evalInfo.equityPct > 0) {
    issueNewShares(s, {
      name: investorLabel,
      category: path.category || "VC",
      targetPct: evalInfo.equityPct,
      investedAmount: amount,
      round: path.name,
    });
    const isMatureEquity = pathId === "inst_strategic_cofinance" || pathId === "inst_growth_mezzanine" || pathId === "pe_growth_recap" || pathId === "slate_equity_co_investor";
    const ledgerLabel = isMatureEquity
      ? "Funding Round (" + path.name + ") · " + investorLabel
      : "Startup Financing · " + investorLabel;
    pay(s, null, ledgerLabel, amount);
    snapshotPricedRoundBook(s);
    st.totalRaisedDilutive = (st.totalRaisedDilutive || 0) + amount;
  } else {
    pay(s, null, "Startup Financing · " + investorLabel, amount);
    st.totalRaisedNonDilutive = (st.totalRaisedNonDilutive || 0) + amount;
  }

  // Record completion, project crowdfunding lock, cooldown, and permanent funding history
  st.initialFundingClosed = true;
  if (targetProject && !st.crowdfundedProjectIds.includes(targetProject.id)) {
    st.crowdfundedProjectIds.push(targetProject.id);
  }
  const prevComp = st.completedPrograms[pathId] || {
    count: 0,
    lastWeek: s.week || 0,
    totalAmount: 0,
    lastInvestor: investorLabel,
  };
  st.completedPrograms[pathId] = {
    count: prevComp.count + 1,
    lastWeek: s.week || 0,
    totalAmount: prevComp.totalAmount + amount,
    lastInvestor: investorLabel,
  };

  if (path.annualCycle) {
    st.cooldowns[pathId] = (s.week || 0) + 52;
  } else {
    st.cooldowns[pathId] = (s.week || 0) + path.cooldownWeeks;
  }

  s.rep = clampNum((s.rep || 0) + (path.repBoost || 1), 0, 100);

  const dealTerms =
    path.financingKind === "debt"
      ? "institutional debt facility"
      : evalInfo.dilutive
        ? evalInfo.equityPct + "% equity"
        : "non-dilutive backing";

  entry.partnerName = partnerName;
  entry.reason =
    "Approved for " +
    money(amount) +
    " (" +
    dealTerms +
    (targetProject ? " · " + targetProject.title : "") +
    (partnerName ? " · " + partnerName : "") +
    ")";
  st.applications.push(entry);

  st.fundingHistory.push({
    id: st.fundingHistory.length + 1,
    week: s.week || 0,
    year: simYear(s),
    pathId,
    pathGroup: path.pathGroup,
    name: path.name,
    investor: investorLabel,
    partnerName,
    projectId: targetProject?.id || null,
    projectTitle: targetProject?.title || null,
    amount,
    equityPct: evalInfo.equityPct,
    dilutive: evalInfo.dilutive,
    financingKind: path.financingKind,
    stageAtTime: evalInfo.profile.stageId,
    notes: entry.reason,
  });

  st.lastOutcome = {
    week: s.week || 0,
    pathId,
    name: investorLabel,
    approved: true,
    amount,
    equityPct: evalInfo.equityPct,
    dilutive: evalInfo.dilutive,
    financingKind: path.financingKind,
    cooldownUntil: st.cooldowns[pathId],
    reason: entry.reason,
  };

  news(
    s,
    s.studio +
      " secured " +
      money(amount) +
      " via " +
      investorLabel +
      " (" +
      dealTerms +
      ")",
  );
  publish(s, {
    source: "financing/" + entry.id + "/" + pathId,
    week: s.week || 0,
    section: "Business",
    score: 88,
    angle: "financing",
    refs: [],
    heads: [
      s.studio + " closes " + money(amount) + " via " + investorLabel,
      investorLabel + " backs " + s.studio + " with " + money(amount),
    ],
    body: [
      s.studio +
        ", led by President " +
        (s.producer || "its founder") +
        ", has secured " +
        money(amount) +
        " through " +
        investorLabel +
        " (" +
        dealTerms +
        ").",
      "The fresh capital strengthens the studio's balance sheet as it executes its production and expansion strategy.",
    ],
  });

  // Immediately evaluate whether this capital raise graduates the studio to a higher lifecycle stage
  syncLifecycleStage(s, { silent: false });
  return entry;
}

export function startupFinanceAction(s, a, d, pay) {
  switch (a) {
    case "preparePitch":
      preparePitch(s);
      return true;
    case "conceptualPlan":
      conceptualPlan(s);
      return true;
    case "applyForFinancing":
      applyForFinancing(s, d.pathId, d, pay);
      return true;
    default:
      return false;
  }
}
