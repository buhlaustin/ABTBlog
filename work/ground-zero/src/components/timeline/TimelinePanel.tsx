import { useCallback, useEffect, useRef, useState } from "react";
import { TIMELINE_PHASES } from "@/engine/simulation/results";
import { TIMELINE_CURVE_NOTES } from "@/engine/simulation/timelineCurves";
import { useScenarioStore } from "@/store/scenarioStore";
import { useSimulation } from "@/hooks/useSimulation";
import { FalloutTimelineAnimation } from "./FalloutTimelineAnimation";

export function TimelinePanel() {
  const phase = useScenarioStore((s) => s.config.timelinePhase);
  const burst = useScenarioStore((s) => s.config.burst);
  const layers = useScenarioStore((s) => s.config.layers);
  const setPhase = useScenarioStore((s) => s.setTimelinePhase);
  const previewPhase = useScenarioStore((s) => s.previewTimelinePhase);
  const hasResult = useScenarioStore((s) => Boolean(s.result));
  const { runWithPopulation } = useSimulation();

  const [scrubPhase, setScrubPhase] = useState(phase);
  const [playing, setPlaying] = useState(false);
  const scrubRef = useRef(phase);

  useEffect(() => {
    if (!playing) setScrubPhase(phase);
  }, [phase, playing]);

  const previewAt = useCallback(
    (p: number) => {
      scrubRef.current = p;
      setScrubPhase(p);
      previewPhase(p);
    },
    [previewPhase]
  );

  const commitPhase = useCallback(
    (p: number, options?: { refreshExposure?: boolean }) => {
      const snapped = Math.min(3, Math.max(0, Math.round(p)));
      setScrubPhase(snapped);
      previewPhase(snapped);
      setPhase(snapped);
      if (options?.refreshExposure) {
        void runWithPopulation();
      }
    },
    [previewPhase, runWithPopulation, setPhase]
  );

  const onPlayStateChange = useCallback(
    (isPlaying: boolean) => {
      setPlaying(isPlaying);
      if (!isPlaying) {
        commitPhase(scrubRef.current);
      }
    },
    [commitPhase]
  );

  const notePhase = Math.min(3, Math.max(0, Math.round(scrubPhase)));

  return (
    <footer className="gz-timeline" aria-label="Timeline">
      <p className="gz-timeline-title">Timeline</p>
      <p className="gz-muted text-xs gz-timeline-desc">{TIMELINE_CURVE_NOTES[notePhase]}</p>
      <TimelinePhaseTabs
        scrubPhase={scrubPhase}
        committedPhase={phase}
        disabled={!hasResult}
        onSelect={(idx) => commitPhase(idx, { refreshExposure: true })}
      />
      <FalloutTimelineAnimation
        phase={scrubPhase}
        disabled={!hasResult}
        showFallout={burst === "surface" && layers.fallout}
        onPhaseChange={previewAt}
        onScrubCommit={() => commitPhase(scrubPhase)}
        onPlayStateChange={onPlayStateChange}
      />
    </footer>
  );
}

function TimelinePhaseTabs({
  scrubPhase,
  committedPhase,
  disabled,
  onSelect,
}: {
  scrubPhase: number;
  committedPhase: number;
  disabled: boolean;
  onSelect: (idx: number) => void;
}) {
  const progressPct = (scrubPhase / 3) * 100;
  return (
    <div className="gz-timeline-track-wrap">
      <div className="gz-timeline-progress" style={{ width: `${progressPct}%` }} aria-hidden />
      <div className="gz-timeline-track" role="tablist">
        {TIMELINE_PHASES.map((p, idx) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={committedPhase === idx}
            className={committedPhase === idx ? "active" : ""}
            disabled={disabled}
            onClick={() => onSelect(idx)}
            title={p.description}
          >
            <span className="gz-timeline-label">{p.shortLabel}</span>
          </button>
        ))}
      </div>
    </div>
  );
}