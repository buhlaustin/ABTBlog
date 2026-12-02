import type { TrackData } from "./track";
import { CHECKPOINT_COUNT } from "./checkpoints";
import type { VehicleBody } from "./vehicle";
import { wrapSplineS } from "./raceSpline";

/** Unified race order: laps, checkpoints, then arc length on centerline. */
export function standingScore(v: VehicleBody, track: TrackData): number {
  const prog = v.raceProgress;
  const s = v.config.ai ? v.aiDriveS : prog.splineS;
  const sFrac = wrapSplineS(s, track.totalLength) / track.totalLength;
  const cpFrac = prog.nextCheckpoint / CHECKPOINT_COUNT;
  return prog.completedLaps * 10_000 + cpFrac * 1_000 + sFrac * 100;
}

export function sortRaceStandings(vehicles: VehicleBody[], track: TrackData): VehicleBody[] {
  return [...vehicles].sort((a, b) => standingScore(b, track) - standingScore(a, track));
}