import { Minimap } from "@/components/Minimap";
import { useRaceStore, formatMs } from "@/store/raceStore";

export function Hud() {
  const hud = useRaceStore((s) => s.hud);
  const savedBest = useRaceStore((s) => s.savedBestMs);

  if (hud.phase === "menu") return null;

  return (
    <div className="cl-hud" aria-live="polite">
      {hud.phase === "countdown" && hud.countdown !== null && (
        <div className="cl-countdown" role="status">
          {hud.countdown > 0 ? hud.countdown : "Go!"}
        </div>
      )}
      <div className="cl-hud-row">
        <span>
          Lap {hud.lap}/{hud.totalLaps}
        </span>
        <span>{hud.speedKmh} km/h</span>
        <span>
          P{hud.position}/{hud.racerCount}
        </span>
      </div>
      <div className="cl-hud-row cl-hud-times">
        <span>Lap {formatMs(hud.lapTimeMs)}</span>
        <span>Race {formatMs(hud.raceTimeMs)}</span>
        {hud.bestLapMs !== null && <span>Best lap {formatMs(hud.bestLapMs)}</span>}
        {savedBest !== null && <span>Record {formatMs(savedBest)}</span>}
      </div>
      {hud.phase === "finished" && (
        <p className="cl-finish-banner">Finish — nice run.</p>
      )}
      <Minimap data={hud.minimap} />
    </div>
  );
}