import { YIELD_OPTIONS_KT } from "@/engine/scenario/defaults";
import { ALL_WEAPON_YIELD_KT } from "@/engine/scenario/realWeapons";

/** Human-readable yield; internal storage is always kilotons TNT. */
export function formatYield(kt: number): string {
  if (!Number.isFinite(kt) || kt <= 0) return "—";
  if (kt >= 1000) {
    const mt = kt / 1000;
    return Number.isInteger(mt) ? `${mt} Mt` : `${mt.toFixed(2)} Mt`;
  }
  return `${kt} kt`;
}

export function isAllowedYieldKt(kt: number): boolean {
  return YIELD_OPTIONS_KT.includes(kt) || ALL_WEAPON_YIELD_KT.includes(kt);
}

/**
 * Normalize yield from forms, share links, or JSON.
 * Accepts kilotons (yieldKt) or megatons (yieldMt). Legacy mistaken Mt-as-kt:
 * values that are only on the megaton menu (1000, 5000, 15000 kt) are unchanged;
 * bare 15 always means 15 kt (Hiroshima-scale option), not 15 Mt.
 */
export function parseYieldKt(raw: { yieldKt?: unknown; yieldMt?: unknown }, fallback: number): number {
  const mt = Number(raw.yieldMt);
  if (Number.isFinite(mt) && mt > 0 && mt <= 100) {
    return Math.min(mt * 1000, 100_000);
  }
  let kt = Number(raw.yieldKt);
  if (!Number.isFinite(kt) || kt <= 0) return fallback;
  // If import used Mt integer on the wrong field (e.g. 15 meant 15 Mt), only upgrade when
  // it matches a megaton label and not a valid kt menu entry — 15 kt is valid, so we do not coerce 15→15000.
  if (kt >= 1000) kt = Math.min(kt, 100_000);
  return kt;
}