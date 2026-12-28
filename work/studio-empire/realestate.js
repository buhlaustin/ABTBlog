import { studioDisplayNameAt } from "./history.js";
import { check, clamp, news, sum } from "./world.js";

export const REAL_ESTATE_CATALOG = {
  studio_lot: {
    type: "studio_lot",
    name: "Studio Lot",
    category: "filming",
    buyCost: 45000,
    buildCost: 34000,
    buildWeeks: 36,
    leaseWeekly: 180,
    upkeepWeekly: 95,
    filmingSlots: 2,
    postSlots: 1,
    qualityBonus: 3,
    speedBonus: 0.06,
    costDiscount: 0.04,
    intlBoost: 0,
    rentalRateWeekly: 240,
    description: "Full backlot campus adding +2 filming slots, +1 post slot, and studio prestige.",
  },
  soundstage: {
    type: "soundstage",
    name: "Soundstage Complex",
    category: "filming",
    buyCost: 14000,
    buildCost: 10500,
    buildWeeks: 18,
    leaseWeekly: 65,
    upkeepWeekly: 35,
    filmingSlots: 1,
    postSlots: 0,
    qualityBonus: 2,
    speedBonus: 0.05,
    costDiscount: 0.02,
    intlBoost: 0,
    rentalRateWeekly: 120,
    description: "Acoustic production stages: +1 filming slot, faster shoots, and rentable excess space.",
  },
  virtual_production: {
    type: "virtual_production",
    name: "Virtual Production Facility",
    category: "virtual",
    buyCost: 32000,
    buildCost: 24000,
    buildWeeks: 26,
    leaseWeekly: 145,
    upkeepWeekly: 75,
    filmingSlots: 1,
    postSlots: 0,
    qualityBonus: 5,
    speedBonus: 0.1,
    costDiscount: 0.08,
    intlBoost: 0,
    genres: ["Action", "Sci-Fi", "Fantasy", "Superhero", "Animation", "Adventure", "Thriller", "Horror", "Disaster"],
    rentalRateWeekly: 210,
    description: "LED volume & volumetric stages: -8% shoot cost, +5 craft for VFX/genre shoots, strong strike/shutdown resilience.",
  },
  mocap_facility: {
    type: "mocap_facility",
    name: "Motion Capture Facility",
    category: "filming",
    buyCost: 16000,
    buildCost: 12000,
    buildWeeks: 20,
    leaseWeekly: 70,
    upkeepWeekly: 38,
    filmingSlots: 1,
    postSlots: 0,
    qualityBonus: 4,
    speedBonus: 0.04,
    costDiscount: 0.03,
    intlBoost: 0,
    rentalRateWeekly: 130,
    genres: ["Action", "Sci-Fi", "Fantasy", "Superhero", "Animation"],
    description: "Performance-capture volume boosting Action, Sci-Fi, Fantasy, Superhero & Animation craft.",
  },
  animation_studio: {
    type: "animation_studio",
    name: "Animation Studio",
    category: "filming",
    buyCost: 24000,
    buildCost: 18000,
    buildWeeks: 24,
    leaseWeekly: 105,
    upkeepWeekly: 55,
    filmingSlots: 1,
    postSlots: 1,
    qualityBonus: 5,
    speedBonus: 0.08,
    costDiscount: 0.07,
    intlBoost: 0,
    genres: ["Animation", "Family"],
    description: "Dedicated animation pipeline lowering animation costs and adding +1 filming & +1 post slot.",
  },
  vfx_facility: {
    type: "vfx_facility",
    name: "Visual Effects Facility",
    category: "post",
    buyCost: 20000,
    buildCost: 15000,
    buildWeeks: 20,
    leaseWeekly: 90,
    upkeepWeekly: 48,
    filmingSlots: 0,
    postSlots: 1,
    qualityBonus: 5,
    speedBonus: 0.06,
    costDiscount: 0.05,
    intlBoost: 0,
    genres: ["Action", "Sci-Fi", "Fantasy", "Superhero", "Disaster", "Animation", "Adventure", "War", "Historical Epic"],
    rentalRateWeekly: 160,
    description: "In-house VFX render farm & artists: +1 post slot, +5 visual quality on effects-heavy shoots, lower VFX spend.",
  },
  recording_studio: {
    type: "recording_studio",
    name: "Recording & Scoring Studio",
    category: "post",
    buyCost: 9500,
    buildCost: 7200,
    buildWeeks: 14,
    leaseWeekly: 42,
    upkeepWeekly: 22,
    filmingSlots: 0,
    postSlots: 1,
    qualityBonus: 3,
    speedBonus: 0.03,
    costDiscount: 0.02,
    intlBoost: 0,
    rentalRateWeekly: 85,
    genres: ["Musical", "Drama", "Fantasy", "Biopic"],
    description: "Orchestral scoring & Dolby mix stage adding +1 post slot and audio prestige.",
  },
  post_facility: {
    type: "post_facility",
    name: "Editing & Post-Production Facility",
    category: "post",
    buyCost: 12000,
    buildCost: 9000,
    buildWeeks: 16,
    leaseWeekly: 55,
    upkeepWeekly: 28,
    filmingSlots: 0,
    postSlots: 2,
    qualityBonus: 3,
    speedBonus: 0.08,
    costDiscount: 0.03,
    intlBoost: 0,
    rentalRateWeekly: 110,
    description: "Editorial suites & DI color grading: +2 post-production capacity and faster turnaround.",
  },
  indie_micro_stage: {
    type: "indie_micro_stage",
    name: "Indie Micro-Stage / Warehouse Lot",
    category: "filming",
    buyCost: 3200,
    buildCost: 2400,
    buildWeeks: 8,
    leaseWeekly: 18,
    upkeepWeekly: 9,
    filmingSlots: 1,
    postSlots: 0,
    qualityBonus: 1,
    speedBonus: 0.02,
    costDiscount: 0.02,
    intlBoost: 0,
    rentalRateWeekly: 30,
    description: "Affordable converted warehouse stage for indie productions: +1 filming slot without a major soundstage investment.",
  },
  practical_effects_workshop: {
    type: "practical_effects_workshop",
    name: "Practical Effects & Prop Workshop",
    category: "filming",
    buyCost: 6500,
    buildCost: 4900,
    buildWeeks: 12,
    leaseWeekly: 30,
    upkeepWeekly: 16,
    filmingSlots: 0,
    postSlots: 0,
    qualityBonus: 3,
    speedBonus: 0.03,
    costDiscount: 0.03,
    intlBoost: 0,
    genres: ["Horror", "Sci-Fi", "Fantasy", "Action"],
    rentalRateWeekly: 55,
    description: "In-house prosthetics, miniatures and props: stronger practical craft and lower effects spend.",
  },
  foley_atmos_stage: {
    type: "foley_atmos_stage",
    name: "Foley & Dolby Atmos Mixing Stage",
    category: "post",
    buyCost: 7800,
    buildCost: 5900,
    buildWeeks: 12,
    leaseWeekly: 34,
    upkeepWeekly: 18,
    filmingSlots: 0,
    postSlots: 1,
    qualityBonus: 3,
    speedBonus: 0.03,
    costDiscount: 0.02,
    intlBoost: 0,
    rentalRateWeekly: 60,
    description: "Foley pits and immersive Atmos mixing: +1 post slot and richer sound craft.",
  },
  color_di_suite: {
    type: "color_di_suite",
    name: "Color Grading & DI Suite",
    category: "post",
    buyCost: 5400,
    buildCost: 4100,
    buildWeeks: 10,
    leaseWeekly: 26,
    upkeepWeekly: 13,
    filmingSlots: 0,
    postSlots: 1,
    qualityBonus: 3,
    speedBonus: 0.05,
    costDiscount: 0.02,
    intlBoost: 0,
    rentalRateWeekly: 48,
    description: "Digital intermediate color finishing: +1 post slot and faster, more polished finals.",
  },
  stunt_action_complex: {
    type: "stunt_action_complex",
    name: "Stunt & Action Training Complex",
    category: "filming",
    buyCost: 11000,
    buildCost: 8300,
    buildWeeks: 16,
    leaseWeekly: 50,
    upkeepWeekly: 27,
    filmingSlots: 1,
    postSlots: 0,
    qualityBonus: 4,
    speedBonus: 0.04,
    costDiscount: 0.03,
    intlBoost: 0,
    genres: ["Action", "Superhero", "War", "Western"],
    rentalRateWeekly: 95,
    description: "Stunt rigging, fight rehearsal and vehicle work: +1 filming slot and stronger action craft.",
  },
  backlot_ranch: {
    type: "backlot_ranch",
    name: "Exterior Backlot Ranch",
    category: "filming",
    buyCost: 18000,
    buildCost: 13500,
    buildWeeks: 22,
    leaseWeekly: 75,
    upkeepWeekly: 40,
    filmingSlots: 1,
    postSlots: 0,
    qualityBonus: 2,
    speedBonus: 0.05,
    costDiscount: 0.05,
    intlBoost: 0,
    genres: ["Western", "War", "Historical Epic", "Drama"],
    rentalRateWeekly: 140,
    description: "Open-air streets, towns and landscapes for exterior shooting: +1 filming slot and lower location costs.",
  },
  water_tank_stage: {
    type: "water_tank_stage",
    name: "Underwater & Specialty Tank Stage",
    category: "filming",
    buyCost: 15000,
    buildCost: 11300,
    buildWeeks: 20,
    leaseWeekly: 66,
    upkeepWeekly: 36,
    filmingSlots: 1,
    postSlots: 0,
    qualityBonus: 4,
    speedBonus: 0.03,
    costDiscount: 0.03,
    intlBoost: 0,
    genres: ["Action", "Sci-Fi", "Fantasy"],
    rentalRateWeekly: 125,
    description: "Deep water tanks and specialty rigs for aquatic and large-scale set pieces: +1 filming slot.",
  },
  screening_theater: {
    type: "screening_theater",
    name: "Screening & Premiere Theater",
    category: "post",
    buyCost: 4200,
    buildCost: 3200,
    buildWeeks: 10,
    leaseWeekly: 20,
    upkeepWeekly: 10,
    filmingSlots: 0,
    postSlots: 1,
    qualityBonus: 2,
    speedBonus: 0.02,
    costDiscount: 0.01,
    intlBoost: 0,
    rentalRateWeekly: 40,
    description: "Private screening rooms for cuts, test audiences and Corporate Life internal screenings (-65% venue cost): +1 post slot.",
  },
  intl_campus: {
    type: "intl_campus",
    name: "International Production Campus",
    category: "international",
    buyCost: 38000,
    buildCost: 29000,
    buildWeeks: 32,
    leaseWeekly: 160,
    upkeepWeekly: 82,
    filmingSlots: 2,
    postSlots: 1,
    qualityBonus: 3,
    speedBonus: 0.05,
    costDiscount: 0.05,
    intlBoost: 0.1,
    rentalRateWeekly: 200,
    description: "Overseas production hub (UK/EU/APAC): +2 filming slots, +1 post slot, +10% international box office.",
  },
};

