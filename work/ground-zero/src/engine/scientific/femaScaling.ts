import type { BurstType, EffectLayerKey, EffectZone } from "@/types";
import type { ScenarioEffectOptions } from "./scenarioOptions";
import { applyAirburstHeight, falloutWindExtentFactor } from "./scenarioOptions";

export interface FemaReferenceAnchor {
  id: string;
  effect: string;
  summary: string;
  at1Kt: string;
  scaling: string;
  citation: string;
  url: string;
}

export const FEMA_REFERENCE_ANCHORS: FemaReferenceAnchor[] = [
  {
    id: "fema-severe",
    effect: "Severe damage planning ring",
    summary: "REP-style severe structural damage planning distance.",
    at1Kt: "~0.16 km @ 1 kt",
    scaling: "R ∝ Y^(1/3)",
    citation: "FEMA REP-series planning distance framework (educational only).",
    url: "https://www.fema.gov/emergency-managers/radiological",
  },
  {
    id: "fema-moderate",
    effect: "Moderate damage planning ring",
    summary: "Moderate damage planning distance.",
    at1Kt: "~0.31 km @ 1 kt",
    scaling: "R ∝ Y^(1/3)",
    citation: "FEMA REP-series planning distance framework (educational only).",
    url: "https://www.fema.gov/emergency-managers/radiological",
  },
  {
    id: "fema-fallout",
    effect: "Fallout planning ellipse (surface)",
    summary: "Simplified deposition extent for surface burst scenarios.",
    at1Kt: "~2.1 km base @ 1 kt surface",
    scaling: "R ∝ Y^(1/3)",
    citation: "Not an official Protective Action Zone — classroom proxy only.",
    url: "https://www.fema.gov/emergency-managers/radiological",
  },
];

function ykt(kt: number): number {
  return Math.max(kt, 0.001);
}

function scale(kt: number): number {
  return Math.pow(ykt(kt), 1 / 3);
}

const FEMA_1KT_KM: Record<Exclude<EffectLayerKey, "fallout">, number> = {
  fireball: 0.04,
  heavyBlast: 0.16,
  moderateBlast: 0.31,
  thermal: 0.55,
  radiation: 0.95,
};

const LABELS: Record<EffectLayerKey, { label: string; description: string }> = {
  fireball: { label: "Immediate ignition (planning proxy)", description: "Inner planning proxy." },
  heavyBlast: { label: "Severe damage planning ring", description: "Severe structural damage planning distance." },
  moderateBlast: { label: "Moderate damage planning ring", description: "Moderate damage planning distance." },
  thermal: { label: "Thermal injury planning ring", description: "Clear-air thermal planning proxy." },
  radiation: { label: "Prompt radiation (planning band)", description: "Broad planning band for awareness." },
  fallout: { label: "Fallout planning ellipse (surface)", description: "Surface burst deposition proxy." },
};

export function computeFemaPlanningZones(
  yieldKt: number,
  burst: BurstType,
  options: ScenarioEffectOptions
): EffectZone[] {
  const s = scale(yieldKt);
  const keys = Object.keys(FEMA_1KT_KM) as (keyof typeof FEMA_1KT_KM)[];
  const zones: EffectZone[] = keys.map((key) => {
    const radiusKm = applyAirburstHeight(FEMA_1KT_KM[key] * s, key, burst, options.airburstHeight);
    const copy = LABELS[key];
    return { key, label: copy.label, radiusKm, description: copy.description, illustrative: false };
  });
  const falloutKm =
    burst === "surface"
      ? applyAirburstHeight(2.1 * s * 1.6 * falloutWindExtentFactor(options.windSpeedKmh), "fallout", burst, options.airburstHeight)
      : 0;
  zones.push({
    key: "fallout",
    label: LABELS.fallout.label,
    radiusKm: falloutKm,
    description: LABELS.fallout.description,
    illustrative: false,
  });
  return zones;
}