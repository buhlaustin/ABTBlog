import { useScenarioStore } from "@/store/scenarioStore";

export function DensityLayerToggle() {
  const show = useScenarioStore((s) => s.config.showPopulationDensity);
  const toggle = useScenarioStore((s) => s.togglePopulationDensity);

  return (
    <label className="gz-layer-toggle mt-2">
      <input type="checkbox" checked={show} onChange={toggle} />
      <span>Population density (GPWv4 / GHSL lineage, CC)</span>
    </label>
  );
}