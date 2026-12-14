"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { RddAvatar, UserAvatar } from "@/components/rdd/rdd-avatar";
import { RDD_AGENTS, RDD_AGENT_ORDER, type RddAgentId } from "@/lib/rdd/agents";
import { RDD_CLIENT_LIMITS, requestRddTurn, type RddTurnRequest } from "@/lib/rdd/api";
import { detectDeliverablePrompt, type RddDebateMode } from "@/lib/rdd/debate";
import { analyzeIntent } from "../../../infra/lambda/hos-narrative/rdd-debate-v3.mjs";
import { RDD_INTENT_AWARE } from "@/lib/rdd/version";
import { initialDebatePlan, runRddDebate, type RddDebatePlan } from "@/lib/rdd/orchestrator";
import { describeRddFailure, resumeLabel, runRddRound } from "@/lib/rdd/round";
import { routeMessage, type RddRecipient } from "@/lib/rdd/routing";
import {
  OWNER_KEY_PATTERN,
  clearAllConversations,
  loadActiveId,
  loadConversations,
  loadOwnerKey,
  loadPrefs,
  newConversation,
  newId,
  saveActiveId,
  saveConversations,
  saveOwnerKey,
  savePrefs,
  titleFrom,
  type RddConversation,
  type RddMessage,
  type RddResume,
  type RddStopInfo,
} from "@/lib/rdd/storage";

const STARTERS = [
  "An AI app that writes my standup updates from my Git commits. Roast it.",
  "I'm rewriting our backend in Rust before we have 100 users. Good idea?",
  "Two AI agents reviewing each other's pull requests replaces human code review. Debate.",
  "@Bob what's the smallest version of a habit-tracking app I could ship this weekend?",
];

const RECIPIENTS: { id: RddRecipient; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "debate", label: "Full Debate" },
  { id: "rex", label: "@Rex" },
  { id: "bob", label: "@Bob" },
  { id: "han", label: "@Han" },
];

const DEBATE_MODES: { id: RddDebateMode; label: string; flow: string; about: string }[] = [
  { id: "roast", label: "Roast", flow: "Rex → Bob → Han", about: "Rex roasts what you already have, Bob responds, Han rules." },
  { id: "build", label: "Build", flow: "Bob → Rex → Bob → Han", about: "Bob builds it, Rex roasts the real thing, Bob fixes it, Han rules." },
  { id: "iterative", label: "Iterative", flow: "Build + up to 2 fix rounds", about: "Like Build, plus up to 2 more fix rounds while big issues remain (10 turns max)." },
];

const DEBATE_BUTTON: Record<RddDebateMode, string> = {
  roast: "Full Debate (Rex → Bob → Han)",
  build: "Build (Bob → Rex → Bob → Han)",
  iterative: "Iterate (up to 10 turns)",
};

const REQUEST_TIMEOUT_MS = 40_000;

