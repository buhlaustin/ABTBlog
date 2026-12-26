import { check, num, news, sum, roll, genres } from "./world.js";
const clamp = (x, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, x));
import { money } from "./currency.js";
import { defaultIpTvPartner, LEGACY_IP_TV_PARTNER } from "./tv-partners.js";

// 8 Intellectual Property Licensing Categories
export const IP_CATEGORIES = {
  video_game: {
    id: "video_game",
    label: "Video Games",
    defaultPartner: "Apex Interactive",
    devWeeks: 20,
    upfrontMult: 1.8,
    royaltyRate: 0.14,
    brandWeight: 1.25,
    baseRisk: 0.34,
  },
  comic_book: {
    id: "comic_book",
    label: "Comic Books",
    defaultPartner: "Meridian Comics",
    devWeeks: 8,
    upfrontMult: 0.45,
    royaltyRate: 0.1,
    brandWeight: 0.75,
    baseRisk: 0.24,
  },
  novel: {
    id: "novel",
    label: "Novels & Publishing",
    defaultPartner: "Harbor House Press",
    devWeeks: 10,
    upfrontMult: 0.4,
    royaltyRate: 0.12,
    brandWeight: 0.7,
    baseRisk: 0.22,
  },
  merchandise: {
    id: "merchandise",
    label: "Merchandise",
    defaultPartner: "Vanguard Consumer Products",
    devWeeks: 6,
    upfrontMult: 0.9,
    royaltyRate: 0.15,
    brandWeight: 0.85,
    baseRisk: 0.26,
  },
  collectible: {
    id: "collectible",
    label: "Collectibles",
    defaultPartner: "Foundry Figures",
    devWeeks: 8,
    upfrontMult: 0.65,
    royaltyRate: 0.14,
    brandWeight: 0.8,
    baseRisk: 0.23,
  },
  theme_park: {
    id: "theme_park",
    label: "Theme Park Attractions",
    defaultPartner: "Horizon Parks & Resorts",
    devWeeks: 26,
    upfrontMult: 2.8,
    royaltyRate: 0.12,
    brandWeight: 1.35,
    baseRisk: 0.28,
  },
  live_entertainment: {
    id: "live_entertainment",
    label: "Live Entertainment",
    defaultPartner: "Marquee Live Global",
    devWeeks: 14,
    upfrontMult: 1.1,
    royaltyRate: 0.13,
    brandWeight: 0.9,
    baseRisk: 0.27,
  },
  television: {
    id: "television",
    label: "Television Adaptations",
    // Legacy fictional default, kept only for older saves. New deals use
    // defaultIpTvPartner() with real networks and streaming services.
    defaultPartner: LEGACY_IP_TV_PARTNER,
    devWeeks: 16,
    upfrontMult: 2.1,
    royaltyRate: 0.16,
    brandWeight: 1.3,
    baseRisk: 0.3,
  },
};

export const IP_CATEGORY_LIST = Object.values(IP_CATEGORIES);
export const IP_TERRITORIES = ["Worldwide", "North America", "International"];

export function initIpPortfolio(s) {
  if (!s.ipPortfolio || typeof s.ipPortfolio !== "object") {
    s.ipPortfolio = {
      entries: [],
      nextId: 1,
      totalLicensingRevenue: 0,
      history: [],
    };
  }
  const p = s.ipPortfolio;
  if (!Array.isArray(p.entries)) p.entries = [];
  if (typeof p.nextId !== "number" || p.nextId < 1) {
    p.nextId = p.entries.length + 1;
  }
  if (typeof p.totalLicensingRevenue !== "number") p.totalLicensingRevenue = 0;
  if (!Array.isArray(p.history)) p.history = [];
  return p;
}

export function getIpEntry(s, ipId) {
  const p = initIpPortfolio(s);
  return p.entries.find((e) => e.id === ipId) || null;
}

