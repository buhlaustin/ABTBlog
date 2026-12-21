export type WorkKind = "hosted" | "external";
export type WorkStatus = "live" | "wip" | "archived";

export interface WorkItem {
  slug: string;
  title: string;
  /** Optional distinct <title> when the plain title duplicates another page. */
  seoTitle?: string;
  summary: string;
  kind: WorkKind;
  status: WorkStatus;
  tags: string[];
  featured?: boolean;
  repoUrl?: string;
  /** Static game entry under public/play/ (must not overlap /work/[slug] routes) */
  hostedEntry?: string;
}

export const workItems: WorkItem[] = [
  {
    slug: "eer",
    title: "Executive Email Roulette",
    seoTitle: "Executive Email Roulette: Play the Browser Game",
    summary:
      "Reigns-style corporate inbox triage: five urgent emails a day, two replies each. Balance stock, board, morale, and cash—or get ousted.",
    kind: "hosted",
    status: "live",
    tags: ["game", "javascript", "satire"],
    featured: true,
    hostedEntry: "/play/eer/index.html",
  },
  {
    slug: "ground-zero",
    title: "Ground Zero",
    summary:
      "Explore nuclear effect distances on a real map: pick a place, set yield and burst type, and compare blast, thermal, and fallout rings in Visual or Scientific mode.",
    kind: "hosted",
    status: "live",
    tags: ["react", "openlayers", "simulation", "education"],
    featured: true,
    hostedEntry: "/play/ground-zero/index.html",
  },
  {
    slug: "studio-empire",
    title: "Studio Empire",
    summary: "Run a movie studio, sign your cast and take films from the first draft to the worldwide box office.",
    kind: "hosted",
    status: "live",
    tags: ["game", "simulation"],
    featured: true,
    hostedEntry: "/play/studio-empire/game.html",
  },
  {
    slug: "internet-empire",
    title: "Internet Empire",
    summary:
      "Build the internet from a 1995 garage startup to the 2030 AI era. Monthly tycoon sim with era-evolving UI, rivals, research, and a Three.js office vignette.",
    kind: "hosted",
    status: "live",
    tags: ["game", "react", "simulation"],
    featured: true,
    hostedEntry: "/play/internet-empire/index.html",
  },
  {
    slug: "startup-sim",
    title: "Startup Simulator",
    summary:
      "Garage-to-IPO startup tycoon: revenue gates, fundraising, cap table, AI news and social feeds, and a chief-of-staff advisor. Career and Sandbox modes.",
    kind: "hosted",
    status: "live",
    tags: ["game", "javascript", "simulation"],
    featured: true,
    hostedEntry: "/play/startup-sim/index.html",
  },
  {
    slug: "white-house-2028",
    title: "2028: Win the White House",
    summary:
      "52-week presidential campaign sim: primaries, convention, and election night on a 538-vote map. Fictional candidates, action points, fundraising, and rival AI.",
    kind: "hosted",
    status: "live",
    tags: ["game", "javascript", "simulation"],
    featured: true,
    hostedEntry: "/play/white-house-2028/index.html",
  },
  {
    slug: "what-if",
    title: "What If?",
    summary:
      "Butterfly-effect life sim from freshman year at Marlowe University to age thirty — friendships, careers, detours, and roads not taken.",
    kind: "hosted",
    status: "live",
    tags: ["game", "react", "simulation", "narrative"],
    featured: true,
    hostedEntry: "/play/what-if/index.html",
  },
  {
    slug: "circuit-lap",
    title: "Circuit Lap",
    summary:
      "Arcade 3D lap racer on a sunny circuit: three laps, four karts, chase camera, and a saved best full-race time.",
    kind: "hosted",
    status: "live",
    tags: ["game", "react", "three.js"],
    featured: true,
    hostedEntry: "/play/circuit-lap/index.html",
  },
  {
    slug: "american-pong",
    title: "American Pong",
    summary:
      "Patriotic canvas Pong for America’s 250th — my first shipped game, now playable in the browser. First to 7 against the CPU.",
    kind: "hosted",
    status: "live",
    tags: ["game", "javascript", "arcade"],
    repoUrl: "https://github.com/buhlaustin/AmericanPong",
    hostedEntry: "/play/american-pong/index.html",
  },
  {
    slug: "greenhouse-tick",
    title: "Neighborhood Greenhouse",
    summary:
      "Twelve-week tutorial sim from the 2026 build-a-simulation blog — balance water, sun, nutrients, and mold to hit harvest.",
    kind: "hosted",
    status: "live",
    tags: ["game", "javascript", "simulation", "tutorial"],
    hostedEntry: "/play/greenhouse-tick/index.html",
  },
  {
    slug: "hos",
    title: "House of Strategy",
    summary:
      "Big Brother–style social strategy for 16 houseguests—HOH, Power of Veto, jury of 7, Final 3. Outwit, outplay, outlast.",
    kind: "hosted",
    status: "live",
    tags: ["game", "javascript"],
    featured: true,
    repoUrl: "https://github.com/buhlaustin/HOS",
    hostedEntry: "/play/hos/index.html",
  },
  {
    slug: "hvit-engine",
    title: "hvit-engine",
    summary:
      "Particle-mesh simulation framework for relativistic stellar collisions near black holes (HVIT research).",
    kind: "external",
    status: "live",
    tags: ["python", "science"],
    featured: true,
    repoUrl: "https://github.com/buhlaustin/hvit-engine",
  },
  {
    slug: "cursor-cloud-to-paxel-converter",
    title: "Cursor Cloud to Paxel Converter",
    summary: "Convert Cursor Cloud tools into Paxel-compatible definitions.",
    kind: "external",
    status: "live",
    tags: ["python", "devtools"],
    repoUrl: "https://github.com/buhlaustin/Cursor-Cloud-to-Paxel-Converter",
  },
];

export function getWorkItem(slug: string): WorkItem | undefined {
  return workItems.find((item) => item.slug === slug);
}

export function getAllWorkSlugs(): string[] {
  return workItems.map((item) => item.slug);
}
