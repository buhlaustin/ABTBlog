import * as THREE from "three";
import { createRaceProgress, type RaceProgressState } from "./checkpoints";
import { buildRealisticCar, type CarBlueprint } from "./carMesh";
import type { AiBehavior } from "./aiSplineDriver";

export interface VehicleConfig {
  color: number;
  emissive?: number;
  ai?: boolean;
  maxSpeed: number;
  accel: number;
  brakeMul?: number;
  cornerGrip?: number;
  steerGain?: number;
  aggression?: number;
  reactionTime?: number;
  /** Lateral racing line bias (-1 in, 0 center, 1 out). */
  preferredLine?: number;
  blueprint?: CarBlueprint;
  useHeroGlb?: boolean;
}

export interface VehicleBody {
  group: THREE.Group;
  config: VehicleConfig;
  wheelSpinners: THREE.Object3D[];
  x: number;
  z: number;
  heading: number;
  speed: number;
  steer: number;
  curveT: number;
  trackProgress?: number;
  laneOffset?: number;
  raceProgress: RaceProgressState;
  /** @deprecated use raceProgress.completedLaps */
  lap: number;
  finished: boolean;
  /** Lower value = finished earlier (standings among done cars). */
  finishOrder?: number;
  /** Seconds since race classification (coast-out curve). */
  aiCoastTimer?: number;
  /** Time spent queued behind a slower leader (overtake trigger). */
  aiBlockedSec?: number;
  offTrack: boolean;
  aiStrandedSec: number;
  aiProgressStall: number;
  aiBehavior: AiBehavior;
  /** AI-only arc-length progress along centerline (forward). */
  aiDriveS: number;
  aiLateral: number;
  aiLastS: number;
  aiStuckSec: number;
  gridSlotIndex: number;
  aiLaunchTimer: number;
}

export function createVehicleMesh(config: VehicleConfig): THREE.Group {
  return buildRealisticCar(config).group;
}

export function spawnVehicle(
  config: VehicleConfig,
  x: number,
  z: number,
  heading: number,
  laneOffset = 0
): VehicleBody {
  const visual = buildRealisticCar(config);
  const v: VehicleBody = {
    group: visual.group,
    config,
    wheelSpinners: visual.wheelSpinners,
    x,
    z,
    heading,
    speed: 0,
    steer: 0,
    curveT: 0,
    trackProgress: 0,
    laneOffset,
    raceProgress: createRaceProgress(0),
    lap: 0,
    finished: false,
    offTrack: false,
    aiStrandedSec: 0,
    aiProgressStall: 0,
    aiBehavior: "racing",
    aiDriveS: 0,
    aiLateral: laneOffset,
    aiLastS: 0,
    aiStuckSec: 0,
    gridSlotIndex: 0,
    aiLaunchTimer: 0,
  };
  syncMesh(v, 0);
  return v;
}

export function syncMesh(v: VehicleBody, groundY = 0, dt = 0) {
  v.group.position.set(v.x, groundY, v.z);
  v.group.rotation.y = v.heading;
  if (dt > 0 && v.wheelSpinners.length > 0) {
    const roll = v.speed * dt * 3.1;
    for (const spin of v.wheelSpinners) {
      spin.rotation.y += roll;
    }
  }
}

const OFF_TRACK_FRICTION = 0.92;
const TRACK_FRICTION = 0.985;
const BRAKE_FRICTION = 0.9;
const TURN_BASE = 2.4;

export function stepArcadeVehicle(
  v: VehicleBody,
  dt: number,
  throttle: number,
  brake: number,
  steer: number,
  offTrack: boolean,
  integrateTranslation = true
) {
  if (v.finished) return;
  const cfg = v.config;
  const speedRatio = Math.min(1, Math.abs(v.speed) / cfg.maxSpeed);
  const turn = steer * TURN_BASE * (0.35 + 0.65 * speedRatio);
  v.heading -= turn * dt;
  v.speed += throttle * cfg.accel * dt;
  if (brake > 0.12 && throttle < 0.05 && v.speed <= 0.5) {
    v.speed -= brake * cfg.accel * 0.45 * (cfg.brakeMul ?? 1) * dt;
  } else {
    v.speed -= brake * cfg.accel * 1.4 * (cfg.brakeMul ?? 1) * dt;
  }
  let friction = offTrack ? OFF_TRACK_FRICTION : TRACK_FRICTION;
  if (brake > 0.1 && v.speed > 0.5) friction = BRAKE_FRICTION;
  v.speed *= friction ** (dt * 60);
  v.speed = Math.max(-cfg.maxSpeed * 0.35, Math.min(cfg.maxSpeed, v.speed));

  v.offTrack = offTrack;
  if (integrateTranslation) {
    const forwardX = Math.sin(v.heading);
    const forwardZ = Math.cos(v.heading);
    v.x += forwardX * v.speed * dt;
    v.z += forwardZ * v.speed * dt;
  }
}