function StopBanner({ stop }: { stop: RddStopInfo }) {
  // Green only for a COMPLETE backed by a checklist. An empty-ledger COMPLETE is an unverified process stop (amber).
  const good = stop.reason === "COMPLETE" && stop.basis !== "none";
  return (
    <div
      data-testid="rdd-stop-reason"
      role="status"
      className={
        "mt-4 rounded-xl border px-3 py-2 text-sm " +
        (good ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900")
      }
    >
      <p className="font-semibold">{stop.title}</p>
      <p className="mt-0.5 text-xs">{stop.detail}</p>
      {stop.warnings.length ? (
        <ul className="mt-1 list-disc pl-4 text-xs">
          {stop.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function AgentMarkdown({ content }: { content: string }) {
  return (
    <div className="prose prose-sm prose-zinc max-w-none break-words prose-p:my-2 prose-ul:my-2 prose-ol:my-2 prose-li:my-0.5 prose-a:text-accent">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        disallowedElements={["img", "h1", "h2", "h3", "table"]}
        unwrapDisallowed
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow">
              {children}
            </a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

function MessageRow({ message }: { message: RddMessage }) {
  if (message.role === "user") {
    return (
      <li className="flex justify-end gap-3">
        <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-zinc-900 px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap text-white">
          {message.content}
        </div>
        <UserAvatar size={36} />
      </li>
    );
  }
  const agent = RDD_AGENTS[message.role];
  return (
    <li className="flex gap-3">
      <RddAvatar agent={agent.id} size={36} />
      <div className={"max-w-[85%] rounded-2xl rounded-tl-sm border bg-white px-4 py-3 " + agent.accentBorder}>
        <p className="flex items-baseline gap-2 text-sm">
          <span className={"font-display font-bold " + agent.accentText}>{agent.name}</span>
          <span className="font-mono text-xs text-zinc-600">{agent.role}</span>
        </p>
        <AgentMarkdown content={message.content} />
        {message.note ? <p className="mt-1 text-xs text-zinc-600 italic">{message.note}</p> : null}
      </div>
    </li>
  );
}

export function RddChat() {
  const [hydrated, setHydrated] = useState(false);
  const [conversations, setConversations] = useState<RddConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [recipient, setRecipient] = useState<RddRecipient>("auto");
  const [clean, setClean] = useState(false);
  const [debateMode, setDebateMode] = useState<RddDebateMode>("roast");
  const [pending, setPending] = useState<RddAgentId | null>(null);
  const [queue, setQueue] = useState<RddAgentId[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ownerKey, setOwnerKey] = useState<string | null>(null);
  const [ownerDraft, setOwnerDraft] = useState("");
  const [ownerStatus, setOwnerStatus] = useState<"unknown" | "accepted" | "rejected">("unknown");
  const abortRef = useRef<AbortController | null>(null);
  const stoppedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const busy = pending !== null;

  // Hydrate from localStorage after mount (static export: no server state).
  useEffect(() => {
    const list = loadConversations();
    const savedActive = loadActiveId();
    const active = list.find((c) => c.id === savedActive) ?? list[0] ?? null;
    const id = window.setTimeout(() => {
      setConversations(active ? list : [newConversation()]);
      setActiveId(active ? active.id : null);
      const prefs = loadPrefs();
      setClean(prefs.clean);
      setDebateMode(prefs.debateMode);
      setOwnerKey(loadOwnerKey());
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveConversations(conversations.filter((c) => c.messages.length > 0));
  }, [conversations, hydrated]);

  useEffect(() => {
    if (hydrated) saveActiveId(activeId);
  }, [activeId, hydrated]);

  useEffect(() => {
    if (hydrated) savePrefs({ clean, debateMode });
  }, [clean, debateMode, hydrated]);

  const active = conversations.find((c) => c.id === activeId) ?? conversations[0] ?? null;
  const messages = active?.messages ?? [];

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // Empty state: keep the heading at the top instead of scrolling past it on short viewports.
    if (messages.length === 0 && !pending) {
      el.scrollTo({ top: 0 });
      return;
    }
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length, pending]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const updateConversation = useCallback((id: string, fn: (c: RddConversation) => RddConversation) => {
    setConversations((list) => list.map((c) => (c.id === id ? fn(c) : c)));
  }, []);

  /** One agent request with the per-turn timeout. timedOut is reported back so the banner can say why. */
  const callTurn = useCallback(
    async (req: RddTurnRequest, flags: { timedOut: boolean }) => {
      const controller = new AbortController();
      abortRef.current = controller;
      flags.timedOut = false;
      const timer = window.setTimeout(() => {
        flags.timedOut = true;
        controller.abort();
      }, REQUEST_TIMEOUT_MS);
      try {
        const reply = await requestRddTurn(req, controller.signal, { ownerKey });
        if (ownerKey) setOwnerStatus(reply.owner ? "accepted" : "rejected");
        return reply.text;
      } finally {
        window.clearTimeout(timer);
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [ownerKey],
  );

  /** Full-panel debate (Roast / Build / Iterative). Replies are saved as they arrive; Stop or an error leaves a resume point. */
  const runDebate = useCallback(
    async (convoId: string, startThread: RddMessage[], plan: RddDebatePlan) => {
      stoppedRef.current = false;
      const completed: RddAgentId[] = [];
      const flags = { timedOut: false };
      const result = await runRddDebate({
        thread: startThread,
        plan,
        clean,
        isStopped: () => stoppedRef.current,
        makeMessage: (agent, content) => ({ id: newId(), role: agent, content, ts: Date.now() }),
        onPending: (agent, rest) => {
          setPending(agent);
          setQueue(rest);
        },
        onReply: (thread) => {
          const last = thread[thread.length - 1];
          if (last && last.role !== "user") completed.push(last.role);
          updateConversation(convoId, (c) => ({ ...c, updatedAt: Date.now(), messages: thread, resume: undefined, stop: undefined }));
        },
        requestTurn: (agent, thread, meta) =>
          callTurn(
            { agent, clean, mode: "debate", sequence: meta.sequence, debateMode: meta.debateMode, turnIndex: meta.index, cycle: meta.cycle, messages: thread },
            flags,
          ),
      });
      if (result.failure) {
        const f = result.failure;
        const message = describeRddFailure(f, { completed, timedOut: flags.timedOut && !f.stopped });
        const resume: RddResume = {
          agents: f.remaining,
          mode: "debate",
          sequence: f.plan.sequence,
          stopped: f.stopped,
          message,
          debateMode: f.plan.debateMode,
          startIndex: f.plan.startIndex,
          cycle: f.plan.cycle,
          tokensUsed: f.plan.tokensUsed,
        };
        updateConversation(convoId, (c) => ({ ...c, messages: result.thread, resume }));
        if (!f.stopped) setError(null);
      } else if (result.stop) {
        const stopInfo = result.stop;
        updateConversation(convoId, (c) => ({ ...c, stop: stopInfo }));
      }
      setPending(null);
      setQueue([]);
      inputRef.current?.focus();
    },
    [callTurn, clean, updateConversation],
  );

  /** Run agents in order; completed replies are saved as they arrive. A failure records what's left to resume. */
  const runAgents = useCallback(
    async (convoId: string, startThread: RddMessage[], agents: RddAgentId[], mode: "single" | "debate", sequence: RddAgentId[]) => {
      stoppedRef.current = false;
      const completed: RddAgentId[] = startThread.length
        ? sequence.filter((a) => !agents.includes(a) && sequence.indexOf(a) < sequence.indexOf(agents[0]))
        : [];
      const flags = { timedOut: false };
      const result = await runRddRound({
        thread: startThread,
        agents,
        isStopped: () => stoppedRef.current,
        makeMessage: (agent, content) => ({ id: newId(), role: agent, content, ts: Date.now() }),
        onPending: (agent, rest) => {
          setPending(agent);
          setQueue(rest);
        },
        onReply: (thread) => {
          const last = thread[thread.length - 1];
          if (last && last.role !== "user") completed.push(last.role);
          updateConversation(convoId, (c) => ({ ...c, updatedAt: Date.now(), messages: thread, resume: undefined }));
        },
        requestTurn: (agent, thread) => callTurn({ agent, clean, mode, sequence, messages: thread }, flags),
      });
      if (result.failure) {
        const f = result.failure;
        const message = describeRddFailure(f, { completed, timedOut: flags.timedOut && !f.stopped });
        const resume: RddResume = { agents: f.remaining, mode, sequence, stopped: f.stopped, message };
        updateConversation(convoId, (c) => ({ ...c, messages: result.thread, resume }));
        if (!f.stopped) setError(null);
      }
      setPending(null);
      setQueue([]);
      inputRef.current?.focus();
    },
    [callTurn, clean, updateConversation],
  );

  const send = useCallback(
    async (rawText: string, forced?: RddRecipient) => {
      const text = rawText.trim().slice(0, RDD_CLIENT_LIMITS.maxInputChars);
      if (!text || busy || !active) return;
      setError(null);
      const convoId = active.id;
      let route = routeMessage(text, forced ?? recipient, active.messages);
      // Build/Iterative are an explicit opt-in: in Auto, a deliverable prompt that would otherwise go to one
      // conversational agent runs the full panel in the chosen mode. Selector picks and @mentions are untouched.
      if (route.reason === "conversational" && debateMode !== "roast" && detectDeliverablePrompt(text)) {
        route = { agents: ["rex", "bob", "han"], mode: "debate", reason: "debate-request" };
      }
      const userMsg: RddMessage = { id: newId(), role: "user", content: text, ts: Date.now() };
      const thread: RddMessage[] = [...active.messages, userMsg];
      updateConversation(convoId, (c) => ({
        ...c,
        title: c.messages.length === 0 ? titleFrom(text) : c.title,
        updatedAt: Date.now(),
        messages: thread,
        resume: undefined,
        stop: undefined,
      }));
      setActiveId(convoId);
      setInput("");
      // The full panel follows the selected debate mode; one agent (or two @mentions) keeps the simple path.
      // A light turn (banter, a goodbye, a brainstorm) is one short Rex -> Bob -> Han pass, whatever the selected mode.
      const light = RDD_INTENT_AWARE && analyzeIntent(thread.map((m) => ({ role: m.role, content: m.content }))).latest.light;
      if (route.mode === "debate" && route.agents.length === 3) await runDebate(convoId, thread, initialDebatePlan(light ? "roast" : debateMode));
      else await runAgents(convoId, thread, route.agents, route.mode, route.agents);
    },
    [active, busy, debateMode, recipient, runAgents, runDebate, updateConversation],
  );

  /** Resume a partial round: only the agents still owed run (Rex is never re-run or re-billed). */
  const resumeRound = useCallback(async () => {
    if (busy || !active?.resume) return;
    const r = active.resume;
    setError(null);
    updateConversation(active.id, (c) => ({ ...c, resume: undefined }));
    if (r.debateMode && typeof r.startIndex === "number") {
      await runDebate(active.id, active.messages, {
        debateMode: r.debateMode,
        sequence: r.sequence,
        startIndex: r.startIndex,
        cycle: r.cycle ?? 0,
        tokensUsed: r.tokensUsed ?? 0,
      });
    } else {
      await runAgents(active.id, active.messages, r.agents, r.mode, r.sequence);
    }
  }, [active, busy, runAgents, runDebate, updateConversation]);

  const saveOwner = () => {
    const key = ownerDraft.trim();
    if (!OWNER_KEY_PATTERN.test(key)) return;
    saveOwnerKey(key);
    setOwnerKey(key);
    setOwnerDraft("");
    setOwnerStatus("unknown");
  };

  const clearOwner = () => {
    saveOwnerKey(null);
    setOwnerKey(null);
    setOwnerDraft("");
    setOwnerStatus("unknown");
  };

  const stop = () => {
    stoppedRef.current = true;
    abortRef.current?.abort();
  };

  const startNew = () => {
    if (busy) return;
    setError(null);
    if (active && active.messages.length === 0) return;
    const c = newConversation();
    setConversations((list) => [c, ...list]);
    setActiveId(c.id);
    inputRef.current?.focus();
  };

  const clearHistory = () => {
    if (busy) return;
    if (!window.confirm("Delete every saved conversation from this browser?")) return;
    clearAllConversations();
    const c = newConversation();
    setConversations([c]);
    setActiveId(c.id);
    setError(null);
  };

  const fullDebate = () => {
    const text = input.trim() || (messages.length ? "Another round: full debate on everything above." : "");
    if (text) void send(text, "debate");
  };

  const modeInfo = DEBATE_MODES.find((m) => m.id === debateMode) ?? DEBATE_MODES[0];
  const showBuildHint =
    debateMode === "roast" && (recipient === "auto" || recipient === "debate") && input.trim().length > 0 && detectDeliverablePrompt(input);

  const saved = conversations.filter((c) => c.messages.length > 0).sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="order-2 min-w-0 rounded-2xl border border-[#82828c] bg-white p-3 lg:order-1 lg:self-start">
        <div className="flex items-center justify-between gap-2">
          <p className="font-display text-sm font-bold text-foreground">Your conversations</p>
          <button
            type="button"
            onClick={startNew}
            disabled={busy}
            className="rounded-lg border border-[#82828c] px-2.5 py-1.5 text-xs font-semibold text-foreground transition hover:bg-surface-raised disabled:cursor-not-allowed"
          >
            + New
          </button>
        </div>
        <p className="mt-1 text-xs text-zinc-600">Saved only in this browser.</p>
        <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto">
          {saved.length === 0 ? <li className="px-2 py-1.5 text-xs text-zinc-600">Nothing saved yet.</li> : null}
          {saved.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setActiveId(c.id);
                  setError(null);
                }}
                className={
                  "w-full truncate rounded-lg px-2 py-1.5 text-left text-sm transition disabled:cursor-not-allowed " +
                  (c.id === active?.id ? "bg-surface-raised font-semibold text-foreground" : "text-zinc-600 hover:bg-surface")
                }
              >
                {c.title}
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={clearHistory}
          disabled={busy || saved.length === 0}
          className="mt-3 w-full rounded-lg px-2 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:text-zinc-600"
        >
          Clear history
        </button>
        <details className="mt-3 border-t border-border pt-2" data-testid="rdd-owner-access">
          <summary className="cursor-pointer select-none px-2 text-xs font-semibold text-muted hover:text-foreground">
            <span aria-hidden="true">🔑</span> Owner access
          </summary>
          {ownerKey ? (
            <div className="mt-2 space-y-2 px-2">
              <p className="text-xs text-muted">
                {ownerStatus === "rejected"
                  ? "The server didn’t accept this owner key, so normal limits apply."
                  : "Owner key saved in this browser. Usage limits are skipped when the server accepts it."}
              </p>
              <button
                type="button"
                onClick={clearOwner}
                className="w-full rounded-lg border border-border px-2 py-1.5 text-xs font-semibold text-foreground transition hover:bg-surface-raised"
              >
                Remove owner key
              </button>
            </div>
          ) : (
            <form
              className="mt-2 space-y-2 px-2"
              onSubmit={(e) => {
                e.preventDefault();
                saveOwner();
              }}
            >
              <label htmlFor="rdd-owner-key" className="block text-xs text-muted">
                Site owner only. Stored in this browser.
              </label>
              <input
                id="rdd-owner-key"
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={ownerDraft}
                onChange={(e) => setOwnerDraft(e.target.value)}
                placeholder="Owner key"
                className="w-full rounded-lg border border-border bg-surface px-2 py-1.5 font-mono text-xs text-foreground outline-none focus:border-zinc-400"
              />
              <button
                type="submit"
                disabled={!OWNER_KEY_PATTERN.test(ownerDraft.trim())}
                className="w-full rounded-lg bg-zinc-900 px-2 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-700 disabled:opacity-50"
              >
                Save owner key
              </button>
            </form>
          )}
        </details>
      </aside>

      <section className={"order-1 flex flex-col rounded-2xl " + (messages.length === 0 ? "min-h-[min(82dvh,48rem)] " : "h-[min(82dvh,48rem)] min-h-[30rem] ") + " border border-[#82828c] bg-surface lg:order-2"} aria-label="Roast-Driven Development chat">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#82828c] bg-white px-4 py-3 rounded-t-2xl">
          <div className="flex -space-x-2">
            {RDD_AGENT_ORDER.map((id) => (
              <span key={id} className="rounded-full ring-2 ring-white">
                <RddAvatar agent={id} size={32} />
              </span>
            ))}
          </div>
          {ownerKey ? (
            <span
              data-testid="rdd-owner-pill"
              className={
                "rounded-full px-2.5 py-1 text-xs font-semibold " +
                (ownerStatus === "rejected" ? "bg-amber-50 text-amber-900 ring-1 ring-amber-300" : "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-300")
              }
            >
              {ownerStatus === "rejected" ? "Owner key not accepted" : "Owner override active"}
            </span>
          ) : null}
          <div className="flex items-center gap-2" role="group" aria-label="Language">
            <button
              type="button"
              aria-pressed={!clean}
              onClick={() => setClean(false)}
              className={
                "rounded-full px-3 py-1.5 text-xs font-semibold transition " +
                (!clean ? "bg-zinc-900 text-white" : "border border-[#82828c] text-zinc-600 hover:text-foreground")
              }
            >
              Unfiltered
            </button>
            <button
              type="button"
              aria-pressed={clean}
              onClick={() => setClean(true)}
              className={
                "rounded-full px-3 py-1.5 text-xs font-semibold transition " +
                (clean ? "bg-zinc-900 text-white" : "border border-[#82828c] text-zinc-600 hover:text-foreground")
              }
            >
              Clean / SFW
            </button>
          </div>
        </header>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5" aria-live="polite">
          {messages.length === 0 ? (
            <div className="mx-auto max-w-xl py-6 text-center">
              <p className="font-display text-lg font-bold text-foreground">Pitch an idea. Defend it.</p>
              <p className="mt-1 text-sm text-zinc-600">
                Rex roasts it, Bob fights for what&apos;s buildable, Han rules. Talk to one of them with @Rex, @Bob, or @Han.
              </p>
              <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                {STARTERS.map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      disabled={!hydrated || busy}
                      onClick={() => void send(s)}
                      className="h-full w-full rounded-xl border border-[#82828c] bg-white px-3 py-2.5 text-left text-sm text-foreground transition hover:border-zinc-600 hover:bg-surface-raised disabled:cursor-not-allowed"
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <ol className="space-y-4">
            {messages.map((m) => (
              <MessageRow key={m.id} message={m} />
            ))}
            {pending ? (
              <li className="flex items-center gap-3" role="status">
                <RddAvatar agent={pending} size={36} />
                <p className={"text-sm font-medium " + RDD_AGENTS[pending].accentText}>
                  <span className="inline-block">{RDD_AGENTS[pending].status}</span>
                  {queue.length ? (
                    <span className="ml-2 font-mono text-xs text-zinc-600">
                      then {queue.map((q) => RDD_AGENTS[q].name).join(", ")}
                    </span>
                  ) : null}
                </p>
              </li>
            ) : null}
          </ol>
          {error ? (
            <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
              {error}
            </p>
          ) : null}
          {active?.resume && !busy ? (
            <div
              data-testid="rdd-resume"
              role="alert"
              className={
                "mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm " +
                (active.resume.stopped ? "border-border bg-white text-foreground" : "border-red-200 bg-red-50 text-red-800")
              }
            >
              <span>{active.resume.message}</span>
              <button
                type="button"
                onClick={() => void resumeRound()}
                className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-zinc-700"
              >
                {resumeLabel({ agent: active.resume.agents[0], stopped: active.resume.stopped })}
                {active.resume.agents.length > 1
                  ? " → " + active.resume.agents.slice(1).map((a) => RDD_AGENTS[a].name).join(" → ")
                  : ""}
              </button>
            </div>
          ) : null}
          {active?.stop && !active.resume && !busy ? <StopBanner stop={active.stop} /> : null}
        </div>

        <form
          className="border-t border-[#82828c] bg-white p-3 rounded-b-2xl"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <div className="mb-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Who answers">
            {RECIPIENTS.map((r) => (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={recipient === r.id}
                onClick={() => setRecipient(r.id)}
                className={
                  "rounded-full px-3 py-1 text-xs font-semibold transition " +
                  (recipient === r.id ? "bg-accent text-white" : "border border-[#82828c] text-zinc-600 hover:text-foreground")
                }
              >
                {r.label}
              </button>
            ))}
          </div>
          <div className="mb-2 flex flex-wrap items-center gap-1.5" data-testid="rdd-debate-mode">
            <span id="rdd-debate-mode-label" className="mr-1 font-mono text-xs text-muted">
              Panel mode
            </span>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-labelledby="rdd-debate-mode-label">
              {DEBATE_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={debateMode === m.id}
                  title={m.flow + ": " + m.about}
                  disabled={busy}
                  onClick={() => setDebateMode(m.id)}
                  className={
                    "rounded-full px-3 py-1 text-xs font-semibold transition disabled:opacity-60 " +
                    (debateMode === m.id ? "bg-zinc-900 text-white" : "border border-border text-muted hover:text-foreground")
                  }
                >
                  {m.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-muted">{modeInfo.about}</span>
          </div>
          {showBuildHint ? (
            <button
              type="button"
              data-testid="rdd-build-hint"
              onClick={() => setDebateMode("build")}
              className="mb-2 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
            >
              Deliverable prompt detected — try Build mode?
            </button>
          ) : null}
          <label htmlFor="rdd-input" className="sr-only">
            Message
          </label>
          <textarea
            id="rdd-input"
            ref={inputRef}
            value={input}
            maxLength={RDD_CLIENT_LIMITS.maxInputChars}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(input);
              }
            }}
            rows={3}
            disabled={!hydrated}
            placeholder="Pitch an idea, paste a plan, or push back on the panel…"
            className="w-full resize-y rounded-xl border border-[#82828c] bg-surface px-3 py-2.5 text-[15px] text-foreground outline-none placeholder:text-zinc-600 focus:border-zinc-700 focus:ring-2 focus:ring-zinc-700/30 focus:bg-white"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-zinc-600">
              {input.length}/{RDD_CLIENT_LIMITS.maxInputChars}
            </span>
            <div className="flex flex-wrap gap-2">
              {busy ? (
                <button
                  type="button"
                  onClick={stop}
                  className="rounded-xl border border-red-600 bg-red-50 px-4 py-2 text-sm font-semibold text-red-800 transition hover:bg-red-100"
                >
                  Stop
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={fullDebate}
                    disabled={!hydrated || (!input.trim() && messages.length === 0)}
                    className="rounded-xl border border-[#82828c] px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-surface-raised disabled:cursor-not-allowed"
                  >
                    {input.trim() || messages.length === 0 ? DEBATE_BUTTON[debateMode] : "Another round"}
                  </button>
                  <button
                    type="submit"
                    disabled={!hydrated || !input.trim()}
                    className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-600"
                  >
                    Send
                  </button>
                </>
              )}
            </div>
          </div>
          {busy ? (
            <p className="mt-2 text-xs text-zinc-600" data-testid="rdd-stop-note">
              Stop ends the remaining turns in your browser. A reply that&apos;s already generating may still finish on
              the server and count toward usage.
            </p>
          ) : null}
        </form>
      </section>
    </div>
  );
}
