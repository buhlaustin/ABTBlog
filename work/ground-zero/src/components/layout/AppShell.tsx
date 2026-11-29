import { ScenarioSidebar } from "@/components/scenario/ScenarioSidebar";
import { MapView } from "@/components/map/MapView";
import { ResultsPanel } from "@/components/results/ResultsPanel";
import { TimelinePanel } from "@/components/timeline/TimelinePanel";
import { AppFooter } from "./AppFooter";

export function AppShell() {
  return (
    <div className="gz-app">
      <ScenarioSidebar />
      <div className="gz-center-col">
        <MapView />
        <TimelinePanel />
        <AppFooter />
      </div>
      <ResultsPanel />
    </div>
  );
}