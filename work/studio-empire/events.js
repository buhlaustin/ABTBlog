import { check, clamp, genres, generatedGenres, news, sum } from "./world.js";
import { isSoldStudioFilm } from "./sold-film.js";

function eventRoll(s, salt, max) {
  let h = ((s.seed || 1) ^ Math.imul((s.week || 0) + 1, 2654435761) ^ Math.imul(salt + 1, 2246822519)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 3266489917) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return max > 0 ? h % max : 0;
}

export const INDUSTRY_EVENT_TYPES = {
  recession: {
    type: "recession",
    title: "Economic Recession",
    category: "Macroeconomic",
    severity: "High",
    defaultDuration: 26,
    signal: "Consumer discretionary spending and ad markets are softening ahead of a broad downturn.",
    mitigationAdvice: "Build cash reserves (>= 20% of valuation), reduce debt, and tighten production budgets.",
    effects: { theatricalMult: 0.82, intMult: 0.88, streamingMult: 0.96, filmingSpeedMult: 1, costMult: 0.95, debtMult: 1.25 },
  },
  strike: {
    type: "strike",
    title: "Industry Guild Strike",
    category: "Labor",
    severity: "High",
    defaultDuration: 18,
    signal: "Guild contract talks have stalled; a work stoppage is looming within weeks.",
    mitigationAdvice: "Stockpile finished scripts/completed films and leverage Novux Sphere virtual production.",
    effects: { theatricalMult: 0.94, intMult: 0.96, streamingMult: 1.02, filmingSpeedMult: 0.65, costMult: 1.16, debtMult: 1 },
  },
  shutdown: {
    type: "shutdown",
    title: "Global Production Shutdown",
    category: "Operations",
    severity: "Critical",
    defaultDuration: 16,
    signal: "Location shooting permits and studio safety protocols face imminent disruption.",
    mitigationAdvice: "Utilize Novux Sphere / Virtual Production stages and maintain completed films ready to release.",
    effects: { theatricalMult: 0.78, intMult: 0.82, streamingMult: 1.18, filmingSpeedMult: 0.55, costMult: 1.2, debtMult: 1.1 },
  },
  tech_breakthrough: {
    type: "tech_breakthrough",
    title: "Production Tech Breakthrough",
    category: "Technology",
    severity: "Positive",
    defaultDuration: 30,
    signal: "Next-gen rendering and volumetric capture pipelines are driving a surge in industry R&D demand.",
    mitigationAdvice: "Invest in Novux R&D tracks and expand rival studio tech licensing.",
    effects: { theatricalMult: 1.06, intMult: 1.05, streamingMult: 1.04, filmingSpeedMult: 1.15, costMult: 0.92, debtMult: 1 },
  },
  streaming_shift: {
    type: "streaming_shift",
    title: "Streaming Market Shift",
    category: "Distribution",
    severity: "Medium",
    defaultDuration: 28,
    signal: "Audiences are migrating mid-budget viewing toward home streaming subscriptions.",
    mitigationAdvice: "Balance theatrical tentpoles with streaming originals, Novux Stream, or multi-format releases.",
    effects: { theatricalMult: 0.9, intMult: 0.94, streamingMult: 1.24, filmingSpeedMult: 1, costMult: 1, debtMult: 1 },
  },
  attendance_decline: {
    type: "attendance_decline",
    title: "Theater Attendance Decline",
    category: "Exhibition",
    severity: "High",
    defaultDuration: 24,
    signal: "Standard multiplex foot traffic is dipping as audiences demand premium theatrical experiences.",
    mitigationAdvice: "Unlock NovuxVision PLF or Novux VR multi-format releases and hedge with streaming deals.",
    effects: { theatricalMult: 0.84, intMult: 0.88, streamingMult: 1.12, filmingSpeedMult: 1, costMult: 1, debtMult: 1 },
  },
  intl_expansion: {
    type: "intl_expansion",
    title: "International Market Expansion",
    category: "Global",
    severity: "Positive",
    defaultDuration: 32,
    signal: "Rapid multiplex growth across Asia-Pacific, Europe, and Latin America is lifting overseas box office.",
    mitigationAdvice: "Build International Production Campuses and unlock Novux Sync localization.",
    effects: { theatricalMult: 1.03, intMult: 1.24, streamingMult: 1.05, filmingSpeedMult: 1, costMult: 1, debtMult: 1 },
  },
  audience_shift: {
    type: "audience_shift",
    title: "Audience Preference Shift",
    category: "Culture",
    severity: "Medium",
    defaultDuration: 24,
    signal: "Cultural buzz is rotating sharply toward emerging breakout genres.",
    mitigationAdvice: "Align upcoming greenlights and release dates with the surging genres flagged in the signal.",
    effects: { theatricalMult: 1.0, intMult: 1.0, streamingMult: 1.0, filmingSpeedMult: 1, costMult: 1, debtMult: 1 },
  },
  leadership_change: {
    type: "leadership_change",
    title: "Major Studio Leadership Shakeup",
    category: "Corporate",
    severity: "Medium",
    defaultDuration: 20,
    signal: "Boardroom turnover at rival conglomerates is about to reshuffle greenlight priorities.",
    mitigationAdvice: "Pitch Novux technology licenses and lock in sought-after free-agent talent during rival transitions.",
    effects: { theatricalMult: 1.02, intMult: 1.01, streamingMult: 1.0, filmingSpeedMult: 1, costMult: 0.98, debtMult: 1 },
  },
  studio_bankruptcy: {
    type: "studio_bankruptcy",
    title: "Rival Studio Restructuring",
    category: "Corporate",
    severity: "Medium",
    defaultDuration: 22,
    signal: "An over-leveraged rival studio is nearing insolvency and preparing asset fire-sales.",
    mitigationAdvice: "Preserve dry powder to acquire discounted IP catalogs, rival libraries, or claim open release dates.",
    effects: { theatricalMult: 1.05, intMult: 1.03, streamingMult: 1.02, filmingSpeedMult: 1, costMult: 0.97, debtMult: 1.05 },
  },
  major_acquisition: {
    type: "major_acquisition",
    title: "Industry Consolidation Wave",
    category: "M&A",
    severity: "Medium",
    defaultDuration: 26,
    signal: "Mega-mergers are sweeping Hollywood, raising IP premiums and concentrating distribution power.",
    mitigationAdvice: "Strengthen owned franchises, proprietary Novux IP, and subsidiary scale.",
    effects: { theatricalMult: 1.03, intMult: 1.04, streamingMult: 1.06, filmingSpeedMult: 1, costMult: 1.04, debtMult: 1 },
  },
};

