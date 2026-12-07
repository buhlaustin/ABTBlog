import type { TrackData } from "./track";
import { forwardDeltaS, projectOnSpline, wrapSplineS } from "./raceSpline";
import type { VehicleBody } from "./vehicle";
import { clampAiLateral, syncAiWorldFromSpline } from "./aiSplineDriver";
import { isSlowLeader, pickPassLane } from "./aiBlocking";
import { MIN_GRID_CENTER_GAP } from "./gridLayout";

export const MIN_CAR_CENTER_GAP = MIN_GRID_CENTER_GAP;
export const BODY_RADIUS = MIN_CAR_CENTER_GAP / 2;
const DETECT_RANGE = MIN_CAR_CENTER_GAP * 1.04;

function isAi(v: VehicleBody): boolean {
  return v.config.ai === true;
}

function splineS(v: VehicleBody, track: TrackData, L: number): number {
  if (v.config.ai) return wrapSplineS(v.aiDriveS, L);
  return projectOnSpline(track, v.x, v.z).s;
}

function leaderSpeed(v: VehicleBody): number {
  return Math.max(0, v.speed);
}

function isPlayer(v: VehicleBody): boolean {
  return !v.config.ai;
}

export function snapAiPoseFromWorld(ai: VehicleBody, track: TrackData): void {
  const L = track.totalLength;
  const proj = projectOnSpline(track, ai.x, ai.z);
  const snapBack = forwardDeltaS(proj.s, ai.aiDriveS, L);
  if (snapBack > 0.35 && !ai.raceProgress.finished) {
    ai.aiLateral = clampAiLateral(proj.lateral);
  } else {
    ai.aiDriveS = proj.s;
    ai.aiLateral = clampAiLateral(proj.lateral);
  }
  syncAiWorldFromSpline(ai, track);
}

function separateCenters(
  ax: number,
  az: number,
  bx: number,
  bz: number
): { ax: number; az: number; bx: number; bz: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const dist = Math.hypot(dx, dz);
  if (dist >= MIN_CAR_CENTER_GAP || dist < 1e-6) return { ax, az, bx, bz };
  const ux = dx / dist;
  const uz = dz / dist;
  const push = (MIN_CAR_CENTER_GAP - dist) * 0.5;
  return {
    ax: ax - ux * push,
    az: az - uz * push,
    bx: bx + ux * push,
    bz: bz + uz * push,
  };
}

function enforceFollowerGap(
  follower: VehicleBody,
  leader: VehicleBody,
  track: TrackData
): void {
  if (!isAi(follower) || follower.raceProgress.finished) return;
  if (isPlayer(leader) && isSlowLeader(leader)) return;
  const L = track.totalLength;
  const leaderPos = splineS(leader, track, L);
  const gap = forwardDeltaS(follower.aiDriveS, leaderPos, L);
  if (gap <= 0 || gap >= MIN_CAR_CENTER_GAP) return;

  follower.aiDriveS = wrapSplineS(leaderPos - MIN_CAR_CENTER_GAP, L);
  follower.speed = Math.min(follower.speed, leaderSpeed(leader) * 0.75);
  syncAiWorldFromSpline(follower, track);
}

function shouldSplineClampAiBehind(leader: VehicleBody): boolean {
  if (isPlayer(leader) && isSlowLeader(leader)) return false;
  return true;
}

