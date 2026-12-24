import { check, clamp, news, sum } from "./world.js";
import { departmentOperationalEffects } from "./staffing.js";
import { settlePresidentReReleaseBackend } from "./president-comp.js";

function novuxRoll(s, salt, max) {
  let h = ((s.seed || 1) ^ Math.imul((s.week || 0) + 7, 2246822519) ^ Math.imul(salt + 3, 2654435761)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 3266489917) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return max > 0 ? h % max : 0;
}

// Complete 17-Technology Novux R&D Suite (costs in $K, durations in weeks).
export const NOVUX_TECHS = [
  {
    id: "novux_sphere",
    name: "Novux Sphere",
    cost: 25000,
    duration: 52,
    ownedFromStart: true,
    licensable: true,
    baseLicenseFee: 650,
    capability: "Reduced filming costs and duration; flagship volumetric stage (Next-Gen R&D upgrade: $25M / 52 wks)",
    effects: { shootCostDisc: 0.12, shootWeekCut: 1, qualityBonus: 4 },
    nextGenEffects: { shootCostDisc: 0.22, shootWeekCut: 2, qualityBonus: 8 },
  },
  {
    id: "novux_render",
    name: "Novux Render",
    cost: 15000,
    duration: 36,
    licensable: true,
    baseLicenseFee: 420,
    capability: "Improved VFX efficiency",
    effects: { postCostDisc: 0.12, qualityBonus: 3 },
  },
  {
    id: "novux_audio",
    name: "Novux Audio",
    cost: 10000,
    duration: 26,
    licensable: true,
    baseLicenseFee: 320,
    capability: "Premium immersive audio",
    effects: { qualityBonus: 3, plfSynergy: 0.02 },
  },
  {
    id: "novux_vision",
    name: "NovuxVision",
    cost: 75000,
    duration: 78,
    licensable: true,
    isFormat: true,
    formatName: "NovuxVision",
    baseLicenseFee: 3200,
    royaltyRate: 0.045,
    capability: "Premium large-format (IMAX/Infinity Vision style) ticket revenue and rival format licensing",
    effects: { plfLift: 0.16 },
  },
  {
    id: "novux_ai",
    name: "Novux AI",
    cost: 50000,
    duration: 52,
    licensable: true,
    baseLicenseFee: 900,
    capability: "Production efficiency across scheduling, post, and asset pipelines",
    effects: { shootCostDisc: 0.1, shootWeekCut: 1, postCostDisc: 0.12 },
  },
  {
    id: "novux_capture",
    name: "Novux Capture",
    cost: 20000,
    duration: 40,
    licensable: true,
    baseLicenseFee: 480,
    capability: "Advanced motion capture",
    effects: { qualityBonus: 4, genres: ["Action", "Sci-Fi", "Fantasy", "Superhero", "Animation"] },
  },
  {
    id: "novux_animate",
    name: "Novux Animate",
    cost: 35000,
    duration: 52,
    licensable: true,
    baseLicenseFee: 700,
    capability: "Proprietary animation engine, lower animation production costs",
    effects: { animCostDisc: 0.22, qualityBonus: 5, genres: ["Animation", "Family"] },
  },
  {
    id: "novux_stream",
    name: "Novux Stream",
    cost: 40000,
    duration: 52,
    licensable: true,
    baseLicenseFee: 780,
    capability: "Streaming infrastructure, reduced platform operating costs",
    effects: { streamOpexDisc: 0.25, streamRevLift: 0.1 },
  },
  {
    id: "novux_pulse",
    name: "Novux Pulse",
    cost: 15000,
    duration: 26,
    licensable: true,
    baseLicenseFee: 400,
    capability: "Audience analytics, improved box office forecasting and marketing targeting",
    effects: { forecastPrecision: 0.35, marketingLift: 0.08 },
  },
  {
    id: "novux_lens",
    name: "Novux Lens",
    cost: 30000,
    duration: 40,
    licensable: true,
    baseLicenseFee: 580,
    capability: "Proprietary digital cinema cameras, improved cinematography",
    effects: { qualityBonus: 5 },
  },
  {
    id: "novux_world",
    name: "Novux World",
    cost: 60000,
    duration: 78,
    licensable: true,
    baseLicenseFee: 1100,
    capability: "Persistent digital environments reusable across films and franchises",
    effects: { franchiseCostDisc: 0.15, qualityBonus: 4 },
  },
  {
    id: "novux_crowd",
    name: "Novux Crowd",
    cost: 20000,
    duration: 36,
    licensable: true,
    baseLicenseFee: 460,
    capability: "Digital extras and large-scale battle simulation",
    effects: { shootCostDisc: 0.06, qualityBonus: 3, genres: ["Action", "War", "Fantasy", "Sci-Fi", "Superhero"] },
  },
  {
    id: "novux_restore",
    name: "Novux Restore",
    cost: 12000,
    duration: 26,
    licensable: true,
    baseLicenseFee: 340,
    capability: "Film restoration and remastering for theatrical re-releases",
    effects: { reReleaseBoost: 0.25, reReleaseCostDisc: 0.4 },
  },
  {
    id: "novux_sync",
    name: "Novux Sync",
    cost: 15000,
    duration: 32,
    licensable: true,
    baseLicenseFee: 420,
    capability: "Automated dubbing and localization, improved international reach",
    effects: { intlReachBoost: 0.14 },
  },
  {
    id: "novux_vault",
    name: "Novux Vault",
    cost: 10000,
    duration: 26,
    licensable: false,
    baseLicenseFee: 0,
    capability: "Digital asset management and reduced archival costs",
    effects: { vaultCostDisc: 0.6 },
  },
  {
    id: "novux_immersion",
    name: "Novux Immersion",
    cost: 100000,
    duration: 104,
    licensable: true,
    isFormat: true,
    formatName: "Novux Immersion",
    baseLicenseFee: 4200,
    royaltyRate: 0.05,
    capability: "Immersive entertainment experiences and next-generation exhibition",
    effects: { immersionLift: 0.12 },
  },
  {
    id: "novux_vr",
    name: "Novux VR",
    cost: 45000,
    duration: 52,
    licensable: true,
    isFormat: true,
    formatName: "Novux VR",
    baseLicenseFee: 1900,
    royaltyRate: 0.035,
    capability: "VR movie theater distribution channel and rival studio format licensing",
    effects: { vrLift: 0.11 },
  },
];

