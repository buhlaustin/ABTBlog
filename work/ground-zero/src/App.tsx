import { useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useSimulation } from "@/hooks/useSimulation";
import { useGroundZeroShortcuts } from "@/hooks/useGroundZeroShortcuts";
import { useScenarioStore } from "@/store/scenarioStore";
import { readScenarioFromWindowSearch, shouldAutoRunFromWindowSearch } from "@/utils/shareUrl";

export default function App() {
  const { runWithPopulation } = useSimulation();
  useGroundZeroShortcuts(() => void runWithPopulation());

  useEffect(() => {
    const store = useScenarioStore.getState();
    store.hydrateFromStorage();
    store.hydrateCompareFromSession();
    const fromLink = readScenarioFromWindowSearch();
    if (fromLink) {
      store.applyImportedConfig(fromLink, null);
      if (shouldAutoRunFromWindowSearch()) {
        void runWithPopulation();
      }
    }
  }, [runWithPopulation]);

  return <AppShell />;
}