import { majorFlags } from "@/data/majors";
import { createNewGame, startPlay } from "./engine";
import { migrateLegacyReplay } from "./replay";
import { SAVE_VERSION, type GameState, type PlayerGender } from "./types";

const LAST_SEED_KEY = "what-if-last-seed";
const LAST_GENDER_KEY = "what-if-last-gender";

const STORAGE_KEY = "what-if-save-v2";
const LEGACY_KEY = "what-if-save-v1";

export interface SaveEnvelope {
  version: number;
  savedAt: string;
  state: GameState;
}

function normalizeState(raw: GameState): GameState {
  return {
    ...raw,
    lastFillerMonth: raw.lastFillerMonth ?? -24,
    seenChapters: raw.seenChapters ?? [],
    alternateHints: raw.alternateHints ?? [],
    decisionSnapshots: raw.decisionSnapshots ?? [],
    pending: raw.pending ?? [],
  };
}

function reviveState(raw: GameState): GameState | null {
  if (!raw || typeof raw !== "object") return null;
  if (raw.version !== SAVE_VERSION && raw.version !== 1) return null;
  if (!raw.character?.name) return null;
  return normalizeState({ ...raw, version: SAVE_VERSION });
}

export function persist(state: GameState): boolean {
  try {
    const envelope: SaveEnvelope = {
      version: SAVE_VERSION,
      savedAt: new Date().toISOString(),
      state: { ...state, version: SAVE_VERSION },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function loadSave(): GameState | null {
  migrateLegacyReplay();
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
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
  localStorage.removeItem(LEGACY_KEY);
}

export function hasSave(): boolean {
  return Boolean(
    localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY)
  );
}

export function newGameWithCharacter(
  partial: Pick<GameState["character"], "name" | "major" | "hometown"> &
    Partial<Pick<GameState["character"], "gender">>,
  seed?: number
): GameState {
  const base = createNewGame(seed);
  const major = partial.major.trim().slice(0, 40) || "Undeclared";
  const withChar = {
    ...base,
    character: {
      name: partial.name.trim().slice(0, 32) || "Alex",
      major,
      hometown: partial.hometown.trim().slice(0, 40) || "Greyton",
      gender: partial.gender === "male" ? ("male" as const) : ("female" as const),
    },
    flags: [...majorFlags(major)],
  };
  const started = startPlay(withChar);
  try {
    localStorage.setItem(LAST_SEED_KEY, String(started.seed));
    localStorage.setItem(LAST_GENDER_KEY, started.character.gender);
  } catch {
    /* ignore */
  }
  return started;
}

export function loadLastGender(): PlayerGender {
  try {
    return localStorage.getItem(LAST_GENDER_KEY) === "male" ? "male" : "female";
  } catch {
    return "female";
  }
}

export function loadLastSeed(): number | null {
  try {
    const raw = localStorage.getItem(LAST_SEED_KEY);
    if (!raw) return null;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}