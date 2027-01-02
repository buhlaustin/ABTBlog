import { check, num, news, sum, roll, genres } from "./world.js";
const clamp = (x, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, x));
import { money } from "./currency.js";
import { renderMemo, renderCacheActive } from "./render-cache.js";
import { defaultIpTvPartner, LEGACY_IP_TV_PARTNER } from "./tv-partners.js";
import { boostedIpLicenseIncome, ipLicenseIncomeBoost, boostAmount } from "./operating-division-benefits.js";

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

const sameId = (a, b) => a != null && a !== "" && b != null && b !== "" && Number(a) === Number(b);

// Lookup tables live only for one synchronous sync pass. The portfolio itself
// mutates during that pass, so entries are appended incrementally and changes
// to indexed identity fields invalidate the affected tables.
let syncIndex = null;

function addToGroup(map, key, value) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

function firstById(list) {
  const map = new Map();
  for (let i = 0; i < list.length; i++) {
    const x = list[i];
    if (x && !Number.isNaN(x.id) && !map.has(x.id)) map.set(x.id, x);
  }
  return map;
}

function numericKey(id) {
  if (id == null || id === "") return null;
  const n = Number(id);
  return Number.isNaN(n) ? null : n;
}

function contextFor(s) {
  return syncIndex && syncIndex.s === s ? syncIndex : null;
}

function idLookup(ctx, name, list, id, itemFilter = null) {
  let hit = ctx[name];
  if (!hit || hit.list !== list || hit.length !== list.length) {
    hit = ctx[name] = { list, length: list.length, map: null };
    if (itemFilter) {
      const map = new Map();
      for (const x of list) {
        if (!itemFilter(x)) continue;
        const k = numericKey(itemFilter.key(x));
        if (k != null && !map.has(k)) map.set(k, x);
      }
      hit.map = map;
    } else hit.map = firstById(list);
  }
  const k = itemFilter ? numericKey(id) : id;
  if (k == null && itemFilter) return null;
  if (Number.isNaN(k)) return null;
  return hit.map.get(k) || null;
}

function entryIndex(p) {
  const ctx = syncIndex;
  if (!ctx || ctx.p !== p) return null;
  let idx = ctx.entries;
  if (!idx || idx.list !== p.entries || idx.length !== p.entries.length) {
    idx = ctx.entries = {
      list: p.entries, length: p.entries.length,
      franchises: new Map(), universes: new Map(), ids: new Map(),
    };
    for (const e of p.entries) indexEntry(idx, e);
  }
  return idx;
}

function indexEntry(idx, e) {
  if (!e) return;
  if (!Number.isNaN(e.id) && !idx.ids.has(e.id)) idx.ids.set(e.id, e);
  const universe = e.origin === "Shared Universe";
  const k = numericKey(universe ? e.universeId : e.brandId);
  if (k == null) return;
  const map = universe ? idx.universes : idx.franchises;
  if (!map.has(k)) map.set(k, e);
}

function invalidateEntries() {
  if (syncIndex) syncIndex.entries = null;
}

function portfolioEntryAdded(p, entry) {
  if (!syncIndex || syncIndex.p !== p) return;
  const idx = syncIndex.entries;
  if (idx && idx.list === p.entries && idx.length === p.entries.length - 1) {
    indexEntry(idx, entry);
    idx.length = p.entries.length;
  } else syncIndex.entries = null;
  if (syncIndex.standaloneFilms) addStandaloneFilmEntry(syncIndex.standaloneFilms, entry);
  if (syncIndex.standaloneShows) addStandaloneShowEntry(syncIndex.standaloneShows, entry);
}

function addStandaloneFilmEntry(idx, entry) {
  if (entry.origin !== "Film") return;
  for (const id of entry.filmIds) {
    if (!idx.has(id)) idx.set(id, entry);
  }
}

function addStandaloneShowEntry(idx, entry) {
  for (const id of entry.seriesIds) {
    if (!idx.has(id)) idx.set(id, entry);
  }
}

function rebuildStandalone(ctx) {
  ctx.standaloneFilms = null;
  ctx.standaloneShows = null;
}

function findStandaloneFilm(p, film) {
  const ctx = syncIndex;
  if (ctx && ctx.p === p) {
    if (!ctx.standaloneFilms) {
      ctx.standaloneFilms = new Map();
      for (const e of p.entries) addStandaloneFilmEntry(ctx.standaloneFilms, e);
      return ctx.standaloneFilms.get(film.id);
    }
    return ctx.standaloneFilms.get(film.id);
  }
  return p.entries.find((e) => e.origin === "Film" && e.filmIds.includes(film.id));
}

function findStandaloneShow(p, show) {
  const ctx = syncIndex;
  if (ctx && ctx.p === p) {
    if (!ctx.standaloneShows) {
      ctx.standaloneShows = new Map();
      for (const e of p.entries) addStandaloneShowEntry(ctx.standaloneShows, e);
    }
    return ctx.standaloneShows.get(show.id);
  }
  return p.entries.find((e) => e.seriesIds.includes(show.id));
}

function indexedAttachment(entry, id, kind) {
  const ctx = syncIndex;
  if (!ctx) return;
  const map = kind === "film" ? ctx.standaloneFilms : ctx.standaloneShows;
  if (!map) return;
  if (kind === "film" && entry.origin !== "Film") return;
  const previous = map.get(id);
  if (!previous) {
    map.set(id, entry);
    return;
  }
  if (previous !== entry) {
    if (!ctx.positions || ctx.positionsList !== ctx.p.entries || ctx.positions.length !== ctx.p.entries.length) {
      ctx.positions = new Map();
      ctx.positionsList = ctx.p.entries;
      ctx.positions.length = ctx.p.entries.length;
      ctx.p.entries.forEach((e, i) => { if (!ctx.positions.has(e)) ctx.positions.set(e, i); });
    }
    const a = ctx.positions.get(entry);
    const b = ctx.positions.get(previous);
    if (a == null || b == null) {
      if (kind === "film") ctx.standaloneFilms = null;
      else ctx.standaloneShows = null;
    } else if (a < b) map.set(id, entry);
  }
}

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
  const ctx = contextFor(s);
  if (ctx && ctx.stablePortfolio === s.ipPortfolio && ctx.stableLedger === s.ledger &&
      ctx.stableLedgerLength === (s.ledger?.length || 0)) return p;
  migrateIpLicensePayments(s);
  return p;
}

function ipLicenseUpfrontLabel(ip, deal) {
  const catLabel = deal?.categoryLabel || IP_CATEGORIES[deal?.category]?.label || "";
  return "IP License Upfront · " + (ip?.title || "") + " (" + catLabel + ")";
}

function ipRoyaltyLabel(ip, deal) {
  const catLabel = deal?.categoryLabel || IP_CATEGORIES[deal?.category]?.label || "";
  return "IP Royalties · " + (ip?.title || "") + " (" + catLabel + ")";
}

function royaltyEstimateBase(deal) {
  if (deal?.baseQuarterlyRoyaltyEst != null && Number.isFinite(+deal.baseQuarterlyRoyaltyEst)) {
    return Math.round(+deal.baseQuarterlyRoyaltyEst);
  }
  return Math.round(+deal?.quarterlyRoyaltyEst || 0);
}

function syncLicensedAdaptationFees(ip, deal) {
  if (!ip || !deal) return;
  const ad = (ip.adaptations || []).find((a) => a && a.id === "ad_" + deal.id);
  if (!ad) return;
  assignMigration(ad, "upfrontFee", deal.upfrontFee);
  assignMigration(ad, "totalRoyalties", deal.totalRoyalties);
}


