import Link from "next/link";
import { Reveal } from "@/components/reveal";
import { RddAvatar } from "@/components/rdd/rdd-avatar";
import { RddChat } from "@/components/rdd/rdd-chat";
import { RDD_AGENTS, RDD_AGENT_ORDER } from "@/lib/rdd/agents";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Roast-Driven Development (RDD)",
  description:
    "Pitch an idea to Rex, Bob, and Han: an experimental Roast-Driven Development (RDD) chat where an AI roaster, builder, and judge argue it out. Free, no account.",
  path: "/rdd/",
});

// /rdd only: the RDD triad mark as this page's tab icon. Other pages keep the site favicon.
metadata.icons = { icon: [{ url: "/assets/rdd-logo.svg", type: "image/svg+xml" }] };

export default function RddPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-safe py-7 sm:py-12">
      <Reveal when="mount">
        <p className="font-mono text-xs font-semibold tracking-widest text-accent uppercase">
          Roast-Driven Development · Experimental
        </p>
        {/* Lockup: triad mark + RDD wordmark. Both SVGs carry internal whitespace, so each is
            cropped to its ink bounds with an overflow-hidden frame for tight, even spacing. */}
        <h1 className="mt-2 flex items-center gap-3 sm:gap-4">
          <span
            className="relative block h-12 shrink-0 overflow-hidden sm:h-[4.5rem]"
            style={{ aspectRatio: "1349 / 1168" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/rdd-logo.svg"
              alt=""
              aria-hidden="true"
              width={48}
              height={48}
              className="absolute max-w-none"
              style={{ width: "111.194%", height: "auto", left: "-5.560%", top: "-14.212%" }}
            />
          </span>
          <span
            className="relative block h-[3.75rem] shrink-0 overflow-hidden sm:h-[5.5rem]"
            style={{ aspectRatio: "1335 / 636" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/rdd-wordmark.svg"
              alt="Roast-Driven Development"
              width={126}
              height={60}
              className="absolute max-w-none"
              style={{ width: "112.360%", height: "auto", left: "-6.142%", top: "-20.755%" }}
            />
          </span>
        </h1>
        <p className="mt-1 font-display text-xl font-semibold text-zinc-600 sm:text-2xl">Your ideas. Under fire.</p>
      </Reveal>

      <Reveal when="mount" delayMs={80}>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-600">
          Your own Artificial Resources department. Pitch an idea, a plan, or a spec and three AI agents go at it: one
          tears it apart, one fights for what can actually ship, and one makes the call. Push back, clarify, or ask for
          another round. They&apos;re supposed to admit it when you prove them wrong.
        </p>
      </Reveal>

      <Reveal when="mount" delayMs={120}>
        <ul className="mt-6 grid gap-3 sm:grid-cols-3">
          {RDD_AGENT_ORDER.map((id) => {
            const a = RDD_AGENTS[id];
            return (
              <li key={id} className={"flex items-start gap-3 rounded-2xl border bg-white p-3 " + a.accentBorder}>
                <RddAvatar agent={id} size={40} />
                <div>
                  <p className="text-sm">
                    <span className={"font-display font-bold " + a.accentText}>{a.name}</span>{" "}
                    <span className="font-mono text-xs text-zinc-600">{a.role}</span>
                  </p>
                  <p className="mt-0.5 text-sm text-zinc-600">{a.tagline}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </Reveal>

      <Reveal when="mount" delayMs={160} className="mt-6">
        <RddChat />
      </Reveal>

      <section className="mt-8 grid gap-4 text-sm leading-relaxed text-zinc-600 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#82828c] bg-white p-4">
          <h2 className="font-display text-base font-bold text-foreground">This is an experiment</h2>
          <p className="mt-1">
            This is my experimental implementation of Roast-Driven Development (RDD), not a scientifically validated method. The
            agents can be wrong, and nothing here replaces real testing, code review, or professional advice. Read
            how the idea started in{" "}
            <Link href="/blog/roast-driven-development/" className="text-accent hover:underline">
              the original post
            </Link>{" "}
            and{" "}
            <Link href="/case-studies/roast-driven-development/" className="text-accent hover:underline">
              the case study
            </Link>
            .
          </p>
        </div>
        <div className="rounded-2xl border border-[#82828c] bg-white p-4">
          <h2 className="font-display text-base font-bold text-foreground">Privacy</h2>
          <p className="mt-1">
            I don&apos;t store your conversations on my server. Your chat history is saved only in this browser, and
            you can clear it anytime. To generate replies, your messages are sent to Buhl AI, so don&apos;t paste passwords, keys, or anything confidential. Stop halts the replies
            shown here, but a reply already being generated may still finish on the server.
          </p>
        </div>
      </section>
      <p className="mt-4 text-xs text-zinc-600">
        Unfiltered mode includes profanity. Switch to Clean / SFW for a version without it.
      </p>
    </main>
  );
}
