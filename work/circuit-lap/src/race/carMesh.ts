import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { kartShadowMaterial } from "./visuals";

export type CarBlueprint = "gt_coupe" | "wide_super" | "aero_gt";

export interface CarMeshConfig {
  color: number;
  emissive?: number;
  blueprint?: CarBlueprint;
}

type Section = { z: number; width: number; floor: number; roof: number };

const BLUEPRINT_SECTIONS: Record<CarBlueprint, Section[]> = {
  gt_coupe: [
    { z: 2.22, width: 0.48, floor: 0.26, roof: 0.34 },
    { z: 1.75, width: 0.68, floor: 0.32, roof: 0.52 },
    { z: 1.05, width: 0.82, floor: 0.38, roof: 0.55 },
    { z: 0.15, width: 0.86, floor: 0.42, roof: 0.78 },
    { z: -0.55, width: 0.84, floor: 0.46, roof: 1.08 },
    { z: -1.15, width: 0.8, floor: 0.44, roof: 0.96 },
    { z: -1.65, width: 0.74, floor: 0.4, roof: 0.62 },
    { z: -2.08, width: 0.58, floor: 0.3, roof: 0.4 },
  ],
  wide_super: [
    { z: 2.18, width: 0.55, floor: 0.24, roof: 0.32 },
    { z: 1.7, width: 0.78, floor: 0.3, roof: 0.48 },
    { z: 0.95, width: 0.92, floor: 0.34, roof: 0.5 },
    { z: 0.05, width: 0.96, floor: 0.36, roof: 0.72 },
    { z: -0.65, width: 0.94, floor: 0.38, roof: 0.98 },
    { z: -1.25, width: 0.88, floor: 0.36, roof: 0.82 },
    { z: -1.72, width: 0.82, floor: 0.34, roof: 0.58 },
    { z: -2.05, width: 0.64, floor: 0.28, roof: 0.38 },
  ],
  aero_gt: [
    { z: 2.15, width: 0.5, floor: 0.27, roof: 0.36 },
    { z: 1.62, width: 0.72, floor: 0.33, roof: 0.5 },
    { z: 0.88, width: 0.84, floor: 0.37, roof: 0.54 },
    { z: 0.02, width: 0.86, floor: 0.41, roof: 0.76 },
    { z: -0.58, width: 0.82, floor: 0.45, roof: 1.02 },
    { z: -1.2, width: 0.78, floor: 0.43, roof: 0.88 },
    { z: -1.68, width: 0.76, floor: 0.4, roof: 0.68 },
    { z: -2.02, width: 0.62, floor: 0.31, roof: 0.46 },
  ],
};

function paintMat(config: CarMeshConfig): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: config.color,
    emissive: config.emissive ?? 0x000000,
    emissiveIntensity: config.emissive ? 0.1 : 0,
    roughness: 0.09,
    metalness: 0.82,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.15,
  });
}

function loftBody(sections: Section[], radialSeg = 12): THREE.BufferGeometry {
  const rings = sections.length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (const s of sections) {
    for (let i = 0; i < radialSeg; i++) {
      const a = (i / radialSeg) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const wx = cos * s.width;
      let y: number;
      if (sin <= 0) {
        const t = -sin;
        y = s.floor + t * s.floor * 0.35;
      } else {
        const t = sin;
        const belt = s.floor + 0.12;
        y = belt + t * (s.roof - belt);
      }
      positions.push(wx, y, s.z);
    }
  }

  const cap = (ring: number, flip: boolean) => {
    const center = positions.length / 3;
    const s = sections[ring]!;
    const cy = (s.floor + s.roof) * 0.42;
    positions.push(0, cy, s.z);
    const base = ring * radialSeg;
    for (let i = 0; i < radialSeg; i++) {
      const a = base + i;
      const b = base + ((i + 1) % radialSeg);
      if (flip) indices.push(center, b, a);
      else indices.push(center, a, b);
    }
  };

  for (let r = 0; r < rings - 1; r++) {
    for (let i = 0; i < radialSeg; i++) {
      const a = r * radialSeg + i;
      const b = r * radialSeg + ((i + 1) % radialSeg);
      const c = (r + 1) * radialSeg + i;
      const d = (r + 1) * radialSeg + ((i + 1) % radialSeg);
      indices.push(a, c, b, b, c, d);
    }
  }
  cap(0, true);
  cap(rings - 1, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createWheel(x: number, z: number, diameter: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, diameter * 0.5 - 0.02, z);

  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(diameter * 0.5, diameter * 0.18, 14, 28),
    new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.96, metalness: 0.05 })
  );
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire);

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(diameter * 0.34, diameter * 0.34, diameter * 0.42, 24),
    new THREE.MeshStandardMaterial({ color: 0xc8cdd4, metalness: 0.92, roughness: 0.18 })
  );
  barrel.rotation.z = Math.PI / 2;
  g.add(barrel);

  const spin = new THREE.Group();
  spin.rotation.z = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(diameter * 0.42, diameter * 0.05, diameter * 0.08),
      new THREE.MeshStandardMaterial({ color: 0xe8ecf0, metalness: 0.95, roughness: 0.12 })
    );
    spoke.rotation.x = (i / 8) * Math.PI * 2;
    spin.add(spoke);
  }
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(diameter * 0.12, diameter * 0.12, diameter * 0.44, 16),
    new THREE.MeshStandardMaterial({ color: 0x333a44, metalness: 0.85, roughness: 0.25 })
  );
  hub.rotation.x = Math.PI / 2;
  spin.add(hub);
  g.add(spin);

  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(diameter * 0.26, diameter * 0.26, diameter * 0.04, 20),
    new THREE.MeshStandardMaterial({ color: 0x2a2f36, metalness: 0.55, roughness: 0.4 })
  );
  disc.rotation.z = Math.PI / 2;
  disc.position.x = -0.02;
  g.add(disc);

  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(diameter * 0.14, diameter * 0.12, diameter * 0.18),
    new THREE.MeshStandardMaterial({ color: 0xcc2244, roughness: 0.45, metalness: 0.4 })
  );
  caliper.position.set(x > 0 ? -0.08 : 0.08, 0, 0);
  spin.add(caliper);

  spin.name = `wheel_spin_${x > 0 ? "R" : "L"}_${z > 0 ? "F" : "B"}`;
  g.userData.spinGroup = spin;
  return g;
}

