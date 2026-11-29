import { useState } from "react";
import { ChevronDown, ChevronUp, BookOpen } from "lucide-react";

export function HelpPanel() {
  const [open, setOpen] = useState(false);

  return (
    <section className="gz-section gz-help">
      <button type="button" className="gz-help-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <BookOpen size={14} />
        <span>About this simulator</span>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {open && (
        <div className="gz-help-body">
          <p>
            Ground Zero maps <strong>hypothetical</strong> detonations for geography and humanitarian awareness. It is
            not a weapon-effects model, emergency planner, or forecast.
          </p>
          <ul>
            <li>
              <strong>Visual mode</strong> — exaggerated rings for teaching.
            </li>
            <li>
              <strong>Scientific mode</strong> — published scaling references with stated limits.
            </li>
            <li>
              <strong>WorldPop</strong> (CC BY 4.0) sums gridded population inside illustrative effect polygons;
              optional <strong>GPWv4 density</strong> map layer shares GHSL population lineage (CC).
            </li>
            <li>OSM <code>population=*</code> tags are supplementary community data, not exposure modeling.</li>
            <li>Map data © OpenStreetMap contributors.</li>
          </ul>
        </div>
      )}
    </section>
  );
}