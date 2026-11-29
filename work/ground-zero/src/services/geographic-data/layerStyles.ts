import type { EffectLayerKey } from "@/types";

export const LAYER_COLORS: Record<
  EffectLayerKey,
  { fill: string; stroke: string; label: string }
> = {
  fireball: { fill: "rgba(251, 191, 36, 0.45)", stroke: "#fbbf24", label: "Fireball" },
  heavyBlast: { fill: "rgba(239, 68, 68, 0.35)", stroke: "#ef4444", label: "Heavy blast" },
  moderateBlast: { fill: "rgba(249, 115, 22, 0.3)", stroke: "#f97316", label: "Moderate blast" },
  thermal: { fill: "rgba(234, 179, 8, 0.22)", stroke: "#eab308", label: "Thermal" },
  radiation: { fill: "rgba(168, 85, 247, 0.18)", stroke: "#a855f7", label: "Radiation (broad)" },
  fallout: { fill: "rgba(34, 197, 94, 0.2)", stroke: "#22c55e", label: "Fallout (illustrative)" },
};