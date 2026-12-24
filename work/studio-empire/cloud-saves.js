export const DEFAULT_CLOUD_API_BASE =
  "https://nqhv261ohe.execute-api.us-east-1.amazonaws.com";

export const SLOT_ID_BY_INDEX = [
  "career_autosave",
  "career_1",
  "career_2",
  "career_3",
  "sandbox_autosave",
  "sandbox_1",
  "sandbox_2",
  "sandbox_3",
];

export const SLOT_INDEX_BY_ID = Object.fromEntries(
  SLOT_ID_BY_INDEX.map((id, idx) => [id, idx]),
);

export const SLOT_LABELS = {
  career_autosave: "Career · Autosave",
  career_1: "Career · Slot 1",
  career_2: "Career · Slot 2",
  career_3: "Career · Slot 3",
  sandbox_autosave: "Sandbox · Autosave",
  sandbox_1: "Sandbox · Slot 1",
  sandbox_2: "Sandbox · Slot 2",
  sandbox_3: "Sandbox · Slot 3",
  archive_1: "Cloud Archive 1",
  archive_2: "Cloud Archive 2",
};

const SESSION_KEY = "studio-empire:cloud:session";
const SYNC_MAP_KEY = "studio-empire:cloud:syncMap";
const AUTO_SYNC_KEY = "studio-empire:cloud:autoSync";
const ENDPOINT_KEY = "studio-empire:cloud:endpoint";

