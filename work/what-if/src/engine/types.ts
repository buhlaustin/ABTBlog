export const SAVE_VERSION = 2;
export const START_AGE = 18;
export const END_AGE = 30;
/** Months from age-18 September through age-30 August */
export const END_MONTH_INDEX = (END_AGE - START_AGE) * 12;

export type PlayerGender = "male" | "female";

export type GamePhase = "menu" | "create" | "play" | "ended" | "replay";

export type NpcStatus =
  | "stranger"
  | "acquaintance"
  | "friend"
  | "close"
  | "distant"
  | "strained"
  | "blocked";

export interface Stats {
  money: number;
  education: number;
  career: number;
  wellbeing: number;
  social: number;
  growth: number;
}

export interface NpcState {
  id: string;
  closeness: number;
  trust: number;
  status: NpcStatus;
  lastInteractionMonth: number;
}

export interface JournalEntry {
  id: string;
  monthIndex: number;
  age: number;
  dateLabel: string;
  sceneId: string;
  choiceId?: string;
  summary: string;
}

export interface PendingScene {
  sceneId: string;
  triggerMonth: number;
  delayId: string;
  consumed?: boolean;
}

export interface DecisionSnapshot {
  monthIndex: number;
  sceneId: string;
  choiceId: string;
  branchLabel: string;
}

export interface GameState {
  version: number;
  phase: GamePhase;
  seed: number;
  rngStep: number;
  monthIndex: number;
  character: {
    name: string;
    major: string;
    hometown: string;
    /** Chosen at creation; sets roommate and Jordan pronouns. */
    gender: PlayerGender;
  };
  stats: Stats;
  flags: string[];
  completedScenes: string[];
  exclusiveChoices: Record<string, string>;
  npcs: Record<string, NpcState>;
  journal: JournalEntry[];
  pending: PendingScene[];
  currentSceneId: string | null;
  endingId: string | null;
  decisionSnapshots: DecisionSnapshot[];
  alternateHints: string[];
  turnsPlayed: number;
  /** Month index of last generic filler scene */
  lastFillerMonth: number;
  /** Chapter ids that already showed a banner this run */
  seenChapters: string[];
}

export type StatKey = keyof Stats;

export interface StatDelta {
  money?: number;
  education?: number;
  career?: number;
  wellbeing?: number;
  social?: number;
  growth?: number;
}

export interface NpcDelta {
  closeness?: number;
  trust?: number;
  status?: NpcStatus;
}

export type Prereq =
  | { type: "flag"; id: string }
  | { type: "anyFlag"; ids: string[] }
  | { type: "notFlag"; id: string }
  | { type: "stat"; key: StatKey; min?: number; max?: number }
  | { type: "npcStatus"; npcId: string; oneOf: NpcStatus[] }
  | { type: "npcCloseness"; npcId: string; min: number }
  | { type: "sceneDone"; sceneId: string }
  | { type: "monthMin"; month: number }
  | { type: "monthMax"; month: number }
  | { type: "exclusiveFree"; group: string }
  | { type: "major"; oneOf: string[] };

export interface DelayedScene {
  id: string;
  sceneId: string;
  monthsLater: number;
  prerequisites?: Prereq[];
}

export interface SceneChoice {
  id: string;
  label: string;
  detail?: string;
  effects?: StatDelta;
  setFlags?: string[];
  clearFlags?: string[];
  npcEffects?: Record<string, NpcDelta>;
  schedule?: DelayedScene[];
  exclusiveGroup?: string;
  advanceMonths?: number;
  journalNote?: string;
  /** Only offer this choice when these conditions hold */
  requires?: Prereq[];
  /** Force next authored scene when set */
  nextSceneId?: string;
}

export interface NarrativeVariant {
  when: Prereq[];
  text: string;
}

export interface Scene {
  id: string;
  title: string;
  narrative: string;
  /** Extra sentences appended when their conditions match the current run */
  variants?: NarrativeVariant[];
  location: string;
  prerequisites?: Prereq[];
  priority: number;
  advanceMonths?: number;
  choices: SceneChoice[];
  isEnding?: boolean;
  endingId?: string;
  npcFocus?: string[];
  once?: boolean;
}

export interface RandomEvent {
  id: string;
  title: string;
  narrative: string;
  weight: number;
  prerequisites?: Prereq[];
  choices: SceneChoice[];
}

export interface NpcDefinition {
  id: string;
  name: string;
  /** Gender-path overrides keyed by the player's gender */
  nameByGender?: Record<PlayerGender, string>;
  pronounsByGender?: Record<PlayerGender, string>;
  role: string;
  blurb: string;
}