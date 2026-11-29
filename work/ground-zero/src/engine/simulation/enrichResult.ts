import type { ScenarioConfig, SimulationResult } from "@/types";
import { buildLicensedPopulationExposure } from "@/engine/simulation/populationExposure";
import { buildCasualtyEstimate } from "@/engine/simulation/casualtyEstimate";
import { buildPopulationContext } from "@/services/geographic-data/population";
import { zoneAreaKm2 } from "@/engine/geography/zoneGeometry";

/** Attach OSM context, WorldPop counts, and casualty estimates after each run. */
export async function enrichSimulationResult(
  result: SimulationResult,
  ui: ScenarioConfig
): Promise<SimulationResult> {
  const notices: string[] = [];
  const moderate = result.zones.find((z) => z.key === "moderateBlast");

  let populationContext = result.populationContext;
  if (ui.showOsmContext && moderate) {
    try {
      populationContext = await buildPopulationContext(
        result.location.lat,
        result.location.lon,
        zoneAreaKm2("moderateBlast", moderate.radiusKm, result.config.burst)
      );
      if (!populationContext?.available) {
        notices.push("Nearby places could not be loaded from OpenStreetMap.");
      }
    } catch {
      populationContext = null;
      notices.push("Nearby places could not be loaded from OpenStreetMap.");
    }
  }

  let licensedExposure = result.licensedExposure;
  let casualtyEstimate: SimulationResult["casualtyEstimate"] = null;
  try {
    licensedExposure = await buildLicensedPopulationExposure(result, ui.layers);
    casualtyEstimate = buildCasualtyEstimate(result, licensedExposure);
    if (licensedExposure.unavailableReason) {
      notices.push(licensedExposure.unavailableReason);
    }
  } catch {
    licensedExposure = null;
    casualtyEstimate = null;
    notices.push("Population estimates could not be loaded from WorldPop.");
  }

  return {
    ...result,
    populationContext: ui.showOsmContext ? populationContext : null,
    licensedExposure,
    casualtyEstimate,
    enrichmentNotices: notices.length > 0 ? notices : undefined,
  };
}