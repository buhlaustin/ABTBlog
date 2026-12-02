import type { RaceRuntime } from "@/race/RaceRuntime";
import { useRaceStore } from "@/store/raceStore";

interface Props {
  runtime: RaceRuntime | null;
}

export function TouchControls({ runtime }: Props) {
  const phase = useRaceStore((s) => s.hud.phase);
  if (phase === "menu" || !runtime) return null;

  const setSteer = (v: number) => runtime.setTouchInput({ steer: v });
  const setGas = (v: number) => runtime.setTouchInput({ throttle: v });
  const setBrake = (v: number) => runtime.setTouchInput({ brake: v });

  return (
    <div className="cl-touch">
      <button
        type="button"
        className="cl-touch-steer"
        aria-label="Steer left"
        onTouchStart={() => setSteer(-1)}
        onTouchEnd={() => setSteer(0)}
        onMouseDown={() => setSteer(-1)}
        onMouseUp={() => setSteer(0)}
        onMouseLeave={() => setSteer(0)}
      >
        ←
      </button>
      <div className="cl-touch-pedals">
        <button
          type="button"
          className="cl-touch-brake"
          aria-label="Brake"
          onTouchStart={() => setBrake(1)}
          onTouchEnd={() => setBrake(0)}
          onMouseDown={() => setBrake(1)}
          onMouseUp={() => setBrake(0)}
          onMouseLeave={() => setBrake(0)}
        >
          Brake
        </button>
        <button
          type="button"
          className="cl-touch-gas"
          aria-label="Accelerate"
          onTouchStart={() => setGas(1)}
          onTouchEnd={() => setGas(0)}
          onMouseDown={() => setGas(1)}
          onMouseUp={() => setGas(0)}
          onMouseLeave={() => setGas(0)}
        >
          Gas
        </button>
      </div>
      <button
        type="button"
        className="cl-touch-steer"
        aria-label="Steer right"
        onTouchStart={() => setSteer(1)}
        onTouchEnd={() => setSteer(0)}
        onMouseDown={() => setSteer(1)}
        onMouseUp={() => setSteer(0)}
        onMouseLeave={() => setSteer(0)}
      >
        →
      </button>
    </div>
  );
}