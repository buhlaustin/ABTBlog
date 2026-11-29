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
          <p>Pick a real place, set a scenario, and run the simulation to explore modeled distances on the map.</p>
          <ul>
            <li>
              <strong>Visual</strong> — simplified rings for clarity on the map.
            </li>
            <li>
              <strong>Scientific</strong> — published scaling relationships with documented limits.
            </li>
          </ul>
        </div>
      )}
    </section>
  );
}