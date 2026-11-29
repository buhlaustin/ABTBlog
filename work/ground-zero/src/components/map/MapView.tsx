import { useEffect, useRef } from "react";
import Map from "ol/Map";
import View from "ol/View";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import VectorSource from "ol/source/Vector";
import OSM from "ol/source/OSM";
import GeoJSON from "ol/format/GeoJSON";
import { fromLonLat, toLonLat } from "ol/proj";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import Style from "ol/style/Style";
import CircleStyle from "ol/style/Circle";
import Fill from "ol/style/Fill";
import Stroke from "ol/style/Stroke";
import "ol/ol.css";
import { circlePolygon } from "@/engine/geography/circles";
import { LAYER_COLORS } from "@/services/geographic-data/layerStyles";
import { useScenarioStore } from "@/store/scenarioStore";
import type { EffectLayerKey } from "@/types";
import { LayerLegend } from "./LayerLegend";
import { Crosshair, LocateFixed } from "lucide-react";

const LAYER_ORDER: EffectLayerKey[] = [
  "fallout",
  "radiation",
  "thermal",
  "moderateBlast",
  "heavyBlast",
  "fireball",
];

export function MapView() {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const vectorRef = useRef<VectorSource | null>(null);
  const markerRef = useRef<VectorSource | null>(null);

  const mapCenter = useScenarioStore((s) => s.mapCenter);
  const location = useScenarioStore((s) => s.config.location);
  const result = useScenarioStore((s) => s.result);
  const layers = useScenarioStore((s) => s.config.layers);
  const flyToDetonation = useScenarioStore((s) => s.flyToDetonation);

  useEffect(() => {
    if (!hostRef.current || mapRef.current) return;
    const markerSource = new VectorSource();
    const vectorSource = new VectorSource();
    markerRef.current = markerSource;
    vectorRef.current = vectorSource;

    const map = new Map({
      target: hostRef.current,
      layers: [
        new TileLayer({ source: new OSM() }),
        new VectorLayer({
          source: vectorSource,
          properties: { name: "effects" },
        }),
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
      useScenarioStore.getState().setLocation({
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
    map.getView().animate({ center: fromLonLat(mapCenter), duration: 400 });
  }, [mapCenter]);

  useEffect(() => {
    const markerSource = markerRef.current;
    if (!markerSource) return;
    markerSource.clear();
    if (location) {
      markerSource.addFeature(new Feature(new Point(fromLonLat([location.lon, location.lat]))));
    }
  }, [location]);

  useEffect(() => {
    const vectorSource = vectorRef.current;
    if (!vectorSource) return;
    vectorSource.clear();
    if (!result || !location) return;

    const format = new GeoJSON();
    for (const key of LAYER_ORDER) {
      if (!layers[key]) continue;
      const zone = result.zones.find((z) => z.key === key);
      if (!zone || zone.radiusKm <= 0) continue;
      const fc = circlePolygon(location, zone.radiusKm);
      const feats = format.readFeatures(fc, {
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
  }, [result, location, layers]);

  const recenter = () => {
    const target = flyToDetonation();
    const map = mapRef.current;
    if (!map || !target) return;
    map.getView().animate({ center: fromLonLat(target), zoom: 10, duration: 500 });
  };

  return (
    <main className="gz-map-wrap">
      <div ref={hostRef} className="gz-map" role="application" aria-label="Interactive map — click to place detonation" />
      <div className="gz-map-hud">
        <p>
          <Crosshair size={14} /> Click map to place hypothetical detonation
        </p>
        <button type="button" className="gz-btn-ghost" onClick={recenter} disabled={!location}>
          <LocateFixed size={14} /> Center on detonation
        </button>
      </div>
      <LayerLegend />
    </main>
  );
}