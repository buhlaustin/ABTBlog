import type { RddAgentId, RddRole } from "./agents";

/**
 * Token/byte-aware context for one /rdd agent turn.
 *
 * Every agent call is stateless, so each request carries the conversation. Without a budget the
 * request grows by one full reply per turn (Rex -> Bob -> Han), which is what tipped long debates
 * over the Lambda's body cap ("Payload too large"). Here we:
 *  1. Always send the current round verbatim (latest user message + Rex/Bob replies so far).
 *  2. Add earlier messages verbatim, whole rounds at a time, newest first, while the serialized
 *     request stays under RDD_CONTEXT_LIMITS.maxRequestBytes and 14 messages.
 *  3. Fold everything older into a structured digest (earlier pitches, stated constraints/facts,
 *     Han's verdicts, Rex/Bob positions), so nothing is dropped silently.
 * Pure and deterministic: no Date/random, so tests can assert exact sizes.
 */

export const RDD_CONTEXT_LIMITS = {
  maxInputChars: 2000,
  /** The Lambda caps every agent reply at 4,000 chars, so verbatim replies never exceed this. */
  maxReplyChars: 4000,
  maxVerbatimMessages: 14,
  /** Target for the serialized JSON body (UTF-8 bytes). ~24 KB is about 6K input tokens. */
  maxRequestBytes: 24_000,
  /** Must equal RDD_MAX_BODY_BYTES in infra/lambda/hos-narrative/rdd.mjs. Never send more. */
  hardMaxRequestBytes: 64 * 1024,
  maxDigestChars: 3600,
  maxDigestItemsPerList: 10,
} as const;

export type RddContextMessage = { role: RddRole; content: string };

export type RddDigest = {
  omittedMessages: number;
  omittedRounds: number;
  pitches: string[];
  constraints: string[];
  verdicts: string[];
  positions: string[];
};

export type RddTurnContext = {
  agent: RddAgentId;
  clean: boolean;
  mode: "single" | "debate";
  sequence: RddAgentId[];
  messages: RddContextMessage[];
  digest?: RddDigest;
};

export type RddContextInput = {
  agent: RddAgentId;
  clean: boolean;
  mode: "single" | "debate";
  sequence: RddAgentId[];
  messages: { role: RddRole; content: string }[];
};

export type RddContextStats = {
  bytes: number;
  estimatedTokens: number;
  verbatimMessages: number;
  compactedMessages: number;
  overTarget: boolean;
};

export class RddContextTooLargeError extends Error {
  bytes: number;
  constructor(bytes: number) {
    super("This conversation is too long to send in one request. Start a new conversation to keep going; your saved history stays in this browser.");
    this.name = "RddContextTooLargeError";
    this.bytes = bytes;
  }
}

const encoder = new TextEncoder();

/** Exact UTF-8 size of the request body the browser sends. */
export function serializedRddBytes(context: RddTurnContext): number {
  return encoder.encode(JSON.stringify({ kind: "rdd_turn", context })).length;
}

