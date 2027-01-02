import { check, clamp, news } from "./world.js";

function moonshotRoll(s, salt, max) {
  let h = ((s.seed || 1) ^ Math.imul((s.week || 0) + 11, 2246822519) ^ Math.imul(salt + 5, 2654435761)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 3266489917) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return max > 0 ? h % max : 0;
}

function hashId(id) {
  let h = 0;
  const text = String(id || "");
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) >>> 0;
  return h;
}

// Costs are in $K. Durations are in weeks (52 weeks = 1 year).
export const MOONSHOTS = [
  {
    id: "atmosphere_dome",
    name: "Atmosphere Dome",
    kind: "facility",
    facilityType: "atmosphere_dome",
    cost: 700000,
    duration: 208,
    trancheCount: 4,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresStreaming: false,
    capability: "Climate-controlled dome stages. Research unlocks construction; the dome itself is built in Real Estate.",
    buildCost: 1200000,
    buildWeeks: 104,
    upkeepWeekly: 1800,
    leaseWeekly: 2400,
    filmingSlots: 2,
    postSlots: 0,
    qualityBonus: 4,
    speedBonus: 0.06,
    costDiscount: 0.08,
    rentalRateWeekly: 2400,
  },
  {
    id: "studio_supercomputer",
    name: "Studio Supercomputer",
    kind: "facility",
    facilityType: "studio_supercomputer",
    cost: 1000000,
    duration: 156,
    trancheCount: 4,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresStreaming: false,
    capability: "In-house render and simulation cluster. Extra machines help less. Compute stays inside the studio.",
    buildCost: 800000,
    buildWeeks: 78,
    upkeepWeekly: 1400,
    leaseWeekly: 1800,
    filmingSlots: 0,
    postSlots: 2,
    qualityBonus: 4,
    speedBonus: 0.08,
    costDiscount: 0.1,
    rentalRateWeekly: 1800,
  },
  {
    id: "digital_backlot",
    name: "Digital Backlot",
    kind: "facility",
    facilityType: "digital_backlot",
    cost: 600000,
    duration: 156,
    trancheCount: 3,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresStreaming: false,
    capability: "Capture stages plus a location library that grows after the stages open.",
    buildCost: 750000,
    buildWeeks: 104,
    upkeepWeekly: 1100,
    leaseWeekly: 1500,
    filmingSlots: 2,
    postSlots: 0,
    qualityBonus: 3,
    speedBonus: 0.05,
    costDiscount: 0.06,
    rentalRateWeekly: 1500,
  },
  {
    id: "generative_pipeline",
    name: "Generative Production Pipeline",
    kind: "research",
    cost: 1500000,
    duration: 208,
    trancheCount: 4,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 4200,
    requiresTechs: ["novux_ai", "novux_render"],
    requiresStreaming: false,
    provenFirst: true,
    capability: "Studio-wide generative picture and asset pipeline. Guilds may push back when it is used on a film.",
    effects: { shootCostDisc: 0.1, postCostDisc: 0.12, qualityBonus: 2 },
  },
  {
    id: "synthetic_performers",
    name: "Synthetic Performers",
    kind: "research",
    cost: 800000,
    duration: 156,
    trancheCount: 4,
    licensable: true,
    licenseScope: "film",
    exhibitorLicensable: false,
    baseLicenseFee: 2800,
    requiresTechs: [],
    requiresStreaming: false,
    provenFirst: true,
    capability: "Digital performers for selected shots. Public reaction can turn controversial.",
    effects: { qualityBonus: 4 },
  },
  {
    id: "universal_voice_dubbing",
    name: "Universal Voice Dubbing",
    kind: "research",
    cost: 400000,
    duration: 104,
    trancheCount: 3,
    licensable: true,
    licenseScope: "film",
    exhibitorLicensable: false,
    baseLicenseFee: 1600,
    requiresTechs: [],
    requiresStreaming: false,
    provenFirst: true,
    capability: "Voice-matched dubbing that widens international theatrical reach.",
    effects: { intlReachBoost: 0.12 },
  },
  {
    id: "predictive_audience",
    name: "Predictive Audience Model",
    kind: "research",
    cost: 300000,
    duration: 104,
    trancheCount: 3,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresStreaming: false,
    capability: "Narrows the opening-weekend forecast range. It does not change the film itself.",
    effects: { forecastPrecision: 0.28 },
  },
  {
    id: "personalized_streaming_cuts",
    name: "Personalized Streaming Cuts",
    kind: "research",
    cost: 500000,
    duration: 156,
    trancheCount: 3,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresStreaming: true,
    capability: "Viewer-specific streaming cuts for a studio that already runs its own service.",
    effects: { streamRevLift: 0.08 },
  },
  {
    id: "neural_scene_reconstruction",
    name: "Neural Scene Reconstruction",
    kind: "research",
    cost: 900000,
    duration: 156,
    trancheCount: 4,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 3600,
    requiresTechs: ["novux_render"],
    requiresStreaming: false,
    provenFirst: true,
    capability: "Rebuilds sets and plates from captured footage, cutting VFX spend and lifting picture craft.",
    effects: { postCostDisc: 0.08, qualityBonus: 3 },
  },
  {
    id: "real_time_final_pixel",
    name: "Real-Time Final Pixel",
    kind: "research",
    cost: 1200000,
    duration: 208,
    trancheCount: 4,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 4800,
    requiresTechs: [],
    requiresBuilt: ["studio_supercomputer"],
    requiresStreaming: false,
    provenFirst: true,
    capability: "Finishes shots on the studio cluster as they are shot, shortening post and trimming finish costs.",
    effects: { postWeekCut: 1, postCostDisc: 0.06 },
  },
  {
    id: "emotion_adaptive_scoring",
    name: "Emotion-Adaptive Scoring",
    kind: "research",
    cost: 350000,
    duration: 104,
    trancheCount: 3,
    licensable: true,
    licenseScope: "film",
    exhibitorLicensable: false,
    baseLicenseFee: 1800,
    requiresTechs: ["biometric_screenings"],
    requiresStreaming: false,
    provenFirst: true,
    capability: "Scores that follow test-audience response, lifting the finished cut.",
    effects: { qualityBonus: 3 },
  },
  {
    id: "drone_swarm_cinematography",
    name: "Drone Swarm Cinematography",
    kind: "research",
    cost: 400000,
    duration: 104,
    trancheCount: 3,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresStreaming: false,
    capability: "Coordinated aerial units that shorten company moves and lower shoot cost. Internal use only.",
    effects: { shootCostDisc: 0.07, shootWeekCut: 1 },
  },
  {
    id: "neural_edit_suite",
    name: "Neural Edit Suite",
    kind: "research",
    cost: 600000,
    duration: 156,
    trancheCount: 4,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresStreaming: false,
    capability: "In-house assembly tools that cut editing time and post spend. Internal use only.",
    effects: { postCostDisc: 0.08, postWeekCut: 1 },
  },
  {
    id: "legacy_likeness_vault",
    name: "Legacy Likeness Vault",
    kind: "research",
    cost: 700000,
    duration: 156,
    trancheCount: 4,
    licensable: true,
    licenseScope: "film",
    exhibitorLicensable: false,
    baseLicenseFee: 2600,
    requiresTechs: ["synthetic_performers"],
    requiresStreaming: false,
    provenFirst: true,
    controversy: { chance: 24, repHit: 2, trustHit: 3, flag: "likenessControversy" },
    capability: "Licensed likenesses of past performers. Each studio use can draw a modest public controversy.",
    effects: { qualityBonus: 3 },
  },
  {
    id: "dynamic_product_placement",
    name: "Dynamic Product Placement",
    kind: "research",
    cost: 450000,
    duration: 104,
    trancheCount: 3,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 2000,
    requiresTechs: [],
    requiresStreaming: false,
    provenFirst: true,
    capability: "Swappable in-scene brands that offset shoot cost and lift campaign reach.",
    effects: { shootCostDisc: 0.04, marketingLift: 0.05 },
  },
  {
    id: "hologram_premieres",
    name: "Hologram Premieres",
    kind: "research",
    cost: 500000,
    duration: 156,
    trancheCount: 4,
    licensable: true,
    licenseScope: "exhibitor",
    studioLicensable: false,
    exhibitorLicensable: true,
    baseLicenseFee: 2400,
    requiresTechs: [],
    requiresStreaming: false,
    provenFirst: true,
    useWhen: "theatrical",
    capability: "Holographic premiere events that lift theatrical openings. Licensed to cinema chains.",
    effects: { theatricalLift: 0.05 },
  },
  {
    id: "quantum_secure_distribution",
    name: "Quantum-Secure Distribution",
    kind: "research",
    cost: 350000,
    duration: 104,
    trancheCount: 3,
    licensable: true,
    licenseScope: "enterprise",
    exhibitorLicensable: true,
    baseLicenseFee: 1700,
    requiresTechs: ["forensic_watermark"],
    requiresStreaming: false,
    provenFirst: true,
    capability: "Hardened delivery that raises streaming and home-entertainment receipts after release.",
    effects: { streamRevLift: 0.05, homeRevLift: 0.04 },
  },
  {
    id: "branching_streaming_films",
    name: "Branching Streaming Films",
    kind: "research",
    cost: 400000,
    duration: 104,
    trancheCount: 3,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresStreaming: true,
    useWhen: "streaming",
    capability: "Viewer-choice streaming films for a studio that already runs its own service.",
    effects: { streamRevLift: 0.07 },
  },
  {
    id: "satellite_location_twins",
    name: "Satellite Location Twins",
    kind: "research",
    cost: 300000,
    duration: 104,
    trancheCount: 3,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresBuilt: ["digital_backlot"],
    requiresStreaming: false,
    capability: "Orbital location twins that cut location spend and widen international reach. Internal use only.",
    effects: { shootCostDisc: 0.06, intlReachBoost: 0.05 },
  },
  {
    id: "haptic_cinema",
    name: "Haptic Cinema",
    kind: "research",
    cost: 550000,
    duration: 156,
    trancheCount: 4,
    licensable: true,
    licenseScope: "exhibitor",
    studioLicensable: false,
    exhibitorLicensable: true,
    baseLicenseFee: 2600,
    requiresTechs: ["novux_immersion"],
    requiresStreaming: false,
    provenFirst: true,
    useWhen: "theatrical",
    capability: "Seat and auditorium haptics that lift theatrical play. Licensed to cinema chains.",
    effects: { theatricalLift: 0.04, qualityBonus: 1 },
  },
  {
    id: "volumetric_capture_arena",
    name: "Volumetric Capture Arena",
    kind: "facility",
    facilityType: "volumetric_capture_arena",
    category: "filming",
    cost: 500000,
    duration: 104,
    trancheCount: 3,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresStreaming: false,
    capability: "Full-volume capture arena. Research unlocks construction; the arena is built in Real Estate.",
    buildCost: 700000,
    buildWeeks: 78,
    upkeepWeekly: 1500,
    leaseWeekly: 1900,
    filmingSlots: 2,
    postSlots: 0,
    qualityBonus: 5,
    speedBonus: 0.05,
    costDiscount: 0.07,
    rentalRateWeekly: 1900,
  },
  {
    id: "zero_g_stage",
    name: "Zero-G Stage",
    kind: "facility",
    facilityType: "zero_g_stage",
    category: "filming",
    cost: 800000,
    duration: 156,
    trancheCount: 4,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresStreaming: false,
    capability: "Wire-free weightless stage for spectacle work. Research unlocks construction in Real Estate.",
    buildCost: 1000000,
    buildWeeks: 104,
    upkeepWeekly: 1700,
    leaseWeekly: 2200,
    filmingSlots: 2,
    postSlots: 0,
    qualityBonus: 5,
    speedBonus: 0.04,
    costDiscount: 0.06,
    rentalRateWeekly: 2200,
  },
  {
    id: "hologram_flagship_theater",
    name: "Hologram Flagship Theater",
    kind: "facility",
    facilityType: "hologram_flagship_theater",
    category: "exhibition",
    cost: 400000,
    duration: 104,
    trancheCount: 3,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresStreaming: false,
    capability: "Studio flagship house for holographic premieres. Research unlocks construction; theatrical lift applies after it opens.",
    buildCost: 600000,
    buildWeeks: 78,
    upkeepWeekly: 1200,
    leaseWeekly: 1600,
    filmingSlots: 0,
    postSlots: 1,
    qualityBonus: 2,
    speedBonus: 0.02,
    costDiscount: 0.02,
    theatricalLift: 0.05,
    rentalRateWeekly: 1600,
  },
  {
    id: "lights_out_post_campus",
    name: "Lights-Out Post Campus",
    kind: "facility",
    facilityType: "lights_out_post_campus",
    category: "post",
    cost: 600000,
    duration: 156,
    trancheCount: 4,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresStreaming: false,
    capability: "Unattended post campus with extra finishing slots. Research unlocks construction in Real Estate.",
    buildCost: 900000,
    buildWeeks: 104,
    upkeepWeekly: 1600,
    leaseWeekly: 2100,
    filmingSlots: 0,
    postSlots: 3,
    qualityBonus: 4,
    speedBonus: 0.08,
    costDiscount: 0.09,
    rentalRateWeekly: 2100,
  },
  {
    id: "autonomous_story_engine",
    name: "Autonomous Story Engine",
    kind: "research",
    cost: 8000000,
    duration: 260,
    trancheCount: 8,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresMoonshots: ["generative_pipeline", "real_time_final_pixel"],
    requiresStreaming: false,
    controversy: {
      chance: 30,
      repHit: 3,
      trustHit: 4,
      flag: "storyEngineBacklash",
      news: "Guilds staged a strike-style protest over Autonomous Story Engine use on ",
    },
    capability: "Studio-only story and production engine. Large cost and schedule cuts, with guild pushback on each film that uses it.",
    effects: { shootCostDisc: 0.14, postCostDisc: 0.14, shootWeekCut: 2, postWeekCut: 1 },
  },
  {
    id: "full_immersion_xr_venues",
    name: "Full-Immersion XR Venues",
    kind: "research",
    cost: 9000000,
    duration: 260,
    trancheCount: 8,
    licensable: true,
    licenseScope: "exhibitor",
    studioLicensable: false,
    exhibitorLicensable: true,
    baseLicenseFee: 5200,
    requiresTechs: [],
    requiresMoonshots: ["haptic_cinema", "hologram_premieres"],
    requiresStreaming: false,
    provenFirst: true,
    useWhen: "theatrical",
    capability: "Full-immersion theater venues that lift theatrical play. Licensed to cinema chains.",
    effects: { theatricalLift: 0.08 },
  },
  {
    id: "orbital_studio_station",
    name: "Orbital Studio Station",
    kind: "facility",
    facilityType: "orbital_studio_station",
    category: "filming",
    cost: 6000000,
    duration: 208,
    trancheCount: 8,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresBuilt: ["zero_g_stage"],
    requiresStreaming: false,
    capability: "Orbital spectacle stages. Research unlocks construction; the station is built in Real Estate.",
    buildCost: 12000000,
    buildWeeks: 208,
    upkeepWeekly: 7200,
    leaseWeekly: 9600,
    filmingSlots: 3,
    postSlots: 0,
    qualityBonus: 7,
    speedBonus: 0.06,
    costDiscount: 0.08,
    rentalRateWeekly: 9600,
  },
  {
    id: "fusion_studio_campus",
    name: "Fusion-Powered Studio Campus",
    kind: "facility",
    facilityType: "fusion_studio_campus",
    category: "post",
    cost: 7000000,
    duration: 260,
    trancheCount: 8,
    licensable: false,
    licenseScope: "enterprise",
    exhibitorLicensable: false,
    baseLicenseFee: 0,
    requiresTechs: [],
    requiresBuilt: ["lights_out_post_campus"],
    requiresStreaming: false,
    capability: "Fusion-powered campus that cuts facility operating costs and adds post capacity. Research unlocks construction in Real Estate.",
    buildCost: 10000000,
    buildWeeks: 208,
    upkeepWeekly: 5800,
    leaseWeekly: 7800,
    filmingSlots: 0,
    postSlots: 4,
    qualityBonus: 3,
    speedBonus: 0.05,
    costDiscount: 0.04,
    facilityUpkeepDisc: 0.12,
    rentalRateWeekly: 7800,
  },
];

