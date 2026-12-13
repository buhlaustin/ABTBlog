import type { RddAgentId } from "./agents";
import { RDD_CONTEXT_LIMITS, buildCompactRddContext, type RddDebateFields, type RddTurnContext } from "./context";
import type { RddMessage } from "./storage";

/** Same-origin CloudFront proxy to the shared narrative Lambda (no API key ever reaches the browser). */
export const RDD_API_URL = process.env.NEXT_PUBLIC_RDD_API_URL || "/play/hos/narrate";

/** Header the Lambda checks for the owner rate-limit override (see docs/rdd-endpoint-security.md). */
export const RDD_OWNER_KEY_HEADER = "x-rdd-owner-key";

/** Client-side caps. The server re-applies matching structured caps (infra/lambda/hos-narrative/rdd.mjs). */
export const RDD_CLIENT_LIMITS = {
  maxInputChars: RDD_CONTEXT_LIMITS.maxInputChars,
  historyMessages: RDD_CONTEXT_LIMITS.maxVerbatimMessages,
  maxRequestBytes: RDD_CONTEXT_LIMITS.maxRequestBytes,
} as const;

/** debateMode / turnIndex / cycle are the RDD v2 debate fields (see ./context and ./orchestrator). */
export type RddTurnRequest = RddDebateFields & {
  agent: RddAgentId;
  clean: boolean;
  mode: "single" | "debate";
  sequence: RddAgentId[];
  messages: Pick<RddMessage, "role" | "content">[];
};

export type RddTurnResult = { text: string; owner: boolean };

export class RddApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "RddApiError";
    this.status = status;
    this.code = code;
  }
}

/** The exact context sent for one turn: current round verbatim, recent rounds verbatim, older rounds digested. */
export function buildRddContext(req: RddTurnRequest): RddTurnContext {
  return buildCompactRddContext(req).context;
}

/** Plain-language message for an HTTP failure (never a bare "Payload too large"). */
export function rddErrorMessage(status: number, data: { error?: string; code?: string; detail?: string }): string {
  if (data.code === "rdd_empty_reply") {
    return (data.error || "The reply came back empty. Retry this turn.") + (data.detail ? " (" + data.detail + ")" : "");
  }
  if (status === 413 || data.code === "rdd_payload_too_large") {
    return "This conversation is too long to send in one request. Start a new conversation to keep going; your saved history stays in this browser.";
  }
  if (status === 429) {
    if (data.code === "rdd_ip_limit" || data.code === "rdd_daily_limit") return data.error || "Usage limit reached. Try again later.";
    return "Too many requests in a short burst. Wait a minute and try again.";
  }
  if (status === 403) return "This page couldn't verify the request. Reload the page and try again.";
  if (status === 400) return "The panel couldn't read that request" + (data.error ? " (" + data.error + ")" : "") + ".";
  return data.error && data.code ? data.error : "The panel is unavailable right now. Try again in a minute.";
}

export async function requestRddTurn(
  req: RddTurnRequest,
  signal: AbortSignal,
  opts: { ownerKey?: string | null } = {},
): Promise<RddTurnResult> {
  const context = buildRddContext(req);
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.ownerKey) headers[RDD_OWNER_KEY_HEADER] = opts.ownerKey;
  const res = await fetch(RDD_API_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({ kind: "rdd_turn", context }),
    signal,
  });
  let data: { text?: string; error?: string; code?: string; detail?: string; owner?: boolean } = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON error page */
  }
  // A blank/whitespace reply is never a turn: it becomes a retryable error instead of an empty bubble.
  if (res.ok && typeof data.text === "string" && !data.text.trim()) {
    throw new RddApiError(rddErrorMessage(res.status, { error: "The reply came back empty. Nothing was shown as a reply. Retry this turn.", code: "rdd_empty_reply" }), 502, "rdd_empty_reply");
  }
  if (!res.ok || typeof data.text !== "string") {
    throw new RddApiError(rddErrorMessage(res.status, data), res.status, data.code);
  }
  return { text: data.text, owner: data.owner === true };
}
