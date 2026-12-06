export function personalizeNarrative(text: string, characterName: string): string {
  const first = characterName.trim().split(/\s+/)[0] || "You";
  return text
    .replace(/\bYou\b/g, first)
    .replace(/\byou\b/g, (m, offset, full) => {
      const before = full[offset - 1];
      if (before === '"' || before === "'") return m;
      return first === "You" ? m : first.toLowerCase();
    });
}