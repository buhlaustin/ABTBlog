import * as THREE from "three";
import type { TrackData } from "./track";
import { nearestTrackParam } from "./track";
import { confineVehicleToTrack } from "./trackCorridor";
import { stepArcadeVehicle, type VehicleBody } from "./vehicle";
import {
  blendedLaneTarget,
  buildLookAheadSamples,
  cornerTargetSpeed,
  maxCurvatureAhead,
  softPullTowardRacingLine,
  trackLateralLimits,
} from "./aiTrack";

function steerTowardHeading(v: VehicleBody, targetHeading: number, gain: number): number {
  let delta = targetHeading - v.heading;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return Math.max(-1, Math.min(1, delta * gain));
}

export function stepAiOnTrack(v: VehicleBody, track: TrackData, dt: number, phaseActive: boolean): void {
  if (v.finished || !phaseActive) return;

  const cfg = v.config;
  const steerGain = cfg.steerGain ?? 2.7;
  const cornerGrip = cfg.cornerGrip ?? 10.5;
  const aggression = cfg.aggression ?? 0.85;
  const limits = trackLateralLimits();

  const near = nearestTrackParam(v.x, v.z, track.samples, track.tangents);
  const onTrack = Math.abs(near.lateral) <= limits.soft;
  const lane = v.laneOffset ?? 0;
  const laneErr = near.lateral - lane;

  if (v.trackProgress === undefined || Number.isNaN(v.trackProgress)) v.trackProgress = near.t;
  let progress = v.trackProgress;

  if (onTrack) {
    const forward = Math.max(0.05, v.speed) / Math.max(1, track.totalLength);
    progress += dt * forward * 4.2;
    if (progress > 1) progress -= 1;
    if (progress - near.t > 0.22) progress = near.t;
    if (near.t - progress > 0.22) progress = near.t;
  } else {
    progress = near.t;
  }
  v.trackProgress = progress;

  const speedRatio = Math.min(1, Math.abs(v.speed) / cfg.maxSpeed);
  const lookAhead = buildLookAheadSamples(track, progress, speedRatio);
  const blend = blendedLaneTarget(lookAhead, lane);

  const posSteer = steerTowardHeading(v, Math.atan2(blend.x - v.x, blend.z - v.z), steerGain);
  const hintSteer = steerTowardHeading(v, blend.headingHint, steerGain * 0.9);
  let steer = Math.max(-1, Math.min(1, posSteer * 0.58 + hintSteer * 0.42));
  steer = Math.max(-1, Math.min(1, steer + laneErr * 0.12));

  const curvature = maxCurvatureAhead(track, progress, 0.03 + speedRatio * 0.09, 6);
  const targetSpeed = cornerTargetSpeed(cfg.maxSpeed, cornerGrip, curvature);

  let throttle = aggression * (0.45 + speedRatio * 0.35);
  let brake = 0;

  if (!onTrack) {
    v.aiStrandedSec += dt;
    const homeTan = track.tangents[near.index]!;
    const right = new THREE.Vector3(-homeTan.z, 0, homeTan.x).normalize();
    const home = track.curve.getPointAt(near.t);
    const hx = home.x + right.x * lane;
    const hz = home.z + right.z * lane;
    const homeSteer = steerTowardHeading(v, Math.atan2(hx - v.x, hz - v.z), steerGain * 1.35);
    steer = Math.max(-1, Math.min(1, homeSteer + laneErr * 0.2));
    throttle = Math.min(throttle, 0.35);
    brake = Math.max(brake, 0.35);
  } else {
    v.aiStrandedSec = Math.max(0, v.aiStrandedSec - dt * 2.5);
  }

  const overTarget = v.speed - targetSpeed;
  if (overTarget > 1.2) {
    const urgency = Math.min(1, overTarget / (cfg.maxSpeed * 0.35));
    brake = Math.max(brake, 0.25 + urgency * 0.72);
    throttle *= 1 - urgency * 0.85;
  } else if (onTrack && overTarget < -2 && Math.abs(laneErr) < 2) {
    throttle = Math.min(1, throttle + 0.22);
  }

  if (Math.abs(laneErr) > 2.8) {
    throttle *= 0.55;
    brake = Math.max(brake, 0.2);
  }

  v.offTrack = !onTrack;
  stepArcadeVehicle(v, dt, throttle, brake, steer, v.offTrack, true);

  const latAbs = Math.abs(near.lateral);
  if (v.aiStrandedSec > 0.85 && latAbs > limits.soft) {
    const pull = Math.min(0.38, 0.08 + v.aiStrandedSec * 0.1);
    softPullTowardRacingLine(v, track, lane, pull * dt * 8);
  }

  if (latAbs > limits.hard + 0.6 || v.aiStrandedSec > 4.5) {
    confineVehicleToTrack(v, track);
    v.aiStrandedSec = 0;
  }

  const tan = track.tangents[near.index]!;
  const align = Math.cos(v.heading - Math.atan2(tan.x, tan.z));
  if (onTrack && align > 0.35 && Math.abs(laneErr) < 1.2 && v.speed < targetSpeed * 0.98) {
    v.speed = Math.min(cfg.maxSpeed, v.speed + align * cfg.accel * 0.01 * aggression * dt);
  }
}