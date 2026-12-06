import type { Scene } from "@/engine/types";

export function ScenePanel({ scene, characterName }: { scene: Scene; characterName: string }) {
  return (
    <article className="scene-enter rounded-2xl border border-paper-line bg-white p-5 shadow-sm md:p-7">
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-accent-warm">
        {scene.location}
      </p>
      <h2 className="font-display mt-2 text-3xl text-ink">{scene.title}</h2>
      <p className="mt-4 text-lg leading-relaxed text-ink-muted">
        {scene.narrative.replace(/\bYou\b/g, characterName.split(" ")[0] || "You")}
      </p>
    </article>
  );
}