export interface CarVisual {
  group: THREE.Group;
  wheelSpinners: THREE.Object3D[];
}

export interface CarBuildOptions {
  /** Skip canvas-based shadow (Node bake / GLB export). */
  forExport?: boolean;
}

export function buildRealisticCar(config: CarMeshConfig, opts?: CarBuildOptions): CarVisual {
  const blueprint = config.blueprint ?? "gt_coupe";
  const sections = BLUEPRINT_SECTIONS[blueprint];
  const g = new THREE.Group();
  g.name = "ProceduralCar";
  const paint = paintMat(config);
  const carbon = new THREE.MeshStandardMaterial({ color: 0x14181e, roughness: 0.35, metalness: 0.55 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.96, roughness: 0.12 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x0a1218,
    roughness: 0.04,
    metalness: 0.65,
    transmission: 0.55,
    thickness: 0.35,
    transparent: true,
    opacity: 0.92,
    envMapIntensity: 1.8,
  });

  const body = new THREE.Mesh(loftBody(sections), paint);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const cabinGlass = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.44, 1.08, 3, 0.08), glass);
  cabinGlass.position.set(0, 0.98, -0.62);
  cabinGlass.castShadow = true;
  g.add(cabinGlass);

  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.98), paint);
  pillarL.position.set(-0.48, 1.02, -0.62);
  const pillarR = pillarL.clone();
  pillarR.position.x = 0.48;
  g.add(pillarL, pillarR);

  const splitter = new THREE.Mesh(new RoundedBoxGeometry(1.72, 0.05, 0.42, 2, 0.02), carbon);
  splitter.position.set(0, 0.28, 2.18);
  g.add(splitter);

  const diffuser = new THREE.Mesh(new RoundedBoxGeometry(1.35, 0.08, 0.35, 2, 0.02), carbon);
  diffuser.position.set(0, 0.32, -2.0);
  g.add(diffuser);

  const wing = new THREE.Mesh(new RoundedBoxGeometry(1.82, 0.04, 0.38, 2, 0.02), carbon);
  wing.position.set(0, 1.04, blueprint === "wide_super" ? -1.62 : -1.72);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.06), carbon);
  legL.position.set(-0.52, 0.88, wing.position.z + 0.18);
  const legR = legL.clone();
  legR.position.x = 0.52;
  g.add(wing, legL, legR);

  const drl = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff4dd,
    emissiveIntensity: 1.1,
  });
  for (const sx of [-0.54, 0.54] as const) {
    const head = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.08, 0.12, 2, 0.02), drl);
    head.position.set(sx, 0.5, 2.12);
    g.add(head);
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 12, Math.PI * 0.55), drl);
    brow.position.set(sx, 0.55, 2.04);
    brow.rotation.y = sx > 0 ? -0.25 : 0.25;
    g.add(brow);
  }

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2244,
    emissive: 0xff1530,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });
  const tailBar = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.1, 0.06, 2, 0.02), tailMat);
  tailBar.position.set(0, 0.58, -2.0);
  g.add(tailBar);

  for (const sx of [-0.72, 0.72] as const) {
    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.06, 0.22, 2, 0.02), paint);
    mirror.position.set(sx, 0.92, -0.35);
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.08), chrome);
    stem.position.set(sx, 0.9, -0.28);
    g.add(mirror, stem);
  }

  const exMat = new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: 0.9, roughness: 0.25 });
  for (const sx of [-0.32, 0.32] as const) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.28, 10), exMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(sx, 0.38, -1.98);
    g.add(ex);
  }

  const wheelSpinners: THREE.Object3D[] = [];
  const wheelR = blueprint === "wide_super" ? 0.36 : 0.34;
  const trackW = blueprint === "wide_super" ? 1.78 : 1.68;
  const axle = blueprint === "wide_super" ? 2.15 : 2.0;
  const wheels: [number, number][] = [
    [-trackW / 2, axle * 0.52],
    [trackW / 2, axle * 0.52],
    [-trackW / 2, -axle * 0.52],
    [trackW / 2, -axle * 0.52],
  ];
  for (const [wx, wz] of wheels) {
    const wheel = createWheel(wx, wz, wheelR * 2);
    const spin = wheel.userData.spinGroup as THREE.Object3D;
    wheelSpinners.push(spin);
    g.add(wheel);
  }

  if (!opts?.forExport) {
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.35, 32), kartShadowMaterial());
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    shadow.renderOrder = 1;
    g.add(shadow);
  }

  return { group: g, wheelSpinners };
}