export const NOVUX_TECH_MAP = Object.fromEntries(NOVUX_TECHS.map((t) => [t.id, t]));

export const PREMIUM_FORMATS = ["NovuxVision", "Novux VR", "Novux Immersion"];

export const RERELEASE_EDITIONS = [
  { id: "Standard", label: "Standard Theatrical Re-Release", lift: 1.0, masteringCost: 120 },
  { id: "Anniversary", label: "Anniversary Edition", lift: 1.28, masteringCost: 220 },
  { id: "NovuxVision Remaster", label: "NovuxVision PLF Remaster", lift: 1.45, masteringCost: 480, requiresTech: "novux_vision" },
  { id: "Director's Cut", label: "Director's Cut / Extended Edition", lift: 1.32, masteringCost: 350 },
  { id: "Novux VR", label: "Novux VR Theater Event", lift: 1.22, masteringCost: 300, requiresTech: "novux_vr" },
];

export function initNovux(s) {
  if (!s.novux) {
    const techs = {};
    for (const t of NOVUX_TECHS) {
      techs[t.id] = {
        id: t.id,
        unlocked: Boolean(t.ownedFromStart),
        level: t.ownedFromStart ? 1 : 0, // 1 = base unlocked; 2 = Next-Gen (for Novux Sphere)
        researching: false,
        weeksLeft: 0,
        totalWeeks: t.duration,
        unlockedWeek: t.ownedFromStart ? 0 : null,
      };
    }
    s.novux = {
      techs,
      sphereProvenFilms: 0,
      sphereCredibility: 0, // 0..100 — starts at 0 so NO week-1 licensing payout!
      licenses: [], // Active & completed rival studio tech/format licenses
      pendingOffers: [],
      totalLicensingRevenue: 0,
      nextLicenseId: 1,
    };
  }
  const n = s.novux;
  if (!n.techs) n.techs = {};
  for (const t of NOVUX_TECHS) {
    if (!n.techs[t.id]) {
      n.techs[t.id] = {
        id: t.id,
        unlocked: Boolean(t.ownedFromStart),
        level: t.ownedFromStart ? 1 : 0,
        researching: false,
        weeksLeft: 0,
        totalWeeks: t.duration,
        unlockedWeek: t.ownedFromStart ? 0 : null,
      };
    }
  }
  if (typeof n.sphereProvenFilms !== "number") n.sphereProvenFilms = 0;
  if (typeof n.sphereCredibility !== "number") n.sphereCredibility = 0;
  if (!Array.isArray(n.licenses)) n.licenses = [];
  if (!Array.isArray(n.pendingOffers)) n.pendingOffers = [];
  if (typeof n.totalLicensingRevenue !== "number") n.totalLicensingRevenue = 0;
  if (typeof n.nextLicenseId !== "number") n.nextLicenseId = 1;
  return n;
}