export const REAL_ESTATE_TYPES = Object.keys(REAL_ESTATE_CATALOG);
export const MAX_ASSET_TIER = 5;
export const REAL_ESTATE_QTY_MIN = 1;
export const REAL_ESTATE_QTY_MAX = 25;
export const REAL_ESTATE_QTY_PRESETS = [1, 2, 3, 5];

/** Clamp a bulk buy/build/lease quantity to a safe integer range. */
export function normalizeRealEstateQty(raw) {
  const n = Math.trunc(Number(raw));
  if (!Number.isFinite(n) || n < REAL_ESTATE_QTY_MIN) return REAL_ESTATE_QTY_MIN;
  return Math.min(REAL_ESTATE_QTY_MAX, n);
}

// Explicit anti-stacking caps on combined project-scoped facility modifiers.
export const FACILITY_MODIFIER_CAPS = {
  qualityBonus: 12,
  speedBonus: 0.25,
  costDiscount: 0.22,
  intlBoost: 0.18,
  maxShootWeekReduction: 3,
  maxPostWeekReduction: 2,
};

export const RIVAL_LEASE_MIN_WEEKS = 4;
export const RIVAL_LEASE_MAX_WEEKS = 12;

export function assetFilmingSlots(asset) {
  if (!asset || asset.status !== "Operational") return 0;
  if (typeof asset.filmingSlotsOverride === "number") return Math.max(0, asset.filmingSlotsOverride);
  const spec = REAL_ESTATE_CATALOG[asset.type];
  if (!spec) return 0;
  if (spec.filmingSlots <= 0) return 0;
  const t = Math.max(1, asset.tier || 1);
  return spec.filmingSlots + Math.floor((t - 1) / 2);
}

