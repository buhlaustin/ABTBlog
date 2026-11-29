import type { CircleGeoJSON } from "./circles";
import type { GeoPoint } from "@/types";

const EARTH_RADIUS_M = 6_371_008.8;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/** Bearing toward which wind blows (opposite of meteorological “wind from”). */
export function downwindBearingDeg(windFromDeg: number): number {
  return (windFromDeg + 180) % 360;
}

/** Move from a point along a great-circle bearing. */
export function moveKm(center: GeoPoint, bearingDeg: number, distKm: number): GeoPoint {
  if (distKm === 0) return center;
  const lat1 = toRad(center.lat);
  const lon1 = toRad(center.lon);
  const brng = toRad(bearingDeg);
  const d = (distKm * 1000) / EARTH_RADIUS_M;
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(brng));
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(brng) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2)
    );
  return { lat: toDeg(lat2), lon: toDeg(lon2) };
}

/** @deprecated Prefer falloutPlume — retained as alias for older call sites. */
export function falloutEllipse(
  center: GeoPoint,
  majorKm: number,
  _minorKm: number,
  windFromDeg = 35
): CircleGeoJSON {
  return falloutPlume(center, majorKm, windFromDeg);
}

/**
 * Downwind fallout deposition plume (cone/teardrop), not a centered ellipse.
 * `windFromDeg` is meteorological “wind from”; plume extends downwind.
 */
export function falloutPlume(
  center: GeoPoint,
  downwindLengthKm: number,
  windFromDeg: number,
  _windSpeedKmh = 0
): CircleGeoJSON {
  const downwind = downwindBearingDeg(windFromDeg);
  const upwind = windFromDeg;
  const stubKm = downwindLengthKm * 0.1;
  const tipKm = downwindLengthKm;
  const widthNearKm = Math.max(0.35, downwindLengthKm * 0.14);
  const widthFarKm = Math.max(widthNearKm * 1.4, downwindLengthKm * 0.5);

  const left = (downwind + 270) % 360;
  const right = (downwind + 90) % 360;

  const upCenter = moveKm(center, upwind, stubKm);
  const tipCenter = moveKm(center, downwind, tipKm);

  const pUpL = moveKm(upCenter, left, widthNearKm);
  const pUpR = moveKm(upCenter, right, widthNearKm);
  const pTipR = moveKm(tipCenter, right, widthFarKm);
  const pTipL = moveKm(tipCenter, left, widthFarKm);

  const coords: number[][] = [
    [pUpL.lon, pUpL.lat],
    [pUpR.lon, pUpR.lat],
    [pTipR.lon, pTipR.lat],
    [tipCenter.lon, tipCenter.lat],
    [pTipL.lon, pTipL.lat],
    [pUpL.lon, pUpL.lat],
  ];

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { radiusKm: downwindLengthKm, shape: "fallout-plume" },
        geometry: { type: "Polygon", coordinates: [coords] },
      },
    ],
  };
}

/** Approximate plan-view area of the fallout plume polygon (km²). */
export function falloutPlumeAreaKm2(downwindLengthKm: number): number {
  if (downwindLengthKm <= 0) return 0;
  const stubKm = downwindLengthKm * 0.1;
  const widthNearKm = Math.max(0.35, downwindLengthKm * 0.14);
  const widthFarKm = Math.max(widthNearKm * 1.4, downwindLengthKm * 0.5);
  return ((widthNearKm + widthFarKm) / 2) * (stubKm + downwindLengthKm) * 0.92;
}