/** Rough token estimate (~4 chars/token for English prose). Used for reporting, not billing. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

const NAMES: Record<RddRole, string> = { user: "User", rex: "Rex", bob: "Bob", han: "Han" };

function excerpt(text: string, max: number): string {
  const s = text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
}

function firstSentence(text: string, max: number): string {
  const s = text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  const m = s.match(/^(.+?[.!?])(\s|$)/);
  return excerpt(m ? m[1] : s, max);
}

/** Sentences that state money, time, traction, team or hard limits. */
const CONSTRAINT_RE =
  /(\$\s?\d|\bbudget|\bmoney\b|\bcapital\b|\bfunding|\brunway\b|\brevenue\b|\bpaying\b|\bcustomers?\b|\busers?\b|\bpric(e|ing)\b|\bdeadline\b|\btimeline\b|\b\d+\s*(day|week|month|year)s?\b|\bteam\b|\bcofounder|\bhire\b|\bmust\b|\bcan'?t\b|\bcannot\b|\bonly\b)/i;

/** Hard facts: explicit amounts, durations, zero/no-resources statements. Ranked above soft mentions. */
const HARD_FACT_RE =
  /(\$\s?\d|\b\d+\s*(day|week|month|year)s?\b|\b(no|zero|0)\s+(money|capital|funding|budget|runway|revenue|paying|customers?|users?|team)\b|\bzero\b|\bdeadline\b)/i;

type Constraint = { text: string; hard: boolean; order: number };

function constraintSentences(text: string, round: number, order: number): Constraint[] {
  const found = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8 && CONSTRAINT_RE.test(s))
    .map((s, i) => ({ text: "R" + round + ": " + excerpt(s, 200), hard: HARD_FACT_RE.test(s), order: order + i }));
  // At most 3 per message, hard facts first.
  return [...found.filter((c) => c.hard), ...found.filter((c) => !c.hard)].slice(0, 3);
}

const VERDICT_RE = /verdict\s*:?\s*\**\s*:?\s*([^\n]+)/i;

/** Structured digest of older messages (oldest first). Bounded by maxChars in total. */
export function buildRddDigest(older: RddContextMessage[], firstRound: number, maxChars: number = RDD_CONTEXT_LIMITS.maxDigestChars): RddDigest {
  const cap = RDD_CONTEXT_LIMITS.maxDigestItemsPerList;
  const pitches: string[] = [];
  const constraintPool: Constraint[] = [];
  const verdicts: string[] = [];
  const positions: string[] = [];
  let round = firstRound;
  let rounds = 0;
  for (const m of older) {
    if (m.role === "user") {
      round += 1;
      rounds += 1;
      pitches.push("R" + round + ": " + excerpt(m.content, 280));
      constraintPool.push(...constraintSentences(m.content, round, constraintPool.length * 10 + round * 1000));
    } else if (m.role === "han") {
      const v = m.content.match(VERDICT_RE);
      const verdict = v ? excerpt(v[1].replace(/\*/g, ""), 60) : "";
      const rest = v ? m.content.slice((v.index ?? 0) + v[0].length) : m.content;
      verdicts.push("R" + Math.max(round, 1) + ": " + (verdict ? "Verdict: " + verdict + " — " : "Han: ") + firstSentence(rest, 200));
    } else {
      positions.push("R" + Math.max(round, 1) + " " + NAMES[m.role] + ": " + firstSentence(m.content, 160));
    }
  }
  // Constraints: every hard fact first (oldest first), then the newest soft ones; shown in conversation order.
  const constraints = [...constraintPool]
    .sort((a, b) => (a.hard === b.hard ? (a.hard ? a.order - b.order : b.order - a.order) : a.hard ? -1 : 1))
    .slice(0, cap)
    .sort((a, b) => a.order - b.order)
    .map((c) => c.text);
  // Keep the original pitch plus the most recent ones; newest verdicts/positions.
  const keepPitches = pitches.length > cap ? [pitches[0], ...pitches.slice(-(cap - 1))] : pitches;
  const digest: RddDigest = {
    omittedMessages: older.length,
    omittedRounds: rounds,
    pitches: keepPitches,
    constraints,
    verdicts: verdicts.slice(-cap),
    positions: positions.slice(-cap),
  };
  const size = () => [...digest.pitches, ...digest.constraints, ...digest.verdicts, ...digest.positions].reduce((t, s) => t + s.length, 0);
  // Shed the least decision-critical, oldest items first: positions, then middle pitches, then constraints, then verdicts.
  while (size() > maxChars && digest.positions.length) digest.positions.shift();
  while (size() > maxChars && digest.pitches.length > 2) digest.pitches.splice(1, 1);
  while (size() > maxChars && digest.constraints.length > 2) digest.constraints.splice(1, 1);
  while (size() > maxChars && digest.verdicts.length > 1) digest.verdicts.shift();
  return digest;
}

