import * as THREE from "three";
import type { TrackData } from "./track";
import { nearestTrackParam } from "./track";
import { TRACK_WIDTH } from "./types";

/** Keep arcade AI (no Rapier body) inside the visible road. */
export function confineVehicleToTrack(
  v: { x: number; z: number; speed: number; heading: number },
  track: TrackData,
  inset = 1.05
): boolean {
  const near = nearestTrackParam(v.x, v.z, track.samples, track.tangents);
  const half = TRACK_WIDTH / 2 - inset;
  const lat = near.lateral;
  if (Math.abs(lat) <= half) return false;

  const p = track.samples[near.index]!;
  const tan = track.tangents[near.index]!.clone().normalize();
  const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
  const clamped = Math.sign(lat) * half;
  v.x = p.x + right.x * clamped;
  v.z = p.z + right.z * clamped;
  v.speed *= 0.68;

  const trackYaw = Math.atan2(tan.x, tan.z);
  let delta = trackYaw - v.heading;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  v.heading += delta * 0.4;
  return true;
}