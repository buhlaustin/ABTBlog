import { SCENE_MAP } from "@/data/scenes";
import { applySceneChoice, resolveNextScene } from "./engine";
import { availableChoices } from "./effects";
import { ROMANCE_ARC_FLAGS, ROMANCE_BREAK_FLAGS, pickEnding } from "./endings";
import { newGameWithCharacter } from "./storage";
import { renderNarrative } from "@/lib/narrative";
import type { GameState, PlayerGender, Scene, SceneChoice } from "./types";

/**
 * Drives the REAL engine the way the UI store does (gameStore.advanceToScene / choose):
 *   resolveNextScene -> player picks one of availableChoices -> applySceneChoice -> repeat.
 * No scene is jumped to, no flag/stat/NPC value is injected. The only inputs are the
 * character (like the create screen), a seed, and a "player policy" that picks among the
 * choices the engine actually offers.
 */

export type JordanPolicy = "invest" | "hedge_at_lease" | "fade_in_distance";

export interface PlaythroughOptions {
  gender: PlayerGender;
  seed: number;
  jordan: JordanPolicy;
  /** Prefer career-building choices in every non-Jordan scene (and take the career+relationship lease choice when offered). */
  careerFocus?: boolean;
  /** Fully random picks in every non-Jordan scene (no filtering of relationship-cooling choices). */
  chaos?: boolean;
  major?: string;
  hometown?: string;
  /** Round-trip the state through localStorage save/load at this month (mimics quitting and resuming). */
  reloadAtMonth?: number;
  storage?: { save: (s: GameState) => void; load: () => GameState | null };
}

export interface Playthrough {
  final: GameState;
  endingId: string;
  /** Scene ids in the order the engine offered them. */
  offered: string[];
  /** "sceneId:choiceId" in the order the player picked them. */
  picks: string[];
  /** Month index at which each Jordan beat flag first appeared. */
  beatMonths: Record<string, number>;
  /** Fully rendered narrative text (tokens filled, variants applied) the player saw for each scene, as offered. */
  narratives: Record<string, string>;
  reloaded: boolean;
  steps: number;
}

const JORDAN_PICKS: Record<JordanPolicy, Record<string, string>> = {
  invest: {
    cafeteria_lunch: "lunch_jordan",
    party_invitation: "party_study_group",
    jordan_roof_talk: "roof_share",
    crossroads_connection: "cross_romantic_try",
    jordan_distance: "distance_try",
    jordan_lease: "lease_commit",
  },
  hedge_at_lease: {
    cafeteria_lunch: "lunch_jordan",
    party_invitation: "party_study_group",
    jordan_roof_talk: "roof_share",
    crossroads_connection: "cross_romantic_try",
    jordan_distance: "distance_try",
    jordan_lease: "lease_wait",
  },
  fade_in_distance: {
    cafeteria_lunch: "lunch_jordan",
    party_invitation: "party_study_group",
    jordan_roof_talk: "roof_share",
    crossroads_connection: "cross_romantic_try",
    jordan_distance: "distance_fade",
  },
};

const BREAK = new Set<string>(ROMANCE_BREAK_FLAGS);

function lcg(seed: number) {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

/** Pick for scenes that are not scripted by the Jordan policy: never sets a relationship-breaking flag. */
function genericPick(choices: SceneChoice[], careerFocus: boolean, rand: () => number, chaos = false): SceneChoice {
  const safe = choices.filter(
    (c) =>
      !(c.setFlags ?? []).some((f) => BREAK.has(f)) &&
      (c.npcEffects?.jordan?.closeness ?? 0) >= 0 &&
      c.npcEffects?.jordan?.status !== "distant" &&
      c.npcEffects?.jordan?.status !== "strained" &&
      c.npcEffects?.jordan?.status !== "blocked"
  );
  const pool = chaos ? choices : safe.length ? safe : choices;
  if (careerFocus) {
    const best = Math.max(...pool.map((c) => (c.effects?.career ?? 0) + ((c.setFlags ?? []).includes("career_committed") ? 20 : 0)));
    const top = pool.filter((c) => (c.effects?.career ?? 0) + ((c.setFlags ?? []).includes("career_committed") ? 20 : 0) === best);
    return top[Math.floor(rand() * top.length)];
  }
  return pool[Math.floor(rand() * pool.length)];
}

export function choose(
  state: GameState,
  scene: Scene,
  opts: Pick<PlaythroughOptions, "jordan" | "careerFocus" | "chaos">,
  rand: () => number
): SceneChoice {
  const choices = availableChoices(state, scene);
  const scripted = JORDAN_PICKS[opts.jordan][scene.id];
  if (scripted) {
    if (opts.careerFocus && scene.id === "jordan_lease" && opts.jordan === "invest") {
      const both = choices.find((c) => c.id === "lease_commit_both");
      if (both) return both;
    }
    const hit = choices.find((c) => c.id === scripted);
    if (hit) return hit;
    throw new Error(`engine offered ${scene.id} but not the choice ${scripted}`);
  }
  return genericPick(choices, !!opts.careerFocus, rand, !!opts.chaos);
}

export function playThrough(opts: PlaythroughOptions): Playthrough {
  let state = newGameWithCharacter(
    {
      name: "Test",
      major: opts.major ?? "Psychology",
      hometown: opts.hometown ?? "Harberview",
      gender: opts.gender,
    },
    opts.seed
  );
  const rand = lcg(opts.seed);
  const offered: string[] = [];
  const picks: string[] = [];
  const beatMonths: Record<string, number> = {};
  const narratives: Record<string, string> = {};
  let reloaded = false;
  let steps = 0;

  const noteBeats = (s: GameState) => {
    for (const f of ROMANCE_ARC_FLAGS) {
      if (s.flags.includes(f) && beatMonths[f] === undefined) beatMonths[f] = s.monthIndex;
    }
  };

  for (let guard = 0; guard < 4000; guard++) {
    const { state: resolved, scene } = resolveNextScene(state);
    state = resolved;
    if (!scene) {
      // The engine fast-forwarded (or has nothing to show); ask again, exactly like the UI does.
      if (state.endingId) break;
      continue;
    }
    offered.push(scene.id);
    narratives[scene.id] ??= renderNarrative(scene, state);
    if (scene.isEnding) {
      // The ending epilogue has been served; its single choice closes the run.
      break;
    }
    const choice = choose(state, scene, opts, rand);
    picks.push(`${scene.id}:${choice.id}`);
    state = applySceneChoice(state, scene, choice.id);
    steps++;
    noteBeats(state);

    if (!reloaded && opts.reloadAtMonth !== undefined && opts.storage && state.monthIndex >= opts.reloadAtMonth) {
      opts.storage.save(state);
      const back = opts.storage.load();
      if (!back) throw new Error("save/reload returned nothing");
      state = back;
      reloaded = true;
    }
  }
  if (!state.endingId) throw new Error(`run never reached an ending (seed ${opts.seed}, ${opts.gender})`);
  return { final: state, endingId: pickEnding(state), offered, picks, beatMonths, narratives, reloaded, steps };
}

export { SCENE_MAP };
