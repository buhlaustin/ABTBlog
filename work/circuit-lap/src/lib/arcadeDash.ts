export const SPEED_MAX_KMH = 280;

export function arcadeGear(speedKmh: number): number | "N" {
  if (speedKmh < 10) return "N";
  if (speedKmh < 48) return 1;
  if (speedKmh < 88) return 2;
  if (speedKmh < 128) return 3;
  if (speedKmh < 175) return 4;
  if (speedKmh < 220) return 5;
  return 6;
}

export function fakeRpm(speedKmh: number, gear: number | "N"): number {
  if (gear === "N") return 900 + speedKmh * 18;
  const base = [0, 1200, 2200, 3100, 3900, 4700, 5400][gear];
  const span = [0, 800, 900, 950, 1000, 1050, 1100][gear];
  const t = Math.min(1, speedKmh / SPEED_MAX_KMH);
  return Math.round(base + span * t);
}