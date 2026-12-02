import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { TrackData } from "./track";
import type { VehicleBody } from "./vehicle";
import { buildCheckpoints, createRaceProgress, updateRaceProgressArcLength } from "./checkpoints";
import { stepAiSplineDriver } from "./aiSplineDriver";
import { AI_RIVALS, vehicleConfigFromAiSpec } from "./aiProfiles";
import { projectOnSpline } from "./raceSpline";
import { TOTAL_LAPS } from "./types";

function ovalTrack(totalLength = 520): TrackData {
  const samples: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];
  const lengths: number[] = [];
  const n = 128;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    samples.push(new THREE.Vector3(Math.cos(a) * 55, 0, Math.sin(a) * 38));
    tangents.push(new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).normalize());
    lengths.push((totalLength * i) / n);
  }
  return {
    curve: new THREE.CatmullRomCurve3(samples, true, "centripetal", 0.5),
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

function mockRival(spec: (typeof AI_RIVALS)[0], track: TrackData, index: number): VehicleBody {
  const p = track.samples[index * 5]!;
  const tan = track.tangents[index * 5]!;
  const proj = projectOnSpline(track, p.x, p.z);
  return {
    group: new THREE.Group(),
    config: vehicleConfigFromAiSpec(spec),
    wheelSpinners: [],
    x: p.x,
    z: p.z,
    heading: Math.atan2(tan.x, tan.z),
    speed: 0,
    steer: 0,
    curveT: proj.s / track.totalLength,
    laneOffset: spec.laneOffset,
    raceProgress: createRaceProgress(proj.s),
    lap: 0,
    finished: false,
    offTrack: false,
    aiStrandedSec: 0,
    aiProgressStall: 0,
    aiBehavior: "racing",
    aiDriveS: proj.s,
    aiLateral: spec.laneOffset,
    aiLastS: proj.s,
    aiStuckSec: 0,
    gridSlotIndex: index + 1,
    aiLaunchTimer: 0,
  };
}

describe("QA: AI completes three laps", () => {
  it("all three rivals finish on oval", () => {
    const track = ovalTrack(520);
    const checkpoints = buildCheckpoints(track);
    const rivals = AI_RIVALS.map((spec, i) => mockRival(spec, track, i));
    const dt = 1 / 30;

    for (let f = 0; f < 14_000; f++) {
      for (const v of rivals) {
        if (v.finished) continue;
        stepAiSplineDriver(v, track, dt, rivals, null);
        const prog = updateRaceProgressArcLength(v.raceProgress, track, checkpoints, v.aiDriveS, v.speed, dt);
        v.lap = v.raceProgress.completedLaps;
        v.finished = v.raceProgress.finished;
        if (prog.lapCompleted) v.lap = v.raceProgress.completedLaps;
      }
    }

    expect(rivals.every((v) => v.raceProgress.completedLaps >= TOTAL_LAPS)).toBe(true);
    expect(rivals.every((v) => v.finished)).toBe(true);
    expect(rivals.every((v) => v.speed >= 0)).toBe(true);
  });
});