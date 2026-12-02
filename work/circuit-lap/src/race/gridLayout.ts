import * as THREE from "three";
import type { TrackData } from "./track";
import { projectOnSpline, sampleAtS, wrapSplineS } from "./raceSpline";

export type GridSlot = { lateral: number; backMeters: number };

/** Grid rows behind the painted start/finish line (s = finishLineS). */
export const GRID_SLOTS: GridSlot[] = [
  { lateral: 0, backMeters: 3 },
  { lateral: -1.9, backMeters: 11 },
  { lateral: 1.9, backMeters: 7.5 },
  { lateral: 0.55, backMeters: 16 },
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