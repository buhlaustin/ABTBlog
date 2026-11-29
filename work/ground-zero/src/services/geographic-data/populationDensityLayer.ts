import TileLayer from "ol/layer/Tile";
import TileWMS from "ol/source/TileWMS";
import { GPW_DENSITY_WMS } from "./ghsl";

/** Semi-transparent 1 km population density from CIESIN GPWv4 (GHSL-related lineage, CC licensed). */
export function createPopulationDensityWmsLayer(): TileLayer<TileWMS> {
  return new TileLayer({
    opacity: 0.55,
    properties: { name: "population-density" },
    source: new TileWMS({
      url: GPW_DENSITY_WMS.url,
      params: {
        LAYERS: GPW_DENSITY_WMS.layers,
        VERSION: GPW_DENSITY_WMS.version,
        TILED: true,
        FORMAT: "image/png",
        TRANSPARENT: true,
      },
      attributions: GPW_DENSITY_WMS.attributions,
      crossOrigin: "anonymous",
    }),
  });
}