// Acquired subsidiary film catalogs (rival studios bought via M&A).
//
// acquireRivalStudio deliberately keeps a rival's past films OUT of s.films so their
// pre-acquisition box office never lands in the player's theatrical revenue, film
// library stats or the founder's Personal Career. Those titles are still owned,
// though, so this module materialises them as separate "acquired catalog" records in
// s.corporate.acquiredLibrary. Streaming (launch eligibility + service library) and
// Film Licensing read them through ownedLibraryFilms(); nothing that sums s.films
// ever sees them.
//
// Catalog = the rival's historical pre-start films (benchmarks credited to the studio)
//         + its simulated releases in s.competition (once released).
import { eligibleHistoricalFilms } from "./history.js";
import { activeStreamingContract } from "./streamers.js";

// Acquired catalog ids live far below rival competition ids (-1, -2, ...).
export const ACQUIRED_ID_BASE = -1000000;

const subsidiaries = (s) => s?.corporate?.subsidiaries || [];

function rivalStudioSubsidiaries(s) {
  // Merged subsidiaries keep syncing their acquired catalog; new records belong to the survivor.
  return subsidiaries(s).filter(
    (sub) => sub && sub.companyIndex != null && (sub.active !== false || sub.mergedInto != null),
  );
}

function ownedCatalogRecord(s, f) {
  if (!f || f.stage !== "Library") return false;
  if (f.subsidiaryId == null || f.subsidiaryId === "") return true;
  if (activeSubsidiaryIds(s).has(String(f.subsidiaryId))) return true;
  const owner = subsidiaries(s).find((sub) => sub && String(sub.id) === String(f.subsidiaryId));
  return Boolean(owner && owner.mergedInto != null);
}

function activeSubsidiaryIds(s) {
  return new Set(subsidiaries(s).filter((sub) => sub && sub.active !== false).map((sub) => String(sub.id)));
}

function ensureStore(s) {
  const c = s.corporate;
  if (!Array.isArray(c.acquiredLibrary)) c.acquiredLibrary = [];
  if (typeof c.acquiredLibrarySeq !== "number") c.acquiredLibrarySeq = 0;
  return c;
}

function nextId(c) {
  c.acquiredLibrarySeq += 1;
  return ACQUIRED_ID_BASE - c.acquiredLibrarySeq;
}

function catalogOwnerId(s, sub) {
  let cur = sub;
  const seen = new Set();
  while (cur && cur.mergedInto != null && !seen.has(String(cur.id))) {
    seen.add(String(cur.id));
    const next = subsidiaries(s).find((x) => x && String(x.id) === String(cur.mergedInto));
    if (!next) break;
    cur = next;
  }
  return cur ? cur.id : sub.id;
}

function baseRecord(s, c, sub, extra) {
  return {
    id: nextId(c),
    acquiredCatalog: true,
    subsidiaryId: catalogOwnerId(s, sub),
    acquiredFrom: sub.name,
    stage: "Library",
    brands: [],
    deals: [],
    offers: [],
    contracts: [],
    dom: 0,
    int: 0,
    revenue: 0,
    cost: 0,
    legacyUntil: 0,
    license: 0,
    acquiredWeek: sub.acquiredWeek ?? s.week ?? 0,
    ...extra,
  };
}

function competitionReleased(s, x) {
  if (x.release != null) return x.release <= s.week;
  return Boolean(x.done);
}

// Exclusive third-party streaming contracts signed before the acquisition stay
// honoured until they expire.
function honoredUntil(s, x) {
  const contract = activeStreamingContract(s, x);
  if (contract) return contract.end || 0;
  if ((x.rightsEnd || 0) > s.week && x.streamingContract?.signedBeforeAcquisition !== false) return x.rightsEnd;
  return 0;
}

/**
 * Idempotently backfill acquired catalog records for every owned rival studio,
 * including subsidiaries bought before this feature existed (existing saves).
 */
export function syncAcquiredLibrary(s) {
  if (!s || !s.corporate) return [];
  const subs = rivalStudioSubsidiaries(s);
  const c = s.corporate;
  if (!subs.length && !Array.isArray(c.acquiredLibrary)) return [];
  ensureStore(s);
  const store = c.acquiredLibrary;
  const byKey = new Map(store.map((f) => [f.sourceKey, f]));
  let historical = null;

  for (const sub of subs) {
    const company = s.companies?.[sub.companyIndex];
    const label = company?.label || sub.name;
    const knownNames = new Set(
      [label, sub.name, ...((sub.nameHistory || []).flatMap((row) => [row?.from, row?.to]))].filter(Boolean),
    );

    // Historical pre-start catalog.
    historical ??= eligibleHistoricalFilms(s);
    for (const h of historical) {
      if (!knownNames.has(h.studio)) continue;
      const key = "sub" + sub.id + ":" + h.key;
      if (byKey.has(key)) continue;
      const release = ((h.year || s.year) - s.year) * 52;
      const rec = baseRecord(s, c, sub, {
        sourceKey: key,
        source: "historical",
        title: h.title,
        historicalYear: h.year,
        release,
        genre: h.genre || "Drama",
        dom: Math.round((h.dom || 0)),
        int: Math.round(Math.max(0, (h.gross || 0) - (h.dom || 0))),
        historicalGross: h.gross || 0,
        audienceScore: 72,
        critics: 68,
        quality: 70,
      });
      store.push(rec);
      byKey.set(key, rec);
    }

    // Simulated rival releases (released only; upcoming titles join once released).
    const ids = new Set(sub.libraryFilmIds || []);
    for (const x of s.competition || []) {
      const belongs =
        ids.has(x.id) ||
        (x.subsidiaryId != null && String(x.subsidiaryId) === String(sub.id)) ||
        (x.acquiredByPlayer && x.company === sub.companyIndex);
      if (!belongs || !competitionReleased(s, x)) continue;
      const key = "sub" + sub.id + ":comp:" + x.id;
      let rec = byKey.get(key);
      if (!rec) {
        rec = baseRecord(s, c, sub, {
          sourceKey: key,
          source: "competition",
          competitionId: x.id,
          title: x.title,
          release: x.release,
          genre: x.genre || "Drama",
          audienceScore: x.audienceScore ?? 60,
          critics: x.critics ?? 60,
          quality: x.quality ?? 60,
          honors: x.honors || 0,
        });
        store.push(rec);
        byKey.set(key, rec);
      }
      // Track the rival film's own gross for display/licensing value only.
      rec.dom = x.dom || 0;
      rec.int = x.int || 0;
      const until = honoredUntil(s, x);
      if (until > (rec.legacyUntil || 0)) rec.legacyUntil = until;
    }
  }
  return store;
}

/** Owned acquired catalog titles (active subsidiary, or parent after a fold). */
export function acquiredLibraryFilms(s) {
  if (!s?.corporate) return [];
  syncAcquiredLibrary(s);
  return (s.corporate.acquiredLibrary || []).filter((f) => ownedCatalogRecord(s, f));
}

export function acquiredLibraryFilm(s, id) {
  const n = Number(id);
  if (!Number.isFinite(n) || n > ACQUIRED_ID_BASE || !s?.corporate) return null;
  syncAcquiredLibrary(s);
  const f = (s.corporate.acquiredLibrary || []).find((x) => x.id === n) || null;
  if (!f) return null;
  return ownedCatalogRecord(s, f) ? f : null;
}

export function isAcquiredCatalogFilm(f) {
  return Boolean(f && f.acquiredCatalog);
}
