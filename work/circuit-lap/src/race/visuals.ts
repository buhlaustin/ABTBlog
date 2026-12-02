import * as THREE from "three";
import type { CatmullRomCurve3 } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { isOutsideTrack } from "./trackBounds";
import { TRACK_WIDTH } from "./types";

function hash(n: number): number {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export function makeAsphaltTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#23262c";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 12000; i++) {
    const n = hash(i * 1.7);
    const g = 28 + Math.floor(n * 28);
    ctx.fillStyle = `rgba(${g},${g},${g + 4},${0.04 + n * 0.12})`;
    const s = 1 + n * 2.5;
    ctx.fillRect(n * size, hash(i * 2.3) * size, s, s);
  }
  for (let y = 0; y < size; y += 32) {
    ctx.strokeStyle = "rgba(255,255,255,0.02)";
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 3);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeGrassTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#2f5c3e";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const n = hash(i * 3.1);
    const g = 60 + Math.floor(n * 70);
    const b = 40 + Math.floor(n * 30);
    ctx.fillStyle = `rgba(${g - 30},${g},${b},${0.05 + n * 0.2})`;
    ctx.fillRect(n * size, hash(i * 5.7) * size, 2 + n * 4, 1 + n * 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.anisotropy = Math.min(6, renderer.capabilities.getMaxAnisotropy());
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeCheckerTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 4;
  const ctx = canvas.getContext("2d")!;
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 2; y++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#f5f5f5" : "#1a1a1a";
      ctx.fillRect(x * 2, y * 2, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 1);
  tex.magFilter = THREE.NearestFilter;
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#3d7fd6");
  grad.addColorStop(0.45, "#7ab8ea");
  grad.addColorStop(0.72, "#c9e4f9");
  grad.addColorStop(1, "#e8f2fa");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function addSkyDome(scene: THREE.Scene): THREE.Mesh {
  const geo = new THREE.SphereGeometry(340, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const mat = new THREE.MeshBasicMaterial({
    map: makeSkyTexture(),
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.frustumCulled = false;
  scene.add(sky);
  return sky;
}

export function addLaneMarkings(
  curve: CatmullRomCurve3,
  group: THREE.Group,
  segments: number
): void {
  const y = 0.092;
  const dashMat = new THREE.MeshStandardMaterial({
    color: 0xf8f8ff,
    emissive: 0xccddff,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xe8f0ff,
    emissive: 0x99bbff,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  const half = TRACK_WIDTH / 2 - 0.35;

  for (let i = 0; i < segments; i += 7) {
    const block = Math.floor(i / 7);
    if (block % 2 === 1) continue;
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const yaw = Math.atan2(tan.x, tan.z);
    const ySurf = p.y + y;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.35), dashMat);
    dash.rotation.x = -Math.PI / 2;
    dash.rotation.z = yaw;
    dash.position.set(p.x, ySurf, p.z);
    dash.receiveShadow = false;
    group.add(dash);
  }

  for (let i = 0; i <= segments; i += 2) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const yaw = Math.atan2(tan.x, tan.z);
    for (const side of [-1, 1] as const) {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 1.6), edgeMat);
      edge.rotation.x = -Math.PI / 2;
      edge.rotation.z = yaw;
      const pos = p.clone().addScaledVector(right, side * half);
      edge.position.set(pos.x, pos.y + y, pos.z);
      group.add(edge);
    }
  }
}

export function addTrackLights(
  samples: THREE.Vector3[],
  tangents: THREE.Vector3[],
  group: THREE.Group,
  step = 36
): void {
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: 0.7, roughness: 0.35 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff6e5,
    emissive: 0xffd080,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const half = TRACK_WIDTH / 2 + 4.5;
  for (let i = 0; i < samples.length; i += step) {
    const p = samples[i]!;
    const tan = tangents[i]!;
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const pos = p.clone().addScaledVector(right, half);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.5, 8), poleMat);
    pole.position.set(pos.x, pos.y + 2.75, pos.z);
    pole.castShadow = false;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), lampMat);
    lamp.position.set(pos.x, pos.y + 5.35, pos.z);
    group.add(pole, lamp);
  }
}

