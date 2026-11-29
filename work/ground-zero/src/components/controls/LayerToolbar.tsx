import { useScenarioStore } from "@/store/scenarioStore";

export function LayerToolbar() {
  const setAll = useScenarioStore((s) => s.setAllLayers);
  const hasResult = useScenarioStore((s) => Boolean(s.result));

  return (
    <div className="gz-layer-toolbar">
      <button type="button" className="gz-btn-ghost" disabled={!hasResult} onClick={() => setAll(true)}>
        Show all
      </button>
      <button type="button" className="gz-btn-ghost" disabled={!hasResult} onClick={() => setAll(false)}>
        Hide all
      </button>
    </div>
  );
}