function buildIpLedgerIndex(ledger) {
  const byLabel = new Map();
  for (let i = 0; i < ledger.length; i++) {
    const row = ledger[i];
    if (!row) continue;
    const label = row[1];
    // Every label generated for IP payments starts with "IP ".
    if (typeof label !== "string" || label.charCodeAt(0) !== 73 || label.charCodeAt(1) !== 80 || label.charCodeAt(2) !== 32) continue;
    addToGroup(byLabel, label, i);
  }
  return { ledger, length: ledger.length, byLabel, upfront: null };
}

function ipLedgerIndex(ledger) {
  if (!renderCacheActive()) {
    if (syncIndex) {
      const hit = syncIndex.ledger;
      if (hit && hit.ledger === ledger && hit.length === ledger.length) return hit;
      return (syncIndex.ledger = buildIpLedgerIndex(ledger));
    }
    return buildIpLedgerIndex(ledger);
  }
  const indexes = renderMemo("ipLicenseLedgerIndexes", () => new WeakMap());
  const hit = indexes.get(ledger);
  if (hit && hit.length === ledger.length) return hit;
  const built = buildIpLedgerIndex(ledger);
  indexes.set(ledger, built);
  return built;
}

// Correct stored license fees so tables match cash actually paid.
// Prefer the matching ledger row; otherwise apply the current income boost
// only when the stored amount is still the unboosted base.
let trackingMigration = false;
let migrationChanged = false;

function assignMigration(obj, key, value) {
  if (trackingMigration && !Object.is(obj[key], value)) migrationChanged = true;
  obj[key] = value;
}

// Repeated lookups during one sync call initIpPortfolio for every standalone
// film and show. Once a migration changes nothing, later calls are no-ops until
// a title, license or adaptation changes.
export function migrateIpLicensePayments(s) {
  const ctx = contextFor(s);
  if (!ctx) return migrateIpLicensePaymentsPass(s);
  trackingMigration = true;
  migrationChanged = false;
  try {
    const result = migrateIpLicensePaymentsPass(s);
    if (!migrationChanged) {
      ctx.stablePortfolio = s.ipPortfolio;
      ctx.stableLedger = s.ledger;
      ctx.stableLedgerLength = s.ledger?.length || 0;
    } else ctx.stablePortfolio = null;
    return result;
  } finally {
    trackingMigration = false;
  }
}

function dirtyMigration() {
  if (syncIndex) syncIndex.stablePortfolio = null;
}

function migrateIpLicensePaymentsPass(s) {
  const p = s?.ipPortfolio;
  if (!p || !Array.isArray(p.entries)) return p;
  const ledger = Array.isArray(s.ledger) ? s.ledger : [];
  const usedUpfront = new Set();
  let index = null;
  let indexed = null;
  if (ledger.length >= 64) {
    let dealCount = 0;
    for (const ip of p.entries) {
      if (ip && Array.isArray(ip.licenses)) dealCount += ip.licenses.length;
    }
    if (dealCount * ledger.length >= 20000 || (renderCacheActive() && dealCount > 0 && ledger.length >= 1000)) {
      indexed = true;
    }
  }
  const getIndex = () => index || (index = ipLedgerIndex(ledger));
  let boosts = null;
  const boost = (category, amount) => {
    if (!indexed) return boostedIpLicenseIncome(s, category, amount);
    boosts ??= renderCacheActive()
      ? renderMemo("ipLicenseBoosts", () => new WeakMap())
      : new WeakMap();
    let byCategory = boosts.get(s);
    if (!byCategory) boosts.set(s, (byCategory = new Map()));
    const key = category === "video_game" ? "game" : "ip";
    let multiplier = byCategory.get(key);
    if (multiplier === undefined) {
      multiplier = ipLicenseIncomeBoost(s, category);
      byCategory.set(key, multiplier);
    }
    return boostAmount(amount, multiplier);
  };
  const upfrontCursors = new Map();

  for (const ip of p.entries) {
    if (!ip) continue;
    const deals = Array.isArray(ip.licenses) ? ip.licenses : [];
    for (const deal of deals) {
      if (!deal) continue;
      if (deal.baseUpfrontFee == null || !Number.isFinite(+deal.baseUpfrontFee)) {
        assignMigration(deal, "baseUpfrontFee", Math.round(+deal.upfrontFee || 0));
      } else {
        assignMigration(deal, "baseUpfrontFee", Math.round(+deal.baseUpfrontFee));
      }
      if (deal.baseQuarterlyRoyaltyEst == null || !Number.isFinite(+deal.baseQuarterlyRoyaltyEst)) {
        assignMigration(deal, "baseQuarterlyRoyaltyEst", Math.round(+deal.quarterlyRoyaltyEst || 0));
      } else {
        assignMigration(deal, "baseQuarterlyRoyaltyEst", Math.round(+deal.baseQuarterlyRoyaltyEst));
      }

      const label = ipLicenseUpfrontLabel(ip, deal);
      let ledgerAmt = null;
      if (indexed) {
        let weeks = upfrontCursors.get(label);
        if (!weeks) {
          weeks = new Map();
          for (const i of getIndex().byLabel.get(label) || []) {
            const wk = ledger[i][0] || 0;
            if (Number.isNaN(wk)) continue;
            let cursor = weeks.get(wk);
            if (!cursor) weeks.set(wk, (cursor = { rows: [], next: 0 }));
            cursor.rows.push(i);
          }
          upfrontCursors.set(label, weeks);
        }
        const wk = deal.startWeek || 0;
        const cursor = Number.isNaN(wk) ? null : weeks.get(wk);
        if (cursor && cursor.next < cursor.rows.length) {
          const i = cursor.rows[cursor.next++];
          ledgerAmt = Math.round(+ledger[i][2] || 0);
        }
      } else {
        for (let i = 0; i < ledger.length; i++) {
          if (usedUpfront.has(i)) continue;
          const row = ledger[i];
          if (!row || (row[0] || 0) !== (deal.startWeek || 0) || row[1] !== label) continue;
          ledgerAmt = Math.round(+row[2] || 0);
          usedUpfront.add(i);
          break;
        }
      }

      const stored = Math.round(+deal.upfrontFee || 0);
      if (ledgerAmt != null && stored !== ledgerAmt) {
        assignMigration(deal, "upfrontFee", ledgerAmt);
      } else if (ledgerAmt == null) {
        const boosted = boost(deal.category, deal.baseUpfrontFee);
        if (stored === deal.baseUpfrontFee && stored !== boosted) assignMigration(deal, "upfrontFee", boosted);
      }

      const storedEst = Math.round(+deal.quarterlyRoyaltyEst || 0);
      const boostedEst = boost(deal.category, deal.baseQuarterlyRoyaltyEst);
      if (storedEst === deal.baseQuarterlyRoyaltyEst && storedEst !== boostedEst) {
        assignMigration(deal, "quarterlyRoyaltyEst", boostedEst);
      }
    }

    const dealsByRoyaltyLabel = new Map();
    for (const deal of deals) {
      if (!deal) continue;
      const label = ipRoyaltyLabel(ip, deal);
      if (!dealsByRoyaltyLabel.has(label)) dealsByRoyaltyLabel.set(label, []);
      dealsByRoyaltyLabel.get(label).push(deal);
    }
    for (const [label, group] of dealsByRoyaltyLabel) {
      if (group.length !== 1) continue;
      const deal = group[0];
      let paid = 0;
      let found = false;
      const royaltyRows = indexed
        ? (getIndex().byLabel.get(label) || []).map((i) => ledger[i])
        : ledger;
      for (const row of royaltyRows) {
        if (!row || row[1] !== label) continue;
        const wk = row[0] || 0;
        if (wk < (deal.releaseWeek || 0)) continue;
        if (deal.endWeek != null && wk > deal.endWeek) continue;
        paid += Math.round(+row[2] || 0);
        found = true;
      }
      if (found && Math.round(+deal.totalRoyalties || 0) !== paid) {
        assignMigration(deal, "totalRoyalties", paid);
      }
    }

    for (const deal of deals) syncLicensedAdaptationFees(ip, deal);
  }
  return p;
}