export const EVENT_TYPE_KEYS = Object.keys(INDUSTRY_EVENT_TYPES);

export function initIndustryEvents(s) {
  if (!s.industryEvents) {
    s.industryEvents = {
      warnings: [],
      active: [],
      history: [],
      nextCheckWeek: 36,
    };
  }
  const e = s.industryEvents;
  if (!Array.isArray(e.warnings)) e.warnings = [];
  if (!Array.isArray(e.active)) e.active = [];
  if (!Array.isArray(e.history)) e.history = [];
  if (typeof e.nextCheckWeek !== "number") e.nextCheckWeek = (s.week || 0) + 12;
  return e;
}

// Evaluates how well the player prepared for a given event type (0..0.75 mitigation).
export function evaluateMitigation(s, eventType, extra = {}) {
  const notes = [];
  let score = 0;

  const totalDebt = (s.debt || 0);
  const cash = Math.max(0, s.cash || 0);
  const hasNovuxSphere = Boolean(s.novux?.techs?.novux_sphere?.unlocked);
  const hasNovuxVision = Boolean(s.novux?.techs?.novux_vision?.unlocked);
  const hasNovuxVR = Boolean(s.novux?.techs?.novux_vr?.unlocked);
  const hasNovuxSync = Boolean(s.novux?.techs?.novux_sync?.unlocked);
  const hasNovuxStream = Boolean(s.novux?.techs?.novux_stream?.unlocked);
  const hasVirtualFacility =
    (s.facilities?.virtualStage || 0) >= 1 ||
    (s.realEstate?.assets || []).some((a) => a.type === "virtual_production" && a.status === "Operational");
  const hasIntlCampus = (s.realEstate?.assets || []).some(
    (a) => a.type === "intl_campus" && a.status === "Operational",
  );
  const completedBuffer = (s.films || []).filter((f) =>
    ["Marketing", "Scheduled", "Shelved"].includes(f.stage) && !f.writtenOff,
  ).length;
  const scriptBuffer = (s.films || []).filter((f) =>
    ["Development", "Review", "Casting"].includes(f.stage),
  ).length;

  switch (eventType) {
    case "recession": {
      if (cash >= 30000) {
        score += 0.3;
        notes.push("Strong cash reserves cushion box office dip");
      } else if (cash >= 12000) {
        score += 0.15;
        notes.push("Moderate cash buffer");
      }
      if (totalDebt === 0) {
        score += 0.28;
        notes.push("Debt-free balance sheet avoids credit squeeze");
      } else if (totalDebt < cash * 0.5) {
        score += 0.12;
        notes.push("Manageable leverage");
      }
      if (hasNovuxSphere || (s.novux?.licenses || []).length > 0) {
        score += 0.15;
        notes.push("High-margin tech licensing diversifies revenue");
      }
      break;
    }
    case "strike":
    case "shutdown": {
      if (hasNovuxSphere) {
        score += 0.28;
        notes.push("Novux Sphere virtual production reduces location/schedule disruption");
      }
      if (hasVirtualFacility) {
        score += 0.2;
        notes.push("Owned virtual production stage maintains output");
      }
      if (completedBuffer >= 2) {
        score += 0.22;
        notes.push("Stockpiled finished films protect release calendar");
      } else if (completedBuffer >= 1 || scriptBuffer >= 2) {
        score += 0.12;
        notes.push("Development/slate buffer reduces schedule gap");
      }
      break;
    }
    case "attendance_decline":
    case "streaming_shift": {
      if (hasNovuxVision) {
        score += 0.25;
        notes.push("NovuxVision PLF captures premium ticket demand");
      }
      if (hasNovuxVR) {
        score += 0.2;
        notes.push("Novux VR adds at-home virtual theater distribution");
      }
      if (hasNovuxStream || s.empire?.service?.active) {
        score += 0.22;
        notes.push("Streaming infrastructure hedges multiplex softness");
      }
      break;
    }
    case "intl_expansion": {
      if (hasIntlCampus) {
        score += 0.3;
        notes.push("International campus captures overseas growth");
      }
      if (hasNovuxSync) {
        score += 0.25;
        notes.push("Novux Sync localization accelerates global reach");
      }
      break;
    }
    case "audience_shift": {
      const surgeGenres = extra.surgeGenres || [];
      const aligned = (s.films || []).some(
        (f) => !isSoldStudioFilm(f) && !["Library", "Cancelled"].includes(f.stage) && surgeGenres.includes(f.genre),
      );
      if (aligned) {
        score += 0.45;
        notes.push("Active slate aligned with surging audience genres");
      }
      break;
    }
    default: {
      if (cash >= 25000) {
        score += 0.2;
        notes.push("Healthy balance sheet ready to capitalize");
      }
      if (hasNovuxSphere) {
        score += 0.15;
        notes.push("Proprietary Novux tech strengthens positioning");
      }
      break;
    }
  }

  return {
    mitigationPct: Math.min(0.75, Math.round(score * 100) / 100),
    notes,
  };
}

