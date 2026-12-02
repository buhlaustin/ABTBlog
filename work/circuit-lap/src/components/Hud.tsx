import { Minimap } from "@/components/Minimap";
import { SpeedGauge } from "@/components/SpeedGauge";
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

      <div className="cl-hud-top">
        <div className="cl-hud-row cl-hud-pill">
          <span>
            Lap {hud.lap}/{hud.totalLaps}
          </span>
          <span>
            P{hud.position}/{hud.racerCount}
          </span>
        </div>
        <div className="cl-hud-row cl-hud-times">
          <span>Lap {formatMs(hud.lapTimeMs)}</span>
          <span>Race {formatMs(hud.raceTimeMs)}</span>
          {hud.bestLapMs !== null && <span>Best {formatMs(hud.bestLapMs)}</span>}
          {savedBest !== null && <span>Record {formatMs(savedBest)}</span>}
        </div>
      </div>

      <SpeedGauge speedKmh={hud.speedKmh} throttle={hud.throttle} braking={hud.braking} />

      {hud.phase === "finished" && (
        <p className="cl-finish-banner">Finish — nice run.</p>
      )}
      <Minimap data={hud.minimap} />
    </div>
  );
}