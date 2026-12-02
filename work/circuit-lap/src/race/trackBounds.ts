import type { Vector3 } from "three";
import { TRACK_WIDTH } from "./types";

export function distanceToTrackCenter(x: number, z: number, samples: Vector3[]): number {
  let best = Infinity;
  for (const p of samples) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < best) best = d;
  }
  return best;
}

/** True when point is far enough from the racing surface to place scenery. */
export function isOutsideTrack(
  x: number,
  z: number,
  samples: Vector3[],
  extraMargin = 10
): boolean {
  const minRadius = TRACK_WIDTH / 2 + extraMargin;
  return distanceToTrackCenter(x, z, samples) >= minRadius;
}