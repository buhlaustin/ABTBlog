import type { ScenarioConfig, SimulationResult } from "@/types";
import { validateScenario } from "@/engine/scenario/validation";
import { effectOptionsFromConfig, runScientificModel } from "@/engine/scientific/modelRunner";
import { computeVisualZones } from "@/engine/visual/visualModel";
import { buildSimulationResult, TIMELINE_PHASES } from "@/engine/simulation/results";
import { VISUAL_MODEL_META } from "@/engine/scientific/registry";
import type { BaseZonesBundle } from "@/engine/simulation/timelineApply";
import { scaleZonesForTimeline } from "@/engine/simulation/timelineApply";

export function computeBaseZones(config: ScenarioConfig): BaseZonesBundle | { error: string[] } {
  const issues = validateScenario(config);
  if (issues.length) {
    return { error: issues.map((i) => i.message) };
  }
  const options = effectOptionsFromConfig(config);
  if (config.mode === "scientific") {
    const run = runScientificModel(config.scientificModelId, config.yieldKt, config.burst, options);
    return { zones: run.zones, modelMeta: run.meta };
  }
  return { zones: computeVisualZones(config.yieldKt, config.burst, options), modelMeta: VISUAL_MODEL_META };
}

export function runSimulation(
  config: ScenarioConfig
): { ok: true; result: SimulationResult; baseZones: SimulationResult["zones"] } | { ok: false; errors: string[] } {
  const base = computeBaseZones(config);
  if ("error" in base) {
    return { ok: false, errors: base.error };
  }
  const phase = Math.min(Math.max(config.timelinePhase, 0), TIMELINE_PHASES.length - 1);
  const scaledZones = scaleZonesForTimeline(base.zones, phase, config.burst);
  const result = buildSimulationResult(config, scaledZones, base.modelMeta);
  return { ok: true, result, baseZones: base.zones };
}