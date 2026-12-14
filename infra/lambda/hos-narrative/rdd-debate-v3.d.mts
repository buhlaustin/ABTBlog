/** Types for rdd-debate.mjs (shared by the Lambda and the browser via src/lib/rdd/debate.ts). */
export type RddDebateMode = 'roast' | 'build' | 'iterative';
export type RddAgentName = 'rex' | 'bob' | 'han';
export type RddStopReason = 'COMPLETE' | 'UNSALVAGEABLE' | 'NEEDS_EXTERNAL_EVIDENCE' | 'DIMINISHING_RETURNS' | 'BUDGET_EXHAUSTED';
export type RddHanStop = Exclude<RddStopReason, 'BUDGET_EXHAUSTED'> | 'CONTINUE';
export type RddRequirementKind = 'calculation' | 'verification' | 'rubric' | 'deliverable' | 'constraint' | 'question';
export type RddRequirementStatus = 'Satisfied' | 'Partial' | 'Missing' | 'Unchecked';
export type RddRequirement = { id: string; kind: RddRequirementKind; text: string; numeric: boolean };
export type RddTrackedRequirement = RddRequirement & { status: RddRequirementStatus };
export type RddSeverity = 'FATAL' | 'MATERIAL' | 'MINOR';
export type RddObjectionStatus = 'open' | 'claimed_fixed' | 'disputed' | 'blocked' | 'resolved' | 'withdrawn' | 'retired';
export type RddRetireReason = 'intent_changed' | 'user_clarified' | 'user_override' | 'not_needed' | 'not_applicable';
export type RddObjection = {
  id: string;
  severity: RddSeverity;
  status: RddObjectionStatus;
  text: string;
  regression: boolean;
  round: string;
  /** Set when the severity was lowered to the cap for the situation. */
  clamped?: boolean;
  retiredReason?: RddRetireReason;
  /** A FATAL objection retired by the user keeps this flag so the owner's call stays on the record. */
  riskAcknowledged?: boolean;
};
export type RddIntent = 'casual' | 'brainstorm' | 'planning' | 'artifact_review' | 'implementation_verification';
export type RddIntentInfo = {
  intent: RddIntent;
  tier: number;
  light: boolean;
  closing: boolean;
  complaint: boolean;
  retire: boolean;
  clarify: boolean;
  override: boolean;
  meta: boolean;
  ack: boolean;
  artifact: boolean;
  signals: string[];
};
export type RddHanRuling = {
  verdict: string | null;
  rank: number;
  checklist: { id: string; status: Exclude<RddRequirementStatus, 'Unchecked'> }[];
  openObjections: string[] | null;
  stop: RddHanStop | null;
  verdictChange: 'downgraded' | 'upgraded' | null;
};
export type RddDebateState = {
  debateMode: RddDebateMode;
  requirements: RddTrackedRequirement[];
  requirementSource: 'latest' | 'previous';
  artifacts: { version: string; index: number; chars: number }[];
  latestArtifact: string | null;
  objections: RddObjection[];
  nextObjectionId: string;
  priorVerdicts: { source: string; verdict: string; rank: number }[];
  rulings: RddHanRuling[];
  lastRuling: RddHanRuling | null;
  cyclesCompleted: number;
  conceded: boolean;
  deferredWork: string[];
  intent: RddIntent;
  intentInfo: RddIntentInfo;
  tier: number;
  light: boolean;
  hanOpeners: string[];
};
export type RddStepDecision = {
  action: 'continue' | 'stop';
  reason: RddStopReason | 'ROUND_COMPLETE' | 'CONTINUE';
  /** COMPLETE only: 'checklist' (all extracted requirements Satisfied) or 'none' (empty ledger = unverified process stop); null otherwise. */
  basis: 'checklist' | 'none' | null;
  detail: string;
  warnings: string[];
  /** True for casual and brainstorm turns: nothing to certify, so the UI shows no stop banner. */
  light?: boolean;
};
export type RddIterativeLimits = { maxExtraCycles: number; maxTurns: number; maxEstimatedTokens: number };

export const RDD_DEBATE_MODES: RddDebateMode[];
export const RDD_MODE_SEQUENCES: Readonly<Record<RddDebateMode, readonly RddAgentName[]>>;
export const RDD_FOLLOW_UP_CYCLE: readonly RddAgentName[];
export const RDD_ITERATIVE_LIMITS: Readonly<RddIterativeLimits>;
export const RDD_MAX_SEQUENCE: number;
export const RDD_STOP_REASONS: RddStopReason[];
export const RDD_HAN_STOP_VALUES: RddHanStop[];
export const RDD_VERDICTS: string[];
export const RDD_STOP_TITLES: Readonly<Record<RddStopReason | 'ROUND_COMPLETE', string>>;
export const RDD_UNVERIFIED_COMPLETE_TITLE: string;
export const RDD_UNVERIFIED_DETAIL: string;
export const RDD_UNVERIFIED_WARNING: string;
export function rddStopTitle(reason: RddStopReason | 'ROUND_COMPLETE', basis?: 'checklist' | 'none' | null): string;
export function normalizeDebateMode(mode: unknown): RddDebateMode;
export function debateSequence(mode: unknown): RddAgentName[];
export function verdictRank(verdict: string | null | undefined): number;
export function extractRequirements(text: string, opts?: { max?: number }): RddRequirement[];
export function detectDeliverablePrompt(text: string): boolean;
export function detectDeferredWork(text: string): string[];
export function hasConcreteContent(text: string): boolean;
export function profanityProfile(text: string): { count: number; words: number; density: number; stacked: boolean; forced: boolean; natural: boolean };
export function parseHanRuling(text: string): RddHanRuling;
export function formatObjectionSeed(o: RddObjection): string;
export function parseObjectionSeed(line: string): RddObjection | null;
export const RDD_INTENTS: readonly RddIntent[];
export const RDD_INTENT_TIER: Readonly<Record<RddIntent, number>>;
export const RDD_SEVERITY_CAP: Readonly<Record<RddIntent, RddSeverity | null>>;
export const RDD_RETIRE_REASONS: readonly RddRetireReason[];
export function classifyIntent(text: string, opts?: { previous?: RddIntent | null }): RddIntentInfo;
export function analyzeIntent(messages: { role: string; content: string }[]): { latest: RddIntentInfo; byIndex: Map<number, RddIntentInfo> };
export function recentHanOpeners(messages: { role: string; content: string }[], n?: number): string[];
export function openMaterialObjections(state: RddDebateState): RddObjection[];
export function buildDebateState(
  messages: { role: string; content: string }[],
  opts?: { debateMode?: RddDebateMode; seedObjections?: (string | RddObjection)[]; digestVerdicts?: string[] },
): RddDebateState;
export function auditRuling(state: RddDebateState): string[];
export function decideNextStep(input: {
  debateMode: RddDebateMode;
  state: RddDebateState;
  prevState?: RddDebateState | null;
  extraCyclesDone?: number;
  turnsUsed?: number;
  tokensUsed?: number;
  limits?: RddIterativeLimits;
}): RddStepDecision;
