import type { BurstType, EffectZone, ScientificModelMeta } from "@/types";
import { GLASSTONE_EDUCATIONAL } from "./registry";
import { computeScientificZones } from "./scientificModel";
import { computeFemaPlanningZones, FEMA_PLANNING_META } from "./femaPlanningModel";
import type { EffectModel } from "@/engine/models/types";

export const SCIENTIFIC_MODELS: Record<string, EffectModel> = {
  [GLASSTONE_EDUCATIONAL.id]: {
    id: GLASSTONE_EDUCATIONAL.id,
    meta: GLASSTONE_EDUCATIONAL,
    computeZones: computeScientificZones,
  },
  [FEMA_PLANNING_META.id]: {
    id: FEMA_PLANNING_META.id,
    meta: FEMA_PLANNING_META,
    computeZones: computeFemaPlanningZones,
  },
};

export const DEFAULT_SCIENTIFIC_MODEL_ID = GLASSTONE_EDUCATIONAL.id;

export function listScientificModels(): ScientificModelMeta[] {
  return Object.values(SCIENTIFIC_MODELS).map((m) => m.meta);
}

export function runScientificModel(modelId: string, yieldKt: number, burst: BurstType): {
  zones: EffectZone[];
  meta: ScientificModelMeta;
} {
  const model = SCIENTIFIC_MODELS[modelId] ?? SCIENTIFIC_MODELS[DEFAULT_SCIENTIFIC_MODEL_ID];
  return { zones: model.computeZones(yieldKt, burst), meta: model.meta };
}