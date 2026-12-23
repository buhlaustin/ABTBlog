import { check, clamp, news, sum } from "./world.js";

export const REAL_ESTATE_CATALOG = {
  studio_lot: {
    type: "studio_lot",
    name: "Studio Lot",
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
    rentalRateWeekly: 210,
    description: "LED volume & volumetric stages: -8% shoot cost, +5 craft, strong strike/shutdown resilience.",
  },
  mocap_facility: {
    type: "mocap_facility",
    name: "Motion Capture Facility",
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
    rentalRateWeekly: 160,
    description: "In-house VFX render farm & artists: +1 post slot, +5 visual quality, lower VFX spend.",
  },
  recording_studio: {
    type: "recording_studio",
    name: "Recording & Scoring Studio",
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
    description: "Private screening rooms for cuts, test audiences and premieres: +1 post slot and sharper final cuts.",
  },
  intl_campus: {
    type: "intl_campus",
    name: "International Production Campus",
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

export function initRealEstate(s) {
  if (!s.realEstate) {
    s.realEstate = {
      nextId: 1,
      assets: [],
      leaseExcessEnabled: false,
      totalRentalIncome: 0,
      weeklyRentalLast: 0,
      activeRivalLeases: [],
    };
  }
  const re = s.realEstate;
  if (typeof re.nextId !== "number") re.nextId = 1;
  if (!Array.isArray(re.assets)) re.assets = [];
  if (typeof re.leaseExcessEnabled !== "boolean") re.leaseExcessEnabled = false;
  if (typeof re.totalRentalIncome !== "number") re.totalRentalIncome = 0;
  if (typeof re.weeklyRentalLast !== "number") re.weeklyRentalLast = 0;
  if (!Array.isArray(re.activeRivalLeases)) re.activeRivalLeases = [];
  return re;
}

export function assetBookValue(asset) {
  if (!asset || asset.ownership !== "Owned") return 0;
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

export function realEstateWeeklyUpkeep(s) {
  const re = initRealEstate(s);
  return sum(re.assets, (a) => {
    const spec = REAL_ESTATE_CATALOG[a.type];
    if (!spec) return 0;
    if (a.ownership === "Leased") {
      return Math.round(spec.leaseWeekly * (1 + ((a.tier || 1) - 1) * 0.25));
    }
    if (a.status === "Constructing") return Math.round(spec.upkeepWeekly * 0.35);
    return Math.round(spec.upkeepWeekly * (1 + ((a.tier || 1) - 1) * 0.3));
  });
}

export function realEstateBonuses(s, genre = null) {
  const re = initRealEstate(s);
  const ops = re.assets.filter((a) => a.status === "Operational");
  let filmingSlots = 0;
  let postSlots = 0;
  let qualityBonus = 0;
  let speedBonus = 0;
  let costDiscount = 0;
  let intlBoost = 0;

  for (const a of ops) {
    const spec = REAL_ESTATE_CATALOG[a.type];
    if (!spec) continue;
    const t = Math.max(1, a.tier || 1);
    const tierScale = 1 + (t - 1) * 0.35;
    filmingSlots += spec.filmingSlots + Math.floor((t - 1) / 2);
    postSlots += spec.postSlots + (spec.postSlots > 0 ? Math.floor((t - 1) / 2) : 0);
    const genreMatch = !spec.genres || !genre || spec.genres.includes(genre);
    qualityBonus += (genreMatch ? spec.qualityBonus : spec.qualityBonus * 0.4) * tierScale;
    speedBonus += spec.speedBonus * tierScale;
    costDiscount += spec.costDiscount * tierScale;
    intlBoost += (spec.intlBoost || 0) * tierScale;
  }

  return {
    filmingSlots,
    postSlots,
    qualityBonus: Math.min(18, Math.round(qualityBonus * 10) / 10),
    speedBonus: Math.min(0.32, Math.round(speedBonus * 1000) / 1000),
    costDiscount: Math.min(0.24, Math.round(costDiscount * 1000) / 1000),
    intlBoost: Math.min(0.25, Math.round(intlBoost * 1000) / 1000),
    operationalCount: ops.length,
    ownedCount: re.assets.filter((a) => a.ownership === "Owned").length,
    leasedCount: re.assets.filter((a) => a.ownership === "Leased").length,
  };
}

export function buyRealEstate(s, type, pay, availableCash, customName = "") {
  const re = initRealEstate(s);
  const spec = REAL_ESTATE_CATALOG[type];
  check(spec, "Choose a valid real-estate asset type");
  const cost = spec.buyCost;
  if (!s.rules?.unlimited) {
    check(cost <= availableCash, "Insufficient available cash to purchase " + spec.name);
  } else if (cost > availableCash) {
    pay(s, null, "Sandbox capital", cost - availableCash);
  }
  const asset = {
    id: re.nextId++,
    type,
    name: customName.trim() || spec.name + " #" + (re.assets.filter((x) => x.type === type).length + 1),
    ownership: "Owned",
    status: "Operational",
    tier: 1,
    purchasedWeek: s.week || 0,
    buildTotal: 0,
    buildLeft: 0,
    costBasis: cost,
  };
  re.assets.push(asset);
  pay(s, null, "Real estate · Purchase " + asset.name, -cost);
  news(s, s.studio + " purchased " + asset.name + " (" + spec.name + ")");
  return asset;
}

export function constructRealEstate(s, type, pay, availableCash, customName = "") {
  const re = initRealEstate(s);
  const spec = REAL_ESTATE_CATALOG[type];
  check(spec, "Choose a valid real-estate asset type");
  const cost = spec.buildCost;
  if (!s.rules?.unlimited) {
    check(cost <= availableCash, "Insufficient available cash to construct " + spec.name);
  } else if (cost > availableCash) {
    pay(s, null, "Sandbox capital", cost - availableCash);
  }
  const asset = {
    id: re.nextId++,
    type,
    name: customName.trim() || spec.name + " #" + (re.assets.filter((x) => x.type === type).length + 1),
    ownership: "Owned",
    status: "Constructing",
    tier: 1,
    purchasedWeek: s.week || 0,
    buildTotal: spec.buildWeeks,
    buildLeft: spec.buildWeeks,
    costBasis: cost,
  };
  re.assets.push(asset);
  pay(s, null, "Real estate · Construct " + asset.name, -cost);
  news(s, s.studio + " broke ground on " + asset.name + " (" + spec.buildWeeks + " weeks)");
  return asset;
}

export function leaseRealEstate(s, type, pay, customName = "") {
  const re = initRealEstate(s);
  const spec = REAL_ESTATE_CATALOG[type];
  check(spec, "Choose a valid real-estate asset type");
  const deposit = spec.leaseWeekly * 4;
  const asset = {
    id: re.nextId++,
    type,
    name: customName.trim() || "Leased " + spec.name + " #" + (re.assets.filter((x) => x.type === type).length + 1),
    ownership: "Leased",
    status: "Operational",
    tier: 1,
    purchasedWeek: s.week || 0,
    buildTotal: 0,
    buildLeft: 0,
    costBasis: deposit,
  };
  re.assets.push(asset);
  if (deposit > 0) pay(s, null, "Real estate · Lease deposit " + asset.name, -deposit);
  news(s, s.studio + " leased " + asset.name);
  return asset;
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
      : s.studio + " paused third-party studio capacity leasing",
  );
  return re.leaseExcessEnabled;
}

export function computeExcessCapacity(s) {
  const re = initRealEstate(s);
  const ops = re.assets.filter((a) => a.status === "Operational" && a.ownership === "Owned");
  const ownedFilmingSlots = sum(ops, (a) => {
    const spec = REAL_ESTATE_CATALOG[a.type];
    return spec ? spec.filmingSlots + Math.floor(((a.tier || 1) - 1) / 2) : 0;
  });
  const ownedPostSlots = sum(ops, (a) => {
    const spec = REAL_ESTATE_CATALOG[a.type];
    return spec ? spec.postSlots + (spec.postSlots > 0 ? Math.floor(((a.tier || 1) - 1) / 2) : 0) : 0;
  });
  const usedFilming = (s.films || []).filter((f) => f.stage === "Filming" && !f.hold).length;
  const usedPost = (s.films || []).filter((f) => f.stage === "Finishing" && !f.hold).length;
  const excessFilming = Math.max(0, ownedFilmingSlots - usedFilming);
  const excessPost = Math.max(0, ownedPostSlots - usedPost);

  // Calculate potential weekly rental from excess owned operational facilities
  const totalSlots = ownedFilmingSlots + ownedPostSlots;
  const excessSlots = excessFilming + excessPost;
  const utilizationRatio = totalSlots > 0 ? excessSlots / totalSlots : 0;
  const potentialWeekly = Math.round(
    sum(ops, (a) => {
      const spec = REAL_ESTATE_CATALOG[a.type];
      if (!spec) return 0;
      const tierMult = 1 + ((a.tier || 1) - 1) * 0.3;
      return (spec.rentalRateWeekly || 100) * tierMult;
    }) * utilizationRatio,
  );

  return {
    ownedFilmingSlots,
    ownedPostSlots,
    excessFilming,
    excessPost,
    excessSlots,
    potentialWeekly,
  };
}

export function realEstateWeek(s, pay) {
  const re = initRealEstate(s);

  // 1. Advance construction projects
  for (const a of re.assets) {
    if (a.status === "Constructing") {
      a.buildLeft = Math.max(0, (a.buildLeft || 1) - 1);
      if (a.buildLeft === 0) {
        a.status = "Operational";
        news(s, "Construction complete: " + a.name + " is now operational!");
      }
    }
  }

  // 2. Charge weekly real-estate upkeep & inbound leases
  const upkeep = realEstateWeeklyUpkeep(s);
  if (upkeep > 0) {
    pay(s, null, "Real estate upkeep & leases", -upkeep, true);
  }

  // 3. Lease excess capacity to competing studios for recurring rental revenue
  re.weeklyRentalLast = 0;
  re.activeRivalLeases = [];
  if (re.leaseExcessEnabled) {
    const excess = computeExcessCapacity(s);
    if (excess.excessSlots > 0 && excess.potentialWeekly > 0) {
      const rivals = (s.companies || []).filter((c) => !c.acquired);
      const tenant = rivals.length
        ? rivals[(s.week || 0) % rivals.length].label
        : "Independent Production";
      const rent = excess.potentialWeekly;
      re.weeklyRentalLast = rent;
      re.totalRentalIncome += rent;
      re.activeRivalLeases.push({
        tenant,
        slots: excess.excessSlots,
        weeklyRent: rent,
      });
      pay(s, null, "Real estate · Third-party lease (" + tenant + ")", rent);
    }
  }
}

export function realEstateAction(s, a, d, pay, availableCash) {
  switch (a) {
    case "buyRealEstate":
      buyRealEstate(s, d.type, pay, availableCash, d.name || "");
      return true;
    case "constructRealEstate":
      constructRealEstate(s, d.type, pay, availableCash, d.name || "");
      return true;
    case "leaseRealEstate":
      leaseRealEstate(s, d.type, pay, d.name || "");
      return true;
    case "upgradeRealEstate":
      upgradeRealEstate(s, d.id, pay, availableCash);
      return true;
    case "sellRealEstate":
      sellRealEstate(s, d.id, pay);
      return true;
    case "toggleLeaseExcess":
      toggleExcessCapacityLeasing(s, d.enabled === "1" || d.enabled === true || !initRealEstate(s).leaseExcessEnabled);
      return true;
    default:
      return false;
  }
}
