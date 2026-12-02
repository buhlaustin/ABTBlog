import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { TrackData } from "./track";
import type { VehicleBody } from "./vehicle";
import { createRaceProgress, updateRaceProgress, buildCheckpoints } from "./checkpoints";
import { stepAiSplineDriver } from "./aiSplineDriver";
import { projectOnSpline } from "./raceSpline";
import { vehicleConfigFromAiSpec, AI_RIVALS } from "./aiProfiles";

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
    speed: 6,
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

describe("AI spline simulation", () => {
  it("rivals advance laps without reversing", () => {
    const track = ovalTrack();
    const checkpoints = buildCheckpoints(track);
    const rivals = AI_RIVALS.map((spec, i) => mockRival(spec, track, i));

    let reverseTicks = 0;
    for (let f = 0; f < 9000; f++) {
      const dt = 1 / 30;
      for (const v of rivals) {
        stepAiSplineDriver(v, track, dt, rivals, null);
        updateRaceProgress(v.raceProgress, track, checkpoints, v.x, v.z, v.heading, v.speed, dt);
        if (v.speed < -0.25) reverseTicks++;
      }
    }
    expect(reverseTicks).toBe(0);
    expect(rivals.every((v) => v.speed <= v.config.maxSpeed + 0.01)).toBe(true);
    const moved = rivals.filter((v) => v.raceProgress.raceDistance > 40).length;
    expect(moved).toBeGreaterThanOrEqual(1);
  });
});