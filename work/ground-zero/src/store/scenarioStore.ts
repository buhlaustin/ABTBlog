import { create } from "zustand";
import type {
  AirburstHeight,
  BurstType,
  EffectLayerKey,
  EffectZone,
  GeoPoint,
  SimulationMode,
  SimulationResult,
} from "@/types";
import { applyTimelineToResult } from "@/engine/simulation/timelineApply";
import type { ScenarioConfig } from "@/types";
import { defaultScenario, YIELD_OPTIONS_KT } from "@/engine/scenario/defaults";
import { REAL_WEAPON_BY_ID, weaponScenarioDefaults } from "@/engine/scenario/realWeapons";
import { isAllowedYieldKt } from "@/engine/scenario/yieldFormat";
import { compareResults, type ScenarioComparison } from "@/engine/simulation/compare";
import { reverseGeocode } from "@/services/geocoding/nominatim";
import { saveScenarioConfig, loadScenarioConfig, clearScenarioStorage } from "@/services/persistence/scenarioStorage";
import {
  saveCompareState,
  loadCompareState,
  clearCompareStorage,
} from "@/services/persistence/compareStorage";
import { patchSimulationResultConfig } from "@/services/persistence/resultConfigPatch";

type Status = "idle" | "running" | "error";

interface ScenarioState {
  config: ReturnType<typeof defaultScenario>;
  result: SimulationResult | null;
  /** Unscaled effect radii from the last successful run (for timeline animation). */
  simulationBaseZones: EffectZone[] | null;
  comparison: ScenarioComparison | null;
  comparisonBaseline: SimulationResult | null;
  status: Status;
  populationLoading: boolean;
  errors: string[];
  mapCenter: [number, number];
  /** When set, MapView animates to this zoom once after centering. */
  pendingMapFlyZoom: number | null;
  setMode: (mode: SimulationMode) => void;
  setScientificModel: (id: string) => void;
  setYield: (yieldKt: number) => void;
  setBurst: (burst: BurstType) => void;
  setLocation: (loc: GeoPoint | null) => void;
  setLocationFromMap: (loc: GeoPoint, options?: { flyZoom?: number }) => void;
  clearPendingMapFlyZoom: () => void;
  nudgeLocation: (dLat: number, dLon: number) => void;
  toggleLayer: (key: EffectLayerKey) => void;
  setAllLayers: (on: boolean) => void;
  toggleOsmContext: () => void;
  togglePopulationDensity: () => void;
  toggleComparisonOnMap: () => void;
  setWindDirectionDeg: (deg: number) => void;
  setWindSpeedKmh: (kmh: number) => void;
  setAirburstHeight: (height: AirburstHeight) => void;
  setTimelinePhase: (phase: number) => void;
  /** Repaint map layers at fractional timeline without re-running the full model. */
  previewTimelinePhase: (phase: number) => void;
  applyPreset: (yieldKt: number, burst: BurstType, presetId: string) => void;
  applyWeaponPreset: (presetId: string) => void;
  applyImportedConfig: (config: ScenarioConfig, result: SimulationResult | null) => void;
  hydrateFromStorage: () => void;
  hydrateCompareFromSession: () => void;
  reset: () => void;
  setStatus: (status: Status) => void;
  setErrors: (errors: string[]) => void;
  clearErrors: () => void;
  setResult: (result: SimulationResult | null, baseZones?: EffectZone[] | null) => void;
  setPopulationLoading: (v: boolean) => void;
  setMapCenter: (center: [number, number]) => void;
  saveForComparison: () => void;
  clearComparison: () => void;
  flyToDetonation: () => [number, number] | null;
}

const DEFAULT_CENTER: [number, number] = [-98.5795, 39.8283];

function persist(config: ScenarioConfig) {
  saveScenarioConfig(config);
}

