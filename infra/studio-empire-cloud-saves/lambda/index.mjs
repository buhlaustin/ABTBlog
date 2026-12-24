import crypto from "node:crypto";

export const VALID_SLOTS = new Set([
  "career_autosave",
  "career_1",
  "career_2",
  "career_3",
  "sandbox_autosave",
  "sandbox_1",
  "sandbox_2",
  "sandbox_3",
  "archive_1",
  "archive_2",
]);

export const DEFAULT_MAX_SAVE_BYTES = 5 * 1024 * 1024; // 5 MiB
export const DEFAULT_SESSION_TTL_DAYS = 30;
export const RATE_LIMIT_WINDOW_SEC = 15 * 60; // 15 minutes
export const REGISTER_IP_LIMIT = 8;
export const LOGIN_IP_LIMIT = 20;
export const LOGIN_USER_LIMIT = 6;

const USERNAME_RE = /^[a-zA-Z0-9_-]{3,24}$/;
const LOCAL_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const PROD_ORIGINS = new Set([
  "https://austinbuhltech.com",
  "https://www.austinbuhltech.com",
]);

export function resolveAllowedOrigin(origin) {
  if (!origin || typeof origin !== "string") return "";
  if (PROD_ORIGINS.has(origin) || LOCAL_ORIGIN_RE.test(origin)) return origin;
  return "";
}

export function validateUsername(raw) {
  if (typeof raw !== "string") return { ok: false, error: "Username is required." };
  const trimmed = raw.trim();
  if (!USERNAME_RE.test(trimmed)) {
    return {
      ok: false,
      error: "Username must be 3–24 characters using letters, numbers, underscores, or hyphens.",
    };
  }
  return { ok: true, username: trimmed, usernameLower: trimmed.toLowerCase() };
}

export function validatePassword(raw) {
  if (typeof raw !== "string") return { ok: false, error: "Password is required." };
  if (raw.length < 8 || raw.length > 128) {
    return { ok: false, error: "Password must be between 8 and 128 characters." };
  }
  return { ok: true };
}

export function hashPassword(password, saltHex = crypto.randomBytes(16).toString("hex")) {
  const derived = crypto.scryptSync(password, saltHex, 64).toString("hex");
  return { saltHex, passwordHashHex: derived };
}

export function verifyPassword(password, saltHex, expectedHashHex) {
  if (!saltHex || !expectedHashHex) return false;
  const actual = crypto.scryptSync(password, saltHex, 64);
  const expected = Buffer.from(expectedHashHex, "hex");
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function corsHeaders(origin) {
  const allowed = resolveAllowedOrigin(origin);
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    vary: "Origin",
  };
  if (allowed) {
    headers["access-control-allow-origin"] = allowed;
    headers["access-control-allow-headers"] = "content-type,authorization";
    headers["access-control-allow-methods"] = "GET,POST,PUT,DELETE,OPTIONS";
    headers["access-control-max-age"] = "86400";
  }
  return headers;
}

function jsonResponse(statusCode, body, origin, extraHeaders = {}) {
  return {
    statusCode,
    headers: { ...corsHeaders(origin), ...extraHeaders },
    body: body === null ? "" : JSON.stringify(body),
  };
}

function getHeader(headers, name) {
  if (!headers) return "";
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) return typeof v === "string" ? v : "";
  }
  return "";
}

function getClientIp(event) {
  const forwarded = getHeader(event.headers, "x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim() || "unknown";
  return event?.requestContext?.http?.sourceIp || "unknown";
}

function parseJsonBody(event, maxBytes) {
  if (!event.body) return { ok: true, data: {} };
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, "base64").toString("utf8")
    : event.body;
  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    return { ok: false, statusCode: 413, error: "Request payload exceeds maximum allowed size." };
  }
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, statusCode: 400, error: "Expected a JSON object body." };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, statusCode: 400, error: "Invalid JSON body." };
  }
}

