import * as THREE from "three";
import {
  addGrandstands,
  addLaneMarkings,
  addTrackLights,
  makeAsphaltTexture,
  makeCheckerTexture,
  makeGrassTexture,
} from "./visuals";
import { TRACK_SAMPLES, TRACK_WIDTH } from "./types";

const CONTROL_POINTS = [
  new THREE.Vector3(0, 0, 42),
  new THREE.Vector3(38, 1.4, 52),
  new THREE.Vector3(62, 3.2, 28),
  new THREE.Vector3(58, 2.1, -8),
  new THREE.Vector3(42, 0.6, -38),
  new THREE.Vector3(18, -0.8, -52),
  new THREE.Vector3(-22, 0.2, -48),
  new THREE.Vector3(-52, 2.4, -22),
  new THREE.Vector3(-48, 3.0, 18),
  new THREE.Vector3(-28, 1.6, 38),
];

export interface TrackData {
  curve: THREE.CatmullRomCurve3;
  samples: THREE.Vector3[];
  tangents: THREE.Vector3[];
  normals: THREE.Vector3[];
  banks: number[];
  lengths: number[];
  totalLength: number;
  mesh: THREE.Mesh;
  barriers: THREE.InstancedMesh;
  startLine: THREE.Mesh;
  group: THREE.Group;
}

function sampleCurve(curve: THREE.CatmullRomCurve3, n: number) {
  const samples: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];
  const normals: THREE.Vector3[] = [];
  const banks: number[] = [];
  const lengths: number[] = [];
  let total = 0;
  let prev: THREE.Vector3 | null = null;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const tPrev = curve.getTangentAt(Math.max(0, t - 1 / n)).normalize();
    const tNext = curve.getTangentAt(Math.min(1, t + 1 / n)).normalize();
    const cross = new THREE.Vector3().crossVectors(tPrev, tNext);
    const bank = THREE.MathUtils.clamp(-cross.y * 3.8, -0.42, 0.42);
    const up = new THREE.Vector3(0, 1, 0).applyAxisAngle(tan, bank);
    samples.push(p.clone());
    tangents.push(tan);
    normals.push(up);
    banks.push(bank);
    if (prev) total += p.distanceTo(prev);
    lengths.push(total);
    prev = p;
  }
  return {
    samples,
    tangents,
    normals,
    banks,
    lengths,
    totalLength: total + samples[0]!.distanceTo(samples[n - 1]!),
  };
}

