import type { RddAgentId, RddRole } from "./agents";
import type { RddDebateMode, RddStopReason } from "./debate";

export type RddMessage = {
  id: string;
  role: RddRole;
  content: string;
  ts: number;
  /** Shown when generation was stopped or failed for this agent turn. */
  note?: string;
};

/** A round that stopped part-way (error or Stop). Lets the UI resume with only the agents still owed. */
export type RddResume = {
  agents: RddAgentId[];
  mode: "single" | "debate";
  sequence: RddAgentId[];
  stopped: boolean;
  message: string;
  /** RDD v2: where in the debate plan to resume (full sequence above, index of the first agent still owed). */
  debateMode?: RddDebateMode;
  startIndex?: number;
  cycle?: number;
  tokensUsed?: number;
};

/** RDD v2: why the last debate ended (shown under the transcript). */
export type RddStopInfo = {
  reason: RddStopReason | "ROUND_COMPLETE";
  /** COMPLETE only: "checklist" = every extracted requirement was Satisfied; "none" = nothing was extracted (unverified process stop). */
  basis?: "checklist" | "none";
  title: string;
  detail: string;
  warnings: string[];
  debateMode: RddDebateMode;
  turns: number;
  cycles: number;
};

export type RddConversation = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: RddMessage[];
  resume?: RddResume;
  stop?: RddStopInfo;
};

const CONVERSATIONS_KEY = "rdd:v1:conversations";
const ACTIVE_KEY = "rdd:v1:active";
const PREFS_KEY = "rdd:v1:prefs";
/** Owner rate-limit override key. Kept apart from conversations; "Clear history" never touches it. */
export const OWNER_KEY_STORAGE = "rdd:v1:owner-key";
/** Same shape the Lambda's RddOwnerBypassToken parameter accepts. */
export const OWNER_KEY_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;
export const MAX_CONVERSATIONS = 30;
export const MAX_MESSAGES_PER_CONVERSATION = 200;

export type RddPrefs = { clean: boolean; debateMode: RddDebateMode };

const DEBATE_MODES: RddDebateMode[] = ["roast", "build", "iterative"];

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function newConversation(): RddConversation {
  const now = Date.now();
  return { id: newId(), title: "New conversation", createdAt: now, updatedAt: now, messages: [] };
}

export function titleFrom(text: string): string {
  const t = text.replace(/@(rex|bob|han)\b/gi, "").replace(/\s+/g, " ").trim();
  return t.length > 48 ? t.slice(0, 47) + "…" : t || "New conversation";
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadConversations(): RddConversation[] {
  if (typeof window === "undefined") return [];
  const list = safeParse<RddConversation[]>(window.localStorage.getItem(CONVERSATIONS_KEY), []);
  return Array.isArray(list) ? list.filter((c) => c && Array.isArray(c.messages)) : [];
}

export function saveConversations(list: RddConversation[]): void {
  if (typeof window === "undefined") return;
  const trimmed = [...list]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_CONVERSATIONS)
    .map((c) => ({ ...c, messages: c.messages.slice(-MAX_MESSAGES_PER_CONVERSATION) }));
  try {
    window.localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(trimmed));
  } catch {
    // Storage full or blocked: keep the in-memory session working.
  }
}

export function loadActiveId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACTIVE_KEY);
}

export function saveActiveId(id: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (id) window.localStorage.setItem(ACTIVE_KEY, id);
    else window.localStorage.removeItem(ACTIVE_KEY);
  } catch {
    /* ignore */
  }
}

export function loadPrefs(): RddPrefs {
  if (typeof window === "undefined") return { clean: false, debateMode: "roast" };
  const p = safeParse<Partial<RddPrefs>>(window.localStorage.getItem(PREFS_KEY), {});
  return { clean: p.clean === true, debateMode: DEBATE_MODES.includes(p.debateMode as RddDebateMode) ? (p.debateMode as RddDebateMode) : "roast" };
}

export function savePrefs(prefs: RddPrefs): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

export function clearAllConversations(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(CONVERSATIONS_KEY);
  window.localStorage.removeItem(ACTIVE_KEY);
}

export function loadOwnerKey(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem(OWNER_KEY_STORAGE);
    return v && OWNER_KEY_PATTERN.test(v) ? v : null;
  } catch {
    return null;
  }
}

export function saveOwnerKey(key: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (key && OWNER_KEY_PATTERN.test(key)) window.localStorage.setItem(OWNER_KEY_STORAGE, key);
    else window.localStorage.removeItem(OWNER_KEY_STORAGE);
  } catch {
    /* ignore */
  }
}
