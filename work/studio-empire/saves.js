import { restoreArticle, sections } from "./editor.js";
import { migrate } from "./calendar.js";
// Preserve the original slot addresses so v1 users can upgrade in place.
const key = (i) => "studio-empire:v1:" + i;
// LZW over UTF-8 bytes. Stop before the surrogate range to keep storage
// and browser string round trips lossless, even for non-Latin titles.
const PACK_HASH_SIZE = 1 << 17; // 131072 slots for up to 55040 entries (<42% load)
const PACK_HASH_MASK = PACK_HASH_SIZE - 1;
const packKeys = new Int32Array(PACK_HASH_SIZE);
const packVals = new Int32Array(PACK_HASH_SIZE);
const packGen = new Int32Array(PACK_HASH_SIZE);
let packEpoch = 0;
const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder("utf-8", { fatal: true });

function pack(json) {
  if (json.length < 100000) return json;
  const bytes = utf8Encoder.encode(json);
  const len = bytes.length;
  if (len === 0) return "~2";
  if (++packEpoch >= 0x7fffffff) {
    packGen.fill(0);
    packEpoch = 1;
  }
  let epoch = packEpoch;
  const chunks = ["~2"];
  const buf = new Uint16Array(Math.min(len + 1, 65536));
  let bufLen = 0;
  let code = bytes[0];
  let next = 256;
  for (let i = 1; i < len; i++) {
    const byte = bytes[i];
    const pair = (code << 8) | byte;
    let slot = ((pair * 2654435761) >>> 15) & PACK_HASH_MASK;
    let found = -1;
    while (packGen[slot] === epoch) {
      if (packKeys[slot] === pair) {
        found = packVals[slot];
        break;
      }
      slot = (slot + 1) & PACK_HASH_MASK;
    }
    if (found >= 0) {
      code = found;
      continue;
    }
    buf[bufLen++] = code;
    if (bufLen === buf.length) {
      chunks.push(String.fromCharCode.apply(null, buf));
      bufLen = 0;
    }
    if (next < 0xd800) {
      packGen[slot] = epoch;
      packKeys[slot] = pair;
      packVals[slot] = next++;
    } else {
      if (++packEpoch >= 0x7fffffff) {
        packGen.fill(0);
        packEpoch = 1;
      }
      epoch = packEpoch;
      next = 256;
    }
    code = byte;
  }
  buf[bufLen++] = code;
  chunks.push(String.fromCharCode.apply(null, buf.subarray(0, bufLen)));
  return chunks.join("");
}

const unpackPrev = new Int32Array(0xd800);
const unpackChar = new Uint8Array(0xd800);
const unpackLen = new Int32Array(0xd800);
const unpackFirst = new Uint8Array(0xd800);
for (let i = 0; i < 256; i++) {
  unpackPrev[i] = -1;
  unpackChar[i] = i;
  unpackLen[i] = 1;
  unpackFirst[i] = i;
}

function unpack(raw) {
  if (!raw?.startsWith("~")) return raw;
  const resettable = raw.startsWith("~2");
  const start = resettable ? 2 : 1;
  const rawLen = raw.length;
  let dictLen = 256;
  let last = -1;
  let out = new Uint8Array(Math.max(1024, rawLen * 4));
  let outLen = 0;
  for (let i = start; i < rawLen; i++) {
    const code = raw.charCodeAt(i);
    if (code > dictLen || code >= 0xd800 || (last < 0 && code >= 256))
      throw Error("Invalid compressed save");
    let wordLen;
    let firstByte;
    let isSpecial = false;
    if (code < dictLen) {
      wordLen = unpackLen[code];
      firstByte = unpackFirst[code];
    } else {
      wordLen = unpackLen[last] + 1;
      firstByte = unpackFirst[last];
      isSpecial = true;
    }
    if (outLen + wordLen > out.length) {
      let nextCap = out.length * 2;
      while (nextCap < outLen + wordLen) nextCap *= 2;
      const grown = new Uint8Array(nextCap);
      grown.set(out.subarray(0, outLen));
      out = grown;
    }
    let pos = outLen + wordLen;
    if (isSpecial) {
      out[--pos] = firstByte;
      let cur = last;
      while (cur >= 0) {
        out[--pos] = unpackChar[cur];
        cur = unpackPrev[cur];
      }
    } else {
      let cur = code;
      while (cur >= 0) {
        out[--pos] = unpackChar[cur];
        cur = unpackPrev[cur];
      }
    }
    outLen += wordLen;
    if (last >= 0) {
      if (dictLen < 0xd800) {
        unpackPrev[dictLen] = last;
        unpackChar[dictLen] = firstByte;
        unpackLen[dictLen] = unpackLen[last] + 1;
        unpackFirst[dictLen] = unpackFirst[last];
        dictLen++;
      } else if (resettable) {
        dictLen = 256;
      }
    }
    last = code;
  }
  return utf8Decoder.decode(out.subarray(0, outLen));
}

