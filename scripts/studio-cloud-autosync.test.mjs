import test from "node:test";
import assert from "node:assert/strict";
import {
  createAutoSyncScheduler,
  classifyUploadError,
} from "../work/studio-empire/cloud-autosync.js";
import { renderCloudSavesPanel } from "../work/studio-empire/cloud-saves-ui.js";

function makeClock() {
  let t = 1_000_000;
  let seq = 0;
  const timers = new Map();
  return {
    now: () => t,
    setTimer(fn, ms) {
      const id = ++seq;
      timers.set(id, { at: t + Math.max(0, ms), fn });
      return id;
    },
    clearTimer(id) {
      timers.delete(id);
    },
    pending: () => timers.size,
    async advance(ms) {
      const end = t + ms;
      for (;;) {
        let nextId = null;
        let next = null;
        for (const [id, tm] of timers) {
          if (tm.at <= end && (!next || tm.at < next.at)) {
            next = tm;
            nextId = id;
          }
        }
        if (!next) break;
        t = next.at;
        timers.delete(nextId);
        next.fn();
        await flush();
      }
      t = end;
      await flush();
    },
  };
}

async function flush() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

function httpError(status, name = "CloudApiError") {
  const e = new Error("HTTP " + status);
  e.status = status;
  e.name = name;
  return e;
}

function harness({ enabled = true, handler } = {}) {
  const clock = makeClock();
  const calls = [];
  const events = { conflicts: [], auth: [], errors: [] };
  let concurrent = 0;
  let maxConcurrent = 0;
  const state = { enabled };
  const sched = createAutoSyncScheduler({
    now: clock.now,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    isEnabled: () => state.enabled,
    upload: async ({ slotIndex, reason }) => {
      concurrent++;
      maxConcurrent = Math.max(maxConcurrent, concurrent);
      const call = { slotIndex, reason, at: clock.now() };
      calls.push(call);
      try {
        if (handler) await handler(call, calls.length);
      } finally {
        concurrent--;
      }
    },
    onConflict: (e) => events.conflicts.push(e),
    onAuthError: (e) => events.auth.push(e),
    onError: (e) => events.errors.push(e),
  });
  return { clock, calls, events, sched, state, maxConcurrent: () => maxConcurrent };
}

test("first local autosave syncs immediately; later changes flush 60s after last upload", async () => {
  const h = harness();
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 10 });
  await flush();
  assert.equal(h.calls.length, 1, "first autosave uploads immediately");
  assert.equal(h.sched.getState().dirty, false);

  await h.clock.advance(10_000);
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 11 });
  await flush();
  assert.equal(h.calls.length, 1, "within 60s and <4 weeks: no upload yet");
  assert.equal(h.sched.getState().status, "pending");
  assert.equal(h.clock.pending(), 1, "flush timer scheduled");

  await h.clock.advance(49_000);
  assert.equal(h.calls.length, 1);
  await h.clock.advance(1_000);
  assert.equal(h.calls.length, 2, "flushes once 60s elapsed since last upload");
  assert.equal(h.calls[1].at - h.calls[0].at, 60_000);
  assert.equal(h.sched.getState().status, "synced");
});

test("4 in-game weeks trigger a sync, throttled to >=5s between uploads", async () => {
  const h = harness();
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 0 });
  await flush();
  assert.equal(h.calls.length, 1);

  await h.clock.advance(1_000);
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 4 });
  await flush();
  assert.equal(h.calls.length, 1, "4 weeks advanced but <5s since last upload: throttled");
  await h.clock.advance(4_000);
  assert.equal(h.calls.length, 2, "uploads once the 5s minimum spacing passes");
  assert.equal(h.calls[1].at - h.calls[0].at, 5_000);

  // Rapid +4 weeks clicking: each jump waits for the 5s floor.
  for (let i = 0; i < 3; i++) {
    h.sched.noteLocalAutosave({ slotIndex: 0, week: 8 + i * 4 });
    await h.clock.advance(1_000);
  }
  assert.equal(h.calls.length, 2, "still throttled inside 5s");
  await h.clock.advance(2_000);
  assert.equal(h.calls.length, 3);

  // Fewer than 4 weeks does not trigger early.
  await h.clock.advance(6_000);
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 18 });
  await flush();
  assert.equal(h.calls.length, 3);
});

