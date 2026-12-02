import { useEffect, useRef } from "react";
import { RaceRuntime } from "@/race/RaceRuntime";
import { useRaceStore } from "@/store/raceStore";

interface Props {
  onRuntime: (rt: RaceRuntime | null) => void;
}

export function RaceView({ onRuntime }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const setHud = useRaceStore((s) => s.setHud);
  const graphicsQuality = useRaceStore((s) => s.graphicsQuality);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let rt: RaceRuntime | null = null;
    let cancelled = false;
    RaceRuntime.create(el, graphicsQuality).then((instance) => {
      if (cancelled) {
        instance.dispose();
        return;
      }
      rt = instance;
      instance.setHudListener(setHud);
      onRuntime(instance);
    });
    return () => {
      cancelled = true;
      rt?.setHudListener(null);
      rt?.dispose();
      onRuntime(null);
    };
  }, [onRuntime, setHud, graphicsQuality]);

  return <div ref={mountRef} className="cl-canvas" />;
}