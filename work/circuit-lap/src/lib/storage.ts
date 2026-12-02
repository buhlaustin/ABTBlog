import type { BestSave } from "@/race/types";

/** Bumped when lap/checkpoint validation changed (v2 overhaul). */
const BEST_KEY = "circuit-lap-best-v2";

export function loadBest(): BestSave | null {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as BestSave;
    if (typeof data.raceMs !== "number") return null;
    return data;
  } catch {
    return null;
  }
}

export function saveBest(raceMs: number) {
  const prev = loadBest();
  if (prev && prev.raceMs <= raceMs) return;
  const payload: BestSave = { raceMs, at: new Date().toISOString() };
  localStorage.setItem(BEST_KEY, JSON.stringify(payload));
}