export function scatterForest(
  scene: THREE.Scene,
  curve: CatmullRomCurve3,
  samples: { x: number; y: number; z: number }[],
  count = 52
): void {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3426, roughness: 0.85 });
  const crownMats = [
    new THREE.MeshStandardMaterial({ color: 0x2f6b4f, roughness: 0.85, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x3a8b5f, roughness: 0.8, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x245a42, roughness: 0.88, flatShading: true }),
  ];
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group();
    const h = hash(i);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 + h * 0.12, 0.32 + h * 0.15, 2.4 + h, 7),
      trunkMat
    );
    trunk.position.y = 1.2;
    trunk.castShadow = true;
    g.add(trunk);
    const blobs = 2 + Math.floor(hash(i + 9) * 2);
    for (let b = 0; b < blobs; b++) {
      const mat = crownMats[Math.floor(hash(i * 11 + b) * crownMats.length)]!;
      const crown = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.1 + hash(i + b) * 0.9, 0),
        mat
      );
      crown.position.set(
        (hash(i + b * 3) - 0.5) * 1.2,
        3 + b * 0.6 + hash(i + b) * 0.8,
        (hash(i + b * 5) - 0.5) * 1.2
      );
      crown.castShadow = true;
      g.add(crown);
    }
    let placed = false;
    for (let attempt = 0; attempt < 24; attempt++) {
      const angle = hash(i + attempt * 17) * Math.PI * 2;
      const radius = 72 + hash(i + attempt) * 38;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      if (!isOutsideTrack(x, z, samples as THREE.Vector3[], 12)) continue;
      const gy = curve.getPointAt(hash(i + attempt) * 0.41).y;
      g.position.set(x, gy - 0.15, z);
      g.scale.setScalar(0.9 + hash(i) * 0.55);
      placed = true;
      break;
    }
    if (placed) scene.add(g);
  }
}

export function configureRenderer(renderer: THREE.WebGLRenderer): void {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.22;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
}

export function configureSceneFog(scene: THREE.Scene): void {
  scene.fog = new THREE.FogExp2(0xb8d4ef, 0.0032);
  scene.background = new THREE.Color(0xb8d4ef);
}

export function makeKartShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(0,0,0,0.55)");
  grad.addColorStop(0.55, "rgba(0,0,0,0.22)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCloudTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 6; i++) {
    const x = 60 + hash(i) * 130;
    const y = 60 + hash(i + 1) * 120;
    const r = 35 + hash(i + 2) * 45;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(255,255,255,0.92)");
    grad.addColorStop(0.7, "rgba(255,255,255,0.25)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function addClouds(scene: THREE.Scene): void {
  const tex = makeCloudTexture();
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    fog: false,
  });
  for (let i = 0; i < 10; i++) {
    const scale = 28 + hash(i * 2) * 38;
    const cloud = new THREE.Mesh(new THREE.PlaneGeometry(scale, scale * 0.55), mat);
    cloud.position.set(
      -90 + hash(i * 3) * 180,
      72 + hash(i * 5) * 28,
      -90 + hash(i * 7) * 180
    );
    cloud.rotation.y = hash(i) * Math.PI;
    cloud.frustumCulled = false;
    scene.add(cloud);
  }
}

export function addGrandstands(
  curve: CatmullRomCurve3,
  group: THREE.Group,
  t0 = 0.12,
  t1 = 0.2
): void {
  const steps = 14;
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x6a7380, roughness: 0.65, metalness: 0.35 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xdde2ea, roughness: 0.4, metalness: 0.5 });
  for (let s = 0; s <= steps; s++) {
    const t = t0 + ((t1 - t0) * s) / steps;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x);
    const yaw = Math.atan2(tan.x, tan.z);
    const base = p.clone().addScaledVector(right, TRACK_WIDTH / 2 + 14);
    for (let tier = 0; tier < 4; tier++) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.55, 2.2), seatMat);
      block.rotation.y = yaw;
      block.position.copy(base).addScaledVector(right, tier * 0.35);
      block.position.y = 0.4 + tier * 0.58;
      block.castShadow = true;
      block.receiveShadow = true;
      group.add(block);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.1, 0.12), railMat);
    rail.rotation.y = yaw;
    rail.position.copy(base);
    rail.position.y = 3.1;
    rail.position.addScaledVector(right, 1.05);
    group.add(rail);
  }
}

let sharedShadowTex: THREE.CanvasTexture | null = null;

export function kartShadowMaterial(): THREE.MeshBasicMaterial {
  if (!sharedShadowTex) sharedShadowTex = makeKartShadowTexture();
  return new THREE.MeshBasicMaterial({
    map: sharedShadowTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
}

export function setupImageBasedLighting(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): { pmrem: THREE.PMREMGenerator; env: THREE.Texture } {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const env = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
  scene.environment = env;
  scene.environmentIntensity = 1.1;
  return { pmrem, env };
}