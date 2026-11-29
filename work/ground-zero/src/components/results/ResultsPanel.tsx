import { FileDown, FileJson, Info, Loader2 } from "lucide-react";
import { formatYield } from "@/engine/scenario/yieldFormat";
import { findWeaponPreset, weaponYieldLabel } from "@/engine/scenario/realWeapons";
import { TIMELINE_PHASES } from "@/engine/simulation/results";
import { useScenarioStore } from "@/store/scenarioStore";
import { downloadReportHtml, downloadReportJson, downloadReport, downloadScenarioConfig } from "@/utils/exportReport";
import { LAYER_COLORS } from "@/services/geographic-data/layerStyles";
import { ComparisonPanel } from "./ComparisonPanel";
import { AssumptionsPanel } from "./AssumptionsPanel";
import { PopulationExposurePanel } from "./PopulationExposurePanel";
import { CasualtyImpactPanel } from "./CasualtyImpactPanel";
import { ModelReferencesPanel } from "./ModelReferencesPanel";

export function ResultsPanel() {
  const result = useScenarioStore((s) => s.result);
  const config = useScenarioStore((s) => s.config);
  const populationLoading = useScenarioStore((s) => s.populationLoading);
  const weapon = findWeaponPreset(config.presetId);

  return (
    <aside className="gz-sidebar gz-sidebar-right" aria-label="Simulation results">
      <header className="gz-sidebar-head">
        <h2>Results</h2>
      </header>
      {!result ? (
        <EmptyState />
      ) : (
        <>
          <section className="gz-section">
            <h3 className="gz-h3">Location</h3>
            <p className="gz-result-text">{result.location.label ?? "Selected point"}</p>
            <p className="gz-muted text-xs">
              {result.location.lat.toFixed(5)}, {result.location.lon.toFixed(5)}
            </p>
          </section>
          <section className="gz-section">
            <h3 className="gz-h3">Scenario</h3>
            <dl className="gz-dl">
              <div>
                <dt>Mode</dt>
                <dd>{result.config.mode}</dd>
              </div>
              {weapon && (
                <div>
                  <dt>Weapon</dt>
                  <dd>
                    {weapon.label}
                    <span className="gz-muted"> · {weapon.nation}</span>
                  </dd>
                </div>
              )}
              <div>
                <dt>Yield</dt>
                <dd>
                  {formatYield(result.config.yieldKt)}
                  {weapon?.yieldRangeKt && (
                    <span className="gz-muted text-xs block">{weaponYieldLabel(weapon)}</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Burst</dt>
                <dd>{result.config.burst}</dd>
              </div>
              <div>
                <dt>Wind</dt>
                <dd>
                  {Math.round(result.config.windDirectionDeg)}° · {Math.round(result.config.windSpeedKmh)} km/h
                </dd>
              </div>
              {result.config.burst === "air" && (
                <div>
                  <dt>Airburst height</dt>
                  <dd>{result.config.airburstHeight}</dd>
                </div>
              )}
              {result.config.mode === "scientific" && (
                <div>
                  <dt>Model</dt>
                  <dd className="text-xs">{result.model.name}</dd>
                </div>
              )}
            </dl>
          </section>
          <section className="gz-section">
            <h3 className="gz-h3">Active map layers</h3>
            <p className="gz-muted text-xs">
              {(Object.entries(config.layers) as [keyof typeof config.layers, boolean][])
                .filter(([, on]) => on)
                .map(([k]) => LAYER_COLORS[k].label)
                .join(" · ") || "None visible"}
            </p>
          </section>
          <section className="gz-section">
            <h3 className="gz-h3">Geographic coverage</h3>
            <p className="gz-muted text-xs mb-2">
              Ring sizes at {TIMELINE_PHASES[result.config.timelinePhase]?.label ?? "T+0"}. Earlier timeline
              steps show smaller footprints; use T+1 hour or T+1 day for full prompt-effect extent.
            </p>
            <ul className="gz-zone-list">
              {result.zones
                .filter((z) => z.radiusKm > 0 && config.layers[z.key])
                .map((z) => (
                  <li key={z.key}>
                    <span
                      className="gz-swatch"
                      style={{
                        background: LAYER_COLORS[z.key].fill,
                        borderColor: LAYER_COLORS[z.key].stroke,
                      }}
                    />
                    <div>
                      <strong>{z.label}</strong>
                      <p className="gz-muted text-xs">
                        ~{z.radiusKm.toFixed(2)} km · {result.areaKm2[z.key].toFixed(0)} km²
                      </p>
                    </div>
                  </li>
                ))}
            </ul>
          </section>
          {result.enrichmentNotices && result.enrichmentNotices.length > 0 && (
            <section className="gz-section">
              <h3 className="gz-h3">Data services</h3>
              <ul className="gz-ref-list">
                {result.enrichmentNotices.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </section>
          )}
          {result.licensedExposure && <PopulationExposurePanel exposure={result.licensedExposure} />}
          {result.casualtyEstimate && <CasualtyImpactPanel estimate={result.casualtyEstimate} />}
          <section className="gz-section">
            <h3 className="gz-h3">Nearby places (OpenStreetMap)</h3>
            {populationLoading ? (
              <p className="gz-muted text-sm flex items-center gap-2">
                <Loader2 size={14} className="gz-spin" /> Querying OpenStreetMap…
              </p>
            ) : result.populationContext ? (
              <>
                {result.populationContext.headline && (
                  <p className="gz-result-text text-sm font-medium">{result.populationContext.headline}</p>
                )}
                <p className="gz-result-text text-sm">{result.populationContext.detail}</p>
                {result.populationContext.source && (
                  <p className="gz-muted text-xs">Source: {result.populationContext.source}</p>
                )}
              </>
            ) : config.showOsmContext ? (
              <p className="gz-muted text-sm">No nearby place summary for this point.</p>
            ) : (
              <p className="gz-muted text-sm">Turn on Nearby places in the map layers panel to load OpenStreetMap context.</p>
            )}
          </section>
          <ModelReferencesPanel />
          <AssumptionsPanel result={result} />
          <section className="gz-section">
            <h3 className="gz-h3">Uncertainty</h3>
            <p className="gz-result-text text-sm">{result.model.uncertainty}</p>
            <p className="gz-muted text-xs mt-1">Model notes</p>
            <ul className="gz-ref-list">
              {result.model.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </section>
          <ComparisonPanel />
          <div className="gz-export-stack">
            <button type="button" className="gz-btn-secondary w-full" onClick={() => downloadScenarioConfig(config)}>
              <FileJson size={16} /> Export scenario config
            </button>
            <button type="button" className="gz-btn-primary w-full" onClick={() => downloadReport(result)}>
              <FileDown size={16} /> Export report (Markdown)
            </button>
            <button type="button" className="gz-btn-secondary w-full" onClick={() => downloadReportHtml(result)}>
              <FileDown size={16} /> Export report (HTML)
            </button>
            <button type="button" className="gz-btn-secondary w-full" onClick={() => downloadReportJson(result, config)}>
              <FileJson size={16} /> Export scenario JSON
            </button>
          </div>
        </>
      )}
    </aside>
  );
}

function EmptyState() {
  return (
    <div className="gz-empty">
      <Info size={20} aria-hidden />
      <p>Configure a location and run the simulation to see modeled effects, areas, and assumptions here.</p>
    </div>
  );
}