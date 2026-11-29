import type { GeoPoint, ScenarioConfig } from "@/types";
import { SCIENTIFIC_MODELS } from "@/engine/scientific/modelRunner";

export type ValidationIssue = { field: string; message: string };

export function validateScenario(config: ScenarioConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!config.location) {
    issues.push({ field: "location", message: "Select a detonation location on the map or via search." });
  } else {
    const { lat, lon } = config.location;
    if (lat < -90 || lat > 90) issues.push({ field: "location", message: "Latitude must be between −90 and 90." });
    if (lon < -180 || lon > 180) issues.push({ field: "location", message: "Longitude must be between −180 and 180." });
  }
  if (config.yieldKt <= 0 || !Number.isFinite(config.yieldKt)) {
    issues.push({ field: "yieldKt", message: "Yield must be a positive number (kilotons)." });
  }
  if (config.yieldKt > 100_000) {
    issues.push({ field: "yieldKt", message: "Yield must be 100,000 kt or less." });
  }
  if (config.mode === "scientific" && !SCIENTIFIC_MODELS[config.scientificModelId]) {
    issues.push({ field: "scientificModelId", message: "Choose a scientific model from the list." });
  }
  if (!Number.isFinite(config.windDirectionDeg)) {
    issues.push({ field: "windDirectionDeg", message: "Wind direction must be a number." });
  } else if (config.windDirectionDeg < 0 || config.windDirectionDeg > 360) {
    issues.push({ field: "windDirectionDeg", message: "Wind direction must be between 0° and 360°." });
  }
  if (config.timelinePhase < 0 || config.timelinePhase > 3 || !Number.isFinite(config.timelinePhase)) {
    issues.push({ field: "timelinePhase", message: "Timeline phase must be between T+0 and T+1 day." });
  }
  if (!["low", "optimal", "high"].includes(config.airburstHeight)) {
    issues.push({ field: "airburstHeight", message: "Airburst height must be low, optimal, or high." });
  }
  if (!Number.isFinite(config.windSpeedKmh) || config.windSpeedKmh < 0 || config.windSpeedKmh > 150) {
    issues.push({ field: "windSpeedKmh", message: "Wind speed must be between 0 and 150 km/h." });
  }
  return issues;
}

export function parseCoordinates(raw: string): GeoPoint | null {
  const parts = raw.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const lat = Number(parts[0]);
  const lon = Number(parts[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon, label: `${lat.toFixed(4)}, ${lon.toFixed(4)}` };
}