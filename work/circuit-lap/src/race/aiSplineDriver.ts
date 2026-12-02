import * as THREE from "three";
import type { TrackData } from "./track";
import { resolveTrackBarrier } from "./barrierResolve";
import { confineVehicleToTrack } from "./trackCorridor";
import type { VehicleBody } from "./vehicle";
import { forwardDeltaS, maxCurvatureAhead, projectOnSpline, sampleAtS, wrapSplineS } from "./raceSpline";
import { trackLateralLimits } from "./aiTrack";

export type AiBehavior =
  | "racing"
  | "braking"
  | "overtaking"
  | "avoiding"
  | "recovering";

export type AiDebugInfo = {
  behavior: AiBehavior;
  targetS: number;
  targetX: number;
  targetZ: number;
  targetSpeed: number;
};

const _right = new THREE.Vector3();

function steerToward(v: VehicleBody, yaw: number, gain: number): number {
  let d = yaw - v.heading;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.max(-1, Math.min(1, d * gain));
}

function cornerSpeedLimit(maxSpeed: number, grip: number, curvature: number): number {
  if (curvature < 1e-5) return maxSpeed;
  return Math.min(maxSpeed, Math.sqrt(Math.max(0.5, grip) / curvature));
}

function aheadOnSpline(fromS: number, otherS: number, totalLength: number): number {
  const d = forwardDeltaS(fromS, otherS, totalLength);
  return d > 0 ? d : d + totalLength;
}

