import { create } from "zustand";
import { applySceneChoice, resolveNextScene } from "@/engine/engine";
import {
  clearSave,
  hasSave,
  loadSave,
  newGameWithCharacter,
  persist,
} from "@/engine/storage";
import type { GameState, Scene } from "@/engine/types";
import { endingTeaser, type EndingId } from "@/engine/endings";

const REPLAY_KEY = "what-if-replay-v1";

interface ReplayRecord {
  seed: number;
  endingId: string;
  snapshots: GameState["decisionSnapshots"];
  characterName: string;
}

function loadReplay(): ReplayRecord | null {
  try {
    const raw = localStorage.getItem(REPLAY_KEY);
    return raw ? (JSON.parse(raw) as ReplayRecord) : null;
  } catch {
    return null;
  }
}

function saveReplay(state: GameState) {
  if (!state.endingId) return;
  const record: ReplayRecord = {
    seed: state.seed,
    endingId: state.endingId,
    snapshots: state.decisionSnapshots,
    characterName: state.character.name,
  };
  localStorage.setItem(REPLAY_KEY, JSON.stringify(record));
}

export interface CompareLine {
  label: string;
  yours: string;
  prior?: string;
}

function buildCompare(state: GameState): CompareLine[] {
  const prior = loadReplay();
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

interface GameStore {
  state: GameState | null;
  activeScene: Scene | null;
  compare: CompareLine[];
  boot: () => void;
  newGame: (character: GameState["character"], seed?: number) => void;
  resume: () => void;
  reset: () => void;
  choose: (choiceId: string) => void;
  advanceToScene: () => void;
  openReplay: () => void;
  backToMenu: () => void;
}

export const useGameStore = create<GameStore>((set, get) => ({
  state: null,
  activeScene: null,
  compare: [],
  boot: () => {
    const saved = loadSave();
    if (saved) {
      set({ state: saved });
    }
  },
  newGame: (character, seed) => {
    clearSave();
    const state = newGameWithCharacter(character, seed);
    persist(state);
    set({ state, activeScene: null, compare: [] });
    get().advanceToScene();
  },
  resume: () => {
    const saved = loadSave();
    if (!saved) return;
    set({ state: saved, activeScene: null });
    get().advanceToScene();
  },
  reset: () => {
    clearSave();
    set({ state: null, activeScene: null, compare: [] });
  },
  choose: (choiceId) => {
    const { state, activeScene } = get();
    if (!state || !activeScene) return;
    let next = applySceneChoice(state, activeScene, choiceId);
    if (activeScene.isEnding) {
      next = { ...next, phase: "ended" };
      saveReplay(next);
      const hints = compareHints(next);
      next = { ...next, alternateHints: hints };
      persist(next);
      set({
        state: next,
        activeScene,
        compare: buildCompare(next),
      });
      return;
    }
    if (next.phase === "ended" && next.endingId) {
      saveReplay(next);
      const hints = compareHints(next);
      next = { ...next, alternateHints: hints, phase: "ended" };
      const endingScene = activeScene.isEnding
        ? activeScene
        : resolveNextScene(next).scene;
      persist(next);
      set({
        state: next,
        activeScene: endingScene ?? activeScene,
        compare: buildCompare(next),
      });
      return;
    }
    persist(next);
    set({ state: next, activeScene: null });
    get().advanceToScene();
  },
  advanceToScene: () => {
    const { state } = get();
    if (!state || state.phase !== "play") return;
    const { state: nextState, scene } = resolveNextScene(state);
    if (nextState.endingId && scene?.isEnding) {
      saveReplay(nextState);
      const withHints = {
        ...nextState,
        alternateHints: compareHints(nextState),
        phase: "ended" as const,
      };
      persist(withHints);
      set({
        state: withHints,
        activeScene: scene,
        compare: buildCompare(withHints),
      });
      return;
    }
    persist(nextState);
    set({ state: nextState, activeScene: scene });
  },
  openReplay: () => {
    const { state } = get();
    if (!state) return;
    set({ state: { ...state, phase: "replay" } });
  },
  backToMenu: () => {
    set({ state: null, activeScene: null, compare: [] });
  },
}));

function compareHints(state: GameState): string[] {
  const prior = loadReplay();
  if (!prior) {
    return ["Play again with a different seed to unlock decision comparisons."];
  }
  const hints: string[] = [];
  if (prior.endingId !== state.endingId) {
    hints.push(
      `Last run ended with "${endingTeaser(prior.endingId as EndingId)}". This time: "${endingTeaser(state.endingId as EndingId)}".`
    );
  }
  const diverged = state.decisionSnapshots.filter((s) => {
    const p = prior.snapshots.find((x) => x.sceneId === s.sceneId);
    return p && p.choiceId !== s.choiceId;
  });
  if (diverged.length) {
    hints.push(
      `${diverged.length} fork(s) differed from your previous run — same seed would not have changed dice, only your choices.`
    );
  } else {
    hints.push("Major forks matched your last run; smaller random events may still have varied.");
  }
  return hints;
}

export { hasSave };