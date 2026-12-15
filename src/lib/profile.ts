import { siteConfig } from "@/lib/site";

/** Public profile facts (aligned with https://github.com/buhlaustin). */
/** Shown on blog posts and author cards. */
export const authorCard = {
  name: "Austin Buhl",
  shortBio:
    "Software engineer and founder in Knoxville, building Contlas, shared context and accountability for teams running multiple AI agents. Co-Founder & CEO of ClassQuip; browser toys and open source when I can't help myself.",
} as const;

export type Venture = {
  name: string;
  url: string;
  role: string;
  /** For resume timeline / long-form copy only—not hero intros. */
  founded: string;
};

export const ventures = {
  classQuip: {
    name: "ClassQuip",
    url: "https://www.classquip.com",
    role: "Co-Founder & CEO",
    founded: "September 2026",
  },
  novuxGames: {
    name: "Novux Games",
    url: "https://novux.dev",
    role: "Founder & Game Director",
    founded: "November 2026",
  },
  contlas: {
    name: "Contlas",
    url: "https://contlas.com",
    role: "Founder",
    founded: "",
  },
} satisfies Record<string, Venture>;

/** Novux’s flagship. Live in Early Access on Google Play. */
export const novuxFlagship = {
  name: "Dynasty: College Basketball",
  platform: "Android",
  status: "Early Access",
  pitch: "text-based sports management sim",
  storeUrl: "https://play.google.com/store/apps/details?id=com.dynasty.cbb",
} as const;

/** Founder roles in display order (current focus first). */
export const founderVentures: Venture[] = [
  ventures.contlas,
  ventures.classQuip,
];

/** Single-line summary for bylines, hero asides, and quick scanning. */
export const profileWorkLine =
  "Building Contlas · Co-Founder & CEO, ClassQuip";

export const profile = {
  role: "Software Engineer & Builder",
  ventures: founderVentures,
  workLine: profileWorkLine,
  /** Primary edtech company — prefer `ventures.classQuip` for links. */
  company: ventures.classQuip.name,
  companyUrl: ventures.classQuip.url,
  novuxUrl: ventures.novuxGames.url,
  previousEmployer: "Stride / K12",
  avatarUrl: "https://avatars.githubusercontent.com/u/287395945?v=4",
  linkedIn: "https://www.linkedin.com/in/austinbuhl20",
  email: "abuhl@classquip.com",
  /** Homepage hero only. */
  hero: {
    tagline: "Builder · Knoxville, TN · Vols on Saturdays",
    cardSubtitle: "Software Engineer & Founder · Knoxville, TN",
    headline: "I build the things I wish existed.",
    lead: "I'm Austin, a builder in Knoxville. Right now I'm building Contlas, one shared record of decisions and accountability for teams running multiple AI agents. I also run ClassQuip, which helps teachers run live online classes. Everything I'm building, breaking and learning ends up here.",
  } as const,
  /** About page header — longer than homepage hero. */
  about: {
    tagline: "Knoxville, TN · Remote US",
    headline: "Software Engineer, Founder & Independent AI Researcher",
    intro: [
      "I'm a software engineer and founder in Knoxville, Tennessee. I spent more than seven years in K–12 edtech at Stride/K12, in support and operations roles: 7 AM IT escalations, frozen mid-lesson tabs, streams that fail behind district firewalls. Then I started building software. That ground-level view still shapes how I work.",
      "Right now my focus is Contlas, one shared record of what was decided, who owns what, what each agent is allowed to settle on its own, and what happened, for teams running multiple AI agents. ClassQuip, the live virtual classroom I co-founded for K–12 districts, is still part of my work. Roast-Driven Development is my independent research on how AI agents can challenge each other's work. And my personal lab is where the browser games, simulations, and open-source experiments live. I build with AI agents throughout, and I decide what ships.",
    ],
  } as const,
} as const;

export type QuickFact = {
  label: string;
  value: string;
};

export const quickFacts: QuickFact[] = [
  { label: "Based in", value: "Knoxville, TN" },
  { label: "Born", value: "June 5, 1998" },
  {
    label: "Focus",
    value:
      "AI-assisted engineering, agent orchestration, edtech integrations, web, Android, real-time",
  },
  { label: "Contlas", value: "Current focus" },
  { label: "ClassQuip", value: ventures.classQuip.role },
];

export type OpenSourceHighlight = {
  name: string;
  href: string;
  blurb: string;
  languages: string[];
  /** Link to a page on this site when the project is hosted or documented here. */
  sitePath?: string;
};

/** Curated from public GitHub repos (excluding profile/dotfiles and this site’s repo). */
export const openSourceHighlights: OpenSourceHighlight[] = [
  {
    name: "hvit-engine",
    href: "https://github.com/buhlaustin/hvit-engine",
    sitePath: "/work/hvit-engine/",
    blurb:
      "Particle-mesh framework for relativistic stellar collisions near black holes—modeling compressible plasma hydrodynamics and HVIT kinetic signatures with Python, AMUSE, and CUDA.",
    languages: ["Python"],
  },
  {
    name: "House of Strategy (HOS)",
    href: "https://github.com/buhlaustin/HOS",
    sitePath: "/work/hos/",
    blurb:
      "Single-player text-based social strategy game inspired by reality competition shows—alliances, competitions, and evictions in the browser.",
    languages: ["JavaScript"],
  },
  {
    name: "Cursor Cloud to Paxel Converter",
    href: "https://github.com/buhlaustin/Cursor-Cloud-to-Paxel-Converter",
    sitePath: "/work/cursor-cloud-to-paxel-converter/",
    blurb:
      "Unofficial bridge that exports Cursor Cloud Agent transcripts, converts them to Paxel's format, and uploads them for founder reflection and session analysis.",
    languages: ["Python"],
  },
  {
    name: "AmericanPong",
    href: "https://github.com/buhlaustin/AmericanPong",
    blurb:
      "Patriotic paddle Pong as a web app—classic CPU vs. player, first to 7 wins.",
    languages: ["JavaScript"],
  },
  {
    name: "AmericanPongMobile",
    href: "https://github.com/buhlaustin/AmericanPongMobile",
    blurb:
      "Mobile Android build of American Pong with four game modes, power-ups, campaign levels, touch controls, and procedural audio.",
    languages: ["TypeScript"],
  },
];

export { siteConfig };
