import type { TrackData } from "./track";
import type { VehicleBody } from "./vehicle";
import { type AiDebugInfo, stepAiSplineDriver } from "./aiSplineDriver";

export function stepAiOnTrack(
  v: VehicleBody,
  track: TrackData,
  dt: number,
  phaseActive: boolean,
  rivals: VehicleBody[] = [],
  player: VehicleBody | null = null,
  debug?: AiDebugInfo
): void {
  if (!phaseActive) return;
  stepAiSplineDriver(v, track, dt, rivals, player, debug);
}