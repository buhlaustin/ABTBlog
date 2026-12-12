import type { RddAgentId } from "./agents";
import type { RddMessage } from "./storage";

/** Same-origin CloudFront proxy to the shared narrative Lambda (no API key ever reaches the browser). */
export const RDD_API_URL = process.env.NEXT_PUBLIC_RDD_API_URL || "/play/hos/narrate";

/** Client-side caps (the server re-applies its own, stricter-or-equal caps). */
export const RDD_CLIENT_LIMITS = {
  maxInputChars: 2000,
  historyMessages: 14,
  historyMessageChars: 1500,
} as const;

export type RddTurnRequest = {
  agent: RddAgentId;
  clean: boolean;
  mode: "single" | "debate";
  sequence: RddAgentId[];
  messages: RddMessage[];
};

export class RddApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function buildRddContext(req: RddTurnRequest) {
  return {
    agent: req.agent,
    clean: req.clean,
    mode: req.mode,
    sequence: req.sequence,
    messages: req.messages
      .filter((m) => m.content.trim())
      .slice(-RDD_CLIENT_LIMITS.historyMessages)
      .map((m) => ({ role: m.role, content: m.content.slice(0, RDD_CLIENT_LIMITS.historyMessageChars) })),
  };
}

export async function requestRddTurn(req: RddTurnRequest, signal: AbortSignal): Promise<string> {
  const res = await fetch(RDD_API_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind: "rdd_turn", context: buildRddContext(req) }),
    signal,
  });
  let data: { text?: string; error?: string; code?: string } = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok || typeof data.text !== "string") {
    const fallback =
      res.status === 429 ? "Too many requests right now. Try again in a bit." : "The panel is unavailable right now. Try again in a minute.";
    throw new RddApiError(data.error || fallback, res.status, data.code);
  }
  return data.text;
}
