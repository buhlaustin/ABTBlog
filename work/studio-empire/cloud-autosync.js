// Background cloud auto-sync scheduler for Studio Empire.
//
// Governs when the active game's local Autosave slot is mirrored to AWS Cloud Saves
// while "Auto-sync: ON". It never touches local saves: callers invoke
// noteLocalAutosave() only AFTER the local autosave has already been written, and
// nothing here is awaited by gameplay code.

export const AUTOSYNC_DEFAULTS = Object.freeze({
  debounceMs: 60_000, // dirty autosaves flush within 60s of pausing play
  weekCadence: 4, // ...or sooner once 4 in-game weeks have advanced
  minIntervalMs: 5_000, // hard floor between background uploads (rapid +4 weeks clicking)
  retryDelaysMs: Object.freeze([15_000, 30_000, 60_000]), // bounded exponential backoff
});

export const RETRYABLE = "retryable";
export const AUTH = "auth";
export const CONFLICT = "conflict";
export const FATAL = "fatal";

/** Classify an upload failure. Returns { kind, status }. */
export function classifyUploadError(err) {
  const status = Number(err?.status) || 0;
  if (err?.name === "CloudConflictError" || status === 409) return { kind: CONFLICT, status: 409 };
  if (status === 401 || status === 403) return { kind: AUTH, status };
  if (status === 0 || status === 408 || status === 425 || status === 429 || status >= 500)
    return { kind: RETRYABLE, status };
  return { kind: FATAL, status };
}

/**
 * upload({ slotIndex, reason }) must resolve on success and throw on failure
 * (errors carry a numeric `status`; network failures use status 0).
 * isEnabled() must reflect "signed in && Auto-sync ON".
 */
