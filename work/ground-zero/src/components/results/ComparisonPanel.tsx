import { GitCompare } from "lucide-react";
import { useScenarioStore } from "@/store/scenarioStore";

export function ComparisonPanel() {
  const result = useScenarioStore((s) => s.result);
  const comparison = useScenarioStore((s) => s.comparison);
  const baseline = useScenarioStore((s) => s.comparisonBaseline);
  const save = useScenarioStore((s) => s.saveForComparison);
  const clear = useScenarioStore((s) => s.clearComparison);

  return (
    <section className="gz-section">
      <h3 className="gz-h3">Scenario comparison</h3>
      <p className="gz-muted text-xs">
        Save the current run, change yield or location, run again, then save to compare radii.
      </p>
      <div className="gz-compare-actions">
        <button type="button" className="gz-btn-secondary text-xs" disabled={!result} onClick={save}>
          <GitCompare size={14} />
          {baseline ? "Compare with saved run" : "Save run for comparison"}
        </button>
        {(comparison || baseline) && (
          <button type="button" className="gz-btn-ghost text-xs" onClick={clear}>
            Clear
          </button>
        )}
      </div>
      {baseline && !comparison && (
        <p className="gz-muted text-xs mt-2">
          Baseline saved — {baseline.config.yieldKt} kt · {baseline.config.burst} · {baseline.config.mode}
          {baseline.location.label ? ` · ${baseline.location.label}` : ""}. Run a new scenario and compare.
        </p>
      )}
      {comparison && (
        <dl className="gz-dl gz-compare-meta text-xs mt-2">
          <div>
            <dt>Saved run</dt>
            <dd>
              {comparison.resultA.config.yieldKt} kt · {comparison.resultA.config.burst} ·{" "}
              {comparison.resultA.config.mode}
            </dd>
          </div>
          <div>
            <dt>Current run</dt>
            <dd>
              {comparison.resultB.config.yieldKt} kt · {comparison.resultB.config.burst} ·{" "}
              {comparison.resultB.config.mode}
            </dd>
          </div>
        </dl>
      )}
      {comparison &&
        (comparison.resultA.location.lat !== comparison.resultB.location.lat ||
          comparison.resultA.location.lon !== comparison.resultB.location.lon) && (
          <p className="gz-muted text-xs text-amber-200/90 mt-2">
            Baseline and current runs use different map points. Dashed ring follows the saved baseline location.
          </p>
        )}
      {comparison && (
        <ul className="gz-compare-list">
          {comparison.layerDeltas.map((d) => (
            <li key={d.key}>
              <span>{d.label}</span>
              <span className={d.deltaKm >= 0 ? "gz-up" : "gz-down"}>
                {d.radiusKmA.toFixed(2)} → {d.radiusKmB.toFixed(2)} km ({d.deltaKm >= 0 ? "+" : ""}
                {d.deltaKm.toFixed(2)} km)
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}