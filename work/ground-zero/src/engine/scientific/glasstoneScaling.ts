import type { BurstType, EffectLayerKey, EffectZone } from "@/types";
import type { ScenarioEffectOptions } from "./scenarioOptions";
import { applyAirburstHeight, falloutWindExtentFactor } from "./scenarioOptions";

export interface ReferenceAnchor {
  id: string;
  effect: string;
  summary: string;
  at1Kt: string;
  scaling: string;
  citation: string;
  url: string;
}

/** Glasstone & Dolan style scaling — separate relationship per effect category. */
export const GLASSTONE_REFERENCE_ANCHORS: ReferenceAnchor[] = [
  {
    id: "fireball",
    effect: "Fireball (maximum luminous radius)",
    summary: "Approximate maximum fireball radius vs yield.",
    at1Kt: "~0.05 km @ 1 kt",
    scaling: "R ∝ Y^0.4",
    citation: "Glasstone & Dolan (1977), The Effects of Nuclear Weapons, Ch. VII.",
    url: "https://en.wikipedia.org/wiki/Effects_of_nuclear_explosions",
  },
  {
    id: "heavy-blast",
    effect: "~20 psi overpressure",
    summary: "Distance to severe blast damage proxy.",
    at1Kt: "~0.18 km @ 1 kt",
    scaling: "R ∝ Y^(1/3)",
    citation: "Glasstone & Dolan — blast wave scaling; mapped to ~20 psi educational contour.",
    url: "https://en.wikipedia.org/wiki/Effects_of_nuclear_explosions#Blast",
  },
  {
    id: "moderate-blast",
    effect: "~5 psi overpressure",
    summary: "Moderate structural damage distance proxy.",
    at1Kt: "~0.35 km @ 1 kt",
    scaling: "R ∝ Y^(1/3)",
    citation: "Glasstone & Dolan — 5 psi contour scaling.",
    url: "https://en.wikipedia.org/wiki/Effects_of_nuclear_explosions#Blast",
  },
  {
    id: "thermal",
    effect: "Third-degree thermal burns (clear air)",
    summary: "Exposed-skin severe thermal burns, clear weather.",
    at1Kt: "~0.65 km @ 1 kt",
    scaling: "R ∝ Y^(1/3)",
    citation: "Glasstone & Dolan — thermal radiation, clear air.",
    url: "https://en.wikipedia.org/wiki/Effects_of_nuclear_explosions#Thermal_radiation",
  },
  {
    id: "radiation",
    effect: "Prompt ionizing radiation (broad band)",
    summary: "Simplified prompt-dose extent for awareness only.",
    at1Kt: "~1.2 km @ 1 kt",
    scaling: "R ∝ Y^(1/3)",
    citation: "Educational band derived from published dose-distance scaling (simplified).",
    url: "https://en.wikipedia.org/wiki/Effects_of_nuclear_explosions#Ionizing_radiation",
  },
  {
    id: "fallout",
    effect: "Fallout deposition (surface burst)",
    summary: "Major axis of simplified deposition ellipse; wind sets orientation on map.",
    at1Kt: "~3.5 km major axis @ 1 kt surface",
    scaling: "Major axis ∝ Y^(1/3)",
    citation: "Glasstone & Dolan — fallout deposition; wind direction and speed shape the map ellipse.",
    url: "https://en.wikipedia.org/wiki/Nuclear_fallout",
  },
];

function ykt(kt: number): number {
  return Math.max(kt, 0.001);
}

export function fireballRadiusKm(yieldKt: number): number {
  return 0.05 * Math.pow(ykt(yieldKt), 0.4);
}

export function overpressureRadiusKm(yieldKt: number, nominalPsi: 5 | 20): number {
  const ref1kt = nominalPsi === 20 ? 0.18 : 0.35;
  return ref1kt * Math.pow(ykt(yieldKt), 1 / 3);
}

export function thermalThirdDegreeKm(yieldKt: number): number {
  return 0.65 * Math.pow(ykt(yieldKt), 1 / 3);
}

export function promptRadiationBandKm(yieldKt: number): number {
  return 1.2 * Math.pow(ykt(yieldKt), 1 / 3);
}

export function falloutMajorAxisKm(yieldKt: number, windSpeedKmh: number): number {
  return 2.5 * Math.pow(ykt(yieldKt), 1 / 3) * 1.4 * falloutWindExtentFactor(windSpeedKmh);
}

const ZONE_META: Record<EffectLayerKey, { label: string; description: string }> = {
  fireball: {
    label: "Fireball",
    description: "Maximum luminous fireball radius (Glasstone-style Y^0.4 scaling).",
  },
  heavyBlast: {
    label: "~20 psi overpressure (approx.)",
    description: "Severe blast damage distance; R ∝ Y^(1/3) from 1 kt anchor.",
  },
  moderateBlast: {
    label: "~5 psi overpressure (approx.)",
    description: "Moderate damage distance; R ∝ Y^(1/3) from 1 kt anchor.",
  },
  thermal: {
    label: "Third-degree thermal (clear air, approx.)",
    description: "Severe thermal burns on exposed skin; clear air assumption.",
  },
  radiation: {
    label: "Prompt ionizing radiation (broad)",
    description: "Prompt radiation distance band from scaled literature anchors.",
  },
  fallout: {
    label: "Fallout deposition (surface)",
    description: "Surface burst: major axis of deposition ellipse; wind sets map rotation.",
  },
};

export function computeGlasstoneZones(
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
  const radiusFor: Record<EffectLayerKey, number> = {
    fireball: fireballRadiusKm(yieldKt),
    heavyBlast: overpressureRadiusKm(yieldKt, 20),
    moderateBlast: overpressureRadiusKm(yieldKt, 5),
    thermal: thermalThirdDegreeKm(yieldKt),
    radiation: promptRadiationBandKm(yieldKt),
    fallout: burst === "surface" ? falloutMajorAxisKm(yieldKt, options.windSpeedKmh) : 0,
  };

  return keys.map((key) => {
    let radiusKm = radiusFor[key];
    radiusKm = applyAirburstHeight(radiusKm, key, burst, options.airburstHeight);
    const meta = ZONE_META[key];
    return {
      key,
      label: meta.label,
      radiusKm,
      description: meta.description,
      illustrative: false,
    };
  });
}