export const MOONSHOT_MAP = Object.fromEntries(MOONSHOTS.map((t) => [t.id, t]));
export const MOONSHOT_FACILITY_TYPES = MOONSHOTS.filter((t) => t.kind === "facility").map((t) => t.facilityType);
export const MOONSHOT_LEASE_CAP = 0.5;
export const MOONSHOT_POACH_GRACE_WEEKS = 3;
export const BACKLOT_LIBRARY_CAP = 52;

export function isMoonshotTech(techId) {
  return Boolean(MOONSHOT_MAP[techId]);
}

export function isMoonshotFacilityType(type) {
  return MOONSHOT_FACILITY_TYPES.includes(type);
}

export function moonshotFacilitySpec(type) {
  return MOONSHOTS.find((t) => t.facilityType === type) || null;
}

export function playerOwnsStreamingService(s) {
  return Boolean(s?.empire?.service);
}

function emptyProject(spec) {
  return {
    id: spec.id,
    researching: false,
    paused: false,
    awaitingTranche: false,
    unlocked: false,
    weeksLeft: spec.duration,
    totalWeeks: spec.duration,
    weeksDone: 0,
    tranchesPaid: 0,
    trancheCount: spec.trancheCount,
    spent: 0,
    pausedWeeks: 0,
    lastEvent: "",
    unlockedWeek: null,
    startedWeek: null,
  };
}