export function assetPostSlots(asset) {
  if (!asset || asset.status !== "Operational") return 0;
  if (typeof asset.postSlotsOverride === "number") return Math.max(0, asset.postSlotsOverride);
  const spec = REAL_ESTATE_CATALOG[asset.type];
  if (!spec) return 0;
  if (spec.postSlots <= 0) return 0;
  const t = Math.max(1, asset.tier || 1);
  return spec.postSlots + Math.floor((t - 1) / 2);
}

export function initRealEstate(s) {
  if (!s.realEstate) {
    s.realEstate = {
      nextId: 1,
      nextLeaseId: 1,
      assets: [],
      leaseExcessEnabled: false,
      totalRentalIncome: 0,
      weeklyRentalLast: 0,
      activeRivalLeases: [],
      lastDemand: null,
    };
  }
  const re = s.realEstate;
  if (typeof re.nextId !== "number") re.nextId = 1;
  if (typeof re.nextLeaseId !== "number") re.nextLeaseId = 1;
  if (!Array.isArray(re.assets)) re.assets = [];
  if (typeof re.leaseExcessEnabled !== "boolean") re.leaseExcessEnabled = false;
  if (typeof re.totalRentalIncome !== "number") re.totalRentalIncome = 0;
  if (typeof re.weeklyRentalLast !== "number") re.weeklyRentalLast = 0;
  if (!Array.isArray(re.activeRivalLeases)) re.activeRivalLeases = [];
  // Normalize legacy rival lease entries that lacked timed fields
  for (const lease of re.activeRivalLeases) {
    if (typeof lease.id !== "number") lease.id = re.nextLeaseId++;
    if (!lease.slotType) lease.slotType = "filming";
    if (typeof lease.termWeeks !== "number") lease.termWeeks = 6;
    if (typeof lease.startWeek !== "number") lease.startWeek = s.week || 0;
    if (typeof lease.expiryWeek !== "number") lease.expiryWeek = lease.startWeek + lease.termWeeks;
    if (typeof lease.weeksRemaining !== "number") {
      lease.weeksRemaining = Math.max(0, lease.expiryWeek - (s.week || 0));
    }
  }
  return re;
}

export function reservedRivalFilmingSlots(s) {
  const re = initRealEstate(s);
  return sum(
    re.activeRivalLeases.filter((l) => (l.slotType || "filming") === "filming" && (l.weeksRemaining ?? 1) > 0),
    (l) => Math.max(0, l.slots || 0),
  );
}

export function reservedRivalPostSlots(s) {
  const re = initRealEstate(s);
  return sum(
    re.activeRivalLeases.filter((l) => l.slotType === "post" && (l.weeksRemaining ?? 1) > 0),
    (l) => Math.max(0, l.slots || 0),
  );
}

export function totalOwnedFilmingSlots(s) {
  const re = initRealEstate(s);
  return sum(
    re.assets.filter((a) => a.status === "Operational" && a.ownership === "Owned"),
    (a) => assetFilmingSlots(a),
  );
}

export function totalOwnedPostSlots(s) {
  const re = initRealEstate(s);
  return sum(
    re.assets.filter((a) => a.status === "Operational" && a.ownership === "Owned"),
    (a) => assetPostSlots(a),
  );
}

export function assetBookValue(asset) {
  if (!asset || asset.ownership !== "Owned") return 0;
  if (typeof asset.bookValueOverride === "number") return Math.max(0, Math.round(asset.bookValueOverride));
  const spec = REAL_ESTATE_CATALOG[asset.type];
  if (!spec) return 0;
  const tierMult = 1 + (Math.max(1, asset.tier || 1) - 1) * 0.45;
  const base = Math.round(spec.buyCost * 0.85 * tierMult);
  if (asset.status === "Constructing") {
    const pct = asset.buildTotal
      ? clamp(1 - (asset.buildLeft || 0) / asset.buildTotal, 0.25, 0.95)
      : 0.5;
    return Math.round(base * pct);
  }
  return base;
}

export function realEstateBookValue(s) {
  const re = initRealEstate(s);
  return sum(re.assets, (a) => assetBookValue(a));
}

