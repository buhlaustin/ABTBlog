import { useEffect } from "react";
import { useGameStore } from "@/store/gameStore";
import { StatHud } from "./StatHud";
import { ScenePanel } from "./ScenePanel";
import { ChoiceList } from "./ChoiceList";
import { RelationshipPanel } from "./RelationshipPanel";
import { JournalPanel } from "./JournalPanel";
import { ChapterBanner } from "./ChapterBanner";
import { PendingPanel } from "./PendingPanel";

export function GameShell() {
  const state = useGameStore((s) => s.state);
  const scene = useGameStore((s) => s.activeScene);
  const advance = useGameStore((s) => s.advanceToScene);
  const choose = useGameStore((s) => s.choose);

  useEffect(() => {
    if (state?.phase === "play" && !scene) {
      advance();
    }
  }, [state, scene, advance]);

  if (!state) return null;

  if (!scene) {
    return (
      <div className="flex min-h-full items-center justify-center bg-paper text-ink-muted">
        Turning the page…
      </div>
    );
  }

  return (
    <div className="min-h-full bg-paper px-3 py-4 pb-24 md:px-6 md:py-6 md:pb-6">
      <div className="mx-auto grid max-w-6xl gap-4 lg:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          <ChapterBanner state={state} />
          <StatHud state={state} />
          <ScenePanel scene={scene} characterName={state.character.name} />
          <ChoiceList scene={scene} onChoose={(c) => choose(c.id)} />
        </div>
        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
          <RelationshipPanel state={state} />
          <PendingPanel state={state} />
          <JournalPanel state={state} />
        </aside>
      </div>
    </div>
  );
}