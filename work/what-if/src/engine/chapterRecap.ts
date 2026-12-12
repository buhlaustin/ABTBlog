import type { LifeChapter } from "./chapters";
import type { GameState } from "./types";
import { formatMoney } from "@/lib/format";

export function journalForChapter(state: GameState, chapter: LifeChapter) {
  return state.journal.filter(
    (e) => e.monthIndex >= chapter.monthMin && e.monthIndex <= chapter.monthMax
  );
}

export function chapterRecapBullets(state: GameState, chapter: LifeChapter): string[] {
  const entries = journalForChapter(state, chapter);
  const bullets: string[] = [];
  if (entries.length) {
    bullets.push(
      entries.length === 1
        ? "One moment you bothered to write down."
        : `${entries.length} journal beats you chose to remember.`
    );
    const last = entries[entries.length - 1];
    bullets.push(`Latest fork: ${last.summary}`);
  } else {
    bullets.push("You moved through this era quietly — the sim still counted the months.");
  }
  bullets.push(`Savings now ${formatMoney(state.stats.money)}`);
  const statPairs: [string, number][] = [
    ["career", state.stats.career],
    ["education", state.stats.education],
    ["social", state.stats.social],
    ["wellbeing", state.stats.wellbeing],
    ["growth", state.stats.growth],
  ];
  const topStat = statPairs.sort((a, b) => b[1] - a[1])[0]!;
  bullets.push(`Strongest footing: ${topStat[0]} at ${topStat[1]}`);
  return bullets;
}