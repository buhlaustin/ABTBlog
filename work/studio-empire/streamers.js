// Real streaming platforms with historical US launch dates, parent-company
// consolidation and licensing relationships. Generic for every studio.
import { monthIndex } from "./world.js";
import { parentAtDate } from "./history.js";

// Dates are { year, month } (month 1-12). Prices in $/month, subs = paid subscribers at launch era.
export const STREAMING_PLATFORMS = [
  { id: "netflix", name: "Netflix", launch: { year: 2007, month: 1 }, price: 10, subs: 47000000, parents: [] },
  { id: "hulu", name: "Hulu", launch: { year: 2008, month: 3 }, price: 8, subs: 12000000, parents: [] },
  { id: "prime", name: "Prime Video", launch: { year: 2011, month: 2 }, price: 9, subs: 40000000, parents: ["Amazon MGM Studios"] },
  {
    id: "paramount",
    name: "CBS All Access",
    launch: { year: 2014, month: 10 },
    rebrands: [{ year: 2021, month: 3, name: "Paramount+" }],
    price: 6,
    subs: 2000000,
    parents: ["Viacom", "ViacomCBS", "Paramount Global"],
  },
  { id: "apple", name: "Apple TV+", launch: { year: 2019, month: 11 }, price: 5, subs: 10000000, parents: [] },
  {
    id: "disney",
    name: "Disney+",
    launch: { year: 2019, month: 11 },
    price: 7,
    subs: 26500000,
    parents: ["The Walt Disney Company"],
  },
  {
    id: "hbomax",
    name: "HBO Max",
    launch: { year: 2020, month: 5 },
    rebrands: [{ year: 2023, month: 5, name: "Max" }],
    price: 15,
    subs: 4000000,
    parents: ["Time Warner", "WarnerMedia", "Warner Bros. Discovery"],
  },
  { id: "peacock", name: "Peacock", launch: { year: 2020, month: 7 }, price: 5, subs: 10000000, parents: ["Comcast / NBCUniversal"] },
];

const ym = (year, month = 1) => year * 12 + (month - 1);

export function simYearMonth(s, week = s.week || 0) {
  const year = (s.year || 2016) + Math.floor(week / 52);
  return { year, month: monthIndex(week) + 1 };
}

export function platformLive(p, year, month) {
  return ym(year, month) >= ym(p.launch.year, p.launch.month);
}

export function platformName(p, year, month) {
  let n = p.name;
  for (const r of p.rebrands || []) if (ym(year, month) >= ym(r.year, r.month)) n = r.name;
  return n;
}

export function liveStreamingPlatforms(s) {
  const { year, month } = simYearMonth(s);
  return STREAMING_PLATFORMS.filter((p) => platformLive(p, year, month));
}

// Which platform a rival studio's releases stream on, honouring historical ownership
// and player acquisitions (alternate history). Returns null for independents.
export function platformForStudio(s, companyIndex) {
  const c = s.companies?.[companyIndex];
  if (!c) return null;
  const { year, month } = simYearMonth(s);
  if (c.acquired) {
    // Future releases follow the new owner: the player's own service if it exists.
    return s.empire?.service ? { id: "player", name: s.empire.service.name, player: true } : null;
  }
  const parent = parentAtDate(c.label, year, month);
  const def = STREAMING_PLATFORMS.find((p) => p.parents.includes(parent));
  if (!def || !platformLive(def, year, month)) return null;
  return { id: def.id, name: platformName(def, year, month) };
}

export function carriedStudios(s, platformId) {
  const out = [];
  (s.companies || []).forEach((c, i) => {
    const p = platformForStudio(s, i);
    if (p && p.id === platformId) out.push(c.label);
  });
  return out;
}

// Keep s.empire.networks as the set of live real platforms. Idempotent; preserves
// subscriber counts of platforms already present; migrates legacy per-studio fake apps.
export function syncStreamingPlatforms(s) {
  const e = s.empire;
  if (!e) return [];
  if (!Array.isArray(e.networks)) e.networks = [];
  const { year, month } = simYearMonth(s);
  const legacy = e.networks.filter((n) => !n || !n.platformId);
  const byId = new Map(e.networks.filter((n) => n && n.platformId).map((n) => [n.platformId, n]));
  // Carry over leases signed with legacy fake services onto the closest real platform? Drop them:
  // legacy per-subsidiary apps no longer exist.
  void legacy;
  const next = [];
  for (const def of STREAMING_PLATFORMS) {
    if (!platformLive(def, year, month)) continue;
    let n = byId.get(def.id);
    if (!n) {
      const ageYears = Math.max(0, (ym(year, month) - ym(def.launch.year, def.launch.month)) / 12);
      n = {
        platformId: def.id,
        company: null,
        name: def.name,
        price: def.price,
        subs: Math.round(def.subs * (1 + Math.min(1.5, ageYears * 0.12))),
        peak: 0,
        marketing: 200,
        library: 40,
        quality: 70,
        originals: 0,
        launchedWeek: s.week || 0,
      };
    }
    n.name = platformName(def, year, month);
    n.company = null;
    n.live = true;
    n.carries = carriedStudios(s, def.id);
    // Start peak at current subscribers so a platform appearing never announces a milestone it already passed.
    if (!n.peak) n.peak = n.subs || 0;
    n.peak = Math.max(n.peak, n.subs || 0);
    next.push(n);
  }
  e.networks = next;
  return next;
}

// Record third-party exclusive streaming contracts held by a studio's films at acquisition.
// Existing deals stay honoured until expiry; only future releases follow the new owner.
export function honorExistingStreamingContracts(s, companyIndex) {
  const held = [];
  for (const x of s.competition || []) {
    if (x.company !== companyIndex) continue;
    if ((x.rightsEnd || 0) > s.week && !x.streamingContract) {
      x.streamingContract = {
        platform: x.streamingPlatform || "Third-party streaming licensee",
        exclusive: true,
        end: x.rightsEnd,
        signedBeforeAcquisition: true,
      };
    }
    if (x.streamingContract && x.streamingContract.end > s.week) held.push({ title: x.title, ...x.streamingContract });
  }
  return held;
}

export function activeStreamingContract(s, film) {
  const c = film?.streamingContract;
  return c && (c.end || 0) > s.week ? c : null;
}
