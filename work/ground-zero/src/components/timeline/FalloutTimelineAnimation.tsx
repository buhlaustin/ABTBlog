import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { falloutCurveSamples, falloutMultiplierAt } from "@/engine/simulation/timelineCurves";
import { TIMELINE_PHASES } from "@/engine/simulation/results";

const PLAYBACK_MS = 12_000;

type Props = {
  phase: number;
  disabled?: boolean;
  showFallout: boolean;
  onPhaseChange: (phase: number) => void;
  onScrubCommit?: () => void;
  onPlayStateChange?: (playing: boolean) => void;
};

export function FalloutTimelineAnimation({
  phase,
  disabled,
  showFallout,
  onPhaseChange,
  onScrubCommit,
  onPlayStateChange,
}: Props) {
  const gradientId = useId().replace(/:/g, "");
  const [playing, setPlaying] = useState(false);
  const playStartRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const samples = useMemo(() => falloutCurveSamples(48), []);
  const falloutPct = showFallout ? falloutMultiplierAt(phase, "surface") * 100 : 0;

  const stopPlayback = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    playStartRef.current = null;
    setPlaying(false);
    onPlayStateChange?.(false);
  }, [onPlayStateChange]);

  const tick = useCallback(
    (now: number) => {
      if (playStartRef.current == null) playStartRef.current = now;
      const elapsed = now - playStartRef.current;
      const t = Math.min(1, elapsed / PLAYBACK_MS);
      const nextPhase = t * 3;
      onPhaseChange(nextPhase);
      if (t >= 1) {
        onScrubCommit?.();
        stopPlayback();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    },
    [onPhaseChange, onScrubCommit, stopPlayback]
  );

  const startPlayback = useCallback(() => {
    if (disabled) return;
    stopPlayback();
    onPhaseChange(0);
    setPlaying(true);
    onPlayStateChange?.(true);
    rafRef.current = requestAnimationFrame(tick);
  }, [disabled, onPhaseChange, onPlayStateChange, stopPlayback, tick]);

  useEffect(() => () => stopPlayback(), [stopPlayback]);

  const pathD = useMemo(() => {
    const w = 100;
    const h = 36;
    const pts = samples.map((s) => {
      const x = (s.phase / 3) * w;
      const y = h - s.multiplier * h;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    });
    return `M ${pts.join(" L ")} L ${w},${h} L 0,${h} Z`;
  }, [samples]);

  const lineD = useMemo(() => {
    const w = 100;
    const h = 36;
    const pts = samples.map((s) => {
      const x = (s.phase / 3) * w;
      const y = h - s.multiplier * h;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    });
    return `M ${pts.join(" L ")}`;
  }, [samples]);

  const dotX = (phase / 3) * 100;
  const dotY = 36 - falloutMultiplierAt(phase, "surface") * 36;

  return (
    <div className="gz-fallout-timeline" aria-label="Fallout extent over time">
      <div className="gz-fallout-timeline-head">
        <p className="gz-fallout-timeline-title">Fallout over time</p>
        <input
          type="range"
          className="gz-range gz-fallout-scrub"
          min={0}
          max={3}
          step={0.02}
          value={phase}
          disabled={disabled || playing}
          aria-valuetext={`${Math.round((phase / 3) * 100)}% of day-one extent`}
          onChange={(e) => onPhaseChange(Number(e.target.value))}
          onMouseUp={onScrubCommit}
          onTouchEnd={onScrubCommit}
        />
        <div className="gz-fallout-timeline-actions">
          <button
            type="button"
            className="gz-btn-secondary gz-btn-sm"
            disabled={disabled}
            onClick={() => (playing ? stopPlayback() : startPlayback())}
          >
            {playing ? "Pause" : "Play fallout"}
          </button>
        </div>
      </div>

      <div className="gz-fallout-chart-wrap">
        <svg
          className="gz-fallout-chart"
          viewBox="0 0 100 40"
          role="img"
          aria-hidden={!showFallout}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(34, 197, 94, 0.55)" />
              <stop offset="100%" stopColor="rgba(34, 197, 94, 0.05)" />
            </linearGradient>
          </defs>
          <path className="gz-fallout-chart-fill" d={pathD} fill={`url(#${gradientId})`} />
          <path className="gz-fallout-chart-line" d={lineD} fill="none" stroke="#22c55e" strokeWidth="1.2" />
          {showFallout ? (
            <circle className="gz-fallout-chart-dot" cx={dotX} cy={dotY} r="2.2" fill="#4ade80" />
          ) : null}
          <line
            className="gz-fallout-chart-playhead"
            x1={(phase / 3) * 100}
            y1={0}
            x2={(phase / 3) * 100}
            y2={40}
            stroke="rgba(56, 189, 248, 0.5)"
            strokeWidth="0.6"
            strokeDasharray="2 1.5"
          />
        </svg>
        <FalloutLiveBadge playing={playing} phase={phase} />
        <div className="gz-fallout-chart-labels">
          {TIMELINE_PHASES.map((p, i) => (
            <span key={p.id} style={{ left: `${(i / 3) * 100}%` }}>
              {p.shortLabel}
            </span>
          ))}
        </div>
      </div>

      <p className="gz-muted text-xs gz-fallout-caption">
        {showFallout ? (
          <>
            Downwind ellipse at{" "}
            <strong className="text-slate-300">{falloutPct.toFixed(0)}%</strong> of simplified T+1 day
            extent (surface burst).
          </>
        ) : (
          <>Switch to a surface burst and enable the fallout layer to animate deposition.</>
        )}
      </p>
    </div>
  );
}

function FalloutLiveBadge({ playing, phase }: { playing: boolean; phase: number }) {
  if (!playing) return null;
  const label = TIMELINE_PHASES[Math.min(3, Math.max(0, Math.round(phase)))]?.shortLabel ?? "T+0";
  return (
    <span className="gz-fallout-live-badge" aria-live="polite">
      {label}
    </span>
  );
}