export function isTechUnlocked(s, techId) {
  return Boolean(initNovux(s).techs[techId]?.unlocked);
}

export function startResearch(s, techId, pay, availableCash) {
  const n = initNovux(s);
  const spec = NOVUX_TECH_MAP[techId];
  check(spec, "Unknown Novux technology");
  const entry = n.techs[techId];
  check(!entry.researching, spec.name + " is already in R&D");
  if (techId === "novux_sphere") {
    check(entry.level < 2, "Novux Sphere Next-Gen is already unlocked");
  } else {
    check(!entry.unlocked, spec.name + " is already unlocked");
  }
  const rdCostDisc = departmentOperationalEffects(s).rdCostDiscount || 0;
  const cost = Math.max(1, Math.round(spec.cost * (1 - rdCostDisc)));
  if (!s.rules?.unlimited) {
    check(cost <= availableCash, "Insufficient available cash for " + spec.name + " R&D");
  } else if (cost > availableCash) {
    pay(s, null, "Sandbox capital", cost - availableCash);
  }
  entry.researching = true;
  entry.weeksLeft = spec.duration;
  entry.totalWeeks = spec.duration;
  pay(s, null, "Novux R&D · " + spec.name, -cost);
  news(s, s.studio + " launched " + spec.name + " R&D (" + spec.duration + " weeks)");
  return entry;
}

// Compute production/post/international bonuses from unlocked Novux technologies.
export function novuxProductionModifiers(s, f = {}) {
  const n = initNovux(s);
  const genre = f.genre || "";
  const isFranchise = Array.isArray(f.brands) && f.brands.length > 0;

  let shootCostDisc = 0;
  let shootWeekCut = 0;
  let postCostDisc = 0;
  let qualityBonus = 0;
  let intlReachBoost = 0;
  let marketingLift = 0;
  let forecastPrecision = 0;
  let streamOpexDisc = 0;
  let vaultCostDisc = 0;

  const sphere = n.techs.novux_sphere;
  if (sphere?.unlocked) {
    const fx = sphere.level >= 2 ? NOVUX_TECH_MAP.novux_sphere.nextGenEffects : NOVUX_TECH_MAP.novux_sphere.effects;
    shootCostDisc += fx.shootCostDisc;
    shootWeekCut += fx.shootWeekCut;
    qualityBonus += fx.qualityBonus;
  }
  if (n.techs.novux_render?.unlocked) {
    postCostDisc += 0.12;
    qualityBonus += 3;
  }
  if (n.techs.novux_audio?.unlocked) qualityBonus += 3;
  if (n.techs.novux_ai?.unlocked) {
    shootCostDisc += 0.1;
    shootWeekCut += 1;
    postCostDisc += 0.12;
  }
  if (n.techs.novux_capture?.unlocked && ["Action", "Sci-Fi", "Fantasy", "Superhero", "Animation"].includes(genre)) {
    qualityBonus += 4;
  }
  if (n.techs.novux_animate?.unlocked && ["Animation", "Family"].includes(genre)) {
    shootCostDisc += 0.22;
    qualityBonus += 5;
  }
  if (n.techs.novux_stream?.unlocked) streamOpexDisc += 0.25;
  if (n.techs.novux_pulse?.unlocked) {
    forecastPrecision += 0.35;
    marketingLift += 0.08;
  }
  if (n.techs.novux_lens?.unlocked) qualityBonus += 5;
  if (n.techs.novux_world?.unlocked && isFranchise) {
    shootCostDisc += 0.15;
    qualityBonus += 4;
  }
  if (n.techs.novux_crowd?.unlocked && ["Action", "War", "Fantasy", "Sci-Fi", "Superhero"].includes(genre)) {
    shootCostDisc += 0.06;
    qualityBonus += 3;
  }
  if (n.techs.novux_sync?.unlocked) intlReachBoost += 0.14;
  if (n.techs.novux_vault?.unlocked) vaultCostDisc += 0.6;

  return {
    shootCostDisc: Math.min(0.45, Math.round(shootCostDisc * 1000) / 1000),
    shootWeekCut: Math.min(4, shootWeekCut),
    postCostDisc: Math.min(0.4, Math.round(postCostDisc * 1000) / 1000),
    qualityBonus: Math.min(20, qualityBonus),
    intlReachBoost: Math.min(0.25, Math.round(intlReachBoost * 1000) / 1000),
    marketingLift: Math.min(0.15, Math.round(marketingLift * 1000) / 1000),
    forecastPrecision: Math.min(0.5, forecastPrecision),
    streamOpexDisc,
    vaultCostDisc,
  };
}