function makeIpRecord(p, data) {
  const id = "ip_" + p.nextId++;
  return {
    id,
    title: data.title,
    genre: data.genre || "Action",
    origin: data.origin || "Standalone Commission",
    premise: data.premise || "",
    brandId: data.brandId ?? null,
    universeId: data.universeId ?? null,
    filmIds: Array.isArray(data.filmIds) ? [...data.filmIds] : [],
    seriesIds: Array.isArray(data.seriesIds) ? [...data.seriesIds] : [],
    recognition: clamp(Math.round(data.recognition ?? 35), 0, 100),
    sentiment: clamp(Math.round(data.sentiment ?? 0), -100, 100),
    createdWeek: data.createdWeek ?? 0,
    commissionCost: data.commissionCost ?? 0,
    totalLicensingIncome: 0,
    adaptations: [],
    licenses: [],
    restrictions: {
      creativeApprovalRequired: Boolean(data.creativeApprovalRequired),
      territoryCarveOuts: [],
      reversionNotes: "",
    },
  };
}

// Automatically links existing/new original films, franchises, and TV series into the IP registry
export function syncIpPortfolio(s) {
  const p = initIpPortfolio(s);

  // 1. Sync franchises / brands
  const brands = s.brands || [];
  for (let idx = 0; idx < brands.length; idx++) {
    const b = brands[idx];
    if (!b || b.deleted) continue;
    let entry = p.entries.find((e) => e.brandId === idx);
    if (!entry) {
      entry = makeIpRecord(p, {
        title: b.title || "Franchise #" + (idx + 1),
        genre: b.genre || "Action",
        origin: "Franchise",
        brandId: idx,
        universeId: b.universeId ?? null,
        recognition: clamp(Math.round(b.recognition || 40), 5, 100),
        createdWeek: s.week || 0,
      });
      p.entries.push(entry);
    } else {
      entry.title = b.title || entry.title;
      if (b.universeId != null) entry.universeId = b.universeId;
    }
  }

  // 2. Sync original player films
  for (const f of s.films || []) {
    if (!f || f.company != null || f.stage === "Cancelled" || f.distributionOnly || f.ipRights?.ownership === false) continue;
    if (f.brand != null) {
      const entry = p.entries.find((e) => e.brandId === f.brand);
      if (entry && !entry.filmIds.includes(f.id)) {
        entry.filmIds.push(f.id);
        if (f.release != null && f.release <= (s.week || 0)) {
          const ww = (f.dom || 0) + (f.int || 0);
          entry.adaptations.push({
            id: "ad_film_" + f.id,
            category: "film",
            categoryLabel: "Feature Film",
            title: f.title,
            partner: s.studio,
            startWeek: f.start ?? f.release,
            releaseWeek: f.release,
            quality: f.quality ?? 65,
            upfrontFee: 0,
            totalRoyalties: ww,
            reception: (f.quality ?? 65) >= 72 ? "Hit" : (f.quality ?? 65) >= 52 ? "Mixed" : "Underperformed",
            recognitionDelta: 0,
            demandDelta: 0,
            status: "Released",
          });
        }
      }
      continue;
    }
    if (f.ipId) {
      const entry = getIpEntry(s, f.ipId);
      if (entry && !entry.filmIds.includes(f.id)) entry.filmIds.push(f.id);
      continue;
    }
    let entry = p.entries.find((e) => e.filmIds.includes(f.id));
    if (!entry && (f.original || f.stage === "Library" || f.release != null)) {
      const ww = (f.dom || 0) + (f.int || 0);
      const baseRec = clamp(
        Math.round(24 + (f.quality ?? 60) * 0.35 + Math.min(35, ww / 18000)),
        15,
        96,
      );
      entry = makeIpRecord(p, {
        title: f.title,
        genre: f.genre || "Drama",
        origin: "Film",
        universeId: f.universeId ?? null,
        filmIds: [f.id],
        recognition: baseRec,
        sentiment: (f.quality ?? 65) >= 70 ? 12 : (f.quality ?? 65) < 50 ? -8 : 2,
        createdWeek: f.release ?? s.week ?? 0,
      });
      p.entries.push(entry);
    }
  }

  // 3. Sync player TV series
  for (const show of s.television?.series || []) {
    if (!show || show.status === "Cancelled" && !show.seasons?.length) continue;
    let entry = null;
    if (show.ipId) entry = getIpEntry(s, show.ipId);
    if (!entry && show.brandId != null) entry = p.entries.find((e) => e.brandId === show.brandId);
    if (!entry) entry = p.entries.find((e) => e.seriesIds.includes(show.id));
    if (!entry) {
      entry = makeIpRecord(p, {
        title: show.title,
        genre: show.genre || "Drama",
        origin: "Television",
        brandId: show.brandId ?? null,
        universeId: show.universeId ?? null,
        seriesIds: [show.id],
        recognition: clamp(Math.round(28 + (show.avgQuality || 65) * 0.35), 15, 92),
        createdWeek: show.createdWeek ?? s.week ?? 0,
      });
      p.entries.push(entry);
      show.ipId = entry.id;
    } else {
      if (!entry.seriesIds.includes(show.id)) entry.seriesIds.push(show.id);
      if (!show.ipId) show.ipId = entry.id;
    }
  }

  return p;
}

