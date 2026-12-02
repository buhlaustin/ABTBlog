export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 13;
export const TRACK_SAMPLES = 256;

import type { MinimapData } from "./minimap";

export type RacePhase = "menu" | "countdown" | "racing" | "finished";

export interface HudSnapshot {
  phase: RacePhase;
  countdown: number | null;
  lap: number;
  totalLaps: number;
  lapTimeMs: number;
  raceTimeMs: number;
  lastLapMs: number | null;
  bestLapMs: number | null;
  position: number;
  racerCount: number;
  speedMph: number;
  throttle: number;
  braking: boolean;
  minimap: MinimapData | null;
}

export interface BestSave {
  raceMs: number;
  at: string;
}

export interface InputState {
  throttle: number;
  brake: number;
  steer: number;
}