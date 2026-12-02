import type { VehicleBody } from "./vehicle";

export type QaTelemetryLine = { id: string; text: string };

export function formatQaTelemetry(
  cars: { id: string; v: VehicleBody }[],
  timeScale: number,
  phase: string
): string[] {
  const lines = [`QA · ${phase} · ×${timeScale.toFixed(1)}`];
  for (const { id, v } of cars) {
    const stuck = v.aiStuckSec.toFixed(1);
    lines.push(
      `${id} lap ${v.raceProgress.completedLaps} next cp ${v.raceProgress.nextCheckpoint} s ${v.aiDriveS.toFixed(0)} spd ${v.speed.toFixed(1)} stuck ${stuck}s`
    );
  }
  return lines;
}