import * as THREE from "three";
import type { TrackData } from "./track";
import type { CheckpointPlane } from "./checkpoints";
import { TRACK_WIDTH } from "./types";
import type { VehicleBody } from "./vehicle";

export class RaceDebugOverlay {
  readonly group = new THREE.Group();
  private enabled = false;
  private centerline: THREE.Line | null = null;
  private corridor: THREE.LineSegments | null = null;
  private cpMarkers: THREE.Group | null = null;
  private targetLines: THREE.LineSegments | null = null;

  constructor() {
    this.group.visible = false;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  toggle(): boolean {
    this.enabled = !this.enabled;
    this.group.visible = this.enabled;
    return this.enabled;
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.group.visible = on;
  }

  buildStatic(track: TrackData, checkpoints: CheckpointPlane[]): void {
    this.dispose();

    const centerPts: number[] = [];
    for (const p of track.samples) centerPts.push(p.x, p.y + 0.15, p.z);
    const centerGeom = new THREE.BufferGeometry();
    centerGeom.setAttribute("position", new THREE.Float32BufferAttribute(centerPts, 3));
    this.centerline = new THREE.Line(
      centerGeom,
      new THREE.LineBasicMaterial({ color: 0x44ff88, transparent: true, opacity: 0.85 })
    );
    this.group.add(this.centerline);

    const half = TRACK_WIDTH / 2 - 0.6;
    const cor: number[] = [];
    for (let i = 0; i < track.samples.length; i++) {
      const p = track.samples[i]!;
      const tan = track.tangents[i]!.clone().normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x);
      for (const sign of [-1, 1]) {
        const q = p.clone().addScaledVector(right, half * sign);
        cor.push(q.x, q.y + 0.12, q.z);
      }
    }
    const corGeom = new THREE.BufferGeometry();
    corGeom.setAttribute("position", new THREE.Float32BufferAttribute(cor, 3));
    this.corridor = new THREE.LineSegments(
      corGeom,
      new THREE.LineBasicMaterial({ color: 0xff8844, transparent: true, opacity: 0.35 })
    );
    this.group.add(this.corridor);

    this.cpMarkers = new THREE.Group();
    const disc = new THREE.RingGeometry(0.5, 0.9, 20);
    for (const cp of checkpoints) {
      const t = cp.t;
      const p = track.curve.getPointAt(t);
      const m = new THREE.Mesh(
        disc,
        new THREE.MeshBasicMaterial({ color: 0x66aaff, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(p.x, p.y + 0.2, p.z);
      this.cpMarkers.add(m);
    }
    this.group.add(this.cpMarkers);

    this.targetLines = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0xffff66 })
    );
    this.group.add(this.targetLines);
  }

  updateDynamics(rivals: VehicleBody[], debugTargets: { x: number; z: number }[]): void {
    if (!this.enabled || !this.targetLines) return;
    const pos: number[] = [];
    rivals.forEach((v, i) => {
      const tgt = debugTargets[i];
      if (!tgt) return;
      pos.push(v.x, 0.35, v.z, tgt.x, 0.35, tgt.z);
    });
    this.targetLines.geometry.dispose();
    this.targetLines.geometry = new THREE.BufferGeometry();
    this.targetLines.geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  }

  dispose(): void {
    this.centerline?.geometry.dispose();
    this.corridor?.geometry.dispose();
    this.targetLines?.geometry.dispose();
    this.group.clear();
    this.centerline = null;
    this.corridor = null;
    this.cpMarkers = null;
    this.targetLines = null;
  }
}