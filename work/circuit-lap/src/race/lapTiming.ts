import type { TrackData } from "./track";
import type { VehicleBody } from "./vehicle";
import { TOTAL_LAPS } from "./types";

const LAP_FRAC = 0.82;
const MIN_LAP_MS = 3500;

export type PlayerLapCallbacks = {
  getLapStartMs: () => number;
  setLapStartMs: (ms: number) => void;
  onCompleteLap: (lapMs: number) => void;
  onRaceFinished: () => void;
};

/** Lap = forward SF crossing after enough on-track distance (not parameter wiggles). */
export function updateVehicleLap(
  v: VehicleBody,
  track: TrackData,
  t: number,
  sampleIndex: number,
  dt: number,
  racing: boolean,
  player?: { isPlayer: true; callbacks: PlayerLapCallbacks }
): void {
  if (!racing) {
    v.lastT = t;
    v.curveT = t;
    return;
  }

  const tan = track.tangents[sampleIndex]!;
  const vx = Math.sin(v.heading) * v.speed;
  const vz = Math.cos(v.heading) * v.speed;
  const forward = vx * tan.x + vz * tan.z;
  if (forward > 1) v.lapMeters += forward * dt;

  if (t > 0.22 && t < 0.78) v.lapSfLocked = false;

  const crossedForward = !v.lapSfLocked && v.lastT > 0.93 && t < 0.07 && forward > 2.5;
  if (!crossedForward) {
    v.lastT = t;
    v.curveT = t;
    return;
  }

  v.lapSfLocked = true;

  if (!v.lapTimingArmed) {
    v.lapTimingArmed = true;
    v.lapMeters = 0;
    if (player) player.callbacks.setLapStartMs(performance.now());
    v.lastT = t;
    v.curveT = t;
    return;
  }

  const minMeters = track.totalLength * LAP_FRAC;
  if (v.lapMeters < minMeters) {
    v.lastT = t;
    v.curveT = t;
    return;
  }

  v.lapMeters = 0;

  if (player) {
    const now = performance.now();
    const lapMs = now - player.callbacks.getLapStartMs();
    if (lapMs < MIN_LAP_MS) {
      v.lastT = t;
      v.curveT = t;
      return;
    }
    player.callbacks.onCompleteLap(lapMs);
    v.lap += 1;
    if (v.lap >= TOTAL_LAPS) {
      v.finished = true;
      v.speed *= 0.4;
      player.callbacks.onRaceFinished();
    }
  } else {
    v.lap += 1;
    if (v.lap >= TOTAL_LAPS) {
      v.finished = true;
      v.speed *= 0.4;
    }
  }

  v.lastT = t;
  v.curveT = t;
}

export function resetLapState(v: VehicleBody, lastT: number): void {
  v.lap = 0;
  v.finished = false;
  v.lapTimingArmed = false;
  v.lapSfLocked = false;
  v.lapMeters = 0;
  v.lastT = lastT;
  v.curveT = lastT;
}