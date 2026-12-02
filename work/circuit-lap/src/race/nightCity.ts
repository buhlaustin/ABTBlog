import * as THREE from "three";
import type { QualityProfile } from "@/lib/graphicsQuality";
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
  const geo = new THREE.SphereGeometry(360, 48, 28, 0, Math.PI * 2, 0, Math.PI * 0.55);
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
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#14161c";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const n = hash(i * 2.1);
    const v = 18 + Math.floor(n * 22);
    ctx.fillStyle = `rgba(${v + 8},${v + 12},${v + 20},${0.06 + n * 0.14})`;
    ctx.fillRect(n * size, hash(i) * size, 1 + n * 3, 2 + n * 2);
  }
  const stripe = ctx.createLinearGradient(0, 0, size, 0);
  stripe.addColorStop(0, "rgba(255,80,200,0.03)");
  stripe.addColorStop(0.5, "rgba(80,180,255,0.04)");
  stripe.addColorStop(1, "rgba(255,80,200,0.03)");
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 4);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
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

const NEON = [0xff3d9a, 0xff4fd8, 0x3deaff, 0x5d7cff, 0xff6b4a];

const STRAIGHT_CURV = 0.0018;
const MIN_STRAIGHT_RUN = 22;

function addStraightCorridorBlocks(
  scene: THREE.Scene,
  samples: THREE.Vector3[],
  tangents: THREE.Vector3[],
  shellMat: THREE.Material,
  lights: THREE.Light[]
): void {
  const n = samples.length;
  let runStart = -1;

  const flushRun = (start: number, end: number) => {
    if (end - start < MIN_STRAIGHT_RUN) return;
    for (let si = start; si < end; si += 2) {
      const p = samples[si]!;
      const tan = tangents[si]!;
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const yaw = Math.atan2(tan.x, tan.z);
      for (const side of [-1, 1] as const) {
        for (let row = 0; row < 3; row++) {
          const dist = TRACK_WIDTH / 2 + 16 + row * 9 + hash(si * 3 + row) * 4;
          const bx = p.x + right.x * side * dist;
          const bz = p.z + right.z * side * dist;
          if (!isOutsideTrack(bx, bz, samples, 12)) continue;
          const h = 14 + row * 6 + hash(si + row * 7) * 18;
          const w = 4.5 + row * 1.2;
          const d = 7 + row * 2.5;
          const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), shellMat);
          building.position.set(bx, h / 2 + p.y - 0.15, bz);
          building.rotation.y = yaw + (hash(si * row) - 0.5) * 0.08;
          building.castShadow = row === 0;
          building.receiveShadow = true;
          scene.add(building);

          if (row === 0 && hash(si * side) > 0.55) {
            const neonColor = NEON[Math.floor(hash(si * 11 + row) * NEON.length)]!;
            const sign = new THREE.Mesh(
              new THREE.PlaneGeometry(3.2, 1.4 + hash(si) * 2.8),
              new THREE.MeshStandardMaterial({
                color: neonColor,
                emissive: neonColor,
                emissiveIntensity: 2.4,
                roughness: 0.35,
                side: THREE.DoubleSide,
              })
            );
            sign.position.set(bx + (side > 0 ? 1 : -1) * (w / 2 + 0.06), h * 0.55 + p.y, bz);
            sign.rotation.y = yaw + (side > 0 ? 0 : Math.PI);
            scene.add(sign);
          }
        }
      }
      if (si % 8 === 0) {
        const neonColor = NEON[Math.floor(hash(si * 5.1) * NEON.length)]!;
        const pl = new THREE.PointLight(neonColor, 22, 48, 2);
        const dist = TRACK_WIDTH / 2 + 20;
        pl.position.set(
          p.x + right.x * (hash(si) > 0.5 ? dist : -dist),
          p.y + 12,
          p.z + right.z * (hash(si) > 0.5 ? dist : -dist)
        );
        scene.add(pl);
        lights.push(pl);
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

export function buildNeonCity(
  scene: THREE.Scene,
  samples: THREE.Vector3[],
  tangents: THREE.Vector3[],
  profile: QualityProfile
): THREE.Light[] {
  const lights: THREE.Light[] = [];
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x151922,
    roughness: 0.88,
    metalness: 0.12,
  });
  let placed = 0;
  const tries = profile.buildingCap * 3;
  for (let i = 0; i < tries && placed < profile.buildingCap; i++) {
    const si = Math.floor(hash(i * 5.3) * samples.length);
    const p = samples[si]!;
    const tan = tangents[si]!;
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const side = hash(i) > 0.5 ? 1 : -1;
    const dist = TRACK_WIDTH / 2 + 22 + hash(i * 1.7) * 38;
    const bx = p.x + right.x * side * dist;
    const bz = p.z + right.z * side * dist;
    if (!isOutsideTrack(bx, bz, samples, 14)) continue;
    const h = 10 + hash(i * 3.1) * 28;
    const w = 5 + hash(i * 2.3) * 9;
    const d = 4 + hash(i * 4.1) * 7;
    const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), shellMat);
    building.position.set(bx, h / 2 + p.y - 0.2, bz);
    building.rotation.y = hash(i) * Math.PI * 0.25;
    building.castShadow = placed < 24;
    building.receiveShadow = true;
    scene.add(building);

    const neonColor = NEON[Math.floor(hash(i * 9.2) * NEON.length)]!;
    const signW = 2.2 + hash(i) * 2;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(signW, 1.1 + hash(i * 2) * 2.5),
      new THREE.MeshStandardMaterial({
        color: neonColor,
        emissive: neonColor,
        emissiveIntensity: 2.2,
        roughness: 0.35,
        metalness: 0.1,
        side: THREE.DoubleSide,
      })
    );
    const face = side > 0 ? 1 : -1;
    sign.position.set(bx + face * (w / 2 + 0.08), h * 0.55 + p.y, bz);
    sign.rotation.y = Math.atan2(tan.x, tan.z) + (face > 0 ? 0 : Math.PI);
    scene.add(sign);

    if (placed % profile.neonLightStride === 0) {
      const pl = new THREE.PointLight(neonColor, 28, 55, 2);
      pl.position.set(bx, h * 0.65 + p.y, bz);
      scene.add(pl);
      lights.push(pl);
    }
    placed++;
  }

  if (profile.straightCorridor) {
    addStraightCorridorBlocks(scene, samples, tangents, shellMat, lights);
  }

  for (let i = 0; i < profile.streetLamps; i++) {
    const angle = hash(i * 11) * Math.PI * 2;
    const radius = 95 + hash(i) * 35;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!isOutsideTrack(x, z, samples, 10)) continue;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.11, 7.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x252a34, metalness: 0.7, roughness: 0.35 })
    );
    pole.position.set(x, 3.8, z);
    const lampColor = hash(i) > 0.5 ? 0xff55cc : 0x55ddff;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshStandardMaterial({
        color: lampColor,
        emissive: lampColor,
        emissiveIntensity: 1.4,
      })
    );
    bulb.position.set(x, 7.6, z);
    scene.add(pole, bulb);
  }

  return lights;
}

