import { SCENE_MAP } from "@/data/scenes";
import { fillTokens } from "@/lib/tokens";
import { shortDate } from "@/engine/calendar";
import type { GameState } from "@/engine/types";

export function PendingPanel({ state }: { state: GameState }) {
  const upcoming = state.pending
    .filter((p) => !p.consumed && p.triggerMonth > state.monthIndex)
    .sort((a, b) => a.triggerMonth - b.triggerMonth)
    .slice(0, 4);

  if (!upcoming.length) return null;

  return (
    <section className="rounded-xl border border-dashed border-paper-line bg-paper-card/60 p-4">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
        On the horizon
      </h3>
      <ul className="mt-2 space-y-2 text-sm text-ink-muted">
        {upcoming.map((p) => {
          const scene = SCENE_MAP[p.sceneId];
          return (
            <li key={p.delayId}>
              <span className="font-medium text-ink">
                {scene ? fillTokens(scene.title, state.character) : "Something brewing"}
              </span>
              <span className="text-ink-faint"> · {shortDate(p.triggerMonth)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}