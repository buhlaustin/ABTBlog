import type { ScenarioConfig, SimulationResult } from "@/types";
import { defaultScenario } from "@/engine/scenario/defaults";
import { validateScenario } from "@/engine/scenario/validation";

export function parseScenarioFile(text: string): {
  config?: ScenarioConfig;
  result?: SimulationResult;
  errors: string[];
} {
  const errors: string[] = [];
  try {
    const data = JSON.parse(text) as Record<string, unknown>;
    if (data.config && typeof data.config === "object") {
      const base = defaultScenario();
      const merged = { ...base, ...(data.config as ScenarioConfig), layers: { ...base.layers, ...(data.config as ScenarioConfig).layers } };
      errors.push(...validateScenario(merged).map((e) => e.message));
      return { config: merged, errors };
    }
    const base = defaultScenario();
    const maybe = data as Partial<SimulationResult>;
    const ui = data as Partial<ScenarioConfig>;
    if (maybe.location && maybe.config) {
      const config: ScenarioConfig = {
        ...base,
        mode: maybe.config.mode ?? base.mode,
        yieldKt: maybe.config.yieldKt ?? base.yieldKt,
        burst: maybe.config.burst ?? base.burst,
        scientificModelId: maybe.config.scientificModelId ?? base.scientificModelId,
        location: maybe.location,
        layers: ui.layers ? { ...base.layers, ...ui.layers } : base.layers,
        timelinePhase: typeof ui.timelinePhase === "number" ? ui.timelinePhase : base.timelinePhase,
        showOsmContext: ui.showOsmContext ?? base.showOsmContext,
        showPopulationDensity: ui.showPopulationDensity ?? base.showPopulationDensity,
        showComparisonOnMap: ui.showComparisonOnMap ?? base.showComparisonOnMap,
        presetId: ui.presetId,
        windDirectionDeg:
          typeof ui.windDirectionDeg === "number" ? ui.windDirectionDeg : base.windDirectionDeg,
        airburstHeight: ui.airburstHeight ?? base.airburstHeight,
        windSpeedKmh: typeof ui.windSpeedKmh === "number" ? ui.windSpeedKmh : base.windSpeedKmh,
      };
      errors.push(...validateScenario(config).map((e) => e.message));
      return { config, result: maybe as SimulationResult, errors };
    }
    errors.push("Unrecognized scenario file shape.");
    return { errors };
  } catch {
    errors.push("Invalid JSON.");
    return { errors };
  }
}