import type { LifeChapter } from "@/engine/chapters";
import { chapterRecapBullets } from "@/engine/chapterRecap";
import type { GameState } from "@/engine/types";

export function ChapterRecapModal({
  chapter,
  state,
  onContinue,
}: {
  chapter: LifeChapter;
  state: GameState;
  onContinue: () => void;
}) {
  const bullets = chapterRecapBullets(state, chapter);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chapter-recap-title"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-paper-line bg-paper-card p-6 shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
          Chapter complete
        </p>
        <h2 id="chapter-recap-title" className="font-display mt-2 text-3xl text-ink">
          {chapter.label}
        </h2>
        <p className="mt-1 text-ink-muted">{chapter.tagline}</p>
        <ul className="mt-5 space-y-2 text-sm text-ink-muted">
          {bullets.map((b) => (
            <li key={b} className="flex gap-2">
              <span className="text-accent" aria-hidden>
                ·
              </span>
              <span>{b}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="mt-8 w-full min-h-11 rounded-full bg-ink font-semibold text-paper hover:bg-accent"
          onClick={onContinue}
          autoFocus
        >
          Continue
        </button>
      </div>
    </div>
  );
}