export function initMoonshots(s) {
  if (!s.moonshots) {
    s.moonshots = {
      projects: {},
      provenFilms: {},
      nextLeaseId: 1,
    };
  }
  const m = s.moonshots;
  if (!m.projects || typeof m.projects !== "object") m.projects = {};
  if (!m.provenFilms || typeof m.provenFilms !== "object") m.provenFilms = {};
  if (typeof m.nextLeaseId !== "number") m.nextLeaseId = 1;
  for (const spec of MOONSHOTS) {
    if (!m.projects[spec.id]) m.projects[spec.id] = emptyProject(spec);
    const p = m.projects[spec.id];
    if (typeof p.researching !== "boolean") p.researching = false;
    if (typeof p.paused !== "boolean") p.paused = false;
    if (typeof p.awaitingTranche !== "boolean") p.awaitingTranche = false;
    if (typeof p.unlocked !== "boolean") p.unlocked = false;
    if (typeof p.weeksLeft !== "number") p.weeksLeft = spec.duration;
    if (typeof p.totalWeeks !== "number") p.totalWeeks = spec.duration;
    if (typeof p.weeksDone !== "number") p.weeksDone = Math.max(0, (p.totalWeeks || spec.duration) - (p.weeksLeft || 0));
    if (typeof p.tranchesPaid !== "number") p.tranchesPaid = 0;
    if (typeof p.trancheCount !== "number") p.trancheCount = spec.trancheCount;
    if (typeof p.spent !== "number") p.spent = 0;
    if (typeof p.pausedWeeks !== "number") p.pausedWeeks = 0;
    if (typeof p.lastEvent !== "string") p.lastEvent = "";
    if (typeof m.provenFilms[spec.id] !== "number") m.provenFilms[spec.id] = 0;
  }
  if (s.novux?.techs) {
    for (const spec of MOONSHOTS) {
      if (!s.novux.techs[spec.id]) {
        s.novux.techs[spec.id] = {
          id: spec.id,
          unlocked: Boolean(m.projects[spec.id].unlocked),
          level: m.projects[spec.id].unlocked ? 1 : 0,
          researching: Boolean(m.projects[spec.id].researching),
          weeksLeft: m.projects[spec.id].weeksLeft,
          totalWeeks: m.projects[spec.id].totalWeeks,
          unlockedWeek: m.projects[spec.id].unlockedWeek,
        };
      } else if (m.projects[spec.id].unlocked) {
        s.novux.techs[spec.id].unlocked = true;
        s.novux.techs[spec.id].level = Math.max(1, s.novux.techs[spec.id].level || 0);
      }
    }
  }
  return m;
}

