import Image from "next/image";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { RddAvatar } from "@/components/rdd/rdd-avatar";
import { ResumeTimeline } from "@/components/resume-timeline";
import {
  openSourceHighlights,
  profile,
  quickFacts,
  siteConfig,
  novuxFlagship,
  ventures,
} from "@/lib/profile";
import { BookCallButton } from "@/components/book-call-button";
import {
  EARLIER_COMMUNITY_GROUP_NAME,
  focusAreas,
  resumeGroups,
} from "@/lib/resume";
import {
  aboutRoutes,
  philosophyReading,
  rddAgentBlurbs,
  shippingRules,
  shippingRulesSource,
} from "@/lib/about";
import { RDD_AGENTS, RDD_AGENT_ORDER } from "@/lib/rdd/agents";
import { workItems } from "@/lib/work-registry";
import { Reveal } from "@/components/reveal";
import { WorkCard } from "@/components/work-card";
import { aboutPageJsonLd, aboutPageSeo, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: aboutPageSeo.title,
  description: aboutPageSeo.description,
  path: "/about/",
  absoluteTitle: true,
});

const textLink =
  "font-semibold text-accent underline-offset-2 hover:underline";

function AboutSection({
  id,
  title,
  children,
  className,
  centered,
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
  className?: string;
  centered?: boolean;
}) {
  return (
    <Reveal
      className={`mt-12 border-t border-border pt-10 first:mt-0 first:border-t-0 first:pt-0 ${className ?? ""}`}
    >
      <section id={id} className="scroll-mt-24" aria-labelledby={id ? `${id}-heading` : undefined}>
        <h2
          id={id ? `${id}-heading` : undefined}
          className={`font-display text-xl font-bold tracking-tight text-foreground ${centered ? "text-center" : ""}`}
        >
          {title}
        </h2>
        <div
          className={`mt-4 space-y-4 text-base leading-relaxed text-muted ${centered ? "mx-auto text-center" : ""}`}
        >
          {children}
        </div>
      </section>
    </Reveal>
  );
}

