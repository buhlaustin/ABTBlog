import { describe, expect, it } from "vitest";
import { applySceneChoice, fastForwardToMonth, resolveNextScene } from "./engine";
import { newGameWithCharacter } from "./storage";
import { SCENE_MAP } from "@/data/scenes";
import { createRng } from "./rng";

describe("rng", () => {
  it("is deterministic for the same seed", () => {
    const a = createRng(99);
    const b = createRng(99);
    const seqA = [a.next(), a.next(), a.int(1, 6)];
    const seqB = [b.next(), b.next(), b.int(1, 6)];
    expect(seqA).toEqual(seqB);
  });
});

describe("branching", () => {
  it("records exclusive club choice", () => {
    let state = newGameWithCharacter(
      { name: "Test", major: "Writing", hometown: "Greyton" },
      42
    );
    const scene = SCENE_MAP.club_fair;
    state = applySceneChoice(state, scene, "club_robotics");
    expect(state.flags).toContain("club_robotics");
    expect(state.exclusiveChoices.college_club).toBe("club_robotics");
  });
});

describe("delayed scenes", () => {
  it("schedules showcase after robotics club", () => {
    let state = newGameWithCharacter(
      { name: "Test", major: "Engineering", hometown: "Greyton" },
      7
    );
    state = applySceneChoice(state, SCENE_MAP.orientation_day, "orient_map");
    state = applySceneChoice(state, SCENE_MAP.dorm_move_in, "dorm_boundaries");
    state = applySceneChoice(state, SCENE_MAP.first_week_classes, "classes_front");
    state = applySceneChoice(state, SCENE_MAP.cafeteria_lunch, "lunch_jordan");
    state = applySceneChoice(state, SCENE_MAP.party_invitation, "party_study_group");
    state = applySceneChoice(state, SCENE_MAP.club_fair, "club_robotics");
    const pending = state.pending.find((p) => p.delayId === "riley_showcase");
    expect(pending).toBeDefined();
    expect(pending!.sceneId).toBe("creative_showcase");
    state = {
      ...state,
      monthIndex: Math.max(pending!.triggerMonth, 70),
    };
    const { scene } = resolveNextScene(state);
    expect(scene?.id).toBe("creative_showcase");
  });
});

describe("pacing", () => {
  it("fast-forwards months with a journal entry", () => {
    const g = newGameWithCharacter(
      { name: "T", major: "Writing", hometown: "Greyton" },
      2
    );
    const fwd = fastForwardToMonth(g, 24);
    expect(fwd.monthIndex).toBe(24);
    expect(fwd.journal.some((j) => j.sceneId === "time_passes")).toBe(true);
  });
});

describe("save shape", () => {
  it("starts at orientation", () => {
    const g = newGameWithCharacter(
      { name: "T", major: "Writing", hometown: "Greyton" },
      1
    );
    expect(g.currentSceneId).toBe("orientation_day");
    const { scene } = resolveNextScene(g);
    expect(scene?.id).toBe("orientation_day");
  });
});