import type { EffectLayerKey, SimulationResult } from "@/types";

export interface LayerDelta {
  key: EffectLayerKey;
  label: string;
  radiusKmA: number;
  radiusKmB: number;
  deltaKm: number;
}

export interface ScenarioComparison {
  resultA: SimulationResult;
  resultB: SimulationResult;
  layerDeltas: LayerDelta[];
}

export function compareResults(a: SimulationResult, b: SimulationResult): ScenarioComparison {
  const keys = new Set<EffectLayerKey>([...a.zones.map((z) => z.key), ...b.zones.map((z) => z.key)]);
  const layerDeltas: LayerDelta[] = [];
  for (const key of keys) {
    const za = a.zones.find((z) => z.key === key);
    const zb = b.zones.find((z) => z.key === key);
    const radiusKmA = za?.radiusKm ?? 0;
    const radiusKmB = zb?.radiusKm ?? 0;
    if (radiusKmA === 0 && radiusKmB === 0) continue;
    layerDeltas.push({
      key,
      label: za?.label ?? zb?.label ?? key,
      radiusKmA,
      radiusKmB,
      deltaKm: radiusKmB - radiusKmA,
    });
  }
  return { resultA: a, resultB: b, layerDeltas };
}