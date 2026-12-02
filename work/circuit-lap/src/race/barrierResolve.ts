import * as THREE from "three";
import type { TrackData } from "./track";
import { nearestTrackParam } from "./track";
import { TRACK_WIDTH } from "./types";

const CAR_HALF = 1.05;

export type BarrierHit = { pushed: boolean; lateral: number };

/** Soft barrier response — slide along wall, shed speed (no bounce). */
export function resolveTrackBarrier(
  v: { x: number; z: number; speed: number; heading: number },
  track: TrackData
): BarrierHit {
  const near = nearestTrackParam(v.x, v.z, track.samples, track.tangents);
  const tan = track.tangents[near.index]!.clone().normalize();
  const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
  const half = TRACK_WIDTH / 2 - CAR_HALF;
  const lat = near.lateral;
  if (Math.abs(lat) <= half) return { pushed: false, lateral: lat };

  const sign = Math.sign(lat);
  const p = track.samples[near.index]!;
  const clamped = sign * half;
  const tx = p.x + right.x * clamped;
  const tz = p.z + right.z * clamped;

  const push = Math.min(0.85, 0.35 + Math.abs(lat - clamped) * 0.12);
  v.x += (tx - v.x) * push;
  v.z += (tz - v.z) * push;

  const trackYaw = Math.atan2(tan.x, tan.z);
  let delta = trackYaw - v.heading;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  v.heading += delta * 0.12;

  const intoWall = Math.sin(v.heading) * right.x + Math.cos(v.heading) * right.z;
  if (intoWall * sign > 0.15) v.speed *= 0.72;
  else v.speed *= 0.92;

  v.speed = Math.max(0, v.speed);
  return { pushed: true, lateral: lat };
}