export function isMoonshotUnlocked(s, id) {
  const p = s?.moonshots?.projects?.[id];
  if (p && typeof p.unlocked === "boolean") return p.unlocked;
  return Boolean(initMoonshots(s).projects[id]?.unlocked);
}

export function moonshotProvenCount(s, id) {
  const n = s?.moonshots?.provenFilms?.[id];
  if (typeof n === "number") return Math.max(0, n);
  return Math.max(0, initMoonshots(s).provenFilms[id] || 0);
}

export function moonshotHasBuiltFacility(s, type) {
  return (s.realEstate?.assets || []).some(
    (a) => a.type === type && a.ownership === "Owned" && a.status === "Operational",
  );
}

export function moonshotPrereqStatus(s, spec) {
  const missing = [];
  for (const techId of spec.requiresTechs || []) {
    if (!s.novux?.techs?.[techId]?.unlocked) missing.push(techId);
  }
  for (const moonId of spec.requiresMoonshots || []) {
    if (!isMoonshotUnlocked(s, moonId)) missing.push(moonId);
  }
  for (const type of spec.requiresBuilt || []) {
    if (!moonshotHasBuiltFacility(s, type)) missing.push("built:" + type);
  }
  if (spec.requiresStreaming && !playerOwnsStreamingService(s)) missing.push("streaming_service");
  return { ok: missing.length === 0, missing };
}

export function moonshotCompletedCount(s) {
  const m = initMoonshots(s);
  return MOONSHOTS.filter((spec) => m.projects[spec.id]?.unlocked).length;
}

export function moonshotCatalogSize() {
  return MOONSHOTS.length;
}

