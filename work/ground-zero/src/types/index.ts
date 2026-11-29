export type SimulationMode = "visual" | "scientific";

export type BurstType = "air" | "surface";

export type EffectLayerKey =
  | "fireball"
  | "heavyBlast"
  | "moderateBlast"
  | "thermal"
  | "radiation"
  | "fallout";

export interface GeoPoint {
  lon: number;
  lat: number;
  label?: string;
}

export interface ScenarioPreset {
  id: string;
  label: string;
  yieldKt: number;
  burst: BurstType;
  note: string;
}

export interface ScenarioConfig {
  mode: SimulationMode;
  yieldKt: number;
  burst: BurstType;
  presetId?: string;
  scientificModelId: string;
  location: GeoPoint | null;
  layers: Record<EffectLayerKey, boolean>;
  timelinePhase: number;
  /** Show nearby OSM place markers (context only — not density raster). */
  showOsmContext: boolean;
  /** Dashed rings for saved comparison baseline on map. */
  showComparisonOnMap: boolean;
}

export interface ScientificModelMeta {
  id: string;
  name: string;
  references: string[];
  assumptions: string[];
  limitations: string[];
  uncertainty: string;
  provenance: string;
}

export interface EffectZone {
  key: EffectLayerKey;
  label: string;
  radiusKm: number;
  description: string;
  illustrative: boolean;
}

export interface SimulationResult {
  runAt: string;
  location: GeoPoint;
  config: Pick<ScenarioConfig, "mode" | "yieldKt" | "burst" | "scientificModelId">;
  model: ScientificModelMeta;
  zones: EffectZone[];
  areaKm2: Record<EffectLayerKey, number>;
  populationContext: PopulationContext | null;
  timelinePhases: TimelinePhase[];
}

export interface PopulationContext {
  available: boolean;
  headline?: string;
  detail: string;
  source?: string;
}

export interface TimelinePhase {
  id: string;
  label: string;
  description: string;
  scale: number;
}

export interface GeocodeResult {
  displayName: string;
  lon: number;
  lat: number;
}