export function scheduleIndustryWarning(s, type, weeksAhead = 6, meta = {}) {
  const store = initIndustryEvents(s);
  const spec = INDUSTRY_EVENT_TYPES[type];
  check(spec, "Unknown industry event type: " + type);
  const lead = Math.max(2, Math.min(16, Math.round(weeksAhead)));
  const expectedWeek = (s.week || 0) + lead;
  const warning = {
    id: "evw-" + (s.week || 0) + "-" + (store.warnings.length + store.history.length + 1),
    type,
    title: spec.title,
    category: spec.category,
    severity: spec.severity,
    announcedWeek: s.week || 0,
    expectedWeek,
    duration: meta.duration || spec.defaultDuration,
    signal: spec.signal,
    mitigationAdvice: spec.mitigationAdvice,
    surgeGenres: meta.surgeGenres || (type === "audience_shift" ? [genres[0], genres[3]] : []),
    coolGenres: meta.coolGenres || (type === "audience_shift" ? [genres[1], genres[2]] : []),
  };
  store.warnings.push(warning);
  news(
    s,
    "Industry forecast (" + lead + " wks): " + spec.title + " — " + spec.signal,
  );
  return warning;
}

export function triggerIndustryEvent(s, type, durationWeeks = null, meta = {}) {
  const store = initIndustryEvents(s);
  const spec = INDUSTRY_EVENT_TYPES[type];
  check(spec, "Unknown industry event type: " + type);
  const duration = durationWeeks || spec.defaultDuration;
  const ev = {
    id: "ev-" + (s.week || 0) + "-" + (store.active.length + store.history.length + 1),
    type,
    title: spec.title,
    category: spec.category,
    severity: spec.severity,
    startWeek: s.week || 0,
    endWeek: (s.week || 0) + duration,
    effects: { ...spec.effects },
    surgeGenres: meta.surgeGenres || (type === "audience_shift" ? [genres[0], genres[3]] : []),
    coolGenres: meta.coolGenres || (type === "audience_shift" ? [genres[1], genres[2]] : []),
    affectedStudios: "All studios (Player + Rivals)",
  };
  store.active.push(ev);

  // Apply immediate demand shifts for audience_shift
  if (type === "audience_shift" && Array.isArray(s.demand)) {
    for (const g of ev.surgeGenres) {
      const idx = genres.indexOf(g);
      if (idx >= 0) s.demand[idx] = clamp((s.demand[idx] || 100) + 22, 60, 160);
    }
    for (const g of ev.coolGenres) {
      const idx = genres.indexOf(g);
      if (idx >= 0) s.demand[idx] = clamp((s.demand[idx] || 100) - 18, 55, 160);
    }
  }

  // Apply rival corporate ripple for studio_bankruptcy / leadership_change
  if (type === "studio_bankruptcy" && Array.isArray(s.companies) && s.companies.length) {
    const target = s.companies.find((c) => !c.acquired && c.prestige < 70) || s.companies[0];
    if (target) {
      target.prestige = clamp((target.prestige || 40) - 12, 10, 100);
      ev.detail = target.label + " entered court-supervised restructuring.";
    }
  } else if (type === "leadership_change" && Array.isArray(s.companies) && s.companies.length) {
    const target = s.companies[(s.week || 0) % s.companies.length];
    if (target) {
      ev.detail = target.label + " announced an executive boardroom shakeup.";
    }
  }

  news(s, "Industry Event: " + spec.title + " begins (" + duration + " weeks)");
  return ev;
}

