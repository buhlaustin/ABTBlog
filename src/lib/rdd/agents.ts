export type RddAgentId = "rex" | "bob" | "han";
export type RddRole = "user" | RddAgentId;

export type RddAgent = {
  id: RddAgentId;
  name: string;
  role: string;
  tagline: string;
  status: string;
  /** Tailwind classes for the accent (name text, bubble border, avatar ring). */
  accentText: string;
  accentBorder: string;
  accentBg: string;
};

export const RDD_AGENT_ORDER: RddAgentId[] = ["rex", "bob", "han"];

export const RDD_AGENTS: Record<RddAgentId, RddAgent> = {
  rex: {
    id: "rex",
    name: "Rex",
    role: "Roaster",
    tagline: "Sarcastic, evidence-obsessed, zero patience for fluff.",
    status: "Rex is sharpening the knives…",
    accentText: "text-red-700",
    accentBorder: "border-red-200",
    accentBg: "bg-red-50",
  },
  bob: {
    id: "bob",
    name: "Bob",
    role: "Builder",
    tagline: "Practical. Fights for what can actually ship.",
    status: "Bob is checking what's actually buildable…",
    accentText: "text-amber-700",
    accentBorder: "border-amber-200",
    accentBg: "bg-amber-50",
  },
  han: {
    id: "han",
    name: "Han",
    role: "Judge",
    tagline: "Composed, witty, and the final word.",
    status: "Han is weighing the evidence…",
    accentText: "text-indigo-700",
    accentBorder: "border-indigo-200",
    accentBg: "bg-indigo-50",
  },
};
