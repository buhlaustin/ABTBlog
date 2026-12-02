import * as THREE from "three";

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

export function createVehicleMesh(config: VehicleConfig): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 0.45, 2.2),
    new THREE.MeshStandardMaterial({
      color: config.color,
      emissive: config.emissive ?? 0x000000,
      emissiveIntensity: config.emissive ? 0.35 : 0,
      roughness: 0.35,
      metalness: 0.4,
    })
  );
  body.position.y = 0.55;
  body.castShadow = true;
  g.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.35, 1),
    new THREE.MeshStandardMaterial({ color: 0x111822, roughness: 0.2, metalness: 0.6 })
  );
  cabin.position.set(0, 0.85, -0.15);
  cabin.castShadow = true;
  g.add(cabin);

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
  const wheelGeom = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 12);
  const offsets: [number, number][] = [
    [-0.55, 0.75],
    [0.55, 0.75],
    [-0.55, -0.75],
    [0.55, -0.75],
  ];
  for (const [wx, wz] of offsets) {
    const w = new THREE.Mesh(wheelGeom, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.28, wz);
    w.castShadow = true;
    g.add(w);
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