// Multi-Format Release Realistic Cannibalization Math:
// Combining Wide + NovuxVision + Novux VR yields realistic premium lift (+18% to +33%,
// e.g. $200M -> ~$245M-$265M), NEVER linear multiplication ($600M).
export function calculateMultiFormatLift(s, baseStrategy, formatsInput = [], genre = "") {
  const n = initNovux(s);
  const formats = [...new Set((formatsInput || []).filter((fmt) => PREMIUM_FORMATS.includes(fmt)))];
  const validFormats = formats.filter((fmt) => {
    if (fmt === "NovuxVision") return Boolean(n.techs.novux_vision?.unlocked);
    if (fmt === "Novux VR") return Boolean(n.techs.novux_vr?.unlocked);
    if (fmt === "Novux Immersion") return Boolean(n.techs.novux_immersion?.unlocked);
    return false;
  });

  if (!validFormats.length || baseStrategy === "Streaming") {
    return {
      multiplier: 1,
      formats: [],
      masteringCost: 0,
      breakdown: [],
    };
  }

  const spectacleGenres = ["Action", "Sci-Fi", "Superhero", "Fantasy", "Adventure", "Animation", "Horror"];
  const spectacleBonus = spectacleGenres.includes(genre) ? 0.025 : 0;
  const audioSynergy = n.techs.novux_audio?.unlocked ? 0.015 : 0;
  const sphereSynergy = n.techs.novux_sphere?.unlocked ? 0.015 : 0;

  // Individual gross incremental lifts before cannibalization overlap
  const rawLifts = validFormats.map((fmt) => {
    if (fmt === "NovuxVision") {
      return { format: fmt, raw: 0.16 + spectacleBonus + audioSynergy + sphereSynergy, cost: 450 };
    }
    if (fmt === "Novux VR") {
      return { format: fmt, raw: 0.11 + spectacleBonus * 0.5, cost: 280 };
    }
    // Novux Immersion
    return { format: fmt, raw: 0.13 + spectacleBonus * 0.7, cost: 600 };
  });

  // Sort strongest first, then apply realistic cannibalization decay (1.0, 0.62, 0.42)
  rawLifts.sort((a, b) => b.raw - a.raw);
  const overlapWeights = [1.0, 0.62, 0.42];
  let totalLift = 0;
  const breakdown = rawLifts.map((item, idx) => {
    const netLift = Math.round(item.raw * (overlapWeights[idx] ?? 0.3) * 1000) / 1000;
    totalLift += netLift;
    return { format: item.format, netLift, masteringCost: item.cost };
  });

  // Smooth diminishing-returns compression capped strictly at +36% (1.36x)
  const compressedLift = Math.min(0.36, Math.round((0.4 * Math.tanh(totalLift / 0.4)) * 1000) / 1000);
  const masteringCost = sum(breakdown, (b) => b.masteringCost);

  return {
    multiplier: Math.round((1 + compressedLift) * 1000) / 1000,
    formats: validFormats,
    masteringCost,
    breakdown,
  };
}

// Record a film released using Novux Sphere to organically build rival licensing credibility.
export function recordNovuxSphereProof(s, f) {
  const n = initNovux(s);
  if (!n.techs.novux_sphere?.unlocked) return;
  n.sphereProvenFilms += 1;
  const ww = (f.dom || 0) + (f.int || 0);
  const qualityGain = (f.quality || 60) >= 70 ? 18 : 10;
  const boGain = ww >= 100000 ? 16 : ww >= 30000 ? 10 : 5;
  n.sphereCredibility = clamp(n.sphereCredibility + qualityGain + boGain, 0, 100);
}

// Eligible rival studios can license unlocked Novux technologies / formats (e.g., Marvel licensing NovuxVision).
export function canLicenseTechToRivals(s, techId) {
  const n = initNovux(s);
  const spec = NOVUX_TECH_MAP[techId];
  if (!spec || !spec.licensable) return false;
  if (!n.techs[techId]?.unlocked) return false;
  // Novux Sphere does NOT pay out immediately on Week 1 — must be proven first!
  if (techId === "novux_sphere") {
    return n.sphereProvenFilms >= 1 && n.sphereCredibility >= 20 && (s.week || 0) >= 4;
  }
  return true;
}

