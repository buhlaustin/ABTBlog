import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { VehicleBody } from "./vehicle";

const TARGET_LENGTH = 4.25;

export function heroCarUrl(): string {
  const base = import.meta.env.BASE_URL ?? "/";
  return `${base}models/hero-car.glb`;
}

function findWheelSpinners(root: THREE.Object3D): THREE.Object3D[] {
  const spinners: THREE.Object3D[] = [];
  root.traverse((obj) => {
    if (obj.name.startsWith("wheel_spin_")) spinners.push(obj);
    else if (obj.userData?.spinGroup instanceof THREE.Object3D) spinners.push(obj.userData.spinGroup);
  });
  return spinners;
}

function normalizeHeroRoot(root: THREE.Group): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const len = Math.max(size.x, size.y, size.z);
  const scale = TARGET_LENGTH / (len || 1);
  root.position.sub(center);
  root.scale.setScalar(scale);
}

function applyPaint(root: THREE.Object3D, color: number, emissive?: number): void {
  const paint = new THREE.MeshPhysicalMaterial({
    color,
    emissive: emissive ?? 0x000000,
    emissiveIntensity: emissive ? 0.1 : 0,
    roughness: 0.09,
    metalness: 0.82,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 2.4,
  });
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const name = obj.name.toLowerCase();
    if (name.includes("glass") || name.includes("window")) return;
    if (name.includes("tire") || name.includes("wheel") || name.includes("brake")) return;
    if (name.includes("light") || name.includes("lamp") || name.includes("tail")) return;
    if (name.includes("shadow")) {
      obj.visible = false;
      return;
    }
    obj.material = paint;
    obj.castShadow = true;
    obj.receiveShadow = true;
  });
}

export async function loadHeroCarGroup(color: number, emissive?: number): Promise<{
  model: THREE.Group;
  wheelSpinners: THREE.Object3D[];
}> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(heroCarUrl());
  const root = gltf.scene as THREE.Group;
  normalizeHeroRoot(root);
  applyPaint(root, color, emissive);
  const model = new THREE.Group();
  model.name = "HeroCarMount";
  model.add(root);
  return { model, wheelSpinners: findWheelSpinners(root) };
}

export async function mountHeroGlbOnVehicle(vehicle: VehicleBody): Promise<boolean> {
  try {
    const { model, wheelSpinners } = await loadHeroCarGroup(
      vehicle.config.color,
      vehicle.config.emissive
    );
    const stale = [...vehicle.group.children];
    for (const c of stale) {
      vehicle.group.remove(c);
      c.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) m.dispose();
        }
      });
    }
    vehicle.group.add(model);
    vehicle.wheelSpinners = wheelSpinners.length > 0 ? wheelSpinners : vehicle.wheelSpinners;
    return true;
  } catch {
    return false;
  }
}