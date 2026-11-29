import { useEffect, useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import { searchPlaces } from "@/services/geocoding/nominatim";
import { parseCoordinatesDetailed } from "@/engine/scenario/validation";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useScenarioStore } from "@/store/scenarioStore";

const COORD_ERROR = "Could not parse coordinates.";

export function LocationSearch() {
  const setLocation = useScenarioStore((s) => s.setLocation);
  const setLocationFromMap = useScenarioStore((s) => s.setLocationFromMap);
  const location = useScenarioStore((s) => s.config.location);
  const [query, setQuery] = useState("");
  const [manual, setManual] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<Awaited<ReturnType<typeof searchPlaces>>>([]);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [coordError, setCoordError] = useState<string | null>(null);
  const [coordNotice, setCoordNotice] = useState<string | null>(null);
  const debounced = useDebouncedValue(query, 450);

  useEffect(() => {
    if (debounced.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setGeoError(null);
    searchPlaces(debounced)
      .then((rows) => {
        if (!cancelled) setSuggestions(rows);
      })
      .catch(() => {
        if (!cancelled) setGeoError("Geocoder unavailable. Try manual coordinates.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const applyManual = () => {
    const out = parseCoordinatesDetailed(manual);
    if (!out.ok) {
      setCoordNotice(null);
      setCoordError(COORD_ERROR);
      return;
    }
    setCoordError(null);
    setCoordNotice(
      out.adjusted ? "Latitude was adjusted to fit the map projection." : null
    );
    setLocation(out.point);
  };

  return (
    <div className="gz-section">
      <label className="gz-label" htmlFor="gz-search">
        Location search
      </label>
      <div className="gz-search-row">
        <Search size={16} aria-hidden />
        <input
          id="gz-search"
          className="gz-input"
          placeholder="City, address, landmark…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
        {loading && <Loader2 size={16} className="gz-spin" aria-label="Searching" />}
      </div>
      {geoError && <p className="gz-error">{geoError}</p>}
      {suggestions.length > 0 && (
        <ul className="gz-suggestions" role="listbox">
          {suggestions.map((s) => (
            <li key={`${s.lat}-${s.lon}`}>
              <button
                type="button"
                className="gz-suggestion"
                onClick={() => {
                  setLocationFromMap(
                    { lat: s.lat, lon: s.lon, label: s.displayName },
                    { flyZoom: 10 }
                  );
                  setQuery(s.displayName);
                  setSuggestions([]);
                }}
              >
                {s.displayName}
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="gz-label mt-3" htmlFor="gz-coords">
        Manual coordinates (lat, lon)
      </label>
      <input
        id="gz-coords"
        className="gz-input"
        placeholder="e.g. 40.7128, -74.0060"
        value={manual}
        onChange={(e) => setManual(e.target.value)}
        aria-invalid={coordError ? true : undefined}
        aria-describedby={coordError ? "gz-coord-error" : undefined}
        onKeyDown={(e) => {
          if (e.key === "Enter") applyManual();
        }}
      />
      <button type="button" className="gz-btn-secondary mt-2 w-full" onClick={applyManual}>
        Apply coordinates
      </button>
      <div aria-live="polite" className="min-h-[1.25rem]">
        {coordError && (
          <p id="gz-coord-error" className="gz-error mt-2">
            {coordError}
          </p>
        )}
        {coordNotice && !coordError && (
          <p className="gz-muted text-xs mt-2">{coordNotice}</p>
        )}
      </div>
      {location && (
        <p className="gz-coord-display">
          <MapPin size={14} aria-hidden />
          {location.lat.toFixed(5)}, {location.lon.toFixed(5)}
        </p>
      )}
    </div>
  );
}