import type { ScenarioComparison } from "@/engine/simulation/compare";
import type { SimulationResult } from "@/types";

const KEY = "ground-zero-compare-v1";

interface CompareSnapshot {
  comparisonBaseline: SimulationResult | null;
  comparison: ScenarioComparison | null;
}

export function saveCompareState(snapshot: CompareSnapshot): void {
  try {
    if (!snapshot.comparisonBaseline && !snapshot.comparison) {
      sessionStorage.removeItem(KEY);
      return;
    }
    sessionStorage.setItem(KEY, JSON.stringify(snapshot));
  } catch {
    /* private mode / quota */
  }
}

export function loadCompareState(): CompareSnapshot | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CompareSnapshot;
  } catch {
    return null;
  }
}

export function clearCompareStorage(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}