import { useEffect, useRef } from "react";
import Map from "ol/Map";
import View from "ol/View";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import OSM from "ol/source/OSM";
import GeoJSON from "ol/format/GeoJSON";
import { defaults as defaultControls, Attribution } from "ol/control";
import { fromLonLat, toLonLat } from "ol/proj";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import Style from "ol/style/Style";
import CircleStyle from "ol/style/Circle";
import Fill from "ol/style/Fill";
import Stroke from "ol/style/Stroke";
import Text from "ol/style/Text";
import "ol/ol.css";
import { buildEffectGeometries } from "@/engine/geography/effectLayers";
import { LAYER_COLORS } from "@/services/geographic-data/layerStyles";
import { fetchNearbyPlaces, placesToGeoJSON } from "@/services/geographic-data/nearbyPlaces";
import { createPopulationDensityWmsLayer } from "@/services/geographic-data/populationDensityLayer";
import type { default as OlTileLayer } from "ol/layer/Tile";
import type TileWMS from "ol/source/TileWMS";
import { useScenarioStore } from "@/store/scenarioStore";
import { LayerLegend } from "./LayerLegend";
import { MapBusyOverlay } from "./MapBusyOverlay";
import { Crosshair, LocateFixed } from "lucide-react";

export function MapView() {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const effectsRef = useRef<VectorSource | null>(null);
  const compareRef = useRef<VectorSource | null>(null);
  const contextRef = useRef<VectorSource | null>(null);
  const markerRef = useRef<VectorSource | null>(null);
  const densityLayerRef = useRef<OlTileLayer<TileWMS> | null>(null);

  const mapCenter = useScenarioStore((s) => s.mapCenter);
  const location = useScenarioStore((s) => s.config.location);
  const config = useScenarioStore((s) => s.config);
  const result = useScenarioStore((s) => s.result);
  const comparisonBaseline = useScenarioStore((s) => s.comparisonBaseline);
  const comparison = useScenarioStore((s) => s.comparison);
  const flyToDetonation = useScenarioStore((s) => s.flyToDetonation);
  const pendingMapFlyZoom = useScenarioStore((s) => s.pendingMapFlyZoom);
  const clearPendingMapFlyZoom = useScenarioStore((s) => s.clearPendingMapFlyZoom);

  useEffect(() => {
    if (!hostRef.current || mapRef.current) return;
    const effectsSource = new VectorSource();
    const compareSource = new VectorSource();
    const contextSource = new VectorSource();
    const markerSource = new VectorSource();
    effectsRef.current = effectsSource;
    compareRef.current = compareSource;
    contextRef.current = contextSource;
    markerRef.current = markerSource;

    const densityLayer = createPopulationDensityWmsLayer();
    densityLayer.setVisible(false);
    densityLayerRef.current = densityLayer;

    const map = new Map({
      target: hostRef.current,
      controls: defaultControls({ attribution: false }).extend([
        new Attribution({ collapsible: true }),
      ]),
      layers: [
        new TileLayer({ source: new OSM() }),
        densityLayer,
        new VectorLayer({ source: contextSource, properties: { name: "context" } }),
        new VectorLayer({ source: compareSource, properties: { name: "compare" } }),
        new VectorLayer({ source: effectsSource, properties: { name: "effects" } }),
        new VectorLayer({
          source: markerSource,
          properties: { name: "marker" },
          style: new Style({
            image: new CircleStyle({
              radius: 8,
              fill: new Fill({ color: "#f8fafc" }),
              stroke: new Stroke({ color: "#0f172a", width: 2 }),
            }),
          }),
        }),
      ],
      view: new View({
        center: fromLonLat(mapCenter),
        zoom: 4,
        maxZoom: 18,
      }),
    });

    map.on("click", (evt) => {
      const [lon, lat] = toLonLat(evt.coordinate);
      useScenarioStore.getState().setLocationFromMap({
        lat,
        lon,
        label: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
      });
    });

    mapRef.current = map;
    return () => {
      map.setTarget(undefined);
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- map singleton
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const zoom = pendingMapFlyZoom ?? undefined;
    map.getView().animate({
      center: fromLonLat(mapCenter),
      ...(zoom != null ? { zoom } : {}),
      duration: zoom != null ? 500 : 400,
    });
    if (zoom != null) clearPendingMapFlyZoom();
  }, [mapCenter, pendingMapFlyZoom, clearPendingMapFlyZoom]);

  useEffect(() => {
    densityLayerRef.current?.setVisible(config.showPopulationDensity);
  }, [config.showPopulationDensity]);

  useEffect(() => {
    const markerSource = markerRef.current;
    if (!markerSource) return;
    markerSource.clear();
    if (location) {
      markerSource.addFeature(new Feature(new Point(fromLonLat([location.lon, location.lat]))));
    }
  }, [location]);

  useEffect(() => {
    const vectorSource = effectsRef.current;
    if (!vectorSource) return;
    vectorSource.clear();
    if (!result || !location) return;

    const format = new GeoJSON();
    const geoms = buildEffectGeometries(
      location,
      result.zones,
      config.burst,
      config.layers,
      config.windDirectionDeg
    );
    for (const { key, geojson } of geoms) {
      const feats = format.readFeatures(geojson, {
        dataProjection: "EPSG:4326",
        featureProjection: "EPSG:3857",
      });
      const style = new Style({
        fill: new Fill({ color: LAYER_COLORS[key].fill }),
        stroke: new Stroke({ color: LAYER_COLORS[key].stroke, width: 1.5 }),
      });
      feats.forEach((f) => {
        f.setStyle(style);
        f.set("layerKey", key);
      });
      vectorSource.addFeatures(feats);
    }
  }, [result, location, config.layers, config.burst, config.windDirectionDeg]);

  useEffect(() => {
    const compareSource = compareRef.current;
    if (!compareSource) return;
    compareSource.clear();
    if (!config.showComparisonOnMap) return;

    const baseline = comparisonBaseline ?? comparison?.resultA;
    if (!baseline) return;
    const compareAt = baseline.location;
    const wind = baseline.config.windDirectionDeg ?? config.windDirectionDeg;
    const geoms = buildEffectGeometries(compareAt, baseline.zones, baseline.config.burst, config.layers, wind);
    if (geoms.length === 0) return;

    const format = new GeoJSON();
    for (const { key, geojson } of geoms) {
      const feats = format.readFeatures(geojson, {
        dataProjection: "EPSG:4326",
        featureProjection: "EPSG:3857",
      });
      const stroke = LAYER_COLORS[key].stroke;
      const style = new Style({
        fill: new Fill({ color: "rgba(148, 163, 184, 0.06)" }),
        stroke: new Stroke({
          color: stroke,
          width: 2,
          lineDash: [10, 6],
        }),
      });
      feats.forEach((f) => f.setStyle(style));
      compareSource.addFeatures(feats);
    }
  }, [comparisonBaseline, comparison, config.layers, config.showComparisonOnMap]);

  useEffect(() => {
    const contextSource = contextRef.current;
    if (!contextSource || !location) return;
    contextSource.clear();
    if (!config.showOsmContext) return;

    let cancelled = false;
    fetchNearbyPlaces(location.lat, location.lon)
      .then((places) => {
      if (cancelled || places.length === 0) return;
      const format = new GeoJSON();
      const feats = format.readFeatures(placesToGeoJSON(places), {
        dataProjection: "EPSG:4326",
        featureProjection: "EPSG:3857",
      });
      feats.forEach((f) => {
        const name = String(f.get("name") ?? "");
        f.setStyle(
          new Style({
            image: new CircleStyle({
              radius: 4,
              fill: new Fill({ color: "rgba(56, 189, 248, 0.7)" }),
              stroke: new Stroke({ color: "#0ea5e9", width: 1 }),
            }),
            text: new Text({
              text: name,
              offsetY: -12,
              font: "10px system-ui,sans-serif",
              fill: new Fill({ color: "#e2e8f0" }),
              stroke: new Stroke({ color: "#0f172a", width: 2 }),
            }),
          })
        );
      });
      contextSource.addFeatures(feats);
    })
      .catch(() => {
        /* OSM context is optional; errors are ignored on the map. */
      });
    return () => {
      cancelled = true;
    };
  }, [location, config.showOsmContext]);

  const recenter = () => {
    const target = flyToDetonation();
    const map = mapRef.current;
    if (!map || !target) return;
    map.getView().animate({ center: fromLonLat(target), zoom: 10, duration: 500 });
  };

  return (
    <main className="gz-map-wrap">
      <div ref={hostRef} className="gz-map" role="application" aria-label="Interactive map — click to place detonation" />
      <MapBusyOverlay />
      <div className="gz-map-hud">
        <p>
          <Crosshair size={14} /> Click map to set detonation point
        </p>
        <button type="button" className="gz-btn-ghost" onClick={recenter} disabled={!location}>
          <LocateFixed size={14} /> Center on detonation
        </button>
      </div>
      <LayerLegend />
    </main>
  );
}