function sanitizeMeta(raw) {
  if (!raw) return null;
  return {
    slot: String(raw.slot),
    studioName: String(raw.studioName || "Untitled Studio").slice(0, 80),
    mode: raw.mode === "Sandbox" ? "Sandbox" : "Career",
    year: Number.isFinite(Number(raw.year)) ? Math.trunc(Number(raw.year)) : 0,
    week: Number.isFinite(Number(raw.week)) ? Math.trunc(Number(raw.week)) : 0,
    updatedAt: String(raw.updatedAt),
    checksum: String(raw.checksum),
    schemaVersion: Number.isFinite(Number(raw.schemaVersion))
      ? Math.trunc(Number(raw.schemaVersion))
      : 1,
    sizeBytes: Number.isFinite(Number(raw.sizeBytes)) ? Math.trunc(Number(raw.sizeBytes)) : 0,
  };
}

export function createHandler(store, config = {}) {
  const maxSaveBytes = Number(config.maxSaveBytes || DEFAULT_MAX_SAVE_BYTES);
  const sessionTtlDays = Number(config.sessionTtlDays || DEFAULT_SESSION_TTL_DAYS);
  const nowFn = config.now || (() => Date.now());
  const registerIpLimit = Number(config.registerIpLimit || REGISTER_IP_LIMIT);
  const loginIpLimit = Number(config.loginIpLimit || LOGIN_IP_LIMIT);
  const loginUserLimit = Number(config.loginUserLimit || LOGIN_USER_LIMIT);

  async function checkRateLimit(scope, key, limit) {
    const nowSec = Math.floor(nowFn() / 1000);
    const windowId = Math.floor(nowSec / RATE_LIMIT_WINDOW_SEC);
    const ttl = (windowId + 2) * RATE_LIMIT_WINDOW_SEC;
    const count = await store.incrementRateLimit(scope, key, String(windowId), ttl);
    if (count > limit) {
      const retryAfter = Math.max(1, (windowId + 1) * RATE_LIMIT_WINDOW_SEC - nowSec);
      return { limited: true, retryAfter };
    }
    return { limited: false, retryAfter: 0 };
  }

  async function authenticate(event) {
    const auth = getHeader(event.headers, "authorization");
    if (!auth.startsWith("Bearer ")) return null;
    const token = auth.slice(7).trim();
    if (!token || token.length < 32 || token.length > 256) return null;
    const tokenHash = sha256Hex(token);
    const session = await store.getSession(tokenHash);
    if (!session) return null;
    const nowMs = nowFn();
    if (session.expiresAt && Date.parse(session.expiresAt) <= nowMs) {
      await store.deleteSession(tokenHash, session.userId);
      return null;
    }
    return { ...session, tokenHash };
  }

  return async function handle(event) {
    const origin = getHeader(event.headers, "origin");
    const method = (event?.requestContext?.http?.method || event?.httpMethod || "GET").toUpperCase();
    const rawPath = event?.rawPath || event?.path || "/";
    const path = rawPath.length > 1 && rawPath.endsWith("/") ? rawPath.slice(0, -1) : rawPath;

    if (method === "OPTIONS") {
      return {
        statusCode: 204,
        headers: corsHeaders(origin),
        body: "",
      };
    }

    try {
      if (method === "GET" && path === "/health") {
        return jsonResponse(200, { ok: true, service: "studio-empire-cloud-saves", version: 1 }, origin);
      }

      if (method === "POST" && path === "/auth/register") {
        const ip = getClientIp(event);
        const rl = await checkRateLimit("reg_ip", ip, registerIpLimit);
        if (rl.limited) {
          return jsonResponse(
            429,
            { error: "Too many registration attempts. Please try again later." },
            origin,
            { "retry-after": String(rl.retryAfter) },
          );
        }
        const parsed = parseJsonBody(event, 16 * 1024);
        if (!parsed.ok) return jsonResponse(parsed.statusCode, { error: parsed.error }, origin);

        const uCheck = validateUsername(parsed.data.username);
        if (!uCheck.ok) return jsonResponse(400, { error: uCheck.error }, origin);
        const pCheck = validatePassword(parsed.data.password);
        if (!pCheck.ok) return jsonResponse(400, { error: pCheck.error }, origin);

        const userId = crypto.randomUUID();
        const { saltHex, passwordHashHex } = hashPassword(parsed.data.password);
        const createdAt = new Date(nowFn()).toISOString();
        const created = await store.createUser({
          userId,
          username: uCheck.username,
          usernameLower: uCheck.usernameLower,
          saltHex,
          passwordHashHex,
          createdAt,
        });
        if (!created) {
          return jsonResponse(409, { error: "That username is already taken." }, origin);
        }

        const token = crypto.randomBytes(32).toString("hex");
        const tokenHash = sha256Hex(token);
        const expiresAtMs = nowFn() + sessionTtlDays * 86400 * 1000;
        const expiresAt = new Date(expiresAtMs).toISOString();
        await store.createSession({
          tokenHash,
          userId,
          username: uCheck.username,
          usernameLower: uCheck.usernameLower,
          createdAt,
          expiresAt,
          ttl: Math.floor(expiresAtMs / 1000),
        });

        return jsonResponse(
          201,
          { token, username: uCheck.username, expiresAt },
          origin,
        );
      }

      if (method === "POST" && path === "/auth/login") {
        const ip = getClientIp(event);
        const ipRl = await checkRateLimit("login_ip", ip, loginIpLimit);
        if (ipRl.limited) {
          return jsonResponse(
            429,
            { error: "Too many login attempts from this network. Please try again later." },
            origin,
            { "retry-after": String(ipRl.retryAfter) },
          );
        }

        const parsed = parseJsonBody(event, 16 * 1024);
        if (!parsed.ok) return jsonResponse(parsed.statusCode, { error: parsed.error }, origin);

        const uCheck = validateUsername(parsed.data.username);
        if (!uCheck.ok || typeof parsed.data.password !== "string" || !parsed.data.password) {
          return jsonResponse(401, { error: "Invalid username or password." }, origin);
        }

        const userRl = await checkRateLimit("login_user", uCheck.usernameLower, loginUserLimit);
        if (userRl.limited) {
          return jsonResponse(
            429,
            { error: "Too many login attempts for this account. Please wait 15 minutes." },
            origin,
            { "retry-after": String(userRl.retryAfter) },
          );
        }

        const user = await store.getUserByUsername(uCheck.usernameLower);
        if (!user || !verifyPassword(parsed.data.password, user.saltHex, user.passwordHashHex)) {
          return jsonResponse(401, { error: "Invalid username or password." }, origin);
        }

        const token = crypto.randomBytes(32).toString("hex");
        const tokenHash = sha256Hex(token);
        const nowMs = nowFn();
        const expiresAtMs = nowMs + sessionTtlDays * 86400 * 1000;
        const expiresAt = new Date(expiresAtMs).toISOString();
        await store.createSession({
          tokenHash,
          userId: user.userId,
          username: user.username,
          usernameLower: user.usernameLower,
          createdAt: new Date(nowMs).toISOString(),
          expiresAt,
          ttl: Math.floor(expiresAtMs / 1000),
        });

        return jsonResponse(
          200,
          { token, username: user.username, expiresAt },
          origin,
        );
      }

      if (method === "POST" && path === "/auth/logout") {
        const session = await authenticate(event);
        if (session) {
          await store.deleteSession(session.tokenHash, session.userId);
        }
        return jsonResponse(200, { ok: true }, origin);
      }

      if (method === "DELETE" && path === "/account") {
        const session = await authenticate(event);
        if (!session) return jsonResponse(401, { error: "Authentication required." }, origin);
        const result = await store.deleteAccount({
          userId: session.userId,
          usernameLower: session.usernameLower,
        });
        return jsonResponse(200, { ok: true, ...result }, origin);
      }

      if (method === "GET" && path === "/saves") {
        const session = await authenticate(event);
        if (!session) return jsonResponse(401, { error: "Authentication required." }, origin);
        const rows = await store.listSlots(session.userId);
        const slots = rows
          .map(sanitizeMeta)
          .filter(Boolean)
          .sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : b.updatedAt < a.updatedAt ? -1 : 0));
        return jsonResponse(200, { username: session.username, slots }, origin);
      }

      const slotMatch = path.match(/^\/saves\/([^/]+)$/);
      if (slotMatch) {
        const session = await authenticate(event);
        if (!session) return jsonResponse(401, { error: "Authentication required." }, origin);
        const slot = decodeURIComponent(slotMatch[1]);
        if (!VALID_SLOTS.has(slot)) {
          return jsonResponse(400, { error: "Invalid save slot identifier." }, origin);
        }

        if (method === "GET") {
          const meta = await store.getSlotMeta(session.userId, slot);
          if (!meta) return jsonResponse(404, { error: "Cloud save not found." }, origin);
          const payload = await store.getSaveBlob(session.userId, slot);
          if (payload == null) return jsonResponse(404, { error: "Cloud save payload not found." }, origin);
          return jsonResponse(200, { slot: sanitizeMeta(meta), payload }, origin);
        }

        if (method === "PUT") {
          // Allow JSON wrapper overhead on top of maxSaveBytes
          const parsed = parseJsonBody(event, maxSaveBytes + 64 * 1024);
          if (!parsed.ok) return jsonResponse(parsed.statusCode, { error: parsed.error }, origin);

          const {
            payload,
            studioName,
            mode,
            year,
            week,
            schemaVersion,
            expectedUpdatedAt,
            expectedChecksum,
            force,
          } = parsed.data;

          if (typeof payload !== "string" || !payload.length) {
            return jsonResponse(400, { error: "Save payload must be a non-empty string." }, origin);
          }
          const sizeBytes = Buffer.byteLength(payload, "utf8");
          if (sizeBytes > maxSaveBytes) {
            return jsonResponse(
              413,
              { error: `Save file exceeds the ${Math.round(maxSaveBytes / (1024 * 1024))} MB cloud limit.` },
              origin,
            );
          }

          const checksum = sha256Hex(payload);
          const existing = await store.getSlotMeta(session.userId, slot);

          if (existing && !force) {
            if (existing.checksum === checksum) {
              return jsonResponse(200, { slot: sanitizeMeta(existing), unchanged: true }, origin);
            }
            const hasExpected = expectedUpdatedAt != null || expectedChecksum != null;
            const matchesUpdated =
              expectedUpdatedAt == null || expectedUpdatedAt === existing.updatedAt;
            const matchesChecksum =
              expectedChecksum == null || expectedChecksum === existing.checksum;
            if (!hasExpected || !matchesUpdated || !matchesChecksum) {
              return jsonResponse(
                409,
                {
                  error: "Cloud save has newer or conflicting changes.",
                  code: "CONFLICT",
                  cloud: sanitizeMeta(existing),
                },
                origin,
              );
            }
          }

          const updatedAt = new Date(nowFn()).toISOString();
          const nextMeta = {
            userId: session.userId,
            slot,
            studioName: String(studioName || "Untitled Studio").slice(0, 80),
            mode: mode === "Sandbox" ? "Sandbox" : "Career",
            year: Number.isFinite(Number(year)) ? Math.trunc(Number(year)) : 0,
            week: Number.isFinite(Number(week)) ? Math.trunc(Number(week)) : 0,
            updatedAt,
            checksum,
            schemaVersion: Number.isFinite(Number(schemaVersion))
              ? Math.trunc(Number(schemaVersion))
              : 1,
            sizeBytes,
          };

          await store.putSaveBlob(session.userId, slot, payload);
          const saved = await store.putSlotMeta(nextMeta, {
            force: !!force,
            previousUpdatedAt: existing?.updatedAt || null,
          });
          if (!saved) {
            const latest = await store.getSlotMeta(session.userId, slot);
            return jsonResponse(
              409,
              {
                error: "Cloud save changed concurrently.",
                code: "CONFLICT",
                cloud: sanitizeMeta(latest),
              },
              origin,
            );
          }

          return jsonResponse(200, { slot: sanitizeMeta(nextMeta) }, origin);
        }

        if (method === "DELETE") {
          await store.deleteSlot(session.userId, slot);
          return jsonResponse(200, { ok: true, slot }, origin);
        }
      }

      return jsonResponse(404, { error: "Not found." }, origin);
    } catch (err) {
      console.error("StudioEmpireCloudSaves error:", err);
      return jsonResponse(500, { error: "Internal server error." }, origin);
    }
  };
}

