import * as THREE from "three";
import type { TrackData } from "./track";
import type { VehicleBody } from "./vehicle";
import { forwardDeltaS, maxCurvatureAhead, sampleAtS, wrapSplineS } from "./raceSpline";
import { TRACK_WIDTH } from "./types";

export type AiBehavior = "racing" | "braking" | "overtaking" | "avoiding" | "recovering";

export type AiDebugInfo = {
  behavior: AiBehavior;
  targetS: number;
  targetX: number;
  targetZ: number;
  targetSpeed: number;
};

const _right = new THREE.Vector3();
const CAR_HALF = 1.05;
const LANE_MAX = TRACK_WIDTH / 2 - CAR_HALF - 0.15;
const MIN_CRUISE = 9;
const MIN_S_RATE = 4.5;
const COAST_FULL_SPEED_SEC = 8;
const COAST_MIN_SPEED = 6;
const COAST_TAIL_SEC = 18;
const COAST_TAIL_MIN_SPEED = 2.2;

function cornerSpeedLimit(maxSpeed: number, grip: number, curvature: number): number {
  if (curvature < 1e-5) return maxSpeed;
  return Math.min(maxSpeed, Math.sqrt(Math.max(0.5, grip) / curvature));
}

/** World pose from arc length + lateral lane (contact can adjust aiLateral). */
export function syncAiWorldFromSpline(v: VehicleBody, track: TrackData): void {
  const L = track.totalLength;
  const s = wrapSplineS(v.aiDriveS, L);
  const sample = sampleAtS(track, s);
  const tangent = sample.tangent;
  v.heading = Math.atan2(tangent.x, tangent.z);
  _right.set(-tangent.z, 0, tangent.x).normalize();
  v.x = sample.point.x + _right.x * v.aiLateral;
  v.z = sample.point.z + _right.z * v.aiLateral;
}

/** Pull world-space push from contact into persistent lateral offset. */
export function absorbAiLateralFromWorld(v: VehicleBody, track: TrackData): void {
  const L = track.totalLength;
  const s = wrapSplineS(v.aiDriveS, L);
  const sample = sampleAtS(track, s);
  _right.set(-sample.tangent.z, 0, sample.tangent.x).normalize();
  const dx = v.x - sample.point.x;
  const dz = v.z - sample.point.z;
  const lat = dx * _right.x + dz * _right.z;
  const blend = v.raceProgress.finished ? 0.85 : 0.72;
  v.aiLateral += (lat - v.aiLateral) * blend;
  syncAiWorldFromSpline(v, track);
}

/** After the race ends, coast forward along the spline and bleed speed — stay in lane. */
export function stepAiSplineCoast(
  v: VehicleBody,
  track: TrackData,
  dt: number,
  debug?: AiDebugInfo
): void {
  const L = track.totalLength;
  v.aiCoastTimer = (v.aiCoastTimer ?? 0) + dt;

  let floorSpeed = 0;
  if (v.aiCoastTimer < COAST_FULL_SPEED_SEC) {
    floorSpeed = COAST_MIN_SPEED;
  } else if (v.aiCoastTimer < COAST_TAIL_SEC) {
    const t = (v.aiCoastTimer - COAST_FULL_SPEED_SEC) / (COAST_TAIL_SEC - COAST_FULL_SPEED_SEC);
    floorSpeed = COAST_MIN_SPEED + (COAST_TAIL_MIN_SPEED - COAST_MIN_SPEED) * t;
  } else {
    floorSpeed = COAST_TAIL_MIN_SPEED;
  }

  const decel = v.config.accel * 0.22;
  if (v.speed < floorSpeed) {
    v.speed += v.config.accel * dt * 0.5;
  }
  v.speed = Math.max(floorSpeed, v.speed - decel * dt);
  v.speed = Math.min(v.config.maxSpeed * 0.7, v.speed);

  const s = wrapSplineS(v.aiDriveS + v.speed * dt, L);
  v.aiDriveS = s;
  syncAiWorldFromSpline(v, track);
  v.steer = 0;
  v.aiLastS = s;

  if (debug) {
    debug.behavior = "braking";
    debug.targetS = s;
    debug.targetX = v.x;
    debug.targetZ = v.z;
    debug.targetSpeed = floorSpeed;
  }
}

