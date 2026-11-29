/**
 * GHSL (GHS-POP) — European Commission JRC, typically CC BY 4.0.
 * Gridded population model informed by GHSL built-up and GPW/admin inputs.
 * @see https://human-settlement.emergency.copernicus.eu/
 * @see https://ghsl.jrc.ec.europa.eu/
 */

export const GHSL_LICENSE = "CC BY 4.0 — https://creativecommons.org/licenses/by/4.0/";
export const GHSL_ATTRIBUTION =
  "GHSL / GHS-POP — Global Human Settlement Layer (JRC). Density WMS when enabled.";

/** CIESIN GPWv4 1 km density — input lineage shared with GHSL population workflows. */
export const GPW_DENSITY_WMS = {
  url: "https://sedac.ciesin.columbia.edu/geoserver/gpw-v4/wms",
  layers: "gpw-v4:gpwv4_population_density_rev11_1km",
  version: "1.1.1",
  attributions: `GPWv4 population density (CIESIN SEDAC). ${GHSL_LICENSE}`,
} as const;