import { checkPrereqs } from "@/engine/effects";
import type { GameState, Scene } from "@/engine/types";
import { fillTokens } from "./tokens";

export { fillTokens };

/** Back-compat helper: token fill using only the character name. */
export function personalizeNarrative(text: string, characterName: string): string {
  return fillTokens(text, { name: characterName });
}

/** Base narrative plus any conditional variants that match this run. */
export function renderNarrative(scene: Scene, state: GameState): string {
  const parts = [scene.narrative.trim()];
  for (const v of scene.variants ?? []) {
    if (checkPrereqs(state, v.when)) parts.push(v.text.trim());
  }
  return fillTokens(parts.join(" "), state.character);
}
