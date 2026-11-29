import type { AirburstHeight, BurstType, EffectLayerKey } from "@/types";

export type { AirburstHeight };

export interface ScenarioEffectOptions {
  airburstHeight: AirburstHeight;
  windDirectionDeg: number;
  windSpeedKmh: number;
}

export const DEFAULT_WIND_DIRECTION_DEG = 45;
export const DEFAULT_WIND_SPEED_KMH = 24;

/** Downwind fallout extent grows with stronger wind (educational scaling). */
export function falloutWindExtentFactor(windSpeedKmh: number): number {
  const speed = Math.min(Math.max(windSpeedKmh, 0), 150);
  return 0.7 + speed / 75;
}

/** Simplified height-of-burst modifiers for air bursts (flat terrain, clear air). */
export function airburstHeightMultipliers(height: AirburstHeight): Record<EffectLayerKey, number> {
  switch (height) {
    case "low":
      return {
        fireball: 1.02,
        heavyBlast: 1.06,
        moderateBlast: 1.05,
        thermal: 0.92,
        radiation: 1,
        fallout: 0,
      };
    case "high":
      return {
        fireball: 0.92,
        heavyBlast: 0.9,
        moderateBlast: 0.88,
        thermal: 1.18,
        radiation: 1.08,
        fallout: 0,
      };
    case "optimal":
    default:
      return {
        fireball: 1,
        heavyBlast: 1,
        moderateBlast: 1,
        thermal: 1,
        radiation: 1,
        fallout: 0,
      };
  }
}

export function applyAirburstHeight(
  radiusKm: number,
  key: EffectLayerKey,
  burst: BurstType,
  height: AirburstHeight
): number {
  if (burst !== "air") return radiusKm;
  return radiusKm * airburstHeightMultipliers(height)[key];
}

export function normalizeWindDirection(deg: number): number {
  if (!Number.isFinite(deg)) return DEFAULT_WIND_DIRECTION_DEG;
  const n = deg % 360;
  return n < 0 ? n + 360 : n;
}