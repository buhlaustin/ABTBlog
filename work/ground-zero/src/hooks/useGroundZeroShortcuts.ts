import { useEffect } from "react";
import { useScenarioStore } from "@/store/scenarioStore";

export function useGroundZeroShortcuts(runSim: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        runSim();
      }
      if (e.key === "r" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const fly = useScenarioStore.getState().flyToDetonation();
        if (fly) useScenarioStore.getState().setMapCenter(fly);
      }
      if (e.key === "Escape") {
        useScenarioStore.getState().reset();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [runSim]);
}