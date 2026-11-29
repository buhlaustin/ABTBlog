import type { BurstType, EffectLayerKey, EffectZone } from "@/types";

const VISUAL_BASE_KM: Record<EffectLayerKey, number> = {
  fireball: 0.08,
  heavyBlast: 0.25,
  moderateBlast: 0.5,
  thermal: 0.9,
  radiation: 1.5,
  fallout: 0,
};

const ZONE_COPY: Record<EffectLayerKey, { label: string; description: string }> = {
  fireball: { label: "Fireball", description: "Central high-energy region on the map." },
  heavyBlast: { label: "Severe blast band", description: "Inner blast damage band." },
  moderateBlast: { label: "Moderate blast band", description: "Middle blast band." },
  thermal: { label: "Thermal exposure band", description: "Thermal reach for map viewing." },
  radiation: { label: "Radiation band", description: "Broad prompt-radiation context on the map." },
  fallout: { label: "Fallout", description: "Surface burst: deposition extent when enabled." },
};

export function computeVisualZones(yieldKt: number, burst: BurstType): EffectZone[] {
  const s = Math.pow(Math.max(yieldKt, 0.001), 1 / 3) * 1.15;
  return (Object.keys(VISUAL_BASE_KM) as EffectLayerKey[]).map((key) => {
    let radiusKm = VISUAL_BASE_KM[key] * s;
    if (key === "fallout") radiusKm = burst === "surface" ? 3.2 * s : 0;
    const copy = ZONE_COPY[key];
    return {
      key,
      label: copy.label,
      radiusKm,
      description: copy.description,
      illustrative: true,
    };
  });
}