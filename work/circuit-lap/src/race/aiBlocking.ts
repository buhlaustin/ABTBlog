import type { TrackData } from "./track";
import { forwardDeltaS, projectOnSpline } from "./raceSpline";
import type { VehicleBody } from "./vehicle";
import { AI_LANE_MAX } from "./aiSplineDriver";

export const SLOW_LEADER_SPEED = 2.5;
export const BLOCK_OVERTAKE_SEC = 0.2;
export const PASS_CLEAR_DISTANCE = 6;
const MIN_PASS_TRIGGER_DIST = 8;

export function isSlowLeader(v: VehicleBody): boolean {
  return Math.abs(v.speed) < SLOW_LEADER_SPEED;
}

export function pickPassLane(aiLateral: number, leaderLateral: number): number {
  if (leaderLateral >= 0.4) return -AI_LANE_MAX * 0.92;
  if (leaderLateral <= -0.4) return AI_LANE_MAX * 0.92;
  return aiLateral >= leaderLateral ? AI_LANE_MAX * 0.92 : -AI_LANE_MAX * 0.92;
}

/** AI driver intent when closing on a slow/stopped car ahead. */
export function evaluateBlockedPass(
  ai: VehicleBody,
  leader: VehicleBody,
  track: TrackData,
  dt: number
): { passing: boolean; targetLane: number; maintainSpeed: boolean } {
  const L = track.totalLength;
  const leaderProj = projectOnSpline(track, leader.x, leader.z);
  const gap = forwardDeltaS(ai.aiDriveS, leaderProj.s, L);
  const dist = Math.hypot(leader.x - ai.x, leader.z - ai.z);

  if (gap <= 0 || gap > 18 || !isSlowLeader(leader)) {
    ai.aiBlockedSec = 0;
    return { passing: false, targetLane: ai.aiLateral, maintainSpeed: false };
  }

  if (gap < 12 || dist < PASS_CLEAR_DISTANCE + 2) {
    ai.aiBlockedSec = (ai.aiBlockedSec ?? 0) + dt;
  } else {
    ai.aiBlockedSec = Math.max(0, (ai.aiBlockedSec ?? 0) - dt * 2);
  }

  const passing = (ai.aiBlockedSec ?? 0) >= BLOCK_OVERTAKE_SEC || dist < MIN_PASS_TRIGGER_DIST;
  const targetLane = passing ? pickPassLane(ai.aiLateral, leaderProj.lateral) : ai.aiLateral;
  return { passing, targetLane, maintainSpeed: passing };
}

export function aiHasPassedLeader(ai: VehicleBody, leader: VehicleBody, track: TrackData): boolean {
  const L = track.totalLength;
  const leaderProj = projectOnSpline(track, leader.x, leader.z);
  const gap = forwardDeltaS(ai.aiDriveS, leaderProj.s, L);
  if (gap < -1.2) return true;
  const dist = Math.hypot(leader.x - ai.x, leader.z - ai.z);
  if (dist >= PASS_CLEAR_DISTANCE) return true;
  const lat = Math.abs(ai.aiLateral - leaderProj.lateral);
  return gap < 3 && lat > 3.2;
}