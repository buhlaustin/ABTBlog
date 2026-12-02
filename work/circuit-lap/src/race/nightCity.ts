import * as THREE from "three";
import { WEB_BUDGET } from "@/lib/webBudget";
import { isOutsideTrack } from "./trackBounds";
import { TRACK_WIDTH } from "./types";

function hash(n: number): number {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function nightSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#04060c");
  grad.addColorStop(0.35, "#0c1220");
  grad.addColorStop(0.62, "#1a2844");
  grad.addColorStop(0.78, "#3d2870");
  grad.addColorStop(1, "#ff4fa8");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function addNightSky(scene: THREE.Scene): THREE.Mesh {
  const geo = new THREE.SphereGeometry(280, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const mat = new THREE.MeshBasicMaterial({
    map: nightSkyTexture(),
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.frustumCulled = false;
  scene.add(sky);
  return sky;
}

export function configureNightFog(scene: THREE.Scene): void {
  scene.fog = new THREE.FogExp2(0x0b0f18, 0.0048);
  scene.background = new THREE.Color(0x070a12);
}

export function makeWetAsphaltTexture(renderer: THREE.WebGLRenderer): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#14161c";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1800; i++) {
    const n = hash(i * 2.1);
    const v = 18 + Math.floor(n * 22);
    ctx.fillStyle = `rgba(${v + 8},${v + 12},${v + 20},${0.08 + n * 0.12})`;
    ctx.fillRect(n * size, hash(i) * size, 1 + n * 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function addUrbanFloor(group: THREE.Group): void {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(260, 260),
    new THREE.MeshStandardMaterial({
      color: 0x12141a,
      roughness: 0.92,
      metalness: 0.15,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.25;
  floor.receiveShadow = true;
  group.add(floor);
}

const NEON = [0xff3d9a, 0xff4fd8, 0x3deaff, 0x5d7cff];

const STRAIGHT_CURV = 0.0018;
const MIN_STRAIGHT_RUN = 28;

function addStraightCorridorBlocks(
  scene: THREE.Scene,
  samples: THREE.Vector3[],
  tangents: THREE.Vector3[],
  shellMat: THREE.Material
): void {
  const n = samples.length;
  let runStart = -1;
  const step = WEB_BUDGET.straightCorridorStep;
  const rows = WEB_BUDGET.straightCorridorRows;

  const flushRun = (start: number, end: number) => {
    if (end - start < MIN_STRAIGHT_RUN) return;
    for (let si = start; si < end; si += step) {
      const p = samples[si]!;
      const tan = tangents[si]!;
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const yaw = Math.atan2(tan.x, tan.z);
      for (const side of [-1, 1] as const) {
        for (let row = 0; row < rows; row++) {
          const dist = TRACK_WIDTH / 2 + 18 + row * 10;
          const bx = p.x + right.x * side * dist;
          const bz = p.z + right.z * side * dist;
          if (!isOutsideTrack(bx, bz, samples, 12)) continue;
          const h = 12 + row * 8 + hash(si + row) * 12;
          const building = new THREE.Mesh(new THREE.BoxGeometry(5 + row, h, 6 + row), shellMat);
          building.position.set(bx, h / 2 + p.y - 0.15, bz);
          building.rotation.y = yaw;
          building.receiveShadow = false;
          scene.add(building);
          if (row === 0 && hash(si) > 0.6) {
            const neonColor = NEON[Math.floor(hash(si * 11) * NEON.length)]!;
            const sign = new THREE.Mesh(
              new THREE.PlaneGeometry(2.4, 1.2),
              new THREE.MeshBasicMaterial({
                color: neonColor,
                side: THREE.DoubleSide,
              })
            );
            sign.position.set(bx + (side > 0 ? 1 : -1) * 2.8, h * 0.55 + p.y, bz);
            sign.rotation.y = yaw + (side > 0 ? 0 : Math.PI);
            scene.add(sign);
          }
        }
      }
    }
  };

  for (let i = 0; i < n; i++) {
    const curv = 1 - tangents[i]!.dot(tangents[(i + 1) % n]!);
    if (curv < STRAIGHT_CURV) {
      if (runStart < 0) runStart = i;
    } else if (runStart >= 0) {
      flushRun(runStart, i);
      runStart = -1;
    }
  }
  if (runStart >= 0) flushRun(runStart, n);
}

/** Neon skyline — emissive signs only, no point lights (GPU killer in browsers). */
export function buildNeonCity(
  scene: THREE.Scene,
  samples: THREE.Vector3[],
  tangents: THREE.Vector3[]
): void {
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x151922,
    roughness: 0.88,
    metalness: 0.12,
  });
  let placed = 0;
  const cap = WEB_BUDGET.buildingCap;
  for (let i = 0; i < cap * 3 && placed < cap; i++) {
    const si = Math.floor(hash(i * 5.3) * samples.length);
    const p = samples[si]!;
    const tan = tangents[si]!;
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const side = hash(i) > 0.5 ? 1 : -1;
    const dist = TRACK_WIDTH / 2 + 22 + hash(i * 1.7) * 32;
    const bx = p.x + right.x * side * dist;
    const bz = p.z + right.z * side * dist;
    if (!isOutsideTrack(bx, bz, samples, 14)) continue;
    const h = 10 + hash(i * 3.1) * 22;
    const w = 5 + hash(i * 2.3) * 7;
    const d = 4 + hash(i * 4.1) * 6;
    const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), shellMat);
    building.position.set(bx, h / 2 + p.y - 0.2, bz);
    building.rotation.y = hash(i) * Math.PI * 0.25;
    building.receiveShadow = false;
    scene.add(building);

    const neonColor = NEON[Math.floor(hash(i * 9.2) * NEON.length)]!;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(2 + hash(i), 1 + hash(i * 2) * 1.8),
      new THREE.MeshBasicMaterial({
        color: neonColor,
        side: THREE.DoubleSide,
      })
    );
    const face = side > 0 ? 1 : -1;
    sign.position.set(bx + face * (w / 2 + 0.08), h * 0.55 + p.y, bz);
    sign.rotation.y = Math.atan2(tan.x, tan.z) + (face > 0 ? 0 : Math.PI);
    scene.add(sign);
    placed++;
  }

  addStraightCorridorBlocks(scene, samples, tangents, shellMat);

  for (let i = 0; i < WEB_BUDGET.streetLamps; i++) {
    const angle = hash(i * 11) * Math.PI * 2;
    const radius = 95 + hash(i) * 35;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!isOutsideTrack(x, z, samples, 10)) continue;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 7.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x252a34, roughness: 0.5 })
    );
    pole.position.set(x, 3.8, z);
    const lampColor = hash(i) > 0.5 ? 0xff55cc : 0x55ddff;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: lampColor })
    );
    bulb.position.set(x, 7.6, z);
    scene.add(pole, bulb);
  }
}

export function scatterPalms(scene: THREE.Scene, samples: THREE.Vector3[], count: number): void {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3d2e22, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x1a4a36, roughness: 0.85 });
  let placed = 0;
  for (let i = 0; i < count * 4 && placed < count; i++) {
    const angle = hash(i * 7.7) * Math.PI * 2;
    const radius = 78 + hash(i) * 42;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!isOutsideTrack(x, z, samples, 16)) continue;
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 5.5, 6), trunkMat);
    trunk.position.y = 2.75;
    g.add(trunk);
    for (let f = 0; f < 4; f++) {
      const leaf = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 2.4, 4), frondMat);
      leaf.position.y = 5;
      leaf.rotation.x = Math.PI / 2.5;
      leaf.rotation.y = (f / 4) * Math.PI * 2;
      g.add(leaf);
    }
    g.position.set(x, -0.2, z);
    scene.add(g);
    placed++;
  }
}

export function setupNightLighting(scene: THREE.Scene): void {
  scene.add(new THREE.AmbientLight(0x2a3040, 0.62));
  scene.add(new THREE.HemisphereLight(0x6a7aa8, 0x151922, 0.38));
}