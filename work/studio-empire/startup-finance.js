import { check, clamp, num, news } from "./world.js";
import { initOwnership, issueNewShares, currentEquityValuation, snapshotPricedRoundBook } from "./ownership.js";
import { initExecSuite } from "./executives-p4c.js";
import { initNovux, isTechUnlocked } from "./novux.js";
import { initOpex } from "./opex.js";
import { money } from "./currency.js";
import { publish } from "./editor.js";

const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
const floatNum = (x, lo, hi) => {
  const n = Number(x);
  check(Number.isFinite(n) && n >= lo && n <= hi, "Enter a number from " + lo + " to " + hi);
  return n;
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
    description: "$0 capital, 100% founder ownership, Day-1 Novux Sphere IP, garage office ($0/wk), deferred founder comp, no auto-bankruptcy before funding.",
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

// 8 Startup Financing Paths (realistic non-guaranteed odds; Accelerators include Y Combinator & Techstars)
export const FINANCING_PATHS = [
  {
    id: "accelerator_yc",
    pathGroup: "Accelerators",
    name: "Y Combinator",
    amount: 500,
    equityPct: 7,
    dilutive: true,
    category: "VC",
    baseOdds: 0.24,
    cooldownWeeks: 6,
    repBoost: 6,
    description: "$500K standard deal for 7% equity. High bar; strongly favors Novux Sphere tech & sharp pitch.",
  },
  {
    id: "accelerator_techstars",
    pathGroup: "Accelerators",
    name: "Techstars",
    amount: 120,
    equityPct: 6,
    dilutive: true,
    category: "VC",
    baseOdds: 0.42,
    cooldownWeeks: 4,
    repBoost: 3,
    description: "$120K accelerator deal for 6% equity. Accessible early institutional backing.",
  },
  {
    id: "angel",
    pathGroup: "Angel Investors",
    name: "Angel Syndicate",
    amount: 300,
    equityPct: 8,
    dilutive: true,
    category: "Angel",
    baseOdds: 0.5,
    cooldownWeeks: 3,
    repBoost: 2,
    description: "$300K angel round for 8% equity. Responds well to founder pitch & concept readiness.",
  },
  {
    id: "vc",
    pathGroup: "Venture Capital",
    name: "Venture Capital (Pre-Seed / Seed / Series A+)",
    amount: 2500,
    equityPct: 16,
    dilutive: true,
    category: "VC",
    baseOdds: 0.3,
    cooldownWeeks: 6,
    repBoost: 4,
    description: "$2.5M+ institutional VC round (16% equity). Scales up with valuation & film/tech traction.",
  },
  {
    id: "gov_grant",
    pathGroup: "Government Innovation Grants",
    name: "Government Innovation Grant",
    amount: 350,
    equityPct: 0,
    dilutive: false,
    category: null,
    baseOdds: 0.46,
    cooldownWeeks: 5,
    repBoost: 2,
    description: "$350K non-dilutive R&D grant. Boosted by Novux Sphere & unlocked Novux technologies.",
  },
  {
    id: "crowdfunding",
    pathGroup: "Film Crowdfunding",
    name: "Film Crowdfunding Campaign",
    amount: 180,
    equityPct: 0,
    dilutive: false,
    category: null,
    baseOdds: 0.55,
    cooldownWeeks: 4,
    repBoost: 2,
    description: "$180K non-dilutive audience crowdfunding. Driven by pitch score, reputation & concept slate.",
  },
  {
    id: "rival_strategic",
    pathGroup: "Strategic Rival Studio Investments",
    name: "Strategic Rival Studio Investment",
    amount: 5000,
    equityPct: 15,
    dilutive: true,
    category: "Strategic",
    baseOdds: 0.28,
    cooldownWeeks: 8,
    repBoost: 3,
    description: "$5M strategic investment from an established Hollywood rival for 15% equity.",
  },
  {
    id: "tech_prelicense",
    pathGroup: "Tech Pre-Licensing Agreements",
    name: "Novux Tech Pre-Licensing Agreement",
    amount: 1200,
    equityPct: 0,
    dilutive: false,
    category: null,
    baseOdds: 0.48,
    cooldownWeeks: 5,
    repBoost: 3,
    description: "$1.2M+ non-dilutive upfront licensing advance leveraging Day-1 Novux Sphere & R&D.",
  },
  {
    id: "distribution_advance",
    pathGroup: "Film Distribution Advances",
    name: "Film Distribution Advance",
    amount: 900,
    equityPct: 0,
    dilutive: false,
    category: null,
    baseOdds: 0.36,
    cooldownWeeks: 5,
    repBoost: 1,
    description: "$900K non-dilutive distribution advance against upcoming theatrical/streaming slate.",
  },
];

export const FINANCING_PATH_MAP = Object.fromEntries(FINANCING_PATHS.map((p) => [p.id, p]));

function detRoll(seed, salt) {
  let x = (seed ^ (salt * 2654435761)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 3266489917) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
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
      totalRaisedNonDilutive: 0,
      totalRaisedDilutive: 0,
    };
  }
  const st = s.startup;
  if (!Array.isArray(st.applications)) st.applications = [];
  if (!st.cooldowns || typeof st.cooldowns !== "object") st.cooldowns = {};
  if (typeof st.pitchScore !== "number") st.pitchScore = 35;
  if (typeof st.conceptReadiness !== "number") st.conceptReadiness = 30;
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

  initNovux(s); // Ensures Day-1 Novux Sphere IP is unlocked and owned from Day 1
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

  if (preset.id === "bootstrapped") {
    news(
      s,
      s.studio +
        " launched as a $0 Bootstrapped Founder with 100% ownership and Day-1 Novux Sphere IP",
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
  return st.preset === "bootstrapped" && !st.initialFundingClosed;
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
  news(s, s.studio + " completed slate & tech concept planning (Concept Readiness: " + st.conceptReadiness + "/100)");
  return { conceptReadiness: st.conceptReadiness, gain };
}

export function evaluateFinancingOdds(s, pathId) {
  const st = initStartupFinance(s);
  const path = FINANCING_PATH_MAP[pathId];
  check(path, "Select a valid startup financing path");

  const hasSphere = isTechUnlocked(s, "novux_sphere");
  const unlockedTechCount = Object.values(initNovux(s).techs || {}).filter((t) => t.unlocked).length;
  const releasedFilms = (s.films || []).filter((f) => f.release && f.release <= (s.week || 0)).length;
  const activeProjects = (s.films || []).filter((f) => f.stage !== "Cancelled").length;
  const val = currentEquityValuation(s);

  let odds = path.baseOdds;
  const factors = [];

  // Pitch & concept readiness drive all paths
  const pitchBonus = ((st.pitchScore - 40) / 100) * 0.28;
  const conceptBonus = ((st.conceptReadiness - 40) / 100) * 0.18;
  odds += pitchBonus + conceptBonus;

  if (pathId === "accelerator_yc" || pathId === "accelerator_techstars") {
    if (hasSphere) {
      odds += 0.14;
      factors.push("+14% Day-1 Novux Sphere deep-tech moat");
    }
    if (st.pitchScore < 55) factors.push("Pitch deck needs sharpening (<55)");
  } else if (pathId === "gov_grant" || pathId === "tech_prelicense") {
    if (hasSphere) {
      odds += 0.18;
      factors.push("+18% Novux Sphere IP & R&D qualification");
    }
    odds += Math.min(0.15, (unlockedTechCount - 1) * 0.04);
  } else if (pathId === "vc" || pathId === "rival_strategic") {
    if (releasedFilms > 0) {
      odds += Math.min(0.2, releasedFilms * 0.08);
      factors.push("Released film track record");
    } else {
      factors.push("No released films yet (higher diligence bar)");
    }
    if (val >= 15000) odds += 0.1;
  } else if (pathId === "distribution_advance") {
    if (activeProjects > 0 || st.conceptReadiness >= 55) {
      odds += 0.16;
      factors.push("Active slate / concept package");
    } else {
      factors.push("Weak slate package (build concepts or start a project)");
    }
  } else if (pathId === "crowdfunding") {
    odds += clampNum((s.rep || 0) * 0.003, 0, 0.15);
  }

  // Reputation nudge
  odds += clampNum((s.rep || 0) * 0.002, 0, 0.12);

  // NEVER guaranteed (capped at 0.88) unless Sandbox accept is explicitly enabled
  const finalOdds = s.rules?.accept ? 0.99 : clampNum(Math.round(odds * 100) / 100, 0.08, 0.88);
  const cooldownUntil = st.cooldowns[pathId] || 0;
  const onCooldown = (s.week || 0) < cooldownUntil;

  // Dynamic amount scaling for VC / Tech Pre-License
  let amount = path.amount;
  if (pathId === "vc" && val > 20000) {
    amount = Math.min(25000, Math.round(val * 0.22));
  } else if (pathId === "tech_prelicense") {
    amount = Math.round(path.amount * (1 + Math.max(0, unlockedTechCount - 1) * 0.35));
  }

  return {
    path,
    odds: finalOdds,
    amount,
    equityPct: path.equityPct,
    dilutive: path.dilutive,
    onCooldown,
    cooldownUntil,
    factors,
  };
}

export function applyForFinancing(s, pathId, d = {}, pay) {
  const st = initStartupFinance(s);
  const evalInfo = evaluateFinancingOdds(s, pathId);
  check(
    !evalInfo.onCooldown,
    evalInfo.path.name + " application on cooldown until Week " + evalInfo.cooldownUntil + " — improve traction and reapply then",
  );

  // Deterministic roll (allows tests to supply custom roll override only if explicitly requested? No, use deterministic seed + attempts!)
  const attemptIdx = st.applications.length + 1;
  const r = detRoll((s.seed || 1337) + (s.week || 0) * 31 + attemptIdx * 97, pathId.length * 13 + attemptIdx);
  const approved = r < evalInfo.odds;

  const entry = {
    id: attemptIdx,
    week: s.week || 0,
    pathId,
    pathGroup: evalInfo.path.pathGroup,
    name: evalInfo.path.name,
    amount: evalInfo.amount,
    equityPct: evalInfo.equityPct,
    dilutive: evalInfo.dilutive,
    odds: evalInfo.odds,
    roll: Math.round(r * 100) / 100,
    approved,
    reason: "",
  };

  if (!approved) {
    st.cooldowns[pathId] = (s.week || 0) + evalInfo.path.cooldownWeeks;
    const reasons = [];
    if (st.pitchScore < 65) reasons.push("strengthen pitch deck (currently " + st.pitchScore + "/100)");
    if (st.conceptReadiness < 60) reasons.push("develop slate/concept planning (" + st.conceptReadiness + "/100)");
    if ((s.films || []).filter((f) => f.release).length === 0 && (pathId === "vc" || pathId === "rival_strategic")) {
      reasons.push("demonstrate film or Novux Sphere commercial traction");
    }
    if (!reasons.length) reasons.push("competitive applicant pool this cycle");
    entry.reason = "Declined: " + reasons.join("; ") + ". Reapply in " + evalInfo.path.cooldownWeeks + " weeks.";
    st.applications.push(entry);
    st.lastOutcome = {
      week: s.week || 0,
      pathId,
      name: evalInfo.path.name,
      approved: false,
      amount: evalInfo.amount,
      equityPct: evalInfo.equityPct,
      dilutive: evalInfo.dilutive,
      cooldownUntil: st.cooldowns[pathId],
      reason: entry.reason,
    };
    news(s, evalInfo.path.name + " passed on " + s.studio + " (" + entry.reason + ")");
    return entry;
  }

  // Approved!
  const amount = evalInfo.amount;
  let investorLabel = evalInfo.path.name;
  if (pathId === "rival_strategic") {
    const rivals = (s.companies || []).filter((c) => !c.acquired);
    if (rivals.length) {
      investorLabel = rivals[(attemptIdx + (s.week || 0)) % rivals.length].label + " (Strategic)";
    }
  }

  if (evalInfo.dilutive && evalInfo.equityPct > 0) {
    issueNewShares(s, {
      name: investorLabel,
      category: evalInfo.path.category || "VC",
      targetPct: evalInfo.equityPct,
      investedAmount: amount,
      round: evalInfo.path.pathGroup,
    });
    st.totalRaisedDilutive = (st.totalRaisedDilutive || 0) + amount;
  } else {
    st.totalRaisedNonDilutive = (st.totalRaisedNonDilutive || 0) + amount;
  }

  pay(s, null, "Startup Financing · " + investorLabel, amount);
  if (evalInfo.dilutive && evalInfo.equityPct > 0) snapshotPricedRoundBook(s);
  st.initialFundingClosed = true;
  st.cooldowns[pathId] = (s.week || 0) + evalInfo.path.cooldownWeeks * 2;
  s.rep = clampNum((s.rep || 0) + (evalInfo.path.repBoost || 1), 0, 100);
  entry.reason =
    "Approved for " +
    money(amount) +
    (evalInfo.dilutive ? " (" + evalInfo.equityPct + "% equity)" : " (non-dilutive)");
  st.applications.push(entry);
  st.lastOutcome = {
    week: s.week || 0,
    pathId,
    name: investorLabel,
    approved: true,
    amount,
    equityPct: evalInfo.equityPct,
    dilutive: evalInfo.dilutive,
    cooldownUntil: st.cooldowns[pathId],
    reason: entry.reason,
  };

  const dealTerms = evalInfo.dilutive
    ? evalInfo.equityPct + "% equity"
    : "non-dilutive backing";
  news(
    s,
    s.studio +
      " secured " +
      money(amount) +
      " via " +
      investorLabel +
      (evalInfo.dilutive ? " for " + evalInfo.equityPct + "% equity" : " (non-dilutive)"),
  );
  publish(s, {
    source: "financing/" + entry.id + "/" + pathId,
    week: s.week || 0,
    section: "Business",
    score: 88,
    angle: "financing",
    refs: [],
    heads: [
      s.studio + " accepted into " + investorLabel + " with " + money(amount) + " backing",
      investorLabel + " backs " + s.studio + " with " + money(amount) + " check",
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
      "The fresh capital strengthens the studio's runway as it builds out its upcoming production slate.",
    ],
  });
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
