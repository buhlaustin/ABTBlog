import type { VehicleConfig } from "./vehicle";

/** Per-rival driving style — cornering, brakes, and pace. */
export interface AiRivalSpec {
  color: number;
  blueprint: NonNullable<VehicleConfig["blueprint"]>;
  laneOffset: number;
  gridTangent: number;
  gridLateral: number;
  profile: {
    maxSpeed: number;
    accel: number;
    brakeMul: number;
    cornerGrip: number;
    steerGain: number;
    aggression: number;
    reactionTime: number;
    preferredLine: number;
  };
}

/** Tangent offset (m), lateral lane (m) on the starting grid. */
export const AI_RIVALS: AiRivalSpec[] = [
  {
    color: 0xf4a261,
    blueprint: "wide_super",
    laneOffset: -1.1,
    gridTangent: -5.5,
    gridLateral: -1.3,
    profile: {
      maxSpeed: 40,
      accel: 26,
      brakeMul: 1.15,
      cornerGrip: 11,
      steerGain: 2.85,
      aggression: 0.92,
      reactionTime: 0.28,
      preferredLine: -0.15,
    },
  },
  {
    color: 0x9b5de5,
    blueprint: "aero_gt",
    laneOffset: 1.1,
    gridTangent: -5.5,
    gridLateral: 1.3,
    profile: {
      maxSpeed: 36,
      accel: 21,
      brakeMul: 1.35,
      cornerGrip: 13.5,
      steerGain: 3.1,
      aggression: 0.78,
      reactionTime: 0.42,
      preferredLine: 0.35,
    },
  },
  {
    color: 0x2ec4b6,
    blueprint: "wide_super",
    laneOffset: 0.4,
    gridTangent: -8.5,
    gridLateral: 0,
    profile: {
      maxSpeed: 38,
      accel: 23,
      brakeMul: 1.05,
      cornerGrip: 9,
      steerGain: 2.55,
      aggression: 1.05,
      reactionTime: 0.22,
      preferredLine: 0.05,
    },
  },
];

export function vehicleConfigFromAiSpec(spec: AiRivalSpec): VehicleConfig {
  const p = spec.profile;
  return {
    color: spec.color,
    ai: true,
    blueprint: spec.blueprint,
    maxSpeed: p.maxSpeed,
    accel: p.accel,
    brakeMul: p.brakeMul,
    cornerGrip: p.cornerGrip,
    steerGain: p.steerGain,
    aggression: p.aggression,
    reactionTime: p.reactionTime,
    preferredLine: p.preferredLine,
  };
}