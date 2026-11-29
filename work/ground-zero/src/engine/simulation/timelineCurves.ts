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

export const FALLOUT_BY_PHASE: readonly number[] = [0, 0.18, 0.55, 1.12];

const PHASE_MAX = 3;

function clampPhase(phaseIndex: number): number {
  return Math.min(Math.max(phaseIndex, 0), PHASE_MAX);
}

function lerpPhaseTable(table: Record<number, Partial<Record<EffectLayerKey, number>>>, phase: number, key: EffectLayerKey): number {
  const p = clampPhase(phase);
  const i0 = Math.floor(p);
  const i1 = Math.min(i0 + 1, PHASE_MAX);
  const t = i1 === i0 ? 0 : p - i0;
  const a = (table[i0] ?? table[2]!)?.[key] ?? 1;
  const b = (table[i1] ?? table[2]!)?.[key] ?? 1;
  return a + (b - a) * t;
}

function lerpFallout(phase: number): number {
  const p = clampPhase(phase);
  const i0 = Math.floor(p);
  const i1 = Math.min(i0 + 1, PHASE_MAX);
  const t = i1 === i0 ? 0 : p - i0;
  const a = FALLOUT_BY_PHASE[i0] ?? 0;
  const b = FALLOUT_BY_PHASE[i1] ?? a;
  return a + (b - a) * t;
}

/** Continuous phase (0–3) fallout extent multiplier for surface bursts. */
export function falloutMultiplierAt(phaseIndex: number, burst: BurstType): number {
  if (burst !== "surface") return 0;
  return lerpFallout(phaseIndex);
}

/** Multiplier at fractional phase — used for timeline animation/scrub. */
export function timelineMultiplierAt(
  phaseIndex: number,
  key: EffectLayerKey,
  burst: BurstType
): number {
  if (key === "fallout") return falloutMultiplierAt(phaseIndex, burst);
  return lerpPhaseTable(LAYER_CURVES, phaseIndex, key);
}

/** Multiplier applied to each zone’s base modeled radius for the selected timeline phase. */
export function timelineMultiplier(
  phaseIndex: number,
  key: EffectLayerKey,
  burst: BurstType
): number {
  return timelineMultiplierAt(Math.round(clampPhase(phaseIndex)), key, burst);
}

/** Sample fallout curve for charts (phase index, multiplier). */
export function falloutCurveSamples(steps = 40): { phase: number; multiplier: number }[] {
  const out: { phase: number; multiplier: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const phase = (i / steps) * PHASE_MAX;
    out.push({ phase, multiplier: lerpFallout(phase) });
  }
  return out;
}

export const TIMELINE_CURVE_NOTES: Record<number, string> = {
  0: "Early: fireball and inner blast bands only; fallout hidden until material rises (surface burst).",
  1: "Blast fronts expand; thermal and radiation bands partial; trace fallout on surface scenarios.",
  2: "Near-steady prompt-effect footprints; fallout still building downwind on surface bursts.",
  3: "Surface bursts: fallout downwind plume reaches full simplified extent; blast/thermal stable.",
};