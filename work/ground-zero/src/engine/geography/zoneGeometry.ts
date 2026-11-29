import type { CircleGeoJSON } from "./circles";
import { circlePolygon } from "./circles";
import { falloutPlume, falloutPlumeAreaKm2 } from "./falloutShape";
import type { BurstType, EffectLayerKey, GeoPoint } from "@/types";

/** Legacy ellipse minor/major ratio (tests / docs). */
export const FALLOUT_MINOR_AXIS_RATIO = 0.45;

export function zoneAreaKm2(
  key: EffectLayerKey,
  radiusKm: number,
  burst: BurstType
): number {
  if (radiusKm <= 0) return 0;
  if (key === "fallout" && burst === "surface") {
    return falloutPlumeAreaKm2(radiusKm);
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
    return falloutPlume(location, radiusKm, windDirectionDeg);
  }
  return circlePolygon(location, radiusKm);
}