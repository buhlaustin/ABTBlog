import type { ScenarioConfig, SimulationResult } from "@/types";
import { validateScenario } from "@/engine/scenario/validation";
import { computeScientificZones } from "@/engine/scientific/scientificModel";
import { computeVisualZones } from "@/engine/visual/visualModel";
import { buildSimulationResult, TIMELINE_PHASES } from "@/engine/simulation/results";

export function runSimulation(config: ScenarioConfig): { ok: true; result: SimulationResult } | { ok: false; errors: string[] } {
  const issues = validateScenario(config);
  if (issues.length) {
    return { ok: false, errors: issues.map((i) => i.message) };
  }
  const zones =
    config.mode === "scientific"
      ? computeScientificZones(config.yieldKt, config.burst)
      : computeVisualZones(config.yieldKt, config.burst);
  const phase = Math.min(Math.max(config.timelinePhase, 0), TIMELINE_PHASES.length - 1);
  const scaledZones = zones.map((z) => ({
    ...z,
    radiusKm: z.radiusKm * TIMELINE_PHASES[phase].scale,
  }));
  const result = buildSimulationResult(config, scaledZones);
  return { ok: true, result };
}