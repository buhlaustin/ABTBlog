import type { SimulationResult } from "@/types";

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
  if (result.populationContext) {
    lines.push("");
    lines.push("## Population context");
    lines.push(result.populationContext.detail);
  }
  lines.push("");
  lines.push("---");
  lines.push("Ground Zero — Austin Buhl Tech Lab. For humanitarian awareness and geography education only.");
  return lines.join("\n");
}

export function downloadReport(result: SimulationResult): void {
  const md = buildReportMarkdown(result);
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ground-zero-hypothetical-report-${Date.now()}.md`;
  a.click();
  URL.revokeObjectURL(url);
}