export function createAutoSyncScheduler({
  upload,
  isEnabled = () => true,
  now = () => Date.now(),
  setTimer = (fn, ms) => setTimeout(fn, ms),
  clearTimer = (id) => clearTimeout(id),
  onChange = () => {},
  onConflict = () => {},
  onAuthError = () => {},
  onError = () => {},
  debounceMs = AUTOSYNC_DEFAULTS.debounceMs,
  weekCadence = AUTOSYNC_DEFAULTS.weekCadence,
  minIntervalMs = AUTOSYNC_DEFAULTS.minIntervalMs,
  retryDelaysMs = AUTOSYNC_DEFAULTS.retryDelaysMs,
} = {}) {
  if (typeof upload !== "function") throw Error("createAutoSyncScheduler requires upload()");

  let slotIndex = null;
  let dirty = false;
  let dirtySeq = 0;
  let currentWeek = null;
  let inFlight = false;
  let timer = null;
  let timerKind = null; // "flush" | "retry"
  let lastAttemptAt = null;
  let lastSuccessAt = null; // ms timestamp
  let lastSuccessWeek = null;
  let lastSuccessSlot = null;
  let retryCount = 0;
  let retryAt = null;
  let lastError = null;
  let pausedReason = null; // "conflict" | "auth" | "error"
  let generation = 0;

  const clearPendingTimer = () => {
    if (timer != null) clearTimer(timer);
    timer = null;
    timerKind = null;
  };

  const changed = () => {
    try {
      onChange(getState());
    } catch {
      /* UI errors must never break syncing */
    }
  };

  function schedule(kind, delay) {
    const ms = Math.max(0, delay);
    if (timer != null && timerKind === kind && retryAt != null && kind === "retry") return;
    clearPendingTimer();
    const gen = generation;
    timerKind = kind;
    timer = setTimer(() => {
      timer = null;
      timerKind = null;
      if (gen !== generation) return;
      if (kind === "retry") retryAt = null;
      void run(kind === "retry" ? "retry" : "timer");
    }, ms);
  }

  function blocked() {
    return !dirty || inFlight || pausedReason || slotIndex == null || !isEnabled();
  }

  /** Decide whether to upload now or schedule a flush. */
  function evaluate() {
    if (blocked()) return;
    if (retryCount > 0 && retryAt != null) return; // waiting on backoff timer
    const t = now();
    const sinceAttempt = lastAttemptAt == null || lastSuccessSlot !== slotIndex ? Infinity : t - lastAttemptAt;
    const sinceSuccess = lastSuccessAt == null || lastSuccessSlot !== slotIndex ? Infinity : t - lastSuccessAt;
    const weeksAdvanced =
      lastSuccessWeek == null || lastSuccessSlot !== slotIndex || currentWeek == null
        ? Infinity
        : Math.abs(currentWeek - lastSuccessWeek);

    if (sinceSuccess >= debounceMs || (weeksAdvanced >= weekCadence && sinceAttempt >= minIntervalMs)) {
      void run("cadence");
      return;
    }
    let wait = debounceMs - sinceSuccess;
    if (weeksAdvanced >= weekCadence) wait = Math.min(wait, minIntervalMs - sinceAttempt);
    schedule("flush", wait);
  }

  async function run(reason) {
    if (!dirty || inFlight || pausedReason || slotIndex == null || !isEnabled()) return false;
    clearPendingTimer();
    retryAt = null;
    const gen = generation;
    const seq = dirtySeq;
    const slot = slotIndex;
    const week = currentWeek;
    inFlight = true;
    lastAttemptAt = now();
    changed();
    let outcome = "ok";
    let err = null;
    try {
      await upload({ slotIndex: slot, reason });
    } catch (e) {
      err = e;
      outcome = classifyUploadError(e).kind;
    }
    inFlight = false;
    if (gen !== generation) {
      // Reset (sign-out / load / mode switch) happened mid-upload: ignore result,
      // but let any newly queued work proceed now that the slot is free.
      if (dirty) evaluate();
      changed();
      return false;
    }
    if (outcome === "ok") {
      lastSuccessAt = now();
      lastSuccessWeek = week;
      lastSuccessSlot = slot;
      retryCount = 0;
      lastError = null;
      if (dirtySeq === seq) dirty = false;
      changed();
      if (dirty) evaluate();
      return true;
    }
    lastError = err?.message || String(err);
    if (outcome === CONFLICT) {
      pausedReason = CONFLICT;
      retryCount = 0;
      try {
        onConflict({ slotIndex: slot, error: err });
      } catch {
        /* ignore */
      }
      changed();
      return false;
    }
    if (outcome === AUTH) {
      pausedReason = AUTH;
      retryCount = 0;
      try {
        onAuthError({ slotIndex: slot, error: err });
      } catch {
        /* ignore */
      }
      changed();
      return false;
    }
    if (outcome === FATAL) {
      pausedReason = FATAL;
      retryCount = 0;
      try {
        onError({ slotIndex: slot, error: err });
      } catch {
        /* ignore */
      }
      changed();
      return false;
    }
    // Retryable network / transient failure: stay dirty, back off.
    const delay = retryDelaysMs[Math.min(retryCount, retryDelaysMs.length - 1)];
    retryCount += 1;
    retryAt = now() + delay;
    schedule("retry", delay);
    changed();
    return false;
  }

  function noteLocalAutosave({ slotIndex: slot, week = null } = {}) {
    if (slot == null) return;
    if (slotIndex != null && slot !== slotIndex) {
      // Active game moved to the other mode's autosave: drop stale pending work.
      reset({ keepLastSuccess: true });
    }
    slotIndex = slot;
    currentWeek = Number.isFinite(week) ? week : currentWeek;
    dirty = true;
    dirtySeq += 1;
    if (!isEnabled()) {
      changed();
      return;
    }
    changed();
    if (inFlight) return; // completion re-evaluates
    evaluate();
  }

  function onHidden() {
    if (!dirty || inFlight || slotIndex == null || !isEnabled()) return Promise.resolve(false);
    if (pausedReason) return Promise.resolve(false);
    // Best-effort flush; bypasses debounce. No keepalive (blobs exceed the 64 KB limit).
    return run("hidden");
  }

  function onOnline() {
    if (!dirty || inFlight || pausedReason || slotIndex == null || !isEnabled()) return Promise.resolve(false);
    if (retryCount === 0) {
      evaluate();
      return Promise.resolve(false);
    }
    return run("online");
  }

  /** Lift a pause (e.g. conflict resolved) and re-evaluate pending work. */
  function resume() {
    pausedReason = null;
    retryCount = 0;
    retryAt = null;
    clearPendingTimer();
    changed();
    evaluate();
  }

  function pause(reason = CONFLICT) {
    pausedReason = reason;
    clearPendingTimer();
    retryAt = null;
    changed();
  }

  /** Record a successful manual/foreground cloud upload of a slot. */
  function noteExternalSync(slot, week = null) {
    if (slot == null) return;
    lastSuccessAt = now();
    lastSuccessSlot = slot;
    if (Number.isFinite(week)) lastSuccessWeek = week;
    if (slot === slotIndex) {
      lastAttemptAt = lastSuccessAt;
      if (pausedReason) pausedReason = null;
      retryCount = 0;
      retryAt = null;
    }
    changed();
  }

  function reset({ keepLastSuccess = false } = {}) {
    generation += 1;
    clearPendingTimer();
    slotIndex = null;
    dirty = false;
    currentWeek = null;
    retryCount = 0;
    retryAt = null;
    lastError = null;
    pausedReason = null;
    lastAttemptAt = null;
    // An in-flight upload keeps the guard until it settles (its result is ignored
    // via generation), so a new upload can never overlap it.
    if (!keepLastSuccess) {
      lastSuccessAt = null;
      lastSuccessWeek = null;
      lastSuccessSlot = null;
    }
    changed();
  }

  function getState() {
    let status = "idle";
    if (inFlight) status = "syncing";
    else if (pausedReason === CONFLICT) status = "conflict";
    else if (pausedReason === AUTH) status = "auth";
    else if (pausedReason === FATAL) status = "error";
    else if (dirty && retryCount > 0) status = "retrying";
    else if (dirty) status = "pending";
    else if (lastSuccessAt != null) status = "synced";
    return {
      status,
      slotIndex,
      dirty,
      inFlight,
      pausedReason,
      retryCount,
      retryAt,
      lastSuccessAt,
      lastSuccessSlot,
      lastError,
      timerKind,
      hasTimer: timer != null,
    };
  }

  return {
    noteLocalAutosave,
    onHidden,
    onOnline,
    resume,
    pause,
    reset,
    noteExternalSync,
    getState,
    flushNow: () => run("manual"),
  };
}
