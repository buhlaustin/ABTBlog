import type { RddAgentId } from "./agents";
import { buildCompactRddContext } from "./context";
import {
  RDD_FOLLOW_UP_CYCLE,
  RDD_ITERATIVE_LIMITS,
  RDD_PROMPT_OVERHEAD_TOKENS,
  buildDebateState,
  debateSequence,
  decideNextStep,
  estimateReplyTokens,
  rddStopTitle,
  type RddDebateMode,
  type RddIterativeLimits,
} from "./debate";
import { rddCore } from "./version";
import type { RddDebateState } from "../../../infra/lambda/hos-narrative/rdd-debate-v3.mjs";
import { runRddRound, type RddRoundFailure } from "./round";
import type { RddMessage, RddStopInfo } from "./storage";

/**
 * RDD v2 turn orchestration for the full panel.
 *  - Roast: Rex -> Bob -> Han (the v1 order).
 *  - Build: Bob -> Rex -> Bob -> Han (Bob writes v1, Rex audits the real v1, Bob revises to v2, Han rules).
 *  - Iterative: Build, then up to 2 more Rex -> Bob -> Han cycles while decideNextStep allows
 *    (justified by open major objections / unmet requirements, progress made, turn + token budget left).
 * Every reply is saved as it arrives; on error or Stop the caller gets a resume point
 * (sequence + startIndex + cycle) so nothing already paid for is re-run.
 */

export type RddDebatePlan = {
  debateMode: RddDebateMode;
  /** Full planned sequence so far (grows by one cycle each time Iterative continues). */
  sequence: RddAgentId[];
  /** Index in sequence of the next agent to run. */
  startIndex: number;
  /** Iterative cycle (0 = first Bob -> Rex -> Bob -> Han). */
  cycle: number;
  /** Estimated tokens spent so far on this user message (input + output, for the budget only). */
  tokensUsed: number;
};

export type RddTurnMeta = { index: number; cycle: number; sequence: RddAgentId[]; debateMode: RddDebateMode };

export type RddDebateFailure = RddRoundFailure & { plan: RddDebatePlan };

export type RddDebateResult = { thread: RddMessage[]; failure: RddDebateFailure | null; stop: RddStopInfo | null };

export function initialDebatePlan(debateMode: RddDebateMode): RddDebatePlan {
  return { debateMode, sequence: debateSequence(debateMode) as RddAgentId[], startIndex: 0, cycle: 0, tokensUsed: 0 };
}

/** Estimated tokens for one turn: the compacted request the browser will send + prompt overhead + the reply. */
export function estimateTurnTokens(agent: RddAgentId, thread: RddMessage[], plan: RddDebatePlan, index: number, reply: string, clean = false): number {
  const { stats } = buildCompactRddContext({
    agent,
    clean,
    mode: "debate",
    sequence: plan.sequence,
    debateMode: plan.debateMode,
    turnIndex: index,
    cycle: plan.cycle,
    messages: thread,
  });
  return stats.estimatedTokens + RDD_PROMPT_OVERHEAD_TOKENS + estimateReplyTokens(reply);
}

function stateOf(thread: RddMessage[], debateMode: RddDebateMode): RddDebateState {
  return rddCore.buildDebateState(thread.map((m) => ({ role: m.role, content: m.content })), { debateMode }) as RddDebateState;
}

/** State as of the previous Han ruling in this round (for the progress check). */
function stateBeforeLastRuling(thread: RddMessage[], debateMode: RddDebateMode): RddDebateState | null {
  let lastUser = -1;
  for (let i = thread.length - 1; i >= 0; i -= 1) if (thread[i].role === "user") { lastUser = i; break; }
  const hanIdx: number[] = [];
  for (let i = lastUser + 1; i < thread.length; i += 1) if (thread[i].role === "han") hanIdx.push(i);
  if (hanIdx.length < 2) return null;
  return stateOf(thread.slice(0, hanIdx[hanIdx.length - 2] + 1), debateMode);
}

export async function runRddDebate(opts: {
  thread: RddMessage[];
  plan: RddDebatePlan;
  requestTurn: (agent: RddAgentId, thread: RddMessage[], meta: RddTurnMeta) => Promise<string>;
  makeMessage: (agent: RddAgentId, content: string) => RddMessage;
  onPending?: (agent: RddAgentId, queue: RddAgentId[]) => void;
  onReply?: (thread: RddMessage[]) => void;
  isStopped?: () => boolean;
  clean?: boolean;
  limits?: RddIterativeLimits;
}): Promise<RddDebateResult> {
  const limits = opts.limits ?? RDD_ITERATIVE_LIMITS;
  let plan: RddDebatePlan = { ...opts.plan, sequence: [...opts.plan.sequence] };
  let thread = opts.thread;
  for (;;) {
    const agents = plan.sequence.slice(plan.startIndex);
    const offset = plan.startIndex;
    let ran = 0;
    const res = await runRddRound({
      thread,
      agents,
      isStopped: opts.isStopped,
      makeMessage: opts.makeMessage,
      onPending: opts.onPending,
      onReply: opts.onReply,
      requestTurn: async (agent, t) => {
        const index = offset + ran;
        const text = await opts.requestTurn(agent, t, { index, cycle: plan.cycle, sequence: plan.sequence, debateMode: plan.debateMode });
        plan = { ...plan, tokensUsed: plan.tokensUsed + estimateTurnTokens(agent, t, plan, index, text, opts.clean) };
        ran += 1;
        return text;
      },
    });
    thread = res.thread;
    if (res.failure) {
      return { thread, failure: { ...res.failure, plan: { ...plan, startIndex: offset + ran } }, stop: null };
    }
    const state = stateOf(thread, plan.debateMode);
    const decision = rddCore.decideNextStep({
      debateMode: plan.debateMode,
      state,
      prevState: stateBeforeLastRuling(thread, plan.debateMode),
      extraCyclesDone: plan.cycle,
      turnsUsed: plan.sequence.length,
      tokensUsed: plan.tokensUsed,
      limits,
    });
    if (decision.action === "continue") {
      plan = { ...plan, sequence: [...plan.sequence, ...(RDD_FOLLOW_UP_CYCLE as RddAgentId[])], startIndex: plan.sequence.length, cycle: plan.cycle + 1 };
      if (opts.isStopped?.()) {
        // Stop pressed between cycles: offer "Continue from Rex" instead of silently ending.
        const remaining = plan.sequence.slice(plan.startIndex);
        return { thread, failure: { agent: remaining[0], remaining, stopped: true, error: null, plan }, stop: null };
      }
      continue;
    }
    // Casual and brainstorm turns have nothing to certify and nothing to pause on: no stop banner.
    if (decision.light) return { thread, failure: null, stop: null };
    const reason = decision.reason as RddStopInfo["reason"];
    return {
      thread,
      failure: null,
      stop: {
        reason,
        title: rddStopTitle(reason, decision.basis),
        basis: decision.basis ?? undefined,
        detail: decision.detail,
        warnings: decision.warnings,
        debateMode: plan.debateMode,
        turns: plan.sequence.length,
        cycles: plan.cycle + 1,
      },
    };
  }
}