export function assetWeeklyUpkeep(asset) {
  if (!asset) return 0;
  if (typeof asset.upkeepOverride === "number") return Math.max(0, Math.round(asset.upkeepOverride));
  const spec = REAL_ESTATE_CATALOG[asset.type];
  if (!spec) return 0;
  if (asset.ownership === "Leased") {
    return Math.round(spec.leaseWeekly * (1 + ((asset.tier || 1) - 1) * 0.25));
  }
  if (asset.status === "Constructing") return Math.round(spec.upkeepWeekly * 0.35);
  return Math.round(spec.upkeepWeekly * (1 + ((asset.tier || 1) - 1) * 0.3));
}

export function realEstateWeeklyUpkeep(s) {
  const re = initRealEstate(s);
  return sum(re.assets, (a) => assetWeeklyUpkeep(a));
}

// Determine whether a facility asset applies its project-scoped benefit to a given project.
function facilityAppliesToProject(spec, asset, project) {
  const genre = project?.genre || null;
  const phase = project?.phase || "all"; // "filming" | "post" | "release" | "all"
  const cat = spec.category || "filming";

  // Phase gating when explicitly requested
  if (phase === "filming" && cat === "post") return false;
  if (phase === "post" && cat === "filming") return false;

  // Genre-specific facilities only apply to matching genres (when a genre is known)
  if (Array.isArray(spec.genres) && spec.genres.length > 0 && genre) {
    if (spec.type === "virtual_production" && project?.usesVirtualProduction) return true;
    return spec.genres.includes(genre);
  }

  // International campus intlBoost only applies when international context is relevant
  if (phase === "release" && cat !== "international") return false;

  return true;
}

// Project-scoped, facility-specific modifiers with per-type anti-stacking and hard global caps.
// Owning 15 soundstages grants 15 filming slots, NOT 15x quality/speed/cost discounts.
export function projectFacilityModifiers(s, project = {}) {
  const re = initRealEstate(s);
  const ops = re.assets.filter((a) => a.status === "Operational");
  let filmingSlots = 0;
  let postSlots = 0;

  // Group operational assets by facility type for per-type anti-stacking
  const byType = new Map();
  for (const a of ops) {
    const spec = REAL_ESTATE_CATALOG[a.type];
    if (!spec) continue;
    filmingSlots += assetFilmingSlots(a);
    postSlots += assetPostSlots(a);
    if (!byType.has(a.type)) byType.set(a.type, []);
    byType.get(a.type).push(a);
  }

  let qualityBonus = 0;
  let speedBonus = 0;
  let costDiscount = 0;
  let intlBoost = 0;
  const appliedTypes = [];

  for (const [type, list] of byType.entries()) {
    const spec = REAL_ESTATE_CATALOG[type];
    if (!spec) continue;
    // Sort highest tier first so best facility of this type anchors the benefit
    const sorted = [...list].sort((a, b) => (b.tier || 1) - (a.tier || 1));
    const best = sorted[0];
    if (!facilityAppliesToProject(spec, best, project)) continue;

    // Best instance gives 100%; at most one secondary instance of the same type adds +20% synergy;
    // 3rd+ instances of the same type add 0% modifier stacking (they still add full slot capacity).
    const t = Math.max(1, best.tier || 1);
    const tierScale = 1 + (t - 1) * 0.25;
    const secondSynergy = sorted.length >= 2 ? 1.2 : 1.0;

    // Legacy virtual-stage upgrade path (tier 1..3) carries explicit VP discount tiers
    let typeCostDiscount = (best.migratedFromLegacy === "soundstages" || best.migratedFromLegacy === "postFacilities") ? 0 : spec.costDiscount * tierScale * secondSynergy;
    let typeQuality = spec.qualityBonus * tierScale * secondSynergy;
    let typeSpeed = spec.speedBonus * tierScale * secondSynergy;
    if (type === "virtual_production" && best.virtualStageTier) {
      const vt = best.virtualStageTier;
      typeCostDiscount = Math.max(typeCostDiscount, vt === 3 ? 0.22 : vt === 2 ? 0.15 : 0.08);
      typeQuality = Math.max(typeQuality, vt === 3 ? 10 : vt === 2 ? 6 : 3);
      typeSpeed = Math.max(typeSpeed, vt === 3 ? 0.24 : vt === 2 ? 0.16 : 0.08);
    }

    qualityBonus += typeQuality;
    speedBonus += typeSpeed;
    costDiscount += typeCostDiscount;
    intlBoost += (spec.intlBoost || 0) * tierScale * secondSynergy;
    appliedTypes.push(type);
  }

  return {
    filmingSlots,
    postSlots,
    availableFilmingSlots: Math.max(0, filmingSlots - reservedRivalFilmingSlots(s)),
    availablePostSlots: Math.max(0, postSlots - reservedRivalPostSlots(s)),
    qualityBonus: Math.min(FACILITY_MODIFIER_CAPS.qualityBonus, Math.round(qualityBonus * 10) / 10),
    speedBonus: Math.min(FACILITY_MODIFIER_CAPS.speedBonus, Math.round(speedBonus * 1000) / 1000),
    costDiscount: Math.min(FACILITY_MODIFIER_CAPS.costDiscount, Math.round(costDiscount * 1000) / 1000),
    intlBoost: Math.min(FACILITY_MODIFIER_CAPS.intlBoost, Math.round(intlBoost * 1000) / 1000),
    appliedTypes,
    operationalCount: ops.length,
    ownedCount: re.assets.filter((a) => a.ownership === "Owned").length,
    leasedCount: re.assets.filter((a) => a.ownership === "Leased").length,
  };
}

// Backward-compatible wrapper around projectFacilityModifiers
export function realEstateBonuses(s, genre = null, opts = {}) {
  return projectFacilityModifiers(s, { ...opts, genre });
}

