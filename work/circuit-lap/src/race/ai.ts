import * as THREE from "three";
import type { TrackData } from "./track";
import { nearestTrackParam } from "./track";
import { stepArcadeVehicle, type VehicleBody } from "./vehicle";
import { TRACK_WIDTH } from "./types";

const HALF = TRACK_WIDTH / 2;

function headingFromTangent(tan: THREE.Vector3): number {
  return Math.atan2(tan.x, tan.z);
}

export function stepAiOnTrack(v: VehicleBody, track: TrackData, dt: number, phaseActive: boolean): void {
  if (v.finished || !phaseActive) return;

  const near = nearestTrackParam(v.x, v.z, track.samples);
  const onTrack = Math.abs(near.lateral) <= HALF * 0.95;

  if (v.trackProgress === undefined || Number.isNaN(v.trackProgress)) v.trackProgress = near.t;
  let progress = v.trackProgress;

  if (onTrack) {
    const forward = Math.max(0.05, v.speed) / Math.max(1, track.totalLength);
    progress += dt * forward * 5.5;
    if (progress > 1) progress -= 1;
    if (progress - near.t > 0.35) progress = near.t;
    if (near.t - progress > 0.35) progress = near.t;
  } else {
    progress = near.t;
  }
  v.trackProgress = progress;

  const speedRatio = Math.min(1, Math.abs(v.speed) / v.config.maxSpeed);
  const look = 0.03 + speedRatio * 0.06;
  const targetT = (progress + look) % 1;
  const center = track.curve.getPointAt(targetT);
  const tan = track.curve.getTangentAt(targetT).normalize();
  const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
  const lane = v.laneOffset ?? 0;
  const targetX = center.x + right.x * lane;
  const targetZ = center.z + right.z * lane;

  let desired = Math.atan2(targetX - v.x, targetZ - v.z);
  let delta = desired - v.heading;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  let steer = Math.max(-1, Math.min(1, delta * 2.4));

  if (!onTrack) {
    const home = track.curve.getPointAt(near.t);
    const hx = home.x + right.x * lane;
    const hz = home.z + right.z * lane;
    desired = Math.atan2(hx - v.x, hz - v.z);
    delta = desired - v.heading;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    steer = Math.max(-1, Math.min(1, delta * 3.2));
  }

  const throttle = onTrack ? 0.88 + speedRatio * 0.08 : 0.45;
  const brake = !onTrack && Math.abs(near.lateral) > HALF + 4 ? 0.35 : 0;

  v.offTrack = !onTrack;
  stepArcadeVehicle(v, dt, throttle, brake, steer, v.offTrack, true);

  const tanH = headingFromTangent(tan);
  const align = Math.cos(v.heading - tanH);
  if (onTrack && align > 0.2) {
    v.speed = Math.min(v.config.maxSpeed, v.speed + align * 0.018);
  }
  if (!onTrack) {
    v.speed = Math.min(v.speed, v.config.maxSpeed * 0.55);
  }
}