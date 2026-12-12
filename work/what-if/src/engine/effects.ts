import type {
  GameState,
  NpcDelta,
  NpcState,
  NpcStatus,
  Prereq,
  Scene,
  SceneChoice,
  StatDelta,
  Stats,
} from "./types";
import { NPC_DEFINITIONS } from "@/data/npcs";
import { fillTokens } from "@/lib/tokens";

const STATUS_ORDER: NpcStatus[] = [
  "blocked",
  "strained",
  "distant",
  "stranger",
  "acquaintance",
  "friend",
  "close",
];

function clamp(n: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, n));
}

export function defaultStats(): Stats {
  return {
    money: 1200,
    education: 42,
    career: 18,
    wellbeing: 62,
    social: 48,
    growth: 40,
  };
}

export function initNpcs(): Record<string, NpcState> {
  const out: Record<string, NpcState> = {};
  for (const npc of NPC_DEFINITIONS) {
    out[npc.id] = {
      id: npc.id,
      closeness: npc.id === "maya" ? 35 : 12,
      trust: npc.id === "maya" ? 40 : 20,
      status: npc.id === "maya" ? "acquaintance" : "stranger",
      lastInteractionMonth: 0,
    };
  }
  return out;
}

export function applyStatDelta(stats: Stats, delta?: StatDelta): Stats {
  if (!delta) return stats;
  return {
    money: stats.money + (delta.money ?? 0),
    education: clamp(stats.education + (delta.education ?? 0), 0, 100),
    career: clamp(stats.career + (delta.career ?? 0), 0, 100),
    wellbeing: clamp(stats.wellbeing + (delta.wellbeing ?? 0), 0, 100),
    social: clamp(stats.social + (delta.social ?? 0), 0, 100),
    growth: clamp(stats.growth + (delta.growth ?? 0), 0, 100),
  };
}

function mergeStatus(current: NpcStatus, next?: NpcStatus): NpcStatus {
  if (!next) return current;
  if (current === "blocked" || next === "blocked") return "blocked";
  // Explicit cooling (stepping back, drifting apart) overrides warmer statuses.
  if (next === "distant" || next === "strained") return next;
  const cur = STATUS_ORDER.indexOf(current);
  const nxt = STATUS_ORDER.indexOf(next);
  return STATUS_ORDER[Math.max(cur, nxt)] ?? next;
}

export function applyNpcDelta(
  npc: NpcState,
  delta: NpcDelta | undefined,
  monthIndex: number
): NpcState {
  if (!delta) return npc;
  return {
    ...npc,
    closeness: clamp(npc.closeness + (delta.closeness ?? 0), 0, 100),
    trust: clamp(npc.trust + (delta.trust ?? 0), 0, 100),
    status: mergeStatus(npc.status, delta.status),
    lastInteractionMonth: monthIndex,
  };
}

export function hasFlag(state: GameState, flag: string): boolean {
  return state.flags.includes(flag);
}

export function checkPrereqs(state: GameState, prereqs?: Prereq[]): boolean {
  if (!prereqs?.length) return true;
  for (const p of prereqs) {
    switch (p.type) {
      case "flag":
        if (!hasFlag(state, p.id)) return false;
        break;
      case "anyFlag":
        if (!p.ids.some((id) => hasFlag(state, id))) return false;
        break;
      case "notFlag":
        if (hasFlag(state, p.id)) return false;
        break;
      case "stat": {
        const v = state.stats[p.key];
        if (p.min !== undefined && v < p.min) return false;
        if (p.max !== undefined && v > p.max) return false;
        break;
      }
      case "npcStatus": {
        const npc = state.npcs[p.npcId];
        if (!npc || !p.oneOf.includes(npc.status)) return false;
        break;
      }
      case "npcCloseness": {
        const npc = state.npcs[p.npcId];
        if (!npc || npc.closeness < p.min) return false;
        break;
      }
      case "sceneDone":
        if (!state.completedScenes.includes(p.sceneId)) return false;
        break;
      case "monthMin":
        if (state.monthIndex < p.month) return false;
        break;
      case "monthMax":
        if (state.monthIndex > p.month) return false;
        break;
      case "exclusiveFree":
        if (state.exclusiveChoices[p.group]) return false;
        break;
      case "major":
        if (!p.oneOf.includes(state.character.major)) return false;
        break;
      default:
        break;
    }
  }
  return true;
}

export function applyChoice(state: GameState, choice: SceneChoice, sceneId: string): GameState {
  const monthIndex = state.monthIndex;
  let stats = applyStatDelta(state.stats, choice.effects);
  let flags = [...state.flags];
  for (const f of choice.setFlags ?? []) {
    if (!flags.includes(f)) flags.push(f);
  }
  flags = flags.filter((f) => !(choice.clearFlags ?? []).includes(f));

  const npcs = { ...state.npcs };
  for (const [npcId, delta] of Object.entries(choice.npcEffects ?? {})) {
  if (!npcs[npcId]) continue;
    npcs[npcId] = applyNpcDelta(npcs[npcId], delta, monthIndex);
  }

  const exclusiveChoices = { ...state.exclusiveChoices };
  if (choice.exclusiveGroup) {
    exclusiveChoices[choice.exclusiveGroup] = choice.id;
  }

  const pending = [...state.pending];
  for (const sched of choice.schedule ?? []) {
    pending.push({
      delayId: sched.id,
      sceneId: sched.sceneId,
      triggerMonth: monthIndex + sched.monthsLater,
    });
  }

  const advance = choice.advanceMonths ?? 0;
  const decisionSnapshots = [...state.decisionSnapshots];
  if (choice.exclusiveGroup || (choice.schedule?.length ?? 0) > 0) {
    decisionSnapshots.push({
      monthIndex,
      sceneId,
      choiceId: choice.id,
      branchLabel: fillTokens(choice.label, state.character),
    });
  }

  const completedScenes = state.completedScenes.includes(sceneId)
    ? state.completedScenes
    : [...state.completedScenes, sceneId];

  return {
    ...state,
    stats,
    flags,
    npcs,
    exclusiveChoices,
    pending,
    completedScenes,
    decisionSnapshots,
    monthIndex: monthIndex + advance,
    turnsPlayed: state.turnsPlayed + 1,
    currentSceneId: choice.nextSceneId ?? null,
  };
}
/** Choices the player can actually pick right now (respects choice-level requirements). */
export function availableChoices(state: GameState, scene: Scene): SceneChoice[] {
  const open = scene.choices.filter((c) => checkPrereqs(state, c.requires));
  return open.length ? open : scene.choices.filter((c) => !c.requires?.length);
}
