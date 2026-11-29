import type { BurstType, EffectLayerKey, GeoPoint, ScenarioConfig, SimulationMode } from "@/types";
import { defaultScenario } from "@/engine/scenario/defaults";
import { parseYieldKt } from "@/engine/scenario/yieldFormat";
import { DEFAULT_SCIENTIFIC_MODEL_ID, SCIENTIFIC_MODELS } from "@/engine/scientific/modelRunner";
import { normalizeWindDirection } from "@/engine/scientific/scenarioOptions";

const EFFECT_KEYS: EffectLayerKey[] = [
  "fireball",
  "heavyBlast",
  "moderateBlast",
  "thermal",
  "radiation",
  "fallout",
];

function parseLocation(raw: unknown): GeoPoint | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const lat = Number(o.lat);
  const lon = Number(o.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  const label = typeof o.label === "string" && o.label.trim() ? o.label.trim().slice(0, 180) : undefined;
  return { lat, lon, label };
}

function parseMode(raw: unknown, fallback: SimulationMode): SimulationMode {
  return raw === "visual" || raw === "scientific" ? raw : fallback;
}

function parseBurst(raw: unknown, fallback: BurstType): BurstType {
  return raw === "surface" ? "surface" : raw === "air" ? "air" : fallback;
}

function parseModelId(raw: unknown, mode: SimulationMode, fallback: string): string {
  if (mode !== "scientific") return fallback;
  const id = typeof raw === "string" ? raw.trim() : "";
  if (id && SCIENTIFIC_MODELS[id]) return id;
  return DEFAULT_SCIENTIFIC_MODEL_ID;
}

function parseLayers(raw: unknown, base: ScenarioConfig["layers"]): ScenarioConfig["layers"] {
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  const next = { ...base };
  for (const key of EFFECT_KEYS) {
    if (typeof o[key] === "boolean") next[key] = o[key];
  }
  return next;
}

/** Merge partial saves/imports with defaults and clamp numeric fields. */
export function normalizeScenarioConfig(raw: Partial<ScenarioConfig>): ScenarioConfig {
  const base = defaultScenario();
  const mode = parseMode(raw.mode, base.mode);
  const burst = parseBurst(raw.burst, base.burst);
  const yieldKt = parseYieldKt(
    { yieldKt: raw.yieldKt, yieldMt: (raw as { yieldMt?: unknown }).yieldMt },
    base.yieldKt
  );

  const timelinePhase = Math.min(3, Math.max(0, Math.floor(Number(raw.timelinePhase ?? base.timelinePhase))));
  const windSpeedKmh = Math.min(150, Math.max(0, Number(raw.windSpeedKmh ?? base.windSpeedKmh)));

  return {
    ...base,
    mode,
    yieldKt,
    burst,
    scientificModelId: parseModelId(raw.scientificModelId, mode, base.scientificModelId),
    location: parseLocation(raw.location) ?? (raw.location === null ? null : base.location),
    layers: parseLayers(raw.layers, base.layers),
    timelinePhase,
    showOsmContext: raw.showOsmContext ?? base.showOsmContext,
    showPopulationDensity: raw.showPopulationDensity ?? base.showPopulationDensity,
    showComparisonOnMap: raw.showComparisonOnMap ?? base.showComparisonOnMap,
    presetId: typeof raw.presetId === "string" ? raw.presetId.slice(0, 64) : raw.presetId,
    windDirectionDeg: normalizeWindDirection(Number(raw.windDirectionDeg ?? base.windDirectionDeg)),
    airburstHeight:
      raw.airburstHeight === "low" || raw.airburstHeight === "high" || raw.airburstHeight === "optimal"
        ? raw.airburstHeight
        : base.airburstHeight,
    windSpeedKmh: Number.isFinite(windSpeedKmh) ? windSpeedKmh : base.windSpeedKmh,
  };
}