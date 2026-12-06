import type { Scene } from "@/engine/types";
import { personalizeNarrative } from "@/lib/narrative";

export function ScenePanel({ scene, characterName }: { scene: Scene; characterName: string }) {
  const body = personalizeNarrative(scene.narrative, characterName);
  return (
    <article className="scene-enter rounded-2xl border border-paper-line bg-white p-5 shadow-sm md:p-7">
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-accent-warm">
        {scene.location}
      </p>
      <h2 className="font-display mt-2 text-3xl text-ink">{scene.title}</h2>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">{body}</p>
    </article>
  );
}