// Commission standalone original studio IP independently of film production
export function commissionOriginalIp(s, d, pay, availableCash) {
  const p = initIpPortfolio(s);
  const rawTitle = String(d?.title || "").trim();
  check(rawTitle.length >= 2, "Enter an IP title (at least 2 characters)");
  const dup = p.entries.some(
    (e) => e.title.toLowerCase() === rawTitle.toLowerCase(),
  );
  check(!dup, "An IP with that title already exists in your registry");

  const genre = genres.includes(d?.genre) ? d.genre : "Sci-Fi";
  const cost = num(d?.budget ?? d?.cost ?? 500, 150, 5000);
  check(
    s.rules?.unlimited || (availableCash ?? s.cash) >= cost,
    "Insufficient cash to commission this original IP (" + money(cost) + ")",
  );

  pay(s, null, "Original IP Commission · " + rawTitle, -cost);
  const initialRec = clamp(
    Math.round(26 + Math.sqrt(cost) * 0.55 + (s.rep || 40) * 0.18),
    20,
    78,
  );
  const entry = makeIpRecord(p, {
    title: rawTitle,
    genre,
    origin: "Standalone Commission",
    premise: String(d?.premise || "").trim(),
    universeId: d?.universeId || null,
    recognition: initialRec,
    sentiment: 6,
    createdWeek: s.week || 0,
    commissionCost: cost,
    creativeApprovalRequired: Boolean(d?.creativeApproval),
  });
  p.entries.push(entry);
  p.history.push({
    week: s.week || 0,
    ipId: entry.id,
    kind: "commission",
    summary:
      "Commissioned standalone original IP '" +
      rawTitle +
      "' (" +
      genre +
      ") for " +
      money(cost),
  });
  news(
    s,
    s.studio +
      " commissions standalone original IP '" +
      rawTitle +
      "' (" +
      genre +
      ", " +
      money(cost) +
      " world-building investment)",
  );
  return entry;
}

function territoriesOverlap(a, b) {
  return a === "Worldwide" || b === "Worldwide" || a === b;
}

export function activeLicensesFor(ip, week) {
  return (ip?.licenses || []).filter((l) => l.active && l.endWeek > week);
}

export function checkLicenseConflict(ip, category, territory, exclusive, week) {
  const active = activeLicensesFor(ip, week).filter(
    (l) => l.category === category && territoriesOverlap(l.territory, territory),
  );
  if (!active.length) return null;
  const existingExclusive = active.find((l) => l.exclusive);
  if (existingExclusive) {
    return (
      "Blocked by active exclusive " +
      IP_CATEGORIES[category].label +
      " license with " +
      existingExclusive.partner +
      " (" +
      existingExclusive.territory +
      ") until week " +
      existingExclusive.endWeek
    );
  }
  if (exclusive) {
    return (
      "Cannot grant exclusive " +
      IP_CATEGORIES[category].label +
      " rights while non-exclusive deal with " +
      active[0].partner +
      " is active until week " +
      active[0].endWeek
    );
  }
  return null;
}

