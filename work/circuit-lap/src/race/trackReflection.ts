import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { ReflectorForSSRPass } from "three/examples/jsm/objects/ReflectorForSSRPass.js";
import type { QualityProfile } from "@/lib/graphicsQuality";
import { TRACK_SAMPLES, TRACK_WIDTH } from "./types";
import type { TrackData } from "./track";

function duplicateRoadPositions(track: TrackData): {
  positions: Float32Array;
  indices: number[];
} {
  const half = TRACK_WIDTH / 2;
  const segments = TRACK_SAMPLES;
  const curve = track.curve;
  const positions: number[] = [];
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
    const lift = 0.095;
    const left = p
      .clone()
      .addScaledVector(right, -half)
      .addScaledVector(up, lift);
    const rightP = p
      .clone()
      .addScaledVector(right, half)
      .addScaledVector(up, lift);
    positions.push(left.x, left.y, left.z, rightP.x, rightP.y, rightP.z);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  return { positions: new Float32Array(positions), indices };
}

export interface TrackReflectionKit {
  group: THREE.Group;
  ssrGround: ReflectorForSSRPass | null;
}

export function addTrackReflection(
  track: TrackData,
  profile: QualityProfile
): TrackReflectionKit {
  const group = new THREE.Group();
  group.name = "TrackReflection";

  const { positions, indices } = duplicateRoadPositions(track);
  let ssrGround: ReflectorForSSRPass | null = null;

  if (profile.useSsr) {
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    ssrGround = new ReflectorForSSRPass(geom, {
      clipBias: 0.003,
      textureWidth: profile.reflectorTexture,
      textureHeight: profile.reflectorTexture,
      color: 0x888c98,
      useDepthTexture: true,
    });
    ssrGround.opacity = 0.35;
    ssrGround.maxDistance = 48;
    ssrGround.fresnel = true;
    ssrGround.renderOrder = 3;
    group.add(ssrGround);
  } else if (profile.reflectorStride > 0) {
    const tex = profile.reflectorTexture;
    for (let i = 0; i < TRACK_SAMPLES; i += profile.reflectorStride) {
      const j = (i + profile.reflectorStride) % TRACK_SAMPLES;
      if (j === i) continue;
      const pi = track.samples[i]!;
      const pj = track.samples[j]!;
      const tan = track.tangents[i]!.clone().normalize();
      const segLen = pi.distanceTo(pj);
      const mid = pi.clone().add(pj).multiplyScalar(0.5);
      const up = track.normals[i]!;
      const yaw = Math.atan2(tan.x, tan.z);
      const plane = new THREE.PlaneGeometry(TRACK_WIDTH * 1.02, Math.max(segLen, 1.2));
      const ref = new Reflector(plane, {
        clipBias: 0.003,
        textureWidth: tex,
        textureHeight: tex,
        color: 0x6a7078,
      });
      ref.rotation.x = -Math.PI / 2;
      ref.rotation.z = yaw;
      ref.position.copy(mid).addScaledVector(up, 0.1);
      ref.renderOrder = 3;
      group.add(ref);
    }
  }

  track.group.add(group);
  return { group, ssrGround };
}