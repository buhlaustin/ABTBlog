import type { GameState } from "./types";

export type EndingId =
  | "career_arc"
  | "found_family"
  | "creative_path"
  | "quiet_acceptance"
  | "balanced_life";

export const ENDING_LABELS: Record<EndingId, string> = {
  career_arc: "Built Something Lasting",
  found_family: "Chosen Family",
  creative_path: "The Work You Needed to Make",
  quiet_acceptance: "Peace with the Detours",
  balanced_life: "A Life in Full",
};

export function pickEnding(state: GameState): EndingId {
  const { stats, flags, npcs } = state;
  const closeFriends = Object.values(npcs).filter((n) =>
    ["friend", "close"].includes(n.status)
  ).length;

  if (flags.includes("creative_masterwork") && stats.growth >= 55) {
    return "creative_path";
  }
  if (stats.career >= 70 && flags.includes("career_committed")) {
    return "career_arc";
  }
  if (closeFriends >= 3 && stats.social >= 60) {
    return "found_family";
  }
  if (flags.includes("accepted_misses") || stats.wellbeing >= 72) {
    return "quiet_acceptance";
  }
  return "balanced_life";
}

export function endingTeaser(id: EndingId): string {
  switch (id) {
    case "career_arc":
      return "Your work opened doors you did not imagine at eighteen — including some you chose not to walk through.";
    case "found_family":
      return "The people who stayed became home. Romance was never the only shape love took.";
    case "creative_path":
      return "You protected time for the project that mattered, even when the world called it impractical.";
    case "quiet_acceptance":
      return "You made peace with the invitations you declined and the versions of you that only lived in passing thoughts.";
    default:
      return "No single choice defined you — but many small ones added up to someone you recognize.";
  }
}