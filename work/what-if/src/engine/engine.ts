import { SCENES, SCENE_MAP } from "@/data/scenes";
import { RANDOM_EVENTS } from "@/data/randomEvents";
import { ageFromMonth, formatDate, isTimelineComplete, shortDate } from "./calendar";
import { chapterAt } from "./chapters";
import { applyChoice, availableChoices, checkPrereqs, defaultStats, initNpcs } from "./effects";
import { createRng } from "./rng";
import { pickEnding } from "./endings";
import { fillTokens } from "@/lib/tokens";
import {
  END_MONTH_INDEX,
  SAVE_VERSION,
  type GameState,
  type JournalEntry,
  type Scene,
  type SceneChoice,
} from "./types";

export function createNewGame(seed?: number): GameState {
  const runSeed = seed ?? (Date.now() & 0xffffffff);
  return {
    version: SAVE_VERSION,
    phase: "create",
    seed: runSeed,
    rngStep: 0,
    monthIndex: 0,
    character: { name: "", major: "", hometown: "", gender: "female" },
    stats: defaultStats(),
    flags: [],
    completedScenes: [],
    exclusiveChoices: {},
    npcs: initNpcs(),
    journal: [],
    pending: [],
    currentSceneId: "orientation_day",
    endingId: null,
    decisionSnapshots: [],
    alternateHints: [],
    turnsPlayed: 0,
    lastFillerMonth: -24,
    seenChapters: [],
  };
}

function minMonthFromPrereqs(prereqs?: Scene["prerequisites"]): number | null {
  if (!prereqs?.length) return null;
  let min: number | null = null;
  for (const p of prereqs) {
    if (p.type === "monthMin") {
      min = min === null ? p.month : Math.max(min, p.month);
    }
  }
  return min;
}

export function fastForwardToMonth(state: GameState, targetMonth: number): GameState {
  if (targetMonth <= state.monthIndex) return state;
  const entry: JournalEntry = {
    id: `fastforward_${state.monthIndex}_${targetMonth}`,
    monthIndex: targetMonth,
    age: ageFromMonth(targetMonth),
    dateLabel: formatDate(targetMonth),
    sceneId: "time_passes",
    summary: `Months pass (${shortDate(state.monthIndex)} → ${shortDate(targetMonth)}). Routines, weather, small wins.`,
  };
  const chapter = chapterAt(targetMonth);
  const seenChapters = state.seenChapters.includes(chapter.id)
    ? state.seenChapters
    : [...state.seenChapters, chapter.id];
  return {
    ...state,
    monthIndex: targetMonth,
    journal: [...state.journal, entry],
    seenChapters,
  };
}

function markChapterSeen(state: GameState): GameState {
  const chapter = chapterAt(state.monthIndex);
  if (state.seenChapters.includes(chapter.id)) return state;
  return { ...state, seenChapters: [...state.seenChapters, chapter.id] };
}

function rngFor(state: GameState) {
  return createRng(state.seed, state.rngStep);
}

function bumpRng(state: GameState, steps = 1): GameState {
  return { ...state, rngStep: state.rngStep + steps };
}

function sceneEligible(state: GameState, scene: Scene): boolean {
  if (scene.once !== false && state.completedScenes.includes(scene.id)) return false;
  if (!checkPrereqs(state, scene.prerequisites)) return false;
  return true;
}

function pendingReady(state: GameState) {
  return state.pending
    .filter((p) => !p.consumed && p.triggerMonth <= state.monthIndex)
    .sort((a, b) => a.triggerMonth - b.triggerMonth);
}

function eligibleAuthoredScenes(state: GameState): Scene[] {
  return SCENES.filter((s) => !s.isEnding && sceneEligible(state, s)).sort(
    (a, b) => b.priority - a.priority
  );
}

function pickRandomEvent(state: GameState): Scene | null {
  const rng = rngFor(state);
  const pool = RANDOM_EVENTS.filter((ev) => checkPrereqs(state, ev.prerequisites));
  if (!pool.length) return null;
  const total = pool.reduce((s, e) => s + e.weight, 0);
  let roll = rng.next() * total;
  const picked = pool.find((e) => {
    roll -= e.weight;
    return roll <= 0;
  });
  if (!picked) return null;
  return {
    id: `random_${picked.id}_${state.monthIndex}`,
    title: picked.title,
    narrative: picked.narrative,
    location: "Everyday",
    priority: 0,
    once: false,
    choices: picked.choices,
  };
}

