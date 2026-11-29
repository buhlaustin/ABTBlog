import { useCallback } from "react";
import { runSimulation } from "@/engine/simulation/runSimulation";
import { buildPopulationContext } from "@/services/geographic-data/population";
import { ringAreaKm2 } from "@/engine/geography/circles";
import { useScenarioStore } from "@/store/scenarioStore";

export function useSimulation() {
  const config = useScenarioStore((s) => s.config);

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
    let result = out.result;
    const moderate = result.zones.find((z) => z.key === "moderateBlast");
    if (moderate && result.location) {
      store.setPopulationLoading(true);
      const pop = await buildPopulationContext(
        result.location.lat,
        result.location.lon,
        ringAreaKm2(moderate.radiusKm)
      );
      store.setPopulationLoading(false);
      result = { ...result, populationContext: pop };
    }
    store.setResult(result);
    store.setStatus("idle");
  }, [config]);

  return { runWithPopulation };
}