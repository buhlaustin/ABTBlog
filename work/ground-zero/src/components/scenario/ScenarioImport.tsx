import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { parseScenarioFile } from "@/utils/scenarioIo";
import { useScenarioStore } from "@/store/scenarioStore";

export function ScenarioImport() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const applyConfig = useScenarioStore((s) => s.applyImportedConfig);

  return (
    <section className="gz-section">
      <span className="gz-label">Import scenario</span>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const text = await file.text();
          const { config, result, errors } = parseScenarioFile(text);
          if (!config || errors.length) {
            setMessage(errors.join(" ") || "Import failed.");
            return;
          }
          applyConfig(config, result ?? null);
          setMessage("Scenario imported.");
          e.target.value = "";
        }}
      />
      <button type="button" className="gz-btn-secondary w-full text-xs" onClick={() => inputRef.current?.click()}>
        <Upload size={14} /> Load JSON scenario
      </button>
      <div aria-live="polite" className="min-h-[1rem]">
        {message && <p className="gz-muted text-xs mt-1">{message}</p>}
      </div>
    </section>
  );
}