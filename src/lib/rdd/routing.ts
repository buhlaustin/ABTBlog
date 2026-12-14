import { RDD_AGENT_ORDER, type RddAgentId, type RddRole } from "./agents";
import { analyzeIntent } from "../../../infra/lambda/hos-narrative/rdd-debate-v3.mjs";
import { RDD_INTENT_AWARE } from "./version";

export type RddRecipient = "auto" | "debate" | RddAgentId;

export type RddRoute = {
  agents: RddAgentId[];
  mode: "single" | "debate";
  reason: "recipient" | "mention" | "group" | "debate-request" | "substantive" | "conversational";
};

const MENTION_RE = /(^|[^\w@])@(rex|bob|han)\b/gi;
const GROUP_RE = /(^|[^\w@])@(all|everyone|team|panel|group)\b/i;

/** Explicit asks for a roast / debate / another round. */
const DEBATE_RE =
  /\b(roast|debate|tear (it|this) apart|poke holes|challenge|critique|review|stress[- ]test|pitch|spec|proposal|business plan|should i (build|launch|ship|do|pivot|quit|raise|hire)|is this (a )?good idea|what do you (all|guys|three) think|another round|round (two|2|three|3)|full debate|weigh in|verdict)\b/i;

const SUBSTANTIVE_CHARS = 280;

/** Agents mentioned with @name, in the order Rex → Bob → Han. */
export function parseMentions(text: string): RddAgentId[] {
  const found = new Set<RddAgentId>();
  for (const m of text.matchAll(MENTION_RE)) found.add(m[2].toLowerCase() as RddAgentId);
  return RDD_AGENT_ORDER.filter((a) => found.has(a));
}

function pickConversationalAgent(text: string, lastAgent?: RddAgentId): RddAgentId {
  const t = text.toLowerCase();
  // A message about one of the three (a joke about Han, a question for Bob) goes to that one.
  const named = RDD_AGENT_ORDER.filter((a) => new RegExp("\\b" + a + "\\b", "i").test(text));
  if (named.length === 1) return named[0];
  if (/\b(verdict|decide|final (call|word)|who('?s| is) right|is it sound|score|rule on)\b/.test(t)) return "han";
  if (/\b(build|ship|mvp|scope|stack|timeline|cost|implement|first version|how (do|would|should) i)\b/.test(t)) return "bob";
  if (/\b(evidence|prove|proof|wrong|flaw|risk|bullshit|why not|weak|data)\b/.test(t)) return "rex";
  return lastAgent ?? "rex";
}

/**
 * Decide who answers. Single-agent targets (selector or @mention) only get that agent.
 * Auto mode runs Rex → Bob → Han for substantive pitches, specs, decisions, or explicit
 * debate requests, and routes short conversational messages to one natural agent.
 */
export function routeMessage(
  text: string,
  recipient: RddRecipient = "auto",
  history: { role: RddRole; content?: string }[] = [],
): RddRoute {
  if (recipient === "debate") {
    return { agents: [...RDD_AGENT_ORDER], mode: "debate", reason: "recipient" };
  }
  if (recipient !== "auto") {
    return { agents: [recipient], mode: "single", reason: "recipient" };
  }

  const mentions = parseMentions(text);
  if (GROUP_RE.test(text) || mentions.length === 3) {
    return { agents: [...RDD_AGENT_ORDER], mode: "debate", reason: "group" };
  }
  if (mentions.length === 1) {
    return { agents: mentions, mode: "single", reason: "mention" };
  }
  if (mentions.length === 2) {
    return { agents: mentions, mode: "debate", reason: "mention" };
  }

  const trimmed = text.trim();
  const lastAgent = [...history].reverse().find((m) => m.role !== "user")?.role as RddAgentId | undefined;
  // What the user is doing decides the shape: banter and goodbyes are not audits. A goodbye or a process
  // complaint gets one short line from each of the three; any other casual message gets one agent.
  const intent = analyzeIntent([
    ...history.filter((m): m is { role: RddRole; content: string } => typeof m.content === "string"),
    { role: "user", content: trimmed },
  ]).latest;
  if (RDD_INTENT_AWARE && intent.intent === "casual") {
    if (intent.closing) return { agents: [...RDD_AGENT_ORDER], mode: "debate", reason: "group" };
    return { agents: [pickConversationalAgent(trimmed, lastAgent)], mode: "single", reason: "conversational" };
  }
  if (DEBATE_RE.test(trimmed)) {
    return { agents: [...RDD_AGENT_ORDER], mode: "debate", reason: "debate-request" };
  }
  const lines = trimmed.split(/\n+/).filter((l) => l.trim()).length;
  if (trimmed.length >= SUBSTANTIVE_CHARS || lines >= 4) {
    return { agents: [...RDD_AGENT_ORDER], mode: "debate", reason: "substantive" };
  }

  return { agents: [pickConversationalAgent(trimmed, lastAgent)], mode: "single", reason: "conversational" };
}
