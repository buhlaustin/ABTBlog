import type { ScenarioConfig, SimulationResult } from "@/types";

export function buildReportMarkdown(result: SimulationResult): string {
  const lines: string[] = [];
  lines.push("# Ground Zero — Hypothetical Educational Simulation Report");
  lines.push("");
  lines.push("**This document is not a forecast.** It describes an illustrative, user-configured scenario.");
  lines.push("");
  lines.push(`Generated: ${result.runAt}`);
  lines.push(`Location: ${result.location.label ?? ""} (${result.location.lat.toFixed(5)}, ${result.location.lon.toFixed(5)})`);
  lines.push(`Mode: ${result.config.mode}`);
  lines.push(`Hypothetical yield: ${result.config.yieldKt} kt`);
  lines.push(`Burst type: ${result.config.burst}`);
  if (result.config.mode === "scientific") {
    lines.push(`Scientific model: ${result.model.name} (${result.config.scientificModelId})`);
  }
  lines.push("");
  lines.push("## Modeled zones (educational)");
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
  lines.push("### Limitations");
  result.model.limitations.forEach((l) => lines.push(`- ${l}`));
  lines.push("");
  lines.push(`**Uncertainty:** ${result.model.uncertainty}`);
  if (result.licensedExposure) {
    lines.push("");
    lines.push("## Population in modeled zones");
    lines.push(result.licensedExposure.attributionLine);
    for (const z of result.licensedExposure.zones) {
      if (z.totalPopulation == null) continue;
      lines.push(
        `- ${z.label}: ~${Math.round(z.totalPopulation).toLocaleString()} people in illustrative polygon (${z.dataSource})`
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
  lines.push("Ground Zero — Austin Buhl Tech Lab. For humanitarian awareness and geography education only.");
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
  downloadBlob(`ground-zero-hypothetical-report-${Date.now()}.md`, new Blob([buildReportMarkdown(result)], { type: "text/markdown;charset=utf-8" }));
}

export function buildReportHtml(result: SimulationResult): string {
  const md = buildReportMarkdown(result)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  const body = md
    .split("\n")
    .map((line) => (line.startsWith("# ") ? `<h1>${line.slice(2)}</h1>` : line.startsWith("## ") ? `<h2>${line.slice(3)}</h2>` : `<p>${line}</p>`))
    .join("\n");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><title>Ground Zero — Hypothetical Report</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:2rem auto;padding:0 1rem;background:#0f1419;color:#e2e8f0}h1{color:#38bdf8}h2{color:#94a3b8;font-size:1.1rem}</style></head><body>
<p><strong>Hypothetical educational simulation — not a forecast.</strong></p>
${body}
</body></html>`;
}

export function downloadReportHtml(result: SimulationResult): void {
  downloadBlob(`ground-zero-hypothetical-report-${Date.now()}.html`, new Blob([buildReportHtml(result)], { type: "text/html;charset=utf-8" }));
}

export function downloadScenarioConfig(config: ScenarioConfig): void {
  const payload = {
    disclaimer: "Hypothetical educational scenario configuration.",
    config,
  };
  downloadBlob(`ground-zero-config-${Date.now()}.json`, new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" }));
}

export function downloadReportJson(result: SimulationResult, ui?: ScenarioConfig): void {
  const payload = {
    disclaimer: "Hypothetical educational simulation — not operational forecasting.",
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