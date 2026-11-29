import type { EffectLayerKey, PopulationContext, SimulationResult, TimelinePhase } from "@/types";
import type { ScenarioConfig } from "@/types";
import { ringAreaKm2 } from "@/engine/geography/circles";
import { modelForMode } from "@/engine/scientific/registry";
import type { EffectZone } from "@/types";

export const TIMELINE_PHASES: TimelinePhase[] = [
  {
    id: "t0",
    label: "T+0 (illustrative)",
    description: "Detonation instant — flash, fireball growth.",
    scale: 0.35,
  },
  {
    id: "t1m",
    label: "T+1 minute (illustrative)",
    description: "Blast wave propagation across mapped bands.",
    scale: 0.65,
  },
  {
    id: "t1h",
    label: "T+1 hour (illustrative)",
    description: "Thermal and radiation contexts stabilize on map.",
    scale: 1,
  },
  {
    id: "t1d",
    label: "T+1 day (illustrative)",
    description: "Fallout and environmental layers emphasized for surface bursts.",
    scale: 1.1,
  },
];

export function populationContext(
  location: { lat: number; lon: number; label?: string },
  moderateRadiusKm: number
): PopulationContext {
  const area = ringAreaKm2(moderateRadiusKm);
  return {
    available: false,
    detail: `No live population raster is bundled with Ground Zero. Mapped moderate-blast footprint ≈ ${area.toFixed(0)} km² around ${
      location.label ?? "selected coordinates"
    }. For humanitarian planning, use official census and emergency datasets for your region.`,
    headline: "Population exposure: not loaded",
  };
}

export function buildSimulationResult(
  config: ScenarioConfig,
  zones: EffectZone[]
): SimulationResult {
  const areaKm2 = {} as Record<EffectLayerKey, number>;
  for (const z of zones) {
    areaKm2[z.key] = z.radiusKm > 0 ? ringAreaKm2(z.radiusKm) : 0;
  }
  const moderate = zones.find((z) => z.key === "moderateBlast");
  const pop =
    config.location && moderate
      ? populationContext(config.location, moderate.radiusKm)
      : null;

  return {
    runAt: new Date().toISOString(),
    location: config.location!,
    config: { mode: config.mode, yieldKt: config.yieldKt, burst: config.burst },
    model: modelForMode(config.mode),
    zones,
    areaKm2,
    populationContext: pop,
    timelinePhases: TIMELINE_PHASES,
  };
}