import type { TrackData } from "./track";
import { forwardDeltaS, wrapSplineS } from "./raceSpline";
import type { VehicleBody } from "./vehicle";

const BODY_RADIUS = 2.35;
const MIN_SPLINE_GAP = 4.2;
const PUSH_STRENGTH = 0.42;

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
      if (dist > BODY_RADIUS * 2.2 || dist < 1e-4) continue;

      const overlap = BODY_RADIUS * 2 - dist;
      const nx = dx / dist;
      const nz = dz / dist;
      const push = overlap * PUSH_STRENGTH;
      a.x -= nx * push;
      a.z -= nz * push;
      b.x += nx * push;
      b.z += nz * push;

      const damp = 0.82 + overlap * 0.04;
      a.speed *= damp;
      b.speed *= damp;

      if (isAi(a) && isAi(b)) {
        const sa = splineS(a, L);
        const sb = splineS(b, L);
        const gap = forwardDeltaS(sa, sb, L);
        const aDone = a.raceProgress.finished;
        const bDone = b.raceProgress.finished;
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
        if (aDone || bDone) {
          const latPush = overlap * 0.35;
          if (aDone && !bDone) {
            a.aiLateral += (a.x - b.x) * latPush * 0.02;
          }
          if (bDone && !aDone) {
            b.aiLateral += (b.x - a.x) * latPush * 0.02;
          }
        }
      } else {
        const ai = isAi(a) ? a : isAi(b) ? b : null;
        const human = isAi(a) ? b : a;
        if (ai && human) {
          human.speed *= damp;
          ai.speed = Math.min(ai.speed, Math.max(8, human.speed * 0.94));
        }
      }
    }
  }
}