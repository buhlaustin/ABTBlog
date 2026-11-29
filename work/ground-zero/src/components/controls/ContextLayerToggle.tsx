import { useScenarioStore } from "@/store/scenarioStore";

export function ContextLayerToggle() {
  const show = useScenarioStore((s) => s.config.showOsmContext);
  const toggle = useScenarioStore((s) => s.toggleOsmContext);
  const hasLocation = useScenarioStore((s) => Boolean(s.config.location));

  return (
    <label className="gz-layer-toggle mt-2">
      <input type="checkbox" checked={show} disabled={!hasLocation} onChange={toggle} />
      <span>Nearby places (OSM context)</span>
    </label>
  );
}