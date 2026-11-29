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
  /** GPWv4 / GHSL-lineage 1 km density WMS under map effects. */
  showPopulationDensity: boolean;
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

export interface ZonePopulationEstimate {
  key: EffectLayerKey;
  label: string;
  totalPopulation: number | null;
  areaKm2: number | null;
  densityPerKm2: number | null;
  dataSource: string | null;
  dataYear: number | null;
}

export interface LicensedPopulationExposure {
  /** Short user-facing description (not internal dev notes). */
  summary: string;
  attributionLine: string;
  zones: ZonePopulationEstimate[];
  unavailableReason?: string;
}

export interface SimulationResult {
  runAt: string;
  location: GeoPoint;
  config: Pick<ScenarioConfig, "mode" | "yieldKt" | "burst" | "scientificModelId">;
  model: ScientificModelMeta;
  zones: EffectZone[];
  areaKm2: Record<EffectLayerKey, number>;
  populationContext: PopulationContext | null;
  licensedExposure: LicensedPopulationExposure | null;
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