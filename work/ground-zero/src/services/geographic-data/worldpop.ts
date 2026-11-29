import type { CircleGeoJSON } from "@/engine/geography/circles";

export const WORLDPOP_LICENSE = "CC BY 4.0 — https://creativecommons.org/licenses/by/4.0/";
export const WORLDPOP_ATTRIBUTION =
  "Population estimates from WorldPop (University of Southampton). Global2 R2025A, 100 m grid.";

const API = "https://api.worldpop.org/v3/population";

export interface WorldPopPopulationResult {
  total_population: number;
  area_km2: number;
  population_density: number;
  data_year: number;
  data_source: string;
  processing_time_ms?: number;
}

export async function worldPopPopulationInGeoJson(
  geojson: CircleGeoJSON,
  year = 2025
): Promise<WorldPopPopulationResult | null> {
  const ring = geojson.features[0]?.geometry.coordinates[0];
  if (!ring || ring.length < 4) return null;

  const body = {
    geojson: {
      type: "Polygon" as const,
      coordinates: [ring],
    },
    year,
  };

  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(28_000),
  });

  if (res.status === 429) return null;
  if (!res.ok) return null;

  return (await res.json()) as WorldPopPopulationResult;
}