import type { GameState, Scene } from "@/engine/types";
import { fillTokens, renderNarrative } from "@/lib/narrative";

export function ScenePanel({ scene, state }: { scene: Scene; state: GameState }) {
  const body = renderNarrative(scene, state);
  return (
    <article className="scene-enter rounded-2xl border border-paper-line bg-white p-5 shadow-sm md:p-7">
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-accent-warm">
        {scene.location}
      </p>
      <h2 className="font-display mt-2 text-3xl text-ink">{fillTokens(scene.title, state.character)}</h2>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">{body}</p>
    </article>
  );
}