export function getIpEntry(s, ipId) {
  const p = initIpPortfolio(s);
  const idx = syncIndex && syncIndex.s === s ? entryIndex(p) : null;
  if (idx) return Number.isNaN(ipId) ? null : idx.ids.get(ipId) || null;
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
    acquisitionCost: data.acquisitionCost ?? 0,
    marketIpId: data.marketIpId ?? null,
    licensingRecognitionDelta: data.licensingRecognitionDelta ?? 0,
    baseRecognition: data.recognition ?? 35,
    worldwide: data.worldwide ?? 0,
    tvRevenue: data.tvRevenue ?? 0,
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

export function filmBrandId(f) {
  if (!f) return null;
  if (f.primaryBrand != null && f.primaryBrand !== "") return +f.primaryBrand;
  if (Array.isArray(f.brands) && f.brands.length) return +f.brands[0];
  if (f.brand != null && f.brand !== "") return +f.brand;
  if (f.brandId != null && f.brandId !== "") return +f.brandId;
  return null;
}

export function filmUniverseId(s, f) {
  if (!f) return null;
  if (f.universe != null && f.universe !== "") return +f.universe;
  if (f.universeId != null && f.universeId !== "") return +f.universeId;
  const bid = filmBrandId(f);
  if (bid != null && s?.brands?.[bid]?.universe != null && s.brands[bid].universe !== "") {
    return +s.brands[bid].universe;
  }
  return null;
}

function showBrandId(show) {
  if (!show) return null;
  if (show.brandId != null && show.brandId !== "") return +show.brandId;
  if (show.brand != null && show.brand !== "") return +show.brand;
  return null;
}

function showUniverseId(s, show) {
  if (!show) return null;
  const bid = showBrandId(show);
  if (bid != null && s?.brands?.[bid]?.universe != null && s.brands[bid].universe !== "") {
    return +s.brands[bid].universe;
  }
  if (show.universeId != null && show.universeId !== "") return +show.universeId;
  if (show.universe != null && show.universe !== "") return +show.universe;
  return null;
}

function filmWorldwide(f) {
  return (f?.dom || 0) + (f?.int || 0);
}

function isPlayerFilm(f) {
  return Boolean(
    f &&
      f.company == null &&
      f.stage !== "Cancelled" &&
      !f.distributionOnly &&
      f.ipRights?.ownership !== false,
  );
}

const universeFilter = (u) => true;
universeFilter.key = (u) => u.id;

function universeById(s, id) {
  if (id == null || id === "") return null;
  const ctx = contextFor(s);
  if (ctx) {
    const list = s.universes || [];
    // A null universe entry originally throws when its id is read.
    if (!ctx.nullUniverseChecked || ctx.nullUniverseList !== list) {
      ctx.nullUniverseChecked = true;
      ctx.nullUniverseList = list;
      ctx.hasNullUniverse = list.some((u) => !u);
    }
    if (!ctx.hasNullUniverse) return idLookup(ctx, "universes", list, id, universeFilter);
  }
  return (s.universes || []).find((u) => sameId(u.id, id)) || null;
}

function brandById(s, id) {
  if (id == null || id === "") return null;
  const b = s?.brands?.[+id];
  return b && !b.deleted ? b : null;
}

export function isOwnedMarketIp(s, ip) {
  if (!ip || !ip.deal) return false;
  if (ip.deal === "Purchase") return true;
  return ip.holder === s?.studio;
}

export function marketIpAcquisitionCost(ip) {
  if (!ip) return 0;
  return Math.max(0, ip.paid || 0, ip.value || 0, ip.deal === "Purchase" ? ip.price || 0 : 0);
}

function marketIpForBrand(s, brandId) {
  if (brandId == null) return null;
  const ctx = contextFor(s);
  if (ctx) {
    const filter = (x) => x && isOwnedMarketIp(s, x);
    filter.key = (x) => x.brand;
    return idLookup(ctx, "market", s.empire?.ips || [], brandId, filter);
  }
  return (s.empire?.ips || []).find((x) => x && sameId(x.brand, brandId) && isOwnedMarketIp(s, x)) || null;
}

function boxOfficeRecognition(ww) {
  if (!(ww > 0)) return 0;
  return clamp(Math.round((Math.log10(ww) - 3.15) * 18), 0, 64);
}

export function computeFilmRecognition(f) {
  if (!f) return 12;
  const ww = filmWorldwide(f);
  const quality = f.quality ?? f.audienceScore ?? 60;
  const awards = (f.wins || 0) + Math.round((f.honors || 0) * 0.5) + Math.round((f.nominations || 0) * 0.15);
  let rec = 16 + quality * 0.22 + boxOfficeRecognition(ww) + Math.min(10, awards);
  if (ww >= 3_000_000) rec = Math.max(rec, 88 + Math.min(10, (ww - 3_000_000) / 200_000));
  else if (ww >= 1_000_000) rec = Math.max(rec, 78);
  else if (ww >= 500_000) rec = Math.max(rec, 68);
  else if (ww >= 200_000) rec = Math.max(rec, 58);
  if (f.release == null && ww <= 0) rec = Math.min(rec, 42);
  return clamp(Math.round(rec), 8, 100);
}

function computeShowRecognition(show) {
  if (!show) return 18;
  const quality = show.avgQuality || show.seasons?.at(-1)?.quality || 65;
  const revenue = show.totalRevenue || 0;
  const seasons = (show.seasons || []).filter((se) => se.stage === "Completed" || (se.episodesAired || 0) > 0).length;
  let rec = 20 + quality * 0.28 + Math.min(28, Math.log10(revenue + 10) * 6) + Math.min(8, seasons * 2);
  if (revenue >= 400_000) rec = Math.max(rec, 82);
  else if (revenue >= 150_000) rec = Math.max(rec, 70);
  return clamp(Math.round(rec), 10, 98);
}

export function marketPedigreeRecognition(marketIp) {
  if (!marketIp) return 0;
  const pop = marketIp.pop || 40;
  const fans = marketIp.fans || 0;
  const paid = marketIpAcquisitionCost(marketIp);
  let rec = 26 + pop * 0.55 + Math.min(14, Math.log10(fans + 10) * 3.2);
  if (paid >= 5_000_000 || marketIp.tier === "blockbuster") rec = Math.max(rec, 90);
  else if (paid >= 1_000_000 || marketIp.tier === "major") rec = Math.max(rec, 82);
  else if (paid >= 100_000) rec = Math.max(rec, 70);
  else if (marketIp.tier === "pd") rec = Math.max(rec, 58);
  return clamp(Math.round(rec), 12, 100);
}

function licensingDeltaOf(ip) {
  if (typeof ip?.licensingRecognitionDelta === "number") return ip.licensingRecognitionDelta;
  return sum(ip?.adaptations || [], (a) => a.recognitionDelta || 0);
}

function filmById(s, id) {
  const ctx = contextFor(s);
  if (ctx) return idLookup(ctx, "films", s.films || [], id);
  return (s.films || []).find((f) => f && f.id === id) || null;
}

function showById(s, id) {
  const ctx = contextFor(s);
  if (ctx) return idLookup(ctx, "shows", s.television?.series || [], id);
  return (s.television?.series || []).find((x) => x && x.id === id) || null;
}

function uniqueIds(list) {
  return [...new Set((list || []).filter((id) => id != null))];
}

function findFranchiseEntry(p, brandId) {
  const idx = entryIndex(p);
  if (idx) {
    const k = numericKey(brandId);
    return k == null ? null : idx.franchises.get(k) || null;
  }
  return p.entries.find((e) => e && e.origin !== "Shared Universe" && sameId(e.brandId, brandId)) || null;
}

function findUniverseEntry(p, universeId) {
  const idx = entryIndex(p);
  if (idx) {
    const k = numericKey(universeId);
    return k == null ? null : idx.universes.get(k) || null;
  }
  return (
    p.entries.find((e) => e && e.origin === "Shared Universe" && sameId(e.universeId, universeId)) || null
  );
}

function licenseUsesAdaptation(entry, adaptationId) {
  if (!Array.isArray(entry.licenses)) return false;
  return entry.licenses.some((deal) => deal && "ad_" + deal.id === adaptationId);
}

function recordFilmAdaptation(s, entry, f) {
  if (!entry || !f || f.release == null || f.release > (s.week || 0)) return;
  const ww = filmWorldwide(f);
  let adaptationMap = null;
  if (syncIndex && Array.isArray(entry.adaptations) && entry.adaptations.length >= 8) {
    let hit = syncIndex.adaptations.get(entry);
    if (!hit || hit.list !== entry.adaptations || hit.length !== entry.adaptations.length) {
      const map = new Map();
      for (const a of entry.adaptations) {
        if (!map.has(a.id) && !Number.isNaN(a.id)) map.set(a.id, a);
      }
      hit = { list: entry.adaptations, length: entry.adaptations.length, map };
      syncIndex.adaptations.set(entry, hit);
    }
    adaptationMap = hit.map;
  }
  const adaptationId = "ad_film_" + f.id;
  const existing = adaptationMap
    ? adaptationMap.get(adaptationId)
    : (entry.adaptations || []).find((a) => a.id === adaptationId);
  if (existing) {
    if (syncIndex && existing.totalRoyalties !== ww && licenseUsesAdaptation(entry, existing.id)) dirtyMigration();
    existing.totalRoyalties = ww;
    existing.quality = f.quality ?? existing.quality;
    existing.reception = (f.quality ?? 65) >= 72 ? "Hit" : (f.quality ?? 65) >= 52 ? "Mixed" : "Underperformed";
    return;
  }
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
  if (syncIndex && licenseUsesAdaptation(entry, adaptationId)) dirtyMigration();
  if (adaptationMap) {
    const hit = syncIndex.adaptations.get(entry);
    if (!adaptationMap.has(adaptationId)) adaptationMap.set(adaptationId, entry.adaptations[entry.adaptations.length - 1]);
    hit.length = entry.adaptations.length;
  }
}

function attachFilm(s, entry, f) {
  if (!entry || !f) return;
  if (!hasLinkedId(entry, "filmIds", f.id)) {
    entry.filmIds.push(f.id);
    linkedIdAdded(entry, "filmIds", f.id);
    indexedAttachment(entry, f.id, "film");
  }
  recordFilmAdaptation(s, entry, f);
}

function hasLinkedId(entry, field, id) {
  const list = entry[field];
  if (!syncIndex || list.length < 12) return list.includes(id);
  let fields = syncIndex.linked.get(entry);
  if (!fields) syncIndex.linked.set(entry, (fields = {}));
  let hit = fields[field];
  if (!hit || hit.list !== list || hit.length !== list.length) {
    hit = fields[field] = { list, length: list.length, set: new Set(list) };
  }
  return hit.set.has(id);
}

function linkedIdAdded(entry, field, id) {
  const hit = syncIndex?.linked.get(entry)?.[field];
  if (hit && hit.list === entry[field] && hit.length === entry[field].length - 1) {
    hit.set.add(id);
    hit.length++;
  }
}

function attachShow(entry, show, persist = true) {
  if (!entry || !show) return;
  if (!hasLinkedId(entry, "seriesIds", show.id)) {
    entry.seriesIds.push(show.id);
    linkedIdAdded(entry, "seriesIds", show.id);
    indexedAttachment(entry, show.id, "show");
  }
  if (persist && !show.ipId) show.ipId = entry.id;
}

function mergeEntryInto(target, source) {
  if (!target || !source || target === source) return;
  dirtyMigration();
  for (const id of source.filmIds || []) if (!target.filmIds.includes(id)) target.filmIds.push(id);
  for (const id of source.seriesIds || []) if (!target.seriesIds.includes(id)) target.seriesIds.push(id);
  for (const lic of source.licenses || []) {
    if (!target.licenses.some((x) => x.id === lic.id)) {
      lic.ipId = target.id;
      target.licenses.push(lic);
    }
  }
  for (const ad of source.adaptations || []) {
    if (!target.adaptations.some((x) => x.id === ad.id)) target.adaptations.push(ad);
  }
  target.totalLicensingIncome = (target.totalLicensingIncome || 0) + (source.totalLicensingIncome || 0);
  target.licensingRecognitionDelta = (target.licensingRecognitionDelta || 0) + licensingDeltaOf(source);
  target.commissionCost = Math.max(target.commissionCost || 0, source.commissionCost || 0);
  target.acquisitionCost = Math.max(target.acquisitionCost || 0, source.acquisitionCost || 0);
}

function sentimentFromQuality(quality, fallback = 0) {
  if (quality == null) return fallback;
  if (quality >= 70) return 12;
  if (quality < 50) return -8;
  return 2;
}

// Group brand recognition by universe only for the duration needed by the
// caller; child entries update their brands before universe entries refresh.
function universeBrandRecognition(s, universeId) {
  const ctx = contextFor(s);
  if (ctx) {
    if (!ctx.brandGroups) {
      ctx.brandGroups = new Map();
      for (const b of s.brands || []) {
        if (!b || b.deleted) continue;
        const k = numericKey(b.universe);
        if (k != null) addToGroup(ctx.brandGroups, k, b);
      }
    }
    const k = numericKey(universeId);
    return ((k != null && ctx.brandGroups.get(k)) || []).map((b) => b.recognition || 0);
  }
  const memberRecs = [];
  for (const b of s.brands || []) {
    if (!b || b.deleted || !sameId(b.universe, universeId)) continue;
    memberRecs.push(b.recognition || 0);
  }
  return memberRecs;
}

function refreshEntryMetrics(s, ip, persist = true) {
  const films = (ip.filmIds || []).map((id) => filmById(s, id)).filter(isPlayerFilm);
  const shows = (ip.seriesIds || []).map((id) => showById(s, id)).filter(Boolean);
  ip.filmIds = uniqueIds(films.map((f) => f.id));
  ip.seriesIds = uniqueIds(shows.map((x) => x.id));
  ip.worldwide = sum(films, filmWorldwide);
  ip.tvRevenue = sum(shows, (x) => x.totalRevenue || 0);

  const childRecs = [
    ...films.map(computeFilmRecognition),
    ...shows.map(computeShowRecognition),
  ];
  const pedigree = marketPedigreeRecognition(marketIpForBrand(s, ip.brandId));
  const brand = brandById(s, ip.brandId);
  const universe = universeById(s, ip.universeId);
  if (ip.baseRecognition == null) {
    ip.baseRecognition = clamp((ip.recognition || 35) - licensingDeltaOf(ip), 0, 100);
  }
  let base = ip.baseRecognition || 35;

  if (ip.origin === "Shared Universe") {
    const memberRecs = universeBrandRecognition(s, ip.universeId);
    base = Math.max(10, ...memberRecs, ...childRecs);
    if (ip.worldwide >= 3_000_000) base = Math.max(base, 88);
    else if (ip.worldwide >= 1_000_000) base = Math.max(base, 80);
    if (memberRecs.length >= 2) {
      base = Math.min(100, base + 2);
    }
  } else if (ip.brandId != null) {
    base = Math.max(pedigree, ...childRecs, ip.baseRecognition || 0, 8);
    if (ip.worldwide >= 3_000_000) base = Math.max(base, 88);
    else if (ip.worldwide >= 1_000_000) base = Math.max(base, 78);
    if (ip.acquisitionCost >= 5_000_000) base = Math.max(base, 92);
    else if (ip.acquisitionCost >= 1_000_000) base = Math.max(base, 84);
  } else if (films.length === 1 && !shows.length) {
    base = computeFilmRecognition(films[0]);
  } else if (shows.length && !films.length) {
    base = Math.max(...shows.map(computeShowRecognition));
  } else if (films.length || shows.length) {
    base = Math.max(base, ...childRecs);
  }

  ip.baseRecognition = clamp(Math.round(base), 0, 100);
  ip.licensingRecognitionDelta = licensingDeltaOf(ip);
  ip.recognition = clamp(Math.round(ip.baseRecognition + ip.licensingRecognitionDelta), 0, 100);

  const qualities = [
    ...films.map((f) => f.audienceScore ?? f.quality).filter((q) => q != null),
    ...shows.map((x) => x.avgQuality).filter((q) => q != null),
  ];
  if (qualities.length) {
    const avg = sum(qualities, (q) => q) / qualities.length;
    const qualityTerm = sentimentFromQuality(avg) * 0.65;
    const licensingTerm = ip.licensingSentimentDelta || 0;
    ip.sentiment = clamp(Math.round((ip.sentiment || 0) * 0.35 + qualityTerm + licensingTerm), -100, 100);
    if (sentimentRecording) sentimentRecording.push({ ip, qualityTerm, licensingTerm });
  }

  if (persist && brand) brand.recognition = clamp(ip.recognition, 0, 100);
  if (persist && ip.origin === "Shared Universe" && universe) {
    universe.recognition = clamp(ip.recognition, 0, 100);
  }
}

function rollupParents(s, p, persist = true) {
  for (const entry of p.entries) {
    if (entry.origin === "Shared Universe" || entry.brandId == null) continue;
    const brand = brandById(s, entry.brandId);
    if (brand?.universe != null) entry.universeId = +brand.universe;
  }

  let childrenByUniverse = null;
  if (contextFor(s)) {
    childrenByUniverse = new Map();
    for (const child of p.entries) {
      const k = numericKey(child.universeId);
      if (k != null) addToGroup(childrenByUniverse, k, child);
    }
    syncIndex.brandGroups = null;
  }
  for (const uni of p.entries.filter((e) => e.origin === "Shared Universe")) {
    const filmIds = [...(uni.filmIds || [])];
    const seriesIds = [...(uni.seriesIds || [])];
    let acquisitionCost = 0;
    let licensingIncome = uni.totalLicensingIncome || 0;
    const universeKey = numericKey(uni.universeId);
    const children = childrenByUniverse
      ? (universeKey != null && childrenByUniverse.get(universeKey)) || []
      : p.entries;
    for (const child of children) {
      if (child === uni) continue;
      if (!sameId(child.universeId, uni.universeId)) continue;
      filmIds.push(...(child.filmIds || []));
      seriesIds.push(...(child.seriesIds || []));
      acquisitionCost += child.acquisitionCost || 0;
      licensingIncome += child.totalLicensingIncome || 0;
    }
    uni.filmIds = uniqueIds(filmIds);
    uni.seriesIds = uniqueIds(seriesIds);
    uni.acquisitionCost = acquisitionCost;
    uni.totalLicensingIncome = licensingIncome;
    refreshEntryMetrics(s, uni, persist);
  }
}

function dedupeLegacyEntries(s, p, persist = true) {
  const claimedFilms = new Map();
  const claimedShows = new Map();
  for (const entry of p.entries) {
    if (entry.origin === "Film" || entry.origin === "Television") continue;
    for (const id of entry.filmIds || []) claimedFilms.set(id, entry);
    for (const id of entry.seriesIds || []) claimedShows.set(id, entry);
  }

  const keep = [];
  for (const entry of p.entries) {
    if (entry.origin === "Film") {
      const filmId = entry.filmIds?.[0];
      const film = filmById(s, filmId);
      const brandId = filmBrandId(film);
      const uniId = filmUniverseId(s, film);
      const parent =
        (brandId != null && findFranchiseEntry(p, brandId)) ||
        (uniId != null && findUniverseEntry(p, uniId)) ||
        claimedFilms.get(filmId);
      if (parent && parent !== entry) {
        mergeEntryInto(parent, entry);
        if (persist && film) film.ipId = parent.id;
        continue;
      }
    }
    if (entry.origin === "Television") {
      const showId = entry.seriesIds?.[0];
      const show = showById(s, showId);
      const brandId = showBrandId(show);
      const uniId = showUniverseId(s, show);
      const parent =
        (brandId != null && findFranchiseEntry(p, brandId)) ||
        (uniId != null && findUniverseEntry(p, uniId)) ||
        claimedShows.get(showId);
      if (parent && parent !== entry) {
        mergeEntryInto(parent, entry);
        if (persist && show) show.ipId = parent.id;
        continue;
      }
    }
    keep.push(entry);
  }
  p.entries = keep;
  if (syncIndex && syncIndex.p === p) {
    syncIndex.entries = null;
    syncIndex.adaptations = new WeakMap();
    syncIndex.linked = new WeakMap();
    rebuildStandalone(syncIndex);
  }
}

function cloneIpPortfolio(s) {
  const src = s?.ipPortfolio && typeof s.ipPortfolio === "object" ? s.ipPortfolio : null;
  const cloned = JSON.parse(
    JSON.stringify({
      entries: Array.isArray(src?.entries) ? src.entries : [],
      nextId: typeof src?.nextId === "number" && src.nextId >= 1 ? src.nextId : (src?.entries?.length || 0) + 1,
      totalLicensingRevenue: typeof src?.totalLicensingRevenue === "number" ? src.totalLicensingRevenue : 0,
      history: Array.isArray(src?.history) ? src.history : [],
    }),
  );
  if (!Array.isArray(cloned.entries)) cloned.entries = [];
  if (typeof cloned.nextId !== "number" || cloned.nextId < 1) cloned.nextId = cloned.entries.length + 1;
  return cloned;
}

function entryById(p, ipId) {
  const idx = entryIndex(p);
  if (idx) return Number.isNaN(ipId) ? null : idx.ids.get(ipId) || null;
  return (p?.entries || []).find((e) => e.id === ipId) || null;
}

// Automatically links existing/new original films, franchises, universes, and TV series into the IP registry
export function syncIpPortfolio(s, options = {}) {
  if (options?.persist === false && renderCacheActive()) {
    return renderMemo("ip:syncReadOnly", () => syncIpPortfolioUncached(s, options));
  }
  return syncIpPortfolioUncached(s, options);
}

function syncIpPortfolioUncached(s, options = {}) {
  const size =
    (s.ipPortfolio?.entries?.length || 0) +
    (s.films?.length || 0) +
    (s.brands?.length || 0) +
    (s.television?.series?.length || 0);
  if (size < 60) {
    // Keep small portfolios on the direct path.
    const previous = syncIndex;
    syncIndex = null;
    try {
      return syncIpPortfolioPass(s, options);
    } finally {
      syncIndex = previous;
    }
  }
  const previous = syncIndex;
  syncIndex = {
    s, p: null, entries: null, standaloneFilms: null, standaloneShows: null,
    adaptations: new WeakMap(), linked: new WeakMap(),
  };
  try {
    return syncIpPortfolioPass(s, options);
  } finally {
    syncIndex = previous;
  }
}

function syncIpPortfolioPass(s, { persist = true } = {}) {
  const p = persist ? initIpPortfolio(s) : cloneIpPortfolio(s);
  if (syncIndex) syncIndex.p = p;

  for (const u of s.universes || []) {
    if (!u) continue;
    let entry = findUniverseEntry(p, u.id);
    if (!entry) {
      entry = makeIpRecord(p, {
        title: u.title || u.name || "Shared Universe",
        genre: u.genre || "Action",
        origin: "Shared Universe",
        universeId: u.id,
        recognition: clamp(Math.round(u.recognition || 10), 5, 100),
        createdWeek: s.week || 0,
      });
      p.entries.push(entry);
      portfolioEntryAdded(p, entry);
    } else {
      if (syncIndex && entry.title !== (u.title || u.name || entry.title)) dirtyMigration();
      entry.title = u.title || u.name || entry.title;
      const beforeUniverse = entry.universeId;
      const beforeBrand = entry.brandId;
      entry.universeId = u.id;
      entry.brandId = null;
      if (!Object.is(beforeUniverse, entry.universeId) || beforeBrand != null) invalidateEntries();
    }
  }

  const brands = s.brands || [];
  for (let idx = 0; idx < brands.length; idx++) {
    const b = brands[idx];
    if (!b || b.deleted) continue;
    const brandId = b.id != null ? +b.id : idx;
    let entry = findFranchiseEntry(p, brandId) || findFranchiseEntry(p, idx);
    const market = marketIpForBrand(s, brandId) || marketIpForBrand(s, idx);
    const acquisitionCost = marketIpAcquisitionCost(market);
    if (!entry) {
      entry = makeIpRecord(p, {
        title: b.title || "Franchise #" + (idx + 1),
        genre: b.genre || "Action",
        origin: "Franchise",
        brandId,
        universeId: b.universe ?? b.universeId ?? null,
        recognition: clamp(Math.round(Math.max(b.recognition || 0, marketPedigreeRecognition(market), 12)), 5, 100),
        createdWeek: s.week || 0,
        acquisitionCost,
        marketIpId: market?.id ?? null,
      });
      p.entries.push(entry);
      portfolioEntryAdded(p, entry);
    } else {
      const beforeBrand = entry.brandId;
      if (syncIndex && entry.title !== (b.title || entry.title)) dirtyMigration();
      entry.title = b.title || entry.title;
      entry.brandId = brandId;
      entry.origin = "Franchise";
      if (numericKey(beforeBrand) !== numericKey(entry.brandId)) invalidateEntries();
      entry.universeId = b.universe ?? b.universeId ?? entry.universeId ?? null;
      entry.acquisitionCost = Math.max(entry.acquisitionCost || 0, acquisitionCost);
      if (market) entry.marketIpId = market.id;
    }
  }

  for (const f of s.films || []) {
    if (!isPlayerFilm(f)) continue;
    const brandId = filmBrandId(f);
    if (brandId != null && brandById(s, brandId)) {
      const entry = findFranchiseEntry(p, brandId);
      if (entry) {
        attachFilm(s, entry, f);
        if (persist) f.ipId = entry.id;
      }
      continue;
    }
    if (f.ipId) {
      const entry = persist ? getIpEntry(s, f.ipId) : entryById(p, f.ipId);
      if (entry && entry.origin !== "Shared Universe") {
        attachFilm(s, entry, f);
        continue;
      }
    }
    const uniId = filmUniverseId(s, f);
    if (uniId != null && universeById(s, uniId)) {
      const entry = findUniverseEntry(p, uniId);
      if (entry) {
        attachFilm(s, entry, f);
        if (persist) f.ipId = entry.id;
      }
      continue;
    }
    let entry = findStandaloneFilm(p, f);
    if (!entry && (f.original || f.stage === "Library" || f.release != null)) {
      entry = makeIpRecord(p, {
        title: f.title,
        genre: f.genre || "Drama",
        origin: "Film",
        universeId: f.universe ?? f.universeId ?? null,
        filmIds: [f.id],
        recognition: computeFilmRecognition(f),
        sentiment: sentimentFromQuality(f.audienceScore ?? f.quality, 2),
        createdWeek: f.release ?? s.week ?? 0,
      });
      p.entries.push(entry);
      portfolioEntryAdded(p, entry);
      if (persist) f.ipId = entry.id;
    } else if (entry) {
      attachFilm(s, entry, f);
      if (persist) f.ipId = entry.id;
    }
  }

  for (const show of s.television?.series || []) {
    if (!show || (show.status === "Cancelled" && !show.seasons?.length)) continue;
    const brandId = showBrandId(show);
    if (brandId != null && brandById(s, brandId)) {
      const entry = findFranchiseEntry(p, brandId);
      if (entry) attachShow(entry, show, persist);
      continue;
    }
    if (show.ipId) {
      const entry = persist ? getIpEntry(s, show.ipId) : entryById(p, show.ipId);
      if (entry && entry.origin !== "Franchise" && entry.origin !== "Shared Universe") {
        attachShow(entry, show, persist);
        continue;
      }
    }
    const uniId = showUniverseId(s, show);
    if (uniId != null && universeById(s, uniId)) {
      const entry = findUniverseEntry(p, uniId);
      if (entry) attachShow(entry, show, persist);
      continue;
    }
    let entry = findStandaloneShow(p, show);
    if (!entry) {
      entry = makeIpRecord(p, {
        title: show.title,
        genre: show.genre || "Drama",
        origin: "Television",
        brandId: null,
        universeId: show.universeId ?? null,
        seriesIds: [show.id],
        recognition: computeShowRecognition(show),
        createdWeek: show.createdWeek ?? s.week ?? 0,
      });
      p.entries.push(entry);
      portfolioEntryAdded(p, entry);
    }
    attachShow(entry, show, persist);
  }

  dedupeLegacyEntries(s, p, persist);

  for (const entry of p.entries) {
    if (entry.origin === "Shared Universe") continue;
    refreshEntryMetrics(s, entry, persist);
  }
  rollupParents(s, p, persist);
  return p;
}

export function isTopLevelIp(s, ip) {
  if (!ip) return false;
  if (ip.origin === "Shared Universe") return Boolean(universeById(s, ip.universeId));
  if (ip.brandId != null) {
    const brand = brandById(s, ip.brandId);
    if (!brand) return false;
    if (brand.universe != null && universeById(s, brand.universe)) return false;
    return true;
  }
  if (ip.universeId != null && universeById(s, ip.universeId)) return false;
  const film = ip.filmIds?.length === 1 ? filmById(s, ip.filmIds[0]) : null;
  if (film && filmBrandId(film) != null && brandById(s, filmBrandId(film))) return false;
  const show = ip.seriesIds?.length === 1 ? showById(s, ip.seriesIds[0]) : null;
  if (show && showBrandId(show) != null && brandById(s, showBrandId(show))) return false;
  return true;
}

export function topLevelIpEntries(s, { persist = true } = {}) {
  const p = syncIpPortfolio(s, { persist });
  return p.entries.filter((ip) => isTopLevelIp(s, ip));
}

export function resolveTopLevelIp(s, ipId) {
  const p = syncIpPortfolio(s);
  const ip = p.entries.find((e) => String(e.id) === String(ipId)) || null;
  if (!ip) return topLevelIpEntries(s)[0] || null;
  if (isTopLevelIp(s, ip)) return ip;
  if (ip.universeId != null) {
    const uni = findUniverseEntry(p, ip.universeId);
    if (uni) return uni;
  }
  if (ip.brandId != null) {
    const brand = brandById(s, ip.brandId);
    if (brand?.universe != null) {
      const uni = findUniverseEntry(p, brand.universe);
      if (uni) return uni;
    }
    const franchise = findFranchiseEntry(p, ip.brandId);
    if (franchise) return franchise;
  }
  return ip;
}

export function rolledUniverseRecognition(s, universeId) {
  const p = syncIpPortfolio(s, { persist: false });
  const uni = findUniverseEntry(p, universeId);
  if (uni) return uni.recognition || 0;
  return universeById(s, universeId)?.recognition || 0;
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
  entry.baseRecognition = initialRec;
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

function licenseValueMultiplier(s, ip) {
  const value = Math.max(1, ipEntryValuation(s, ip, { skipLicenseResidual: true }));
  return clamp(Math.pow(value / 2500, 0.42), 1, 80);
}

export function quoteIpLicense(s, ip, categoryId, { territory = "Worldwide", exclusive = true, creativeApproval = true, termWeeks = 104, boosted = true } = {}) {
  const cat = IP_CATEGORIES[categoryId];
  if (!cat || !ip) return null;
  const recFactor = 0.45 + (ip.recognition || 30) / 50;
  const sentFactor = clamp(1 + (ip.sentiment || 0) / 250, 0.65, 1.35);
  const terrMult = territory === "Worldwide" ? 1.0 : territory === "North America" ? 0.62 : 0.48;
  const exclMult = exclusive ? 1.35 : 0.78;
  const termMult = clamp(termWeeks / 104, 0.55, 2.1);
  const repMult = 0.8 + (s.rep || 40) / 200;
  const valueMult = licenseValueMultiplier(s, ip);

  const upfrontFee = Math.max(
    60,
    Math.round(350 * cat.upfrontMult * recFactor * sentFactor * terrMult * exclMult * termMult * repMult * valueMult),
  );
  const quarterlyRoyaltyEst = Math.max(
    25,
    Math.round(upfrontFee * cat.royaltyRate * 1.35),
  );
  const shownUpfront = boosted ? boostedIpLicenseIncome(s, cat.id, upfrontFee) : upfrontFee;
  const shownRoyalty = boosted ? boostedIpLicenseIncome(s, cat.id, quarterlyRoyaltyEst) : quarterlyRoyaltyEst;
  return {
    category: cat.id,
    label: cat.label,
    partner: cat.id === "television" ? defaultIpTvPartner(s, ip.id) : cat.defaultPartner,
    upfrontFee: shownUpfront,
    quarterlyRoyaltyEst: shownRoyalty,
    baseUpfrontFee: upfrontFee,
    baseQuarterlyRoyaltyEst: quarterlyRoyaltyEst,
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
  const ip = resolveTopLevelIp(s, d?.ipId) || getIpEntry(s, d?.ipId);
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
    boosted: false,
  });
  const paidUpfront = boostedIpLicenseIncome(s, cat.id, quote.upfrontFee);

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
    upfrontFee: paidUpfront,
    baseUpfrontFee: quote.upfrontFee,
    royaltyRate: quote.royaltyRate,
    quarterlyRoyaltyEst: boostedIpLicenseIncome(s, cat.id, quote.quarterlyRoyaltyEst),
    baseQuarterlyRoyaltyEst: quote.quarterlyRoyaltyEst,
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
  ip.totalLicensingIncome += paidUpfront;
  p.totalLicensingRevenue += paidUpfront;

  if (territory !== "Worldwide" && !ip.restrictions.territoryCarveOuts.includes(territory)) {
    ip.restrictions.territoryCarveOuts.push(territory);
  }
  if (creativeApproval) ip.restrictions.creativeApprovalRequired = true;

  pay(
    s,
    null,
    "IP License Upfront · " + ip.title + " (" + cat.label + ")",
    paidUpfront,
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
      money(paidUpfront) +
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
      money(paidUpfront) +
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

  ip.licensingRecognitionDelta = (ip.licensingRecognitionDelta || 0) + recDelta;
  ip.licensingSentimentDelta = (ip.licensingSentimentDelta || 0) + sentDelta;
  ip.recognition = clamp(Math.round((ip.baseRecognition ?? ip.recognition) + ip.licensingRecognitionDelta), 0, 100);
  ip.sentiment = clamp(Math.round(ip.sentiment + sentDelta), -100, 100);

  // Propagate brand recognition impact to linked franchise in s.brands
  if (ip.brandId != null && s.brands?.[ip.brandId]) {
    s.brands[ip.brandId].recognition = clamp(
      Math.round((s.brands[ip.brandId].recognition || 30) + recDelta * 0.7),
      5,
      100,
    );
  }
  if (ip.origin === "Shared Universe" && ip.universeId != null) {
    const uni = universeById(s, ip.universeId);
    if (uni) uni.recognition = clamp(Math.round((uni.recognition || 10) + recDelta * 0.7), 5, 100);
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

function demandFromEntry(entry) {
  if (!entry) return 1.0;
  const sentimentLift = (entry.sentiment || 0) / 500;
  const recentAdaptations = (entry.adaptations || []).slice(-4);
  const adaptationDelta = sum(recentAdaptations, (a) => a.demandDelta || 0);
  return Number(clamp(1 + sentimentLift * 0.55 + adaptationDelta * 0.65, 0.8, 1.24).toFixed(3));
}

function demandEntryFor(s, { ipId = null, brandId = null, universeId = null, filmId = null, seriesId = null } = {}) {
  const p = initIpPortfolio(s);
  let film = filmId != null ? filmById(s, filmId) : null;
  let show = seriesId ? showById(s, seriesId) : null;
  let resolvedBrand = brandId;
  let resolvedUniverse = universeId;
  if (film) {
    if (resolvedBrand == null) resolvedBrand = filmBrandId(film);
    if (resolvedUniverse == null) resolvedUniverse = filmUniverseId(s, film);
  }
  if (show) {
    if (resolvedBrand == null) resolvedBrand = showBrandId(show);
    if (resolvedUniverse == null) resolvedUniverse = showUniverseId(s, show);
  }
  if (resolvedBrand != null && resolvedUniverse == null) {
    const brand = brandById(s, resolvedBrand);
    if (brand?.universe != null) resolvedUniverse = brand.universe;
  }

  if (resolvedUniverse != null) {
    const uni = findUniverseEntry(p, resolvedUniverse);
    if (uni) return uni;
  }
  if (resolvedBrand != null) {
    const franchise = findFranchiseEntry(p, resolvedBrand);
    if (franchise) return franchise;
  }
  if (ipId) {
    const direct = p.entries.find((e) => e.id === ipId);
    if (direct) return resolveTopLevelIp(s, direct.id) || direct;
  }
  return (
    p.entries.find(
      (e) =>
        (filmId != null && e.filmIds.includes(filmId)) ||
        (seriesId && e.seriesIds.includes(seriesId)),
    ) || null
  );
}

let sentimentRecording = null;

// Flatten the state a sync can change. Sentiment and shared-universe licensing
// income are deliberately left out because repeated syncs keep changing them.
function stablePortfolioSnapshot(s) {
  const out = [];
  const p = s.ipPortfolio;
  out.push(p, p?.entries?.length, p?.nextId, p?.totalLicensingRevenue, p?.history?.length, s.ledger, s.ledger?.length);
  for (const e of p?.entries || []) {
    out.push(e);
    if (!e) continue;
    for (const key of Object.keys(e)) {
      if (key === "sentiment") continue;
      if (key === "totalLicensingIncome" && e.origin === "Shared Universe") continue;
      const v = e[key];
      out.push(key);
      if (Array.isArray(v)) {
        out.push(v.length);
        if (key === "licenses" || key === "adaptations") {
          for (const item of v) {
            out.push(item);
            if (item && typeof item === "object") {
              for (const field of Object.keys(item)) out.push(field, item[field]);
            }
          }
        } else {
          for (const item of v) out.push(item);
        }
      } else out.push(v);
    }
    out.push(stableSnapshotEnd);
  }
  for (const f of s.films || []) out.push(f?.ipId);
  out.push(stableSnapshotEnd);
  for (const show of s.television?.series || []) out.push(show?.ipId);
  out.push(stableSnapshotEnd);
  for (const b of s.brands || []) out.push(b?.recognition);
  out.push(stableSnapshotEnd);
  for (const u of s.universes || []) out.push(u?.recognition);
  return out;
}
const stableSnapshotEnd = Symbol("end");

function sameSnapshot(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
  return true;
}

// The original portfolio table recalculated demand for every row, and each
// calculation resynchronized the whole portfolio. Keep those repeated sentiment
// and universe-income updates, but apply only those updates once the portfolio
// structure has settled.
export function mapIpPortfolioRows(s, visible, renderRow) {
  if (visible.length < 20) {
    return visible.map((ip) => renderRow(ip, ipDemandModifier(s, { ipId: ip.id })));
  }

  let replay = null;
  let resolve = null;
  let attempts = 0;
  const result = [];

  const canResolveDirectly = (ip) => {
    if (!ip?.id) return false;
    const entries = s.ipPortfolio?.entries;
    return Array.isArray(entries);
  };

  for (const ip of visible) {
    let demand;
    if (replay && ip.id && resolve.has(ip.id)) {
      replay();
      demand = demandFromEntry(resolve.get(ip.id));
    } else if (!replay && attempts < 3 && canResolveDirectly(ip) &&
               s.ipPortfolio.entries.some((e) => e && e.id === ip.id)) {
      attempts++;
      const before = stablePortfolioSnapshot(s);
      const recorded = [];
      sentimentRecording = recorded;
      try {
        demand = ipDemandModifier(s, { ipId: ip.id });
      } finally {
        sentimentRecording = null;
      }
      const after = stablePortfolioSnapshot(s);
      if (sameSnapshot(before, after)) {
        const p = s.ipPortfolio;
        const byId = new Map();
        const byString = new Map();
        for (const e of p.entries) {
          if (!e) continue;
          if (!Number.isNaN(e.id) && !byId.has(e.id)) byId.set(e.id, e);
          const key = String(e.id);
          if (!byString.has(key)) byString.set(key, e);
        }
        const universeEntries = new Map();
        const franchiseEntries = new Map();
        for (const e of p.entries) {
          if (!e) continue;
          const isUniverse = e.origin === "Shared Universe";
          const k = numericKey(isUniverse ? e.universeId : e.brandId);
          const map = isUniverse ? universeEntries : franchiseEntries;
          if (k != null && !map.has(k)) map.set(k, e);
        }
        const lookupNumeric = (map, id) => {
          const k = numericKey(id);
          return k == null ? null : map.get(k) || null;
        };
        const previous = syncIndex;
        syncIndex = {
          s, p: null, entries: null, standaloneFilms: null, standaloneShows: null,
          adaptations: new WeakMap(), linked: new WeakMap(),
        };
        resolve = new Map();
        try {
          for (const row of visible) {
            if (!row.id || !byId.has(row.id)) continue;
            const direct = byId.get(row.id);
            let target = byString.get(String(direct.id)) || null;
            if (!target) continue;
            if (!isTopLevelIp(s, target)) {
              let parent = null;
              if (target.universeId != null) parent = lookupNumeric(universeEntries, target.universeId);
              if (!parent && target.brandId != null) {
                const brand = brandById(s, target.brandId);
                if (brand?.universe != null) parent = lookupNumeric(universeEntries, brand.universe);
                if (!parent) parent = lookupNumeric(franchiseEntries, target.brandId);
              }
              if (parent) target = parent;
            }
            resolve.set(row.id, target);
          }
        } finally {
          syncIndex = previous;
        }

        const children = new Map();
        for (const child of p.entries) {
          const k = numericKey(child.universeId);
          if (k != null) addToGroup(children, k, child);
        }
        const universes = [];
        for (const uni of p.entries) {
          if (uni.origin !== "Shared Universe") continue;
          const list = lookupChildren(children, uni.universeId).filter((child) => child !== uni);
          const hasUniverseChild = list.some((child) => child.origin === "Shared Universe");
          universes.push({
            uni, list, hasUniverseChild,
            contributing: list.filter((child) => child.totalLicensingIncome),
          });
        }
        let changing = recorded;
        replay = () => {
          for (const u of universes) {
            let income = u.uni.totalLicensingIncome || 0;
            const list = u.hasUniverseChild ? u.list : u.contributing;
            for (const child of list) income += child.totalLicensingIncome || 0;
            u.uni.totalLicensingIncome = income;
          }
          for (let i = 0; i < changing.length; i++) {
            const c = changing[i];
            c.ip.sentiment = clamp(Math.round((c.ip.sentiment || 0) * 0.35 + c.qualityTerm + c.licensingTerm), -100, 100);
          }
          // A fixed point remains fixed, because the same sentiment produces
          // the same next value.
          changing = changing.filter((c) => {
            const next = clamp(Math.round((c.ip.sentiment || 0) * 0.35 + c.qualityTerm + c.licensingTerm), -100, 100);
            return !Object.is(c.ip.sentiment, next);
          });
        };
      }
    } else {
      demand = ipDemandModifier(s, { ipId: ip.id });
    }
    result.push(renderRow(ip, demand));
  }
  return result;
}

function lookupChildren(children, id) {
  const k = numericKey(id);
  return (k != null && children.get(k)) || [];
}

// Demand multiplier for films & TV series linked to an IP (can be < 1.0 after flops or > 1.0 after hits)
export function ipDemandModifier(s, opts = {}) {
  const entry = demandEntryFor(s, opts);
  return demandFromEntry(entry);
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

function licenseResidualValue(s, ip) {
  let total = 0;
  const week = s?.week || 0;
  for (const lic of activeLicensesFor(ip, week)) {
    const remainingQuarters = Math.max(0, Math.ceil((lic.endWeek - week) / 13));
    const qFactor = lic.quality != null ? clamp(lic.quality / 65, 0.35, 1.65) : 0.85;
    total += Math.round(royaltyEstimateBase(lic) * Math.min(8, remainingQuarters) * 0.5 * qFactor);
  }
  return total;
}

function performanceEquity(ip) {
  const rec = ip.recognition || 0;
  const sentFactor = clamp(1 + (ip.sentiment || 0) / 200, 0.5, 1.5);
  const recEquity = Math.round(rec * 18 * sentFactor);
  const boxEquity = Math.round((ip.worldwide || 0) * 0.22 * sentFactor);
  const tvEquity = Math.round((ip.tvRevenue || 0) * 0.35 * sentFactor);
  const commission = Math.round((ip.commissionCost || 0) * 0.85);
  const licensing = Math.round((ip.totalLicensingIncome || 0) * 1.8);
  return Math.max(0, recEquity + boxEquity + tvEquity + commission + licensing);
}

/** Per-IP valuation used by the portfolio table, licensing quotes, and studio books. */
export function ipEntryValuation(s, ip, { skipLicenseResidual = false } = {}) {
  if (!ip) return 0;
  const acquisition = Math.max(0, ip.acquisitionCost || 0);
  const performance = performanceEquity(ip);
  const grownAcquisition = acquisition > 0
    ? Math.max(acquisition, Math.round(acquisition * (0.92 + (ip.recognition || 0) / 800) + performance * 0.15))
    : 0;
  const core = Math.max(grownAcquisition, performance, acquisition);
  const licenses = skipLicenseResidual ? 0 : licenseResidualValue(s, ip);
  return Math.round(core + licenses);
}

export function ipPortfolioValuation(s) {
  let total = 0;
  for (const ip of topLevelIpEntries(s, { persist: false })) total += ipEntryValuation(s, ip);
  return Math.round(total);
}

export function studioIpAssetValue(s) {
  return ipPortfolioValuation(s);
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
        const royalty = boostedIpLicenseIncome(
          s,
          deal.category,
          Math.max(15, Math.round((royaltyEstimateBase(deal) || 50) * qualityMult * recMult)),
        );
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