export function quoteIpLicense(s, ip, categoryId, { territory = "Worldwide", exclusive = true, creativeApproval = true, termWeeks = 104 } = {}) {
  const cat = IP_CATEGORIES[categoryId];
  if (!cat || !ip) return null;
  const recFactor = 0.45 + (ip.recognition || 30) / 50;
  const sentFactor = clamp(1 + (ip.sentiment || 0) / 250, 0.65, 1.35);
  const terrMult = territory === "Worldwide" ? 1.0 : territory === "North America" ? 0.62 : 0.48;
  const exclMult = exclusive ? 1.35 : 0.78;
  const termMult = clamp(termWeeks / 104, 0.55, 2.1);
  const repMult = 0.8 + (s.rep || 40) / 200;

  const upfrontFee = Math.max(
    60,
    Math.round(350 * cat.upfrontMult * recFactor * sentFactor * terrMult * exclMult * termMult * repMult),
  );
  const quarterlyRoyaltyEst = Math.max(
    25,
    Math.round(upfrontFee * cat.royaltyRate * 1.35),
  );
  return {
    category: cat.id,
    label: cat.label,
    partner: cat.id === "television" ? defaultIpTvPartner(s, ip.id) : cat.defaultPartner,
    upfrontFee,
    quarterlyRoyaltyEst,
    royaltyRate: cat.royaltyRate,
    devWeeks: cat.devWeeks,
    termWeeks,
    creativeApproval,
    exclusive,
    territory,
  };
}

// Create a licensing deal with contractual restrictions & exclusivity lock
export function licenseIpDeal(s, d, pay) {
  const p = initIpPortfolio(s);
  const ip = getIpEntry(s, d?.ipId);
  check(ip, "IP entry not found");
  const cat = IP_CATEGORIES[d?.category];
  check(cat, "Unknown IP licensing category");

  const territory = IP_TERRITORIES.includes(d?.territory) ? d.territory : "Worldwide";
  const exclusive = d?.exclusive === false || d?.exclusive === "false" || d?.exclusive === "0" ? false : true;
  const creativeApproval = d?.creativeApproval === false || d?.creativeApproval === "false" || d?.creativeApproval === "0" ? false : true;
  const termWeeks = num(d?.termWeeks ?? 104, 52, 260);
  const requestedPartner = String(d?.partner || "").trim();
  const partner =
    cat.id === "television" && (!requestedPartner || requestedPartner === LEGACY_IP_TV_PARTNER)
      ? defaultIpTvPartner(s, ip.id)
      : requestedPartner || cat.defaultPartner;

  // Enforce contractual exclusivity lock
  const conflict = checkLicenseConflict(ip, cat.id, territory, exclusive, s.week || 0);
  check(!conflict, conflict || "Contractual exclusivity conflict");

  const quote = quoteIpLicense(s, ip, cat.id, {
    territory,
    exclusive,
    creativeApproval,
    termWeeks,
  });

  const startWeek = s.week || 0;
  const releaseWeek = startWeek + cat.devWeeks;
  const endWeek = startWeek + termWeeks;
  const licId = "lic_" + ip.id + "_" + (ip.licenses.length + 1) + "_" + startWeek;

  const deal = {
    id: licId,
    ipId: ip.id,
    category: cat.id,
    categoryLabel: cat.label,
    partner,
    territory,
    exclusive,
    creativeApproval,
    upfrontFee: quote.upfrontFee,
    royaltyRate: quote.royaltyRate,
    quarterlyRoyaltyEst: quote.quarterlyRoyaltyEst,
    startWeek,
    releaseWeek,
    endWeek,
    reversionWeek: endWeek,
    quality: null,
    reception: "In Development",
    settled: false,
    totalRoyalties: 0,
    active: true,
    // Optional test override for deterministic reception testing
    _forcedQuality: typeof d?._forcedQuality === "number" ? clamp(d._forcedQuality, 10, 99) : null,
  };

  ip.licenses.push(deal);
  ip.totalLicensingIncome += quote.upfrontFee;
  p.totalLicensingRevenue += quote.upfrontFee;

  if (territory !== "Worldwide" && !ip.restrictions.territoryCarveOuts.includes(territory)) {
    ip.restrictions.territoryCarveOuts.push(territory);
  }
  if (creativeApproval) ip.restrictions.creativeApprovalRequired = true;

  pay(
    s,
    null,
    "IP License Upfront · " + ip.title + " (" + cat.label + ")",
    quote.upfrontFee,
  );
  p.history.push({
    week: startWeek,
    ipId: ip.id,
    kind: "license",
    summary:
      ip.title +
      " licensed for " +
      cat.label +
      " to " +
      partner +
      " (" +
      (exclusive ? "Exclusive" : "Non-Exclusive") +
      ", " +
      territory +
      ") — " +
      money(quote.upfrontFee) +
      " upfront",
  });
  news(
    s,
    s.studio +
      " licenses '" +
      ip.title +
      "' " +
      cat.label.toLowerCase() +
      " rights to " +
      partner +
      " for " +
      money(quote.upfrontFee) +
      " upfront" +
      (exclusive ? " (exclusive)" : ""),
  );
  return deal;
}

