import type { ScenarioConfig } from "@/types";
import { defaultScenario } from "@/engine/scenario/defaults";
import { findWeaponPreset, weaponScenarioDefaults } from "@/engine/scenario/realWeapons";
import { validateScenario } from "@/engine/scenario/validation";
import { normalizeWindDirection } from "@/engine/scientific/scenarioOptions";
import {
  clampYieldKt,
  parseGeoPoint,
  parseLayers,
  parseScientificModelId,
  parseSimulationMode,
} from "@/utils/shareValidation";

const PARAM = "s";
const RUN_PARAM = "run";
const MAX_ENCODED_LEN = 8000;
const MAX_DECODE_LEN = 12_000;

export type ShareLinkFailure =
  | "no_location"
  | "payload_too_large"
  | "clipboard_blocked";

export type CopyShareLinkResult =
  | { ok: true }
  | { ok: false; reason: ShareLinkFailure; manualUrl?: string };

function toBase64Url(json: string): string {
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(encoded: string): string {
  const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
  return decodeURIComponent(escape(atob(b64 + pad)));
}

function locationForPayload(config: ScenarioConfig): ScenarioConfig["location"] {
  if (!config.location) return null;
  const label = config.location.label?.trim();
  return {
    lat: config.location.lat,
    lon: config.location.lon,
    label: label ? label.slice(0, 180) : undefined,
  };
}

export function encodeScenarioSharePayload(config: ScenarioConfig): string | null {
  const location = locationForPayload(config);
  if (!location) return null;
  const payload = {
    v: 1 as const,
    mode: config.mode,
    yieldKt: config.yieldKt,
    burst: config.burst,
    scientificModelId: config.scientificModelId,
    location,
    layers: config.layers,
    timelinePhase: config.timelinePhase,
    showOsmContext: config.showOsmContext,
    showPopulationDensity: config.showPopulationDensity,
    showComparisonOnMap: config.showComparisonOnMap,
    presetId: config.presetId,
    windDirectionDeg: config.windDirectionDeg,
    airburstHeight: config.airburstHeight,
    windSpeedKmh: config.windSpeedKmh,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  if (encoded.length > MAX_ENCODED_LEN) return null;
  return encoded;
}

export function configFromSharePayload(encoded: string): ScenarioConfig | null {
  try {
    if (!encoded || encoded.length > MAX_DECODE_LEN) return null;
    const raw = JSON.parse(fromBase64Url(encoded)) as Record<string, unknown>;
    if (raw.v !== 1) return null;

    const base = defaultScenario();
    const mode = parseSimulationMode(raw.mode) ?? base.mode;
    const location = parseGeoPoint(raw.location);
    if (!location) return null;

    const merged: ScenarioConfig = {
      ...base,
      mode,
      yieldKt: clampYieldKt(
        { yieldKt: raw.yieldKt, yieldMt: (raw as { yieldMt?: unknown }).yieldMt },
        base.yieldKt
      ),
      burst: raw.burst === "surface" ? "surface" : "air",
      scientificModelId: parseScientificModelId(raw.scientificModelId, mode),
      location,
      layers: parseLayers(raw.layers, base.layers),
      timelinePhase: Math.min(3, Math.max(0, Math.floor(Number(raw.timelinePhase) || 0))),
      showOsmContext: Boolean(raw.showOsmContext),
      showPopulationDensity: Boolean(raw.showPopulationDensity),
      showComparisonOnMap: raw.showComparisonOnMap !== false,
      presetId: typeof raw.presetId === "string" ? raw.presetId.slice(0, 64) : undefined,
      windDirectionDeg: normalizeWindDirection(Number(raw.windDirectionDeg ?? base.windDirectionDeg)),
      airburstHeight:
        raw.airburstHeight === "low" || raw.airburstHeight === "high" ? raw.airburstHeight : "optimal",
      windSpeedKmh: Math.min(150, Math.max(0, Number(raw.windSpeedKmh ?? base.windSpeedKmh))),
    };
    const presetId = merged.presetId;
    const weapon = findWeaponPreset(presetId);
    if (weapon) {
      const d = weaponScenarioDefaults(weapon);
      Object.assign(merged, d, { presetId, mode: "scientific" as const });
    }
    if (validateScenario(merged).length) return null;
    return merged;
  } catch {
    return null;
  }
}

export function readScenarioFromWindowSearch(search = window.location.search): ScenarioConfig | null {
  const params = new URLSearchParams(search);
  const encoded = params.get(PARAM);
  if (!encoded) return null;
  return configFromSharePayload(encoded);
}

export function shouldAutoRunFromWindowSearch(search = window.location.search): boolean {
  const params = new URLSearchParams(search);
  return params.get(RUN_PARAM) === "1";
}

export function buildScenarioShareUrl(
  config: ScenarioConfig,
  options?: { autoRun?: boolean; origin?: string }
): string | null {
  const encoded = encodeScenarioSharePayload(config);
  if (!encoded) return null;
  const href =
    options?.origin ??
    (typeof window !== "undefined" ? window.location.href : "https://austinbuhltech.com/play/ground-zero/");
  const url = new URL(href);
  url.search = "";
  url.searchParams.set(PARAM, encoded);
  if (options?.autoRun) url.searchParams.set(RUN_PARAM, "1");
  return url.toString();
}

export async function copyScenarioShareLink(config: ScenarioConfig): Promise<CopyShareLinkResult> {
  const url = buildScenarioShareUrl(config, { autoRun: true });
  if (!url) {
    return { ok: false, reason: config.location ? "payload_too_large" : "no_location" };
  }
  try {
    await navigator.clipboard.writeText(url);
    return { ok: true };
  } catch {
    return { ok: false, reason: "clipboard_blocked", manualUrl: url };
  }
}