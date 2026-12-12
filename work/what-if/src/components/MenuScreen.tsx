import { createNewGame } from "@/engine/engine";
import { loadLastGender, loadLastSeed } from "@/engine/storage";
import { hasSave, useGameStore } from "@/store/gameStore";

export function MenuScreen() {
  const resume = useGameStore((s) => s.resume);
  const reset = useGameStore((s) => s.reset);
  const newGame = useGameStore((s) => s.newGame);
  const lastSeed = loadLastSeed();

  const startCreate = () => {
    reset();
    useGameStore.setState({ state: createNewGame() });
  };

  const replaySeed = () => {
    if (lastSeed === null) return;
    reset();
    newGame(
      {
        name: "Alex Morgan",
        major: "Undeclared",
        hometown: "Greyton",
        gender: loadLastGender(),
      },
      lastSeed
    );
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center bg-paper px-4 py-12">
      <p className="text-sm font-medium uppercase tracking-[0.2em] text-accent">
        Marlowe University → Age 30
      </p>
      <h1 className="font-display mt-3 text-center text-5xl text-ink md:text-6xl">
        What If?
      </h1>
      <p className="mt-4 max-w-md text-center text-lg text-ink-muted">
        A butterfly-effect life sim about friendships, work, detours, and the stories
        you didn&apos;t know you were writing.
      </p>
      <div className="mt-10 flex w-full max-w-xs flex-col gap-3">
        <button
          type="button"
          onClick={startCreate}
          className="min-h-12 rounded-full bg-ink px-6 py-3 text-base font-semibold text-paper transition hover:bg-accent"
        >
          Begin at eighteen
        </button>
        {hasSave() && (
          <button
            type="button"
            onClick={resume}
            className="min-h-12 rounded-full border border-paper-line bg-paper-card px-6 py-3 font-semibold text-ink transition hover:border-accent hover:text-accent"
          >
            Resume saved life
          </button>
        )}
        {lastSeed !== null && (
          <button
            type="button"
            onClick={replaySeed}
            className="min-h-12 rounded-full border border-dashed border-paper-line px-6 py-3 text-sm font-semibold text-ink-muted transition hover:border-accent hover:text-accent"
          >
            Same seed quick start ({lastSeed})
          </button>
        )}
      </div>
      <p className="mt-12 max-w-sm text-center text-xs text-ink-faint">
        Fictional characters and places. Keyboard: 1–4 or A–D on choices. Saves stay in
        this browser.
      </p>
    </div>
  );
}