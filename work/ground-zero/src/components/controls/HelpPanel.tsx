import { useState } from "react";
import { ChevronDown, ChevronUp, BookOpen } from "lucide-react";

export function HelpPanel() {
  const [open, setOpen] = useState(false);

  return (
    <section className="gz-section gz-help">
      <button type="button" className="gz-help-toggle" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <BookOpen size={14} />
        <span>How it works</span>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {open && (
        <div className="gz-help-body">
          <p>Pick a real place, set yield and burst, then run to see modeled distances on the map.</p>
          <ul>
            <li>
              <strong>Visual</strong> — readability spacing on top of the same effect families.
            </li>
            <li>
              <strong>Scientific</strong> — separate formula per effect (see Scaling references after a run).
            </li>
            <li>
              <strong>Wind</strong> — direction and speed shape the fallout ellipse on surface bursts.
            </li>
            <li>
              <strong>Airburst height</strong> — adjusts blast and thermal rings when burst is air.
            </li>
          </ul>
        </div>
      )}
    </section>
  );
}