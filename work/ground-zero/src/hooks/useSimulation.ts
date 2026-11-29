import { useCallback } from "react";
import { runSimulation } from "@/engine/simulation/runSimulation";
import { buildLicensedPopulationExposure } from "@/engine/simulation/populationExposure";
import { buildPopulationContext } from "@/services/geographic-data/population";
import { ringAreaKm2 } from "@/engine/geography/circles";
import { useScenarioStore } from "@/store/scenarioStore";

export function useSimulation() {
  const runWithPopulation = useCallback(async () => {
    const store = useScenarioStore.getState();
    store.setStatus("running");
    store.clearErrors();
    const out = runSimulation(store.config);
    if (!out.ok) {
      store.setStatus("error");
      store.setErrors(out.errors);
      store.setResult(null);
      return;
    }
    let result = { ...out.result, licensedExposure: null as typeof out.result.licensedExposure };
    store.setPopulationLoading(true);
    try {
      const [pop, licensed] = await Promise.all([
        (async () => {
          const moderate = result.zones.find((z) => z.key === "moderateBlast");
          if (!moderate) return null;
          return buildPopulationContext(
            result.location.lat,
            result.location.lon,
            ringAreaKm2(moderate.radiusKm)
          );
        })(),
        buildLicensedPopulationExposure(result, store.config.burst),
      ]);
      result = { ...result, populationContext: pop, licensedExposure: licensed };
    } finally {
      store.setPopulationLoading(false);
    }
    store.setResult(result);
    store.setStatus("idle");
  }, []);

  return { runWithPopulation };
}