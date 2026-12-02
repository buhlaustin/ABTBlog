import type { TrackData } from "./track";
import { getFinishLineS } from "./gridLayout";
import { forwardDeltaS, projectOnSpline, wrapSplineS } from "./raceSpline";
import { TOTAL_LAPS } from "./types";

export const CHECKPOINT_COUNT = 16;

export type CheckpointPlane = { index: number; s: number; t: number };

export function buildCheckpoints(track: TrackData): CheckpointPlane[] {
  const finishS = getFinishLineS(track);
  const L = track.totalLength;
  const out: CheckpointPlane[] = [];
  for (let i = 0; i < CHECKPOINT_COUNT; i++) {
    const s = wrapSplineS(finishS + (L * i) / CHECKPOINT_COUNT, L);
    out.push({ index: i, s, t: s / L });
  }
  return out;
}

function applyCheckpointHit(prog: RaceProgressState): { lapCompleted: boolean } {
  let lapCompleted = false;
  const idx = prog.nextCheckpoint;

  if (idx === 1) prog.lapTimingArmed = true;

  if (idx === CHECKPOINT_COUNT - 1) {
    prog.nextCheckpoint = 0;
  } else if (idx === 0) {
    if (prog.lapTimingArmed) {
      prog.completedLaps += 1;
      lapCompleted = true;
      if (prog.completedLaps >= TOTAL_LAPS) prog.finished = true;
    }
    prog.nextCheckpoint = 1;
  } else {
    prog.nextCheckpoint = idx + 1;
  }

  return { lapCompleted };
}

export type RaceProgressState = {
  nextCheckpoint: number;
  completedLaps: number;
  splineS: number;
  lastSplineS: number;
  raceDistance: number;
  finished: boolean;
  lapTimingArmed: boolean;
};

export function createRaceProgress(initialS: number): RaceProgressState {
  return {
    nextCheckpoint: 1,
    completedLaps: 0,
    splineS: initialS,
    lastSplineS: initialS,
    raceDistance: initialS,
    finished: false,
    lapTimingArmed: false,
  };
}

export function resetRaceProgress(initialS: number): RaceProgressState {
  return createRaceProgress(initialS);
}

export type ProgressUpdate = {
  lapCompleted: boolean;
  checkpointHit: number | null;
};

const FORWARD_MIN = 1.8;

export function crossedSplineInterval(a: number, b: number, cp: number, totalLength: number): boolean {
  let start = a;
  let end = b;
  if (end < start) end += totalLength;
  let c = cp;
  if (c < start) c += totalLength;
  return end - start > 0.02 && c >= start - 0.05 && c <= end + 0.05;
}

export function updateRaceProgress(
  prog: RaceProgressState,
  track: TrackData,
  checkpoints: CheckpointPlane[],
  x: number,
  z: number,
  heading: number,
  speed: number,
  dt: number
): ProgressUpdate {
  const proj = projectOnSpline(track, x, z);
  const vx = Math.sin(heading) * speed;
  const vz = Math.cos(heading) * speed;
  const forward = vx * proj.tangent.x + vz * proj.tangent.z;

  const beforeS = prog.splineS;

  if (forward > FORWARD_MIN * 0.35) {
    const blend = Math.min(1, dt * 10);
    const delta = forwardDeltaS(prog.splineS, proj.s, track.totalLength);
    if (delta > -3) {
      prog.splineS = wrapSplineS(
        prog.splineS + delta * blend * 0.3 + Math.max(0, forward) * dt * 0.7,
        track.totalLength
      );
    }
    prog.raceDistance += Math.max(0, forward * dt);
  }

  let lapCompleted = false;
  let checkpointHit: number | null = null;

  if (forward > FORWARD_MIN) {
    const cp = checkpoints[prog.nextCheckpoint];
    if (cp && crossedSplineInterval(beforeS, prog.splineS, cp.s, track.totalLength)) {
      checkpointHit = cp.index;
      lapCompleted = applyCheckpointHit(prog).lapCompleted;
    }
  }

  prog.lastSplineS = prog.splineS;
  return { lapCompleted, checkpointHit };
}

/** For spline-rail AI: arc length is authoritative (no XZ reprojection). */
export function updateRaceProgressArcLength(
  prog: RaceProgressState,
  track: TrackData,
  checkpoints: CheckpointPlane[],
  arcS: number,
  forwardSpeed: number,
  dt: number
): ProgressUpdate {
  const L = track.totalLength;
  const beforeS = prog.lastSplineS;
  prog.splineS = wrapSplineS(arcS, L);

  if (forwardSpeed > 0.5) {
    prog.raceDistance += forwardSpeed * dt;
  }

  let lapCompleted = false;
  let checkpointHit: number | null = null;

  if (forwardSpeed > FORWARD_MIN) {
    const cp = checkpoints[prog.nextCheckpoint];
    if (cp && crossedSplineInterval(beforeS, prog.splineS, cp.s, L)) {
      checkpointHit = cp.index;
      lapCompleted = applyCheckpointHit(prog).lapCompleted;
    }
  }

  prog.lastSplineS = prog.splineS;
  return { lapCompleted, checkpointHit };
}

export function raceProgressScore(prog: RaceProgressState, track: TrackData): number {
  const cpFrac = prog.nextCheckpoint / CHECKPOINT_COUNT;
  const sFrac = prog.splineS / track.totalLength;
  return prog.completedLaps * 10_000 + cpFrac * 1_000 + sFrac * 100;
}