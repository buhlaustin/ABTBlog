import type {
  CasualtyBandEstimate,
  CasualtyEstimate,
  EffectLayerKey,
  LicensedPopulationExposure,
  SimulationResult,
} from "@/types";

export type { CasualtyEstimate, CasualtyBandEstimate } from "@/types";

const METHODOLOGY =
  "Counts use WorldPop inside each effect shape. Blast injuries assume nested rings (inner zones subtracted from outer). Fractions are planning-style defaults, not medical predictions.";

function popIn(exposure: LicensedPopulationExposure | null, key: EffectLayerKey): number | null {
  if (!exposure) return null;
  const row = exposure.zones.find((z) => z.key === key);
  return row?.totalPopulation ?? null;
}

function annulus(outer: number | null, inner: number | null): number {
  if (outer == null) return 0;
  const in_ = inner ?? 0;
  return Math.max(0, outer - in_);
}

function band(value: number, lowMul = 0.55, highMul = 1.45): CasualtyBandEstimate {
  const mid = Math.max(0, Math.round(value));
  return {
    low: Math.max(0, Math.round(mid * lowMul)),
    mid,
    high: Math.max(mid, Math.round(mid * highMul)),
  };
}

/**
 * Educational order-of-magnitude injuries and fatalities from zone populations.
 * Coefficients align loosely with emergency-planning “severe damage” vs moderate bands.
 */
export function buildCasualtyEstimate(
  result: SimulationResult,
  exposure: LicensedPopulationExposure | null
): CasualtyEstimate {
  const anyPop = exposure?.zones.some((z) => z.totalPopulation != null);
  if (!exposure || !anyPop) {
    return {
      methodologyNote: METHODOLOGY,
      assumptions: [],
      unavailableReason: exposure?.unavailableReason ?? "Run with a location to load WorldPop population shapes.",
      immediateFatalities: null,
      injuriesRequiringCare: null,
      delayedFatalities: null,
      populationInFallout: null,
    };
  }

  const pFire = popIn(exposure, "fireball");
  const pHeavy = popIn(exposure, "heavyBlast");
  const pMod = popIn(exposure, "moderateBlast");
  const pTherm = popIn(exposure, "thermal");
  const pRad = popIn(exposure, "radiation");
  const pFall = popIn(exposure, "fallout");

  const ringFire = pFire ?? 0;
  const ringHeavy = annulus(pHeavy, pFire);
  const ringMod = annulus(pMod, pHeavy);
  const ringTherm = annulus(pTherm, pMod);
  const ringRad = annulus(pRad, pMod);

  const fatalMid =
    ringFire * 0.9 +
    ringHeavy * 0.35 +
    ringMod * 0.03 +
    ringRad * 0.12;

  const injuryMid =
    ringHeavy * 0.2 +
    ringMod * 0.22 +
    ringTherm * 0.14 +
    ringRad * 0.06;

  const falloutPop = result.config.burst === "surface" ? pFall : null;
  const delayedMid = falloutPop != null ? falloutPop * 0.04 : 0;

  return {
    methodologyNote: METHODOLOGY,
    assumptions: [
      "Fireball ring: ~90% immediate fatality among counted population.",
      "Heavy blast annulus: ~35% immediate fatality, ~20% serious injury.",
      "Moderate blast annulus: ~3% fatality, ~22% injury.",
      "Thermal / radiation annuli: additional injuries, not full overlap with blast.",
      "Fallout plume: ~4% delayed fatality (mid); scales with timeline phase in reality.",
      "Overlapping effects and sheltering are not modeled pixel-by-pixel.",
    ],
    immediateFatalities: band(fatalMid),
    injuriesRequiringCare: band(injuryMid),
    delayedFatalities: falloutPop != null ? band(delayedMid) : null,
    populationInFallout: falloutPop != null ? Math.round(falloutPop) : null,
  };
}