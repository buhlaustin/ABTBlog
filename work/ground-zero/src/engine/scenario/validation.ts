import type { GeoPoint, ScenarioConfig } from "@/types";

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
    issues.push({ field: "yieldKt", message: "Yield above 100,000 kt is outside this educational tool." });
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