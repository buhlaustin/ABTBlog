import { restoreArticle, sections } from "./editor.js";
import { migrate } from "./calendar.js";
// Preserve the original slot addresses so v1 users can upgrade in place.
const key = (i) => "studio-empire:v1:" + i;
// LZW over UTF-8 bytes. Stop before the surrogate range to keep storage
// and browser string round trips lossless, even for non-Latin titles.
function pack(json) {
  if (json.length < 100000) return json;
  const dict = new Map(),
    out = ["~2"];
  let code = -1,
    next = 256;
  for (const byte of new TextEncoder().encode(json)) {
    if (code < 0) {
      code = byte;
      continue;
    }
    const pair = code * 256 + byte;
    if (dict.has(pair)) {
      code = dict.get(pair);
      continue;
    }
    out.push(String.fromCharCode(code));
    if (next < 0xd800) {
      dict.set(pair, next++);
    } else {
      dict.clear();
      next = 256;
    }
    code = byte;
  }
  out.push(String.fromCharCode(code));
  return out.join("");
}
function unpack(raw) {
  if (!raw?.startsWith("~")) return raw;
  const resettable = raw.startsWith("~2");
  const start = resettable ? 2 : 1;
  let dict = Array.from({ length: 256 }, (_, i) => String.fromCharCode(i));
  let last = "",
    bytes = "";
  for (let i = start; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code > dict.length || code >= 0xd800 || (!last && code >= 256))
      throw Error("Invalid compressed save");
    const word = dict[code] ?? last + last[0];
    if (last) {
      if (dict.length < 0xd800) {
        dict.push(last + word[0]);
      } else if (resettable) {
        dict = Array.from({ length: 256 }, (_, j) => String.fromCharCode(j));
      }
    }
    bytes += word;
    last = word;
  }
  const data = new Uint8Array(bytes.length);
  for (let i = 0; i < data.length; i++) data[i] = bytes.charCodeAt(i);
  return new TextDecoder("utf-8", { fatal: true }).decode(data);
}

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
    return x.awards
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
        if (operation === "read") {
          if (current === null) legacy = localStorage.getItem(key(i));
          const version = current ?? legacy ?? null;
          result = { state: decode(i, version), version };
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
  if (globalThis.indexedDB) return transaction(i, "write", raw, expected);
  if (expected !== undefined && localStorage.getItem(key(i)) !== expected)
    throw conflict();
  localStorage.setItem(key(i), raw);
  return raw;
}
export function remove(i) {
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
