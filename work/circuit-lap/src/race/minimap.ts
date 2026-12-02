import type { VehicleBody } from "./vehicle";

export interface MinimapPoint {
  x: number;
  z: number;
}

export interface MinimapRacer {
  x: number;
  z: number;
  heading: number;
  color: string;
  isPlayer: boolean;
}

export interface MinimapData {
  outline: MinimapPoint[];
  racers: MinimapRacer[];
  /** Player position along the lap, 0–1. */
  trackProgress: number;
}

const COLOR_HEX: Record<number, string> = {
  0x1d9bf0: "#1d9bf0",
  0xf4a261: "#f4a261",
  0x9b5de5: "#9b5de5",
  0x2ec4b6: "#2ec4b6",
};

function toCss(color: number): string {
  return COLOR_HEX[color] ?? "#ffffff";
}

export function buildMinimapData(
  outlineSamples: MinimapPoint[],
  player: VehicleBody,
  rivals: VehicleBody[]
): MinimapData {
  const racers: MinimapRacer[] = [
    {
      x: player.x,
      z: player.z,
      heading: player.heading,
      color: toCss(player.config.color),
      isPlayer: true,
    },
    ...rivals.map((r) => ({
      x: r.x,
      z: r.z,
      heading: r.heading,
      color: toCss(r.config.color),
      isPlayer: false,
    })),
  ];
  const trackProgress = ((player.curveT % 1) + 1) % 1;
  return { outline: outlineSamples, racers, trackProgress };
}

export function subsampleOutline(
  samples: { x: number; z: number }[],
  step: number
): MinimapPoint[] {
  const out: MinimapPoint[] = [];
  for (let i = 0; i < samples.length; i += step) {
    const p = samples[i]!;
    out.push({ x: p.x, z: p.z });
  }
  return out;
}