export function trancheAmount(spec) {
  return Math.max(1, Math.round(spec.cost / spec.trancheCount));
}

function syncNovuxTech(s, project) {
  if (!s.novux?.techs) return;
  const entry = s.novux.techs[project.id] || (s.novux.techs[project.id] = { id: project.id });
  entry.unlocked = Boolean(project.unlocked);
  entry.level = project.unlocked ? 1 : 0;
  entry.researching = Boolean(project.researching);
  entry.weeksLeft = project.weeksLeft;
  entry.totalWeeks = project.totalWeeks;
  entry.unlockedWeek = project.unlockedWeek;
}

function charge(s, pay, availableCash, amount, label) {
  if (!s.rules?.unlimited) {
    check(amount <= availableCash, "Insufficient available cash for " + label);
  } else if (amount > availableCash) {
    pay(s, null, "Sandbox capital", amount - availableCash);
  }
  pay(s, null, label, -amount);
}

function applyTrancheRoll(s, spec, project, trancheIndex) {
  const roll = moonshotRoll(s, 40 + hashId(spec.id) + trancheIndex * 17, 100);
  if (roll < 18) {
    const add = 3;
    project.weeksLeft += add;
    project.totalWeeks += add;
    project.lastEvent = "Stall · +" + add + " weeks";
    news(s, spec.name + " research stalled after a funding tranche (+" + add + " weeks).");
    return "stall";
  }
  if (roll < 36) {
    const cut = Math.min(3, Math.max(0, project.weeksLeft - 1));
    project.weeksLeft -= cut;
    project.totalWeeks = Math.max(project.weeksDone + project.weeksLeft, project.totalWeeks - cut);
    project.lastEvent = cut ? "Breakthrough · −" + cut + " weeks" : "Steady progress";
    if (cut) news(s, spec.name + " research broke through after a funding tranche (−" + cut + " weeks).");
    return "breakthrough";
  }
  project.lastEvent = "Steady progress";
  return "steady";
}

function trancheDue(project) {
  if (project.tranchesPaid >= project.trancheCount) return false;
  const span = Math.max(1, project.totalWeeks);
  const dueAt = Math.floor((span * project.tranchesPaid) / project.trancheCount);
  return project.weeksDone >= dueAt;
}

function completeResearch(s, spec, project) {
  project.researching = false;
  project.paused = false;
  project.awaitingTranche = false;
  project.unlocked = true;
  project.weeksLeft = 0;
  project.unlockedWeek = s.week || 0;
  project.lastEvent = spec.kind === "facility" ? "Research complete · ready to build" : "Research complete";
  syncNovuxTech(s, project);
  news(
    s,
    spec.kind === "facility"
      ? spec.name + " research is complete. Build the facility in Real Estate."
      : spec.name + " research is complete.",
  );
}

export function startMoonshotResearch(s, id, pay, availableCash) {
  const m = initMoonshots(s);
  const spec = MOONSHOT_MAP[id];
  check(spec, "Unknown moonshot");
  const project = m.projects[id];
  check(!project.unlocked, spec.name + " is already researched");
  check(!project.researching, spec.name + " is already in research");
  const prereq = moonshotPrereqStatus(s, spec);
  check(prereq.ok, spec.name + " needs its prerequisites first");
  const amount = trancheAmount(spec);
  charge(s, pay, availableCash, amount, "Moonshot R&D · " + spec.name + " · tranche 1");
  project.researching = true;
  project.paused = false;
  project.awaitingTranche = false;
  project.weeksLeft = spec.duration;
  project.totalWeeks = spec.duration;
  project.weeksDone = 0;
  project.tranchesPaid = 1;
  project.trancheCount = spec.trancheCount;
  project.spent = amount;
  project.pausedWeeks = 0;
  project.startedWeek = s.week || 0;
  applyTrancheRoll(s, spec, project, 1);
  syncNovuxTech(s, project);
  news(s, s.studio + " opened " + spec.name + " research (" + spec.trancheCount + " funding tranches).");
  return project;
}

export function fundMoonshotTranche(s, id, pay, availableCash) {
  const m = initMoonshots(s);
  const spec = MOONSHOT_MAP[id];
  check(spec, "Unknown moonshot");
  const project = m.projects[id];
  check(project.researching, spec.name + " is not in research");
  check(project.awaitingTranche, spec.name + " is not waiting on a funding tranche");
  check(project.tranchesPaid < project.trancheCount, spec.name + " is fully funded");
  const amount = trancheAmount(spec);
  const next = project.tranchesPaid + 1;
  charge(s, pay, availableCash, amount, "Moonshot R&D · " + spec.name + " · tranche " + next);
  project.tranchesPaid = next;
  project.spent += amount;
  project.awaitingTranche = false;
  project.paused = false;
  project.pausedWeeks = 0;
  applyTrancheRoll(s, spec, project, next);
  if (project.weeksLeft <= 0 && project.tranchesPaid >= project.trancheCount) completeResearch(s, spec, project);
  else syncNovuxTech(s, project);
  return project;
}

export function pauseMoonshotResearch(s, id) {
  const spec = MOONSHOT_MAP[id];
  check(spec, "Unknown moonshot");
  const project = initMoonshots(s).projects[id];
  check(project.researching, spec.name + " is not in research");
  check(!project.paused, spec.name + " research is already paused");
  project.paused = true;
  project.lastEvent = "Paused · rival studios may poach lead researchers";
  news(s, spec.name + " research paused. Rival studios may poach the lead researchers if funding stays stopped.");
  return project;
}

