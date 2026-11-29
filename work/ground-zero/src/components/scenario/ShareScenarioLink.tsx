import { useState } from "react";
import { Link2, Check, AlertCircle } from "lucide-react";
import { useScenarioStore } from "@/store/scenarioStore";
import { copyScenarioShareLink, type ShareLinkFailure } from "@/utils/shareUrl";

const FAILURE_COPY: Record<ShareLinkFailure, string> = {
  no_location: "Set a detonation point on the map first.",
  payload_too_large: "This scenario is too large for a link. Shorten the place name or simplify layers.",
  clipboard_blocked: "Could not copy. Select the address bar and copy manually after we show the link.",
};

export function ShareScenarioLink() {
  const config = useScenarioStore((s) => s.config);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <section className="gz-section">
      <button
        type="button"
        className="gz-btn-secondary w-full"
        onClick={() => {
          setError(null);
          void copyScenarioShareLink(config).then((result) => {
            if (result.ok) {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2500);
              return;
            }
            setError(FAILURE_COPY[result.reason]);
          });
        }}
      >
        {copied ? <Check size={16} /> : <Link2 size={16} />}
        {copied ? "Link copied — opens and runs when shared" : "Copy link to this scenario"}
      </button>
      {error && (
        <p className="gz-error text-xs mt-2 flex items-start gap-1" role="alert">
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          {error}
        </p>
      )}
    </section>
  );
}