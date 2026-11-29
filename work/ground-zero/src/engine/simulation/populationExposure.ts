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

async function estimateZonePopulation(
  result: SimulationResult,
  burst: "air" | "surface",
  key: EffectLayerKey
): Promise<ZonePopulationEstimate> {
  const zone = result.zones.find((z) => z.key === key);
  const label = zone?.label ?? key;
  if (!zone || zone.radiusKm <= 0) {
    return {
      key,
      label,
      totalPopulation: null,
      areaKm2: null,
      densityPerKm2: null,
      dataSource: null,
      dataYear: null,
    };
  }
  const geo = zoneGeojson(result.location, key, zone.radiusKm, burst);
  const wp = await worldPopPopulationInGeoJson(geo, 2025);
  return {
    key,
    label,
    totalPopulation: wp?.total_population ?? null,
    areaKm2: wp?.area_km2 ?? null,
    densityPerKm2: wp?.population_density ?? null,
    dataSource: wp?.data_source ?? null,
    dataYear: wp?.data_year ?? null,
  };
}

export async function buildLicensedPopulationExposure(
  result: SimulationResult,
  burst: "air" | "surface"
): Promise<LicensedPopulationExposure> {
  const zones = await Promise.all(QUERY_KEYS.map((key) => estimateZonePopulation(result, burst, key)));

  const anyData = zones.some((z) => z.totalPopulation != null);
  return {
    attributionLine: "Population: WorldPop. Density map: GPW / GHSL.",
    zones,
    unavailableReason: anyData ? undefined : "Population data is not available for this location.",
  };
}