test("in-flight guard serializes uploads and re-syncs changes made during an upload", async () => {
  let release;
  const h = harness({
    handler: (call, n) => (n === 1 ? new Promise((r) => (release = r)) : undefined),
  });
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 0 });
  await flush();
  assert.equal(h.calls.length, 1);
  assert.equal(h.sched.getState().status, "syncing");

  await h.clock.advance(70_000);
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 5 });
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 6 });
  await h.sched.onHidden();
  await flush();
  assert.equal(h.calls.length, 1, "no overlapping upload while one is in flight");

  release();
  await flush();
  await h.clock.advance(0);
  assert.equal(h.maxConcurrent(), 1);
  assert.equal(h.calls.length, 2, "dirty-again during upload is synced after completion");
  assert.equal(h.sched.getState().dirty, false);
});

test("visibility hidden flushes a dirty autosave immediately (best effort)", async () => {
  const h = harness();
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 0 });
  await flush();
  await h.clock.advance(2_000);
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 1 });
  await flush();
  assert.equal(h.calls.length, 1);
  await h.sched.onHidden();
  await flush();
  assert.equal(h.calls.length, 2, "hidden tab flushes pending autosave");
  assert.equal(h.calls[1].reason, "hidden");
  await h.sched.onHidden();
  await flush();
  assert.equal(h.calls.length, 2, "nothing dirty: no upload");
});

test("409 Conflict pauses silent background autosync without retrying or overwriting", async () => {
  const h = harness({
    handler: (call, n) => {
      if (n >= 2) throw httpError(409, "CloudConflictError");
    },
  });
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 0 });
  await flush();
  await h.clock.advance(61_000);
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 1 });
  await flush();
  assert.equal(h.calls.length, 2);
  assert.equal(h.events.conflicts.length, 1);
  assert.equal(h.sched.getState().status, "conflict");
  assert.ok(h.calls.every((c) => c.reason !== "force"), "background never forces");

  h.sched.noteLocalAutosave({ slotIndex: 0, week: 9 });
  await h.clock.advance(300_000);
  await h.sched.onHidden();
  await h.sched.onOnline();
  await flush();
  assert.equal(h.calls.length, 2, "paused: no further background uploads while conflict unresolved");

  h.sched.resume(); // user chose Keep Local / manual upload
  await flush();
  // The stub still throws 409 on call 3, so it pauses again rather than looping.
  assert.equal(h.calls.length, 3);
  assert.equal(h.events.conflicts.length, 2);
});

test("network failures keep the slot dirty and retry with 15s/30s/60s capped backoff", async () => {
  let failing = true;
  const h = harness({
    handler: () => {
      if (failing) throw httpError(0);
    },
  });
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 0 });
  await flush();
  assert.equal(h.calls.length, 1);
  assert.equal(h.sched.getState().status, "retrying");
  assert.equal(h.sched.getState().dirty, true);

  await h.clock.advance(14_999);
  assert.equal(h.calls.length, 1);
  await h.clock.advance(1);
  assert.equal(h.calls.length, 2, "retry after 15s");
  await h.clock.advance(30_000);
  assert.equal(h.calls.length, 3, "retry after 30s");
  await h.clock.advance(60_000);
  assert.equal(h.calls.length, 4, "retry after 60s");
  await h.clock.advance(60_000);
  assert.equal(h.calls.length, 5, "backoff capped at 60s");

  failing = false;
  await h.clock.advance(60_000);
  assert.equal(h.calls.length, 6);
  assert.equal(h.sched.getState().dirty, false);
  assert.equal(h.sched.getState().status, "synced");
  assert.equal(h.clock.pending(), 0);
});

test("coming back online retries immediately; 5xx is retryable", async () => {
  let failing = true;
  const h = harness({
    handler: () => {
      if (failing) throw httpError(503);
    },
  });
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 0 });
  await flush();
  assert.equal(h.sched.getState().status, "retrying");
  failing = false;
  await h.clock.advance(3_000);
  await h.sched.onOnline();
  await flush();
  assert.equal(h.calls.length, 2, "online event retries before backoff elapses");
  assert.equal(h.calls[1].reason, "online");
  assert.equal(h.sched.getState().status, "synced");
});

