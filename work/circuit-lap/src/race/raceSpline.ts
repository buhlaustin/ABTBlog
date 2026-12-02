import * as THREE from "three";
import type { TrackData } from "./track";
import { nearestTrackParam } from "./track";

const _seg = new THREE.Vector3();

/** Arc-length position on the closed centerline (meters, [0, totalLength)). */
export function wrapSplineS(s: number, totalLength: number): number {
  let v = s % totalLength;
  if (v < 0) v += totalLength;
  return v;
}

export function splineTFromS(s: number, totalLength: number): number {
  return wrapSplineS(s, totalLength) / totalLength;
}

export function sampleAtS(
  track: TrackData,
  s: number
): { point: THREE.Vector3; tangent: THREE.Vector3; index: number; t: number } {
  const L = track.totalLength;
  const wrapped = wrapSplineS(s, L);
  const t = wrapped / L;
  const n = track.samples.length;
  const f = t * n;
  const i0 = Math.floor(f) % n;
  const i1 = (i0 + 1) % n;
  const u = f - Math.floor(f);
  const p0 = track.samples[i0]!;
  const p1 = track.samples[i1]!;
  const point = p0.clone().lerp(p1, u);
  const tan0 = track.tangents[i0]!.clone().normalize();
  const tan1 = track.tangents[i1]!.clone().normalize();
  const tangent = tan0.lerp(tan1, u).normalize();
  return { point, tangent, index: i0, t: wrapSplineS(s, L) / L };
}

/** Project world XZ to centerline arc length and lateral offset (meters). */
export function projectOnSpline(
  track: TrackData,
  x: number,
  z: number
): { s: number; t: number; index: number; lateral: number; tangent: THREE.Vector3; dist: number } {
  const near = nearestTrackParam(x, z, track.samples, track.tangents);
  const n = track.samples.length;
  const i = near.index;
  const p = track.samples[i]!;
  const tan = track.tangents[i]!.clone().normalize();
  const lateral = near.lateral;

  const nextI = (i + 1) % n;
  const pNext = track.samples[nextI]!;
  _seg.subVectors(pNext, p);
  const segLen = Math.max(0.01, _seg.length());
  const along = Math.max(0, Math.min(segLen, (x - p.x) * tan.x + (z - p.z) * tan.z));
  const baseS = track.lengths[i] ?? 0;
  const s = wrapSplineS(baseS + along, track.totalLength);

  return { s, t: s / track.totalLength, index: i, lateral, tangent: tan, dist: near.dist };
}

/** Forward delta along spline (handles wrap). */
export function forwardDeltaS(fromS: number, toS: number, totalLength: number): number {
  let d = toS - fromS;
  if (d < -totalLength * 0.5) d += totalLength;
  if (d > totalLength * 0.5) d -= totalLength;
  return d;
}

export function curvatureAtS(track: TrackData, s: number): number {
  const eps = Math.max(0.5, track.totalLength * 0.004);
  const a = sampleAtS(track, s - eps);
  const b = sampleAtS(track, s + eps);
  const cross = a.tangent.x * b.tangent.z - a.tangent.z * b.tangent.x;
  const dot = a.tangent.x * b.tangent.x + a.tangent.z * b.tangent.z;
  const angle = Math.abs(Math.atan2(cross, dot));
  return angle / (2 * eps);
}

export function maxCurvatureAhead(track: TrackData, s: number, spanM: number, steps = 5): number {
  let maxK = 0;
  for (let i = 0; i < steps; i++) {
    const at = s + (spanM * i) / Math.max(1, steps - 1);
    maxK = Math.max(maxK, curvatureAtS(track, at));
  }
  return maxK;
}