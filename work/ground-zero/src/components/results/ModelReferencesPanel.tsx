import { useScenarioStore } from "@/store/scenarioStore";
import { referenceAnchorsForModel } from "@/engine/scientific/modelReferences";

export function ModelReferencesPanel() {
  const result = useScenarioStore((s) => s.result);
  if (!result) return null;

  const anchors = referenceAnchorsForModel(result.config.scientificModelId, result.config.mode);

  return (
    <section className="gz-section">
      <h3 className="gz-h3">Scaling references</h3>
      <p className="gz-muted text-xs">Separate formula per effect; see Results → Model assumptions for limits.</p>
      <ul className="gz-ref-anchors">
        {anchors.map((a) => (
          <li key={a.effect}>
            <strong>{a.effect}</strong>
            <p className="gz-muted text-xs">{a.summary}</p>
            {"at1Kt" in a && a.at1Kt ? <p className="gz-result-text text-xs">Anchor: {a.at1Kt}</p> : null}
            {"scaling" in a && a.scaling ? <p className="gz-result-text text-xs">{a.scaling}</p> : null}
            <a className="gz-link text-xs" href={a.url} target="_blank" rel="noopener noreferrer">
              {a.citation}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}