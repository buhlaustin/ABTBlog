import type {
  EffectLayerKey,
  EffectZone,
  LicensedPopulationExposure,
  PopulationContext,
  ScenarioConfig,
  ScientificModelMeta,
  SimulationResult,
  TimelinePhase,
} from "@/types";
import { ringAreaKm2 } from "@/engine/geography/circles";

export const TIMELINE_PHASES: TimelinePhase[] = [
  {
    id: "t0",
    label: "T+0",
    shortLabel: "T+0",
    description: "Detonation instant — flash, fireball growth.",
    scale: 0.35,
  },
  {
    id: "t1m",
    label: "T+1 minute",
    shortLabel: "T+1 min",
    description: "Blast wave propagation across mapped bands.",
    scale: 0.65,
  },
  {
    id: "t1h",
    label: "T+1 hour",
    shortLabel: "T+1 hr",
    description: "Thermal and radiation contexts stabilize on map.",
    scale: 1,
  },
  {
    id: "t1d",
    label: "T+1 day",
    shortLabel: "T+1 day",
    description: "Fallout and environmental layers emphasized for surface bursts.",
    scale: 1.1,
  },
];

export function buildSimulationResult(
  config: ScenarioConfig,
  zones: EffectZone[],
  model: ScientificModelMeta,
  populationContext: PopulationContext | null = null,
  licensedExposure: LicensedPopulationExposure | null = null
): SimulationResult {
  const areaKm2 = {} as Record<EffectLayerKey, number>;
  for (const z of zones) {
    areaKm2[z.key] = z.radiusKm > 0 ? ringAreaKm2(z.radiusKm) : 0;
  }
  return {
    runAt: new Date().toISOString(),
    location: config.location!,
    config: {
      mode: config.mode,
      yieldKt: config.yieldKt,
      burst: config.burst,
      scientificModelId: config.scientificModelId,
    },
    model,
    zones,
    areaKm2,
    populationContext,
    licensedExposure,
    timelinePhases: TIMELINE_PHASES,
  };
}