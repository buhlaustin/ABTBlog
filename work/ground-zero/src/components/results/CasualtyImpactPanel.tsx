import type { CasualtyEstimate } from "@/types";

function fmtBand(label: string, band: { low: number; mid: number; high: number } | null) {
  if (!band) return null;
  if (band.mid <= 0) return null;
  return (
    <div className="gz-casualty-row">
      <dt>{label}</dt>
      <dd>
        {band.low.toLocaleString()}–{band.high.toLocaleString()}
        <span className="gz-muted"> (mid {band.mid.toLocaleString()})</span>
      </dd>
    </div>
  );
}

export function CasualtyImpactPanel({ estimate }: { estimate: CasualtyEstimate }) {
  if (estimate.unavailableReason && !estimate.immediateFatalities) {
    return (
      <section className="gz-section">
        <h3 className="gz-h3">Injuries &amp; fatalities (estimate)</h3>
        <p className="gz-muted text-sm">{estimate.unavailableReason}</p>
      </section>
    );
  }

  return (
    <section className="gz-section">
      <h3 className="gz-h3">Injuries &amp; fatalities (estimate)</h3>
      <p className="gz-muted text-xs mb-2">{estimate.methodologyNote}</p>
      <dl className="gz-dl gz-casualty-dl">
        {fmtBand("Immediate fatalities", estimate.immediateFatalities)}
        {fmtBand("Injuries requiring care", estimate.injuriesRequiringCare)}
        {estimate.populationInFallout != null && estimate.populationInFallout > 0 && (
          <div className="gz-casualty-row">
            <dt>In fallout plume</dt>
            <dd>{estimate.populationInFallout.toLocaleString()} people (WorldPop)</dd>
          </div>
        )}
        {fmtBand("Delayed fatalities (fallout)", estimate.delayedFatalities)}
      </dl>
      <ul className="gz-ref-list mt-2">
        {estimate.assumptions.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
    </section>
  );
}