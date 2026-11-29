import { Loader2 } from "lucide-react";
import { useScenarioStore } from "@/store/scenarioStore";

export function MapBusyOverlay() {
  const busy =
    useScenarioStore((s) => s.status === "running") || useScenarioStore((s) => s.populationLoading);

  if (!busy) return null;

  return (
    <div className="gz-map-busy" role="status" aria-live="polite">
      <Loader2 className="gz-spin" size={28} aria-hidden />
      <p>Running educational simulation…</p>
    </div>
  );
}