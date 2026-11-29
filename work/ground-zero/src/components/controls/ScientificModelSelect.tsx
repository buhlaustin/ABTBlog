import { listScientificModels } from "@/engine/scientific/modelRunner";
import { useScenarioStore } from "@/store/scenarioStore";

export function ScientificModelSelect() {
  const mode = useScenarioStore((s) => s.config.mode);
  const modelId = useScenarioStore((s) => s.config.scientificModelId);
  const setModel = useScenarioStore((s) => s.setScientificModel);
  if (mode !== "scientific") return null;

  const models = listScientificModels();

  return (
    <section className="gz-section">
      <label className="gz-label" htmlFor="gz-sci-model">
        Scientific model
      </label>
      <select
        id="gz-sci-model"
        className="gz-input"
        value={modelId}
        onChange={(e) => setModel(e.target.value)}
      >
        {models.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
      <p className="gz-muted text-xs mt-1">Modular registry — additional validated models can be added in-repo.</p>
    </section>
  );
}