import type {
  EffectLayerKey,
  GeoPoint,
  LicensedPopulationExposure,
  SimulationResult,
  ZonePopulationEstimate,
} from "@/types";
import { circlePolygon } from "@/engine/geography/circles";
import { falloutEllipse } from "@/engine/geography/falloutShape";
import { worldPopPopulationInGeoJson } from "@/services/geographic-data/worldpop";

const QUERY_KEYS: EffectLayerKey[] = ["heavyBlast", "moderateBlast", "thermal"];

function zoneGeojson(
  location: GeoPoint,
  key: EffectLayerKey,
  radiusKm: number,
  burst: "air" | "surface"
) {
  if (key === "fallout" && burst === "surface" && radiusKm > 0) {
    return falloutEllipse(location, radiusKm, radiusKm * 0.45);
  }
  return circlePolygon(location, radiusKm);
}

export async function buildLicensedPopulationExposure(
  result: SimulationResult,
  burst: "air" | "surface"
): Promise<LicensedPopulationExposure> {
  const zones: ZonePopulationEstimate[] = [];

  for (const key of QUERY_KEYS) {
    const zone = result.zones.find((z) => z.key === key);
    const label = zone?.label ?? key;
    if (!zone || zone.radiusKm <= 0) {
      zones.push({
        key,
        label,
        totalPopulation: null,
        areaKm2: null,
        densityPerKm2: null,
        dataSource: null,
        dataYear: null,
      });
      continue;
    }

    const geo = zoneGeojson(result.location, key, zone.radiusKm, burst);
    const wp = await worldPopPopulationInGeoJson(geo, 2025);
    zones.push({
      key,
      label,
      totalPopulation: wp?.total_population ?? null,
      areaKm2: wp?.area_km2 ?? null,
      densityPerKm2: wp?.population_density ?? null,
      dataSource: wp?.data_source ?? null,
      dataYear: wp?.data_year ?? null,
    });
  }

  const anyData = zones.some((z) => z.totalPopulation != null);
  return {
    summary: "WorldPop 100 m grid (2025 epoch), summed inside each illustrated effect boundary.",
    attributionLine:
      "WorldPop © University of Southampton (CC BY 4.0). Density map: CIESIN GPWv4 / GHSL GHS-POP (CC BY 4.0).",
    zones,
    unavailableReason: anyData
      ? undefined
      : "Population service did not return data for this location.",
  };
}