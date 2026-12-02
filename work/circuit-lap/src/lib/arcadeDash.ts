/** Arcade sim speed units → mph (same scale as former km/h × 0.621371). */
export const SPEED_UNIT_TO_MPH = 6.5 * 0.621371192;

export const SPEED_MAX_MPH = Math.round(42 * SPEED_UNIT_TO_MPH);

export function arcadeGear(speedMph: number): number | "N" {
  if (speedMph < 6) return "N";
  if (speedMph < 30) return 1;
  if (speedMph < 55) return 2;
  if (speedMph < 80) return 3;
  if (speedMph < 109) return 4;
  if (speedMph < 137) return 5;
  return 6;
}

export function fakeRpm(speedMph: number, gear: number | "N"): number {
  if (gear === "N") return 900 + speedMph * 29;
  const base = [0, 1200, 2200, 3100, 3900, 4700, 5400][gear];
  const span = [0, 800, 900, 950, 1000, 1050, 1100][gear];
  const t = Math.min(1, speedMph / SPEED_MAX_MPH);
  return Math.round(base + span * t);
}