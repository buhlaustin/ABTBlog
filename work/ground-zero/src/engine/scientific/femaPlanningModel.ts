import type { BurstType, EffectLayerKey, EffectZone } from "@/types";

/** Educational FEMA / emergency-planning style radii at 1 kt (km), scaled by Y^(1/3). */
const FEMA_REF_KM: Record<EffectLayerKey, number> = {
  fireball: 0.04,
  heavyBlast: 0.16,
  moderateBlast: 0.31,
  thermal: 0.55,
  radiation: 0.95,
  fallout: 0,
};

const LABELS: Record<EffectLayerKey, { label: string; description: string }> = {
  fireball: { label: "Immediate ignition (planning proxy)", description: "Inner planning proxy; not a measured contour." },
  heavyBlast: { label: "Severe damage planning ring", description: "Approximate severe structural damage distance." },
  moderateBlast: { label: "Moderate damage planning ring", description: "Approximate moderate damage distance." },
  thermal: { label: "Thermal injury planning ring", description: "Clear-air thermal planning proxy." },
  radiation: { label: "Prompt radiation (planning band)", description: "Broad planning band for awareness only." },
  fallout: { label: "Fallout planning ellipse (surface)", description: "Surface burst: elongated deposition proxy." },
};

function scale(yieldKt: number): number {
  return Math.pow(Math.max(yieldKt, 0.001), 1 / 3);
}

export function computeFemaPlanningZones(yieldKt: number, burst: BurstType): EffectZone[] {
  const s = scale(yieldKt);
  return (Object.keys(FEMA_REF_KM) as EffectLayerKey[]).map((key) => {
    let radiusKm = FEMA_REF_KM[key] * s;
    if (key === "fallout") radiusKm = burst === "surface" ? 2.1 * s * 1.6 : 0;
    const copy = LABELS[key];
    return {
      key,
      label: copy.label,
      radiusKm,
      description: copy.description,
      illustrative: false,
    };
  });
}

export const FEMA_PLANNING_META = {
  id: "fema-planning-v1",
  name: "FEMA / REP-style planning distances (educational)",
  references: [
    "FEMA REP-10 Appendix — planning distance framework (educational scaling only).",
    "NUREG / FEMA guidance on prompt protective action zones (conceptual).",
  ],
  assumptions: [
    "Cube-root yield scaling from 1 kt reference planning distances.",
    "Flat terrain; no local shielding.",
    "Surface burst fallout shown as simplified extent, not meteorological modeling.",
  ],
  limitations: [
    "Not suitable for emergency response decisions.",
    "Does not replace official Protective Action Zone analyses.",
  ],
  uncertainty: "Planning proxies vary by jurisdiction and facility; treat as order-of-magnitude education.",
  provenance: "Ground Zero educational implementation; verify against primary FEMA documents before any real use.",
};