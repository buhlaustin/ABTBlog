/**
 * RDD v2 debate core for the browser. The implementation lives in the Lambda folder so the server
 * (prompt building) and the browser (turn orchestration, stop banner, Build-mode hint) run the exact
 * same deterministic code. See infra/lambda/hos-narrative/rdd-debate.mjs.
 */
export * from "../../../infra/lambda/hos-narrative/rdd-debate.mjs";
export type * from "../../../infra/lambda/hos-narrative/rdd-debate.mjs";

/** Rough tokens for the system prompt + debate-state block each v2 debate turn adds (for the budget only). */
export const RDD_PROMPT_OVERHEAD_TOKENS = 2200;

/** Rough reply tokens (~4 chars/token), matching estimateTokens in ./context. */
export function estimateReplyTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/** RDD v3 debate core (intent layer on top of the unchanged v2 core). */
export * as rddCoreV3 from "../../../infra/lambda/hos-narrative/rdd-debate-v3.mjs";
