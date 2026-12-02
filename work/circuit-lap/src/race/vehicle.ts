import * as THREE from "three";
import { kartShadowMaterial } from "./visuals";

export interface VehicleConfig {
  color: number;
  emissive?: number;
  ai?: boolean;
  maxSpeed: number;
  accel: number;
}

export interface VehicleBody {
  group: THREE.Group;
  config: VehicleConfig;
  x: number;
  z: number;
  heading: number;
  speed: number;
  steer: number;
  curveT: number;
  lap: number;
  finished: boolean;
  lastT: number;
  offTrack: boolean;
}

function bodyMaterial(config: VehicleConfig): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: config.color,
    emissive: config.emissive ?? 0x000000,
    emissiveIntensity: config.emissive ? 0.25 : 0,
    roughness: 0.28,
    metalness: 0.55,
    envMapIntensity: 1.2,
  });
}

export function createVehicleMesh(config: VehicleConfig): THREE.Group {
  const g = new THREE.Group();
  const paint = bodyMaterial(config);

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.28, 2.45), paint);
  chassis.position.y = 0.5;
  chassis.castShadow = true;
  g.add(chassis);

  const cockpit = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 0.32, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x0d1219, roughness: 0.15, metalness: 0.75 })
  );
  cockpit.position.set(0, 0.72, -0.12);
  cockpit.castShadow = true;
  g.add(cockpit);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 0.55), paint);
  nose.position.set(0, 0.42, 1.35);
  nose.castShadow = true;
  g.add(nose);

  const wing = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.06, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.2, metalness: 0.8 })
  );
  wing.position.set(0, 0.82, -1.05);
  wing.castShadow = true;
  g.add(wing);

  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff2cc,
    emissiveIntensity: 0.9,
  });
  for (const sx of [-0.48, 0.48] as const) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.08), lampMat);
    lamp.position.set(sx, 0.46, 1.48);
    g.add(lamp);
  }

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.95 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xbbbbbb, metalness: 0.85, roughness: 0.25 });
  const wheelGeom = new THREE.CylinderGeometry(0.3, 0.3, 0.26, 16);
  const rimGeom = new THREE.CylinderGeometry(0.18, 0.18, 0.28, 12);
  const offsets: [number, number][] = [
    [-0.58, 0.78],
    [0.58, 0.78],
    [-0.58, -0.78],
    [0.58, -0.78],
  ];
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.15, 28), kartShadowMaterial());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  shadow.renderOrder = 1;
  g.add(shadow);

  for (const [wx, wz] of offsets) {
    const w = new THREE.Mesh(wheelGeom, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.3, wz);
    w.castShadow = true;
    g.add(w);
    const rim = new THREE.Mesh(rimGeom, rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.3, wz);
    g.add(rim);
  }
  return g;
}

export function spawnVehicle(config: VehicleConfig, x: number, z: number, heading: number): VehicleBody {
  const group = createVehicleMesh(config);
  const v: VehicleBody = {
    group,
    config,
    x,
    z,
    heading,
    speed: 0,
    steer: 0,
    curveT: 0,
    lap: 0,
    finished: false,
    lastT: 0,
    offTrack: false,
  };
  syncMesh(v);
  return v;
}

export function syncMesh(v: VehicleBody) {
  v.group.position.set(v.x, 0, v.z);
  v.group.rotation.y = v.heading;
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
  v.speed -= brake * cfg.accel * 1.4 * dt;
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
  syncMesh(v);
}

export function stepAiVehicle(
  v: VehicleBody,
  dt: number,
  targetX: number,
  targetZ: number,
  tangentHeading: number
) {
  if (v.finished) return;
  const dx = targetX - v.x;
  const dz = targetZ - v.z;
  let desired = Math.atan2(dx, dz);
  let delta = desired - v.heading;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, delta * 2.2));
  const throttle = v.offTrack ? 0.6 : 0.95;
  stepArcadeVehicle(v, dt, throttle, 0, steer, v.offTrack);
  const align = Math.cos(v.heading - tangentHeading);
  v.speed = Math.min(v.config.maxSpeed, v.speed + align * 0.02);
}