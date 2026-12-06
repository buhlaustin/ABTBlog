import { describe, expect, it } from "vitest";
import { SCENES, SCENE_MAP } from "./scenes";
import { RANDOM_EVENTS } from "./randomEvents";

describe("narrative content", () => {
  it("has at least 40 non-ending authored scenes", () => {
    const story = SCENES.filter((s) => !s.isEnding);
    expect(story.length).toBeGreaterThanOrEqual(40);
  });

  it("references valid delayed scene ids", () => {
    for (const scene of SCENES) {
      for (const choice of scene.choices) {
        for (const sched of choice.schedule ?? []) {
          expect(SCENE_MAP[sched.sceneId], sched.sceneId).toBeDefined();
        }
        if (choice.nextSceneId) {
          expect(SCENE_MAP[choice.nextSceneId], choice.nextSceneId).toBeDefined();
        }
      }
    }
  });

  it("gives every scene at least one choice", () => {
    for (const scene of SCENES) {
      expect(scene.choices.length).toBeGreaterThan(0);
    }
    for (const ev of RANDOM_EVENTS) {
      expect(ev.choices.length).toBeGreaterThan(0);
    }
  });

  it("uses five distinct ending ids", () => {
    const endings = SCENES.filter((s) => s.isEnding && s.endingId);
    const ids = new Set(endings.map((e) => e.endingId));
    expect(ids.size).toBe(5);
  });
});