import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ENDING_LABELS, ROMANCE_ARC_FLAGS, endingTeaser, hasEarnedRomance } from "./endings";
import { loadSave, persist } from "./storage";
import { MAJORS, HOMETOWNS } from "@/data/majors";
import { playThrough, type Playthrough } from "./playthroughDriver";
import type { PlayerGender } from "./types";

/**
 * FULL-ENGINE PLAYTHROUGHS (no scene-jumping, no flag/stat injection).
 *
 * Every test below starts at character creation (newGameWithCharacter -> orientation_day) and
 * advances only through resolveNextScene (the scheduler: priorities, prerequisites, pending
 * scenes, fast-forward, random events, filler) and applySceneChoice with a choice from
 * availableChoices, exactly like gameStore.advanceToScene/choose, until the engine serves the
 * ending at age 30. See playthroughDriver.ts.
 */

const memory = new Map<string, string>();
beforeEach(() => {
  memory.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => void memory.set(k, v),
    removeItem: (k: string) => void memory.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

const storage = {
  save: (s: Parameters<typeof persist>[0]) => {
    expect(persist(s)).toBe(true);
  },
  load: () => loadSave(),
};

const MALE = { gender: "male" as PlayerGender, roommate: "Nate", roommateHe: "he says", jordanHe: "She's on academic probation", jordanPoss: "her parents", wedding: "next to her when she takes it" };
const FEMALE = { gender: "female" as PlayerGender, roommate: "Nadia", roommateHe: "she says", jordanHe: "He's on academic probation", jordanPoss: "his parents", wedding: "next to him when he takes it" };

function line(label: string, p: Playthrough) {
  const months = ROMANCE_ARC_FLAGS.map((f) => `${f}@${p.beatMonths[f] === undefined ? "never" : "m" + p.beatMonths[f]}`).join(" -> ");
  const f = p.final;
  console.log(
    `[playthrough] ${label}: ${p.steps} engine turns, ${p.offered.length} scenes offered, ending="${ENDING_LABELS[p.endingId as keyof typeof ENDING_LABELS]}" | ${months} | jordan closeness=${f.npcs.jordan.closeness} trust=${f.npcs.jordan.trust} status=${f.npcs.jordan.status} | career=${f.stats.career}${p.reloaded ? " | save/reload mid-run: yes" : ""}`
  );
}

function indexOfScene(p: Playthrough, id: string) {
  const i = p.offered.indexOf(id);
  expect(i, `${id} was never offered by the engine`).toBeGreaterThanOrEqual(0);
  return i;
}

describe.each([
  ["male", MALE, 20261],
  ["female", FEMALE, 20262],
] as const)("full-engine playthrough: %s protagonist invests in Jordan", (_name, cfg, seed) => {
  it("reaches all four romance beats naturally and earns The One Who Stayed", () => {
    const p = playThrough({ gender: cfg.gender, seed, jordan: "invest", reloadAtMonth: 60, storage });
    line(`${cfg.gender}, seed ${seed}`, p);

    expect(p.final.character.gender).toBe(cfg.gender);
    expect(p.offered[0]).toBe("orientation_day");
    expect(p.reloaded).toBe(true);

    // Cast + pronouns as the player actually read them in the offered scenes.
    expect(p.narratives.dorm_move_in).toContain(`Your roommate ${cfg.roommate}`);
    expect(p.narratives.dorm_move_in).toContain(cfg.roommateHe);
    expect(p.narratives.jordan_roof_talk).toContain(cfg.jordanHe);
    expect(p.narratives.jordan_roof_talk).toContain(cfg.jordanPoss);

    // Each beat was offered by the scheduler, in order, and its flag was set by a real pick.
    const order = ["jordan_roof_talk", "crossroads_connection", "jordan_distance", "jordan_lease"].map((id) =>
      indexOfScene(p, id)
    );
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const f of ROMANCE_ARC_FLAGS) expect(p.final.flags, f).toContain(f);
    const months = ROMANCE_ARC_FLAGS.map((f) => p.beatMonths[f]);
    expect(months).toEqual([...months].sort((a, b) => a - b));
    expect(p.picks).toEqual(
      expect.arrayContaining([
        "jordan_roof_talk:roof_share",
        "crossroads_connection:cross_romantic_try",
        "jordan_distance:distance_try",
        "jordan_lease:lease_commit",
      ])
    );
    expect(p.final.npcs.jordan.closeness).toBeGreaterThanOrEqual(75);
    expect(p.final.npcs.jordan.trust).toBeGreaterThanOrEqual(55);

    // The ending the engine itself served at age 30.
    expect(hasEarnedRomance(p.final)).toBe(true);
    expect(p.final.endingId).toBe("the_one_who_stayed");
    expect(p.offered[p.offered.length - 1]).toBe("ending_the_one_who_stayed");
    expect(ENDING_LABELS[p.final.endingId as keyof typeof ENDING_LABELS]).toBe("The One Who Stayed");
    expect(p.narratives.ending_the_one_who_stayed).toContain(cfg.wedding);
    expect(p.narratives.ending_the_one_who_stayed).not.toMatch(/\{\w+\}/);
  });

  it("is high-career + romance: the same run also celebrates the career", () => {
    const p = playThrough({ gender: cfg.gender, seed: seed + 100, jordan: "invest", careerFocus: true, reloadAtMonth: 72, storage });
    line(`${cfg.gender}, career+romance, seed ${seed + 100}`, p);
    expect(p.final.stats.career).toBeGreaterThanOrEqual(70);
    expect(p.final.flags).toContain("career_committed");
    expect(p.final.flags).toContain("shared_calendar");
    expect(p.picks).toContain("jordan_lease:lease_commit_both");
    expect(p.final.endingId).toBe("the_one_who_stayed");
    expect(p.narratives.ending_the_one_who_stayed).toContain("The work held");
    expect(endingTeaser("the_one_who_stayed", p.final)).toContain("career");
  });

  it("hedging at the lease does NOT unlock The One Who Stayed", () => {
    const p = playThrough({ gender: cfg.gender, seed: seed + 200, jordan: "hedge_at_lease" });
    line(`${cfg.gender}, hedges at lease, seed ${seed + 200}`, p);
    indexOfScene(p, "jordan_lease");
    expect(p.picks).toContain("jordan_lease:lease_wait");
    expect(p.final.flags).toContain("jordan_hedged");
    expect(p.final.flags).not.toContain("jordan_committed");
    expect(p.final.endingId).not.toBe("the_one_who_stayed");
  });

  it("letting the long-distance year fade does NOT unlock The One Who Stayed", () => {
    const p = playThrough({ gender: cfg.gender, seed: seed + 300, jordan: "fade_in_distance" });
    line(`${cfg.gender}, fades during distance, seed ${seed + 300}`, p);
    indexOfScene(p, "jordan_distance");
    expect(p.final.flags).toContain("jordan_drifted");
    expect(p.offered).not.toContain("jordan_lease");
    expect(p.final.endingId).not.toBe("the_one_who_stayed");
  });
});

describe("a consistent investor is never sabotaged by scheduling or RNG", () => {
  it("earns the ending on every seed x major x hometown x gender, even with random choices everywhere else", () => {
    let runs = 0;
    const failures: string[] = [];
    for (const gender of ["male", "female"] as const) {
      for (const major of MAJORS) {
        for (const [hi, hometown] of HOMETOWNS.entries()) {
          for (let k = 0; k < 8; k++) {
            const seed = 1000 + k * 37 + hi * 5;
            const careerFocus = k % 2 === 1;
            const p = playThrough({ gender, seed, jordan: "invest", major, hometown, careerFocus, chaos: k % 4 >= 2 });
            runs++;
            if (p.final.endingId !== "the_one_who_stayed") {
              failures.push(`${gender}/${major}/${hometown}/seed ${seed}: ${p.final.endingId}`);
            }
          }
        }
      }
    }
    console.log(`[playthrough] robustness: ${runs} full-engine runs (2 genders x ${MAJORS.length} majors x ${HOMETOWNS.length} hometowns x 8 seeds; mixes safe, career-focused and fully random picks outside the Jordan beats): ${runs - failures.length}/${runs} reached The One Who Stayed`);
    expect(failures).toEqual([]);
  });
});
