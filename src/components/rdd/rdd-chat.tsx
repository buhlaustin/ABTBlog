"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { RddAvatar, UserAvatar } from "@/components/rdd/rdd-avatar";
import { RDD_AGENTS, RDD_AGENT_ORDER, type RddAgentId } from "@/lib/rdd/agents";
import { RDD_CLIENT_LIMITS, RddApiError, requestRddTurn } from "@/lib/rdd/api";
import { routeMessage, type RddRecipient } from "@/lib/rdd/routing";
import {
  clearAllConversations,
  loadActiveId,
  loadConversations,
  loadPrefs,
  newConversation,
  newId,
  saveActiveId,
  saveConversations,
  savePrefs,
  titleFrom,
  type RddConversation,
  type RddMessage,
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

const REQUEST_TIMEOUT_MS = 40_000;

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
  const [pending, setPending] = useState<RddAgentId | null>(null);
  const [queue, setQueue] = useState<RddAgentId[]>([]);
  const [error, setError] = useState<string | null>(null);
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
      setClean(loadPrefs().clean);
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
    if (hydrated) savePrefs({ clean });
  }, [clean, hydrated]);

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

  const send = useCallback(
    async (rawText: string, forced?: RddRecipient) => {
      const text = rawText.trim().slice(0, RDD_CLIENT_LIMITS.maxInputChars);
      if (!text || busy || !active) return;
      setError(null);
      const convoId = active.id;
      const route = routeMessage(text, forced ?? recipient, active.messages);
      const userMsg: RddMessage = { id: newId(), role: "user", content: text, ts: Date.now() };
      let thread: RddMessage[] = [...active.messages, userMsg];
      updateConversation(convoId, (c) => ({
        ...c,
        title: c.messages.length === 0 ? titleFrom(text) : c.title,
        updatedAt: Date.now(),
        messages: thread,
      }));
      setActiveId(convoId);
      setInput("");
      stoppedRef.current = false;

      for (let i = 0; i < route.agents.length; i += 1) {
        const agent = route.agents[i];
        if (stoppedRef.current) break;
        setPending(agent);
        setQueue(route.agents.slice(i + 1));
        const controller = new AbortController();
        abortRef.current = controller;
        let timedOut = false;
        const timer = window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, REQUEST_TIMEOUT_MS);
        try {
          const reply = await requestRddTurn(
            { agent, clean, mode: route.mode, sequence: route.agents, messages: thread },
            controller.signal,
          );
          const agentMsg: RddMessage = { id: newId(), role: agent, content: reply, ts: Date.now() };
          thread = [...thread, agentMsg];
          updateConversation(convoId, (c) => ({ ...c, updatedAt: Date.now(), messages: thread }));
        } catch (err) {
          if (controller.signal.aborted && !timedOut) {
            stoppedRef.current = true;
            break;
          }
          setError(
            timedOut
              ? RDD_AGENTS[agent].name + " took too long to answer. Try again."
              : err instanceof RddApiError
                ? err.message
                : "Couldn't reach the panel. Check your connection and try again.",
          );
          break;
        } finally {
          window.clearTimeout(timer);
          if (abortRef.current === controller) abortRef.current = null;
        }
      }
      setPending(null);
      setQueue([]);
      inputRef.current?.focus();
    },
    [active, busy, clean, recipient, updateConversation],
  );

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

  const saved = conversations.filter((c) => c.messages.length > 0).sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="order-2 rounded-2xl border border-[#82828c] bg-white p-3 lg:order-1 lg:self-start">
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
                    {input.trim() || messages.length === 0 ? "Full Debate (Rex → Bob → Han)" : "Another round"}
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
