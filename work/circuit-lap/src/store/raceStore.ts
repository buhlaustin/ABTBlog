import { create } from "zustand";
import type { HudSnapshot } from "@/race/types";
import { loadBest } from "@/lib/storage";
import {
  loadGraphicsQuality,
  saveGraphicsQuality,
  type GraphicsQuality,
} from "@/lib/graphicsQuality";

interface RaceStore {
  hud: HudSnapshot;
  savedBestMs: number | null;
  graphicsQuality: GraphicsQuality;
  setHud: (h: HudSnapshot) => void;
  refreshBest: () => void;
  setGraphicsQuality: (q: GraphicsQuality) => void;
}

const defaultHud: HudSnapshot = {
  phase: "menu",
  countdown: null,
  lap: 1,
  totalLaps: 3,
  lapTimeMs: 0,
  raceTimeMs: 0,
  lastLapMs: null,
  bestLapMs: null,
  position: 1,
  racerCount: 4,
  speedMph: 0,
  throttle: 0,
  braking: false,
  minimap: null,
};

export const useRaceStore = create<RaceStore>((set) => ({
  hud: defaultHud,
  savedBestMs: loadBest()?.raceMs ?? null,
  graphicsQuality: loadGraphicsQuality(),
  setHud: (h) => set({ hud: h }),
  refreshBest: () => set({ savedBestMs: loadBest()?.raceMs ?? null }),
  setGraphicsQuality: (q) => {
    saveGraphicsQuality(q);
    set({ graphicsQuality: q });
  },
}));

export function formatMs(ms: number): string {
  const s = ms / 1000;
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec.toFixed(2).padStart(5, "0")}`;
}