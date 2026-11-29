import type { LicensedPopulationExposure } from "@/types";

export function PopulationExposurePanel({ exposure }: { exposure: LicensedPopulationExposure }) {
  return (
    <section className="gz-section">
      <h3 className="gz-h3">Population in modeled zones</h3>
      <p className="gz-muted text-xs">{exposure.summary}</p>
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
        Gridded population totals inside <strong>illustrative</strong> effect boundaries — not casualty or injury
        estimates.
      </p>
      <p className="gz-muted text-xs">
        {exposure.attributionLine}
      </p>
    </section>
  );
}