// Test-only exports for comparing compression against the original implementation.
export { pack as packForTest, unpack as unpackForTest };

// Reject incomplete snapshots before the UI can make them the active world.
const collections = [
  "people",
  "films",
  "ledger",
  "competition",
  "companies",
  "brands",
  "news",
  "archive",
  "demand",
  "market",
  "plans",
  "characters",
  "canon",
  "ceremonies",
  "markets",
  "presentations",
  "milestones",
];
function valid(s, i) {
  if (
    !["ips", "networks", "staff", "reports"].every((k) =>
      Array.isArray(s?.empire?.[k]),
    ) ||
    (s.empire.service &&
      (!Array.isArray(s.empire.service.leases) ||
        !Array.isArray(s.empire.service.history) ||
        !Number.isSafeInteger(s.empire.service.subs))) ||
    !Array.isArray(s?.press?.items) ||
    !s.press.sources ||
    !s.press.links ||
    !s.press.titles ||
    !s.press.items.every(
      (a, index) =>
        a?.id === index + 1 &&
        s.press.sources[a.source] === a.id &&
        Number.isSafeInteger(a.week) &&
        a.week <= s.week &&
        a.week >= (s.press.items[index - 1]?.week ?? 0) &&
        sections.includes(a.section) &&
        typeof a.headline === "string" &&
        Array.isArray(a.body) &&
        Array.isArray(a.refs) &&
        Array.isArray(a.related),
    )
  )
    return false;
  if (!s || s.mode !== (i >= 4 ? "Sandbox" : "Career") || !!s.rules !== i >= 4)
    return false;
  if (!collections.every((k) => Array.isArray(s[k])) || !s.records || !s.ties)
    return false;
  if (
    ![s.week, s.year, s.cash, s.seed, s.seq].every(Number.isSafeInteger) ||
    !s.people.length
  )
    return false;
  if (
    !s.people.every(
      (p, index) =>
        p.id === index && Array.isArray(p.credits) && Array.isArray(p.awards),
    )
  )
    return false;
  return s.films.every(
    (f) =>
      Array.isArray(f.brands) &&
      f.brands.every((id) => s.brands[id]) &&
      Array.isArray(f.history) &&
      Array.isArray(f.weekly) &&
      Array.isArray(f.contracts) &&
      (f.writer == null || f.writer === "PLAYER" || s.people[f.writer]) &&
      (!f.cast || f.cast.every((id) => id === "PLAYER" || s.people[id])) &&
      (f.coDirector == null || f.coDirector === "PLAYER" || s.people[f.coDirector]),
  );
}
// Only the on-disk representation uses references. Keep every transaction
// and every weekly split in order so annual cursors and historical charts
// can resume without recomputing results under new simulation rules.
export function encode(s, compress = true) {
  const awards = [],
    types = [],
    awardIds = new Map(),
    typeIds = new Map();
  function intern(list, index, k, v) {
    if (!index.has(k)) {
      index.set(k, list.length);
      list.push(v);
    }
    return index.get(k);
  }
  function credits(x) {
    return x.awards && x.awards.length
      ? {
          ...x,
          awards: x.awards.map((a) =>
            intern(awards, awardIds, JSON.stringify(a), a),
          ),
        }
      : x;
  }
  const data = {
    ...s,
    people: s.people.map(credits),
    companies: s.companies.map(credits),
    films: s.films.map(credits),
    competition: s.competition.map((f) => {
      const copy = credits(f);
      if (
        !f.done ||
        !f.weekly.every((w) => Object.keys(w).join() === "dom,int,total,change")
      )
        return copy;
      return {
        ...copy,
        weekly: {
          rows: f.weekly.flatMap((w) => [w.dom, w.int, w.total, w.change]),
        },
      };
    }),
    ledger: s.ledger.map(([week, type, amount, id]) => [
      week,
      intern(types, typeIds, type, type),
      amount,
      id,
    ]),
  };
  if (s.awards) data.awards = credits(s).awards;
  const json = JSON.stringify({ format: 1, data, awards, types });
  // Unpacked snapshots load identically (unpack passes through raw JSON) and
  // skip the CPU-heavy LZW pass; the next regular save stores it packed again.
  return compress ? pack(json) : json;
}
function expand(snapshot) {
  if (snapshot.format !== 1) return snapshot;
  const { data, awards, types } = snapshot;
  for (const x of [
    data,
    ...data.people,
    ...data.companies,
    ...data.films,
    ...data.competition,
  ]) {
    if (x.awards)
      x.awards = x.awards.map((id) => {
        if (!Number.isInteger(id) || !awards[id]) throw Error("Invalid award");
        return awards[id];
      });
  }
  for (const f of data.competition) {
    const rows = f.weekly?.rows;
    if (!rows) continue;
    if (!Array.isArray(rows) || rows.length % 4) throw Error("Invalid run");
    f.weekly = [];
    for (let j = 0; j < rows.length; j += 4)
      f.weekly.push({
        dom: rows[j],
        int: rows[j + 1],
        total: rows[j + 2],
        change: rows[j + 3],
      });
  }
  for (const row of data.ledger) {
    if (typeof types[row[1]] !== "string") throw Error("Invalid transaction");
    row[1] = types[row[1]];
  }
  return data;
}
function decode(i, raw) {
  if (raw == null) return null;
  const state = migrate(expand(JSON.parse(unpack(raw))));
  if (!valid(state, i)) throw Error("Invalid save slot");
  for (const row of state.press.items) restoreArticle(state.press, row);
  return state;
}
export class SaveConflict extends Error {}
let connection;
function database() {
  if (!connection)
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open("studio-empire", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("slots");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  return connection;
}
// Read, compare and write inside one serialized transaction. A second
// tab cannot write between the comparison and commit, even in the same week.
async function transaction(i, operation, raw, expected) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("slots", "readwrite"),
      store = tx.objectStore("slots"),
      request = store.get(i);
    let result, legacy;
    tx.onabort = () => reject(tx.error || Error("Save aborted"));
    tx.oncomplete = () => {
      // Never discard a legacy slot until a verified copy has committed.
      try {
        if (legacy != null && localStorage.getItem(key(i)) === legacy)
          localStorage.removeItem(key(i));
      } catch {
        /* IndexedDB remains authoritative. */
      }
      resolve(result);
    };
    request.onsuccess = () => {
      try {
        const current = request.result ?? null;
        if (operation === "read" || operation === "summary") {
          if (current === null) legacy = localStorage.getItem(key(i));
          const version = current ?? legacy ?? null;
          if (operation === "summary") {
            result = decodeSummary(i, version);
          } else {
            const state = decode(i, version);
            if (version != null && state) {
              summaryCache.set(i, { raw: version, summary: { studio: state.studio, week: state.week, year: state.year } });
            }
            result = { state, version };
          }
          if (legacy != null) store.put(legacy, i);
        } else {
          if (expected !== undefined && current !== expected) throw conflict();
          if (operation === "delete") store.delete(i);
          else {
            store.put(raw, i);
            result = raw;
          }
          legacy = localStorage.getItem(key(i));
        }
      } catch (error) {
        reject(error);
        tx.abort();
      }
    };
  });
}
function conflict() {
  return new SaveConflict(
    "Autosave changed in another tab. Use a manual slot to keep this version.",
  );
}
const summaryCache = new Map();
function decodeSummary(i, version) {
  if (version == null) {
    summaryCache.delete(i);
    return null;
  }
  const cached = summaryCache.get(i);
  if (cached && cached.raw === version) return cached.summary;
  const state = decode(i, version);
  const summary = state && { studio: state.studio, week: state.week, year: state.year };
  summaryCache.set(i, { raw: version, summary });
  return summary;
}
export function slotSummary(i) {
  if (globalThis.indexedDB) return transaction(i, "summary");
  return decodeSummary(i, localStorage.getItem(key(i)));
}
export function snapshot(i) {
  if (globalThis.indexedDB) return transaction(i, "read");
  const version = localStorage.getItem(key(i));
  return { state: decode(i, version), version };
}
export function load(i) {
  const result = snapshot(i);
  return globalThis.indexedDB ? result.then((x) => x.state) : result.state;
}
export function save(i, s, expected, compress = true) {
  if ((s.mode === "Sandbox") !== i >= 4)
    throw Error("Choose a matching save mode");
  const raw = encode(s, compress);
  const summary = { studio: s.studio, week: s.week, year: s.year };
  if (globalThis.indexedDB) {
    return transaction(i, "write", raw, expected).then((written) => {
      summaryCache.set(i, { raw: written, summary });
      return written;
    });
  }
  if (expected !== undefined && localStorage.getItem(key(i)) !== expected)
    throw conflict();
  localStorage.setItem(key(i), raw);
  summaryCache.set(i, { raw, summary });
  return raw;
}
export function remove(i) {
  summaryCache.delete(i);
  if (globalThis.indexedDB) return transaction(i, "delete");
  localStorage.removeItem(key(i));
}

