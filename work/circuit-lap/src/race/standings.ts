import type { CheckpointPlane } from "./checkpoints";
import { CHECKPOINT_COUNT } from "./checkpoints";
import type { TrackData } from "./track";
import type { VehicleBody } from "./vehicle";
import { forwardDeltaS, wrapSplineS } from "./raceSpline";

const FINISHED_BASE = 50_000_000;

/** Progress along the current lap in checkpoint units (0 .. CHECKPOINT_COUNT). */
export function lapCheckpointProgress(
  v: VehicleBody,
  track: TrackData,
  checkpoints: CheckpointPlane[]
): number {
  const prog = v.raceProgress;
  const L = track.totalLength;
  const s = wrapSplineS(v.config.ai ? v.aiDriveS : prog.splineS, L);
  const next = prog.nextCheckpoint;
  const prevIdx = next === 0 ? CHECKPOINT_COUNT - 1 : next - 1;
  const cpPrev = checkpoints[prevIdx]!.s;
  const cpNext = checkpoints[next]!.s;

  let segLen = forwardDeltaS(cpPrev, cpNext, L);
  if (segLen < 0.5) segLen = L;

  let along = forwardDeltaS(cpPrev, s, L);
  if (along < 0) along = 0;
  const frac = Math.min(1, along / segLen);
  return prevIdx + frac;
}

/** Unified race order: laps, checkpoint progress along lap, then finish order for done cars. */
export function standingScore(
  v: VehicleBody,
  track: TrackData,
  checkpoints: CheckpointPlane[]
): number {
  const prog = v.raceProgress;
  if (prog.finished) {
    const order = v.finishOrder ?? 999;
    return FINISHED_BASE + prog.completedLaps * 100_000 - order;
  }

  const cpProgress = lapCheckpointProgress(v, track, checkpoints);
  return prog.completedLaps * 100_000 + cpProgress * 1_000;
}

export function sortRaceStandings(
  vehicles: VehicleBody[],
  track: TrackData,
  checkpoints: CheckpointPlane[]
): VehicleBody[] {
  return [...vehicles].sort(
    (a, b) => standingScore(b, track, checkpoints) - standingScore(a, track, checkpoints)
  );
}