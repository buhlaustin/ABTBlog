/** Display majors on create screen and narrative flags for branching. */
export const MAJORS = [
  "Undeclared",
  "Creative Writing",
  "Mechanical Engineering",
  "Urban Studies",
  "Computer Science",
  "Psychology",
] as const;

export type MajorName = (typeof MAJORS)[number];

export const HOMETOWNS = ["Greyton", "Marlowe City", "Harberview", "Alder Falls"] as const;

const MAJOR_FLAVOR: Record<MajorName, string> = {
  Undeclared: "Every syllabus feels like a doorway you haven't tried yet.",
  "Creative Writing": "You collect overheard sentences like other people collect loyalty points.",
  "Mechanical Engineering": "You think in systems — even when the system is your own sleep schedule.",
  "Urban Studies": "You notice who a city is built for, and who has to walk farther.",
  "Computer Science": "You trust compilers more than horoscopes, but not by much.",
  Psychology: "You catch yourself analyzing the room while still standing in it.",
};

export function majorFlavor(major: string): string {
  return MAJOR_FLAVOR[major as MajorName] ?? MAJOR_FLAVOR.Undeclared;
}

export function majorFlags(major: string): string[] {
  const normalized = major.trim();
  const slug = normalized.toLowerCase().replace(/\s+/g, "_");
  return [`major_${slug}`];
}
