import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createRaceProgress } from "./checkpoints";
import { stepAiOnTrack } from "./ai";
import { resolveCarContactsWithAiLanes } from "./carContact";
import { aiHasPassedLeader, PASS_CLEAR_DISTANCE } from "./aiBlocking";
import { forwardDeltaS, projectOnSpline } from "./raceSpline";
import { GRID_SLOTS, placeOnGrid } from "./gridLayout";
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

function stubPlayer(track: TrackData): VehicleBody {
  const g = placeOnGrid(track, GRID_SLOTS[0]!);
  return {
    group: new THREE.Group(),
    config: { color: 0xffffff, maxSpeed: 22, accel: 11 },
    wheelSpinners: [],
    x: g.x,
    z: g.z,
    heading: g.heading,
    speed: 0,
    steer: 0,
    curveT: 0,
    lap: 0,
    finished: false,
    offTrack: false,
    aiStrandedSec: 0,
    aiProgressStall: 0,
    aiBehavior: "racing",
    aiDriveS: g.splineS,
    aiLateral: g.lateral,
    aiLastS: g.splineS,
    aiStuckSec: 0,
    gridSlotIndex: 0,
    aiLaunchTimer: 0,
    raceProgress: createRaceProgress(g.splineS),
  } as VehicleBody;
}

function stubAi(track: TrackData, slotIndex: number, extra?: Partial<VehicleBody>): VehicleBody {
  const g = placeOnGrid(track, GRID_SLOTS[slotIndex] ?? GRID_SLOTS[1]!);
  const raceProgress = extra?.raceProgress ?? createRaceProgress(g.splineS);
  return {
    group: new THREE.Group(),
    config: { color: 0xff8844, ai: true, maxSpeed: 24, accel: 12, aggression: 0.9 },
    wheelSpinners: [],
    heading: g.heading,
    speed: 10,
    steer: 0,
    curveT: 0,
    lap: 0,
    finished: false,
    offTrack: false,
    aiStrandedSec: 0,
    aiProgressStall: 0,
    aiBehavior: "racing",
    aiDriveS: g.splineS,
    aiLateral: g.lateral,
    aiLastS: g.splineS,
    aiStuckSec: 0,
    gridSlotIndex: slotIndex,
    aiLaunchTimer: 4,
    aiBlockedSec: 0,
    x: g.x,
    z: g.z,
  ...extra,
    raceProgress,
  } as VehicleBody;
}

describe("blocked AI overtakes stationary player", () => {
  it("passes within 2s and stays clear of the rear bumper", () => {
    const track = mockTrack();
    const player = stubPlayer(track);
    const ai = stubAi(track, 1, { speed: 14, aiLaunchTimer: 4 });

    const dt = 1 / 60;
    let tailgating = 0;
    for (let f = 0; f < 120; f++) {
      stepAiOnTrack(ai, track, dt, true, [ai], player);
      resolveCarContactsWithAiLanes([ai], track, player);
      const d = Math.hypot(ai.x - player.x, ai.z - player.z);
      if (d < PASS_CLEAR_DISTANCE) tailgating += dt;
    }

    expect(aiHasPassedLeader(ai, player, track)).toBe(true);
    expect(tailgating).toBeLessThanOrEqual(2);
  });
});

describe("idle player 15s", () => {
  it("single trailing AI clears within 2s of contact and does not queue", () => {
    const track = mockTrack();
    const player = stubPlayer(track);
    const ai = stubAi(track, 1, { speed: 14, aiLaunchTimer: 4 });

    const dt = 1 / 60;
    let tailgateSec = 0;
    const playerS = projectOnSpline(track, player.x, player.z).s;
    for (let f = 0; f < 900; f++) {
      stepAiOnTrack(ai, track, dt, true, [ai], player);
      resolveCarContactsWithAiLanes([ai], track, player);
      const d = Math.hypot(ai.x - player.x, ai.z - player.z);
      const behind = forwardDeltaS(ai.aiDriveS, playerS, track.totalLength);
      if (behind > 0 && behind < 12 && d < PASS_CLEAR_DISTANCE) tailgateSec += dt;
    }

    expect(tailgateSec).toBeLessThanOrEqual(2.05);
    expect(aiHasPassedLeader(ai, player, track)).toBe(true);
  });
});