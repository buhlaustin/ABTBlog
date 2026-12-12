import type { GameState } from "./types";

export type EndingId =
  | "the_one_who_stayed"
  | "career_arc"
  | "found_family"
  | "creative_path"
  | "quiet_acceptance"
  | "balanced_life";

export const ENDING_LABELS: Record<EndingId, string> = {
  the_one_who_stayed: "The One Who Stayed",
  career_arc: "Built Something Lasting",
  found_family: "Chosen Family",
  creative_path: "The Work You Needed to Make",
  quiet_acceptance: "Peace with the Detours",
  balanced_life: "A Life in Full",
};

/**
 * Every beat of the Jordan arc the player has to choose, in order:
 * opening up on the roof, saying yes at the coffee shop, keeping the
 * long-distance year alive, and signing the lease without hedging.
 */
export const ROMANCE_ARC_FLAGS = [
  "jordan_vulnerable",
  "jordan_romance",
  "jordan_followthrough",
  "jordan_committed",
] as const;

/** Any of these means the relationship was hedged, abandoned, or never romantic. */
export const ROMANCE_BREAK_FLAGS = [
  "jordan_platonic",
  "jordan_rejected",
  "jordan_blocked",
  "jordan_resentment",
  "jordan_drifted",
  "jordan_hedged",
  "jordan_parted",
] as const;

export const ROMANCE_MIN_CLOSENESS = 75;
export const ROMANCE_MIN_TRUST = 55;

/** Real missed opportunities that make "Peace with the Detours" mean something. */
const MISSED_OPPORTUNITY_FLAGS = [
  "showcase_missed",
  "startup_declined",
  "grad_declined",
  "promotion_declined",
  "job_picky",
  "jordan_rejected",
  "jordan_parted",
  "drew_closed",
] as const;

/** Sustained creative investment beyond a single showcase night. */
const CREATIVE_INVESTMENT_FLAGS = [
  "writing_retreat",
  "riley_demo",
  "teaching",
  "creative_priority",
  "project_polished",
  "hackathon_lead",
] as const;

export const CAREER_ENDING_MIN = 70;

export function hasEarnedRomance(state: GameState): boolean {
  const { flags, npcs } = state;
  const jordan = npcs.jordan;
  if (!jordan) return false;
  if (["blocked", "strained", "distant"].includes(jordan.status)) return false;
  if (!ROMANCE_ARC_FLAGS.every((f) => flags.includes(f))) return false;
  if (ROMANCE_BREAK_FLAGS.some((f) => flags.includes(f))) return false;
  return jordan.closeness >= ROMANCE_MIN_CLOSENESS && jordan.trust >= ROMANCE_MIN_TRUST;
}

export function hasCareerSuccess(state: GameState): boolean {
  return (
    state.stats.career >= CAREER_ENDING_MIN && state.flags.includes("career_committed")
  );
}

export function pickEnding(state: GameState): EndingId {
  const { stats, flags, npcs } = state;
  const closeFriends = Object.values(npcs).filter((n) =>
    ["friend", "close"].includes(n.status)
  ).length;

  // Checked first: it is the hardest to earn, and its epilogue also celebrates
  // career and creative success, so it never forces the player to pick one.
  if (hasEarnedRomance(state)) {
    return "the_one_who_stayed";
  }
  if (
    flags.includes("creative_masterwork") &&
    stats.growth >= 55 &&
    CREATIVE_INVESTMENT_FLAGS.some((f) => flags.includes(f))
  ) {
    return "creative_path";
  }
  if (hasCareerSuccess(state)) {
    return "career_arc";
  }
  if (closeFriends >= 3 && stats.social >= 60) {
    return "found_family";
  }
  const hadRealMiss = MISSED_OPPORTUNITY_FLAGS.some((f) => flags.includes(f));
  if ((flags.includes("accepted_misses") && hadRealMiss) || stats.wellbeing >= 72) {
    return "quiet_acceptance";
  }
  return "balanced_life";
}

export function endingTeaser(id: EndingId, state?: GameState): string {
  switch (id) {
    case "the_one_who_stayed":
      return state && hasCareerSuccess(state)
        ? "A decade of choosing each other on ordinary days — and a career you built without making love the price."
        : "Not a movie scene. A decade of choosing each other on ordinary days, especially the inconvenient ones.";
    case "career_arc":
      return "Your work opened doors you did not imagine at eighteen — including some you chose not to walk through.";
    case "found_family":
      return "The people who stayed became home, and they keep showing up.";
    case "creative_path":
      return "You protected time for the project that mattered, even when the world called it impractical.";
    case "quiet_acceptance":
      return "You made peace with the invitations you declined and the versions of you that only lived in passing thoughts.";
    default:
      return "No single choice defined you — but many small ones added up to someone you recognize.";
  }
}