export function buyRealEstate(s, type, pay, availableCash, customName = "", qty = 1) {
  const re = initRealEstate(s);
  const spec = REAL_ESTATE_CATALOG[type];
  check(spec, "Choose a valid real-estate asset type");
  const count = normalizeRealEstateQty(qty);
  const unitCost = spec.buyCost;
  const totalCost = unitCost * count;
  if (!s.rules?.unlimited) {
    check(
      totalCost <= availableCash,
      count > 1
        ? "Insufficient available cash to purchase " + count + "× " + spec.name + " (" + totalCost + " needed)"
        : "Insufficient available cash to purchase " + spec.name,
    );
  } else if (totalCost > availableCash) {
    pay(s, null, "Sandbox capital", totalCost - availableCash);
  }
  const created = [];
  for (let i = 0; i < count; i++) {
    const asset = {
      id: re.nextId++,
      type,
      name:
        customName.trim() && count === 1
          ? customName.trim()
          : spec.name + " #" + (re.assets.filter((x) => x.type === type).length + 1),
      ownership: "Owned",
      status: "Operational",
      tier: 1,
      purchasedWeek: s.week || 0,
      buildTotal: 0,
      buildLeft: 0,
      costBasis: unitCost,
    };
    re.assets.push(asset);
    pay(s, null, "Real estate · Purchase " + asset.name, -unitCost);
    created.push(asset);
  }
  news(
    s,
    count > 1
      ? s.studio + " purchased " + count + "× " + spec.name
      : s.studio + " purchased " + created[0].name + " (" + spec.name + ")",
  );
  return count === 1 ? created[0] : created;
}

export function constructRealEstate(s, type, pay, availableCash, customName = "", qty = 1) {
  const re = initRealEstate(s);
  const spec = REAL_ESTATE_CATALOG[type];
  check(spec, "Choose a valid real-estate asset type");
  const count = normalizeRealEstateQty(qty);
  const unitCost = spec.buildCost;
  const totalCost = unitCost * count;
  if (!s.rules?.unlimited) {
    check(
      totalCost <= availableCash,
      count > 1
        ? "Insufficient available cash to construct " + count + "× " + spec.name + " (" + totalCost + " needed)"
        : "Insufficient available cash to construct " + spec.name,
    );
  } else if (totalCost > availableCash) {
    pay(s, null, "Sandbox capital", totalCost - availableCash);
  }
  const created = [];
  for (let i = 0; i < count; i++) {
    const asset = {
      id: re.nextId++,
      type,
      name:
        customName.trim() && count === 1
          ? customName.trim()
          : spec.name + " #" + (re.assets.filter((x) => x.type === type).length + 1),
      ownership: "Owned",
      status: "Constructing",
      tier: 1,
      purchasedWeek: s.week || 0,
      buildTotal: spec.buildWeeks,
      buildLeft: spec.buildWeeks,
      costBasis: unitCost,
    };
    re.assets.push(asset);
    pay(s, null, "Real estate · Construct " + asset.name, -unitCost);
    created.push(asset);
  }
  news(
    s,
    count > 1
      ? s.studio + " broke ground on " + count + "× " + spec.name + " (" + spec.buildWeeks + " weeks each)"
      : s.studio + " broke ground on " + created[0].name + " (" + spec.buildWeeks + " weeks)",
  );
  return count === 1 ? created[0] : created;
}

export function leaseRealEstate(s, type, pay, customName = "", qty = 1) {
  const re = initRealEstate(s);
  const spec = REAL_ESTATE_CATALOG[type];
  check(spec, "Choose a valid real-estate asset type");
  const count = normalizeRealEstateQty(qty);
  const unitDeposit = spec.leaseWeekly * 4;
  const created = [];
  for (let i = 0; i < count; i++) {
    const asset = {
      id: re.nextId++,
      type,
      name:
        customName.trim() && count === 1
          ? customName.trim()
          : "Leased " + spec.name + " #" + (re.assets.filter((x) => x.type === type).length + 1),
      ownership: "Leased",
      status: "Operational",
      tier: 1,
      purchasedWeek: s.week || 0,
      buildTotal: 0,
      buildLeft: 0,
      costBasis: unitDeposit,
    };
    re.assets.push(asset);
    if (unitDeposit > 0) pay(s, null, "Real estate · Lease deposit " + asset.name, -unitDeposit);
    created.push(asset);
  }
  news(
    s,
    count > 1 ? s.studio + " leased " + count + "× " + spec.name : s.studio + " leased " + created[0].name,
  );
  return count === 1 ? created[0] : created;
}

export function upgradeRealEstate(s, assetId, pay, availableCash) {
  const re = initRealEstate(s);
  const asset = re.assets.find((a) => a.id === +assetId);
  check(asset, "Real-estate asset not found");
  check(asset.ownership === "Owned", "Only owned properties can be upgraded");
  check(asset.status === "Operational", "Wait for construction to finish before upgrading");
  check((asset.tier || 1) < MAX_ASSET_TIER, "Facility is already at maximum tier");
  const spec = REAL_ESTATE_CATALOG[asset.type];
  const cost = Math.round(spec.buyCost * 0.42 * (asset.tier || 1));
  if (!s.rules?.unlimited) {
    check(cost <= availableCash, "Insufficient available cash to upgrade " + asset.name);
  } else if (cost > availableCash) {
    pay(s, null, "Sandbox capital", cost - availableCash);
  }
  asset.tier = (asset.tier || 1) + 1;
  asset.costBasis = (asset.costBasis || 0) + cost;
  // Upgrading a migrated legacy facility transitions it to full standard tier economics
  delete asset.bookValueOverride;
  delete asset.upkeepOverride;
  delete asset.filmingSlotsOverride;
  delete asset.postSlotsOverride;
  pay(s, null, "Real estate · Upgrade " + asset.name + " (Tier " + asset.tier + ")", -cost);
  news(s, s.studio + " upgraded " + asset.name + " to Tier " + asset.tier);
  return asset;
}

