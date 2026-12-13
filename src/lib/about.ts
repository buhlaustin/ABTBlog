/**
 * Content for the /about/ page: research, engineering philosophy, ventures.
 * Biography, employment history, and the Experience timeline stay in
 * `profile.ts` and `resume.ts`.
 */

export const aboutRoutes = {
  rdd: "/rdd/",
  rddPost: "/blog/roast-driven-development/",
  rddCaseStudy: "/case-studies/roast-driven-development/",
  classQuipCaseStudy: "/case-studies/classquip/",
  novuxPost: "/blog/launching-novux-games/",
  work: "/work/",
  services: "/services/",
} as const;

/** Blog posts that explain how I build with AI agents (all published under /blog/). */
export const philosophyReading = [
  {
    href: "/blog/2-36-billion-tokens-zero-lines-of-code/",
    label: "2.36 Billion Tokens, Zero Lines of Code",
  },
  {
    href: "/blog/artificial-resources-management/",
    label: "Artificial Resources Management: HR, for AI",
  },
  {
    href: "/blog/capability-isnt-authority/",
    label: "Capability Isn't Authority",
  },
  {
    href: "/blog/before-the-agent-writes-code/",
    label: "Before the Agent Writes Code, Decide What You'll Test",
  },
] as const;

/**
 * My four shipping rules, verbatim from the published post
 * content/blog/roast-driven-development.md (`## What I'm changing`, published 2026-12-06).
 */
export const shippingRules = [
  "If a fix changes how a game ends or what a player reads, Grokline has to run it and see it working before it merges. If it can't, it waits for me. A pull request description saying \"fixed\" doesn't count. Grokline still checks the live site after it goes up, too.",
  "Tests that pass or fail on random luck get fixed so they behave the same every time, or get swapped for a test that actually checks something real.",
  "\"Waiting on checks\" only counts if there are checks. If there aren't, the pull request should just say so.",
  "When pull requests are stacked on top of each other, read them as a stack. The parent branch is not the child branch.",
] as const;

export const shippingRulesSource = {
  path: "/blog/roast-driven-development/",
  title: "Roast-Driven Development",
  published: "2026-12-06",
  publishedLabel: "December 6, 2026",
} as const;

export const rddAgentBlurbs = {
  rex: "Roasts the idea with evidence, not insults: finds the weak assumptions, missing numbers, and risks.",
  bob: "Defends what can actually be built and shipped, and turns the objections that hold up into a workable plan.",
  han: "Weighs the argument, says what survived, and makes the call.",
} as const;