export function resumeMoonshotResearch(s, id) {
  const spec = MOONSHOT_MAP[id];
  check(spec, "Unknown moonshot");
  const project = initMoonshots(s).projects[id];
  check(project.researching, spec.name + " is not in research");
  check(project.paused, spec.name + " research is not paused");
  check(!project.awaitingTranche, "Fund the next tranche before resuming " + spec.name);
  project.paused = false;
  project.pausedWeeks = 0;
  project.lastEvent = "Research resumed";
  news(s, spec.name + " research resumed.");
  return project;
}

function applyPoach(s, spec, project) {
  const setback = 8;
  project.weeksLeft += setback;
  project.totalWeeks += setback;
  project.weeksDone = Math.max(0, project.weeksDone - 4);
  project.lastEvent = "Researchers poached · −progress, +" + setback + " weeks";
  news(s, "A rival studio poached lead researchers from " + spec.name + ". Progress slipped.");
}

export function moonshotWeek(s, pay) {
  const m = initMoonshots(s);
  for (const spec of MOONSHOTS) {
    const project = m.projects[spec.id];
    if (!project.researching || project.unlocked) continue;
    const fundingStopped = project.paused || project.awaitingTranche;
    if (fundingStopped) {
      project.pausedWeeks = (project.pausedWeeks || 0) + 1;
      if (project.pausedWeeks === 1) {
        project.lastEvent = "Funding stopped · rival studios may poach lead researchers";
      }
      if (project.pausedWeeks > MOONSHOT_POACH_GRACE_WEEKS) {
        const chance = moonshotRoll(s, 90 + hashId(spec.id), 100);
        if (chance < 22) applyPoach(s, spec, project);
      }
      continue;
    }
    project.weeksLeft = Math.max(0, (project.weeksLeft || 1) - 1);
    project.weeksDone += 1;
    if (project.tranchesPaid < project.trancheCount && trancheDue(project) && project.weeksLeft > 0) {
      project.awaitingTranche = true;
      project.lastEvent = "Tranche " + (project.tranchesPaid + 1) + " due · fund to continue";
      news(s, spec.name + " needs the next funding tranche before research can continue.");
      syncNovuxTech(s, project);
      continue;
    }
    if (project.weeksLeft <= 0) {
      if (project.tranchesPaid < project.trancheCount) {
        project.awaitingTranche = true;
        project.weeksLeft = 0;
        project.lastEvent = "Final tranche due · fund to finish";
        news(s, spec.name + " needs the final funding tranche to finish.");
      } else {
        completeResearch(s, spec, project);
      }
    } else {
      syncNovuxTech(s, project);
    }
  }
  growDigitalBacklotLibraries(s);
  expireMoonshotLeases(s);
  void pay;
}

export function moonshotBuildCount(s, type) {
  return (s.realEstate?.assets || []).filter((a) => a.type === type && a.ownership === "Owned").length;
}

export function moonshotBuildQuote(s, type) {
  const spec = moonshotFacilitySpec(type);
  check(spec, "Unknown moonshot facility");
  const built = moonshotBuildCount(s, type);
  const factor = Math.max(0.5, 1 - built * 0.2);
  return {
    cost: Math.max(1, Math.round(spec.buildCost * factor)),
    weeks: spec.buildWeeks,
    repeat: built > 0,
    factor,
  };
}

export function moonshotFacilityUnlocked(s, type) {
  const spec = moonshotFacilitySpec(type);
  return Boolean(spec && isMoonshotUnlocked(s, spec.id));
}

function operationalMoonshotAssets(s, type) {
  return (s.realEstate?.assets || []).filter(
    (a) => a.type === type && a.ownership === "Owned" && a.status === "Operational",
  );
}

export function moonshotLeasedShare(s, assetId) {
  const leases = s.realEstate?.moonshotLeases || [];
  const share = leases
    .filter((l) => String(l.assetId) === String(assetId) && (l.weeksRemaining ?? 1) > 0)
    .reduce((n, l) => n + Math.max(0, Number(l.share) || 0), 0);
  return Math.min(MOONSHOT_LEASE_CAP, Math.round(share * 1000) / 1000);
}

export function moonshotInternalShare(s, asset) {
  if (!asset) return 0;
  return Math.max(0, 1 - moonshotLeasedShare(s, asset.id));
}

function facilityBenefitScale(s, type) {
  const assets = operationalMoonshotAssets(s, type);
  if (!assets.length) return 0;
  if (type === "studio_supercomputer") {
    let scale = 0;
    assets.forEach((asset, idx) => {
      scale += moonshotInternalShare(s, asset) * Math.pow(0.5, idx);
    });
    return scale;
  }
  if (type === "digital_backlot") {
    return assets.reduce((n, asset) => {
      const library = Math.min(BACKLOT_LIBRARY_CAP, Math.max(0, asset.locationLibrary || 0));
      const grown = 0.35 + 0.65 * (library / BACKLOT_LIBRARY_CAP);
      return n + moonshotInternalShare(s, asset) * grown;
    }, 0);
  }
  return assets.reduce((n, asset) => n + moonshotInternalShare(s, asset), 0);
}

function moonshotUseApplies(spec, f = {}) {
  if (spec.useWhen === "theatrical") return (f.strategy || "Wide") !== "Streaming";
  if (spec.useWhen === "streaming") return f.strategy === "Streaming" || Boolean(f.original);
  return true;
}

