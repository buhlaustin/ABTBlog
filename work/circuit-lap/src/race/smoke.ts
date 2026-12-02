import * as THREE from "three";

const COUNT = 120;

export class TireSmoke {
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
      color: 0xe8ecf0,
      size: 0.75,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.object = new THREE.Points(geom, mat);
    this.object.frustumCulled = false;
    this.object.renderOrder = 6;
  }

  emitDrift(x: number, y: number, z: number, heading: number, steer: number, speed: number): void {
    if (Math.abs(steer) < 0.25 || speed < 10) return;
    const bursts = 2 + Math.floor(Math.abs(steer) * 3);
    const side = Math.sign(steer);
    const sx = Math.cos(heading) * side;
    const sz = -Math.sin(heading) * side;
    for (let b = 0; b < bursts; b++) {
      const i = this.next++ % COUNT;
      const ix = i * 3;
      this.positions[ix] = x + sx * 0.9 + (Math.random() - 0.5) * 0.5;
      this.positions[ix + 1] = y + 0.12;
      this.positions[ix + 2] = z + sz * 0.9 + (Math.random() - 0.5) * 0.5;
      this.velocities[ix] = (Math.random() - 0.5) * 1.5;
      this.velocities[ix + 1] = 0.8 + Math.random() * 1.5;
      this.velocities[ix + 2] = (Math.random() - 0.5) * 1.5;
      this.life[i] = 0.7 + Math.random() * 0.5;
    }
    this.object.geometry.attributes.position!.needsUpdate = true;
  }

  update(dt: number): void {
    for (let i = 0; i < COUNT; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt * 0.9;
      const ix = i * 3;
      this.positions[ix] += this.velocities[ix] * dt;
      this.positions[ix + 1] += this.velocities[ix + 1] * dt;
      this.positions[ix + 2] += this.velocities[ix + 2] * dt;
      this.velocities[ix + 1] += 0.6 * dt;
    }
    this.object.geometry.attributes.position!.needsUpdate = true;
    const mat = this.object.material as THREE.PointsMaterial;
    mat.opacity = 0.42 + Math.min(0.15, performance.now() * 0.00001);
  }
}