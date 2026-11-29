import type { BurstType, SimulationResult } from "@/types";
import { buildLicensedPopulationExposure } from "@/engine/simulation/populationExposure";
import { buildPopulationContext } from "@/services/geographic-data/population";
import { ringAreaKm2 } from "@/engine/geography/circles";

/** Attach OSM place context and WorldPop zone counts to a fresh simulation result. */
export async function enrichSimulationResult(
  result: SimulationResult,
  burst: BurstType
): Promise<SimulationResult> {
  const moderate = result.zones.find((z) => z.key === "moderateBlast");
  const [populationContext, licensedExposure] = await Promise.all([
    moderate
      ? buildPopulationContext(
          result.location.lat,
          result.location.lon,
          ringAreaKm2(moderate.radiusKm)
        )
      : Promise.resolve(null),
    buildLicensedPopulationExposure(result, burst),
  ]);
  return { ...result, populationContext, licensedExposure };
}