export class CloudApiError extends Error {
  constructor(message, { status = 0, code = "ERROR", data = null } = {}) {
    super(message);
    this.name = "CloudApiError";
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export class CloudConflictError extends CloudApiError {
  constructor(message, cloud) {
    super(message, { status: 409, code: "CONFLICT", data: { cloud } });
    this.name = "CloudConflictError";
    this.cloud = cloud;
  }
}

function defaultStorage() {
  if (typeof globalThis.localStorage !== "undefined") return globalThis.localStorage;
  const mem = new Map();
  return {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  };
}

export function resolveApiBase(storage = defaultStorage()) {
  if (typeof globalThis.__STUDIO_EMPIRE_CLOUD_API__ === "string" && globalThis.__STUDIO_EMPIRE_CLOUD_API__) {
    return globalThis.__STUDIO_EMPIRE_CLOUD_API__.replace(/\/+$/, "");
  }
  try {
    const override = storage.getItem(ENDPOINT_KEY);
    if (override && /^https?:\/\//.test(override)) return override.replace(/\/+$/, "");
  } catch {
    /* ignore storage errors */
  }
  return DEFAULT_CLOUD_API_BASE;
}

export function slotIdForIndex(index) {
  return SLOT_ID_BY_INDEX[index] || null;
}

export function slotIndexForId(slotId) {
  return Object.prototype.hasOwnProperty.call(SLOT_INDEX_BY_ID, slotId)
    ? SLOT_INDEX_BY_ID[slotId]
    : null;
}

export function slotLabel(slotId) {
  return SLOT_LABELS[slotId] || slotId;
}

export async function computeChecksumHex(text) {
  const bytes = new TextEncoder().encode(String(text || ""));
  if (globalThis.crypto?.subtle?.digest) {
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Fallback FNV-1a hex if crypto.subtle is unavailable (e.g. non-secure context)
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function createCloudClient({
  apiBase = null,
  fetchImpl = (...args) => globalThis.fetch(...args),
  storage = defaultStorage(),
} = {}) {
  const baseUrl = () => (apiBase ? apiBase.replace(/\/+$/, "") : resolveApiBase(storage));

  function readJson(key, fallback) {
    try {
      const raw = storage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      if (val == null) storage.removeItem(key);
      else storage.setItem(key, JSON.stringify(val));
    } catch {
      /* ignore storage quota errors */
    }
  }

  function getSession() {
    const sess = readJson(SESSION_KEY, null);
    if (!sess || !sess.token || !sess.username) return null;
    if (sess.expiresAt && Date.parse(sess.expiresAt) <= Date.now()) {
      writeJson(SESSION_KEY, null);
      return null;
    }
    return sess;
  }

  function setSession(sess) {
    writeJson(SESSION_KEY, sess);
  }

  function getSyncMap() {
    return readJson(SYNC_MAP_KEY, {});
  }

  function getSyncRecord(slotId) {
    return getSyncMap()[slotId] || null;
  }

  function setSyncRecord(slotId, meta) {
    const map = getSyncMap();
    if (!meta) delete map[slotId];
    else {
      map[slotId] = {
        updatedAt: meta.updatedAt,
        checksum: meta.checksum,
        studioName: meta.studioName,
        year: meta.year,
        week: meta.week,
      };
    }
    writeJson(SYNC_MAP_KEY, map);
  }

  function clearSyncMap() {
    writeJson(SYNC_MAP_KEY, null);
  }

  function getAutoSync() {
    try {
      return storage.getItem(AUTO_SYNC_KEY) === "1";
    } catch {
      return false;
    }
  }

  function setAutoSync(enabled) {
    try {
      storage.setItem(AUTO_SYNC_KEY, enabled ? "1" : "0");
    } catch {
      /* ignore */
    }
  }

  async function request(method, path, { body, auth = true } = {}) {
    const headers = {};
    if (body !== undefined) headers["content-type"] = "application/json";
    if (auth) {
      const sess = getSession();
      if (!sess) throw new CloudApiError("Sign in to use Cloud Saves.", { status: 401, code: "UNAUTHENTICATED" });
      headers.authorization = "Bearer " + sess.token;
    }

    let res;
    try {
      res = await fetchImpl(baseUrl() + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new CloudApiError(
        "Could not reach Cloud Saves server. Your local saves are unaffected.",
        { status: 0, code: "NETWORK" },
      );
    }

    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (res.status === 401 && auth) {
      setSession(null);
    }

    if (res.status === 409 && json?.code === "CONFLICT" && json?.cloud) {
      throw new CloudConflictError(
        json.error || "Cloud save has newer or conflicting changes.",
        json.cloud,
      );
    }

    if (!res.ok) {
      throw new CloudApiError(
        json?.error || `Cloud Saves request failed (HTTP ${res.status}).`,
        { status: res.status, code: json?.code || "HTTP_ERROR", data: json },
      );
    }
    return json;
  }

  return {
    getSession,
    isSignedIn: () => !!getSession(),
    getSyncRecord,
    setSyncRecord,
    clearSyncMap,
    getAutoSync,
    setAutoSync,

    async register(username, password) {
      const data = await request("POST", "/auth/register", {
        auth: false,
        body: { username, password },
      });
      setSession({
        token: data.token,
        username: data.username,
        expiresAt: data.expiresAt,
      });
      clearSyncMap();
      return data;
    },

    async login(username, password) {
      const data = await request("POST", "/auth/login", {
        auth: false,
        body: { username, password },
      });
      setSession({
        token: data.token,
        username: data.username,
        expiresAt: data.expiresAt,
      });
      return data;
    },

    async logout() {
      try {
        if (getSession()) {
          await request("POST", "/auth/logout", { auth: true });
        }
      } catch {
        /* Clear local session even if server unreachable */
      } finally {
        setSession(null);
      }
    },

    async deleteAccount() {
      const data = await request("DELETE", "/account", { auth: true });
      setSession(null);
      clearSyncMap();
      return data;
    },

    async listCloudSaves() {
      return request("GET", "/saves", { auth: true });
    },

    async uploadSave({ slotId, payload, studioName, mode, year, week, schemaVersion = 1, force = false }) {
      const prev = getSyncRecord(slotId);
      const body = {
        payload,
        studioName,
        mode,
        year,
        week,
        schemaVersion,
        force: !!force,
      };
      if (!force && prev) {
        body.expectedUpdatedAt = prev.updatedAt;
        body.expectedChecksum = prev.checksum;
      }
      const data = await request("PUT", "/saves/" + encodeURIComponent(slotId), {
        auth: true,
        body,
      });
      if (data?.slot) setSyncRecord(slotId, data.slot);
      return data;
    },

    async downloadSave(slotId) {
      const data = await request("GET", "/saves/" + encodeURIComponent(slotId), {
        auth: true,
      });
      return data;
    },

    async deleteCloudSave(slotId) {
      const data = await request("DELETE", "/saves/" + encodeURIComponent(slotId), {
        auth: true,
      });
      setSyncRecord(slotId, null);
      return data;
    },

    /**
     * Returns true when replacing local slot with cloudMeta could overwrite unsynced local progress.
     */
    hasLocalPullConflict({ slotId, localSummary, localChecksum, cloudMeta }) {
      if (!localSummary || !cloudMeta) return false;
      if (localChecksum && cloudMeta.checksum && localChecksum === cloudMeta.checksum) return false;
      const synced = getSyncRecord(slotId);
      if (!synced) return true; // Local exists and was never synced with this cloud slot
      if (localChecksum && synced.checksum && localChecksum !== synced.checksum) return true; // Unsynced local edits
      return false;
    },
  };
}

export const cloudClient = createCloudClient();
