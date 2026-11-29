import type { BurstType, EffectLayerKey, EffectZone } from "@/types";

/** 1 kt airburst reference radii (km) — educational mid-range values from published scaling literature. */
const REF_AIR_KM: Record<EffectLayerKey, number> = {
  fireball: 0.05,
  heavyBlast: 0.18,
  moderateBlast: 0.35,
  thermal: 0.65,
  radiation: 1.2,
  fallout: 0,
};

const SURFACE_FALLOUT_REF_KM = 2.5;

function scaleYield(yieldKt: number): number {
  return Math.pow(Math.max(yieldKt, 0.001), 1 / 3);
}

const ZONE_LABELS: Record<EffectLayerKey, { label: string; description: string }> = {
  fireball: {
    label: "Fireball (illustrative)",
    description: "Approximate luminous fireball radius; materials inside are severely affected.",
  },
  heavyBlast: {
    label: "~20 psi overpressure (approx.)",
    description: "Heavy structural damage zone at scaled distance; educational proxy.",
  },
  moderateBlast: {
    label: "~5 psi overpressure (approx.)",
    description: "Moderate damage to unreinforced structures at scaled distance.",
  },
  thermal: {
    label: "Third-degree thermal (clear air, approx.)",
    description: "Severe thermal radiation burns for exposed skin; clear-weather assumption.",
  },
  radiation: {
    label: "Prompt ionizing radiation (broad)",
    description: "Broad prompt radiation footprint; highly simplified.",
  },
  fallout: {
    label: "Illustrative fallout deposition",
    description: "Surface bursts: broad downwind-style ellipse substituted with circle for map UX.",
  },
};

export function computeScientificZones(yieldKt: number, burst: BurstType): EffectZone[] {
  const s = scaleYield(yieldKt);
  const keys: EffectLayerKey[] = [
    "fireball",
    "heavyBlast",
    "moderateBlast",
    "thermal",
    "radiation",
    "fallout",
  ];
  return keys.map((key) => {
    let radiusKm = REF_AIR_KM[key] * s;
    if (key === "fallout") {
      radiusKm = burst === "surface" ? SURFACE_FALLOUT_REF_KM * s * 1.4 : 0;
    }
    const meta = ZONE_LABELS[key];
    return {
      key,
      label: meta.label,
      radiusKm,
      description: meta.description,
      illustrative: false,
    };
  });
}