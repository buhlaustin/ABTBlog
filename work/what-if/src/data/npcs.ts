import type { NpcDefinition, PlayerGender } from "@/engine/types";

export const NPC_DEFINITIONS: NpcDefinition[] = [
  {
    id: "maya",
    name: "Nadia Brennan",
    nameByGender: { male: "Nate Brennan", female: "Nadia Brennan" },
    pronounsByGender: { male: "he/him", female: "she/her" },
    role: "Roommate",
    blurb: "Organized, dry humor, texts you memes at 2 a.m. during finals.",
  },
  {
    id: "jordan",
    name: "Jordan Blake",
    pronounsByGender: { male: "she/her", female: "he/him" },
    role: "Classmate",
    blurb: "Asks questions that derail lectures in the best way. Always has a spare charger.",
  },
  {
    id: "ellis",
    name: "Prof. Ellis",
    role: "Writing instructor",
    blurb: "Pushes you to rewrite the third paragraph. Believes clarity is kindness.",
  },
  {
    id: "sam",
    name: "Sam Ortiz",
    role: "Campus acquaintance",
    blurb: "Knows every house playlist. Terrible at returning borrowed hoodies.",
  },
  {
    id: "riley",
    name: "Kit Halloran",
    role: "Robotics club",
    blurb: "Builds small helpful machines and big ambitious ones.",
  },
  {
    id: "casey",
    name: "Theo Castellano",
    role: "Co-op organizer",
    blurb: "Spreadsheets, spare inner tubes, and backup plans for the backup plans.",
  },
  {
    id: "alex",
    name: "Dana Whitfield",
    role: "Colleague",
    blurb: "Senior colleague who remembers everyone's lunch order and every good team in town.",
  },
  {
    id: "drew",
    name: "Drew Lowell",
    role: "Hometown friend",
    blurb: "Knew you before you knew who you were trying to become.",
  },
];

/** Old saves predate gender selection; they keep the original (female-path) cast. */
export function genderOf(character: { gender?: PlayerGender }): PlayerGender {
  return character.gender === "male" ? "male" : "female";
}

export function npcDisplayName(def: NpcDefinition, gender: PlayerGender): string {
  return def.nameByGender?.[gender] ?? def.name;
}

export function npcPronouns(def: NpcDefinition, gender: PlayerGender): string | null {
  return def.pronounsByGender?.[gender] ?? null;
}
