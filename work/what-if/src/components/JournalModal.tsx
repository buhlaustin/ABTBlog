import type { GameState } from "@/engine/types";
import { shortDate } from "@/engine/calendar";
import { downloadJournalFile, journalToPlainText } from "@/lib/format";
import { useState } from "react";

export function JournalModal({
  state,
  onClose,
}: {
  state: GameState;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const entries = [...state.journal].reverse();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Full timeline journal"
    >
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-2xl border border-paper-line bg-paper-card shadow-xl sm:rounded-2xl">
        <header className="flex items-center justify-between border-b border-paper-line px-4 py-3">
          <h2 className="font-display text-xl text-ink">Timeline journal</h2>
          <button
            type="button"
            className="min-h-10 rounded-full px-3 text-sm font-medium text-ink-muted hover:text-ink"
            onClick={onClose}
          >
            Close
          </button>
        </header>
        <ol className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm">
          {entries.map((e) => (
            <li key={e.id} className="border-l-2 border-accent/40 pl-3">
              <p className="text-xs font-medium text-ink-faint">
                {shortDate(e.monthIndex)} · age {e.age}
              </p>
              <p className="text-ink">{e.summary}</p>
            </li>
          ))}
        </ol>
        <footer className="flex flex-wrap gap-2 border-t border-paper-line p-4">
          <button
            type="button"
            className="min-h-10 flex-1 rounded-full border border-paper-line px-4 text-sm font-semibold"
            onClick={async () => {
              await navigator.clipboard.writeText(
                journalToPlainText(state.character.name, state.journal)
              );
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            className="min-h-10 flex-1 rounded-full bg-accent px-4 text-sm font-semibold text-white"
            onClick={() =>
              downloadJournalFile(state.character.name, state.journal)
            }
          >
            Download
          </button>
        </footer>
      </div>
    </div>
  );
}