function clipMessage(m: RddContextMessage, isLatestUser: boolean): RddContextMessage {
  const max = m.role === "user" || isLatestUser ? RDD_CONTEXT_LIMITS.maxInputChars : RDD_CONTEXT_LIMITS.maxReplyChars;
  return { role: m.role, content: m.content.length > max ? m.content.slice(0, max) : m.content };
}

/** Build the request context for one agent turn, plus size stats. Throws RddContextTooLargeError only above the hard cap. */
export function buildCompactRddContext(req: RddContextInput): { context: RddTurnContext; stats: RddContextStats } {
  const msgs: RddContextMessage[] = req.messages
    .filter((m) => typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content }));
  let lastUser = -1;
  for (let i = msgs.length - 1; i >= 0; i -= 1) if (msgs[i].role === "user") { lastUser = i; break; }
  const base = { agent: req.agent, clean: req.clean, mode: req.mode, sequence: req.sequence };
  if (lastUser < 0) {
    const context: RddTurnContext = { ...base, messages: [] };
    return { context, stats: { bytes: serializedRddBytes(context), estimatedTokens: 0, verbatimMessages: 0, compactedMessages: 0, overTarget: false } };
  }

  const maxVerbatim = RDD_CONTEXT_LIMITS.maxVerbatimMessages;
  const roundAll = msgs.slice(lastUser);
  const round = [clipMessage(roundAll[0], true), ...roundAll.slice(1).slice(-(maxVerbatim - 1)).map((m) => clipMessage(m, false))];
  const earlier = msgs.slice(0, lastUser).map((m) => clipMessage(m, false));

  // Candidate split points: start of each earlier round (user message), plus "none verbatim".
  const starts: number[] = [];
  for (let i = 0; i < earlier.length; i += 1) if (i === 0 || earlier[i].role === "user") starts.push(i);
  starts.push(earlier.length);

  const make = (start: number, digestChars: number): RddTurnContext => {
    const older = earlier.slice(0, start);
    const ctx: RddTurnContext = { ...base, messages: [...earlier.slice(start), ...round] };
    if (older.length) ctx.digest = buildRddDigest(older, 0, digestChars);
    return ctx;
  };

  let chosen: RddTurnContext | null = null;
  for (const start of starts) {
    if (earlier.length - start + round.length > maxVerbatim) continue;
    const ctx = make(start, RDD_CONTEXT_LIMITS.maxDigestChars);
    if (serializedRddBytes(ctx) <= RDD_CONTEXT_LIMITS.maxRequestBytes) {
      chosen = ctx;
      break;
    }
  }
  if (!chosen) {
    // Even the current round alone is big (very long replies): keep it verbatim, shrink the digest.
    let digestChars: number = RDD_CONTEXT_LIMITS.maxDigestChars;
    chosen = make(earlier.length, digestChars);
    while (serializedRddBytes(chosen) > RDD_CONTEXT_LIMITS.maxRequestBytes && digestChars > 600) {
      digestChars = Math.floor(digestChars / 2);
      chosen = make(earlier.length, digestChars);
    }
  }
  const bytes = serializedRddBytes(chosen);
  if (bytes > RDD_CONTEXT_LIMITS.hardMaxRequestBytes) throw new RddContextTooLargeError(bytes);
  const chars = chosen.messages.reduce((t, m) => t + m.content.length, 0) + (chosen.digest ? JSON.stringify(chosen.digest).length : 0);
  return {
    context: chosen,
    stats: {
      bytes,
      estimatedTokens: Math.ceil(chars / 4),
      verbatimMessages: chosen.messages.length,
      compactedMessages: chosen.digest?.omittedMessages ?? 0,
      overTarget: bytes > RDD_CONTEXT_LIMITS.maxRequestBytes,
    },
  };
}
