import { createNewGame, startPlay } from "./engine";
import { SAVE_VERSION, type GameState } from "./types";

const STORAGE_KEY = "what-if-save-v1";

export interface SaveEnvelope {
  version: number;
  savedAt: string;
  state: GameState;
}

function reviveState(raw: GameState): GameState | null {
  if (!raw || typeof raw !== "object") return null;
  if (raw.version !== SAVE_VERSION) return null;
  if (!raw.character?.name) return null;
  return raw;
}

export function persist(state: GameState): boolean {
  try {
    const envelope: SaveEnvelope = {
      version: SAVE_VERSION,
      savedAt: new Date().toISOString(),
      state,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function loadSave(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveEnvelope | GameState;
    const state =
      "state" in parsed && parsed.state
        ? reviveState(parsed.state)
        : reviveState(parsed as GameState);
    return state;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function hasSave(): boolean {
  return Boolean(localStorage.getItem(STORAGE_KEY));
}

export function newGameWithCharacter(
  partial: Pick<GameState["character"], "name" | "major" | "hometown">,
  seed?: number
): GameState {
  const base = createNewGame(seed);
  const withChar = {
    ...base,
    character: {
      name: partial.name.trim().slice(0, 32) || "Alex",
      major: partial.major.trim().slice(0, 40) || "Undeclared",
      hometown: partial.hometown.trim().slice(0, 40) || "Greyton",
    },
  };
  return startPlay(withChar);
}