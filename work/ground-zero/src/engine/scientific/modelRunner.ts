import type { BurstType, EffectZone, ScientificModelMeta } from "@/types";
import type { ScenarioEffectOptions } from "./scenarioOptions";
import { GLASSTONE_EDUCATIONAL } from "./registry";
import { computeGlasstoneZones } from "./glasstoneScaling";
import { computeFemaPlanningZones, FEMA_PLANNING_META } from "./femaPlanningModel";
import type { EffectModel } from "@/engine/models/types";

export const SCIENTIFIC_MODELS: Record<string, EffectModel> = {
  [GLASSTONE_EDUCATIONAL.id]: {
    id: GLASSTONE_EDUCATIONAL.id,
    meta: GLASSTONE_EDUCATIONAL,
    computeZones: (yieldKt, burst, options) => computeGlasstoneZones(yieldKt, burst, options),
  },
  [FEMA_PLANNING_META.id]: {
    id: FEMA_PLANNING_META.id,
    meta: FEMA_PLANNING_META,
    computeZones: (yieldKt, burst, options) => computeFemaPlanningZones(yieldKt, burst, options),
  },
};

export const DEFAULT_SCIENTIFIC_MODEL_ID = GLASSTONE_EDUCATIONAL.id;

export function listScientificModels(): ScientificModelMeta[] {
  return Object.values(SCIENTIFIC_MODELS).map((m) => m.meta);
}

export function effectOptionsFromConfig(config: {
  windDirectionDeg: number;
  airburstHeight: import("@/types").AirburstHeight;
  windSpeedKmh: number;
}): ScenarioEffectOptions {
  return {
    windDirectionDeg: config.windDirectionDeg,
    airburstHeight: config.airburstHeight,
    windSpeedKmh: config.windSpeedKmh,
  };
}

export function runScientificModel(
  modelId: string,
  yieldKt: number,
  burst: BurstType,
  options: ScenarioEffectOptions
): {
  zones: EffectZone[];
  meta: ScientificModelMeta;
} {
  const model = SCIENTIFIC_MODELS[modelId] ?? SCIENTIFIC_MODELS[DEFAULT_SCIENTIFIC_MODEL_ID];
  return { zones: model.computeZones(yieldKt, burst, options), meta: model.meta };
}