function addEffects(target, fx = {}, scale = 1) {
  if (!fx || scale <= 0) return;
  target.shootCostDisc += (fx.shootCostDisc || 0) * scale;
  target.shootWeekCut += (fx.shootWeekCut || 0) * scale;
  target.postCostDisc += (fx.postCostDisc || 0) * scale;
  target.postWeekCut += (fx.postWeekCut || 0) * scale;
  target.qualityBonus += (fx.qualityBonus || 0) * scale;
  target.intlReachBoost += (fx.intlReachBoost || 0) * scale;
  target.forecastPrecision += (fx.forecastPrecision || 0) * scale;
  target.streamRevLift += (fx.streamRevLift || 0) * scale;
  target.homeRevLift += (fx.homeRevLift || 0) * scale;
  target.marketingLift += (fx.marketingLift || 0) * scale;
  target.theatricalLift += (fx.theatricalLift || 0) * scale;
  target.facilityUpkeepDisc += (fx.facilityUpkeepDisc || 0) * scale;
}

export function moonshotProductionModifiers(s, f = {}) {
  initMoonshots(s);
  const totals = {
    shootCostDisc: 0,
    shootWeekCut: 0,
    postCostDisc: 0,
    postWeekCut: 0,
    qualityBonus: 0,
    intlReachBoost: 0,
    forecastPrecision: 0,
    streamRevLift: 0,
    homeRevLift: 0,
    marketingLift: 0,
    theatricalLift: 0,
    facilityUpkeepDisc: 0,
  };

  for (const spec of MOONSHOTS) {
    if (spec.kind !== "research") continue;
    if (!isMoonshotUnlocked(s, spec.id)) continue;
    if (spec.requiresStreaming && !playerOwnsStreamingService(s)) continue;
    if (!moonshotUseApplies(spec, f)) continue;
    addEffects(totals, spec.effects);
  }

  for (const spec of MOONSHOTS) {
    if (spec.kind !== "facility" || !spec.facilityUpkeepDisc) continue;
    const assets = operationalMoonshotAssets(s, spec.facilityType);
    const scale = assets.reduce((n, asset) => n + moonshotInternalShare(s, asset), 0);
    if (scale > 0) totals.facilityUpkeepDisc += spec.facilityUpkeepDisc * Math.min(1, scale);
  }

  return {
    shootCostDisc: Math.round(totals.shootCostDisc * 1000) / 1000,
    shootWeekCut: Math.round(totals.shootWeekCut),
    postCostDisc: Math.round(totals.postCostDisc * 1000) / 1000,
    postWeekCut: Math.round(totals.postWeekCut),
    qualityBonus: Math.round(totals.qualityBonus * 10) / 10,
    intlReachBoost: Math.round(totals.intlReachBoost * 1000) / 1000,
    forecastPrecision: totals.forecastPrecision,
    streamRevLift: Math.round(totals.streamRevLift * 1000) / 1000,
    homeRevLift: Math.round(totals.homeRevLift * 1000) / 1000,
    marketingLift: Math.round(totals.marketingLift * 1000) / 1000,
    theatricalLift: Math.round(totals.theatricalLift * 1000) / 1000,
    facilityUpkeepDisc: Math.round(totals.facilityUpkeepDisc * 1000) / 1000,
  };
}

export function recordMoonshotFilmUse(s, f) {
  const m = initMoonshots(s);
  if (!f || f.company != null) return;
  const used = [];
  for (const spec of MOONSHOTS) {
    if (spec.kind !== "research") continue;
    if (!isMoonshotUnlocked(s, spec.id)) continue;
    if (spec.requiresStreaming && !playerOwnsStreamingService(s)) continue;
    if (!moonshotUseApplies(spec, f)) continue;
    used.push(spec.id);
  }
  f.moonshotsUsed = used;
  for (const id of used) {
    m.provenFilms[id] = (m.provenFilms[id] || 0) + 1;
  }
  if (used.includes("generative_pipeline")) {
    const roll = moonshotRoll(s, 120 + (f.id || 0), 100);
    if (roll < 28) {
      s.rep = clamp((s.rep || 0) - 3);
      s.trust = clamp((s.trust || 50) - 4);
      news(s, "Guilds protested generative tools on " + (f.title || "a studio film") + ".");
      f.guildBacklash = true;
    }
  }
  if (used.includes("synthetic_performers")) {
    const roll = moonshotRoll(s, 140 + (f.id || 0), 100);
    if (roll < 32) {
      s.rep = clamp((s.rep || 0) - 4);
      s.trust = clamp((s.trust || 50) - 5);
      news(s, "Synthetic performers on " + (f.title || "a studio film") + " drew a public controversy.");
      f.syntheticControversy = true;
    }
  }
  for (const spec of MOONSHOTS) {
    if (!spec.controversy || !used.includes(spec.id)) continue;
    const roll = moonshotRoll(s, 160 + hashId(spec.id) + (f.id || 0), 100);
    if (roll < (spec.controversy.chance || 0)) {
      s.rep = clamp((s.rep || 0) - (spec.controversy.repHit || 0));
      s.trust = clamp((s.trust || 50) - (spec.controversy.trustHit || 0));
      news(
        s,
        spec.controversy.news
          ? spec.controversy.news + (f.title || "a studio film") + "."
          : spec.name + " on " + (f.title || "a studio film") + " drew a public controversy.",
      );
      if (spec.controversy.flag) f[spec.controversy.flag] = true;
    }
  }
}

function growDigitalBacklotLibraries(s) {
  for (const asset of s.realEstate?.assets || []) {
    if (asset.type !== "digital_backlot" || asset.status !== "Operational") continue;
    asset.locationLibrary = Math.min(BACKLOT_LIBRARY_CAP, (asset.locationLibrary || 0) + 1);
  }
}