export function resolveNextScene(state: GameState): { state: GameState; scene: Scene | null } {
  if (state.phase !== "play") return { state, scene: null };
  if (state.endingId) {
    // An ending can be assigned by applySceneChoice when a choice crosses age 30;
    // keep serving that epilogue until the player closes it.
    const finale = SCENE_MAP[`ending_${state.endingId}`];
    return { state, scene: finale && state.currentSceneId === finale.id ? finale : null };
  }

  if (
    (isTimelineComplete(state.monthIndex) || state.monthIndex >= END_MONTH_INDEX) &&
    !state.endingId
  ) {
    const endingId = pickEnding(state);
    const finale = SCENE_MAP[`ending_${endingId}`];
    if (finale) {
      return {
        state: { ...state, endingId, currentSceneId: finale.id, phase: "play" },
        scene: finale,
      };
    }
  }

  if (state.currentSceneId) {
    const forced = SCENE_MAP[state.currentSceneId];
    if (forced && sceneEligible(state, forced)) {
      return { state, scene: forced };
    }
  }

  const ready = pendingReady(state);
  for (const p of ready) {
    const scene = SCENE_MAP[p.sceneId];
    if (scene && checkPrereqs(state, scene.prerequisites)) {
      const pending = state.pending.map((x) =>
        x.delayId === p.delayId ? { ...x, consumed: true } : x
      );
      return { state: { ...state, pending, currentSceneId: scene.id }, scene };
    }
  }

  const authored = eligibleAuthoredScenes(state);
  if (authored.length) {
    const scene = authored[0];
    const minMonth = minMonthFromPrereqs(scene.prerequisites);
    const nextState =
      minMonth !== null && minMonth > state.monthIndex
        ? fastForwardToMonth(state, minMonth)
        : state;
    return { state: { ...nextState, currentSceneId: scene.id }, scene };
  }

  if (rngFor(state).chance(0.35)) {
    const ev = pickRandomEvent(state);
    if (ev) {
      const next = bumpRng(state, 1);
      return { state: { ...next, currentSceneId: ev.id }, scene: ev };
    }
  }

  const bridge = SCENE_MAP.life_continues;
  const fillerCooldown = state.monthIndex - state.lastFillerMonth >= 6;
  if (bridge && fillerCooldown && state.monthIndex < END_MONTH_INDEX - 6) {
    return { state: { ...state, currentSceneId: bridge.id }, scene: bridge };
  }

  if (state.monthIndex < END_MONTH_INDEX - 8) {
    const jump = Math.min(state.monthIndex + 4, END_MONTH_INDEX - 8);
    const fast = fastForwardToMonth(state, jump);
    return { state: fast, scene: null };
  }

  if (state.monthIndex >= END_MONTH_INDEX - 2) {
    const threshold = SCENE_MAP.finale_threshold;
    if (threshold && sceneEligible(state, threshold)) {
      return { state: { ...state, currentSceneId: threshold.id }, scene: threshold };
    }
  }
  const endingId = pickEnding(state);
  const finale = SCENE_MAP[`ending_${endingId}`];
  return {
    state: {
      ...state,
      endingId,
      currentSceneId: finale?.id ?? null,
      phase: "play",
    },
    scene: finale ?? null,
  };
}

export function appendJournal(
  state: GameState,
  scene: Scene,
  choice?: SceneChoice
): JournalEntry {
  const entry: JournalEntry = {
    id: `${scene.id}_${state.monthIndex}_${state.journal.length}`,
    monthIndex: state.monthIndex,
    age: ageFromMonth(state.monthIndex),
    dateLabel: formatDate(state.monthIndex),
    sceneId: scene.id,
    choiceId: choice?.id,
    summary: fillTokens(
      choice?.journalNote ??
        (choice ? `${scene.title}: ${choice.label}` : scene.title),
      state.character
    ),
  };
  return entry;
}

export function applySceneChoice(
  state: GameState,
  scene: Scene,
  choiceId: string
): GameState {
  const choice = availableChoices(state, scene).find((c) => c.id === choiceId);
  if (!choice) return state;

  const sceneAdvance = scene.advanceMonths ?? 1;
  let next = applyChoice(
    state,
    { ...choice, advanceMonths: (choice.advanceMonths ?? 0) + sceneAdvance },
    scene.id
  );
  if (scene.id === "life_continues") {
    next = { ...next, lastFillerMonth: next.monthIndex };
  }
  next = markChapterSeen(next);
  next = {
    ...next,
    journal: [...next.journal, appendJournal(state, scene, choice)],
    currentSceneId: choice.nextSceneId ?? null,
  };
  next = bumpRng(next, 1);

  if (!choice.nextSceneId && next.monthIndex >= END_MONTH_INDEX) {
    const endingId = pickEnding(next);
    const finale = SCENE_MAP[`ending_${endingId}`];
    return {
      ...next,
      endingId,
      phase: "play",
      currentSceneId: finale?.id ?? null,
    };
  }

  return next;
}

export function startPlay(state: GameState): GameState {
  return {
    ...state,
    phase: "play",
    currentSceneId: "orientation_day",
  };
}

export { SCENE_MAP };