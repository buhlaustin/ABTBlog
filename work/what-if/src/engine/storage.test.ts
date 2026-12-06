import { describe, expect, it, beforeEach, vi } from "vitest";
import { clearSave, loadSave, persist, newGameWithCharacter } from "./storage";

const mem = new Map<string, string>();

describe("storage", () => {
  beforeEach(() => {
    mem.clear();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
      removeItem: (k: string) => {
        mem.delete(k);
      },
    });
    clearSave();
  });

  it("round-trips save", () => {
    const state = newGameWithCharacter(
      { name: "River", major: "Urban Studies", hometown: "Greyton" },
      123
    );
    expect(persist(state)).toBe(true);
    const loaded = loadSave();
    expect(loaded?.character.name).toBe("River");
    expect(loaded?.seed).toBe(123);
    expect(loaded?.flags).toContain("major_urban_studies");
  });

  it("rejects corrupted json", () => {
    localStorage.setItem("what-if-save-v2", "{not-json");
    expect(loadSave()).toBeNull();
  });
});