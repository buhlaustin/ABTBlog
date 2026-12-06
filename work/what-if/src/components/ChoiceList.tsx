import type { Scene, SceneChoice } from "@/engine/types";

export function ChoiceList({
  scene,
  onChoose,
}: {
  scene: Scene;
  onChoose: (choice: SceneChoice) => void;
}) {
  return (
    <div
      className="mt-4 grid gap-3 md:grid-cols-2"
      role="listbox"
      aria-label="Choices"
    >
      {scene.choices.map((choice, i) => (
        <button
          key={choice.id}
          type="button"
          role="option"
          className="group min-h-[4.5rem] rounded-xl border border-paper-line bg-paper-card p-4 text-left transition hover:border-accent hover:shadow-md focus:border-accent"
          onClick={() => onChoose(choice)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onChoose(choice);
            }
          }}
        >
          <span className="text-xs font-medium text-ink-faint">
            {String.fromCharCode(65 + i)}
          </span>
          <p className="mt-1 font-semibold text-ink group-hover:text-accent">
            {choice.label}
          </p>
          {choice.detail && (
            <p className="mt-1 text-sm text-ink-muted">{choice.detail}</p>
          )}
        </button>
      ))}
    </div>
  );
}