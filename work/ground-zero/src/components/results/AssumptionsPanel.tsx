import type { SimulationResult } from "@/types";

export function AssumptionsPanel({ result }: { result: SimulationResult }) {
  return (
    <section className="gz-section">
      <h3 className="gz-h3">Assumptions &amp; provenance</h3>
      <ul className="gz-ref-list">
        {result.model.assumptions.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      <p className="gz-muted text-xs mt-2">Provenance: {result.model.provenance}</p>
    </section>
  );
}