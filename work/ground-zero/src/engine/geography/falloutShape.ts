import type { CircleGeoJSON } from "./circles";
import type { GeoPoint } from "@/types";

const EARTH_RADIUS_M = 6_371_008.8;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/** Elliptical fallout proxy (surface burst) — illustrative, not meteorological. */
export function falloutEllipse(
  center: GeoPoint,
  majorKm: number,
  minorKm: number,
  rotationDeg = 35,
  steps = 64
): CircleGeoJSON {
  const coords: number[][] = [];
  const lat1 = toRad(center.lat);
  const lon1 = toRad(center.lon);
  const rot = toRad(rotationDeg);

  for (let i = 0; i <= steps; i++) {
    const t = (2 * Math.PI * i) / steps;
    const dx = majorKm * Math.cos(t);
    const dy = minorKm * Math.sin(t);
    const along = dx * Math.cos(rot) - dy * Math.sin(rot);
    const across = dx * Math.sin(rot) + dy * Math.cos(rot);
    const distM = Math.hypot(along, across) * 1000;
    const brng = Math.atan2(across, along);
    const d = distM / EARTH_RADIUS_M;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(brng)
    );
    const lon2 =
      lon1 +
      Math.atan2(
        Math.sin(brng) * Math.sin(d) * Math.cos(lat1),
        Math.cos(d) - Math.sin(lat1) * Math.sin(lat2)
      );
    coords.push([toDeg(lon2), toDeg(lat2)]);
  }

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { radiusKm: majorKm, shape: "fallout-ellipse" },
        geometry: { type: "Polygon", coordinates: [coords] },
      },
    ],
  };
}