export function licenseTechToRival(s, { techId, companyIndex = null, filmTitle = "", expectedGross = 250000 }, pay) {
  const n = initNovux(s);
  const spec = NOVUX_TECH_MAP[techId];
  check(spec && spec.licensable, "This Novux technology is not externally licensable");
  check(canLicenseTechToRivals(s, techId),
    techId === "novux_sphere"
      ? "Prove Novux Sphere on at least one released film before competing studios will license it"
      : "Unlock " + spec.name + " before licensing it to competing studios");

  const companies = s.companies || [];
  const targetIdx =
    companyIndex != null && companies[companyIndex]
      ? +companyIndex
      : companies.findIndex((c) => /Marvel/i.test(c.label)) >= 0
        ? companies.findIndex((c) => /Marvel/i.test(c.label))
        : 0;
  const partnerName = companies[targetIdx]?.label || "Competing Studio";
  const levelBoost = techId === "novux_sphere" && n.techs.novux_sphere.level >= 2 ? 1.5 : 1;
  const techLicBoost = departmentOperationalEffects(s).techLicenseBoost || 0;
  const upfrontFee = Math.round(spec.baseLicenseFee * levelBoost * (1 + techLicBoost));
  const royaltyFee = spec.royaltyRate
    ? Math.round(Math.max(0, expectedGross) * spec.royaltyRate)
    : 0;
  const totalFee = upfrontFee + royaltyFee;

  const deal = {
    id: n.nextLicenseId++,
    techId,
    techName: spec.name,
    partnerCompany: targetIdx,
    partnerName,
    filmTitle: filmTitle || partnerName + " Tentpole",
    week: s.week || 0,
    upfrontFee,
    royaltyFee,
    totalFee,
  };
  n.licenses.push(deal);
  n.totalLicensingRevenue += totalFee;
  pay(s, null, "Novux licensing · " + spec.name + " (" + partnerName + ")", totalFee);
  news(
    s,
    partnerName +
      " licensed " +
      spec.name +
      " for " +
      deal.filmTitle +
      " (+" +
      Math.round(totalFee / 1000 * 10) / 10 +
      "M)",
  );
  return deal;
}

export function novuxWeek(s, pay) {
  const n = initNovux(s);

  // 1. Advance active R&D tracks
  for (const t of NOVUX_TECHS) {
    const entry = n.techs[t.id];
    if (!entry?.researching) continue;
    const rdSpeed = 1 + (departmentOperationalEffects(s).rdSpeedBoost || 0);
    entry.progressCarry = (entry.progressCarry || 0) + rdSpeed;
    const step = Math.floor(entry.progressCarry);
    entry.progressCarry -= step;
    entry.weeksLeft = Math.max(0, (entry.weeksLeft || 1) - Math.max(1, step));
    if (entry.weeksLeft === 0) {
      entry.researching = false;
      entry.unlocked = true;
      entry.level = t.id === "novux_sphere" ? 2 : 1;
      entry.unlockedWeek = s.week;
      news(
        s,
        "Novux R&D breakthrough: " +
          t.name +
          (t.id === "novux_sphere" ? " Next-Gen" : "") +
          " unlocked!",
      );
    }
  }

  // 2. Organic rival studio tech & format licensing (NEVER fires on Week 1 for unproven Novux Sphere)
  const licensableUnlocked = NOVUX_TECHS.filter((t) => canLicenseTechToRivals(s, t.id));
  if (!licensableUnlocked.length) return;

  // Check if any rival tentpole is releasing this week for format licensing (NovuxVision / Novux VR / Immersion)
  const formatTechs = licensableUnlocked.filter((t) => t.isFormat);
  if (formatTechs.length && Array.isArray(s.competition)) {
    const rivalOpeners = s.competition.filter(
      (rf) => rf.release === s.week && (rf.dom + rf.int >= 120000 || (rf.power || 0) >= 5000),
    );
    for (const [idx, rf] of rivalOpeners.slice(0, 2).entries()) {
      if (novuxRoll(s, 10 + idx, 100) < 45) {
        const chosen = formatTechs[novuxRoll(s, 20 + idx, formatTechs.length)];
        const expectedGross = Math.max(120000, (rf.dom || 0) + (rf.int || 0) || (rf.power || 5000) * 18);
        licenseTechToRival(
          s,
          {
            techId: chosen.id,
            companyIndex: rf.company,
            filmTitle: rf.title,
            expectedGross,
          },
          pay,
        );
      }
    }
  }

  // Periodic production tech licensing (Novux Sphere once proven, Render, Audio, AI, etc.)
  const prodTechs = licensableUnlocked.filter((t) => !t.isFormat);
  if (prodTechs.length && s.week > 0 && s.week % 10 === 0) {
    const chosen = prodTechs[novuxRoll(s, 30, prodTechs.length)];
    const credibilityChance = chosen.id === "novux_sphere" ? Math.min(75, n.sphereCredibility) : 45;
    if (novuxRoll(s, 31, 100) < credibilityChance && (s.companies || []).length) {
      const idx = novuxRoll(s, 32, s.companies.length);
      licenseTechToRival(
        s,
        {
          techId: chosen.id,
          companyIndex: idx,
          filmTitle: s.companies[idx].label + " Studio Slate",
          expectedGross: 0,
        },
        pay,
      );
    }
  }
}

