import type { PlayerGender } from "@/engine/types";

type TokenCharacter = { name?: string; hometown?: string; gender?: PlayerGender };

function pronouns(gender: PlayerGender) {
  return gender === "male"
    ? { he: "he", He: "He", him: "him", his: "his", hers: "his" }
    : { he: "she", He: "She", him: "her", his: "her", hers: "hers" };
}

/**
 * Fill authored tokens. Narrative stays in second person; only explicit tokens change.
 * - {name}, {first}, {hometown}
 * - Roommate (male path: Nate, he/him; female path: Nadia, she/her):
 *   {rm}, {rm_full}, {rm_she}, {rm_She}, {rm_him}, {rm_his}
 * - Jordan (male path: she/her; female path: he/him):
 *   {j_he}, {j_He}, {j_him}, {j_his}, {j_hers}
 */
export function fillTokens(text: string, character: TokenCharacter): string {
  const name = character.name?.trim() || "you";
  const first = name.split(/\s+/)[0] || name;
  const hometown = character.hometown?.trim() || "home";
  const gender: PlayerGender = character.gender === "male" ? "male" : "female";
  const rm = pronouns(gender);
  const j = pronouns(gender === "male" ? "female" : "male");
  const map: Record<string, string> = {
    name,
    first,
    hometown,
    rm: gender === "male" ? "Nate" : "Nadia",
    rm_full: gender === "male" ? "Nate Brennan" : "Nadia Brennan",
    rm_she: rm.he,
    rm_She: rm.He,
    rm_him: rm.him,
    rm_his: rm.his,
    j_he: j.he,
    j_He: j.He,
    j_him: j.him,
    j_his: j.his,
    j_hers: j.hers,
  };
  return text.replace(/\{(\w+)\}/g, (m, key: string) => map[key] ?? m);
}