export const SE_SAVE_SCHEMA_VERSION = 1;

export function suggestedSaveFilename(s) {
  const slug = String(s?.studio || "studio-empire")
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "studio-empire";
  const year = Number.isFinite(Number(s?.year)) ? Math.trunc(Number(s.year)) : 2026;
  const week = Number.isFinite(Number(s?.week)) ? (Math.trunc(Number(s.week)) % 52) + 1 : 1;
  return `${slug}-${year}-W${week}.se-save`;
}

export function serializeSaveFile(s, slotIndex = 0) {
  if (!s || typeof s !== "object") throw Error("No studio state to export.");
  const payload = encode(s);
  return JSON.stringify({
    app: "studio-empire",
    schemaVersion: SE_SAVE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    mode: s.mode === "Sandbox" ? "Sandbox" : "Career",
    slotIndex: Number.isInteger(slotIndex) ? slotIndex : 0,
    studio: String(s.studio || "Untitled Studio"),
    year: Number(s.year || 0),
    week: Number(s.week || 0),
    payload,
  });
}

export function parseSaveFile(text, targetSlotIndex = null) {
  if (typeof text !== "string" || !text.trim()) {
    throw Error("Save file is empty.");
  }
  const trimmed = text.trim();
  let raw = trimmed;
  let exportedAt = null;
  let schemaVersion = SE_SAVE_SCHEMA_VERSION;
  let declaredMode = null;

  if (trimmed.startsWith("{")) {
    let envelope;
    try {
      envelope = JSON.parse(trimmed);
    } catch {
      throw Error("Save file is not valid JSON.");
    }
    if (envelope && envelope.app === "studio-empire" && typeof envelope.payload === "string") {
      if (
        envelope.schemaVersion != null &&
        (!Number.isInteger(envelope.schemaVersion) || envelope.schemaVersion > SE_SAVE_SCHEMA_VERSION)
      ) {
        throw Error(`Unsupported save file schema version (${envelope.schemaVersion}).`);
      }
      raw = envelope.payload;
      exportedAt = typeof envelope.exportedAt === "string" ? envelope.exportedAt : null;
      schemaVersion = envelope.schemaVersion || SE_SAVE_SCHEMA_VERSION;
      declaredMode = envelope.mode === "Sandbox" ? "Sandbox" : envelope.mode === "Career" ? "Career" : null;
    } else if (envelope && envelope.format === 1 && envelope.data) {
      raw = trimmed;
    } else {
      throw Error("Unrecognized .se-save file format.");
    }
  } else if (!trimmed.startsWith("~")) {
    throw Error("Unrecognized .se-save file format.");
  }

  let parsedRaw;
  try {
    parsedRaw = expand(JSON.parse(unpack(raw)));
  } catch {
    throw Error("Save file is corrupted or unreadable.");
  }
  const state = migrate(parsedRaw);
  const mode = state?.mode === "Sandbox" ? "Sandbox" : "Career";
  if (declaredMode && declaredMode !== mode) {
    throw Error("Save file mode metadata does not match save contents.");
  }

  const slotIndex =
    targetSlotIndex != null
      ? targetSlotIndex
      : mode === "Sandbox"
        ? 4
        : 0;

  if ((mode === "Sandbox") !== slotIndex >= 4) {
    throw Error(`Cannot import a ${mode} save into a ${slotIndex >= 4 ? "Sandbox" : "Career"} slot.`);
  }
  if (!valid(state, slotIndex)) {
    throw Error("Save file failed Studio Empire integrity validation.");
  }
  for (const row of state.press.items) restoreArticle(state.press, row);

  return {
    state,
    mode,
    slotIndex,
    studio: state.studio,
    year: state.year,
    week: state.week,
    exportedAt,
    schemaVersion,
    raw: encode(state),
  };
}

export function writeRawSlot(i, raw) {
  const { state, raw: normalized } = parseSaveFile(raw, i);
  if (globalThis.indexedDB) {
    return transaction(i, "write", normalized).then((version) => ({ state, version }));
  }
  localStorage.setItem(key(i), normalized);
  return { state, version: normalized };
}
