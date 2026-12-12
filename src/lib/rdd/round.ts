import { RDD_AGENTS, type RddAgentId } from "./agents";
import type { RddMessage } from "./storage";

/**
 * Runs the agents of one round in order (e.g. Rex -> Bob -> Han). Each completed reply is appended
 * and reported right away, so a later failure never loses an earlier reply. On failure it returns
 * the agents still owed (starting with the one that failed) so the UI can offer "Retry from Bob"
 * without re-running or re-billing Rex.
 */
export type RddRoundFailure = {
  agent: RddAgentId;
  remaining: RddAgentId[];
  stopped: boolean;
  error: unknown;
};

export type RddRoundResult = { thread: RddMessage[]; failure: RddRoundFailure | null };

export async function runRddRound(opts: {
  thread: RddMessage[];
  agents: RddAgentId[];
  requestTurn: (agent: RddAgentId, thread: RddMessage[]) => Promise<string>;
  makeMessage: (agent: RddAgentId, content: string) => RddMessage;
  onPending?: (agent: RddAgentId, queue: RddAgentId[]) => void;
  onReply?: (thread: RddMessage[]) => void;
  isStopped?: () => boolean;
}): Promise<RddRoundResult> {
  let thread = opts.thread;
  for (let i = 0; i < opts.agents.length; i += 1) {
    const agent = opts.agents[i];
    if (opts.isStopped?.()) {
      return { thread, failure: { agent, remaining: opts.agents.slice(i), stopped: true, error: null } };
    }
    opts.onPending?.(agent, opts.agents.slice(i + 1));
    try {
      const text = await opts.requestTurn(agent, thread);
      thread = [...thread, opts.makeMessage(agent, text)];
      opts.onReply?.(thread);
    } catch (error) {
      return { thread, failure: { agent, remaining: opts.agents.slice(i), stopped: Boolean(opts.isStopped?.()), error } };
    }
  }
  return { thread, failure: null };
}

/** Clear, specific banner text for a failed turn. completed = agents that already answered this round. */
export function describeRddFailure(failure: RddRoundFailure, opts: { completed: RddAgentId[]; timedOut?: boolean }): string {
  const name = RDD_AGENTS[failure.agent].name;
  const saved = opts.completed.length
    ? " " + opts.completed.map((a) => RDD_AGENTS[a].name).join(" and ") + (opts.completed.length > 1 ? "’s replies are" : "’s reply is") + " saved."
    : "";
  if (failure.stopped) return "Stopped before " + name + " answered." + saved;
  const err = failure.error;
  let why: string;
  if (opts.timedOut) why = name + " took too long to answer.";
  // Matched by name (RddApiError from ./api, RddContextTooLargeError from ./context) so it also works across bundles.
  else if (err instanceof Error && (err.name === "RddApiError" || err.name === "RddContextTooLargeError")) why = name + " couldn’t answer: " + err.message;
  else why = "Couldn’t reach the panel for " + name + ". Check your connection.";
  return why + saved;
}

/** Button label for resuming: "Retry from Bob" after an error, "Continue from Han" after Stop. */
export function resumeLabel(failure: Pick<RddRoundFailure, "agent" | "stopped">): string {
  return (failure.stopped ? "Continue from " : "Retry from ") + RDD_AGENTS[failure.agent].name;
}
