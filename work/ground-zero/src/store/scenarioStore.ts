import { create } from "zustand";
import type { BurstType, EffectLayerKey, GeoPoint, SimulationMode, SimulationResult } from "@/types";
import { defaultScenario } from "@/engine/scenario/defaults";
import { runSimulation } from "@/engine/simulation/runSimulation";

type Status = "idle" | "running" | "error";

interface ScenarioState {
  config: ReturnType<typeof defaultScenario>;
  result: SimulationResult | null;
  status: Status;
  errors: string[];
  mapCenter: [number, number];
  setMode: (mode: SimulationMode) => void;
  setYield: (yieldKt: number) => void;
  setBurst: (burst: BurstType) => void;
  setLocation: (loc: GeoPoint | null) => void;
  toggleLayer: (key: EffectLayerKey) => void;
  setTimelinePhase: (phase: number) => void;
  applyPreset: (yieldKt: number, burst: BurstType, presetId: string) => void;
  reset: () => void;
  simulate: () => void;
  flyToDetonation: () => [number, number] | null;
}

const DEFAULT_CENTER: [number, number] = [-98.5795, 39.8283];

export const useScenarioStore = create<ScenarioState>((set, get) => ({
  config: defaultScenario(),
  result: null,
  status: "idle",
  errors: [],
  mapCenter: DEFAULT_CENTER,
  setMode: (mode) => set((s) => ({ config: { ...s.config, mode }, result: null })),
  setYield: (yieldKt) => set((s) => ({ config: { ...s.config, yieldKt }, result: null })),
  setBurst: (burst) => set((s) => ({ config: { ...s.config, burst }, result: null })),
  setLocation: (location) =>
    set((s) => ({
      config: { ...s.config, location },
      result: null,
      mapCenter: location ? [location.lon, location.lat] : s.mapCenter,
    })),
  toggleLayer: (key) =>
    set((s) => ({
      config: {
        ...s.config,
        layers: { ...s.config.layers, [key]: !s.config.layers[key] },
      },
    })),
  setTimelinePhase: (phase) => {
    set((s) => {
      const config = { ...s.config, timelinePhase: phase };
      const out = runSimulation(config);
      return {
        config,
        result: out.ok ? out.result : s.result,
        errors: out.ok ? [] : out.errors,
      };
    });
  },
  applyPreset: (yieldKt, burst, presetId) =>
    set((s) => ({
      config: { ...s.config, yieldKt, burst, presetId },
      result: null,
    })),
  reset: () =>
    set({
      config: defaultScenario(),
      result: null,
      status: "idle",
      errors: [],
      mapCenter: DEFAULT_CENTER,
    }),
  simulate: () => {
    set({ status: "running", errors: [] });
    const { config } = get();
    const out = runSimulation(config);
    if (!out.ok) {
      set({ status: "error", errors: out.errors, result: null });
      return;
    }
    set({ status: "idle", result: out.result, errors: [] });
  },
  flyToDetonation: () => {
    const loc = get().config.location;
    if (!loc) return null;
    return [loc.lon, loc.lat];
  },
}));