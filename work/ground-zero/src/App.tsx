import { useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useSimulation } from "@/hooks/useSimulation";
import { useGroundZeroShortcuts } from "@/hooks/useGroundZeroShortcuts";
import { useScenarioStore } from "@/store/scenarioStore";

export default function App() {
  const { runWithPopulation } = useSimulation();
  useGroundZeroShortcuts(() => void runWithPopulation());

  useEffect(() => {
    useScenarioStore.getState().hydrateFromStorage();
  }, []);

  return <AppShell />;
}