test("401/403 stop retries and pause until sign-in", async () => {
  const h = harness({ handler: () => { throw httpError(401); } });
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 0 });
  await flush();
  assert.equal(h.events.auth.length, 1);
  assert.equal(h.sched.getState().status, "auth");
  await h.clock.advance(600_000);
  await h.sched.onOnline();
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 3 });
  await flush();
  assert.equal(h.calls.length, 1, "no retries after auth failure");
  assert.equal(classifyUploadError(httpError(403)).kind, "auth");
  assert.equal(classifyUploadError(httpError(429)).kind, "retryable");
  assert.equal(classifyUploadError(httpError(413)).kind, "fatal");
});

test("reset on sign-out / load / mode switch clears timers and dirty state", async () => {
  const h = harness();
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 0 });
  await flush();
  await h.clock.advance(5_000);
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 1 });
  await flush();
  assert.equal(h.clock.pending(), 1);
  h.sched.reset();
  assert.equal(h.clock.pending(), 0);
  assert.equal(h.sched.getState().dirty, false);
  assert.equal(h.sched.getState().status, "idle");
  await h.clock.advance(120_000);
  await h.sched.onHidden();
  assert.equal(h.calls.length, 1, "nothing uploads after reset");

  // Switching Career -> Sandbox autosave drops stale pending work for the old slot.
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 0 });
  await flush();
  await h.clock.advance(1_000);
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 1 });
  await flush();
  h.sched.noteLocalAutosave({ slotIndex: 4, week: 1 });
  await flush();
  assert.equal(h.calls.at(-1).slotIndex, 4);
});

test("reset while an upload is in flight ignores its result and never overlaps", async () => {
  let release;
  const h = harness({ handler: (call, n) => (n === 1 ? new Promise((r) => (release = r)) : undefined) });
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 0 });
  await flush();
  h.sched.reset();
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 2 });
  await flush();
  assert.equal(h.calls.length, 1, "new upload waits for the in-flight one");
  release();
  await flush();
  assert.equal(h.maxConcurrent(), 1);
  assert.equal(h.calls.length, 2);
  assert.equal(h.sched.getState().dirty, false);
});

test("disabled (signed out or Auto-sync OFF) never uploads", async () => {
  const h = harness({ enabled: false });
  h.sched.noteLocalAutosave({ slotIndex: 0, week: 0 });
  await h.clock.advance(120_000);
  await h.sched.onHidden();
  assert.equal(h.calls.length, 0);
});

test("Cloud Saves panel shows last-synced time and pending/syncing/retrying indicators", () => {
  const btn = (label, action, id = "") => `<button data-action="${action}" data-id="${id}">${label}</button>`;
  const base = {
    panel: (t, b) => `<section><h3>${t}</h3>${b}</section>`,
    btn,
    esc: (x) => String(x),
    session: { username: "austin" },
    readLocal: () => null,
    hasActiveGame: true,
    autoIndex: 0,
  };
  const at = new Date(2026, 11, 24, 11, 18).getTime();
  const render = (autoSyncState, autoSync = true) =>
    renderCloudSavesPanel({ ...base, cloudState: { slots: [], autoSync, autoSyncState } });

  const synced = render({ status: "synced", lastSuccessAt: at, lastSuccessSlot: 0 });
  assert.match(synced, /data-cloud-sync-status/);
  assert.match(synced, /Last synced: 11:18/);

  assert.match(render({ status: "pending", lastSuccessAt: at, lastSuccessSlot: 0 }), /Pending cloud sync…/);
  assert.match(render({ status: "syncing", lastSuccessAt: at, lastSuccessSlot: 0 }), /Syncing…/);
  assert.match(render({ status: "retrying", lastSuccessAt: at, lastSuccessSlot: 0 }), /Sync retry scheduled/);
  assert.match(render({ status: "conflict", lastSuccessAt: at, lastSuccessSlot: 0 }), /resolve the save conflict/);
  assert.match(render(null, false), /Auto-sync off/);
  assert.match(render(null), /Last synced: never/);
});
