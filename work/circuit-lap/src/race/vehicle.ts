import * as THREE from "three";
import { buildRealisticCar, type CarBlueprint } from "./carMesh";

export interface VehicleConfig {
  color: number;
  emissive?: number;
  ai?: boolean;
  maxSpeed: number;
  accel: number;
  /** AI: brake force multiplier (higher = earlier braking). */
  brakeMul?: number;
  /** AI: lateral grip budget for corner speed (m/s² scale). */
  cornerGrip?: number;
  /** AI: steering response toward the racing line. */
  steerGain?: number;
  /** AI: 0–1 throttle tendency on straights. */
  aggression?: number;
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
  lap: number;
  finished: boolean;
  lastT: number;
  /** False until the first start-line pass (grid is behind SF on a closed loop). */
  lapTimingArmed: boolean;
  /** Blocks repeat SF triggers until the car is mid-track. */
  lapSfLocked: boolean;
  /** Forward meters since last valid SF event (this lap attempt). */
  lapMeters: number;
  offTrack: boolean;
  /** Seconds continuously outside the soft racing corridor (AI recovery). */
  aiStrandedSec: number;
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
    lap: 0,
    finished: false,
    lastT: 0,
    lapTimingArmed: false,
    lapSfLocked: false,
    lapMeters: 0,
    offTrack: false,
    aiStrandedSec: 0,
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
  v.speed -= brake * cfg.accel * 1.4 * (cfg.brakeMul ?? 1) * dt;
  let friction = offTrack ? OFF_TRACK_FRICTION : TRACK_FRICTION;
  if (brake > 0.1) friction = BRAKE_FRICTION;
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