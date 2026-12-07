import { useCallback, useEffect, useRef, useState } from "react";
import { parseQaMode } from "@/lib/qaMode";
import { Hud } from "@/components/Hud";
import { Menu } from "@/components/Menu";
import { RaceView } from "@/components/RaceView";
import { TouchControls } from "@/components/TouchControls";
import type { RaceRuntime } from "@/race/RaceRuntime";
import { saveBest } from "@/lib/storage";
import { useRaceStore } from "@/store/raceStore";

export function App() {
  const [runtime, setRuntime] = useState<RaceRuntime | null>(null);
  const runtimeRef = useRef<RaceRuntime | null>(null);
  const hud = useRaceStore((s) => s.hud);
  const refreshBest = useRaceStore((s) => s.refreshBest);

  const qa = parseQaMode();

  const handleRuntime = useCallback((rt: RaceRuntime | null) => {
    runtimeRef.current = rt;
    setRuntime(rt);
  }, []);

  const restartRace = useCallback(() => {
    runtimeRef.current?.startRace();
  }, []);

  useEffect(() => {
    if (runtime && qa.aiOnly && runtime.getQaMode().aiOnly && hud.phase === "menu") {
      runtime.startRace();
    }
  }, [runtime, qa.aiOnly, hud.phase]);

  const start = () => {
    runtime?.startRace();
  };

  const finishActions =
    hud.phase === "finished" ? (
      <div className="cl-finish-actions">
        <button
          type="button"
          className="cl-btn cl-btn-primary"
          onClick={() => {
            saveBest(hud.raceTimeMs);
            refreshBest();
            restartRace();
          }}
        >
          Race again
        </button>
        <button
          type="button"
          className="cl-btn"
          onClick={() => {
            saveBest(hud.raceTimeMs);
            refreshBest();
            runtime?.backToMenu();
          }}
        >
          Menu
        </button>
      </div>
    ) : null;

  return (
    <span className="cl-root">
      <header className="cl-header">
        <span className="cl-brand">Circuit Lap</span>
        <span className="cl-tag">Night sprint · 3 laps</span>
      </header>
      <div className="cl-stage">
        <RaceView onRuntime={handleRuntime} />
        <Hud />
        <Menu onStart={start} />
        {(hud.phase === "racing" || hud.phase === "countdown") && (
          <div className="cl-race-chrome">
            <button
              type="button"
              className="cl-btn cl-btn-chrome"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                restartRace();
              }}
              title="Restart (R)"
            >
              Restart
            </button>
          </div>
        )}
        {finishActions}
        <TouchControls runtime={runtime} />
      </div>
      <footer className="cl-footer">Stay on the track — grass slows you down.</footer>
    </span>
  );
}