function nudgeAiAroundSlowPlayer(ai: VehicleBody, player: VehicleBody, track: TrackData): void {
  const L = track.totalLength;
  const pProj = projectOnSpline(track, player.x, player.z);
  const gap = forwardDeltaS(ai.aiDriveS, pProj.s, L);
  if (gap <= 0 || gap > 14) return;
  ai.aiLateral = clampAiLateral(pickPassLane(ai.aiLateral, pProj.lateral));
  const latClear = Math.abs(ai.aiLateral - pProj.lateral) > 2.8;
  if (latClear) {
    ai.speed = Math.max(ai.speed, 8);
  }
  if (latClear) {
    ai.aiDriveS = wrapSplineS(Math.max(ai.aiDriveS, pProj.s + 3), L);
  }
  syncAiWorldFromSpline(ai, track);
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
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      if (dist >= DETECT_RANGE) continue;

      const aDone = a.raceProgress.finished;
      const bDone = b.raceProgress.finished;
      const bothDone = aDone && bDone;

      const sep = separateCenters(a.x, a.z, b.x, b.z);
      a.x = sep.ax;
      a.z = sep.az;
      b.x = sep.bx;
      b.z = sep.bz;

      if (isAi(a)) snapAiPoseFromWorld(a, track);
      if (isAi(b)) snapAiPoseFromWorld(b, track);

      if (!bothDone) {
        const overlap = Math.max(0, MIN_CAR_CENTER_GAP - dist);
        const damp = 0.9 + overlap * 0.015;
        if (!aDone) a.speed *= damp;
        if (!bDone) b.speed *= damp;
      }

      const sa = splineS(a, track, L);
      const sb = splineS(b, track, L);
      if (
        forwardDeltaS(sa, sb, L) > 0 &&
        forwardDeltaS(sa, sb, L) < MIN_CAR_CENTER_GAP &&
        isAi(a) &&
        !aDone &&
        shouldSplineClampAiBehind(b)
      ) {
        a.aiDriveS = wrapSplineS(sb - MIN_CAR_CENTER_GAP, L);
        a.speed = Math.min(a.speed, leaderSpeed(b) * 0.72);
        syncAiWorldFromSpline(a, track);
      }
      if (
        forwardDeltaS(sb, sa, L) > 0 &&
        forwardDeltaS(sb, sa, L) < MIN_CAR_CENTER_GAP &&
        isAi(b) &&
        !bDone &&
        shouldSplineClampAiBehind(a)
      ) {
        b.aiDriveS = wrapSplineS(sa - MIN_CAR_CENTER_GAP, L);
        b.speed = Math.min(b.speed, leaderSpeed(a) * 0.72);
        syncAiWorldFromSpline(b, track);
      }

      if (bothDone && isAi(a) && isAi(b) && Math.abs(a.aiLateral - b.aiLateral) < 1.2) {
        const spread = 0.35;
        a.aiLateral = clampAiLateral(
          a.aiLateral + (a.gridSlotIndex >= b.gridSlotIndex ? spread : -spread)
        );
        b.aiLateral = clampAiLateral(
          b.aiLateral + (b.gridSlotIndex >= a.gridSlotIndex ? spread : -spread)
        );
        syncAiWorldFromSpline(a, track);
        syncAiWorldFromSpline(b, track);
      }
    }
  }

  if (player) {
    for (const ai of cars) {
      if (!isAi(ai)) continue;
      enforceFollowerGap(ai, player, track);
      if (isSlowLeader(player)) {
        nudgeAiAroundSlowPlayer(ai, player, track);
      }
      const d = Math.hypot(ai.x - player.x, ai.z - player.z);
      if (d < MIN_CAR_CENTER_GAP && !isSlowLeader(player)) {
        const sep = separateCenters(ai.x, ai.z, player.x, player.z);
        ai.x = sep.ax;
        ai.z = sep.az;
        player.x = sep.bx;
        player.z = sep.bz;
        snapAiPoseFromWorld(ai, track);
        ai.speed = Math.min(ai.speed, leaderSpeed(player) * 0.7);
      }
    }
  }
}

export function resolveCarContactsWithAiLanes(
  cars: VehicleBody[],
  track: TrackData,
  player: VehicleBody | null
): void {
  resolveCarContacts(cars, track, player);
  resolveCarContacts(cars, track, player);
  for (const v of cars) {
    if (v.config.ai) syncAiWorldFromSpline(v, track);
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