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
  new THREE.Vector3(38, 0, 52),
  new THREE.Vector3(62, 0, 28),
  new THREE.Vector3(58, 0, -8),
  new THREE.Vector3(42, 0, -38),
  new THREE.Vector3(18, 0, -52),
  new THREE.Vector3(-22, 0, -48),
  new THREE.Vector3(-52, 0, -22),
  new THREE.Vector3(-48, 0, 18),
  new THREE.Vector3(-28, 0, 38),
];

export interface TrackData {
  curve: THREE.CatmullRomCurve3;
  samples: THREE.Vector3[];
  tangents: THREE.Vector3[];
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
  const lengths: number[] = [];
  let total = 0;
  let prev: THREE.Vector3 | null = null;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    samples.push(p.clone());
    tangents.push(tan);
    if (prev) total += p.distanceTo(prev);
    lengths.push(total);
    prev = p;
  }
  return { samples, tangents, lengths, totalLength: total + samples[0]!.distanceTo(samples[n - 1]!) };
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
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const left = p.clone().addScaledVector(right, -half);
    const rightP = p.clone().addScaledVector(right, half);
    const y = 0.06;
    positions.push(left.x, y, left.z, rightP.x, y, rightP.z);
    normals.push(0, 1, 0, 0, 1, 0);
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

function buildBarriers(samples: THREE.Vector3[], tangents: THREE.Vector3[]): THREE.InstancedMesh {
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
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const yaw = Math.atan2(tan.x, tan.z);
    for (const sign of [-1, 1] as const) {
      const pos = p.clone().addScaledVector(right, sign * half);
      m.makeRotationY(yaw);
      m.setPosition(pos.x, 0.48, pos.z);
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

export function createTrack(scene: THREE.Scene, renderer: THREE.WebGLRenderer): TrackData {
  const curve = new THREE.CatmullRomCurve3(CONTROL_POINTS, true, "centripetal", 0.5);
  const { samples, tangents, lengths, totalLength } = sampleCurve(curve, TRACK_SAMPLES);
  const group = new THREE.Group();
  const mesh = buildRoadMesh(curve, renderer);
  mesh.receiveShadow = true;
  group.add(mesh);

  const grassTex = makeGrassTexture(renderer);
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({
      map: grassTex,
      color: 0xa8c8a8,
      roughness: 1,
      metalness: 0,
    })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.05;
  grass.renderOrder = 0;
  grass.receiveShadow = true;
  group.add(grass);

  const infield = new THREE.Mesh(
    new THREE.CircleGeometry(38, 48),
    new THREE.MeshStandardMaterial({ color: 0x3d7a52, roughness: 0.95 })
  );
  infield.rotation.x = -Math.PI / 2;
  infield.position.y = -0.04;
  const center = curve.getPointAt(0.35);
  infield.position.x = center.x * 0.35;
  infield.position.z = center.z * 0.35;
  group.add(infield);

  const barriers = buildBarriers(samples, tangents);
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
  startLine.position.copy(startPos).setY(0.093);
  group.add(startLine);

  scene.add(group);
  return { curve, samples, tangents, lengths, totalLength, mesh, barriers, startLine, group };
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