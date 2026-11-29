import type { ScenarioConfig } from "@/types";
import { normalizeScenarioConfig } from "@/engine/scenario/normalize";

const KEY = "ground-zero-scenario-v1";

export function saveScenarioConfig(config: ScenarioConfig): void {
  try {
    const payload = { ...config, savedAt: new Date().toISOString() };
    localStorage.setItem(KEY, JSON.stringify(payload));
  } catch {
    /* quota or private mode */
  }
}

export function loadScenarioConfig(): ScenarioConfig | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ScenarioConfig>;
    return normalizeScenarioConfig(parsed);
  } catch {
    return null;
  }
}

export function clearScenarioStorage(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}