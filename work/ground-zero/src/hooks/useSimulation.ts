import { useCallback } from "react";
import { runSimulation } from "@/engine/simulation/runSimulation";
import { enrichSimulationResult } from "@/engine/simulation/enrichResult";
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
      store.setResult(null, null);
      return;
    }
    const needsPopulationFetch =
      store.config.showOsmContext || store.config.showPopulationDensity;
    if (needsPopulationFetch) {
      store.setPopulationLoading(true);
    }
    try {
      const result = await enrichSimulationResult(out.result, store.config);
      store.setResult(result, out.baseZones);
      store.setStatus("idle");
    } catch {
      store.setResult(
        {
          ...out.result,
          populationContext: null,
          licensedExposure: null,
          enrichmentNotices: [
            "Optional place and population data could not be loaded. Effects on the map still ran.",
          ],
        },
        out.baseZones
      );
      store.setStatus("idle");
    } finally {
      store.setPopulationLoading(false);
    }
  }, []);

  return { runWithPopulation };
}