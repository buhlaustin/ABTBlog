import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createRaceProgress } from "./checkpoints";
import { stepAiSplineCoast } from "./aiSplineDriver";
import {
  resolveCarContactsWithAiLanes,
  minPairwiseCarDistance,
  MIN_CAR_CENTER_GAP,
} from "./carContact";
import {
  GRID_SLOTS,
  getFinishLineS,
  minGridPairwiseDistance,
  placeOnGrid,
} from "./gridLayout";
import { wrapSplineS } from "./raceSpline";
import { sampleAtS } from "./raceSpline";
import { stepAiOnTrack } from "./ai";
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

function stubAiFromGrid(
  track: TrackData,
  slotIndex: number,
  extra?: Partial<VehicleBody>
): VehicleBody {
  const slot = GRID_SLOTS[slotIndex] ?? GRID_SLOTS[0]!;
  const g = placeOnGrid(track, slot);
  const raceProgress = extra?.raceProgress ?? createRaceProgress(g.splineS);
  return {
    group: new THREE.Group(),
    config: { color: 0xff00ff, ai: true, maxSpeed: 24, accel: 12 },
    wheelSpinners: [],
    heading: g.heading,
    speed: 0,
    steer: 0,
    curveT: g.splineS / track.totalLength,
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
    x: g.x,
    z: g.z,
  ...extra,
    raceProgress,
  } as VehicleBody;
}

function stubPlayerFromGrid(track: TrackData): VehicleBody {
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
    curveT: g.splineS / track.totalLength,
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

describe("stepAiSplineCoast", () => {
  it("keeps meaningful speed 10s after classification", () => {
    const track = mockTrack();
    const v = stubAiFromGrid(track, 1, {
      speed: 18,
      raceProgress: {
        ...createRaceProgress(350),
        finished: true,
        completedLaps: 3,
        nextCheckpoint: 1,
      },
      aiCoastTimer: 0,
    });
    const dt = 1 / 60;
    for (let i = 0; i < 600; i++) {
      stepAiSplineCoast(v, track, dt);
    }
    expect(v.speed).toBeGreaterThan(2);
    expect(v.aiCoastTimer).toBeGreaterThanOrEqual(10);
  });
});

describe("grid spacing", () => {
  it("no grid slots within contact range at t=0", () => {
    const track = mockTrack();
    expect(minGridPairwiseDistance(track)).toBeGreaterThanOrEqual(MIN_CAR_CENTER_GAP);
  });
});

describe("player ahead of AI", () => {
  it("never overlaps during 5s launch chase", () => {
    const track = mockTrack();
    const player = stubPlayerFromGrid(track);
    const finishS = getFinishLineS(track);
    const aiS = wrapSplineS(finishS - GRID_SLOTS[0]!.backMeters - MIN_CAR_CENTER_GAP - 0.3, track.totalLength);
    const sample = sampleAtS(track, aiS);
    const ai = stubAiFromGrid(track, 2, {
      speed: 8,
      aiLaunchTimer: 5,
      aiDriveS: aiS,
      aiLateral: 0,
      aiLastS: aiS,
      x: sample.point.x,
      z: sample.point.z,
      heading: Math.atan2(sample.tangent.x, sample.tangent.z),
    });

    const dt = 1 / 60;
    const tolerance = 0.08;
    for (let f = 0; f < 300; f++) {
      stepAiOnTrack(ai, track, dt, true, [ai], player);
      resolveCarContactsWithAiLanes([ai], track, player);
      const d = minPairwiseCarDistance([ai], player);
      expect(d).toBeGreaterThanOrEqual(MIN_CAR_CENTER_GAP - tolerance);
    }
  });
});