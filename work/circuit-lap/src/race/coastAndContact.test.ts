import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createRaceProgress } from "./checkpoints";
import { stepAiSplineCoast } from "./aiSplineDriver";
import { resolveCarContactsWithAiLanes, minPairwiseCarDistance } from "./carContact";
import type { TrackData } from "./track";
import type { VehicleBody } from "./vehicle";

function mockTrack(totalLength = 352): TrackData {
  const samples: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];
  const lengths: number[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    samples.push(new THREE.Vector3(Math.cos(a) * 50, 0, Math.sin(a) * 38));
    tangents.push(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).normalize());
    lengths.push((totalLength * i) / 64);
  }
  return {
    curve: new THREE.CatmullRomCurve3(samples, true),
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

function stubAi(x: number, z: number, extra?: Partial<VehicleBody>): VehicleBody {
  const raceProgress = extra?.raceProgress ?? {
    ...createRaceProgress(350),
    finished: true,
    completedLaps: 3,
    nextCheckpoint: 1,
  };
  return {
    group: new THREE.Group(),
    config: { color: 0xff00ff, ai: true, maxSpeed: 24, accel: 12 },
    wheelSpinners: [],
    heading: 0,
    speed: 18,
    steer: 0,
    curveT: 0,
    lap: 3,
    finished: true,
    offTrack: false,
    aiStrandedSec: 0,
    aiProgressStall: 0,
    aiBehavior: "braking",
    aiDriveS: 350,
    aiLateral: 0,
    aiLastS: 350,
    aiStuckSec: 0,
    gridSlotIndex: 1,
    aiLaunchTimer: 3,
    aiCoastTimer: 0,
  ...extra,
    x,
    z,
    raceProgress,
  } as VehicleBody;
}

function stubPlayer(x: number, z: number): VehicleBody {
  return {
    group: new THREE.Group(),
    config: { color: 0xffffff, maxSpeed: 22, accel: 11 },
    wheelSpinners: [],
    x,
    z,
    heading: 0,
    speed: 0,
    steer: 0,
    curveT: 0,
    lap: 0,
    finished: false,
    offTrack: false,
    aiStrandedSec: 0,
    aiProgressStall: 0,
    aiBehavior: "racing",
    aiDriveS: 0,
    aiLateral: 0,
    aiLastS: 0,
    aiStuckSec: 0,
    gridSlotIndex: 0,
    aiLaunchTimer: 0,
    raceProgress: createRaceProgress(340),
  } as VehicleBody;
}

describe("stepAiSplineCoast", () => {
  it("keeps meaningful speed 10s after classification", () => {
    const track = mockTrack();
    const v = stubAi(0, 0);
    const dt = 1 / 60;
    for (let i = 0; i < 600; i++) {
      stepAiSplineCoast(v, track, dt);
    }
    expect(v.speed).toBeGreaterThan(2);
    expect(v.aiCoastTimer).toBeGreaterThanOrEqual(10);
  });
});

describe("resolveCarContactsWithAiLanes", () => {
  it("separates overlapping AI and player on the grid", () => {
    const track = mockTrack();
    const ai = stubAi(1, 1, { speed: 4, aiDriveS: 339, raceProgress: createRaceProgress(339) });
    ai.config.ai = true;
    ai.raceProgress.finished = false;
    const player = stubPlayer(1.2, 1.1);

    for (let i = 0; i < 8; i++) {
      resolveCarContactsWithAiLanes([ai], track, player);
    }
    const d = Math.hypot(ai.x - player.x, ai.z - player.z);
    expect(d).toBeGreaterThanOrEqual(4.5);
    expect(minPairwiseCarDistance([ai], player)).toBeGreaterThanOrEqual(4.5);
  });
});