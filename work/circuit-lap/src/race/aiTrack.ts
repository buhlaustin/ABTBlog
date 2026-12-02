import * as THREE from "three";
import type { TrackData } from "./track";
import { nearestTrackParam } from "./track";
import { TRACK_WIDTH } from "./types";

const _tanA = new THREE.Vector3();
const _tanB = new THREE.Vector3();

/** Approximate plan-view curvature (1/m) at normalized parameter t. */
export function trackCurvatureAt(track: TrackData, t: number): number {
  const eps = 0.006;
  const t0 = (t - eps + 1) % 1;
  const t2 = (t + eps) % 1;
  track.curve.getTangentAt(t0, _tanA).normalize();
  track.curve.getTangentAt(t2, _tanB).normalize();
  const cross = _tanA.x * _tanB.z - _tanA.z * _tanB.x;
  const dot = _tanA.x * _tanB.x + _tanA.z * _tanB.z;
  const angle = Math.abs(Math.atan2(cross, dot));
  const arc = Math.max(0.8, track.totalLength * (2 * eps));
  return angle / arc;
}

export function maxCurvatureAhead(track: TrackData, t: number, spanT: number, steps: number): number {
  let maxK = 0;
  for (let i = 0; i < steps; i++) {
    const frac = (spanT * i) / Math.max(1, steps - 1);
    const at = (t + frac) % 1;
    maxK = Math.max(maxK, trackCurvatureAt(track, at));
  }
  return maxK;
}

/** Speed cap (m/s) from lateral grip and upcoming bend. */
export function cornerTargetSpeed(maxSpeed: number, cornerGrip: number, curvature: number): number {
  if (curvature < 1e-5) return maxSpeed;
  const cap = Math.sqrt(Math.max(0.5, cornerGrip) / curvature);
  return Math.min(maxSpeed, cap);
}

export type LookAheadSample = { t: number; point: THREE.Vector3; tangent: THREE.Vector3; weight: number };

export function buildLookAheadSamples(
  track: TrackData,
  progressT: number,
  speedRatio: number,
  count = 4
): LookAheadSample[] {
  const baseSpan = 0.04 + speedRatio * 0.11;
  const out: LookAheadSample[] = [];
  for (let i = 0; i < count; i++) {
    const f = (i + 1) / count;
    const lookT = (progressT + baseSpan * f) % 1;
    const w = 1 - i * 0.18;
    out.push({
      t: lookT,
      point: track.curve.getPointAt(lookT),
      tangent: track.curve.getTangentAt(lookT).normalize(),
      weight: w,
    });
  }
  return out;
}

export function blendedLaneTarget(
  samples: LookAheadSample[],
  lane: number
): { x: number; z: number; headingHint: number; weightSum: number } {
  let x = 0;
  let z = 0;
  let hx = 0;
  let hz = 0;
  let wSum = 0;
  for (const s of samples) {
    const right = new THREE.Vector3(-s.tangent.z, 0, s.tangent.x).normalize();
    const px = s.point.x + right.x * lane;
    const pz = s.point.z + right.z * lane;
    x += px * s.weight;
    z += pz * s.weight;
    hx += s.tangent.x * s.weight;
    hz += s.tangent.z * s.weight;
    wSum += s.weight;
  }
  if (wSum < 1e-6) wSum = 1;
  return {
    x: x / wSum,
    z: z / wSum,
    headingHint: Math.atan2(hx / wSum, hz / wSum),
    weightSum: wSum,
  };
}

const SOFT_INSET = 1.05;
const HARD_INSET = 0.25;

export function trackLateralLimits() {
  const half = TRACK_WIDTH / 2;
  return {
    soft: half - SOFT_INSET,
    hard: half - HARD_INSET,
  };
}

/** Gradual pull toward the racing line (not an instant snap). */
export function softPullTowardRacingLine(
  v: { x: number; z: number; speed: number; heading: number },
  track: TrackData,
  lane: number,
  blend: number
): void {
  const near = nearestTrackParam(v.x, v.z, track.samples, track.tangents);
  const p = track.samples[near.index]!;
  const tan = track.tangents[near.index]!.clone().normalize();
  const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
  const { soft } = trackLateralLimits();
  const clampedLat = Math.max(-soft, Math.min(soft, near.lateral));
  const tx = p.x + right.x * (lane + clampedLat - near.lateral);
  const tz = p.z + right.z * (lane + clampedLat - near.lateral);
  const t = Math.max(0, Math.min(1, blend));
  v.x += (tx - v.x) * t;
  v.z += (tz - v.z) * t;
  const trackYaw = Math.atan2(tan.x, tan.z);
  let delta = trackYaw - v.heading;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  v.heading += delta * t * 0.55;
  v.speed *= 1 - t * 0.08;
}