import { describe, expect, it } from "vitest";
import {
  CHECKPOINT_COUNT,
  buildCheckpoints,
  createRaceProgress,
  crossedSplineInterval,
  updateRaceProgressArcLength,
} from "./checkpoints";
import { getFinishLineS } from "./gridLayout";
import * as THREE from "three";
import type { TrackData } from "./track";

function ovalTrack(totalLength = 353): TrackData {
  const samples: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];
  const lengths: number[] = [];
  const n = 64;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    samples.push(new THREE.Vector3(Math.cos(a) * 50, 0, Math.sin(a) * 38));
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

describe("finish at start line (CP0)", () => {
  it("counts a lap when crossing CP0 after CP15", () => {
    const track = ovalTrack();
    const checkpoints = buildCheckpoints(track);
    const finishS = getFinishLineS(track);
    const cp15 = checkpoints[CHECKPOINT_COUNT - 1]!;
    const cp0 = checkpoints[0]!;

    expect(Math.abs(cp0.s - finishS)).toBeLessThan(0.5);

    const prog = createRaceProgress(finishS - 10);
    prog.nextCheckpoint = CHECKPOINT_COUNT - 1;
    prog.lapTimingArmed = true;

    let hit = updateRaceProgressArcLength(prog, track, checkpoints, cp15.s, 12, 0.05);
    expect(hit.checkpointHit).toBe(CHECKPOINT_COUNT - 1);
    expect(prog.nextCheckpoint).toBe(0);
    expect(prog.completedLaps).toBe(0);

    const last = prog.lastSplineS;
    hit = updateRaceProgressArcLength(prog, track, checkpoints, cp0.s + 0.02, 12, 0.05);
    expect(crossedSplineInterval(last, cp0.s, cp0.s, track.totalLength) || hit.lapCompleted).toBe(true);
    expect(prog.completedLaps).toBe(1);
  });
});