import { describe, expect, it } from "vitest";
import { SCENE_MAP } from "@/data/scenes";
import { applySceneChoice } from "./engine";
import { availableChoices } from "./effects";
import { endingTeaser, hasEarnedRomance, pickEnding } from "./endings";
import { newGameWithCharacter } from "./storage";
import { fillTokens, renderNarrative } from "@/lib/narrative";
import type { GameState } from "./types";

function play(state: GameState, steps: [string, string][]): GameState {
  let s = state;
  for (const [sceneId, choiceId] of steps) {
    const scene = SCENE_MAP[sceneId];
    expect(scene, sceneId).toBeDefined();
    const next = applySceneChoice(s, scene, choiceId);
    expect(next, `${sceneId}:${choiceId} applied`).not.toBe(s);
    s = next;
  }
  return s;
}

const fresh = () =>
  newGameWithCharacter({ name: "Test", major: "Psychology", hometown: "Harberview" }, 11);

const EARLY: [string, string][] = [
  ["cafeteria_lunch", "lunch_jordan"],
  ["party_invitation", "party_study_group"],
  ["jordan_roof_talk", "roof_share"],
  ["crossroads_connection", "cross_romantic_try"],
  ["jordan_distance", "distance_try"],
];

// NOTE: these are unit-level ending-rule tests that call applySceneChoice on named scenes (scene-jumping on purpose).
// The real turn-by-turn engine playthroughs live in playthrough.test.ts.
describe("The One Who Stayed", () => {
  it("unlocks only after the full, sustained Jordan arc", () => {
    const s = play(fresh(), [...EARLY, ["jordan_lease", "lease_commit"]]);
    expect(s.npcs.jordan.closeness).toBeGreaterThanOrEqual(75);
    expect(hasEarnedRomance(s)).toBe(true);
    expect(pickEnding(s)).toBe("the_one_who_stayed");
    const text = renderNarrative(SCENE_MAP.ending_the_one_who_stayed, s);
    expect(text).toContain("Jordan stayed");
  });

  it("is not granted by the early romance flag alone", () => {
    const s = play(fresh(), [
      ["cafeteria_lunch", "lunch_jordan"],
      ["party_invitation", "party_study_group"],
      ["crossroads_connection", "cross_romantic_try"],
    ]);
    expect(s.flags).toContain("jordan_romance");
    expect(pickEnding(s)).not.toBe("the_one_who_stayed");
  });

  it("is lost by hedging at the lease", () => {
    const s = play(fresh(), [...EARLY, ["jordan_lease", "lease_wait"]]);
    expect(pickEnding(s)).not.toBe("the_one_who_stayed");
  });

  it("is lost by letting the long-distance year fade", () => {
    const s = play(fresh(), EARLY.slice(0, 4).concat([["jordan_distance", "distance_fade"]]));
    expect(s.flags).not.toContain("jordan_romance");
    expect(s.npcs.jordan.status).toBe("distant");
    expect(pickEnding(s)).not.toBe("the_one_who_stayed");
  });

  it("skipping the roof vulnerability beat keeps it locked", () => {
    let s = play(fresh(), [
      ["cafeteria_lunch", "lunch_jordan"],
      ["party_invitation", "party_study_group"],
      ["jordan_roof_talk", "roof_listen"],
      ["crossroads_connection", "cross_romantic_try"],
      ["jordan_distance", "distance_try"],
      ["jordan_lease", "lease_commit"],
    ]);
    s = { ...s, npcs: { ...s.npcs, jordan: { ...s.npcs.jordan, closeness: 95, trust: 95 } } };
    expect(pickEnding(s)).not.toBe("the_one_who_stayed");
  });

  it("celebrates career success alongside the relationship", () => {
    let s = play(fresh(), EARLY);
    s = { ...s, stats: { ...s.stats, career: 82 }, flags: [...s.flags, "career_committed"] };
    expect(availableChoices(s, SCENE_MAP.jordan_lease).map((c) => c.id)).toContain(
      "lease_commit_both"
    );
    s = play(s, [["jordan_lease", "lease_commit_both"]]);
    expect(pickEnding(s)).toBe("the_one_who_stayed");
    expect(renderNarrative(SCENE_MAP.ending_the_one_who_stayed, s)).toContain("The work held");
    expect(endingTeaser("the_one_who_stayed", s)).toContain("career");
  });

  it("hides the career-only lease choice when career is low", () => {
    const s = play(fresh(), EARLY);
    expect(availableChoices(s, SCENE_MAP.jordan_lease).map((c) => c.id)).not.toContain(
      "lease_commit_both"
    );
  });
});

