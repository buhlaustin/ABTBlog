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
import { zoneAreaKm2 } from "@/engine/geography/zoneGeometry";

export const TIMELINE_PHASES: TimelinePhase[] = [
  {
    id: "t0",
    label: "T+0",
    shortLabel: "T+0",
    description: "Fireball and inner blast bands; fallout not yet shown (surface).",
    scale: 0.35,
  },
  {
    id: "t1m",
    label: "T+1 minute",
    shortLabel: "T+1 min",
    description: "Blast rings expand; thermal and radiation partial.",
    scale: 0.65,
  },
  {
    id: "t1h",
    label: "T+1 hour",
    shortLabel: "T+1 hr",
    description: "Prompt blast/thermal/radiation near full extent; fallout building.",
    scale: 1,
  },
  {
    id: "t1d",
    label: "T+1 day",
    shortLabel: "T+1 day",
    description: "Surface bursts: fallout ellipse at full simplified extent.",
    scale: 1.1,
  },
];

export function buildSimulationResult(
  config: ScenarioConfig,
  zones: EffectZone[],
  model: ScientificModelMeta,
  populationContext: PopulationContext | null = null,
  licensedExposure: LicensedPopulationExposure | null = null,
  casualtyEstimate: SimulationResult["casualtyEstimate"] = null
): SimulationResult {
  const areaKm2 = {} as Record<EffectLayerKey, number>;
  for (const z of zones) {
    areaKm2[z.key] = zoneAreaKm2(z.key, z.radiusKm, config.burst);
  }
  return {
    runAt: new Date().toISOString(),
    location: config.location!,
    config: {
      mode: config.mode,
      yieldKt: config.yieldKt,
      burst: config.burst,
      scientificModelId: config.scientificModelId,
      windDirectionDeg: config.windDirectionDeg,
      airburstHeight: config.airburstHeight,
      windSpeedKmh: config.windSpeedKmh,
      timelinePhase: config.timelinePhase,
      presetId: config.presetId,
    },
    model,
    zones,
    areaKm2,
    populationContext,
    licensedExposure,
    casualtyEstimate,
    timelinePhases: TIMELINE_PHASES,
  };
}