import type { ScenarioConfig, ScenarioPreset } from "@/types";
import { DEFAULT_SCIENTIFIC_MODEL_ID } from "@/engine/scientific/modelRunner";

export const YIELD_OPTIONS_KT = [1, 5, 10, 20, 50, 100, 150, 250, 500, 1000, 5000, 15000];

export const HYPOTHETICAL_PRESETS: ScenarioPreset[] = [
  {
    id: "demo-1kt",
    label: "Hypothetical — 1 kt (local)",
    yieldKt: 1,
    burst: "air",
    note: "Illustrative low-yield scenario for teaching scale.",
  },
  {
    id: "demo-100kt",
    label: "Hypothetical — 100 kt (city scale)",
    yieldKt: 100,
    burst: "air",
    note: "Educational comparison to historic fission devices; not a prediction.",
  },
  {
    id: "demo-500kt-surface",
    label: "Hypothetical — 500 kt surface",
    yieldKt: 500,
    burst: "surface",
    note: "Surface burst emphasizes illustrative fallout extent in Visual mode.",
  },
  {
    id: "demo-hiroshima-order",
    label: "Hypothetical — ~15 kt reference",
    yieldKt: 15,
    burst: "air",
    note: "Yield order-of-magnitude reference only; location is user-selected.",
  },
];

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
    timelinePhase: 0,
    showOsmContext: false,
    showPopulationDensity: false,
    showComparisonOnMap: true,
  };
}