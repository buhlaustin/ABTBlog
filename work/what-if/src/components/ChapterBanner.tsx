import { chapterAt } from "@/engine/chapters";
import type { GameState } from "@/engine/types";

export function ChapterBanner({ state }: { state: GameState }) {
  const chapter = chapterAt(state.monthIndex);
  const isNew = !state.seenChapters.includes(chapter.id);
  return (
    <div
      className={`rounded-xl border px-4 py-3 transition ${
        isNew
          ? "border-accent/40 bg-accent/5"
          : "border-paper-line bg-paper-card/80"
      }`}
    >
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
        {isNew ? "New chapter" : "Chapter"}
      </p>
      <p className="font-display text-xl text-ink">
        {chapter.label}
        <span className="text-ink-muted"> · {chapter.tagline}</span>
      </p>
    </div>
  );
}