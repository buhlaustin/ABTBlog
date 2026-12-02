import RAPIER from "@dimforge/rapier3d-compat";
import type { Vector3 } from "three";
import { TRACK_WIDTH } from "./types";
import type { VehicleBody } from "./vehicle";

const CAR_HALF_X = 0.7;
const CAR_HALF_Y = 0.35;
const CAR_HALF_Z = 1.15;

export class RacePhysics {
  private world: RAPIER.World | null = null;
  private playerBody: RAPIER.RigidBody | null = null;
  private ready = false;

  async init(): Promise<void> {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    this.ready = true;
  }

  isReady(): boolean {
    return this.ready;
  }

  buildBarrierWalls(
    samples: Vector3[],
    tangents: Vector3[],
    step = 2
  ): void {
    if (!this.world) return;
    const half = TRACK_WIDTH / 2 + 0.85;
    const halfX = 0.35;
    const halfY = 0.6;
    const halfZ = 0.65;
    for (let i = 0; i < samples.length; i += step) {
      const p = samples[i]!;
      const tan = tangents[i]!;
      const right = { x: -tan.z, y: 0, z: tan.x };
      const len = Math.hypot(right.x, right.z) || 1;
      right.x /= len;
      right.z /= len;
      const yaw = Math.atan2(tan.x, tan.z);
      for (const sign of [-1, 1] as const) {
        const x = p.x + right.x * half * sign;
        const z = p.z + right.z * half * sign;
        const y = p.y + 0.55;
        const desc = RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z);
        const body = this.world.createRigidBody(desc);
        const rot = new RAPIER.Quaternion(0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2));
        body.setRotation(rot, true);
        this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(halfX, halfY, halfZ).setRestitution(0.15).setFriction(0.9),
          body
        );
      }
    }
  }

  createPlayerBody(x: number, z: number, heading: number): void {
    if (!this.world) return;
    if (this.playerBody) {
      this.world.removeRigidBody(this.playerBody);
      this.playerBody = null;
    }
    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, 0.55, z)
      .setLinearDamping(0.4)
      .setAngularDamping(3)
      .enabledRotations(false, true, false);
    this.playerBody = this.world.createRigidBody(desc);
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(CAR_HALF_X, CAR_HALF_Y, CAR_HALF_Z)
        .setRestitution(0.08)
        .setFriction(0.85),
      this.playerBody
    );
    const q = new RAPIER.Quaternion(0, Math.sin(heading / 2), 0, Math.cos(heading / 2));
    this.playerBody.setRotation(q, true);
  }

  syncPlayerBody(v: VehicleBody): void {
    if (!this.playerBody) return;
    this.playerBody.setTranslation({ x: v.x, y: 0.55, z: v.z }, true);
    const q = new RAPIER.Quaternion(0, Math.sin(v.heading / 2), 0, Math.cos(v.heading / 2));
    this.playerBody.setRotation(q, true);
    this.playerBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
  }

  stepPlayer(v: VehicleBody): void {
    if (!this.world || !this.playerBody) return;
    const q = new RAPIER.Quaternion(0, Math.sin(v.heading / 2), 0, Math.cos(v.heading / 2));
    this.playerBody.setRotation(q, true);
    const vx = Math.sin(v.heading) * v.speed;
    const vz = Math.cos(v.heading) * v.speed;
    this.playerBody.setLinvel({ x: vx, y: 0, z: vz }, true);
  }

  simulate(dt: number): void {
    if (!this.world) return;
    this.world.timestep = Math.min(0.05, dt);
    this.world.step();
  }

  pullPlayer(v: VehicleBody): void {
    if (!this.playerBody) return;
    const t = this.playerBody.translation();
    const lv = this.playerBody.linvel();
    v.x = t.x;
    v.z = t.z;
    const fwdX = Math.sin(v.heading);
    const fwdZ = Math.cos(v.heading);
    let along = lv.x * fwdX + lv.z * fwdZ;
    along = Math.max(-v.config.maxSpeed * 0.35, Math.min(v.config.maxSpeed, along));
    v.speed = along;
  }

  dispose(): void {
    if (this.world) {
      this.world.free();
      this.world = null;
    }
    this.playerBody = null;
    this.ready = false;
  }
}