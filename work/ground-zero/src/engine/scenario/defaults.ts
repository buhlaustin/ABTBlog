import type { ScenarioConfig, ScenarioPreset } from "@/types";
import { DEFAULT_SCIENTIFIC_MODEL_ID } from "@/engine/scientific/modelRunner";
import { DEFAULT_WIND_DIRECTION_DEG } from "@/engine/scientific/scenarioOptions";

export const YIELD_OPTIONS_KT = [1, 5, 10, 15, 20, 50, 100, 150, 250, 500, 1000, 5000, 15000];

export const EXAMPLE_PRESETS: ScenarioPreset[] = [];

/** @deprecated Use EXAMPLE_PRESETS */
export const HYPOTHETICAL_PRESETS = EXAMPLE_PRESETS;

EXAMPLE_PRESETS.push(
  {
    id: "demo-1kt",
    label: "1 kt · local scale",
    yieldKt: 1,
    burst: "air",
    note: "Low yield for comparing ring size on the map.",
  },
  {
    id: "demo-100kt",
    label: "100 kt · city scale",
    yieldKt: 100,
    burst: "air",
    note: "Mid-range yield similar in scale to many historic devices.",
  },
  {
    id: "demo-500kt-surface",
    label: "500 kt · surface burst",
    yieldKt: 500,
    burst: "surface",
    note: "Surface burst shows fallout layers when enabled.",
  },
  {
    id: "demo-hiroshima-order",
    label: "~15 kt · reference yield",
    yieldKt: 15,
    burst: "air",
    note: "Common reference yield; pick any location on the map.",
  }
);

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