// Compute net multipliers for either "player" or "rival" studio under active events.
export function eventModifiers(s, { subject = "player", genre = null } = {}) {
  const store = initIndustryEvents(s);
  let theatricalMult = 1;
  let intMult = 1;
  let streamingMult = 1;
  let filmingSpeedMult = 1;
  let costMult = 1;
  let debtMult = 1;
  let totalMitigation = 0;
  let adverseCount = 0;
  const activeTitles = [];

  for (const ev of store.active) {
    if (ev.endWeek <= (s.week || 0)) continue;
    activeTitles.push(ev.title);
    const fx = ev.effects || {};
    const mit =
      subject === "player"
        ? evaluateMitigation(s, ev.type, ev).mitigationPct
        : 0.15; // Rivals have modest baseline hedging

    const applyEffect = (raw, lowerIsBad = true) => {
      if (raw == null || raw === 1) return 1;
      const isAdverse = lowerIsBad ? raw < 1 : raw > 1;
      if (isAdverse) {
        adverseCount++;
        totalMitigation += mit;
        return 1 + (raw - 1) * (1 - mit);
      }
      // Positive events get amplified slightly by strong preparation
      return 1 + (raw - 1) * (1 + mit * 0.4);
    };

    theatricalMult *= applyEffect(fx.theatricalMult, true);
    intMult *= applyEffect(fx.intMult, true);
    streamingMult *= applyEffect(fx.streamingMult, true);
    filmingSpeedMult *= applyEffect(fx.filmingSpeedMult, true);
    costMult *= applyEffect(fx.costMult, false);
    debtMult *= applyEffect(fx.debtMult, false);

    if (genre && ev.type === "audience_shift") {
      if ((ev.surgeGenres || []).includes(genre)) theatricalMult *= 1.15;
      if ((ev.coolGenres || []).includes(genre)) theatricalMult *= 0.88;
    }
  }

  return {
    theatricalMult: Math.round(theatricalMult * 1000) / 1000,
    intMult: Math.round(intMult * 1000) / 1000,
    streamingMult: Math.round(streamingMult * 1000) / 1000,
    filmingSpeedMult: Math.round(filmingSpeedMult * 1000) / 1000,
    costMult: Math.round(costMult * 1000) / 1000,
    debtMult: Math.round(debtMult * 1000) / 1000,
    avgMitigationPct: adverseCount ? Math.round((totalMitigation / adverseCount) * 100) / 100 : 0,
    activeTitles,
  };
}

