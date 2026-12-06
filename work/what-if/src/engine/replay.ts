import type { GameState } from "./types";

const REPLAY_KEY = "what-if-replay-history-v2";
const MAX_RUNS = 5;

export interface ReplayRecord {
  seed: number;
  endingId: string;
  snapshots: GameState["decisionSnapshots"];
  characterName: string;
  finishedAt: string;
}

export function loadReplayHistory(): ReplayRecord[] {
  try {
    const raw = localStorage.getItem(REPLAY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ReplayRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Most recent completed run before the current one being saved. */
export function loadPriorRun(): ReplayRecord | null {
  const list = loadReplayHistory();
  return list[0] ?? null;
}

export function pushReplay(state: GameState): void {
  if (!state.endingId) return;
  const entry: ReplayRecord = {
    seed: state.seed,
    endingId: state.endingId,
    snapshots: state.decisionSnapshots,
    characterName: state.character.name,
    finishedAt: new Date().toISOString(),
  };
  const next = [entry, ...loadReplayHistory()].slice(0, MAX_RUNS);
  localStorage.setItem(REPLAY_KEY, JSON.stringify(next));
}

export function migrateLegacyReplay(): void {
  try {
    const legacy = localStorage.getItem("what-if-replay-v1");
    if (!legacy || loadReplayHistory().length) return;
    const one = JSON.parse(legacy) as ReplayRecord;
    if (one?.endingId) {
      localStorage.setItem(
        REPLAY_KEY,
        JSON.stringify([{ ...one, finishedAt: new Date(0).toISOString() }])
      );
    }
  } catch {
    /* ignore */
  }
}