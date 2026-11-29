import { ContextLayerToggle } from "@/components/controls/ContextLayerToggle";
import { DensityLayerToggle } from "@/components/controls/DensityLayerToggle";
import { LayerToolbar } from "@/components/controls/LayerToolbar";
import { LAYER_COLORS } from "@/services/geographic-data/layerStyles";
import type { EffectLayerKey } from "@/types";
import { useScenarioStore } from "@/store/scenarioStore";

const ORDER: EffectLayerKey[] = [
  "fallout",
  "radiation",
  "thermal",
  "moderateBlast",
  "heavyBlast",
  "fireball",
];

export function LayerLegend() {
  const layers = useScenarioStore((s) => s.config.layers);
  const toggle = useScenarioStore((s) => s.toggleLayer);
  const hasResult = useScenarioStore((s) => Boolean(s.result));
  const showCompare = useScenarioStore((s) => s.config.showComparisonOnMap);
  const toggleCompare = useScenarioStore((s) => s.toggleComparisonOnMap);
  const hasCompare = useScenarioStore((s) => Boolean(s.comparisonBaseline || s.comparison));

  return (
    <div className="gz-legend" aria-label="Map legend and layers">
      <h3>Layers</h3>
      <LayerToolbar />
      {!hasResult && <p className="gz-muted text-xs">Run a simulation to draw overlays.</p>}
      <ul>
        {ORDER.map((key) => {
          const style = LAYER_COLORS[key];
          return (
            <li key={key}>
              <label className="gz-layer-toggle">
                <input
                  type="checkbox"
                  checked={layers[key]}
                  onChange={() => toggle(key)}
                  disabled={!hasResult}
                />
                <span className="gz-swatch" style={{ background: style.fill, borderColor: style.stroke }} />
                {style.label}
              </label>
            </li>
          );
        })}
      </ul>
      <ContextLayerToggle />
      <DensityLayerToggle />
      <label className="gz-layer-toggle mt-2">
        <input
          type="checkbox"
          checked={showCompare}
          disabled={!hasCompare}
          onChange={toggleCompare}
        />
        <span>Saved scenario overlay (dashed)</span>
      </label>
    </div>
  );
}