export function stepAiSplineDriver(
  v: VehicleBody,
  track: TrackData,
  dt: number,
  rivals: VehicleBody[],
  player: VehicleBody | null,
  debug?: AiDebugInfo
): void {
  if (v.finished || v.raceProgress.finished) {
    stepAiSplineCoast(v, track, dt, debug);
    return;
  }

  const cfg = v.config;
  const grip = cfg.cornerGrip ?? 10.5;
  const aggression = cfg.aggression ?? 0.85;
  const brakeMul = cfg.brakeMul ?? 1;
  const L = track.totalLength;

  let behavior: AiBehavior = "racing";
  let s = wrapSplineS(v.aiDriveS, L);
  let targetLane = (v.laneOffset ?? 0) + (cfg.preferredLine ?? 0) * 0.2;

  for (const other of rivals) {
    if (other === v) continue;
    const gap = forwardDeltaS(s, other.aiDriveS, L);
    if (gap <= 0 || gap > 16) continue;
    if (gap < 11) {
      const lat = v.aiLateral - other.aiLateral;
      if (gap < 7) behavior = "avoiding";
      targetLane += lat > 0 ? -0.9 : 0.9;
    } else if (gap < 14) {
      behavior = "overtaking";
      targetLane += targetLane >= 0 ? 0.55 : -0.55;
    }
  }

  if (player) {
    const dist = Math.hypot(player.x - v.x, player.z - v.z);
    if (dist < 5) {
      behavior = "avoiding";
      const pgap = forwardDeltaS(s, player.config.ai ? player.aiDriveS : player.raceProgress.splineS, L);
      if (pgap > 0 && pgap < 8) targetLane += v.aiLateral > 0 ? -1 : 1;
      if (dist < 3.2) v.speed *= 0.88;
    }
  }

  targetLane = Math.max(-LANE_MAX, Math.min(LANE_MAX, targetLane));
  v.aiLateral += (targetLane - v.aiLateral) * Math.min(1, dt * 3.5);

  const lookM = 18 + v.speed * 0.35;
  const k = maxCurvatureAhead(track, s, lookM, 6);
  let desiredSpeed = Math.min(cfg.maxSpeed * aggression, cornerSpeedLimit(cfg.maxSpeed, grip, k));
  desiredSpeed = Math.max(MIN_CRUISE, desiredSpeed);

  v.aiLaunchTimer += dt;
  const slot = v.gridSlotIndex;
  const launchGate = Math.min(1, Math.max(0, (v.aiLaunchTimer - slot * 0.4) / 1.4));

  const accel = cfg.accel;
  if (v.speed < desiredSpeed - 0.4) {
    v.speed += accel * dt * 1.05;
  } else if (v.speed > desiredSpeed + 1.2) {
    behavior = "braking";
    v.speed -= accel * brakeMul * 1.2 * dt;
  }
  v.speed = Math.max(0, Math.min(cfg.maxSpeed, v.speed));

  const roll = Math.max(v.speed, MIN_S_RATE) * Math.max(0.12, launchGate);
  s = wrapSplineS(s + roll * dt, L);
  v.aiDriveS = s;

  const sample = sampleAtS(track, s);
  const tangent = sample.tangent;
  const trackYaw = Math.atan2(tangent.x, tangent.z);
  _right.set(-tangent.z, 0, tangent.x).normalize();
  const bodyX = sample.point.x + _right.x * v.aiLateral;
  const bodyZ = sample.point.z + _right.z * v.aiLateral;

  if (debug) {
    const ahead = sampleAtS(track, wrapSplineS(s + lookM, L));
    debug.behavior = behavior;
    debug.targetS = s + lookM;
    debug.targetX = ahead.point.x;
    debug.targetZ = ahead.point.z;
    debug.targetSpeed = desiredSpeed;
  }

  v.steer = 0;
  v.heading = trackYaw;
  v.x = bodyX;
  v.z = bodyZ;
  v.offTrack = false;
  v.aiBehavior = behavior;
  v.aiStrandedSec = 0;
  v.aiProgressStall = 0;
  v.aiLastS = s;
}