// ---- Film Re-Releases ----

export function quoteReRelease(s, f, { edition = "Standard", marketing = 400, formats = [] } = {}) {
  check(f && f.company == null, "Select one of your studio's library films");
  check(f.stage === "Library" && !f.writtenOff, "Only released library films can be re-released");
  const ageWeeks = Math.max(0, (s.week || 0) - (f.actualRelease ?? f.release ?? 0));
  const edSpec = RERELEASE_EDITIONS.find((e) => e.id === edition) || RERELEASE_EDITIONS[0];
  if (edSpec.requiresTech) {
    check(isTechUnlocked(s, edSpec.requiresTech), "Unlock " + NOVUX_TECH_MAP[edSpec.requiresTech].name + " first");
  }

  const hasRestore = isTechUnlocked(s, "novux_restore");
  const mkt = Math.max(0, Math.round(Number(marketing) || 0));
  const multi = calculateMultiFormatLift(s, "Wide", formats, f.genre);

  const masteringRaw = edSpec.masteringCost + multi.masteringCost;
  const masteringCost = hasRestore ? Math.round(masteringRaw * 0.6) : masteringRaw;
  const totalCost = masteringCost + mkt;

  const originalGross = Math.max(5000, (f.dom || 0) + (f.int || 0));
  const ageYears = ageWeeks / 52;
  // Nostalgia curve peaks around 5-25 year anniversaries, with modest near-term encore value
  const nostalgiaFactor =
    ageYears >= 10
      ? 1.28
      : ageYears >= 5
        ? 1.15
        : ageYears >= 1
          ? 0.92
          : 0.72;
  const prestigeFactor =
    0.75 +
    clamp((f.audienceScore ?? f.quality ?? 65), 20, 100) / 160 +
    Math.min(0.25, (f.honors || 0) * 0.08);
  const mktFactor = 0.7 + Math.min(0.65, Math.sqrt(mkt) / 55);
  const restoreFactor = hasRestore ? 1.25 : 1.0;

  // Base re-release captures ~5% to ~16% of original gross, boosted by edition, Restore, and multi-format
  const projectedTotal = Math.round(
    originalGross *
      0.068 *
      nostalgiaFactor *
      prestigeFactor *
      edSpec.lift *
      mktFactor *
      restoreFactor *
      multi.multiplier,
  );

  return {
    edition: edSpec.id,
    editionLabel: edSpec.label,
    ageWeeks,
    marketing: mkt,
    masteringCost,
    totalCost,
    hasRestore,
    multiFormat: multi,
    projectedTotal,
    projectedDom: Math.round(projectedTotal * 0.48),
    projectedInt: projectedTotal - Math.round(projectedTotal * 0.48),
  };
}

// ---- Multi-week theatrical re-release runs ----

const RERELEASE_MAX_WEEKS = 8;
const RERELEASE_MIN_WEEKS = 3;

export function isActiveReRelease(f) {
  return Boolean(f && f.activeReRelease != null && Array.isArray(f.reReleases) && f.reReleases[f.activeReRelease]);
}

export function activeReRelease(f) {
  return isActiveReRelease(f) ? f.reReleases[f.activeReRelease] : null;
}

// Re-release week currently playing in theaters this game week (active or just closed this week).
export function reReleaseChartWeek(f, week) {
  for (const [i, rr] of (f?.reReleases || []).entries()) {
    if (!Array.isArray(rr.weekly)) continue;
    const idx = rr.weekly.findIndex((w) => w.week === week);
    if (idx >= 0) return { rr, index: i, entry: rr.weekly[idx], weekNo: idx + 1 };
  }
  return null;
}

export function reReleaseLabel(f, rr, index) {
  const ed = RERELEASE_EDITIONS.find((e) => e.id === rr.edition);
  return "Re-Release #" + (index + 1) + " · " + (ed?.label || rr.edition || "Theatrical Re-Release");
}

