import type { GameState } from "@/engine/types";
import { shortDate } from "@/engine/calendar";

export function JournalPanel({ state }: { state: GameState }) {
  const entries = [...state.journal].reverse().slice(0, 8);

  return (
    <section
      aria-label="Timeline journal"
      className="rounded-xl border border-paper-line bg-paper-card p-4"
    >
      <h3 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
        Journal
      </h3>
      <ol className="mt-3 max-h-64 space-y-3 overflow-y-auto pr-1 text-sm">
        {entries.length === 0 && (
          <li className="text-ink-faint">Your fork points will appear here.</li>
        )}
        {entries.map((e) => (
          <li key={e.id} className="border-l-2 border-accent/40 pl-3">
            <p className="text-xs font-medium text-ink-faint">
              {shortDate(e.monthIndex)} · age {e.age}
            </p>
            <p className="text-ink">{e.summary}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}