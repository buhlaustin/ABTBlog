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
  trackProgress?: number;
  laneOffset?: number;
  lap: number;
  finished: boolean;
  lastT: number;
  offTrack: boolean;
}

function paintMat(config: VehicleConfig): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: config.color,
    emissive: config.emissive ?? 0x000000,
    emissiveIntensity: config.emissive ? 0.12 : 0,
    roughness: 0.12,
    metalness: 0.78,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 2.2,
  });
}

export function createVehicleMesh(config: VehicleConfig): THREE.Group {
  const g = new THREE.Group();
  const paint = paintMat(config);
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c1016, roughness: 0.15, metalness: 0.75 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x1a2530,
    roughness: 0.05,
    metalness: 0.9,
    transparent: true,
    opacity: 0.88,
  });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.34, 4.05), paint);
  lower.position.set(0, 0.46, -0.12);
  lower.castShadow = true;
  g.add(lower);

  const haunchL = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), paint);
  haunchL.scale.set(0.95, 0.55, 1.15);
  haunchL.position.set(-0.78, 0.48, -0.95);
  const haunchR = haunchL.clone();
  haunchR.position.x = 0.78;
  g.add(haunchL, haunchR);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.38, 0.92), glass);
  cabin.position.set(0, 0.86, -1.05);
  cabin.castShadow = true;
  g.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 0.78), paint);
  roof.position.set(0, 1.1, -1.08);
  g.add(roof);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.24, 1.35), paint);
  nose.position.set(0, 0.42, 1.72);
  nose.castShadow = true;
  g.add(nose);

  const brow = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 0.55), paint);
  brow.position.set(0, 0.58, 1.95);
  g.add(brow);

  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.06, 0.38), dark);
  splitter.position.set(0, 0.3, 2.28);
  g.add(splitter);

  const exhaustL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.22, 8), dark);
  exhaustL.rotation.x = Math.PI / 2;
  exhaustL.position.set(-0.38, 0.4, -1.95);
  const exhaustR = exhaustL.clone();
  exhaustR.position.x = 0.38;
  g.add(exhaustL, exhaustR);

  const skirtL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 2.6), dark);
  skirtL.position.set(-0.86, 0.38, 0.1);
  const skirtR = skirtL.clone();
  skirtR.position.x = 0.86;
  g.add(skirtL, skirtR);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.05, 0.42), dark);
  wing.position.set(0, 1.02, -1.75);
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, 0.06), dark);
  pillarL.position.set(-0.55, 0.82, -1.55);
  const pillarR = pillarL.clone();
  pillarR.position.x = 0.55;
  g.add(wing, pillarL, pillarR);

  const tail = new THREE.MeshStandardMaterial({
    color: 0xff2233,
    emissive: 0xff0022,
    emissiveIntensity: 0.95,
    roughness: 0.25,
  });
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), tail);
  tailL.position.set(-0.52, 0.58, -1.82);
  const tailR = tailL.clone();
  tailR.position.x = 0.52;
  g.add(tailL, tailR);

  const lamp = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff0cc,
    emissiveIntensity: 0.85,
  });
  for (const sx of [-0.58, 0.58] as const) {
    const lp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.08), lamp);
    lp.position.set(sx, 0.48, 2.18);
    g.add(lp);
  }

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.25, 28), kartShadowMaterial());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  shadow.renderOrder = 1;
  g.add(shadow);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.95 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.9, roughness: 0.2 });
  const wheelGeom = new THREE.CylinderGeometry(0.32, 0.32, 0.28, 18);
  const rimGeom = new THREE.CylinderGeometry(0.19, 0.19, 0.3, 14);
  const offsets: [number, number][] = [
    [-0.72, 1.05],
    [0.72, 1.05],
    [-0.72, -1.05],
    [0.72, -1.05],
  ];
  for (const [wx, wz] of offsets) {
    const w = new THREE.Mesh(wheelGeom, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.32, wz);
    w.castShadow = true;
    g.add(w);
    const rim = new THREE.Mesh(rimGeom, rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, 0.32, wz);
    g.add(rim);
  }
  return g;
}

export function spawnVehicle(
  config: VehicleConfig,
  x: number,
  z: number,
  heading: number,
  laneOffset = 0
): VehicleBody {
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
    trackProgress: 0,
    laneOffset,
    lap: 0,
    finished: false,
    lastT: 0,
    offTrack: false,
  };
  syncMesh(v, 0);
  return v;
}

export function syncMesh(v: VehicleBody, groundY = 0) {
  v.group.position.set(v.x, groundY, v.z);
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
}