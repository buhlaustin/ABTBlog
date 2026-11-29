import type { BurstType, EffectZone, ScientificModelMeta } from "@/types";

export interface EffectModel {
  id: string;
  meta: ScientificModelMeta;
  computeZones: (yieldKt: number, burst: BurstType) => EffectZone[];
}

export interface VisualModel {
  id: string;
  meta: ScientificModelMeta;
  computeZones: (yieldKt: number, burst: BurstType) => EffectZone[];
}