export function sellRealEstate(s, assetId, pay) {
  const re = initRealEstate(s);
  const idx = re.assets.findIndex((a) => a.id === +assetId);
  check(idx >= 0, "Real-estate asset not found");
  const asset = re.assets[idx];
  if (asset.ownership === "Leased") {
    re.assets.splice(idx, 1);
    news(s, s.studio + " terminated lease on " + asset.name);
    return { sold: asset, proceeds: 0 };
  }
  const proceeds = assetBookValue(asset);
  re.assets.splice(idx, 1);
  // If any active rival lease exceeded remaining owned capacity, the tenant lease transfers to the buyer
  const trimLeases = (slotType, maxOwned) => {
    let used = 0;
    const kept = [];
    for (const l of re.activeRivalLeases) {
      if ((l.slotType || "filming") !== slotType) {
        kept.push(l);
        continue;
      }
      const allow = Math.max(0, maxOwned - used);
      if (allow <= 0) continue;
      if (l.slots > allow) {
        l.weeklyRent = Math.max(25, Math.round((l.weeklyRent * allow) / l.slots));
        l.slots = allow;
      }
      used += l.slots;
      kept.push(l);
    }
    re.activeRivalLeases = kept;
  };
  trimLeases("filming", totalOwnedFilmingSlots(s));
  trimLeases("post", totalOwnedPostSlots(s));
  pay(s, null, "Real estate · Sale of " + asset.name, proceeds);
  news(s, s.studio + " sold " + asset.name);
  return { sold: asset, proceeds };
}

export function toggleExcessCapacityLeasing(s, enabled) {
  const re = initRealEstate(s);
  re.leaseExcessEnabled = Boolean(enabled);
  news(
    s,
    re.leaseExcessEnabled
      ? s.studio + " opened excess studio capacity for rival studio leasing"
      : s.studio + " paused new third-party studio capacity leases (existing lease terms remain active)",
  );
  return re.leaseExcessEnabled;
}

// Early termination of an active rival lease contract requires a realistic buyout penalty.
export function earlyTerminationFee(lease) {
  if (!lease) return 0;
  const rem = Math.max(1, lease.weeksRemaining || 1);
  return Math.round((lease.weeklyRent || 100) * Math.max(2, Math.ceil(rem * 0.65)));
}

export function terminateRivalLease(s, leaseId, pay, availableCash) {
  const re = initRealEstate(s);
  const idx = re.activeRivalLeases.findIndex((l) => l.id === +leaseId);
  check(idx >= 0, "Active rival lease contract not found");
  const lease = re.activeRivalLeases[idx];
  const penalty = earlyTerminationFee(lease);
  if (!s.rules?.unlimited) {
    check(penalty <= availableCash, "Insufficient available cash to pay early lease termination buyout");
  } else if (penalty > availableCash) {
    pay(s, null, "Sandbox capital", penalty - availableCash);
  }
  re.activeRivalLeases.splice(idx, 1);
  pay(s, null, "Real estate · Early lease termination buyout (" + lease.tenant + ")", -penalty);
  news(
    s,
    s.studio +
      " bought out rival lease with " +
      lease.tenant +
      " early (freed " +
      lease.slots +
      " " +
      (lease.slotType || "filming") +
      " slot" +
      (lease.slots === 1 ? "" : "s") +
      ")",
  );
  return { terminated: lease, penalty };
}

