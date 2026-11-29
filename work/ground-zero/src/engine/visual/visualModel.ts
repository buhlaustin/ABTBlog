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
  fireball: { label: "Fireball (teaching)", description: "Central high-energy region — illustrative." },
  heavyBlast: { label: "Severe blast band", description: "Inner blast damage band for map reading." },
  moderateBlast: { label: "Moderate blast band", description: "Middle blast band — not a calibrated psi contour." },
  thermal: { label: "Thermal exposure band", description: "Outer thermal visualization — exaggerated for visibility." },
  radiation: { label: "Radiation awareness band", description: "Wide illustrative prompt-radiation context." },
  fallout: { label: "Fallout awareness", description: "Surface burst: illustrative deposition extent." },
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