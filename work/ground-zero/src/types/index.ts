export type SimulationMode = "visual" | "scientific";

export type BurstType = "air" | "surface";

/** Simplified airburst height-of-burst preset (surface burst ignores). */
export type AirburstHeight = "low" | "optimal" | "high";

/** Fields stored on each run for compare/export continuity. */
export type SimulationConfigSnapshot = Pick<
  ScenarioConfig,
  | "mode"
  | "yieldKt"
  | "burst"
  | "scientificModelId"
  | "windDirectionDeg"
  | "airburstHeight"
  | "windSpeedKmh"
  | "timelinePhase"
  | "presetId"
>;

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
  /** Wind direction (degrees from north, clockwise) — rotates fallout ellipse on map. */
  windDirectionDeg: number;
  /** Airburst height preset; affects blast/thermal multipliers when burst is air. */
  airburstHeight: AirburstHeight;
  /** Wind speed (km/h) — scales downwind fallout extent on surface bursts. */
  windSpeedKmh: number;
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
  attributionLine: string;
  methodologyNote: string;
  zones: ZonePopulationEstimate[];
  unavailableReason?: string;
}

export interface CasualtyBandEstimate {
  low: number;
  mid: number;
  high: number;
}

export interface CasualtyEstimate {
  methodologyNote: string;
  assumptions: string[];
  unavailableReason?: string;
  immediateFatalities: CasualtyBandEstimate | null;
  injuriesRequiringCare: CasualtyBandEstimate | null;
  delayedFatalities: CasualtyBandEstimate | null;
  populationInFallout: number | null;
}

export interface SimulationResult {
  runAt: string;
  location: GeoPoint;
  config: SimulationConfigSnapshot;
  model: ScientificModelMeta;
  zones: EffectZone[];
  areaKm2: Record<EffectLayerKey, number>;
  populationContext: PopulationContext | null;
  licensedExposure: LicensedPopulationExposure | null;
  casualtyEstimate: CasualtyEstimate | null;
  timelinePhases: TimelinePhase[];
  /** Short user-visible notes when optional data services fail or are skipped. */
  enrichmentNotices?: string[];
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
  shortLabel: string;
  description: string;
  scale: number;
}

export interface GeocodeResult {
  displayName: string;
  lon: number;
  lat: number;
}