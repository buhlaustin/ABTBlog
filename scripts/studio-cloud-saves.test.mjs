import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import {
  encode,
  serializeSaveFile,
  parseSaveFile,
  suggestedSaveFilename,
} from "../work/studio-empire/saves.js";
import {
  createCloudClient,
  CloudConflictError,
  CloudApiError,
} from "../work/studio-empire/cloud-saves.js";
import {
  createHandler,
  hashPassword,
  verifyPassword,
  resolveAllowedOrigin,
} from "../infra/studio-empire-cloud-saves/lambda/index.mjs";

function makeMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function makeInMemoryAwsStore() {
  const users = new Map(); // usernameLower -> user
  const sessions = new Map(); // tokenHash -> session
  const userSessions = new Map(); // userId -> Set<tokenHash>
  const slots = new Map(); // userId -> Map<slot, meta>
  const blobs = new Map(); // userId:slot -> string
  const rateLimits = new Map(); // key -> count

  return {
    _state: { users, sessions, userSessions, slots, blobs, rateLimits },
    async incrementRateLimit(scope, key, windowId) {
      const k = `${scope}:${key}:${windowId}`;
      const next = (rateLimits.get(k) || 0) + 1;
      rateLimits.set(k, next);
      return next;
    },
    async createUser(user) {
      if (users.has(user.usernameLower)) return false;
      users.set(user.usernameLower, { ...user });
      return true;
    },
    async getUserByUsername(usernameLower) {
      return users.get(usernameLower) || null;
    },
    async createSession(session) {
      sessions.set(session.tokenHash, { ...session });
      if (!userSessions.has(session.userId)) userSessions.set(session.userId, new Set());
      userSessions.get(session.userId).add(session.tokenHash);
    },
    async getSession(tokenHash) {
      return sessions.get(tokenHash) || null;
    },
    async deleteSession(tokenHash, userId) {
      sessions.delete(tokenHash);
      if (userId && userSessions.has(userId)) userSessions.get(userId).delete(tokenHash);
    },
    async listSlots(userId) {
      const m = slots.get(userId);
      return m ? Array.from(m.values()) : [];
    },
    async getSlotMeta(userId, slot) {
      return slots.get(userId)?.get(slot) || null;
    },
    async putSlotMeta(meta, opts = {}) {
      if (!slots.has(meta.userId)) slots.set(meta.userId, new Map());
      const m = slots.get(meta.userId);
      const existing = m.get(meta.slot);
      if (!opts.force) {
        if (opts.previousUpdatedAt && existing?.updatedAt !== opts.previousUpdatedAt) return false;
        if (!opts.previousUpdatedAt && existing) return false;
      }
      m.set(meta.slot, { ...meta });
      return true;
    },
    async putSaveBlob(userId, slot, payload) {
      blobs.set(`${userId}:${slot}`, payload);
    },
    async getSaveBlob(userId, slot) {
      return blobs.has(`${userId}:${slot}`) ? blobs.get(`${userId}:${slot}`) : null;
    },
    async deleteSlot(userId, slot) {
      slots.get(userId)?.delete(slot);
      blobs.delete(`${userId}:${slot}`);
    },
    async deleteAccount({ userId, usernameLower }) {
      const userSlotMap = slots.get(userId);
      const deletedSlots = userSlotMap ? userSlotMap.size : 0;
      let deletedVersions = 0;
      for (const k of Array.from(blobs.keys())) {
        if (k.startsWith(`${userId}:`)) {
          blobs.delete(k);
          deletedVersions++;
        }
      }
      slots.delete(userId);
      const sessSet = userSessions.get(userId);
      if (sessSet) {
        for (const h of sessSet) sessions.delete(h);
        userSessions.delete(userId);
      }
      users.delete(usernameLower);
      return { deletedSlots, deletedVersions };
    },
  };
}

function makeLambdaFetch(lambdaHandler) {
  return async (url, init = {}) => {
    const parsed = new URL(url);
    const res = await lambdaHandler({
      rawPath: parsed.pathname,
      headers: { origin: "https://austinbuhltech.com", ...(init.headers || {}) },
      requestContext: { http: { method: init.method || "GET", sourceIp: "203.0.113.10" } },
      body: init.body,
    });
    return {
      ok: res.statusCode >= 200 && res.statusCode < 300,
      status: res.statusCode,
      text: async () => res.body || "",
    };
  };
}

test("Local .se-save export/import round-trip, filename slug, and strict validation", () => {
  const career = create({ studio: "Novux Studios!", producer: "Austin", year: 2026, cash: 10000, level: 1 });
  assert.equal(suggestedSaveFilename(career), "Novux-Studios-2026-W1.se-save");

  const fileText = serializeSaveFile(career, 0);
  const parsed = parseSaveFile(fileText);
  assert.equal(parsed.studio, "Novux Studios!");
  assert.equal(parsed.mode, "Career");
  assert.equal(parsed.slotIndex, 0);
  assert.equal(parsed.state.cash, career.cash);

  // Raw encoded save blob fallback also works
  const rawParsed = parseSaveFile(encode(career), 1);
  assert.equal(rawParsed.slotIndex, 1);
  assert.equal(rawParsed.studio, "Novux Studios!");

  // Reject mode mismatch (Career into Sandbox slot 4)
  assert.throws(() => parseSaveFile(fileText, 4), /Cannot import a Career save into a Sandbox slot/);

  // Reject corrupt JSON / wrong schema / empty input
  assert.throws(() => parseSaveFile(""), /empty/i);
  assert.throws(() => parseSaveFile("{bad json"), /valid JSON/i);
  assert.throws(
    () => parseSaveFile(JSON.stringify({ app: "studio-empire", schemaVersion: 99, payload: "x" })),
    /Unsupported save file schema version/,
  );
  assert.throws(
    () => parseSaveFile(JSON.stringify({ app: "other-game", payload: "x" })),
    /Unrecognized .se-save/,
  );
});