// Evaluate licensed product release — genuinely allows flops (hurting IP) as well as hits (boosting IP)
export function settleLicensedAdaptation(s, ip, deal) {
  if (deal.settled) return null;
  const cat = IP_CATEGORIES[deal.category] || IP_CATEGORIES.merchandise;

  let quality;
  if (typeof deal._forcedQuality === "number") {
    quality = clamp(Math.round(deal._forcedQuality), 10, 99);
  } else {
    const base = 54 + (ip.recognition || 35) * 0.16 + (deal.creativeApproval ? 8 : -7);
    const variance = Math.round((roll(s, -26, 26) + roll(s, -16, 16)) / 2);
    quality = clamp(Math.round(base + variance), 18, 96);
  }

  let reception = "Mixed";
  let recDelta = 0;
  let sentDelta = 0;
  let demandDelta = 0;

  if (quality >= 74) {
    reception = "Acclaimed Hit";
    recDelta = Math.round(clamp((quality - 66) * 0.35 * cat.brandWeight, 3, 12));
    sentDelta = Math.round(clamp((quality - 64) * 0.65 * cat.brandWeight, 6, 22));
    demandDelta = Number((0.04 + (quality - 74) * 0.004 * cat.brandWeight).toFixed(3));
  } else if (quality >= 55) {
    reception = "Solid";
    recDelta = Math.round(clamp(1.5 * cat.brandWeight, 1, 4));
    sentDelta = Math.round(clamp(3 * cat.brandWeight, 2, 7));
    demandDelta = Number((0.015 * cat.brandWeight).toFixed(3));
  } else if (quality >= 42) {
    reception = "Underperformed";
    recDelta = -Math.round(clamp(3 * cat.brandWeight, 2, 6));
    sentDelta = -Math.round(clamp(8 * cat.brandWeight, 6, 14));
    demandDelta = -Number((0.035 * cat.brandWeight).toFixed(3));
  } else {
    reception = "Critical Flop";
    recDelta = -Math.round(clamp((52 - quality) * 0.35 * cat.brandWeight, 4, 12));
    sentDelta = -Math.round(clamp((55 - quality) * 0.75 * cat.brandWeight, 10, 26));
    demandDelta = -Number((0.075 * cat.brandWeight).toFixed(3));
  }

  deal.quality = quality;
  deal.reception = reception;
  deal.settled = true;

  ip.recognition = clamp(Math.round(ip.recognition + recDelta), 0, 100);
  ip.sentiment = clamp(Math.round(ip.sentiment + sentDelta), -100, 100);

  // Propagate brand recognition impact to linked franchise in s.brands
  if (ip.brandId != null && s.brands?.[ip.brandId]) {
    s.brands[ip.brandId].recognition = clamp(
      Math.round((s.brands[ip.brandId].recognition || 30) + recDelta * 0.7),
      5,
      100,
    );
  }

  const adaptation = {
    id: "ad_" + deal.id,
    category: deal.category,
    categoryLabel: deal.categoryLabel,
    title: ip.title + " · " + deal.categoryLabel,
    partner: deal.partner,
    startWeek: deal.startWeek,
    releaseWeek: deal.releaseWeek,
    quality,
    upfrontFee: deal.upfrontFee,
    totalRoyalties: 0,
    reception,
    recognitionDelta: recDelta,
    demandDelta,
    status: "Released",
  };
  ip.adaptations.push(adaptation);

  const p = initIpPortfolio(s);
  p.history.push({
    week: s.week || deal.releaseWeek,
    ipId: ip.id,
    kind: quality < 55 ? "flop" : "hit",
    summary:
      "'" +
      ip.title +
      "' " +
      deal.categoryLabel +
      " (" +
      deal.partner +
      ") launched — " +
      reception +
      " (Q" +
      quality +
      ", recognition " +
      (recDelta >= 0 ? "+" : "") +
      recDelta +
      ")",
  });

  if (quality >= 78 || quality < 45) {
    news(
      s,
      quality >= 78
        ? "'" +
            ip.title +
            "' " +
            deal.categoryLabel.toLowerCase() +
            " from " +
            deal.partner +
            " scores acclaim (Q" +
            quality +
            "), lifting franchise demand"
        : "'" +
            ip.title +
            "' " +
            deal.categoryLabel.toLowerCase() +
            " flops (Q" +
            quality +
            "), denting brand recognition",
    );
  }
  return adaptation;
}

