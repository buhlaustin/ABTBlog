import type { BurstType, EffectLayerKey } from "@/types";

const LAYER_CURVES: Record<number, Partial<Record<EffectLayerKey, number>>> = {
  0: {
    fireball: 0.42,
    heavyBlast: 0.38,
    moderateBlast: 0.36,
    thermal: 0.28,
    radiation: 0.22,
  },
  1: {
    fireball: 0.72,
    heavyBlast: 0.68,
    moderateBlast: 0.66,
    thermal: 0.55,
    radiation: 0.45,
  },
  2: {
    fireball: 1,
    heavyBlast: 1,
    moderateBlast: 1,
    thermal: 1.04,
    radiation: 1.05,
  },
  3: {
    fireball: 1,
    heavyBlast: 1,
    moderateBlast: 1,
    thermal: 1.05,
    radiation: 1.06,
  },
};

const FALLOUT_BY_PHASE: Record<number, number> = {
  0: 0,
  1: 0.18,
  2: 0.55,
  3: 1.12,
};

/** Multiplier applied to each zone’s base modeled radius for the selected timeline phase. */
export function timelineMultiplier(
  phaseIndex: number,
  key: EffectLayerKey,
  burst: BurstType
): number {
  const phase = Math.min(Math.max(phaseIndex, 0), 3);
  if (key === "fallout") {
    if (burst !== "surface") return 0;
    return FALLOUT_BY_PHASE[phase] ?? 1;
  }
  const row = LAYER_CURVES[phase] ?? LAYER_CURVES[2]!;
  return row[key] ?? 1;
}

export const TIMELINE_CURVE_NOTES: Record<number, string> = {
  0: "Early: fireball and inner blast bands only; fallout hidden until material rises (surface burst).",
  1: "Blast fronts expand; thermal and radiation bands partial; trace fallout on surface scenarios.",
  2: "Near-steady prompt-effect footprints; fallout still building downwind on surface bursts.",
  3: "Surface bursts: fallout downwind plume reaches full simplified extent; blast/thermal stable.",
};