import { describe, expect, it } from "vitest";
import {
  CHECKPOINT_COUNT,
  crossedSplineInterval,
  createRaceProgress,
  updateRaceProgress,
  type CheckpointPlane,
} from "./checkpoints";
import type { TrackData } from "./track";
import * as THREE from "three";

function mockTrack(totalLength = 400): TrackData {
  const samples: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];
  const lengths: number[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    samples.push(new THREE.Vector3(Math.cos(a) * 50, 0, Math.sin(a) * 50));
    tangents.push(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).normalize());
    lengths.push((totalLength * i) / 64);
  }
  const curve = new THREE.CatmullRomCurve3(samples, true);
  return {
    curve,
    samples,
    tangents,
    normals: samples.map(() => new THREE.Vector3(0, 1, 0)),
    banks: samples.map(() => 0),
    lengths,
    totalLength,
    mesh: null as unknown as THREE.Mesh,
    barriers: null as unknown as THREE.InstancedMesh,
    startLine: null as unknown as THREE.Mesh,
    group: new THREE.Group(),
  };
}

describe("crossedSplineInterval", () => {
  it("detects forward crossing without wrap", () => {
    expect(crossedSplineInterval(10, 60, 40, 400)).toBe(true);
    expect(crossedSplineInterval(10, 30, 40, 400)).toBe(false);
  });

  it("detects wrap across finish", () => {
    expect(crossedSplineInterval(380, 15, 5, 400)).toBe(true);
  });
});

describe("checkpoint sequence", () => {
  it("does not count lap before cp1", () => {
    const track = mockTrack();
    const checkpoints: CheckpointPlane[] = [];
    for (let i = 0; i < CHECKPOINT_COUNT; i++) {
      checkpoints.push({ index: i, s: (track.totalLength * i) / CHECKPOINT_COUNT, t: i / CHECKPOINT_COUNT });
    }
    const prog = createRaceProgress(0);
    const hit0 = updateRaceProgress(prog, track, checkpoints, 50, 0, 0, 22, 0.05);
    expect(hit0.lapCompleted).toBe(false);
    expect(prog.completedLaps).toBe(0);
  });
});