// Compute real external rival studio demand for third-party soundstages and post suites
// from active rival studio productions in s.competition + industry seasonality.
export function computeRivalLeaseDemand(s) {
  if (s.rules?.noStudios) {
    return {
      activeRivals: 0,
      rivalFilmingCount: 0,
      rivalPostCount: 0,
      demandFilmingSlots: 0,
      demandPostSlots: 0,
      seasonMultiplier: 1,
      demandIndex: 0,
      marketLabel: "Dormant (No Rival Studios)",
      candidateRivals: [],
    };
  }
  const week = s.week || 0;
  const companies = s.companies || [];
  const activeCompanies = companies
    .map((c, idx) => ({ ...c, idx }))
    .filter((c) => !c.acquired);
  if (!activeCompanies.length) {
    return {
      activeRivals: 0,
      rivalFilmingCount: 0,
      rivalPostCount: 0,
      demandFilmingSlots: 0,
      demandPostSlots: 0,
      seasonMultiplier: 1,
      demandIndex: 0,
      marketLabel: "Dormant (No Active Rivals)",
      candidateRivals: [],
    };
  }

  const activeCompanyIds = new Set(activeCompanies.map((c) => c.idx));
  const comp = (s.competition || []).filter(
    (x) => x && x.release > week && (x.company == null || activeCompanyIds.has(x.company)),
  );

  // Rival films 4-52 weeks before release are in principal photography; 1-12 weeks before release are in post
  const rivalFilming = comp.filter((x) => x.release - week >= 4 && x.release - week <= 52);
  const rivalPost = comp.filter((x) => x.release - week >= 1 && x.release - week <= 12);
  const rivalFilmingCount = rivalFilming.length;
  const rivalPostCount = rivalPost.length;

  // Seasonality: peak shooting spring/summer & fall, softer winter hiatus
  const woy = ((week % 52) + 52) % 52;
  const seasonMultiplier =
    woy >= 48 || woy <= 3 ? 0.65 : (woy >= 8 && woy <= 26) || (woy >= 34 && woy <= 45) ? 1.1 : 0.9;

  if (rivalFilmingCount === 0 && rivalPostCount === 0) {
    return {
      activeRivals: activeCompanies.length,
      rivalFilmingCount: 0,
      rivalPostCount: 0,
      demandFilmingSlots: 0,
      demandPostSlots: 0,
      seasonMultiplier,
      demandIndex: 0,
      marketLabel: "Dormant (No Rival Productions)",
      candidateRivals: [],
    };
  }

  // Deterministic demand calculation from real rival shoot volume
  const rawFilm = rivalFilmingCount * 0.35 * seasonMultiplier;
  const rawPost = rivalPostCount * 0.3 * seasonMultiplier;
  const demandFilmingSlots =
    rivalFilmingCount === 0 ? 0 : Math.max(rivalFilmingCount >= 2 ? 1 : 0, Math.floor(rawFilm + (rivalFilmingCount === 1 && seasonMultiplier >= 0.9 ? 1 : 0)));
  const demandPostSlots =
    rivalPostCount === 0 ? 0 : Math.max(rivalPostCount >= 2 ? 1 : 0, Math.floor(rawPost + (rivalPostCount === 1 && seasonMultiplier >= 1.0 ? 1 : 0)));

  const demandIndex = clamp(
    Math.round(((rivalFilmingCount + rivalPostCount) / Math.max(1, activeCompanies.length * 1.6)) * 100 * seasonMultiplier),
    0,
    100,
  );
  const marketLabel =
    demandIndex >= 70
      ? "High Demand"
      : demandIndex >= 35
        ? "Moderate Demand"
        : demandIndex > 0
          ? "Soft Demand"
          : "Dormant";

  // Rank rival studios by how many active productions they have right now
  const countsByCompany = new Map();
  for (const x of [...rivalFilming, ...rivalPost]) {
    if (x.company != null) countsByCompany.set(x.company, (countsByCompany.get(x.company) || 0) + 1);
  }
  const candidateRivals = activeCompanies
    .filter((c) => (countsByCompany.get(c.idx) || 0) > 0)
    .sort((a, b) => (countsByCompany.get(b.idx) || 0) - (countsByCompany.get(a.idx) || 0) || a.idx - b.idx);

  return {
    activeRivals: activeCompanies.length,
    rivalFilmingCount,
    rivalPostCount,
    demandFilmingSlots,
    demandPostSlots,
    seasonMultiplier,
    demandIndex,
    marketLabel,
    candidateRivals,
  };
}

export function computeExcessCapacity(s) {
  const re = initRealEstate(s);
  const ops = re.assets.filter((a) => a.status === "Operational" && a.ownership === "Owned" && a.completedWeek !== (s.week || 0));
  const ownedFilmingSlots = sum(ops, (a) => assetFilmingSlots(a));
  const ownedPostSlots = sum(ops, (a) => assetPostSlots(a));
  const usedFilming = (s.films || []).filter((f) => f.stage === "Filming" && !f.hold).length;
  const usedPost = (s.films || []).filter((f) => f.stage === "Finishing" && !f.hold).length;
  const leasedFilming = reservedRivalFilmingSlots(s);
  const leasedPost = reservedRivalPostSlots(s);

  const excessFilming = Math.max(0, ownedFilmingSlots - usedFilming - leasedFilming);
  const excessPost = Math.max(0, ownedPostSlots - usedPost - leasedPost);
  const totalSlots = ownedFilmingSlots + ownedPostSlots;
  const leasedSlots = leasedFilming + leasedPost;
  const excessSlots = excessFilming + excessPost;

  const totalRentalCapacityWeekly = sum(ops, (a) => {
    const spec = REAL_ESTATE_CATALOG[a.type];
    if (!spec) return 0;
    const tierMult = 1 + ((a.tier || 1) - 1) * 0.3;
    return (spec.rentalRateWeekly || 100) * tierMult;
  });
  const avgWeeklyRatePerSlot = totalSlots > 0 ? Math.round(totalRentalCapacityWeekly / totalSlots) : 0;

  const demand = computeRivalLeaseDemand(s);
  const rentableSlots = Math.max(0, totalSlots - usedFilming - usedPost);
  const occupancyPct = rentableSlots > 0 ? clamp(Math.round((leasedSlots / rentableSlots) * 100), 0, 100) : 0;
  const demandMatchedFilming = Math.min(excessFilming, Math.max(0, demand.demandFilmingSlots - leasedFilming));
  const demandMatchedPost = Math.min(excessPost, Math.max(0, demand.demandPostSlots - leasedPost));
  const potentialWeekly = Math.round(
    (leasedSlots + demandMatchedFilming + demandMatchedPost) * avgWeeklyRatePerSlot,
  );

  return {
    ownedFilmingSlots,
    ownedPostSlots,
    usedFilming,
    usedPost,
    leasedFilming,
    leasedPost,
    leasedSlots,
    excessFilming,
    excessPost,
    excessSlots,
    avgWeeklyRatePerSlot,
    occupancyPct,
    demand,
    potentialWeekly,
    weeklyIncome: re.weeklyRentalLast || 0,
  };
}