let cachedHandler = null;

async function createAwsStore() {
  const [{ DynamoDBClient, GetItemCommand, PutItemCommand, UpdateItemCommand, DeleteItemCommand, QueryCommand, BatchWriteItemCommand }, { S3Client, GetObjectCommand, PutObjectCommand, ListObjectVersionsCommand, DeleteObjectsCommand }] =
    await Promise.all([
      import("@aws-sdk/client-dynamodb"),
      import("@aws-sdk/client-s3"),
    ]);

  const authTable = process.env.AUTH_TABLE;
  const slotsTable = process.env.SLOTS_TABLE;
  const bucket = process.env.SAVES_BUCKET;
  const ddb = new DynamoDBClient({});
  const s3 = new S3Client({});

  const str = (v) => (v == null ? "" : String(v));
  const num = (v) => Number(v || 0);

  function s3Key(userId, slot) {
    return `saves/${userId}/${slot}.se-save`;
  }

  async function deleteAllS3Versions(prefix) {
    let deletedVersions = 0;
    let keyMarker;
    let versionIdMarker;
    do {
      const listed = await s3.send(
        new ListObjectVersionsCommand({
          Bucket: bucket,
          Prefix: prefix,
          KeyMarker: keyMarker,
          VersionIdMarker: versionIdMarker,
        }),
      );
      const objects = [
        ...(listed.Versions || []).map((v) => ({ Key: v.Key, VersionId: v.VersionId })),
        ...(listed.DeleteMarkers || []).map((d) => ({ Key: d.Key, VersionId: d.VersionId })),
      ];
      if (objects.length) {
        await s3.send(
          new DeleteObjectsCommand({
            Bucket: bucket,
            Delete: { Objects: objects, Quiet: true },
          }),
        );
        deletedVersions += objects.length;
      }
      keyMarker = listed.IsTruncated ? listed.NextKeyMarker : undefined;
      versionIdMarker = listed.IsTruncated ? listed.NextVersionIdMarker : undefined;
    } while (keyMarker);
    return deletedVersions;
  }

  async function batchDelete(tableName, keys) {
    for (let i = 0; i < keys.length; i += 25) {
      const chunk = keys.slice(i, i + 25);
      await ddb.send(
        new BatchWriteItemCommand({
          RequestItems: {
            [tableName]: chunk.map((Key) => ({ DeleteRequest: { Key } })),
          },
        }),
      );
    }
  }

  return {
    async incrementRateLimit(scope, key, windowId, ttl) {
      const res = await ddb.send(
        new UpdateItemCommand({
          TableName: authTable,
          Key: {
            pk: { S: `RATELIMIT#${scope}#${key}` },
            sk: { S: `WINDOW#${windowId}` },
          },
          UpdateExpression: "ADD #c :one SET #ttl = :ttl",
          ExpressionAttributeNames: { "#c": "count", "#ttl": "ttl" },
          ExpressionAttributeValues: {
            ":one": { N: "1" },
            ":ttl": { N: String(ttl) },
          },
          ReturnValues: "UPDATED_NEW",
        }),
      );
      return Number(res.Attributes?.count?.N || 1);
    },

    async createUser(user) {
      try {
        await ddb.send(
          new PutItemCommand({
            TableName: authTable,
            Item: {
              pk: { S: `USER#${user.usernameLower}` },
              sk: { S: "PROFILE" },
              userId: { S: user.userId },
              username: { S: user.username },
              usernameLower: { S: user.usernameLower },
              saltHex: { S: user.saltHex },
              passwordHashHex: { S: user.passwordHashHex },
              createdAt: { S: user.createdAt },
            },
            ConditionExpression: "attribute_not_exists(pk)",
          }),
        );
        return true;
      } catch (err) {
        if (err?.name === "ConditionalCheckFailedException") return false;
        throw err;
      }
    },

    async getUserByUsername(usernameLower) {
      const res = await ddb.send(
        new GetItemCommand({
          TableName: authTable,
          Key: { pk: { S: `USER#${usernameLower}` }, sk: { S: "PROFILE" } },
          ConsistentRead: true,
        }),
      );
      if (!res.Item) return null;
      return {
        userId: str(res.Item.userId?.S),
        username: str(res.Item.username?.S),
        usernameLower: str(res.Item.usernameLower?.S),
        saltHex: str(res.Item.saltHex?.S),
        passwordHashHex: str(res.Item.passwordHashHex?.S),
        createdAt: str(res.Item.createdAt?.S),
      };
    },

    async createSession(session) {
      await Promise.all([
        ddb.send(
          new PutItemCommand({
            TableName: authTable,
            Item: {
              pk: { S: `SESSION#${session.tokenHash}` },
              sk: { S: "META" },
              userId: { S: session.userId },
              username: { S: session.username },
              usernameLower: { S: session.usernameLower },
              createdAt: { S: session.createdAt },
              expiresAt: { S: session.expiresAt },
              ttl: { N: String(session.ttl) },
            },
          }),
        ),
        ddb.send(
          new PutItemCommand({
            TableName: authTable,
            Item: {
              pk: { S: `USER_SESSIONS#${session.userId}` },
              sk: { S: `SESSION#${session.tokenHash}` },
              ttl: { N: String(session.ttl) },
            },
          }),
        ),
      ]);
    },

    async getSession(tokenHash) {
      const res = await ddb.send(
        new GetItemCommand({
          TableName: authTable,
          Key: { pk: { S: `SESSION#${tokenHash}` }, sk: { S: "META" } },
          ConsistentRead: true,
        }),
      );
      if (!res.Item) return null;
      return {
        userId: str(res.Item.userId?.S),
        username: str(res.Item.username?.S),
        usernameLower: str(res.Item.usernameLower?.S),
        createdAt: str(res.Item.createdAt?.S),
        expiresAt: str(res.Item.expiresAt?.S),
      };
    },

    async deleteSession(tokenHash, userId) {
      const ops = [
        ddb.send(
          new DeleteItemCommand({
            TableName: authTable,
            Key: { pk: { S: `SESSION#${tokenHash}` }, sk: { S: "META" } },
          }),
        ),
      ];
      if (userId) {
        ops.push(
          ddb.send(
            new DeleteItemCommand({
              TableName: authTable,
              Key: { pk: { S: `USER_SESSIONS#${userId}` }, sk: { S: `SESSION#${tokenHash}` } },
            }),
          ),
        );
      }
      await Promise.all(ops);
    },

    async listSlots(userId) {
      const res = await ddb.send(
        new QueryCommand({
          TableName: slotsTable,
          KeyConditionExpression: "userId = :u",
          ExpressionAttributeValues: { ":u": { S: userId } },
          ConsistentRead: true,
        }),
      );
      return (res.Items || []).map((item) => ({
        userId: str(item.userId?.S),
        slot: str(item.slot?.S),
        studioName: str(item.studioName?.S),
        mode: str(item.mode?.S),
        year: num(item.year?.N),
        week: num(item.week?.N),
        updatedAt: str(item.updatedAt?.S),
        checksum: str(item.checksum?.S),
        schemaVersion: num(item.schemaVersion?.N),
        sizeBytes: num(item.sizeBytes?.N),
      }));
    },

    async getSlotMeta(userId, slot) {
      const res = await ddb.send(
        new GetItemCommand({
          TableName: slotsTable,
          Key: { userId: { S: userId }, slot: { S: slot } },
          ConsistentRead: true,
        }),
      );
      if (!res.Item) return null;
      return {
        userId: str(res.Item.userId?.S),
        slot: str(res.Item.slot?.S),
        studioName: str(res.Item.studioName?.S),
        mode: str(res.Item.mode?.S),
        year: num(res.Item.year?.N),
        week: num(res.Item.week?.N),
        updatedAt: str(res.Item.updatedAt?.S),
        checksum: str(res.Item.checksum?.S),
        schemaVersion: num(res.Item.schemaVersion?.N),
        sizeBytes: num(res.Item.sizeBytes?.N),
      };
    },

    async putSlotMeta(meta, opts = {}) {
      const params = {
        TableName: slotsTable,
        Item: {
          userId: { S: meta.userId },
          slot: { S: meta.slot },
          studioName: { S: meta.studioName },
          mode: { S: meta.mode },
          year: { N: String(meta.year) },
          week: { N: String(meta.week) },
          updatedAt: { S: meta.updatedAt },
          checksum: { S: meta.checksum },
          schemaVersion: { N: String(meta.schemaVersion) },
          sizeBytes: { N: String(meta.sizeBytes) },
        },
      };
      if (!opts.force) {
        if (opts.previousUpdatedAt) {
          params.ConditionExpression = "updatedAt = :prev";
          params.ExpressionAttributeValues = { ":prev": { S: opts.previousUpdatedAt } };
        } else {
          params.ConditionExpression = "attribute_not_exists(slot)";
        }
      }
      try {
        await ddb.send(new PutItemCommand(params));
        return true;
      } catch (err) {
        if (err?.name === "ConditionalCheckFailedException") return false;
        throw err;
      }
    },

    async putSaveBlob(userId, slot, payload) {
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: s3Key(userId, slot),
          Body: payload,
          ContentType: "application/octet-stream",
          ServerSideEncryption: "AES256",
        }),
      );
    },

    async getSaveBlob(userId, slot) {
      try {
        const res = await s3.send(
          new GetObjectCommand({
            Bucket: bucket,
            Key: s3Key(userId, slot),
          }),
        );
        return await res.Body.transformToString("utf8");
      } catch (err) {
        if (err?.name === "NoSuchKey" || err?.$metadata?.httpStatusCode === 404) return null;
        throw err;
      }
    },

    async deleteSlot(userId, slot) {
      await Promise.all([
        deleteAllS3Versions(s3Key(userId, slot)),
        ddb.send(
          new DeleteItemCommand({
            TableName: slotsTable,
            Key: { userId: { S: userId }, slot: { S: slot } },
          }),
        ),
      ]);
    },

    async deleteAccount({ userId, usernameLower }) {
      const deletedVersions = await deleteAllS3Versions(`saves/${userId}/`);
      const slots = await this.listSlots(userId);
      if (slots.length) {
        await batchDelete(
          slotsTable,
          slots.map((s) => ({ userId: { S: userId }, slot: { S: s.slot } })),
        );
      }
      const sessRes = await ddb.send(
        new QueryCommand({
          TableName: authTable,
          KeyConditionExpression: "pk = :pk",
          ExpressionAttributeValues: { ":pk": { S: `USER_SESSIONS#${userId}` } },
        }),
      );
      const authDeletes = [
        { pk: { S: `USER#${usernameLower}` }, sk: { S: "PROFILE" } },
      ];
      for (const item of sessRes.Items || []) {
        const sk = item.sk?.S;
        if (!sk) continue;
        authDeletes.push({ pk: { S: `USER_SESSIONS#${userId}` }, sk: { S: sk } });
        authDeletes.push({ pk: { S: sk }, sk: { S: "META" } });
      }
      await batchDelete(authTable, authDeletes);
      return { deletedSlots: slots.length, deletedVersions };
    },
  };
}

export async function handler(event) {
  if (!cachedHandler) {
    const store = await createAwsStore();
    cachedHandler = createHandler(store, {
      maxSaveBytes: Number(process.env.MAX_SAVE_BYTES || DEFAULT_MAX_SAVE_BYTES),
      sessionTtlDays: Number(process.env.SESSION_TTL_DAYS || DEFAULT_SESSION_TTL_DAYS),
    });
  }
  return cachedHandler(event);
}
