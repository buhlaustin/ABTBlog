export interface LifeChapter {
  id: string;
  label: string;
  tagline: string;
  monthMin: number;
  monthMax: number;
}

export const LIFE_CHAPTERS: LifeChapter[] = [
  {
    id: "college",
    label: "College",
    tagline: "Marlowe University",
    monthMin: 0,
    monthMax: 47,
  },
  {
    id: "launch",
    label: "Launch",
    tagline: "First years out",
    monthMin: 48,
    monthMax: 83,
  },
  {
    id: "building",
    label: "Building",
    tagline: "Mid-twenties momentum",
    monthMin: 84,
    monthMax: 119,
  },
  {
    id: "approaching_thirty",
    label: "Approaching thirty",
    tagline: "Who you are becoming",
    monthMin: 120,
    monthMax: 999,
  },
];

export function chapterAt(monthIndex: number): LifeChapter {
  return (
    LIFE_CHAPTERS.find(
      (c) => monthIndex >= c.monthMin && monthIndex <= c.monthMax
    ) ?? LIFE_CHAPTERS[LIFE_CHAPTERS.length - 1]
  );
}