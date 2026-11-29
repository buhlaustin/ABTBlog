import type { CircleGeoJSON } from "./circles";
import { circlePolygon } from "./circles";
import { falloutEllipse } from "./falloutShape";
import type { BurstType, EffectLayerKey, GeoPoint } from "@/types";

export const FALLOUT_MINOR_AXIS_RATIO = 0.45;

export function zoneAreaKm2(
  key: EffectLayerKey,
  radiusKm: number,
  burst: BurstType
): number {
  if (radiusKm <= 0) return 0;
  if (key === "fallout" && burst === "surface") {
    const minor = radiusKm * FALLOUT_MINOR_AXIS_RATIO;
    return Math.PI * radiusKm * minor;
  }
  return Math.PI * radiusKm * radiusKm;
}

/** Single source for map layers and WorldPop query polygons. */
export function geometryForEffectZone(
  location: GeoPoint,
  key: EffectLayerKey,
  radiusKm: number,
  burst: BurstType,
  windDirectionDeg: number
): CircleGeoJSON | null {
  if (radiusKm <= 0) return null;
  if (key === "fallout" && burst === "surface") {
    const minor = radiusKm * FALLOUT_MINOR_AXIS_RATIO;
    return falloutEllipse(location, radiusKm, minor, windDirectionDeg);
  }
  return circlePolygon(location, radiusKm);
}