export function industryEventsWeek(s) {
  const store = initIndustryEvents(s);
  if (s.rules?.noIndustryEvents) return;

  // 1. Expire finished events
  const stillActive = [];
  for (const ev of store.active) {
    if (ev.endWeek <= s.week) {
      store.history.push({ ...ev, endedWeek: s.week });
      news(s, "Industry Event concluded: " + ev.title);
    } else {
      stillActive.push(ev);
    }
  }
  store.active = stillActive;

  // 2. Trigger matured warnings
  const remainingWarnings = [];
  for (const w of store.warnings) {
    if (w.expectedWeek <= s.week) {
      triggerIndustryEvent(s, w.type, w.duration, {
        surgeGenres: w.surgeGenres,
        coolGenres: w.coolGenres,
      });
    } else {
      remainingWarnings.push(w);
    }
  }
  store.warnings = remainingWarnings;

  // 3. Periodically brew new advance warning indicators (every ~28-40 weeks if quiet)
  if (
    s.week >= store.nextCheckWeek &&
    store.warnings.length < 2 &&
    store.active.length < 2
  ) {
    const recentTypes = new Set([
      ...store.active.map((x) => x.type),
      ...store.warnings.map((x) => x.type),
    ]);
    const pool = EVENT_TYPE_KEYS.filter((k) => !recentTypes.has(k));
    if (pool.length) {
      const pick = pool[eventRoll(s, 1, pool.length)];
      const lead = 5 + eventRoll(s, 2, 7); // 5 to 11 weeks advance notice
      let meta = {};
      if (pick === "audience_shift") {
        const g1 = generatedGenres[eventRoll(s, 3, generatedGenres.length)];
        const g2 = generatedGenres[(generatedGenres.indexOf(g1) + 3) % generatedGenres.length];
        const c1 = generatedGenres[(generatedGenres.indexOf(g1) + 6) % generatedGenres.length];
        const c2 = generatedGenres[(generatedGenres.indexOf(g1) + 9) % generatedGenres.length];
        meta = { surgeGenres: [g1, g2], coolGenres: [c1, c2] };
      }
      scheduleIndustryWarning(s, pick, lead, meta);
    }
    store.nextCheckWeek = s.week + 28 + eventRoll(s, 4, 18);
  }
}
