import type {
  EffectLayerKey,
  GeoPoint,
  LicensedPopulationExposure,
  SimulationResult,
  ZonePopulationEstimate,
} from "@/types";
import { circlePolygon } from "@/engine/geography/circles";
import { falloutEllipse } from "@/engine/geography/falloutShape";
import {
  WORLDPOP_ATTRIBUTION,
  WORLDPOP_LICENSE,
  worldPopPopulationInGeoJson,
} from "@/services/geographic-data/worldpop";
import { GHSL_ATTRIBUTION, GHSL_LICENSE } from "@/services/geographic-data/ghsl";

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
  const licenses = [WORLDPOP_LICENSE, GHSL_LICENSE];
  const attributions = [WORLDPOP_ATTRIBUTION, GHSL_ATTRIBUTION];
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
    methodology:
      "WorldPop Global2 gridded counts summed inside each illustrative effect polygon. GHSL GHS-POP uses related dasymetric methods; density map uses GPWv4 1 km SEDAC WMS when enabled.",
    licenses,
    attributions,
    zones,
    unavailableReason: anyData
      ? undefined
      : "WorldPop API unavailable or area outside coverage (latitudes −60° to 84°).",
  };
}