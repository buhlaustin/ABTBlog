import { check, clamp, date, news, sum } from "./world.js";

export const MAX_FACILITY = 10;

export const VIRTUAL_STAGES = [
  {
    tier: 0,
    name: "Practical Stages Only",
    cost: 0,
    upkeep: 0,
    costDiscount: 0,
    weekReduction: 0,
    qualityBonus: 0,
    bonusStages: 0,
    description: "Traditional soundstages and location shoots.",
  },
  {
    tier: 1,
    name: "LED Volume Stage",
    cost: 12000,
    upkeep: 120,
    costDiscount: 0.08,
    weekReduction: 1,
    qualityBonus: 3,
    bonusStages: 0,
    description:
      "In-camera LED backdrop stage: -8% shoot cost, -1 filming week, +3 visual craft.",
  },
  {
    tier: 2,
    name: "Dual LED Volume Complex",
    cost: 35000,
    upkeep: 280,
    costDiscount: 0.15,
    weekReduction: 2,
    qualityBonus: 6,
    bonusStages: 0,
    description:
      "Multi-stage virtual backlot: -15% shoot cost, -2 filming weeks, +6 visual craft.",
  },
  {
    tier: 3,
    name: "Novux Sphere",
    cost: 90000,
    upkeep: 550,
    costDiscount: 0.22,
    weekReduction: 3,
    qualityBonus: 10,
    bonusStages: 1,
    description:
      "Flagship 360-degree volumetric Novux Sphere stage: -22% shoot cost, -3 filming weeks, +10 visual craft, +1 virtual soundstage.",
  },
];

export const PRODUCER_ROSTER = [
  {
    id: 0,
    name: "Elena Vance",
    genre: "Action",
    secondary: "Fantasy",
    skill: 92,
    budgetControl: 90,
    fee: 1400,
    rep: 91,
    bio: "Veteran tentpole line producer known for keeping $200M shoots on schedule.",
  },
  {
    id: 1,
    name: "Marcus Sterling",
    genre: "Drama",
    secondary: "Thriller",
    skill: 88,
    budgetControl: 84,
    fee: 950,
    rep: 89,
    bio: "Prestige awards producer with deep festival and guild relationships.",
  },
  {
    id: 2,
    name: "Priya Nair",
    genre: "Fantasy",
    secondary: "Action",
    skill: 85,
    budgetControl: 88,
    fee: 820,
    rep: 82,
    bio: "Franchise architect specializing in multi-unit VFX pipelines.",
  },
  {
    id: 3,
    name: "Devon Brooks",
    genre: "Horror",
    secondary: "Thriller",
    skill: 84,
    budgetControl: 94,
    fee: 480,
    rep: 80,
    bio: "Micro-budget specialist who routinely delivers high-margin thrillers.",
  },
  {
    id: 4,
    name: "Claire Moreau",
    genre: "Comedy",
    secondary: "Drama",
    skill: 81,
    budgetControl: 82,
    fee: 520,
    rep: 78,
    bio: "Ensemble comedy producer skilled at wrangling improvisational casts.",
  },
  {
    id: 5,
    name: "Kenji Takahashi",
    genre: "Action",
    secondary: "Thriller",
    skill: 87,
    budgetControl: 86,
    fee: 900,
    rep: 85,
    bio: "International co-production veteran with global stunt unit expertise.",
  },
  {
    id: 6,
    name: "Hannah Lindqvist",
    genre: "Drama",
    secondary: "Horror",
    skill: 83,
    budgetControl: 79,
    fee: 580,
    rep: 84,
    bio: "Auteur-friendly producer who protects ambitious creative visions.",
  },
  {
    id: 7,
    name: "Rafael Ortiz",
    genre: "Fantasy",
    secondary: "Comedy",
    skill: 79,
    budgetControl: 85,
    fee: 460,
    rep: 75,
    bio: "Family blockbuster producer adept at tight holiday turnarounds.",
  },
  {
    id: 8,
    name: "Tessa Holloway",
    genre: "Thriller",
    secondary: "Drama",
    skill: 76,
    budgetControl: 83,
    fee: 380,
    rep: 74,
    bio: "Sharp mid-budget fixer who eliminates third-act schedule slippage.",
  },
  {
    id: 9,
    name: "Omar Al-Mansoor",
    genre: "Action",
    secondary: "Drama",
    skill: 90,
    budgetControl: 89,
    fee: 1180,
    rep: 88,
    bio: "Global location and studio infrastructure producer.",
  },
  {
    id: 10,
    name: "Nadia Kowalski",
    genre: "Horror",
    secondary: "Fantasy",
    skill: 74,
    budgetControl: 87,
    fee: 320,
    rep: 71,
    bio: "Genre specialist with a track record of breakout festival sales.",
  },
  {
    id: 11,
    name: "Grant Callahan",
    genre: "Comedy",
    secondary: "Action",
    skill: 77,
    budgetControl: 80,
    fee: 410,
    rep: 73,
    bio: "Crowd-pleasing commercial producer with strong studio relations.",
  },
];