// Demand multiplier for films & TV series linked to an IP (can be < 1.0 after flops or > 1.0 after hits)
export function ipDemandModifier(s, { ipId = null, brandId = null, universeId = null, filmId = null, seriesId = null } = {}) {
  const p = initIpPortfolio(s);
  const entry = p.entries.find(
    (e) =>
      (ipId && e.id === ipId) ||
      (brandId != null && e.brandId === brandId) ||
      (filmId != null && e.filmIds.includes(filmId)) ||
      (seriesId && e.seriesIds.includes(seriesId)) ||
      (universeId && e.universeId === universeId),
  );
  if (!entry) return 1.0;

  // Sentiment drives +/- demand; recent licensed adaptations contribute directly
  const sentimentLift = (entry.sentiment || 0) / 500; // -0.20 to +0.20
  const recentAdaptations = (entry.adaptations || []).slice(-4);
  const adaptationDelta = sum(recentAdaptations, (a) => a.demandDelta || 0);
  return Number(clamp(1 + sentimentLift * 0.55 + adaptationDelta * 0.65, 0.8, 1.24).toFixed(3));
}

// Franchise & cross-media expansion opportunities per IP
export function ipExpansionOpportunities(s, ip) {
  if (!ip) return [];
  const opps = [];
  const activeCats = new Set(activeLicensesFor(ip, s.week || 0).map((l) => l.category));
  const rec = ip.recognition || 0;

  if (!ip.filmIds.length && rec >= 30) {
    opps.push({
      kind: "Feature Film",
      priority: rec >= 55 ? "High" : "Medium",
      reason: "Untapped theatrical adaptation potential (recognition " + rec + "/100).",
    });
  } else if (ip.filmIds.length >= 1 && rec >= 55) {
    opps.push({
      kind: "Franchise Sequel",
      priority: "High",
      reason: "Strong audience awareness (" + rec + "/100) supports theatrical follow-up.",
    });
  }

  if (!ip.seriesIds.length && !activeCats.has("television") && rec >= 35) {
    opps.push({
      kind: "Television Series / Spin-Off",
      priority: rec >= 60 ? "High" : "Medium",
      reason: "Ideal for episodic expansion or streaming original.",
    });
  }

  if (!activeCats.has("video_game") && rec >= 45) {
    opps.push({
      kind: "Video Game License",
      priority: rec >= 65 ? "High" : "Medium",
      reason: "High-margin interactive licensing window open.",
    });
  }

  if (!activeCats.has("theme_park") && rec >= 70) {
    opps.push({
      kind: "Theme Park Attraction",
      priority: "High",
      reason: "Blockbuster recognition qualifies for multi-year park licensing.",
    });
  }

  if (!activeCats.has("merchandise") && !activeCats.has("collectible") && rec >= 40) {
    opps.push({
      kind: "Merchandise & Collectibles",
      priority: "Medium",
      reason: "Consumer products & figures can generate steady quarterly royalties.",
    });
  }

  if (!ip.universeId && (ip.filmIds.length + ip.seriesIds.length) >= 2 && rec >= 60) {
    opps.push({
      kind: "Shared Universe Anchor",
      priority: "Medium",
      reason: "Multi-title footprint ready to anchor a Shared Universe.",
    });
  }

  return opps;
}

