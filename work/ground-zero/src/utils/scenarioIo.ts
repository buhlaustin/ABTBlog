import type { ScenarioConfig, SimulationResult } from "@/types";
import { normalizeScenarioConfig } from "@/engine/scenario/normalize";
import { validateScenario } from "@/engine/scenario/validation";
import { patchSimulationResultConfig } from "@/services/persistence/resultConfigPatch";

export function parseScenarioFile(text: string): {
  config?: ScenarioConfig;
  result?: SimulationResult;
  errors: string[];
} {
  const errors: string[] = [];
  try {
    const data = JSON.parse(text) as Record<string, unknown>;
    const nested = data.config && typeof data.config === "object" ? (data.config as Partial<ScenarioConfig>) : null;

    if (nested) {
      const merged = normalizeScenarioConfig(nested);
      errors.push(...validateScenario(merged).map((e) => e.message));
      return { config: merged, errors };
    }

    const maybe = data as Partial<SimulationResult>;
    if (maybe.location && maybe.config) {
      const config = normalizeScenarioConfig({
        ...maybe.config,
        location: maybe.location,
        layers: (data as Partial<ScenarioConfig>).layers,
        timelinePhase: (data as Partial<ScenarioConfig>).timelinePhase,
        showOsmContext: (data as Partial<ScenarioConfig>).showOsmContext,
        showPopulationDensity: (data as Partial<ScenarioConfig>).showPopulationDensity,
        showComparisonOnMap: (data as Partial<ScenarioConfig>).showComparisonOnMap,
        presetId: (data as Partial<ScenarioConfig>).presetId,
        windDirectionDeg: (data as Partial<ScenarioConfig>).windDirectionDeg,
        airburstHeight: (data as Partial<ScenarioConfig>).airburstHeight,
        windSpeedKmh: (data as Partial<ScenarioConfig>).windSpeedKmh,
      });
      errors.push(...validateScenario(config).map((e) => e.message));
      const result = patchSimulationResultConfig(maybe as SimulationResult);
      return { config, result, errors };
    }

    if (data.yieldKt != null || data.mode != null) {
      const merged = normalizeScenarioConfig(data as Partial<ScenarioConfig>);
      errors.push(...validateScenario(merged).map((e) => e.message));
      return { config: merged, errors };
    }

    errors.push("Unrecognized scenario file shape.");
    return { errors };
  } catch {
    errors.push("Invalid JSON.");
    return { errors };
  }
}