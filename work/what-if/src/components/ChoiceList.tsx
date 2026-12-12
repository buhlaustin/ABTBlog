import { useEffect } from "react";
import type { Scene, SceneChoice } from "@/engine/types";
import { choiceEffectHint } from "@/lib/format";
import { fillTokens } from "@/lib/tokens";
import type { GameState } from "@/engine/types";

export function ChoiceList({
  scene,
  choices: choicesProp,
  character,
  onChoose,
}: {
  scene: Scene;
  choices?: SceneChoice[];
  character?: GameState["character"];
  onChoose: (choice: SceneChoice) => void;
}) {
  const choices = choicesProp ?? scene.choices;
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const key = e.key.toLowerCase();
      const idx =
        key >= "1" && key <= "9"
          ? Number(key) - 1
          : key >= "a" && key <= "z"
            ? key.charCodeAt(0) - "a".charCodeAt(0)
            : -1;
      if (idx < 0 || idx >= choices.length) return;
      e.preventDefault();
      onChoose(choices[idx]);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [choices, onChoose]);

  return (
    <div>
      <p className="mb-2 text-xs text-ink-faint">
        Press <kbd className="rounded bg-paper-line px-1">1</kbd>–
        <kbd className="rounded bg-paper-line px-1">{choices.length}</kbd> or{" "}
        <kbd className="rounded bg-paper-line px-1">A</kbd>–
        <kbd className="rounded bg-paper-line px-1">
          {String.fromCharCode(64 + choices.length)}
        </kbd>{" "}
        to choose
      </p>
      <div
        className="grid gap-3 md:grid-cols-2"
        role="listbox"
        aria-label="Choices"
      >
        {choices.map((choice, i) => {
          const hint = choiceEffectHint(choice.effects);
          return (
            <button
              key={choice.id}
              type="button"
              role="option"
              className="group min-h-[4.5rem] rounded-xl border border-paper-line bg-paper-card p-4 text-left transition hover:border-accent hover:shadow-md focus:border-accent"
              onClick={() => onChoose(choice)}
            >
              <span className="text-xs font-medium text-ink-faint">
                {String.fromCharCode(65 + i)}
              </span>
              <p className="mt-1 font-semibold text-ink group-hover:text-accent">
                {character ? fillTokens(choice.label, character) : choice.label}
              </p>
              {choice.detail && (
                <p className="mt-1 text-sm text-ink-muted">{character ? fillTokens(choice.detail, character) : choice.detail}</p>
              )}
              {hint && (
                <p className="mt-2 text-xs font-medium text-accent/90">{hint}</p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}