describe("gender paths", () => {
  const male = () =>
    newGameWithCharacter({ name: "Test", major: "Psychology", hometown: "Greyton", gender: "male" }, 3);

  it("male path: roommate Nate (he/him), Jordan she/her", () => {
    const s = male();
    expect(s.character.gender).toBe("male");
    const dorm = renderNarrative(SCENE_MAP.dorm_move_in, s);
    expect(dorm).toContain("Your roommate Nate");
    expect(dorm).toContain("he says");
    expect(dorm).not.toContain("Nadia");
    const roof = renderNarrative(SCENE_MAP.jordan_roof_talk, s);
    expect(roof).toContain("She's on academic probation");
    expect(roof).toContain("her parents");
  });

  it("female path: roommate Nadia (she/her), Jordan he/him", () => {
    const s = fresh();
    expect(s.character.gender).toBe("female");
    expect(renderNarrative(SCENE_MAP.dorm_move_in, s)).toContain("Your roommate Nadia");
    expect(renderNarrative(SCENE_MAP.jordan_roof_talk, s)).toContain("He's on academic probation");
  });

  it("both paths can earn The One Who Stayed with matching pronouns", () => {
    for (const start of [male, fresh]) {
      const s = play(start(), [...EARLY, ["jordan_lease", "lease_commit"]]);
      expect(pickEnding(s)).toBe("the_one_who_stayed");
      const text = renderNarrative(SCENE_MAP.ending_the_one_who_stayed, s);
      expect(text).toContain(s.character.gender === "male" ? "next to her when she takes it" : "next to him when he takes it");
      expect(text).not.toMatch(/\{\w+\}/);
    }
  });

  it("leaves no unfilled tokens in any scene for either path", () => {
    for (const start of [male, fresh]) {
      const s = start();
      for (const scene of Object.values(SCENE_MAP)) {
        const all = [renderNarrative(scene, s), ...scene.choices.map((c) => fillTokens(c.label + " " + (c.detail ?? "") + " " + (c.journalNote ?? ""), s.character))];
        for (const v of scene.variants ?? []) all.push(fillTokens(v.text, s.character));
        for (const t of all) expect(t, scene.id).not.toMatch(/\{\w+\}/);
      }
    }
  });
});

describe("existing endings", () => {
  it("still reaches career_arc for committed careers without the romance", () => {
    const s = fresh();
    const next = { ...s, stats: { ...s.stats, career: 80 }, flags: ["career_committed"] };
    expect(pickEnding(next)).toBe("career_arc");
  });

  it("requires more than one showcase choice for creative_path", () => {
    const s = fresh();
    const base = { ...s, stats: { ...s.stats, growth: 70 }, flags: ["creative_masterwork"] };
    expect(pickEnding(base)).not.toBe("creative_path");
    expect(pickEnding({ ...base, flags: [...base.flags, "writing_retreat"] })).toBe(
      "creative_path"
    );
  });

  it("requires a real missed opportunity for quiet_acceptance via reflection", () => {
    const s = fresh();
    const base = { ...s, stats: { ...s.stats, wellbeing: 50 }, flags: ["accepted_misses"] };
    expect(pickEnding(base)).toBe("balanced_life");
    expect(pickEnding({ ...base, flags: [...base.flags, "grad_declined"] })).toBe(
      "quiet_acceptance"
    );
  });

  it("fills the hometown token", () => {
    const s = fresh();
    expect(renderNarrative(SCENE_MAP.winter_break_home, s)).toContain("Harberview");
  });
});
