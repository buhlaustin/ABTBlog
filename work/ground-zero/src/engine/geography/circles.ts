import type { GeoPoint } from "@/types";

export type CircleGeoJSON = {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    properties: { radiusKm: number; shape?: string };
    geometry: { type: "Polygon"; coordinates: number[][][] };
  }[];
};

const EARTH_RADIUS_M = 6_371_008.8;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/** Geodesic circle polygon in WGS84 (approximate destination formula). */
export function circlePolygon(center: GeoPoint, radiusKm: number, steps = 64): CircleGeoJSON {
  const coords: number[][] = [];
  const lat1 = toRad(center.lat);
  const lon1 = toRad(center.lon);
  const d = radiusKm * 1000 / EARTH_RADIUS_M;

  for (let i = 0; i <= steps; i++) {
    const brng = (2 * Math.PI * i) / steps;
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
        properties: { radiusKm },
        geometry: { type: "Polygon", coordinates: [coords] },
      },
    ],
  };
}

export function ringAreaKm2(radiusKm: number): number {
  return Math.PI * radiusKm * radiusKm;
}