// Preserve the original theatrical run before the first re-release touches lifetime gross.
export function snapshotOriginalRun(f) {
  if (f.originalRun) return f.originalRun;
  const prior = f.reReleases || [];
  const rrDom = prior.reduce((n, r) => n + (r.dom || 0), 0);
  const rrInt = prior.reduce((n, r) => n + (r.int || 0), 0);
  const dom = Math.max(0, (f.dom || 0) - rrDom);
  const int = Math.max(0, (f.int || 0) - rrInt);
  f.originalRun = {
    release: f.release,
    actualRelease: f.actualRelease ?? f.release,
    opening: f.weekly?.[0]?.total || 0,
    openingWeekend: f.openingWeekend ?? f.weekly?.[0]?.total ?? 0,
    weeks: (f.weekly || []).length,
    dom,
    int,
    gross: dom + int,
    critics: f.critics ?? null,
    audienceScore: f.audienceScore ?? null,
    honors: f.honors || 0,
    nods: f.nods || 0,
    entered: Boolean(f.entered),
  };
  return f.originalRun;
}

function planReReleaseRun(f, q, total) {
  const audience = f.audienceScore ?? f.quality ?? 65;
  let weeks = RERELEASE_MIN_WEEKS;
  if (["Anniversary", "Director's Cut", "NovuxVision Remaster"].includes(q.edition)) weeks++;
  if (q.edition === "NovuxVision Remaster" || q.edition === "Director's Cut") weeks++;
  if (audience >= 78) weeks++;
  if ((q.multiFormat?.formats || []).length) weeks++;
  if (q.hasRestore) weeks++;
  weeks = Math.max(RERELEASE_MIN_WEEKS, Math.min(RERELEASE_MAX_WEEKS, weeks));
  // Re-releases are front-loaded: strong opening, steeper drops than a new release, longer legs for loved films.
  const legs = Math.min(0.74, 0.46 + audience / 400);
  const weights = Array.from({ length: weeks }, (_, i) => legs ** i);
  const wsum = weights.reduce((a, b) => a + b, 0);
  const plan = weights.map((w) => Math.max(1, Math.round((total * w) / wsum)));
  plan[0] += total - plan.reduce((a, b) => a + b, 0);
  return plan;
}

function reReleaseRental(s, f, n) {
  const share = 0.45 + (departmentOperationalEffects(s).theatricalRentalLift || 0);
  const amount = Math.round(n * share);
  const frac = f?.coProduction ? (f.coProduction.revenueSplitPct ?? 50) / 100 : 1;
  return Math.round(amount * frac);
}

function recordReReleaseWeek(s, f, rr, pay) {
  const i = rr.weekly.length;
  const n = Math.max(0, rr.plan[i] || 0);
  const dom = Math.round(n * 0.48);
  const prev = rr.weekly.at(-1)?.total;
  const rental = reReleaseRental(s, f, n);
  rr.weekly.push({ week: s.week, dom, int: n - dom, total: n, change: prev ? Math.round((n / prev - 1) * 100) : 0, rental });
  rr.dom += dom;
  rr.int += n - dom;
  rr.total += n;
  rr.rental += rental;
  rr.weeks = rr.weekly.length;
  if (i === 0) rr.opening = n;
  f.dom = (f.dom || 0) + dom;
  f.int = (f.int || 0) + n - dom;
  if (rental) pay(s, f, "Re-release theatrical rentals", rental);
  if (i === 0)
    news(s, f.title + " (" + rr.editionLabel + " re-release) opens to " + "$".concat((n / 1000).toFixed(1), "M worldwide"));
}

function closeReRelease(s, f, rr) {
  rr.status = "completed";
  rr.active = false;
  rr.endWeek = s.week;
  rr.weeks = rr.weekly.length;
  delete rr.plan;
  f.activeReRelease = null;
  f.stage = "Library";
  settlePresidentReReleaseBackend(s, f, rr);
  f.history?.push?.(
    "Re-release closed · " + rr.editionLabel + " · " + rr.weeks + " weeks · $" + (rr.total / 1000).toFixed(1) + "M worldwide",
  );
  news(
    s,
    f.title +
      " (" +
      rr.editionLabel +
      " re-release) closes after " +
      rr.weeks +
      " weeks with $" +
      (rr.total / 1000).toFixed(1) +
      "M worldwide · lifetime $" +
      (((f.dom || 0) + (f.int || 0)) / 1000).toFixed(1) +
      "M. Back in the library.",
  );
}

