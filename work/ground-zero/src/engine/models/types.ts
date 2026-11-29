import type { BurstType, EffectZone, ScientificModelMeta } from "@/types";
import type { ScenarioEffectOptions } from "@/engine/scientific/scenarioOptions";

export interface EffectModel {
  id: string;
  meta: ScientificModelMeta;
  computeZones: (yieldKt: number, burst: BurstType, options: ScenarioEffectOptions) => EffectZone[];
}