import { useEffect, useRef } from "react";
import { RaceRuntime } from "@/race/RaceRuntime";
import { useRaceStore } from "@/store/raceStore";

interface Props {
  onRuntime: (rt: RaceRuntime | null) => void;
}

export function RaceView({ onRuntime }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const setHud = useRaceStore((s) => s.setHud);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const rt = new RaceRuntime(el);
    rt.setHudListener(setHud);
    onRuntime(rt);
    return () => {
      rt.setHudListener(null);
      rt.dispose();
      onRuntime(null);
    };
  }, [onRuntime, setHud]);

  return <div ref={mountRef} className="cl-canvas" />;
}