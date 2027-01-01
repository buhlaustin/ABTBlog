// Per-render memoization for pure, expensive read-only computations (studio
// valuation, full-ledger classification). The cache is only live while the UI
// is synchronously rendering, so game logic that mutates state between reads
// never sees a stale value. Outside a render every call recomputes.
let depth = 0;
let store = null;
let generation = 0;

export function beginRenderCache() {
  if (depth === 0) {
    store = new Map();
    generation++;
  }
  depth++;
}

export function endRenderCache() {
  depth = Math.max(0, depth - 1);
  if (depth === 0) store = null;
}

export function renderCacheActive() {
  return depth > 0 && store != null;
}

export function renderMemo(key, compute) {
  if (depth === 0 || !store) return compute();
  if (store.has(key)) return store.get(key);
  const value = compute();
  store.set(key, value);
  return value;
}

// Identifies the current render pass (0 outside a render). Lets indexes that
// verify themselves against the ledger do that verification once per render.
export function renderCacheGeneration() {
  return depth > 0 ? generation : 0;
}
