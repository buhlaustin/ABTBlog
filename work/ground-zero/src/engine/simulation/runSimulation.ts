import type { BurstType, EffectLayerKey, ScenarioConfig, SimulationResult } from "@/types";
import { validateScenario } from "@/engine/scenario/validation";
import { runScientificModel } from "@/engine/scientific/modelRunner";
import { computeVisualZones } from "@/engine/visual/visualModel";
import { buildSimulationResult, TIMELINE_PHASES } from "@/engine/simulation/results";
import { VISUAL_MODEL_META } from "@/engine/scientific/registry";

function timelineScaleForLayer(key: EffectLayerKey, phaseIndex: number, burst: BurstType): number {
  const base = TIMELINE_PHASES[phaseIndex].scale;
  if (phaseIndex === 0 && key === "fireball") return base * 0.85;
  if (phaseIndex >= 2 && (key === "radiation" || key === "thermal")) return base * 1.05;
  if (phaseIndex >= 3 && key === "fallout" && burst === "surface") return base * 1.12;
  return base;
}

export function runSimulation(config: ScenarioConfig): { ok: true; result: SimulationResult } | { ok: false; errors: string[] } {
  const issues = validateScenario(config);
  if (issues.length) {
    return { ok: false, errors: issues.map((i) => i.message) };
  }
  const phase = Math.min(Math.max(config.timelinePhase, 0), TIMELINE_PHASES.length - 1);
  let zones;
  let modelMeta;
  if (config.mode === "scientific") {
    const run = runScientificModel(config.scientificModelId, config.yieldKt, config.burst);
    zones = run.zones;
    modelMeta = run.meta;
  } else {
    zones = computeVisualZones(config.yieldKt, config.burst);
    modelMeta = VISUAL_MODEL_META;
  }
  const scaledZones = zones.map((z) => ({
    ...z,
    radiusKm: z.radiusKm * timelineScaleForLayer(z.key, phase, config.burst),
  }));
  const result = buildSimulationResult(config, scaledZones, modelMeta);
  return { ok: true, result };
}