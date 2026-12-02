import { useRaceStore, formatMs } from "@/store/raceStore";

interface Props {
  onStart: () => void;
}

export function Menu({ onStart }: Props) {
  const hud = useRaceStore((s) => s.hud);
  const savedBest = useRaceStore((s) => s.savedBestMs);

  if (hud.phase !== "menu") return null;

  return (
    <div className="cl-menu">
      <p className="cl-eyebrow">Arcade racing</p>
      <h1>Circuit Lap</h1>
      <p className="cl-lede">
        Three laps around the open circuit. Race three rivals, stay on the asphalt, and chase a personal best.
      </p>
      {savedBest !== null && (
        <p className="cl-record">
          Your best full race: <strong>{formatMs(savedBest)}</strong>
        </p>
      )}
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