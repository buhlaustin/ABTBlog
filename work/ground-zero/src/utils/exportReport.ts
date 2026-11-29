import type { ScenarioConfig, SimulationResult } from "@/types";
import { formatYield } from "@/engine/scenario/yieldFormat";
import { findWeaponPreset, weaponYieldLabel } from "@/engine/scenario/realWeapons";

export const EXPORT_FORMAT_VERSION = 1;

export function buildReportMarkdown(result: SimulationResult): string {
  const lines: string[] = [];
  const title =
    result.location.label?.trim() || `${result.location.lat.toFixed(3)}, ${result.location.lon.toFixed(3)}`;
  lines.push(`# Ground Zero scenario report — ${title}`);
  lines.push("");
  lines.push(`Generated: ${result.runAt}`);
  lines.push(`Location: ${result.location.label ?? ""} (${result.location.lat.toFixed(5)}, ${result.location.lon.toFixed(5)})`);
  lines.push(`Mode: ${result.config.mode}`);
  const weapon = findWeaponPreset(result.config.presetId);
  if (weapon) {
    lines.push(`Weapon: ${weapon.label} (${weapon.designator}, ${weapon.nation})`);
    lines.push(`Yield basis: ${weapon.yieldSource} — ${weaponYieldLabel(weapon)}`);
  }
  lines.push(`Yield: ${formatYield(result.config.yieldKt)}`);
  lines.push(`Burst type: ${result.config.burst}`);
  lines.push(`Wind: ${Math.round(result.config.windDirectionDeg)}° · ${Math.round(result.config.windSpeedKmh)} km/h`);
  if (result.config.burst === "air") {
    lines.push(`Airburst height: ${result.config.airburstHeight}`);
  }
  if (result.config.mode === "scientific") {
    lines.push(`Scientific model: ${result.model.name} (${result.config.scientificModelId})`);
  }
  lines.push("");
  lines.push("## Modeled zones");
  for (const z of result.zones) {
    if (z.radiusKm <= 0) continue;
    lines.push(`- **${z.label}**: ~${z.radiusKm.toFixed(2)} km radius — ${z.description}`);
    lines.push(`  - Area ≈ ${result.areaKm2[z.key].toFixed(1)} km²`);
  }
  lines.push("");
  lines.push("## Model");
  lines.push(`- **${result.model.name}**`);
  result.model.references.forEach((r) => lines.push(`- Reference: ${r}`));
  lines.push("");
  lines.push("### Assumptions");
  result.model.assumptions.forEach((a) => lines.push(`- ${a}`));
  lines.push("");
  lines.push("### Notes");
  result.model.limitations.forEach((l) => lines.push(`- ${l}`));
  lines.push("");
  lines.push(`**Uncertainty:** ${result.model.uncertainty}`);
  if (result.casualtyEstimate?.immediateFatalities) {
    const f = result.casualtyEstimate.immediateFatalities;
    const i = result.casualtyEstimate.injuriesRequiringCare;
    const d = result.casualtyEstimate.delayedFatalities;
    lines.push("");
    lines.push("## Casualty estimates (WorldPop + planning fractions)");
    lines.push(`- Immediate fatalities (mid): ${f.mid.toLocaleString()} (range ${f.low.toLocaleString()}–${f.high.toLocaleString()})`);
    if (i) {
      lines.push(`- Injuries requiring care (mid): ${i.mid.toLocaleString()} (range ${i.low.toLocaleString()}–${i.high.toLocaleString()})`);
    }
    if (d && d.mid > 0) {
      lines.push(`- Delayed fallout fatalities (mid): ${d.mid.toLocaleString()}`);
    }
    lines.push(result.casualtyEstimate.methodologyNote);
  }
  if (result.licensedExposure) {
    lines.push("");
    lines.push("## Population in modeled zones");
    lines.push(result.licensedExposure.attributionLine);
    for (const z of result.licensedExposure.zones) {
      if (z.totalPopulation == null) continue;
      lines.push(
        `- ${z.label}: ~${Math.round(z.totalPopulation).toLocaleString()} people in modeled polygon (${z.dataSource})`
      );
    }
  }
  if (result.populationContext) {
    lines.push("");
    lines.push("## Nearby places (OpenStreetMap)");
    if (result.populationContext.headline) lines.push(result.populationContext.headline);
    lines.push(result.populationContext.detail);
    if (result.populationContext.source) lines.push(`Source: ${result.populationContext.source}`);
  }
  lines.push("");
  lines.push("---");
  lines.push("Ground Zero — Austin Buhl Tech Lab · austinbuhltech.com");
  return lines.join("\n");
}

function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadReport(result: SimulationResult): void {
  downloadBlob(`ground-zero-report-${Date.now()}.md`, new Blob([buildReportMarkdown(result)], { type: "text/markdown;charset=utf-8" }));
}

export function buildReportHtml(result: SimulationResult): string {
  const md = buildReportMarkdown(result)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const body = md
    .split("\n")
    .map((line) =>
      line.startsWith("# ")
        ? `<h1>${line.slice(2)}</h1>`
        : line.startsWith("## ")
          ? `<h2>${line.slice(3)}</h2>`
          : line.startsWith("### ")
            ? `<h3>${line.slice(4)}</h3>`
            : line.trim() === ""
              ? ""
              : `<p>${line}</p>`
    )
    .filter(Boolean)
    .join("\n");
  const title =
    result.location.label?.trim() || `${result.location.lat.toFixed(3)}, ${result.location.lon.toFixed(3)}`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><title>Ground Zero — ${title}</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:2rem auto;padding:0 1rem;background:#0f1419;color:#e2e8f0}h1{color:#38bdf8}h2,h3{color:#94a3b8;font-size:1.1rem}</style></head><body>
${body}
</body></html>`;
}

export function downloadReportHtml(result: SimulationResult): void {
  downloadBlob(`ground-zero-report-${Date.now()}.html`, new Blob([buildReportHtml(result)], { type: "text/html;charset=utf-8" }));
}

export function downloadScenarioConfig(config: ScenarioConfig): void {
  const payload = {
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    config,
  };
  downloadBlob(`ground-zero-config-${Date.now()}.json`, new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" }));
}

export function downloadReportJson(result: SimulationResult, ui?: ScenarioConfig): void {
  const payload = {
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    ...result,
    ...(ui
      ? {
          layers: ui.layers,
          timelinePhase: ui.timelinePhase,
          showOsmContext: ui.showOsmContext,
          showPopulationDensity: ui.showPopulationDensity,
          showComparisonOnMap: ui.showComparisonOnMap,
          presetId: ui.presetId,
          windDirectionDeg: ui.windDirectionDeg,
          airburstHeight: ui.airburstHeight,
          windSpeedKmh: ui.windSpeedKmh,
        }
      : {}),
  };
  downloadBlob(`ground-zero-scenario-${Date.now()}.json`, new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" }));
}