export function initFacilities(s) {
  if (!s) return s;
  if (!s.facilities || typeof s.facilities !== "object") {
    s.facilities = {
      soundstages: 2,
      crews: 2,
      postFacilities: 2,
      virtualStage: 0,
      invested: 0,
    };
  } else {
    s.facilities.soundstages = Math.max(
      2,
      Math.min(MAX_FACILITY, Number(s.facilities.soundstages) || 2),
    );
    s.facilities.crews = Math.max(
      2,
      Math.min(MAX_FACILITY, Number(s.facilities.crews) || 2),
    );
    s.facilities.postFacilities = Math.max(
      2,
      Math.min(MAX_FACILITY, Number(s.facilities.postFacilities) || 2),
    );
    s.facilities.virtualStage = Math.max(
      0,
      Math.min(
        VIRTUAL_STAGES.length - 1,
        Number(s.facilities.virtualStage) || 0,
      ),
    );
    s.facilities.invested = Math.max(0, Number(s.facilities.invested) || 0);
  }
  return s.facilities;
}

export function initProducers(s) {
  if (!s) return s;
  if (!Array.isArray(s.producers) || !s.producers.length) {
    s.producers = PRODUCER_ROSTER.map((p) => ({
      ...p,
      until: 0,
      job: null,
      credits: [],
    }));
  }
  return s.producers;
}

export function virtualStageInfo(s) {
  const tier = initFacilities(s).virtualStage || 0;
  return VIRTUAL_STAGES[tier] || VIRTUAL_STAGES[0];
}

export function filmingCapacity(s) {
  const f = initFacilities(s);
  const vs = virtualStageInfo(s);
  return Math.min(f.soundstages + (vs.bonusStages || 0), f.crews);
}

export function postCapacity(s) {
  return initFacilities(s).postFacilities;
}

export function activeFilming(s) {
  return (s.films || []).filter((f) => f.stage === "Filming" && !f.hold).length;
}

export function activePost(s) {
  return (s.films || []).filter((f) => f.stage === "Finishing" && !f.hold)
    .length;
}

export function facilityUpgradeCost(s, kind) {
  const f = initFacilities(s);
  if (kind === "virtualStage") {
    const next = VIRTUAL_STAGES[f.virtualStage + 1];
    return next ? next.cost : null;
  }
  const current = f[kind];
  if (current == null || current >= MAX_FACILITY) return null;
  const base =
    kind === "soundstages" ? 3500 : kind === "crews" ? 2800 : 2400;
  const rate =
    kind === "soundstages" ? 1.45 : kind === "crews" ? 1.4 : 1.38;
  return Math.round(base * Math.pow(rate, Math.max(0, current - 2)));
}

export function facilityWeeklyUpkeep(s) {
  const f = initFacilities(s);
  const stageUpkeep = Math.max(0, f.soundstages - 2) * 45;
  const crewUpkeep = Math.max(0, f.crews - 2) * 35;
  const postUpkeep = Math.max(0, f.postFacilities - 2) * 30;
  const virtualUpkeep = virtualStageInfo(s).upkeep || 0;
  return stageUpkeep + crewUpkeep + postUpkeep + virtualUpkeep;
}

