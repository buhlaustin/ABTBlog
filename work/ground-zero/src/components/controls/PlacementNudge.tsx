import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { useScenarioStore } from "@/store/scenarioStore";

const STEP = 0.0025;

export function PlacementNudge() {
  const location = useScenarioStore((s) => s.config.location);
  const nudge = useScenarioStore((s) => s.nudgeLocation);

  if (!location) {
    return (
      <p className="gz-muted text-xs">Place a detonation point to enable fine placement controls.</p>
    );
  }

  return (
    <div className="gz-nudge-grid" role="group" aria-label="Detonation placement nudge">
      <span className="gz-label col-span-3">Fine placement</span>
      <span />
      <button type="button" className="gz-nudge-btn" aria-label="Nudge north" onClick={() => nudge(STEP, 0)}>
        <ChevronUp size={16} />
      </button>
      <span />
      <button type="button" className="gz-nudge-btn" aria-label="Nudge west" onClick={() => nudge(0, -STEP)}>
        <ChevronLeft size={16} />
      </button>
      <button type="button" className="gz-nudge-btn" aria-label="Nudge east" onClick={() => nudge(0, STEP)}>
        <ChevronRight size={16} />
      </button>
      <button type="button" className="gz-nudge-btn" aria-label="Nudge south" onClick={() => nudge(-STEP, 0)}>
        <ChevronDown size={16} />
      </button>
    </div>
  );
}