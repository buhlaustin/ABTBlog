import type { BurstType, EffectLayerKey, EffectZone } from "@/types";
import type { ScenarioEffectOptions } from "@/engine/scientific/scenarioOptions";
import { applyAirburstHeight } from "@/engine/scientific/scenarioOptions";
import { falloutMajorAxisKm, fireballRadiusKm, overpressureRadiusKm, promptRadiationBandKm, thermalThirdDegreeKm } from "@/engine/scientific/glasstoneScaling";

export const VISUAL_REFERENCE_ANCHORS = [
  {
    effect: "Visual bands",
    summary: "Starts from Glasstone-style anchors, then applies readability spacing.",
    scaling: "Each effect uses its own formula; blast/thermal/radiation ×1.12 legibility factor.",
    citation: "For classroom map contrast — not for numeric citation.",
    url: "https://en.wikipedia.org/wiki/Effects_of_nuclear_explosions",
  },
];

const LEGIBILITY = 1.12;

const LABELS: Record<EffectLayerKey, { label: string; description: string }> = {
  fireball: { label: "Fireball", description: "Central high-energy region (exaggerated for visibility)." },
  heavyBlast: { label: "Severe blast band", description: "Inner blast band; readability factor applied." },
  moderateBlast: { label: "Moderate blast band", description: "Middle blast band; readability factor applied." },
  thermal: { label: "Thermal exposure band", description: "Thermal reach with slight exaggeration." },
  radiation: { label: "Radiation band", description: "Broad prompt-radiation context on the map." },
  fallout: { label: "Fallout", description: "Surface burst: downwind deposition plume (wind from → blows downwind)." },
};

export function computeVisualZones(
  yieldKt: number,
  burst: BurstType,
  options: ScenarioEffectOptions
): EffectZone[] {
  const keys: EffectLayerKey[] = [
    "fireball",
    "heavyBlast",
    "moderateBlast",
    "thermal",
    "radiation",
    "fallout",
  ];

  const base: Record<EffectLayerKey, number> = {
    fireball: fireballRadiusKm(yieldKt) * 1.25,
    heavyBlast: overpressureRadiusKm(yieldKt, 20) * LEGIBILITY,
    moderateBlast: overpressureRadiusKm(yieldKt, 5) * LEGIBILITY,
    thermal: thermalThirdDegreeKm(yieldKt) * LEGIBILITY,
    radiation: promptRadiationBandKm(yieldKt) * LEGIBILITY,
    fallout: burst === "surface" ? falloutMajorAxisKm(yieldKt, options.windSpeedKmh) * 1.08 : 0,
  };

  return keys.map((key) => {
    let radiusKm = base[key];
    radiusKm = applyAirburstHeight(radiusKm, key, burst, options.airburstHeight);
    const copy = LABELS[key];
    return {
      key,
      label: copy.label,
      radiusKm,
      description: copy.description,
      illustrative: true,
    };
  });
}