import { useRaceStore, formatMs } from "@/store/raceStore";
import { QUALITY_PROFILES, type GraphicsQuality } from "@/lib/graphicsQuality";

interface Props {
  onStart: () => void;
}

export function Menu({ onStart }: Props) {
  const hud = useRaceStore((s) => s.hud);
  const savedBest = useRaceStore((s) => s.savedBestMs);
  const graphicsQuality = useRaceStore((s) => s.graphicsQuality);
  const setGraphicsQuality = useRaceStore((s) => s.setGraphicsQuality);

  const qualityOptions: GraphicsQuality[] = ["high", "balanced", "mobile"];

  if (hud.phase !== "menu") return null;

  return (
    <div className="cl-menu">
      <p className="cl-eyebrow">Night street circuit</p>
      <h1>Circuit Lap</h1>
      <p className="cl-lede">
        Three laps under neon city light. Race three rivals on wet asphalt and chase a personal best.
      </p>
      {savedBest !== null && (
        <p className="cl-record">
          Your best full race: <strong>{formatMs(savedBest)}</strong>
        </p>
      )}
      <div className="cl-quality" role="group" aria-label="Graphics quality">
        <span className="cl-quality-label">Graphics</span>
        <div className="cl-quality-row">
          {qualityOptions.map((q) => (
            <button
              key={q}
              type="button"
              className={graphicsQuality === q ? "cl-quality-btn cl-quality-btn-active" : "cl-quality-btn"}
              onClick={() => setGraphicsQuality(q)}
            >
              {QUALITY_PROFILES[q].label}
            </button>
          ))}
        </div>
        <p className="cl-quality-hint">Quality applies when the scene reloads.</p>
      </div>
      <button type="button" className="cl-btn cl-btn-primary" onClick={onStart}>
        Start race
      </button>
      <p className="cl-hint">
        Drive with <kbd>W</kbd>/<kbd>A</kbd>/<kbd>S</kbd>/<kbd>D</kbd> or arrow keys. On touch devices, use the pedals
        below the track. Engine sound starts after you tap Start race.
      </p>
    </div>
  );
}