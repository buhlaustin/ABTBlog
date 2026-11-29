import { useState } from "react";
import { Link2, Check } from "lucide-react";
import { useScenarioStore } from "@/store/scenarioStore";
import { copyScenarioShareLink } from "@/utils/shareUrl";

export function ShareScenarioLink() {
  const config = useScenarioStore((s) => s.config);
  const [copied, setCopied] = useState(false);

  const disabled = !config.location;

  return (
    <section className="gz-section">
      <button
        type="button"
        className="gz-btn-secondary w-full"
        disabled={disabled}
        onClick={() => {
          void copyScenarioShareLink(config).then((ok) => {
            if (!ok) return;
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
          });
        }}
      >
        {copied ? <Check size={16} /> : <Link2 size={16} />}
        {copied ? "Link copied" : "Copy link to this scenario"}
      </button>
    </section>
  );
}