export function upgradeFacility(s, kind, pay, availableCash) {
  const f = initFacilities(s);
  check(
    ["soundstages", "crews", "postFacilities", "virtualStage"].includes(kind),
    "Choose a valid studio facility",
  );
  const cost = facilityUpgradeCost(s, kind);
  check(cost != null, "Facility is already at maximum tier");
  if (!s.rules?.unlimited)
    check(cost <= availableCash, "Insufficient available cash for expansion");
  else if (cost > availableCash)
    pay(s, null, "Sandbox capital", cost - availableCash);
  if (kind === "virtualStage") {
    f.virtualStage += 1;
    const info = virtualStageInfo(s);
    pay(s, null, "Facility · " + info.name, -cost);
    f.invested = (f.invested || 0) + cost;
    news(
      s,
      s.studio + " commissions " + info.name + " virtual production stage",
    );
  } else {
    f[kind] += 1;
    const label =
      kind === "soundstages"
        ? "Soundstage #" + f[kind]
        : kind === "crews"
          ? "Production Crew #" + f[kind]
          : "Post-Production Suite #" + f[kind];
    pay(s, null, "Facility · " + label, -cost);
    f.invested = (f.invested || 0) + cost;
    news(s, s.studio + " expands studio capacity: " + label);
  }
  return f;
}

// Comprehensive studio valuation that properly credits work-in-progress
// productions, facilities, IP/brands, and film library alongside cash & debt.
export function studioValuation(s) {
  const cash = s.cash || 0;
  const liabilities = (s.debt || 0) + (s.drawn || 0);
  const wip = sum(
    (s.films || []).filter(
      (f) => !["Library", "Cancelled"].includes(f.stage) && !f.writtenOff,
    ),
    (f) => {
      const spend = Math.max(0, f.cost || 0);
      if (f.stage === "Shelved") return Math.round(spend * 0.6);
      const qualityLift =
        f.quality != null && f.quality > 70 ? 1 + (f.quality - 70) / 150 : 1;
      return Math.round(spend * qualityLift);
    },
  );
  const library = sum(
    (s.films || []).filter((f) => f.stage === "Library"),
    (f) => Math.round((f.revenue || 0) * 0.25),
  );
  const facilities = Math.round((initFacilities(s).invested || 0) * 0.65);
  const ownedIps = sum(
    (s.empire?.ips || []).filter((ip) => ip.holder === s.studio),
    (ip) => Math.round((ip.value || 0) * 0.5),
  );
  const brandEquity = sum(
    s.brands || [],
    (b) => Math.round((b.recognition || 0) * 25),
  );
  const ip = ownedIps + brandEquity;
  const goodwill = (s.rep || 0) * 200;
  const total = Math.round(
    cash + wip + library + facilities + ip + goodwill - liabilities,
  );
  return {
    total,
    cash,
    wip,
    library,
    facilities,
    ip,
    goodwill,
    liabilities,
  };
}

// Historical industry conditions by active calendar year (e.g. 2016 vs 2026).
export function eraConditions(s) {
  const currentYear = (s?.year || 2026) + Math.floor((s?.week || 0) / 52);
  const clamped = Math.max(1980, Math.min(2050, currentYear));
  const yearsFrom2026 = clamped - 2026;
  // ~2.4% annual ticket inflation around 2026's ~$11.00 baseline (~$8.65 in 2016).
  const ticketPrice = Number(
    Math.max(4.5, Math.min(18, 11.0 * Math.pow(1.024, yearsFrom2026))).toFixed(
      2,
    ),
  );
  // Market gross index relative to 2026 baseline (2016 ≈ 0.87, 2026 = 1.00).
  const marketMultiplier = Number(
    Math.max(0.55, Math.min(1.25, 1 + yearsFrom2026 * 0.013)).toFixed(3),
  );
  // Streaming share maturity: ~36% in 2016 -> ~72% in 2021 -> 100% in 2026+.
  const streamingShare = Number(
    Math.max(0.18, Math.min(1.15, 0.36 + (clamped - 2016) * 0.064)).toFixed(2),
  );
  const theatricalBoost =
    clamped <= 2019 ? 1.06 : clamped <= 2021 ? 0.94 : 1.0;
  const eraLabel =
    clamped < 2016
      ? "Pre-streaming theatrical era"
      : clamped <= 2019
        ? "Peak theatrical & early streaming (2016–2019)"
        : clamped <= 2023
          ? "Streaming expansion & theatrical recovery (2020–2023)"
          : "Modern theatrical & streaming era (2024+)";
  return {
    year: clamped,
    ticketPrice,
    marketMultiplier,
    streamingShare,
    theatricalBoost,
    eraLabel,
  };
}

