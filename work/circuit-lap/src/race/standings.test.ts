import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildCheckpoints } from "./checkpoints";
import { TOTAL_LAPS } from "./types";
import { standingScore } from "./standings";
import type { TrackData } from "./track";
import type { VehicleBody } from "./vehicle";
import { createRaceProgress } from "./checkpoints";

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

function stubVehicle(partial: Partial<VehicleBody> & { aiDriveS: number }): VehicleBody {
  const raceProgress = partial.raceProgress ?? createRaceProgress(partial.aiDriveS);
  return {
    group: new THREE.Group(),
    config: { color: 0xffffff, ai: true, maxSpeed: 24, accel: 12 },
    wheelSpinners: [],
    x: 0,
    z: 0,
    heading: 0,
    speed: 10,
    steer: 0,
    curveT: 0,
    lap: 0,
    finished: false,
    offTrack: false,
    aiStrandedSec: 0,
    aiProgressStall: 0,
    aiBehavior: "racing",
    aiLateral: 0,
    aiLastS: partial.aiDriveS,
    aiStuckSec: 0,
    gridSlotIndex: 1,
    aiLaunchTimer: 2,
  ...partial,
    raceProgress,
    aiDriveS: partial.aiDriveS,
  } as VehicleBody;
}

describe("standingScore", () => {
  it("ranks car on final straight (next cp 0) ahead of mid-lap rival", () => {
    const track = mockTrack();
    const checkpoints = buildCheckpoints(track);
    const onFinalStraight = stubVehicle({
      aiDriveS: 348,
      raceProgress: {
        ...createRaceProgress(348),
        nextCheckpoint: 0,
        completedLaps: 0,
        lapTimingArmed: true,
      },
    });
    const midLap = stubVehicle({
      aiDriveS: 120,
      raceProgress: {
        ...createRaceProgress(120),
        nextCheckpoint: 5,
        completedLaps: 0,
      },
    });
    expect(standingScore(onFinalStraight, track, checkpoints)).toBeGreaterThan(
      standingScore(midLap, track, checkpoints)
    );
  });

  it("finished cars outrank active cars with fewer laps", () => {
    const track = mockTrack();
    const checkpoints = buildCheckpoints(track);
    const finished = stubVehicle({
      aiDriveS: 12,
      raceProgress: {
        ...createRaceProgress(12),
        nextCheckpoint: 1,
        completedLaps: TOTAL_LAPS,
        finished: true,
      },
      finishOrder: 0,
    });
    const racing = stubVehicle({
      aiDriveS: 340,
      raceProgress: {
        ...createRaceProgress(340),
        nextCheckpoint: 14,
        completedLaps: 2,
      },
    });
    expect(standingScore(finished, track, checkpoints)).toBeGreaterThan(
      standingScore(racing, track, checkpoints)
    );
  });
});