import * as THREE from "three";
import type { TrackData } from "./track";
import { projectOnSpline, sampleAtS, wrapSplineS } from "./raceSpline";

export type GridSlot = { lateral: number; backMeters: number };

/** Minimum center-to-center spacing at race start (matches car contact). */
export const MIN_GRID_CENTER_GAP = 5.5;

/** Grid behind the painted start/finish line (s = finishLineS). All pairs ≥ MIN_GRID_CENTER_GAP. */
export const GRID_SLOTS: GridSlot[] = [
  { lateral: 0, backMeters: 3 },
  { lateral: -2.85, backMeters: 10 },
  { lateral: 2.85, backMeters: 10 },
  { lateral: 0, backMeters: 18.5 },
];

export function getFinishLineS(track: TrackData): number {
  const startPos = track.curve.getPointAt(0);
  return projectOnSpline(track, startPos.x, startPos.z).s;
}

export function placeOnGrid(
  track: TrackData,
  slot: GridSlot
): { x: number; z: number; heading: number; splineS: number; lateral: number } {
  const finishS = getFinishLineS(track);
  const s = wrapSplineS(finishS - slot.backMeters, track.totalLength);
  const sample = sampleAtS(track, s);
  const right = new THREE.Vector3(-sample.tangent.z, 0, sample.tangent.x).normalize();
  const x = sample.point.x + right.x * slot.lateral;
  const z = sample.point.z + right.z * slot.lateral;
  const heading = Math.atan2(sample.tangent.x, sample.tangent.z);
  return { x, z, heading, splineS: s, lateral: slot.lateral };
}

export function gridPairwiseCenterDistances(track: TrackData): number[] {
  const poses = GRID_SLOTS.map((slot) => placeOnGrid(track, slot));
  const dists: number[] = [];
  for (let i = 0; i < poses.length; i++) {
    for (let j = i + 1; j < poses.length; j++) {
      const a = poses[i]!;
      const b = poses[j]!;
      dists.push(Math.hypot(b.x - a.x, b.z - a.z));
    }
  }
  return dists;
}

export function minGridPairwiseDistance(track: TrackData): number {
  const d = gridPairwiseCenterDistances(track);
  return d.length ? Math.min(...d) : Infinity;
}