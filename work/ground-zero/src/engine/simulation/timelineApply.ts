import type { BurstType, EffectZone, ScenarioConfig, ScientificModelMeta, SimulationResult } from "@/types";
import { buildSimulationResult } from "@/engine/simulation/results";
import { timelineMultiplierAt } from "@/engine/simulation/timelineCurves";

export function scaleZonesForTimeline(
  baseZones: EffectZone[],
  phase: number,
  burst: BurstType
): EffectZone[] {
  return baseZones.map((z) => ({
    ...z,
    radiusKm: z.radiusKm * timelineMultiplierAt(phase, z.key, burst),
  }));
}

export function applyTimelineToResult(
  config: ScenarioConfig,
  baseZones: EffectZone[],
  previous: SimulationResult,
  phase: number
): SimulationResult {
  const scaledZones = scaleZonesForTimeline(baseZones, phase, config.burst);
  const snappedPhase = Math.min(3, Math.max(0, Math.round(phase)));
  const draft: ScenarioConfig = { ...config, timelinePhase: snappedPhase };
  const built = buildSimulationResult(
    draft,
    scaledZones,
    previous.model,
    previous.populationContext,
    previous.licensedExposure
  );
  return {
    ...built,
    runAt: previous.runAt,
    enrichmentNotices: previous.enrichmentNotices,
  };
}

export type BaseZonesBundle = { zones: EffectZone[]; modelMeta: ScientificModelMeta };