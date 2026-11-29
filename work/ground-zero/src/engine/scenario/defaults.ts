import type { ScenarioConfig } from "@/types";
import { DEFAULT_SCIENTIFIC_MODEL_ID } from "@/engine/scientific/modelRunner";
import { DEFAULT_WIND_DIRECTION_DEG } from "@/engine/scientific/scenarioOptions";

export { HYPOTHETICAL_PRESETS, REAL_WEAPON_PRESETS } from "@/engine/scenario/realWeapons";

export const YIELD_OPTIONS_KT = [1, 5, 10, 15, 20, 50, 100, 150, 250, 500, 1000, 5000, 15000];

export function defaultScenario(): ScenarioConfig {
  return {
    mode: "visual",
    yieldKt: 15,
    burst: "air",
    scientificModelId: DEFAULT_SCIENTIFIC_MODEL_ID,
    location: null,
    layers: {
      fireball: true,
      heavyBlast: true,
      moderateBlast: true,
      thermal: true,
      radiation: true,
      fallout: true,
    },
    /** T+1 hour — prompt-effect footprints at full scaled extent (not early fireball-only). */
    timelinePhase: 2,
    showOsmContext: false,
    showPopulationDensity: false,
    showComparisonOnMap: true,
    windDirectionDeg: DEFAULT_WIND_DIRECTION_DEG,
    airburstHeight: "optimal",
    windSpeedKmh: 24,
  };
}