// Calibrate talent ages, debuts, and early-career popularity when starting
// before 2026 (e.g. 2016). Leaves 2026+ starts untouched for full parity.
export function calibrateHistoricalRoster(s) {
  if (!s || s.eraCalibrated || !Array.isArray(s.people) || !s.people.length)
    return;
  s.eraCalibrated = true;
  const y = s.year || 2026;
  if (y >= 2026) return;
  const shift = Math.min(20, 2026 - y);
  const modernHistorical = y >= 2005;
  for (const p of s.people) {
    if (p.bio != null) continue; // Keep custom sandbox talent intact
    if (!modernHistorical) {
      // Pre-2005 retro starts scale fees to historical market levels while keeping the roster playable.
      p.fee = Math.max(20, Math.round(p.fee * 0.72));
      continue;
    }
    const adjustedAge = p.age - shift;
    p.age = Math.max(12, adjustedAge);
    p.retireAt = Math.max(72, p.age + 6);
    if (adjustedAge < 18) {
      // Talent has not debuted yet in this starting year.
      p.debutWeek = (18 - adjustedAge) * 52;
      p.careerStatus = "Pre-debut";
      p.pop = Math.max(12, Math.round(p.pop * 0.55));
      p.rep = Math.max(15, Math.round(p.rep * 0.6));
      p.fee = Math.max(20, Math.round(p.fee * 0.35));
    } else if (adjustedAge < 27) {
      // Rising early-career talent in earlier era.
      const factor = 0.68 + ((adjustedAge - 18) / 9) * 0.27;
      p.careerStatus = "Rising";
      p.pop = clamp(Math.round(p.pop * factor));
      p.rep = clamp(Math.round(p.rep * (0.75 + ((adjustedAge - 18) / 9) * 0.2)));
      p.fee = Math.max(20, Math.round(p.fee * Math.pow(factor, 1.8)));
    } else {
      p.careerStatus = adjustedAge >= 55 ? "Veteran" : "Established";
    }
  }
}

export function actorAvailability(s, personId) {
  const p = s.people?.[personId];
  if (!p) return { available: false, status: "Unknown", freeWeek: s.week };
  if (p.retired && !s.rules?.available)
    return { available: false, status: "Retired", freeWeek: Infinity };
  if (p.debutWeek > s.week && !s.rules?.available)
    return {
      available: false,
      status: "Debuts " + date(s, p.debutWeek),
      freeWeek: p.debutWeek,
    };
  const currentFilm = p.job
    ? (s.films || []).find((f) => f.id === p.job)
    : null;
  const queuedFilm = (s.films || []).find(
    (f) =>
      f.stage === "Queued" &&
      (f.queuedCast?.includes(p.id) || f.cast?.includes(p.id)),
  );
  if (currentFilm) {
    const freeWeek = s.week + (currentFilm.left || 1);
    return {
      available: false,
      status: "Filming " + currentFilm.title + " until " + date(s, freeWeek),
      freeWeek,
      filmId: currentFilm.id,
      filmTitle: currentFilm.title,
    };
  }
  if (p.until > s.week && !s.rules?.available) {
    return {
      available: false,
      status: "Booked until " + date(s, p.until),
      freeWeek: p.until,
    };
  }
  if (queuedFilm) {
    const endWeek = (queuedFilm.queueStart || s.week) + (queuedFilm.queueWeeks || 6);
    return {
      available: true,
      queuedConflict: true,
      status:
        "Queued for " +
        queuedFilm.title +
        " (" +
        date(s, queuedFilm.queueStart || s.week) +
        ")",
      freeWeek: endWeek,
      filmId: queuedFilm.id,
      filmTitle: queuedFilm.title,
    };
  }
  return { available: true, status: "Available now", freeWeek: s.week };
}

export function checkSchedulingConflicts(s, castIds) {
  const conflicts = [];
  let earliestFreeWeek = s.week;
  for (const id of castIds) {
    const info = actorAvailability(s, id);
    if (!info.available) {
      conflicts.push({
        id,
        name: s.people[id]?.name || "Talent #" + id,
        status: info.status,
        freeWeek: info.freeWeek,
      });
      if (Number.isFinite(info.freeWeek) && info.freeWeek > earliestFreeWeek) {
        earliestFreeWeek = info.freeWeek;
      }
    }
  }
  return {
    hasConflicts: conflicts.length > 0,
    conflicts,
    earliestFreeWeek,
  };
}
