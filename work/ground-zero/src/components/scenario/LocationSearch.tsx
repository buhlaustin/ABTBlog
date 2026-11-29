import { useEffect, useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import { searchPlaces } from "@/services/geocoding/nominatim";
import { parseCoordinates } from "@/engine/scenario/validation";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useScenarioStore } from "@/store/scenarioStore";

export function LocationSearch() {
  const setLocation = useScenarioStore((s) => s.setLocation);
  const location = useScenarioStore((s) => s.config.location);
  const [query, setQuery] = useState("");
  const [manual, setManual] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<Awaited<ReturnType<typeof searchPlaces>>>([]);
  const [error, setError] = useState<string | null>(null);
  const debounced = useDebouncedValue(query, 450);

  useEffect(() => {
    if (debounced.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    searchPlaces(debounced)
      .then((rows) => {
        if (!cancelled) setSuggestions(rows);
      })
      .catch(() => {
        if (!cancelled) setError("Geocoder unavailable. Try manual coordinates.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debounced]);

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
      {error && <p className="gz-error">{error}</p>}
      {suggestions.length > 0 && (
        <ul className="gz-suggestions" role="listbox">
          {suggestions.map((s) => (
            <li key={`${s.lat}-${s.lon}`}>
              <button
                type="button"
                className="gz-suggestion"
                onClick={() => {
                  setLocation({ lat: s.lat, lon: s.lon, label: s.displayName });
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
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            const pt = parseCoordinates(manual);
            if (pt) setLocation(pt);
          }
        }}
      />
      <button
        type="button"
        className="gz-btn-secondary mt-2 w-full"
        onClick={() => {
          const pt = parseCoordinates(manual);
          if (!pt) setError("Could not parse coordinates.");
          else {
            setError(null);
            setLocation(pt);
          }
        }}
      >
        Apply coordinates
      </button>
      {location && (
        <p className="gz-coord-display">
          <MapPin size={14} aria-hidden />
          {location.lat.toFixed(5)}, {location.lon.toFixed(5)}
        </p>
      )}
    </div>
  );
}