import { create } from "zustand";
import { chapterAt, type LifeChapter } from "@/engine/chapters";
import { applySceneChoice, resolveNextScene } from "@/engine/engine";
import { endingTeaser, type EndingId } from "@/engine/endings";
import {
  loadPriorRun,
  migrateLegacyReplay,
  pushReplay,
} from "@/engine/replay";
import {
  clearSave,
  hasSave,
  loadSave,
  newGameWithCharacter,
  persist,
} from "@/engine/storage";
import type { GameState, Scene } from "@/engine/types";

export interface CompareLine {
  label: string;
  yours: string;
  prior?: string;
}

function finishedChapter(prevMonth: number, nextMonth: number): LifeChapter | null {
  const prev = chapterAt(prevMonth);
  const next = chapterAt(nextMonth);
  if (prev.id === next.id) return null;
  return prev;
}

function buildCompare(state: GameState): CompareLine[] {
  const prior = loadPriorRun();
  const lines: CompareLine[] = [];
  for (const snap of state.decisionSnapshots) {
    const priorSnap = prior?.snapshots.find((s) => s.sceneId === snap.sceneId);
    lines.push({
      label: snap.branchLabel,
      yours: snap.choiceId,
      prior: priorSnap?.choiceId,
    });
  }
  if (state.endingId && prior?.endingId) {
    lines.push({
      label: "Ending",
      yours: state.endingId,
      prior: prior.endingId,
    });
  }
  return lines;
}

function compareHints(state: GameState): string[] {
  const prior = loadPriorRun();
  if (!prior) {
    return ["Finish again to compare forks against this timeline."];
  }
  const hints: string[] = [];
  if (prior.endingId !== state.endingId) {
    hints.push(
      `Previous run: "${endingTeaser(prior.endingId as EndingId)}". This run: "${endingTeaser(state.endingId as EndingId)}".`
    );
  }
  const diverged = state.decisionSnapshots.filter((s) => {
    const p = prior.snapshots.find((x) => x.sceneId === s.sceneId);
    return p && p.choiceId !== s.choiceId;
  });
  if (diverged.length) {
    hints.push(
      `${diverged.length} major fork(s) differed from your last completed run.`
    );
  } else {
    hints.push("Major forks matched your last run; smaller events may still differ.");
  }
  return hints;
}

function finalizeEnding(state: GameState, activeScene: Scene | null) {
  pushReplay(state);
  const withHints = {
    ...state,
    alternateHints: compareHints(state),
    phase: "ended" as const,
  };
  persist(withHints);
  return {
    state: withHints,
    activeScene,
    compare: buildCompare(withHints),
    chapterRecap: null as LifeChapter | null,
  };
}

interface GameStore {
  state: GameState | null;
  activeScene: Scene | null;
  chapterRecap: LifeChapter | null;
  compare: CompareLine[];
  boot: () => void;
  newGame: (character: GameState["character"], seed?: number) => void;
  resume: () => void;
  reset: () => void;
  choose: (choiceId: string) => void;
  advanceToScene: () => void;
  dismissChapterRecap: () => void;
  openReplay: () => void;
  backToMenu: () => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  state: null,
  activeScene: null,
  chapterRecap: null,
  compare: [],
  boot: () => {
    migrateLegacyReplay();
    const saved = loadSave();
    if (saved) set({ state: saved });
  },
  newGame: (character, seed) => {
    clearSave();
    const state = newGameWithCharacter(character, seed);
    persist(state);
    set({ state, activeScene: null, compare: [], chapterRecap: null });
    get().advanceToScene();
  },
  resume: () => {
    const saved = loadSave();
    if (!saved) return;
    set({ state: saved, activeScene: null, chapterRecap: null });
    get().advanceToScene();
  },
  reset: () => {
    clearSave();
    set({ state: null, activeScene: null, compare: [], chapterRecap: null });
  },
  choose: (choiceId) => {
    const { state, activeScene } = get();
    if (!state || !activeScene) return;
    const prevMonth = state.monthIndex;
    let next = applySceneChoice(state, activeScene, choiceId);
    if (activeScene.isEnding) {
      const done = finalizeEnding(next, activeScene);
      set(done);
      return;
    }
    const crossed = finishedChapter(prevMonth, next.monthIndex);
    persist(next);
    if (crossed) {
      set({ state: next, activeScene: null, chapterRecap: crossed });
      return;
    }
    set({ state: next, activeScene: null, chapterRecap: null });
    get().advanceToScene();
  },
  advanceToScene: () => {
    const { state, chapterRecap } = get();
    if (!state || state.phase !== "play" || chapterRecap) return;
    const prevMonth = state.monthIndex;
    const { state: nextState, scene } = resolveNextScene(state);
    const crossed = finishedChapter(prevMonth, nextState.monthIndex);

    if (!scene) {
      persist(nextState);
      if (crossed) {
        set({ state: nextState, activeScene: null, chapterRecap: crossed });
        return;
      }
      set({ state: nextState, activeScene: null });
      return;
    }
    if (nextState.endingId && scene.isEnding) {
      persist({ ...nextState, phase: "play" });
      set({
        state: { ...nextState, phase: "play" },
        activeScene: scene,
        chapterRecap: null,
      });
      return;
    }
    persist(nextState);
    if (crossed) {
      set({ state: nextState, activeScene: scene, chapterRecap: crossed });
      return;
    }
    set({ state: nextState, activeScene: scene, chapterRecap: null });
  },
  dismissChapterRecap: () => {
    const { activeScene, state } = get();
    set({ chapterRecap: null });
    if (state?.phase === "play" && !activeScene) {
      get().advanceToScene();
    }
  },
  openReplay: () => {
    const { state } = get();
    if (!state) return;
    set({ state: { ...state, phase: "replay" } });
  },
  backToMenu: () => {
    set({ state: null, activeScene: null, compare: [], chapterRecap: null });
  },
}));

export { hasSave };