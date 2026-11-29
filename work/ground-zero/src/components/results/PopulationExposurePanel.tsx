import type { LicensedPopulationExposure } from "@/types";

export function PopulationExposurePanel({ exposure }: { exposure: LicensedPopulationExposure }) {
  return (
    <section className="gz-section">
      <h3 className="gz-h3">Licensed population estimates</h3>
      <p className="gz-muted text-xs">{exposure.methodology}</p>
      {exposure.unavailableReason && (
        <p className="gz-error text-xs mt-1">{exposure.unavailableReason}</p>
      )}
      <table className="gz-exposure-table">
        <thead>
          <tr>
            <th>Zone</th>
            <th>People (est.)</th>
            <th>Area km²</th>
          </tr>
        </thead>
        <tbody>
          {exposure.zones.map((z) => (
            <tr key={z.key}>
              <td>{z.label}</td>
              <td>
                {z.totalPopulation != null ? Math.round(z.totalPopulation).toLocaleString() : "—"}
              </td>
              <td>{z.areaKm2 != null ? z.areaKm2.toFixed(1) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="gz-muted text-xs mt-2">
        These are modeled gridded populations inside <strong>illustrative</strong> effect shapes — not
        forecasts of casualties or injuries.
      </p>
      <ul className="gz-ref-list">
        {exposure.licenses.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </section>
  );
}