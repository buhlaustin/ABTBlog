import { defaultScenario } from "@/engine/scenario/defaults";
import type { SimulationResult } from "@/types";
import { normalizeWindDirection } from "@/engine/scientific/scenarioOptions";

/** Backfill config fields on results saved before schema updates. */
export function patchSimulationResultConfig(result: SimulationResult): SimulationResult {
  const base = defaultScenario();
  const c = result.config;
  return {
    ...result,
    config: {
      mode: c.mode ?? base.mode,
      yieldKt: c.yieldKt ?? base.yieldKt,
      burst: c.burst ?? base.burst,
      scientificModelId: c.scientificModelId ?? base.scientificModelId,
      windDirectionDeg: normalizeWindDirection(
        (c as { windDirectionDeg?: number }).windDirectionDeg ?? base.windDirectionDeg
      ),
      airburstHeight:
        (c as { airburstHeight?: typeof base.airburstHeight }).airburstHeight ?? base.airburstHeight,
      timelinePhase: (c as { timelinePhase?: number }).timelinePhase ?? base.timelinePhase,
      windSpeedKmh: (c as { windSpeedKmh?: number }).windSpeedKmh ?? base.windSpeedKmh,
      presetId: (c as { presetId?: string }).presetId ?? base.presetId,
    },
  };
}