function expireMoonshotLeases(s) {
  const re = s.realEstate;
  if (!re || !Array.isArray(re.moonshotLeases)) return;
  const week = s.week || 0;
  re.moonshotLeases = re.moonshotLeases.filter((lease) => {
    lease.weeksRemaining = Math.max(0, (lease.expiryWeek ?? week) - week);
    return lease.weeksRemaining > 0;
  });
}

export function quoteMoonshotLease(s, { assetId, share = 0.5, companyIndex = 0, termWeeks = 12 } = {}) {
  const asset = (s.realEstate?.assets || []).find((a) => String(a.id) === String(assetId));
  check(asset && isMoonshotFacilityType(asset.type), "Choose a built moonshot facility");
  check(asset.status === "Operational" && asset.ownership === "Owned", "The facility must be built and owned");
  const spec = moonshotFacilitySpec(asset.type);
  const requested = clamp(Number(share) || 0, 0.05, MOONSHOT_LEASE_CAP);
  const used = moonshotLeasedShare(s, asset.id);
  const open = Math.max(0, MOONSHOT_LEASE_CAP - used);
  check(open >= 0.05, spec.name + " is already leased at the 50% capacity cap");
  const leasedShare = Math.min(requested, open);
  const weeks = Math.max(4, Math.min(52, Math.round(Number(termWeeks) || 12)));
  const weeklyRent = Math.max(25, Math.round((spec.leaseWeekly || 1000) * leasedShare));
  const partner = (s.companies || [])[+companyIndex];
  return {
    assetId: asset.id,
    assetName: asset.name,
    facilityType: asset.type,
    facilityName: spec.name,
    share: Math.round(leasedShare * 1000) / 1000,
    openShare: Math.round(open * 1000) / 1000,
    termWeeks: weeks,
    weeklyRent,
    companyIndex: +companyIndex,
    partnerName: partner?.label || "Rival studio",
  };
}

export function leaseMoonshotCapacity(s, d, pay) {
  const quote = quoteMoonshotLease(s, d);
  const re = s.realEstate;
  if (!Array.isArray(re.moonshotLeases)) re.moonshotLeases = [];
  const lease = {
    id: re.nextMoonshotLeaseId || initMoonshots(s).nextLeaseId++,
    assetId: quote.assetId,
    tenantId: quote.companyIndex,
    tenant: quote.partnerName,
    share: quote.share,
    weeklyRent: quote.weeklyRent,
    startWeek: s.week || 0,
    termWeeks: quote.termWeeks,
    expiryWeek: (s.week || 0) + quote.termWeeks,
    weeksRemaining: quote.termWeeks,
  };
  re.nextMoonshotLeaseId = (re.nextMoonshotLeaseId || 1) + 1;
  re.moonshotLeases.push(lease);
  news(
    s,
    quote.partnerName +
      " leased " +
      Math.round(quote.share * 100) +
      "% of " +
      quote.assetName +
      " for " +
      quote.termWeeks +
      " weeks.",
  );
  void pay;
  return lease;
}

export function collectMoonshotLeaseIncome(s, pay) {
  const re = s.realEstate;
  if (!re || !Array.isArray(re.moonshotLeases)) return 0;
  let total = 0;
  for (const lease of re.moonshotLeases) {
    if ((lease.weeksRemaining ?? 1) <= 0) continue;
    const rent = Math.max(0, Math.round(lease.weeklyRent || 0));
    if (rent > 0) {
      pay(s, null, "Real estate · Moonshot lease (" + lease.tenant + ")", rent);
      total += rent;
      re.totalRentalIncome = (re.totalRentalIncome || 0) + rent;
      re.weeklyRentalLast = (re.weeklyRentalLast || 0) + rent;
    }
  }
  return total;
}

export function terminateMoonshotLease(s, leaseId) {
  const re = s.realEstate;
  check(re && Array.isArray(re.moonshotLeases), "No moonshot leases");
  const idx = re.moonshotLeases.findIndex((l) => String(l.id) === String(leaseId));
  check(idx >= 0, "Lease not found");
  const [lease] = re.moonshotLeases.splice(idx, 1);
  news(s, "Ended the rival lease on moonshot facility capacity (" + lease.tenant + ").");
  return lease;
}

export function moonshotAction(s, a, d, pay, availableCash) {
  switch (a) {
    case "startMoonshotResearch":
      startMoonshotResearch(s, d.techId || d.id, pay, availableCash);
      return true;
    case "fundMoonshotTranche":
      fundMoonshotTranche(s, d.techId || d.id, pay, availableCash);
      return true;
    case "pauseMoonshotResearch":
      pauseMoonshotResearch(s, d.techId || d.id);
      return true;
    case "resumeMoonshotResearch":
      resumeMoonshotResearch(s, d.techId || d.id);
      return true;
    case "leaseMoonshotCapacity":
      leaseMoonshotCapacity(
        s,
        {
          assetId: d.assetId || d.id,
          share: d.share != null && d.share !== "" ? Number(d.share) : 0.5,
          companyIndex: d.companyIndex != null && d.companyIndex !== "" ? +d.companyIndex : 0,
          termWeeks: d.termWeeks != null && d.termWeeks !== "" ? +d.termWeeks : 12,
        },
        pay,
      );
      return true;
    case "terminateMoonshotLease":
      terminateMoonshotLease(s, d.id);
      return true;
    default:
      return false;
  }
}

export function moonshotCatalogRows(s) {
  const m = initMoonshots(s);
  return MOONSHOTS.map((spec) => ({ spec, project: m.projects[spec.id], prereq: moonshotPrereqStatus(s, spec) }));
}
