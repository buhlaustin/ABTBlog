import type { EffectLayerKey, GeoPoint, ScenarioConfig, SimulationMode } from "@/types";
import { DEFAULT_SCIENTIFIC_MODEL_ID, SCIENTIFIC_MODELS } from "@/engine/scientific/modelRunner";
import { parseYieldKt } from "@/engine/scenario/yieldFormat";

const EFFECT_KEYS: EffectLayerKey[] = [
  "fireball",
  "heavyBlast",
  "moderateBlast",
  "thermal",
  "radiation",
  "fallout",
];

export function parseGeoPoint(raw: unknown): GeoPoint | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const lat = Number(o.lat);
  const lon = Number(o.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  let label: string | undefined;
  if (typeof o.label === "string") {
    const trimmed = o.label.trim();
    if (trimmed.length > 0) label = trimmed.slice(0, 180);
  }
  return { lat, lon, label };
}

export function parseSimulationMode(raw: unknown): SimulationMode | null {
  return raw === "visual" || raw === "scientific" ? raw : null;
}

export function parseLayers(raw: unknown, base: ScenarioConfig["layers"]): ScenarioConfig["layers"] {
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  const next = { ...base };
  for (const key of EFFECT_KEYS) {
    if (typeof o[key] === "boolean") next[key] = o[key];
  }
  return next;
}

export function parseScientificModelId(raw: unknown, mode: SimulationMode): string {
  const id = typeof raw === "string" ? raw.trim() : "";
  if (mode === "visual") return DEFAULT_SCIENTIFIC_MODEL_ID;
  if (id && SCIENTIFIC_MODELS[id]) return id;
  return DEFAULT_SCIENTIFIC_MODEL_ID;
}

export function clampYieldKt(raw: unknown, fallback: number): number {
  const record = raw && typeof raw === "object" ? (raw as { yieldKt?: unknown; yieldMt?: unknown }) : { yieldKt: raw };
  return parseYieldKt(record, fallback);
}