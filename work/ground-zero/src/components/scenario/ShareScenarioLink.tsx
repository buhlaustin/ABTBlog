import { useState } from "react";
import { Link2, Check, AlertCircle } from "lucide-react";
import { useScenarioStore } from "@/store/scenarioStore";
import { copyScenarioShareLink, type ShareLinkFailure } from "@/utils/shareUrl";

const FAILURE_COPY: Record<ShareLinkFailure, string> = {
  no_location: "Set a detonation point on the map first.",
  payload_too_large: "This scenario is too large for a link. Shorten the place name or simplify layers.",
  clipboard_blocked: "Copy the link below and share it manually.",
};

export function ShareScenarioLink() {
  const config = useScenarioStore((s) => s.config);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualUrl, setManualUrl] = useState<string | null>(null);

  return (
    <section className="gz-section">
      <button
        type="button"
        className="gz-btn-secondary w-full"
        onClick={() => {
          setError(null);
          setManualUrl(null);
          void copyScenarioShareLink(config).then((result) => {
            if (result.ok) {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2500);
              return;
            }
            setError(FAILURE_COPY[result.reason]);
            if (result.manualUrl) setManualUrl(result.manualUrl);
          });
        }}
      >
        {copied ? <Check size={16} /> : <Link2 size={16} />}
        Copy link to this scenario
      </button>
      <button type="button" tabIndex={-1} className="sr-only" aria-live="assertive">
        {copied ? "Link copied to clipboard." : ""}
      </button>
      {copied && <p className="gz-status-ok text-xs mt-2">Link copied. Shared links open and run when opened.</p>}
      {error && (
        <p className="gz-error text-xs mt-2 flex items-start gap-1" role="alert">
          <AlertCircle size={14} className="shrink-0 mt-0.5" aria-hidden />
          {error}
        </p>
      )}
      {manualUrl && (
        <input
          type="text"
          readOnly
          className="gz-input text-xs mt-2 w-full"
          value={manualUrl}
          aria-label="Share link"
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </section>
  );
}