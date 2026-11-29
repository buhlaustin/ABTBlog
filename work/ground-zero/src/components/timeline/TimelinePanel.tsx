import { TIMELINE_PHASES } from "@/engine/simulation/results";
import { TIMELINE_CURVE_NOTES } from "@/engine/simulation/timelineCurves";
import { useScenarioStore } from "@/store/scenarioStore";
import { useSimulation } from "@/hooks/useSimulation";

export function TimelinePanel() {
  const phase = useScenarioStore((s) => s.config.timelinePhase);
  const setPhase = useScenarioStore((s) => s.setTimelinePhase);
  const hasResult = useScenarioStore((s) => Boolean(s.result));
  const { runWithPopulation } = useSimulation();

  return (
    <footer className="gz-timeline" aria-label="Timeline">
      <p className="gz-timeline-title">Timeline</p>
      <p className="gz-muted text-xs gz-timeline-desc">{TIMELINE_CURVE_NOTES[phase]}</p>
      <div className="gz-timeline-track" role="tablist">
        {TIMELINE_PHASES.map((p, idx) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={phase === idx}
            className={phase === idx ? "active" : ""}
            disabled={!hasResult}
            onClick={() => {
              setPhase(idx);
              void runWithPopulation();
            }}
            title={p.description}
          >
            <span className="gz-timeline-label">{p.shortLabel}</span>
          </button>
        ))}
      </div>
    </footer>
  );
}