import type { SimulationResult } from "@/types";
import { buildLicensedPopulationExposure } from "@/engine/simulation/populationExposure";
import { buildPopulationContext } from "@/services/geographic-data/population";
import { zoneAreaKm2 } from "@/engine/geography/zoneGeometry";

/** Attach OSM place context and WorldPop zone counts to a fresh simulation result. */
export async function enrichSimulationResult(result: SimulationResult): Promise<SimulationResult> {
  const moderate = result.zones.find((z) => z.key === "moderateBlast");
  const [populationContext, licensedExposure] = await Promise.all([
    moderate
      ? buildPopulationContext(
          result.location.lat,
          result.location.lon,
          zoneAreaKm2("moderateBlast", moderate.radiusKm, result.config.burst)
        )
      : Promise.resolve(null),
    buildLicensedPopulationExposure(result),
  ]);
  return { ...result, populationContext, licensedExposure };
}