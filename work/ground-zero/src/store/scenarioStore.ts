import { create } from "zustand";
import type { BurstType, EffectLayerKey, GeoPoint, SimulationMode, SimulationResult } from "@/types";
import { defaultScenario } from "@/engine/scenario/defaults";
import { runSimulation } from "@/engine/simulation/runSimulation";
import { compareResults, type ScenarioComparison } from "@/engine/simulation/compare";
import { reverseGeocode } from "@/services/geocoding/nominatim";

type Status = "idle" | "running" | "error";

interface ScenarioState {
  config: ReturnType<typeof defaultScenario>;
  result: SimulationResult | null;
  comparison: ScenarioComparison | null;
  comparisonBaseline: SimulationResult | null;
  status: Status;
  populationLoading: boolean;
  errors: string[];
  mapCenter: [number, number];
  setMode: (mode: SimulationMode) => void;
  setScientificModel: (id: string) => void;
  setYield: (yieldKt: number) => void;
  setBurst: (burst: BurstType) => void;
  setLocation: (loc: GeoPoint | null) => void;
  setLocationFromMap: (loc: GeoPoint) => void;
  nudgeLocation: (dLat: number, dLon: number) => void;
  toggleLayer: (key: EffectLayerKey) => void;
  setAllLayers: (on: boolean) => void;
  setTimelinePhase: (phase: number) => void;
  applyPreset: (yieldKt: number, burst: BurstType, presetId: string) => void;
  reset: () => void;
  setStatus: (status: Status) => void;
  setErrors: (errors: string[]) => void;
  clearErrors: () => void;
  setResult: (result: SimulationResult | null) => void;
  setPopulationLoading: (v: boolean) => void;
  setMapCenter: (center: [number, number]) => void;
  simulateSync: () => void;
  saveForComparison: () => void;
  clearComparison: () => void;
  flyToDetonation: () => [number, number] | null;
}

const DEFAULT_CENTER: [number, number] = [-98.5795, 39.8283];

export const useScenarioStore = create<ScenarioState>((set, get) => ({
  config: defaultScenario(),
  result: null,
  comparison: null,
  comparisonBaseline: null,
  status: "idle",
  populationLoading: false,
  errors: [],
  mapCenter: DEFAULT_CENTER,
  setMode: (mode) =>
    set((s) => ({ config: { ...s.config, mode }, result: null, comparison: null, comparisonBaseline: null })),
  setScientificModel: (scientificModelId) =>
    set((s) => ({ config: { ...s.config, scientificModelId }, result: null })),
  setYield: (yieldKt) => set((s) => ({ config: { ...s.config, yieldKt }, result: null })),
  setBurst: (burst) => set((s) => ({ config: { ...s.config, burst }, result: null })),
  setLocation: (location) =>
    set((s) => ({
      config: { ...s.config, location },
      result: null,
      mapCenter: location ? [location.lon, location.lat] : s.mapCenter,
    })),
  setLocationFromMap: (location) => {
    get().setLocation(location);
    reverseGeocode(location.lat, location.lon).then((name) => {
      if (!name) return;
      const current = get().config.location;
      if (!current || current.lat !== location.lat || current.lon !== location.lon) return;
      set((s) => ({
        config: {
          ...s.config,
          location: { ...current, label: name },
        },
      }));
    });
  },
  nudgeLocation: (dLat, dLon) => {
    const loc = get().config.location;
    if (!loc) return;
    const next = { ...loc, lat: loc.lat + dLat, lon: loc.lon + dLon };
    get().setLocationFromMap(next);
  },
  toggleLayer: (key) =>
    set((s) => ({
      config: {
        ...s.config,
        layers: { ...s.config.layers, [key]: !s.config.layers[key] },
      },
    })),
  setAllLayers: (on) =>
    set((s) => ({
      config: {
        ...s.config,
        layers: Object.fromEntries(
          Object.keys(s.config.layers).map((k) => [k, on])
        ) as typeof s.config.layers,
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
      comparison: null,
      comparisonBaseline: null,
      status: "idle",
      populationLoading: false,
      errors: [],
      mapCenter: DEFAULT_CENTER,
    }),
  setStatus: (status) => set({ status }),
  setErrors: (errors) => set({ errors }),
  clearErrors: () => set({ errors: [] }),
  setResult: (result) => set({ result }),
  setPopulationLoading: (populationLoading) => set({ populationLoading }),
  setMapCenter: (mapCenter) => set({ mapCenter }),
  simulateSync: () => {
    const { config } = get();
    const out = runSimulation(config);
    if (!out.ok) {
      set({ status: "error", errors: out.errors, result: null });
      return;
    }
    set({ status: "idle", result: out.result, errors: [] });
  },
  saveForComparison: () => {
    const { result, comparisonBaseline } = get();
    if (!result) return;
    if (!comparisonBaseline) {
      set({ comparisonBaseline: result, comparison: null });
      return;
    }
    set({
      comparison: compareResults(comparisonBaseline, result),
      comparisonBaseline: null,
    });
  },
  clearComparison: () => set({ comparison: null, comparisonBaseline: null }),
  flyToDetonation: () => {
    const loc = get().config.location;
    if (!loc) return null;
    return [loc.lon, loc.lat];
  },
}));