test("Lambda auth password salting/scrypt, CORS allowlist, and rate limiting", async () => {
  const h1 = hashPassword("SuperSecret123");
  const h2 = hashPassword("SuperSecret123");
  assert.notEqual(h1.saltHex, h2.saltHex, "Unique random salt per user");
  assert.notEqual(h1.passwordHashHex, h2.passwordHashHex);
  assert.equal(verifyPassword("SuperSecret123", h1.saltHex, h1.passwordHashHex), true);
  assert.equal(verifyPassword("WrongPassword1", h1.saltHex, h1.passwordHashHex), false);

  assert.equal(resolveAllowedOrigin("https://austinbuhltech.com"), "https://austinbuhltech.com");
  assert.equal(resolveAllowedOrigin("https://www.austinbuhltech.com"), "https://www.austinbuhltech.com");
  assert.equal(resolveAllowedOrigin("http://localhost:4173"), "http://localhost:4173");
  assert.equal(resolveAllowedOrigin("http://127.0.0.1:3000"), "http://127.0.0.1:3000");
  assert.equal(resolveAllowedOrigin("https://evil.example.com"), "");

  const store = makeInMemoryAwsStore();
  const handler = createHandler(store, { loginUserLimit: 3 });

  for (let i = 0; i < 3; i++) {
    const r = await handler({
      rawPath: "/auth/login",
      requestContext: { http: { method: "POST", sourceIp: "198.51.100.5" } },
      body: JSON.stringify({ username: "ratelimit_user", password: "wrongpassword" }),
    });
    assert.equal(r.statusCode, 401);
  }
  const blocked = await handler({
    rawPath: "/auth/login",
    requestContext: { http: { method: "POST", sourceIp: "198.51.100.5" } },
    body: JSON.stringify({ username: "ratelimit_user", password: "wrongpassword" }),
  });
  assert.equal(blocked.statusCode, 429);
});

test("Cloud Saves client + Lambda end-to-end: isolation, 409 conflict, size/slot caps, and account deletion", async () => {
  const store = makeInMemoryAwsStore();
  const handler = createHandler(store, { maxSaveBytes: 1024 * 64 });
  const fetchImpl = makeLambdaFetch(handler);

  const clientA = createCloudClient({ apiBase: "https://api.test", fetchImpl, storage: makeMemoryStorage() });
  const clientB = createCloudClient({ apiBase: "https://api.test", fetchImpl, storage: makeMemoryStorage() });

  await clientA.register("NovuxFounder", "StrongPass#2026");
  await assert.rejects(
    () => clientB.register("novuxfounder", "AnotherPass#2026"),
    (err) => err instanceof CloudApiError && err.status === 409,
  );
  await clientB.register("RivalFounder", "RivalPass#2026");

  // Upload from clientA
  const up1 = await clientA.uploadSave({
    slotId: "career_1",
    payload: "save-blob-v1",
    studioName: "Novux Studios",
    mode: "Career",
    year: 2030,
    week: 8,
  });
  assert.equal(up1.slot.slot, "career_1");

  // Cross-user isolation: clientB sees 0 slots and gets 404 on career_1
  const listB = await clientB.listCloudSaves();
  assert.equal(listB.slots.length, 0);
  await assert.rejects(
    () => clientB.downloadSave("career_1"),
    (err) => err instanceof CloudApiError && err.status === 404,
  );

  // Optimistic concurrency conflict: second device for same user without prior sync gets 409
  const clientA2 = createCloudClient({ apiBase: "https://api.test", fetchImpl, storage: makeMemoryStorage() });
  await clientA2.login("NovuxFounder", "StrongPass#2026");
  await assert.rejects(
    () =>
      clientA2.uploadSave({
        slotId: "career_1",
        payload: "save-blob-divergent",
        studioName: "Novux Studios",
        mode: "Career",
        year: 2031,
        week: 2,
      }),
    (err) => err instanceof CloudConflictError && err.cloud.studioName === "Novux Studios",
  );

  // Force override succeeds
  const forced = await clientA2.uploadSave({
    slotId: "career_1",
    payload: "save-blob-divergent",
    studioName: "Novux Studios",
    mode: "Career",
    year: 2031,
    week: 2,
    force: true,
  });
  assert.equal(forced.slot.year, 2031);

  // Pull conflict helper detects unsynced local state
  assert.equal(
    clientA.hasLocalPullConflict({
      slotId: "career_1",
      localSummary: { studio: "Novux", year: 2030, week: 8 },
      localChecksum: "different-local-hash",
      cloudMeta: forced.slot,
    }),
    true,
  );

  // Invalid slot (400) and oversized payload (413)
  await assert.rejects(
    () => clientA.uploadSave({ slotId: "hack_slot", payload: "x", studioName: "X", mode: "Career", year: 2026, week: 1 }),
    (err) => err instanceof CloudApiError && err.status === 400,
  );
  await assert.rejects(
    () => clientA.uploadSave({ slotId: "career_2", payload: "A".repeat(70000), studioName: "Big", mode: "Career", year: 2026, week: 1 }),
    (err) => err instanceof CloudApiError && err.status === 413,
  );

  // Delete account revokes all sessions and wipes user/slots/blobs
  const del = await clientA.deleteAccount();
  assert.equal(del.ok, true);
  assert.equal(del.deletedSlots, 1);
  assert.equal(clientA.isSignedIn(), false);

  // Second device session is immediately invalid (401)
  await assert.rejects(
    () => clientA2.listCloudSaves(),
    (err) => err instanceof CloudApiError && err.status === 401,
  );
});
