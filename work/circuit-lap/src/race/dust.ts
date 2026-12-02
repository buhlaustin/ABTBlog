import * as THREE from "three";

const COUNT = 96;

export class DustParticles {
  readonly object: THREE.Points;
  private positions: Float32Array;
  private velocities: Float32Array;
  private life: Float32Array;
  private next = 0;

  constructor() {
    this.positions = new Float32Array(COUNT * 3);
    this.velocities = new Float32Array(COUNT * 3);
    this.life = new Float32Array(COUNT);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xc8b89a,
      size: 0.45,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.object = new THREE.Points(geom, mat);
    this.object.frustumCulled = false;
    this.object.renderOrder = 5;
  }

  emit(x: number, y: number, z: number, heading: number, speed: number, rate: number): void {
    const bursts = Math.max(1, Math.floor(rate));
    const backX = -Math.sin(heading);
    const backZ = -Math.cos(heading);
    for (let b = 0; b < bursts; b++) {
      const i = this.next++ % COUNT;
      const ix = i * 3;
      const j = (Math.random() - 0.5) * 1.4;
      const k = (Math.random() - 0.5) * 1.4;
      this.positions[ix] = x + backX * 0.8 + j;
      this.positions[ix + 1] = y + 0.15 + Math.random() * 0.2;
      this.positions[ix + 2] = z + backZ * 0.8 + k;
      this.velocities[ix] = backX * speed * 0.15 + (Math.random() - 0.5) * 2;
      this.velocities[ix + 1] = 0.6 + Math.random() * 1.2;
      this.velocities[ix + 2] = backZ * speed * 0.15 + (Math.random() - 0.5) * 2;
      this.life[i] = 0.45 + Math.random() * 0.35;
    }
    this.object.geometry.attributes.position!.needsUpdate = true;
  }

  update(dt: number): void {
    for (let i = 0; i < COUNT; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const ix = i * 3;
      this.positions[ix] += this.velocities[ix] * dt;
      this.positions[ix + 1] += this.velocities[ix + 1] * dt;
      this.positions[ix + 2] += this.velocities[ix + 2] * dt;
      this.velocities[ix + 1] -= 2.5 * dt;
    }
    this.object.geometry.attributes.position!.needsUpdate = true;
    const mat = this.object.material as THREE.PointsMaterial;
    mat.opacity = 0.5 + Math.sin(performance.now() * 0.002) * 0.05;
  }
}