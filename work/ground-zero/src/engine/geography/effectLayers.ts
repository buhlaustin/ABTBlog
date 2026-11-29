import type { CircleGeoJSON } from "./circles";
import type { EffectLayerKey, EffectZone, GeoPoint } from "@/types";
import type { BurstType } from "@/types";
import { geometryForEffectZone } from "./zoneGeometry";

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
  enabled: Record<EffectLayerKey, boolean>,
  windDirectionDeg: number
): EffectLayerGeo[] {
  const out: EffectLayerGeo[] = [];
  for (const key of EFFECT_LAYER_DRAW_ORDER) {
    if (!enabled[key]) continue;
    const zone = zones.find((z) => z.key === key);
    if (!zone || zone.radiusKm <= 0) continue;
    const geojson = geometryForEffectZone(location, key, zone.radiusKm, burst, windDirectionDeg);
    if (!geojson) continue;
    out.push({ key, geojson });
  }
  return out;
}