function buildRoadMesh(curve: THREE.CatmullRomCurve3, renderer: THREE.WebGLRenderer): THREE.Mesh {
  const segments = TRACK_SAMPLES;
  const half = TRACK_WIDTH / 2;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const tPrev = curve.getTangentAt(Math.max(0, t - 1 / segments)).normalize();
    const tNext = curve.getTangentAt(Math.min(1, t + 1 / segments)).normalize();
    const cross = new THREE.Vector3().crossVectors(tPrev, tNext);
    const bank = THREE.MathUtils.clamp(-cross.y * 3.8, -0.42, 0.42);
    const up = new THREE.Vector3(0, 1, 0).applyAxisAngle(tan, bank);
    const right = new THREE.Vector3().crossVectors(up, tan).normalize();
    const lift = 0.08;
    const left = p
      .clone()
      .addScaledVector(right, -half)
      .addScaledVector(up, lift);
    const rightP = p
      .clone()
      .addScaledVector(right, half)
      .addScaledVector(up, lift);
    positions.push(left.x, left.y, left.z, rightP.x, rightP.y, rightP.z);
    normals.push(up.x, up.y, up.z, up.x, up.y, up.z);
    uvs.push(t * 48, 0, t * 48, 1);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const asphalt = makeAsphaltTexture(renderer);
  const mat = new THREE.MeshStandardMaterial({
    map: asphalt,
    color: 0xbbbbbb,
    roughness: 0.82,
    metalness: 0.18,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.renderOrder = 2;
  return mesh;
}

function buildBarriers(samples: THREE.Vector3[], tangents: THREE.Vector3[], normals: THREE.Vector3[]): THREE.InstancedMesh {
  const count = samples.length;
  const geom = new THREE.BoxGeometry(0.65, 0.9, 1.35);
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.42,
    metalness: 0.08,
    vertexColors: true,
  });
  const mesh = new THREE.InstancedMesh(geom, mat, count * 2);
  const m = new THREE.Matrix4();
  const half = TRACK_WIDTH / 2 + 0.85;
  let idx = 0;
  for (let i = 0; i < count; i++) {
    const p = samples[i]!;
    const tan = tangents[i]!;
    const up = normals[i]!;
    const right = new THREE.Vector3().crossVectors(up, tan).normalize();
    const yaw = Math.atan2(tan.x, tan.z);
    const euler = new THREE.Euler(0, yaw, 0, "YXZ");
    for (const sign of [-1, 1] as const) {
      const pos = p.clone().addScaledVector(right, sign * half).addScaledVector(up, 0.45);
      m.makeRotationFromEuler(euler);
      m.setPosition(pos.x, pos.y, pos.z);
      mesh.setMatrixAt(idx, m);
      const stripe = Math.floor(i / 3) % 2 === 0;
      mesh.setColorAt(idx, new THREE.Color(stripe ? 0xe83f4a : 0xf4f4f0));
      idx++;
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function groundHeightAt(x: number, z: number, samples: THREE.Vector3[]): number {
  const near = nearestTrackParam(x, z, samples);
  return samples[near.index]?.y ?? 0;
}

export function createTrack(scene: THREE.Scene, renderer: THREE.WebGLRenderer): TrackData {
  const curve = new THREE.CatmullRomCurve3(CONTROL_POINTS, true, "centripetal", 0.5);
  const { samples, tangents, normals, banks, lengths, totalLength } = sampleCurve(curve, TRACK_SAMPLES);
  const group = new THREE.Group();
  const mesh = buildRoadMesh(curve, renderer);
  mesh.receiveShadow = true;
  group.add(mesh);

  const grassTex = makeGrassTexture(renderer);
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240, 1, 1),
    new THREE.MeshStandardMaterial({
      map: grassTex,
      color: 0xa8c8a8,
      roughness: 1,
      metalness: 0,
    })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -1.2;
  grass.receiveShadow = true;
  group.add(grass);

  const barriers = buildBarriers(samples, tangents, normals);
  group.add(barriers);

  addLaneMarkings(curve, group, TRACK_SAMPLES);
  addTrackLights(samples, tangents, group);
  addGrandstands(curve, group);

  const startTan = curve.getTangentAt(0).normalize();
  const startPos = curve.getPointAt(0);
  const lineGeom = new THREE.PlaneGeometry(TRACK_WIDTH, 0.42);
  const checker = makeCheckerTexture(renderer);
  const lineMat = new THREE.MeshStandardMaterial({
    map: checker,
    roughness: 0.55,
    emissive: 0x222222,
    emissiveIntensity: 0.08,
  });
  const startLine = new THREE.Mesh(lineGeom, lineMat);
  startLine.rotation.x = -Math.PI / 2;
  startLine.rotation.z = Math.atan2(startTan.x, startTan.z);
  startLine.position.copy(startPos).add(new THREE.Vector3(0, 0.12, 0));
  group.add(startLine);

  scene.add(group);
  return {
    curve,
    samples,
    tangents,
    normals,
    banks,
    lengths,
    totalLength,
    mesh,
    barriers,
    startLine,
    group,
  };
}

export function nearestTrackParam(
  x: number,
  z: number,
  samples: THREE.Vector3[]
): { index: number; t: number; dist: number; lateral: number } {
  let bestI = 0;
  let bestD = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i]!;
    const dx = x - p.x;
    const dz = z - p.z;
    const d = dx * dx + dz * dz;
    if (d < bestD) {
      bestD = d;
      bestI = i;
    }
  }
  const p = samples[bestI]!;
  const t = bestI / samples.length;
  const dist = Math.sqrt(bestD);
  const next = samples[(bestI + 1) % samples.length]!;
  const tanX = next.x - p.x;
  const tanZ = next.z - p.z;
  const len = Math.hypot(tanX, tanZ) || 1;
  const nx = -tanZ / len;
  const nz = tanX / len;
  const lateral = (x - p.x) * nx + (z - p.z) * nz;
  return { index: bestI, t, dist, lateral };
}