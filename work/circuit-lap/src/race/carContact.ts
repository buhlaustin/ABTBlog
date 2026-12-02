import type { TrackData } from "./track";
import { forwardDeltaS, wrapSplineS } from "./raceSpline";
import type { VehicleBody } from "./vehicle";
import { absorbAiLateralFromWorld } from "./aiSplineDriver";

const BODY_RADIUS = 2.55;
const DETECT_RANGE = BODY_RADIUS * 2.05;
const MIN_SPLINE_GAP = 4.2;
const PUSH_STRENGTH = 0.52;

function isAi(v: VehicleBody): boolean {
  return v.config.ai === true;
}

function splineS(v: VehicleBody, L: number): number {
  return wrapSplineS(v.config.ai ? v.aiDriveS : v.raceProgress.splineS, L);
}

export function resolveCarContacts(
  cars: VehicleBody[],
  track: TrackData,
  player: VehicleBody | null
): void {
  const L = track.totalLength;
  const all = player ? [...cars, player] : cars;

  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i]!;
      const b = all[j]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist > DETECT_RANGE || dist < 1e-4) continue;

      const overlap = BODY_RADIUS * 2 - dist;
      const nx = dx / dist;
      const nz = dz / dist;
      const push = overlap * PUSH_STRENGTH;
      a.x -= nx * push;
      a.z -= nz * push;
      b.x += nx * push;
      b.z += nz * push;

      const aDone = a.raceProgress.finished;
      const bDone = b.raceProgress.finished;
      const bothDone = aDone && bDone;

      if (!bothDone) {
        const damp = 0.88 + overlap * 0.03;
        a.speed *= damp;
        b.speed *= damp;
      }

      if (isAi(a) && isAi(b)) {
        const sa = splineS(a, L);
        const sb = splineS(b, L);
        const gap = forwardDeltaS(sa, sb, L);
        if (gap > 0 && gap < MIN_SPLINE_GAP && !aDone) {
          a.aiDriveS = wrapSplineS(sb - MIN_SPLINE_GAP, L);
          a.speed = Math.min(a.speed, b.speed * 0.92);
        } else if (gap <= 0) {
          const back = forwardDeltaS(sb, sa, L);
          if (back > 0 && back < MIN_SPLINE_GAP && !bDone) {
            b.aiDriveS = wrapSplineS(sa - MIN_SPLINE_GAP, L);
            b.speed = Math.min(b.speed, a.speed * 0.92);
          }
        }
        if (bothDone) {
          const latPush = overlap * 0.55;
          if (Math.abs(a.aiLateral - b.aiLateral) < 1.5) {
            a.aiLateral += a.gridSlotIndex >= b.gridSlotIndex ? latPush * 0.35 : -latPush * 0.35;
            b.aiLateral += b.gridSlotIndex >= a.gridSlotIndex ? latPush * 0.35 : -latPush * 0.35;
          }
        }
      } else {
        const ai = isAi(a) ? a : isAi(b) ? b : null;
        const human = isAi(a) ? b : a;
        if (ai && human) {
          if (!ai.raceProgress.finished) {
            ai.speed = Math.min(ai.speed, Math.max(human.speed + 2, 6));
          }
        }
      }
    }
  }
}

/** Run contact and bake separation into AI lane offsets (survives next spline snap). */
export function resolveCarContactsWithAiLanes(
  cars: VehicleBody[],
  track: TrackData,
  player: VehicleBody | null
): void {
  resolveCarContacts(cars, track, player);
  for (const v of cars) {
    if (v.config.ai) absorbAiLateralFromWorld(v, track);
  }
}

export function minPairwiseCarDistance(cars: VehicleBody[], player: VehicleBody | null): number {
  const all = player ? [...cars, player] : cars;
  let min = Infinity;
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const d = Math.hypot(all[j]!.x - all[i]!.x, all[j]!.z - all[i]!.z);
      min = Math.min(min, d);
    }
  }
  return min;
}