// Called from the weekly tick for a film that is back in theaters on a re-release.
export function tickReRelease(s, f, pay) {
  const rr = activeReRelease(f);
  if (!rr) {
    f.activeReRelease = null;
    f.stage = "Library";
    return false;
  }
  if (!Array.isArray(rr.plan)) rr.plan = [rr.projectedTotal || 200];
  if (rr.weekly.length < rr.plan.length) recordReReleaseWeek(s, f, rr, pay);
  if (rr.weekly.length >= rr.plan.length) {
    closeReRelease(s, f, rr);
    return true;
  }
  return false;
}

export function launchReRelease(s, f, opts, pay, availableCash) {
  const q = quoteReRelease(s, f, opts);
  check(!isActiveReRelease(f), "This film is already back in theaters");
  const lastReRelease = (f.reReleases || []).at(-1);
  if (lastReRelease) {
    const lastEnd = lastReRelease.endWeek ?? lastReRelease.week ?? 0;
    check((s.week || 0) - lastEnd >= 26, "Wait at least 26 weeks between theatrical re-releases");
  }
  if (!s.rules?.unlimited) {
    check(q.totalCost <= availableCash, "Insufficient available cash for re-release");
  } else if (q.totalCost > availableCash) {
    pay(s, null, "Sandbox capital", q.totalCost - availableCash);
  }

  pay(s, f, "Re-release · " + q.editionLabel, -q.totalCost);
  snapshotOriginalRun(f);

  // Realized run gross with small deterministic variance, spread over a multi-week theatrical run
  const variance = 0.9 + (novuxRoll(s, 40 + (f.id || 0), 23) / 100);
  const total = Math.max(200, Math.round(q.projectedTotal * variance));
  const plan = planReReleaseRun(f, q, total);

  if (!Array.isArray(f.reReleases)) f.reReleases = [];
  const rec = {
    week: s.week || 0,
    startWeek: s.week || 0,
    endWeek: null,
    year: (s.year || 2026) + Math.floor((s.week || 0) / 52),
    edition: q.edition,
    editionLabel: q.editionLabel,
    formats: q.multiFormat.formats,
    marketing: q.marketing,
    masteringCost: q.masteringCost,
    totalCost: q.totalCost,
    hasRestore: q.hasRestore,
    projectedTotal: total,
    plannedWeeks: plan.length,
    plan,
    weekly: [],
    weeks: 0,
    opening: 0,
    dom: 0,
    int: 0,
    total: 0,
    rental: 0,
    status: "active",
    active: true,
  };
  f.reReleases.push(rec);
  f.activeReRelease = f.reReleases.length - 1;
  f.stage = "In theaters";

  // Opening week plays immediately on launch, like a normal release opening.
  recordReReleaseWeek(s, f, rec, pay);

  // Refresh franchise momentum on primary & participating brands
  for (const bid of f.brands || []) {
    const b = s.brands?.[bid];
    if (!b) continue;
    b.fatigue = Math.max(0, (b.fatigue || 0) - 10);
    b.recognition = clamp((b.recognition || 0) + 4);
    b.confidence = clamp((b.confidence || 50) + 5);
  }

  news(
    s,
    f.title +
      " returns to theaters · " +
      q.editionLabel +
      " re-release · planned " +
      plan.length +
      "-week run. Original release " +
      "lifetime $" +
      ((f.originalRun.gross || 0) / 1000).toFixed(1) +
      "M.",
  );
  return rec;
}

export function novuxAction(s, f, a, d, pay, availableCash) {
  switch (a) {
    case "startNovuxResearch":
      startResearch(s, d.techId || d.id, pay, availableCash);
      return true;
    case "licenseNovuxToRival":
      licenseTechToRival(
        s,
        {
          techId: d.techId,
          companyIndex: d.companyIndex != null && d.companyIndex !== "" ? +d.companyIndex : null,
          filmTitle: d.filmTitle || "",
          expectedGross: Number(d.expectedGross) || 250000,
        },
        pay,
      );
      return true;
    case "reReleaseFilm": {
      check(f, "Select a library film to re-release");
      const formats = PREMIUM_FORMATS.filter((fmt, i) => d["fmt_" + i] || (Array.isArray(d.formats) && d.formats.includes(fmt)));
      launchReRelease(
        s,
        f,
        {
          edition: d.edition || "Standard",
          marketing: Number(d.marketing) || 400,
          formats,
        },
        pay,
        availableCash,
      );
      return true;
    }
    default:
      return false;
  }
}
