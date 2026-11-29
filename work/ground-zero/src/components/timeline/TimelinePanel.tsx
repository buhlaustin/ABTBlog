import { TIMELINE_PHASES } from "@/engine/simulation/results";
import { useScenarioStore } from "@/store/scenarioStore";

export function TimelinePanel() {
  const phase = useScenarioStore((s) => s.config.timelinePhase);
  const setPhase = useScenarioStore((s) => s.setTimelinePhase);
  const hasResult = useScenarioStore((s) => Boolean(s.result));

  return (
    <footer className="gz-timeline" aria-label="Illustrative simulation timeline">
      <div className="gz-timeline-head">
        <h2>Timeline</h2>
        <p className="gz-muted text-xs">
          Illustrative intervals for visualization only — not precise physical timing.
        </p>
      </div>
      <div className="gz-timeline-track" role="tablist">
        {TIMELINE_PHASES.map((p, idx) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={phase === idx}
            className={phase === idx ? "active" : ""}
            disabled={!hasResult}
            onClick={() => setPhase(idx)}
            title={p.description}
          >
            <span className="gz-timeline-label">{p.label}</span>
            <span className="gz-timeline-desc">{p.description}</span>
          </button>
        ))}
      </div>
    </footer>
  );
}