export function stepAiSplineDriver(
  v: VehicleBody,
  track: TrackData,
  dt: number,
  rivals: VehicleBody[],
  debug?: AiDebugInfo
): void {
  if (v.finished || v.raceProgress.finished) return;

  const cfg = v.config;
  const grip = cfg.cornerGrip ?? 10.5;
  const steerGain = cfg.steerGain ?? 2.7;
  const aggression = cfg.aggression ?? 0.85;
  const brakeMul = cfg.brakeMul ?? 1;
  const reaction = cfg.reactionTime ?? 0.35;
  const limits = trackLateralLimits();

  const progS = v.raceProgress.splineS;
  const proj = projectOnSpline(track, v.x, v.z);
  const forward =
    Math.sin(v.heading) * v.speed * proj.tangent.x + Math.cos(v.heading) * v.speed * proj.tangent.z;

  let behavior: AiBehavior = "racing";
  let lane = (v.laneOffset ?? 0) + (cfg.preferredLine ?? 0) * 0.35;

  let nearestAhead: VehicleBody | null = null;
  let nearestGap = Infinity;
  for (const other of rivals) {
    if (other === v) continue;
    const gap = aheadOnSpline(progS, other.raceProgress.splineS, track.totalLength);
    if (gap > 0 && gap < 14) {
      const olat = projectOnSpline(track, other.x, other.z).lateral;
      if (Math.abs(olat - proj.lateral) < 2.4 && gap < nearestGap) {
        nearestGap = gap;
        nearestAhead = other;
      }
    }
  }

  if (nearestAhead && nearestGap < 6) {
    behavior = "avoiding";
    lane += proj.lateral > olat(nearestAhead, track) ? -1.1 : 1.1;
  } else if (nearestAhead && nearestGap < 11 && v.speed > 12) {
    behavior = "overtaking";
    lane += lane >= 0 ? 1.2 : -1.2;
  }
  lane = Math.max(-2.6, Math.min(2.6, lane));

  const speedRatio = Math.min(1, Math.max(0, v.speed) / cfg.maxSpeed);
  const lookM = 8 + speedRatio * 24;
  const targetS = wrapSplineS(progS + lookM, track.totalLength);
  const sample = sampleAtS(track, targetS);
  _right.set(-sample.tangent.z, 0, sample.tangent.x).normalize();
  const targetX = sample.point.x + _right.x * lane;
  const targetZ = sample.point.z + _right.z * lane;

  const k = maxCurvatureAhead(track, progS, lookM * 0.85, 6);
  const targetSpeed = cornerSpeedLimit(cfg.maxSpeed, grip, k);
  if (debug) {
    debug.behavior = behavior;
    debug.targetS = targetS;
    debug.targetX = targetX;
    debug.targetZ = targetZ;
    debug.targetSpeed = targetSpeed;
  }

  const hintYaw = Math.atan2(sample.tangent.x, sample.tangent.z);
  const posYaw = Math.atan2(targetX - v.x, targetZ - v.z);
  let steer = steerToward(v, posYaw, steerGain) * 0.55 + steerToward(v, hintYaw, steerGain) * 0.45;
  steer = Math.max(-1, Math.min(1, steer - (proj.lateral - lane) * 0.1));

  let throttle = aggression * (0.5 + speedRatio * 0.35);
  let brake = 0;

  const over = v.speed - targetSpeed;
  if (over > 1.5) {
    behavior = "braking";
    const urgency = Math.min(1, over / (cfg.maxSpeed * 0.35));
    brake = (0.28 + urgency * 0.75) * brakeMul;
    throttle *= 1 - urgency;
  }

  v.aiProgressStall += forward < 1.2 ? dt : -dt * 2;
  v.aiProgressStall = Math.max(0, v.aiProgressStall);

  if (Math.abs(proj.lateral) > limits.soft) {
    v.aiStrandedSec += dt;
    throttle = Math.min(throttle, 0.4);
    brake = Math.max(brake, 0.25);
  } else {
    v.aiStrandedSec = Math.max(0, v.aiStrandedSec - dt * 2);
  }

  if (v.aiProgressStall > 2.2 + reaction || v.aiStrandedSec > 3) {
    behavior = "recovering";
    const rescue = sampleAtS(track, wrapSplineS(progS + 20, track.totalLength));
    _right.set(-rescue.tangent.z, 0, rescue.tangent.x).normalize();
    const rx = rescue.point.x + _right.x * (v.laneOffset ?? 0);
    const rz = rescue.point.z + _right.z * (v.laneOffset ?? 0);
    steer = steerToward(v, Math.atan2(rx - v.x, rz - v.z), steerGain * 1.35);
    throttle = Math.min(throttle, 0.45);
    brake = Math.max(brake, 0.2);
    if (v.aiStrandedSec > 1.5) {
      const pull = Math.min(0.22, dt * 2);
      v.x += (rx - v.x) * pull;
      v.z += (rz - v.z) * pull;
    }
  }

  v.aiBehavior = behavior;

  const align = Math.sin(v.heading) * proj.tangent.x + Math.cos(v.heading) * proj.tangent.z;
  if (align < 0.2 && v.speed > 2) {
    v.speed *= 0.9;
    brake = Math.max(brake, 0.4);
  }

  throttle = Math.max(0, throttle);
  integrateAiVehicle(v, dt, throttle, brake, steer, Math.abs(proj.lateral) > limits.soft);

  resolveTrackBarrier(v, track);

  if (Math.abs(proj.lateral) > limits.hard + 1.2 || v.aiStrandedSec > 6) {
    confineVehicleToTrack(v, track);
    v.speed = Math.min(v.speed, cfg.maxSpeed * 0.55);
    v.aiStrandedSec = 0;
    v.aiProgressStall = 0;
  }
}

function olat(other: VehicleBody, track: TrackData): number {
  return projectOnSpline(track, other.x, other.z).lateral;
}

function integrateAiVehicle(
  v: VehicleBody,
  dt: number,
  throttle: number,
  brake: number,
  steer: number,
  offTrack: boolean
) {
  const cfg = v.config;
  const prevSteer = v.steer;
  const smoothed = prevSteer + Math.max(-3.5 * dt, Math.min(3.5 * dt, steer - prevSteer));
  v.steer = smoothed;
  const speedRatio = Math.min(1, v.speed / cfg.maxSpeed);
  const turn = smoothed * 2.35 * (0.4 + 0.6 * speedRatio);
  v.heading -= turn * dt;
  v.speed += throttle * cfg.accel * dt;
  v.speed -= brake * cfg.accel * 1.45 * (cfg.brakeMul ?? 1) * dt;
  const friction = offTrack ? 0.93 : brake > 0.15 ? 0.9 : 0.986;
  v.speed *= friction ** (dt * 60);
  v.speed = Math.max(0, Math.min(cfg.maxSpeed, v.speed));
  v.x += Math.sin(v.heading) * v.speed * dt;
  v.z += Math.cos(v.heading) * v.speed * dt;
  v.offTrack = offTrack;
}