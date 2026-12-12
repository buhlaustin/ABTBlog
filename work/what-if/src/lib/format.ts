import type { StatDelta, Stats } from "@/engine/types";

export function formatMoney(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
}

export function statLabel(key: keyof Stats): string {
  const labels: Record<keyof Stats, string> = {
    money: "Savings",
    education: "Education",
    career: "Career",
    wellbeing: "Wellbeing",
    social: "Social",
    growth: "Growth",
  };
  return labels[key];
}

const HINT_KEYS: (keyof Omit<StatDelta, never>)[] = [
  "education",
  "career",
  "wellbeing",
  "social",
  "growth",
];

export function choiceEffectHint(effects?: StatDelta): string | null {
  if (!effects) return null;
  const parts: string[] = [];
  if (effects.money !== undefined && effects.money !== 0) {
    parts.push(effects.money > 0 ? `+${formatMoney(effects.money)}` : formatMoney(effects.money));
  }
  for (const key of HINT_KEYS) {
    const v = effects[key];
    if (v === undefined || v === 0) continue;
    parts.push(`${v > 0 ? "+" : ""}${v} ${statLabel(key).toLowerCase()}`);
  }
  if (!parts.length) return null;
  return parts.slice(0, 3).join(" · ");
}

export function journalToPlainText(
  characterName: string,
  journal: { dateLabel: string; summary: string }[]
): string {
  const lines = [
    `What If? — ${characterName}`,
    "Timeline journal (fictional sim)",
    "",
    ...journal.map((e) => `${e.dateLabel}: ${e.summary}`),
  ];
  return lines.join("\n");
}

export function downloadJournalFile(
  characterName: string,
  journal: { dateLabel: string; summary: string }[]
): void {
  const text = journalToPlainText(characterName, journal);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safe = characterName.replace(/[^\w-]+/g, "_").slice(0, 24) || "life";
  a.href = url;
  a.download = `what-if-journal-${safe}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}