export function scatterPalms(
  scene: THREE.Scene,
  samples: THREE.Vector3[],
  count = 18
): void {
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
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 5.5, 8), trunkMat);
    trunk.position.y = 2.75;
    g.add(trunk);
    for (let f = 0; f < 6; f++) {
      const leaf = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.12, 2.8, 4), frondMat);
      leaf.position.y = 5.2;
      leaf.rotation.x = Math.PI / 2.5;
      leaf.rotation.y = (f / 6) * Math.PI * 2;
      g.add(leaf);
    }
    g.position.set(x, -0.2, z);
    g.scale.setScalar(0.85 + hash(i) * 0.4);
    scene.add(g);
    placed++;
  }
}

export function scatterWetPuddles(
  scene: THREE.Scene,
  samples: THREE.Vector3[],
  tangents: THREE.Vector3[],
  count = 36
): void {
  if (count <= 0) return;
  const mat = new THREE.MeshStandardMaterial({
    color: 0x1a2028,
    roughness: 0.06,
    metalness: 0.95,
    transparent: true,
    opacity: 0.42,
    envMapIntensity: 2.8,
    depthWrite: false,
  });
  let placed = 0;
  const step = Math.max(4, Math.floor(samples.length / Math.max(count, 1)));
  for (let i = 0; i < samples.length && placed < count; i += step) {
    const p = samples[i]!;
    const tan = tangents[i]!;
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const side = hash(i * 1.3) > 0.5 ? 1 : -1;
    const lateral = TRACK_WIDTH * 0.45 + 1.2 + hash(i) * 3.8;
    const patch = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6 + hash(i * 2) * 2.8, 2.2 + hash(i * 3) * 3.5),
      mat
    );
    patch.rotation.x = -Math.PI / 2;
    patch.rotation.z = Math.atan2(tan.x, tan.z) + (hash(i) - 0.5) * 0.35;
    patch.position.set(
      p.x + right.x * side * lateral,
      p.y + 0.028,
      p.z + right.z * side * lateral
    );
    scene.add(patch);
    placed++;
  }
}

export function setupNightLighting(scene: THREE.Scene): void {
  const ambient = new THREE.AmbientLight(0x1a2233, 0.42);
  const moon = new THREE.DirectionalLight(0x6a7aa8, 0.28);
  moon.position.set(-60, 90, 40);
  const rim = new THREE.DirectionalLight(0xff66cc, 0.18);
  rim.position.set(40, 20, -60);
  const fill = new THREE.DirectionalLight(0x44ccff, 0.12);
  fill.position.set(-30, 15, 70);
  scene.add(ambient, moon, rim, fill);
}