import { FileDown, Info } from "lucide-react";
import { useScenarioStore } from "@/store/scenarioStore";
import { downloadReport } from "@/utils/exportReport";
import { LAYER_COLORS } from "@/services/geographic-data/layerStyles";

export function ResultsPanel() {
  const result = useScenarioStore((s) => s.result);
  const config = useScenarioStore((s) => s.config);

  return (
    <aside className="gz-sidebar gz-sidebar-right" aria-label="Simulation results">
      <header className="gz-sidebar-head">
        <h2>Results</h2>
        <p className="gz-muted">Modeled estimates — not real-world predictions.</p>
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
              <div>
                <dt>Yield</dt>
                <dd>{result.config.yieldKt} kt (hypothetical)</dd>
              </div>
              <div>
                <dt>Burst</dt>
                <dd>{result.config.burst}</dd>
              </div>
            </dl>
          </section>
          <section className="gz-section">
            <h3 className="gz-h3">Geographic coverage</h3>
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
          {result.populationContext && (
            <section className="gz-section">
              <h3 className="gz-h3">Population context</h3>
              <p className="gz-result-text text-sm">{result.populationContext.detail}</p>
            </section>
          )}
          <section className="gz-section">
            <h3 className="gz-h3">Model</h3>
            <p className="gz-result-text font-medium">{result.model.name}</p>
            <ul className="gz-ref-list">
              {result.model.references.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <p className="gz-muted text-xs mt-2">{result.model.uncertainty}</p>
          </section>
          <section className="gz-section">
            <h3 className="gz-h3">Limitations</h3>
            <ul className="gz-ref-list">
              {result.model.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </section>
          <button type="button" className="gz-btn-primary w-full" onClick={() => downloadReport(result)}>
            <FileDown size={16} /> Export hypothetical report
          </button>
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