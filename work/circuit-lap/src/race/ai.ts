import type { TrackData } from "./track";
import type { VehicleBody } from "./vehicle";
import { type AiDebugInfo, stepAiSplineDriver } from "./aiSplineDriver";

export function stepAiOnTrack(
  v: VehicleBody,
  track: TrackData,
  dt: number,
  phaseActive: boolean,
  rivals: VehicleBody[] = [],
  debug?: AiDebugInfo
): void {
  if (!phaseActive) return;
  stepAiSplineDriver(v, track, dt, rivals, debug);
}