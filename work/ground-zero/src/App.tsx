import { useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useSimulation } from "@/hooks/useSimulation";
import { useGroundZeroShortcuts } from "@/hooks/useGroundZeroShortcuts";
import { useScenarioStore } from "@/store/scenarioStore";
import { readScenarioFromWindowSearch, shouldAutoRunFromWindowSearch } from "@/utils/shareUrl";

export default function App() {
  const { runWithPopulation } = useSimulation();
  const errors = useScenarioStore((s) => s.errors);
  useGroundZeroShortcuts(() => void runWithPopulation());

  useEffect(() => {
    const store = useScenarioStore.getState();
    store.hydrateFromStorage();
    store.hydrateCompareFromSession();
    const params = new URLSearchParams(window.location.search);
    const fromLink = readScenarioFromWindowSearch();
    if (params.has("s") && !fromLink) {
      store.setErrors(["This shared link could not be loaded. Check the URL or recreate the scenario."]);
    } else if (fromLink) {
      store.applyImportedConfig(fromLink, null);
      if (shouldAutoRunFromWindowSearch()) {
        void runWithPopulation();
      }
    }
  }, [runWithPopulation]);

  return (
    <>
      <div className="sr-only" aria-live="assertive">
        {errors.join(" ")}
      </div>
      <AppShell />
    </>
  );
}