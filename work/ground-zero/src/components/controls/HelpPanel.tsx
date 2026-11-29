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
              Population counts use <strong>WorldPop</strong> gridded data; optional density shading uses{" "}
              <strong>GHSL / GPW</strong> products (Creative Commons attribution in map and results).
            </li>
            <li>Map data © OpenStreetMap contributors.</li>
          </ul>
        </div>
      )}
    </section>
  );
}