import type { CircleGeoJSON } from "./circles";
import { circlePolygon } from "./circles";
import { falloutEllipse } from "./falloutShape";
import type { EffectLayerKey, EffectZone, GeoPoint, SimulationResult } from "@/types";
import type { BurstType } from "@/types";

export const EFFECT_LAYER_DRAW_ORDER: EffectLayerKey[] = [
  "fallout",
  "radiation",
  "thermal",
  "moderateBlast",
  "heavyBlast",
  "fireball",
];

export interface EffectLayerGeo {
  key: EffectLayerKey;
  geojson: CircleGeoJSON;
}

export function buildEffectGeometries(
  location: GeoPoint,
  zones: EffectZone[],
  burst: BurstType,
  enabled: Record<EffectLayerKey, boolean>
): EffectLayerGeo[] {
  const out: EffectLayerGeo[] = [];
  for (const key of EFFECT_LAYER_DRAW_ORDER) {
    if (!enabled[key]) continue;
    const zone = zones.find((z) => z.key === key);
    if (!zone || zone.radiusKm <= 0) continue;
    if (key === "fallout" && burst === "surface") {
      const major = zone.radiusKm;
      const minor = zone.radiusKm * 0.45;
      out.push({ key, geojson: falloutEllipse(location, major, minor) });
    } else {
      out.push({ key, geojson: circlePolygon(location, zone.radiusKm) });
    }
  }
  return out;
}

export function zonesForTimeline(result: SimulationResult, phaseIndex: number): EffectZone[] {
  const phase = result.timelinePhases[phaseIndex];
  if (!phase) return result.zones;
  return result.zones.map((z) => ({
    ...z,
    radiusKm: z.radiusKm * (phase.scale / (result.timelinePhases[result.timelinePhases.length - 1]?.scale ?? 1)),
  }));
}