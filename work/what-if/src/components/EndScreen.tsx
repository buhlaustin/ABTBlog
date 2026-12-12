import { ENDING_LABELS, endingTeaser, type EndingId } from "@/engine/endings";
import { downloadJournalFile, journalToPlainText } from "@/lib/format";
import { useGameStore } from "@/store/gameStore";
import { useState } from "react";

export function EndScreen() {
  const state = useGameStore((s) => s.state);
  const openReplay = useGameStore((s) => s.openReplay);
  const reset = useGameStore((s) => s.reset);
  const [copied, setCopied] = useState(false);

  if (!state?.endingId) return null;
  const endingId = state.endingId as EndingId;

  const copyJournal = async () => {
    const text = journalToPlainText(state.character.name, state.journal);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex min-h-full flex-col items-center bg-paper px-4 py-12">
      <p className="text-sm uppercase tracking-[0.2em] text-accent">Age thirty</p>
      <h1 className="font-display mt-2 text-center text-4xl text-ink md:text-5xl">
        {ENDING_LABELS[endingId]}
      </h1>
      <p className="mt-4 max-w-xl text-center text-lg text-ink-muted">
        {endingTeaser(endingId, state)}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          className="min-h-11 rounded-full bg-ink px-6 font-semibold text-paper hover:bg-accent"
          onClick={openReplay}
        >
          Compare your timeline
        </button>
        <button
          type="button"
          className="min-h-11 rounded-full border border-paper-line px-6 font-semibold text-ink hover:border-accent"
          onClick={copyJournal}
        >
          {copied ? "Journal copied" : "Copy journal"}
        </button>
        <button
          type="button"
          className="min-h-11 rounded-full border border-paper-line px-6 font-semibold text-ink hover:border-accent"
          onClick={() => downloadJournalFile(state.character.name, state.journal)}
        >
          Download journal
        </button>
        <button
          type="button"
          className="min-h-11 rounded-full border border-paper-line px-6 font-semibold text-ink hover:border-accent"
          onClick={reset}
        >
          Return to menu
        </button>
      </div>
    </div>
  );
}