export const useScenarioStore = create<ScenarioState>((set, get) => ({
  config: defaultScenario(),
  result: null,
  simulationBaseZones: null,
  comparison: null,
  comparisonBaseline: null,
  status: "idle",
  populationLoading: false,
  errors: [],
  mapCenter: DEFAULT_CENTER,
  pendingMapFlyZoom: null,
  setMode: (mode) =>
    set((s) => {
      const config = { ...s.config, mode };
      persist(config);
      saveCompareState({ comparisonBaseline: null, comparison: null });
      return { config, result: null, simulationBaseZones: null, comparison: null, comparisonBaseline: null };
    }),
  setScientificModel: (scientificModelId) =>
    set((s) => {
      const config = { ...s.config, scientificModelId };
      persist(config);
      return { config, result: null, simulationBaseZones: null };
    }),
  setYield: (yieldKt) =>
    set((s) => {
      const kt = isAllowedYieldKt(yieldKt) ? yieldKt : YIELD_OPTIONS_KT.reduce((best, opt) =>
        Math.abs(opt - yieldKt) < Math.abs(best - yieldKt) ? opt : best
      );
      const config = { ...s.config, yieldKt: kt, presetId: undefined };
      persist(config);
      return { config, result: null, simulationBaseZones: null };
    }),
  setBurst: (burst) =>
    set((s) => {
      const config = { ...s.config, burst };
      persist(config);
      return { config, result: null, simulationBaseZones: null };
    }),
  setLocation: (location) =>
    set((s) => {
      const config = { ...s.config, location };
      persist(config);
      return {
        config,
        result: null,
        simulationBaseZones: null,
        mapCenter: location ? [location.lon, location.lat] : s.mapCenter,
      };
    }),
  setLocationFromMap: (location, options) => {
    get().setLocation(location);
    if (options?.flyZoom != null) {
      set({ pendingMapFlyZoom: options.flyZoom });
    }
    reverseGeocode(location.lat, location.lon).then((name) => {
      if (!name) return;
      const current = get().config.location;
      if (!current || current.lat !== location.lat || current.lon !== location.lon) return;
      const config = { ...get().config, location: { ...current, label: name } };
      persist(config);
      set({ config });
    });
  },
  nudgeLocation: (dLat, dLon) => {
    const loc = get().config.location;
    if (!loc) return;
    get().setLocationFromMap({ ...loc, lat: loc.lat + dLat, lon: loc.lon + dLon });
  },
  toggleLayer: (key) =>
    set((s) => {
      const config = {
        ...s.config,
        layers: { ...s.config.layers, [key]: !s.config.layers[key] },
      };
      persist(config);
      return { config };
    }),
  setAllLayers: (on) =>
    set((s) => {
      const config = {
        ...s.config,
        layers: Object.fromEntries(Object.keys(s.config.layers).map((k) => [k, on])) as typeof s.config.layers,
      };
      persist(config);
      return { config };
    }),
  toggleOsmContext: () =>
    set((s) => {
      const config = { ...s.config, showOsmContext: !s.config.showOsmContext };
      persist(config);
      return { config };
    }),
  togglePopulationDensity: () =>
    set((s) => {
      const config = { ...s.config, showPopulationDensity: !s.config.showPopulationDensity };
      persist(config);
      return { config };
    }),
  toggleComparisonOnMap: () =>
    set((s) => {
      const config = { ...s.config, showComparisonOnMap: !s.config.showComparisonOnMap };
      persist(config);
      return { config };
    }),
  setWindDirectionDeg: (windDirectionDeg) =>
    set((s) => {
      const deg = ((Math.round(windDirectionDeg) % 360) + 360) % 360;
      const config = { ...s.config, windDirectionDeg: deg };
      persist(config);
      return { config, result: null, simulationBaseZones: null };
    }),
  setWindSpeedKmh: (windSpeedKmh) =>
    set((s) => {
      const config = { ...s.config, windSpeedKmh };
      persist(config);
      return { config, result: null, simulationBaseZones: null };
    }),
  setAirburstHeight: (airburstHeight) =>
    set((s) => {
      const config = { ...s.config, airburstHeight };
      persist(config);
      return { config, result: null, simulationBaseZones: null };
    }),
  setTimelinePhase: (phase) => {
    const snapped = Math.min(3, Math.max(0, Math.round(phase)));
    set((s) => {
      const config = { ...s.config, timelinePhase: snapped };
      persist(config);
      return { config };
    });
  },
  previewTimelinePhase: (phase) => {
    const s = get();
    if (!s.result || !s.simulationBaseZones?.length) return;
    const clamped = Math.min(3, Math.max(0, phase));
    const result = applyTimelineToResult(s.config, s.simulationBaseZones, s.result, clamped);
    set({ result });
  },
  applyPreset: (yieldKt, burst, presetId) =>
    set((s) => {
      const config = { ...s.config, yieldKt, burst, presetId };
      persist(config);
      return { config, result: null, simulationBaseZones: null };
    }),
  applyWeaponPreset: (presetId) => {
    const weapon = REAL_WEAPON_BY_ID.get(presetId);
    if (!weapon) return;
    const defaults = weaponScenarioDefaults(weapon);
    set((s) => {
      const config = {
        ...s.config,
        ...defaults,
        presetId,
        mode: "scientific" as const,
      };
      persist(config);
      return { config, result: null };
    });
  },
  applyImportedConfig: (config, result) => {
    persist(config);
    set({
      config,
      result,
      simulationBaseZones: null,
      mapCenter: config.location ? [config.location.lon, config.location.lat] : get().mapCenter,
      errors: [],
      status: "idle",
    });
  },
  hydrateFromStorage: () => {
    const loaded = loadScenarioConfig();
    if (!loaded) return;
    set({
      config: loaded,
      mapCenter: loaded.location ? [loaded.location.lon, loaded.location.lat] : DEFAULT_CENTER,
    });
  },
  hydrateCompareFromSession: () => {
    const snap = loadCompareState();
    if (!snap) return;
    const comparisonBaseline = snap.comparisonBaseline
      ? patchSimulationResultConfig(snap.comparisonBaseline)
      : null;
    const comparison = snap.comparison
      ? {
          ...snap.comparison,
          resultA: patchSimulationResultConfig(snap.comparison.resultA),
          resultB: patchSimulationResultConfig(snap.comparison.resultB),
        }
      : null;
    set({ comparisonBaseline, comparison });
  },
  reset: () => {
    clearScenarioStorage();
    clearCompareStorage();
    set({
      config: defaultScenario(),
      result: null,
      simulationBaseZones: null,
      comparison: null,
      comparisonBaseline: null,
      status: "idle",
      populationLoading: false,
      errors: [],
      mapCenter: DEFAULT_CENTER,
      pendingMapFlyZoom: null,
    });
  },
  setStatus: (status) => set({ status }),
  setErrors: (errors) => set({ errors }),
  clearErrors: () => set({ errors: [] }),
  setResult: (result, baseZones) =>
    set((s) => ({
      result,
      simulationBaseZones:
        baseZones === undefined ? (result ? s.simulationBaseZones : null) : baseZones,
    })),
  setPopulationLoading: (populationLoading) => set({ populationLoading }),
  setMapCenter: (mapCenter) => set({ mapCenter }),
  clearPendingMapFlyZoom: () => set({ pendingMapFlyZoom: null }),
  saveForComparison: () => {
    const { result, comparisonBaseline } = get();
    if (!result) return;
    if (!comparisonBaseline) {
      const next = { comparisonBaseline: result, comparison: null as ScenarioComparison | null };
      set(next);
      saveCompareState(next);
      return;
    }
    const next = {
      comparison: compareResults(comparisonBaseline, result),
      comparisonBaseline: null as SimulationResult | null,
    };
    set(next);
    saveCompareState(next);
  },
  clearComparison: () => {
    saveCompareState({ comparisonBaseline: null, comparison: null });
    set({ comparison: null, comparisonBaseline: null });
  },
  flyToDetonation: () => {
    const loc = get().config.location;
    if (!loc) return null;
    return [loc.lon, loc.lat];
  },
}));