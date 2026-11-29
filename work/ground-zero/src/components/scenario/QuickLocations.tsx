import { MapPinned } from "lucide-react";
import { QUICK_LOCATIONS } from "@/engine/scenario/locationPresets";
import { useScenarioStore } from "@/store/scenarioStore";

export function QuickLocations() {
  const setLocationFromMap = useScenarioStore((s) => s.setLocationFromMap);
  const current = useScenarioStore((s) => s.config.location);

  return (
    <section className="gz-section">
      <span className="gz-label">Quick locations</span>
      <div className="gz-preset-list">
        {QUICK_LOCATIONS.map((loc) => (
          <button
            key={loc.id}
            type="button"
            className={`gz-preset ${
              current?.lat === loc.lat && current?.lon === loc.lon ? "active" : ""
            }`}
            onClick={() =>
              setLocationFromMap({ lat: loc.lat, lon: loc.lon, label: loc.label }, { flyZoom: 10 })
            }
          >
            <MapPinned size={12} className="inline mr-1" aria-hidden />
            {loc.label}
          </button>
        ))}
      </div>
    </section>
  );
}