import type { ScenarioConfig } from "@/types";
import { defaultScenario } from "@/engine/scenario/defaults";
import { validateScenario } from "@/engine/scenario/validation";
import { normalizeWindDirection } from "@/engine/scientific/scenarioOptions";

const PARAM = "s";
const MAX_ENCODED_LEN = 8000;
const MAX_DECODE_LEN = 12_000;

function toBase64Url(json: string): string {
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(encoded: string): string {
  const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
  return decodeURIComponent(escape(atob(b64 + pad)));
}

export function encodeScenarioSharePayload(config: ScenarioConfig): string | null {
  if (!config.location) return null;
  const payload = {
    v: 1 as const,
    mode: config.mode,
    yieldKt: config.yieldKt,
    burst: config.burst,
    scientificModelId: config.scientificModelId,
    location: config.location,
    layers: config.layers,
    timelinePhase: config.timelinePhase,
    showOsmContext: config.showOsmContext,
    showPopulationDensity: config.showPopulationDensity,
    showComparisonOnMap: config.showComparisonOnMap,
    presetId: config.presetId,
    windDirectionDeg: config.windDirectionDeg,
    airburstHeight: config.airburstHeight,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  if (encoded.length > MAX_ENCODED_LEN) return null;
  return encoded;
}

export function configFromSharePayload(encoded: string): ScenarioConfig | null {
  try {
    if (encoded.length > MAX_DECODE_LEN) return null;
    const raw = JSON.parse(fromBase64Url(encoded)) as Record<string, unknown>;
    if (raw.v !== 1) return null;
    const base = defaultScenario();
    const merged: ScenarioConfig = {
      ...base,
      mode: (raw.mode as ScenarioConfig["mode"]) ?? base.mode,
      yieldKt: Number(raw.yieldKt) || base.yieldKt,
      burst: (raw.burst as ScenarioConfig["burst"]) ?? base.burst,
      scientificModelId: String(raw.scientificModelId ?? base.scientificModelId),
      location: raw.location as ScenarioConfig["location"],
      layers: { ...base.layers, ...(raw.layers as ScenarioConfig["layers"]) },
      timelinePhase: Math.min(3, Math.max(0, Number(raw.timelinePhase) || 0)),
      showOsmContext: Boolean(raw.showOsmContext),
      showPopulationDensity: Boolean(raw.showPopulationDensity),
      showComparisonOnMap: raw.showComparisonOnMap !== false,
      presetId: typeof raw.presetId === "string" ? raw.presetId : undefined,
      windDirectionDeg: normalizeWindDirection(Number(raw.windDirectionDeg ?? base.windDirectionDeg)),
      airburstHeight:
        raw.airburstHeight === "low" || raw.airburstHeight === "high"
          ? raw.airburstHeight
          : "optimal",
    };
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

export function buildScenarioShareUrl(config: ScenarioConfig): string | null {
  const encoded = encodeScenarioSharePayload(config);
  if (!encoded) return null;
  const url = new URL(window.location.href);
  url.search = "";
  url.searchParams.set(PARAM, encoded);
  return url.toString();
}

export async function copyScenarioShareLink(config: ScenarioConfig): Promise<boolean> {
  const url = buildScenarioShareUrl(config);
  if (!url) return false;
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}