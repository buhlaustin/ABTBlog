import type {
  EffectLayerKey,
  LicensedPopulationExposure,
  SimulationResult,
  ZonePopulationEstimate,
} from "@/types";
import { geometryForEffectZone } from "@/engine/geography/zoneGeometry";
import { worldPopPopulationInGeoJson } from "@/services/geographic-data/worldpop";

const EXPOSURE_ORDER: EffectLayerKey[] = [
  "fireball",
  "heavyBlast",
  "moderateBlast",
  "thermal",
  "radiation",
  "fallout",
];

export const POPULATION_METHODOLOGY_NOTE =
  "Each row counts people inside the full shaded shape for that layer (disk or ellipse), not the ring between two layers.";

export function exposureZoneKeys(result: SimulationResult): EffectLayerKey[] {
  return EXPOSURE_ORDER.filter((key) => {
    const zone = result.zones.find((z) => z.key === key);
    return Boolean(zone && zone.radiusKm > 0);
  });
}

async function estimateZonePopulation(result: SimulationResult, key: EffectLayerKey): Promise<ZonePopulationEstimate> {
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
  const geo = geometryForEffectZone(
    result.location,
    key,
    zone.radiusKm,
    result.config.burst,
    result.config.windDirectionDeg
  );
  if (!geo) {
    return { key, label, totalPopulation: null, areaKm2: null, densityPerKm2: null, dataSource: null, dataYear: null };
  }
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

export async function buildLicensedPopulationExposure(result: SimulationResult): Promise<LicensedPopulationExposure> {
  const keys = exposureZoneKeys(result);
  const zones = await Promise.all(keys.map((key) => estimateZonePopulation(result, key)));

  const anyData = zones.some((z) => z.totalPopulation != null);
  return {
    attributionLine: "Population: WorldPop. Density map: GPW / GHSL.",
    methodologyNote: POPULATION_METHODOLOGY_NOTE,
    zones,
    unavailableReason: anyData ? undefined : "Population data is not available for this location.",
  };
}