// Incremental IP portfolio valuation (excludes s.brands recognition already counted in studioValuation to avoid double-counting)
export function ipPortfolioValuation(s) {
  const p = initIpPortfolio(s);
  let total = 0;
  for (const ip of p.entries) {
    // Only count standalone/non-brand base IP equity here (brand-linked equity is already in studioValuation's brandEquity)
    if (ip.brandId == null) {
      const baseEquity = Math.round(
        (ip.commissionCost || 0) * 0.65 +
          (ip.recognition || 0) * 18 * clamp(1 + (ip.sentiment || 0) / 200, 0.5, 1.5),
      );
      total += Math.max(0, baseEquity);
    }
    // Capitalized active licensing royalty stream (incremental value across all IPs)
    const active = activeLicensesFor(ip, s.week || 0);
    for (const lic of active) {
      const remainingQuarters = Math.max(0, Math.ceil((lic.endWeek - (s.week || 0)) / 13));
      const qFactor = lic.quality != null ? clamp(lic.quality / 65, 0.35, 1.65) : 0.85;
      total += Math.round((lic.quarterlyRoyaltyEst || 0) * Math.min(8, remainingQuarters) * 0.5 * qFactor);
    }
  }
  return Math.round(total);
}

// Weekly IP tick: settle releases, pay quarterly royalties, revert expired licenses
export function ipWeek(s, pay) {
  const p = syncIpPortfolio(s);
  const week = s.week || 0;

  for (const ip of p.entries) {
    for (const deal of ip.licenses) {
      if (!deal.active) continue;

      // Release licensed adaptation when development completes
      if (!deal.settled && week >= deal.releaseWeek) {
        settleLicensedAdaptation(s, ip, deal);
      }

      // Pay quarterly royalties while released & active
      if (deal.settled && week > deal.releaseWeek && (week - deal.releaseWeek) % 13 === 0) {
        const qualityMult = clamp((deal.quality || 55) / 65, 0.25, 1.85);
        const recMult = clamp(0.6 + (ip.recognition || 40) / 100, 0.5, 1.6);
        const royalty = Math.max(15, Math.round((deal.quarterlyRoyaltyEst || 50) * qualityMult * recMult));
        deal.totalRoyalties += royalty;
        ip.totalLicensingIncome += royalty;
        p.totalLicensingRevenue += royalty;
        const ad = ip.adaptations.find((a) => a.id === "ad_" + deal.id);
        if (ad) ad.totalRoyalties = (ad.totalRoyalties || 0) + royalty;
        pay(
          s,
          null,
          "IP Royalties · " + ip.title + " (" + deal.categoryLabel + ")",
          royalty,
          true,
        );
      }

      // Reversion / expiration
      if (week >= deal.endWeek) {
        deal.active = false;
        p.history.push({
          week,
          ipId: ip.id,
          kind: "reversion",
          summary:
            deal.categoryLabel +
            " rights for '" +
            ip.title +
            "' reverted from " +
            deal.partner,
        });
      }
    }
  }
  if (p.history.length > 200) p.history.splice(0, p.history.length - 200);
}

export function ipAction(s, action, d, pay, availableCash) {
  switch (action) {
    case "commissionOriginalIp":
      commissionOriginalIp(s, d, pay, availableCash);
      return true;
    case "licenseIpDeal":
      licenseIpDeal(s, d, pay);
      return true;
    default:
      return false;
  }
}