function VentureCard({
  label,
  name,
  badge,
  primary,
  children,
}: {
  label: string;
  name: string;
  badge: string;
  primary?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li
      className={`lift-card flex flex-col rounded-2xl border p-5 ${
        primary
          ? "border-blue-200 bg-accent-soft"
          : "border-border bg-surface"
      }`}
    >
      <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-600">
        {label}
      </p>
      <h3 className="font-display mt-1 text-lg font-bold tracking-tight text-foreground">
        {name}
      </h3>
      <p className="mt-1">
        <span
          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
            primary
              ? "bg-white text-blue-800 ring-blue-200"
              : "bg-white text-zinc-700 ring-zinc-200"
          }`}
        >
          {badge}
        </span>
      </p>
      <div
        className={`mt-3 flex-1 space-y-3 text-sm leading-relaxed ${primary ? "text-zinc-600" : "text-muted"}`}
      >
        {children}
      </div>
    </li>
  );
}

export default function AboutPage() {
  const featuredWork = workItems.filter((item) => item.featured);
  const primaryResumeGroups = resumeGroups.filter(
    (group) => group.name !== EARLIER_COMMUNITY_GROUP_NAME,
  );
  const earlierCommunityGroup = resumeGroups.find(
    (group) => group.name === EARLIER_COMMUNITY_GROUP_NAME,
  );

  return (
    <>
      <JsonLd data={aboutPageJsonLd()} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-safe py-7 sm:py-16">
        <Reveal when="mount">
          <header className="flex flex-col gap-6 sm:flex-row sm:items-start sm:gap-8">
            <Image
              src={profile.avatarUrl}
              alt={`${siteConfig.name} headshot`}
              width={112}
              height={112}
              className="h-28 w-28 shrink-0 rounded-2xl border border-border bg-surface object-cover shadow-sm"
              priority
            />
            <div className="min-w-0">
              <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                {siteConfig.name}
              </h1>
              <p className="mt-2 font-mono text-sm text-muted">
                {profile.about.tagline}
              </p>
              <p className="mt-4 text-lg font-semibold leading-snug text-foreground">
                {profile.about.headline}
              </p>
              {profile.about.intro.map((paragraph) => (
                <p
                  key={paragraph.slice(0, 24)}
                  className="mt-4 text-base leading-relaxed text-muted"
                >
                  {paragraph}
                </p>
              ))}
              <p className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                <a
                  href={siteConfig.github}
                  className={textLink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub @{siteConfig.githubUsername}
                </a>
                <a
                  href={profile.linkedIn}
                  className={textLink}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  LinkedIn
                </a>
                <a href={`mailto:${profile.email}`} className={textLink}>
                  Email
                </a>
              </p>
            </div>
          </header>
        </Reveal>

        <div className="mt-14">
          <AboutSection id="ventures" title="Current ventures & projects">
            <p>
              Four separate tracks, each with its own purpose. ClassQuip is my
              primary commercial venture.
            </p>
            <ul className="mt-2 grid list-none gap-4 pl-0 sm:grid-cols-2">
              <VentureCard
                label="Education technology"
                name="ClassQuip"
                badge="Primary commercial venture"
                primary
              >
                <p>
                  A live virtual classroom for K–12 districts: a custom engine
                  built from scratch with low-latency WebRTC on AWS, educator
                  workflows, and LTI 1.3 and OneRoster interoperability.
                </p>
                <p>
                  <a
                    href={ventures.classQuip.url}
                    className={textLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    classquip.com
                  </a>
                  {" · "}
                  <Link href={aboutRoutes.classQuipCaseStudy} className={textLink}>
                    Case study
                  </Link>
                </p>
              </VentureCard>
              <VentureCard
                label="Commercial game development"
                name="Novux Games"
                badge="Commercial studio"
              >
                <p>
                  {novuxFlagship.name} is live in Early Access on Google Play: a{" "}
                  {novuxFlagship.pitch} for {novuxFlagship.platform}.
                </p>
                <p>
                  <a
                    href={novuxFlagship.storeUrl}
                    className={textLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Google Play
                  </a>
                  {" · "}
                  <Link href={aboutRoutes.novuxPost} className={textLink}>
                    Launch post
                  </Link>
                </p>
              </VentureCard>
              <VentureCard
                label="Independent AI research"
                name="Roast-Driven Development"
                badge="Research project, not a company"
              >
                <p>
                  Research on adversarial multi-agent collaboration. It is not
                  a third startup competing with ClassQuip or Novux for roadmap
                  or revenue.
                </p>
                <p>
                  <a href="#rdd" className={textLink}>
                    Read the research overview
                  </a>
                  {" · "}
                  <Link href={aboutRoutes.rdd} className={textLink}>
                    Try the demo
                  </Link>
                </p>
              </VentureCard>
              <VentureCard
                label="Experimental software"
                name="Personal Lab"
                badge="Games, simulations, open source"
              >
                <p>
                  Browser games, simulations, and open-source builds made for
                  curiosity, separate from studio releases and client work.
                </p>
                <p>
                  <a href="#personal-lab" className={textLink}>
                    See the projects
                  </a>
                  {" · "}
                  <Link href={aboutRoutes.work} className={textLink}>
                    Playable work
                  </Link>
                </p>
              </VentureCard>
            </ul>
            <p className="text-sm">
              I also take on edtech integration and engineering consulting
              through{" "}
              <Link href={aboutRoutes.services} className={textLink}>
                Services
              </Link>
              .
            </p>
          </AboutSection>

          <AboutSection id="rdd" title="Roast-Driven Development (RDD)">
            <p>
              Roast-Driven Development is an independent research initiative on
              adversarial multi-agent collaboration: what happens when AI agents
              with different jobs look at the same evidence and are explicitly
              allowed to challenge each other before anything ships.
            </p>
            <p>
              It began by accident on December 5, 2026, when I asked my
              operations agent to roast my coding agent. They pulled real bugs,
              a flaky test, and unreviewed merges out of our repo history
              instead of trading insults, and I turned what they found into the
              shipping rules below.
            </p>
            <p>
              The interactive demo puts three agents on your idea, plan, or
              spec:
            </p>
            <ul className="grid list-none gap-3 pl-0 sm:grid-cols-3">
              {RDD_AGENT_ORDER.map((id) => {
                const agent = RDD_AGENTS[id];
                return (
                  <li
                    key={id}
                    className={`rounded-2xl border bg-white p-4 ${agent.accentBorder}`}
                  >
                    <div className="flex items-center gap-3">
                      <RddAvatar agent={id} size={36} />
                      <p className="text-sm">
                        <span
                          className={`font-display font-bold ${agent.accentText}`}
                        >
                          {agent.name}
                        </span>{" "}
                        <span className="font-mono text-xs text-muted">
                          {agent.role}
                        </span>
                      </p>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-muted">
                      {rddAgentBlurbs[id]}
                    </p>
                  </li>
                );
              })}
            </ul>
            <p>
              <strong className="font-semibold text-foreground">
                Where the research stands.
              </strong>{" "}
              Benchmark 001 is ongoing research. It is still being designed and
              reviewed, and I have not published results. I am not claiming that
              RDD is better than a single agent, a human reviewer, or any other
              approach. Today it is an experiment, not a validated methodology.
            </p>
            <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link href={aboutRoutes.rdd} className={textLink}>
                Try the interactive demo →
              </Link>
              <Link href={aboutRoutes.rddPost} className={textLink}>
                The original post →
              </Link>
              <Link href={aboutRoutes.rddCaseStudy} className={textLink}>
                Case study →
              </Link>
              <Link href="/blog/artificial-resources-management/" className={textLink}>
                Managing agents like staff →
              </Link>
            </p>
          </AboutSection>

          <AboutSection id="philosophy" title="How I build with AI">
            <p>
              I use AI agents heavily, and I keep the responsibility. These are
              the principles behind how I work.
            </p>
            <ul className="grid list-none gap-4 pl-0 sm:grid-cols-2">
              {[
                {
                  title: "Humans own the decisions",
                  body: "Product direction, architecture, and what ships are mine. An agent can hold a task; a person answers for it.",
                },
                {
                  title: "Agents multiply and review",
                  body: "Agents implement, review, check deploys, and report back. They make the work faster, and faster is not the same as verified.",
                },
                {
                  title: "Structured adversarial collaboration",
                  body: "Agents with different jobs challenge each other's assumptions on shared evidence, so weaknesses surface before release rather than after.",
                },
                {
                  title: "Centralized orchestration, human oversight",
                  body: "One operations agent keeps the picture of what is in flight, stuck, or undecided, and reports to me. Access follows responsibility, with budgets and merge limits.",
                },
              ].map((item) => (
                <li
                  key={item.title}
                  className="lift-card rounded-xl border border-border bg-surface p-4"
                >
                  <h3 className="font-display text-base font-bold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed">{item.body}</p>
                </li>
              ))}
            </ul>
            <p className="text-sm">
              More on how this works in practice:{" "}
              {philosophyReading.map((post, index) => (
                <span key={post.href}>
                  {index > 0 ? (index === philosophyReading.length - 1 ? ", and " : ", ") : ""}
                  <Link href={post.href} className={textLink}>
                    {post.label}
                  </Link>
                </span>
              ))}
              .
            </p>

            <div
              id="shipping-rules"
              className="scroll-mt-24 rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6"
            >
              <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                My four shipping rules
              </h3>
              <p className="mt-2 text-sm leading-relaxed">
                I published these in{" "}
                <Link href={shippingRulesSource.path} className={textLink}>
                  {shippingRulesSource.title}
                </Link>{" "}
                on {shippingRulesSource.publishedLabel}. Grokline is the AI
                agent that merges changes and checks deploys for this site. The
                rules sit on top of a simple default: typos, small layout
                tweaks, and bugs that don&apos;t change how a game ends or what
                a player reads still merge fast.
              </p>
              <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-foreground marker:font-semibold marker:text-muted">
                {shippingRules.map((rule) => (
                  <li key={rule.slice(0, 24)}>{rule}</li>
                ))}
              </ol>
              <p className="mt-4 text-sm leading-relaxed">
                These are rules for now, not automated checks in the pipeline.
                Turning them into gates is next.
              </p>
            </div>
          </AboutSection>

          <AboutSection title="Quick facts" centered>
            <dl className="mx-auto grid max-w-2xl gap-3 sm:grid-cols-2">
              {quickFacts.map((fact) => (
                <div
                  key={fact.label}
                  className="lift-card rounded-lg border border-border bg-surface px-4 py-3 text-center"
                >
                  <dt className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                    {fact.label}
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-foreground">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          </AboutSection>

          <AboutSection id="experience" title="Experience">
            <div className="text-foreground">
              <ResumeTimeline groups={primaryResumeGroups} />
              {earlierCommunityGroup ? (
                <details className="group mt-10 rounded-xl border border-border bg-surface open:bg-white open:shadow-sm">
                  <summary className="font-display cursor-pointer list-none rounded-xl px-5 py-4 text-lg font-bold tracking-tight text-foreground marker:content-none [&::-webkit-details-marker]:hidden">
                    <span className="flex items-center justify-between gap-2">
                      Earlier and community
                      <span
                        className="text-sm font-normal text-muted transition group-open:rotate-180"
                        aria-hidden
                      >
                        ↓
                      </span>
                    </span>
                  </summary>
                  <div className="border-t border-border px-5 pb-5 pt-2">
                    <ResumeTimeline
                      groups={[earlierCommunityGroup]}
                      hideGroupHeadings
                    />
                  </div>
                </details>
              ) : null}
            </div>
          </AboutSection>

          <AboutSection title="Focus areas">
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[280px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface">
                    <th className="px-4 py-3 font-semibold text-foreground">
                      Area
                    </th>
                    <th className="px-4 py-3 font-semibold text-foreground">
                      What I care about
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {focusAreas.map((row) => (
                    <tr
                      key={row.area}
                      className="border-b border-border last:border-b-0"
                    >
                      <td className="px-4 py-3 align-top font-medium text-foreground">
                        {row.area}
                      </td>
                      <td className="px-4 py-3 text-muted">{row.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AboutSection>

          <AboutSection id="personal-lab" title="Personal Lab: side projects & open source">
            <p>
              Browser games and simulators on this site are personal projects.
              Commercial game work runs through{" "}
              <a
                href={ventures.novuxGames.url}
                className={textLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                Novux Games
              </a>
              . I also ship devtools on GitHub when an idea won&apos;t leave me
              alone.
            </p>
            <ul className="list-none space-y-6 pl-0">
              {openSourceHighlights.map((project) => (
                <li
                  key={project.href}
                  className="rounded-xl border border-border bg-surface p-5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <a
                      href={project.href}
                      className="font-display text-lg font-bold text-foreground underline-offset-2 hover:text-accent hover:underline"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {project.name}
                    </a>
                    <span className="font-mono text-[11px] text-muted">
                      {project.languages.join(" · ")}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed">{project.blurb}</p>
                  {project.sitePath ? (
                    <p className="mt-3 text-sm">
                      <Link
                        href={project.sitePath}
                        className="font-semibold text-accent hover:text-blue-700"
                      >
                        On this site →
                      </Link>
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </AboutSection>

          <AboutSection title="Playable & documented here">
            <div className="grid gap-6 sm:grid-cols-2 [&>*]:text-foreground">
              {featuredWork.map((item) => (
                <WorkCard key={item.slug} item={item} />
              ))}
            </div>
            <p className="mt-6">
              <Link
                href="/work/"
                className="font-semibold text-accent hover:text-blue-700"
              >
                All projects →
              </Link>
            </p>
          </AboutSection>

          <AboutSection title="Contact">
            <div className="not-prose mb-4">
              <BookCallButton />
            </div>
            <p>
              <a href={`mailto:${profile.email}`} className="font-medium text-accent underline-offset-2 hover:underline">
                {profile.email}
              </a>
              {" · "}
              <a
                href={profile.linkedIn}
                className="font-medium text-accent underline-offset-2 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                LinkedIn
              </a>
              {" · "}
              <a
                href={siteConfig.github}
                className="font-medium text-accent underline-offset-2 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub
              </a>
              {" · "}
              <a
                href={ventures.classQuip.url}
                className="font-medium text-accent underline-offset-2 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                ClassQuip
              </a>
              {" · "}
              <a
                href={ventures.novuxGames.url}
                className="font-medium text-accent underline-offset-2 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                Novux Games
              </a>
            </p>
          </AboutSection>
        </div>
      </main>
    </>
  );
}