export function realEstateWeek(s, pay) {
  const re = initRealEstate(s);
  const week = s.week || 0;

  // 1. Advance construction projects
  for (const a of re.assets) {
    if (a.status === "Constructing") {
      a.buildLeft = Math.max(0, (a.buildLeft || 1) - 1);
      if (a.buildLeft === 0) {
        a.status = "Operational";
        a.completedWeek = week;
        news(s, "Construction complete: " + a.name + " is now operational!");
      }
    }
  }

  // 2. Charge weekly real-estate upkeep & inbound leases
  const upkeep = realEstateWeeklyUpkeep(s);
  if (upkeep > 0) {
    pay(s, null, "Real estate upkeep & leases", -upkeep, true);
  }

  // 3. Process existing timed rival lease contracts (collect rent & expire finished terms)
  re.weeklyRentalLast = 0;
  const stillActive = [];
  for (const lease of re.activeRivalLeases) {
    // Refresh era-accurate tenant name if canonical label is tracked
    if (lease.tenantLabel) {
      lease.tenant = studioDisplayNameAt(s, lease.tenantLabel, week);
    }
    const rent = Math.max(0, Math.round(lease.weeklyRent || 0));
    if (rent > 0) {
      re.weeklyRentalLast += rent;
      re.totalRentalIncome += rent;
      pay(s, null, "Real estate · Rival lease (" + lease.tenant + ")", rent);
    }
    lease.weeksRemaining = Math.max(0, (lease.expiryWeek ?? week) - week);
    if (lease.weeksRemaining > 0) {
      stillActive.push(lease);
    }
  }
  re.activeRivalLeases = stillActive;

  // 4. Sign new demand-driven timed rival leases if excess leasing is enabled
  const demand = computeRivalLeaseDemand(s);
  re.lastDemand = {
    demandIndex: demand.demandIndex,
    marketLabel: demand.marketLabel,
    rivalFilmingCount: demand.rivalFilmingCount,
    rivalPostCount: demand.rivalPostCount,
    demandFilmingSlots: demand.demandFilmingSlots,
    demandPostSlots: demand.demandPostSlots,
  };

  if (re.leaseExcessEnabled && demand.candidateRivals.length > 0) {
    const excess = computeExcessCapacity(s);
    const rateScale = 0.85 + (demand.demandIndex / 100) * 0.3;
    const ratePerSlot = Math.max(25, Math.round((excess.avgWeeklyRatePerSlot || 90) * rateScale));
    const existingTenantIds = new Set(re.activeRivalLeases.map((l) => l.tenantId));

    const trySignLeases = (slotType, availSlots, totalDemandSlots, alreadyLeasedSlots) => {
      let openSlots = availSlots;
      let unmetDemand = Math.max(0, totalDemandSlots - alreadyLeasedSlots);
      let pickIdx = 0;
      while (openSlots > 0 && unmetDemand > 0 && pickIdx < demand.candidateRivals.length) {
        const preferred = demand.candidateRivals.find((c) => !existingTenantIds.has(c.idx))
          || demand.candidateRivals[(week + pickIdx) % demand.candidateRivals.length];
        pickIdx++;
        if (!preferred) break;
        const leaseSlots = Math.min(openSlots, unmetDemand, 2);
        const hash = Math.abs(((s.seed || 1) * 31 + week * 17 + re.nextLeaseId * 13) % (RIVAL_LEASE_MAX_WEEKS - RIVAL_LEASE_MIN_WEEKS + 1));
        const termWeeks = RIVAL_LEASE_MIN_WEEKS + hash;
        const weeklyRent = Math.max(25, Math.round(ratePerSlot * leaseSlots));
        const tenantName = studioDisplayNameAt(s, preferred.label, week);
        const lease = {
          id: re.nextLeaseId++,
          tenantId: preferred.idx,
          tenantLabel: preferred.label,
          tenant: tenantName,
          slotType,
          slots: leaseSlots,
          weeklyRent,
          startWeek: week,
          termWeeks,
          expiryWeek: week + termWeeks,
          weeksRemaining: termWeeks,
        };
        re.activeRivalLeases.push(lease);
        existingTenantIds.add(preferred.idx);
        re.weeklyRentalLast += weeklyRent;
        re.totalRentalIncome += weeklyRent;
        pay(s, null, "Real estate · Rival lease (" + tenantName + ")", weeklyRent);
        openSlots -= leaseSlots;
        unmetDemand -= leaseSlots;
      }
    };

    trySignLeases("filming", excess.excessFilming, demand.demandFilmingSlots, excess.leasedFilming);
    trySignLeases("post", excess.excessPost, demand.demandPostSlots, excess.leasedPost);
  }
}

export function realEstateAction(s, a, d, pay, availableCash) {
  const qty = normalizeRealEstateQty(d.qty ?? d.quantity ?? 1);
  switch (a) {
    case "buyRealEstate":
      buyRealEstate(s, d.type, pay, availableCash, d.name || "", qty);
      return true;
    case "constructRealEstate":
      constructRealEstate(s, d.type, pay, availableCash, d.name || "", qty);
      return true;
    case "leaseRealEstate": {
      const spec = REAL_ESTATE_CATALOG[d.type];
      if (spec && !s.rules?.unlimited) {
        const deposit = spec.leaseWeekly * 4 * qty;
        if (deposit > 0) {
          check(
            deposit <= availableCash,
            qty > 1
              ? "Insufficient available cash for " + qty + "× lease deposits on " + spec.name
              : "Insufficient available cash for lease deposit on " + spec.name,
          );
        }
      }
      leaseRealEstate(s, d.type, pay, d.name || "", qty);
      return true;
    }
    case "upgradeRealEstate":
      upgradeRealEstate(s, d.id, pay, availableCash);
      return true;
    case "sellRealEstate":
      sellRealEstate(s, d.id, pay);
      return true;
    case "toggleLeaseExcess":
      toggleExcessCapacityLeasing(s, d.enabled === "1" || d.enabled === true || !initRealEstate(s).leaseExcessEnabled);
      return true;
    case "terminateRivalLease":
      terminateRivalLease(s, d.id, pay, availableCash);
      return true;
    default:
      return false;
  }
}
