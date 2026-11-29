import type { AirburstHeight } from "@/types";
import { SegmentedOption } from "@/components/controls/SegmentedOption";
import { useScenarioStore } from "@/store/scenarioStore";

const HEIGHT_OPTIONS: { id: AirburstHeight; label: string }[] = [
  { id: "low", label: "Low air" },
  { id: "optimal", label: "Mid air" },
  { id: "high", label: "High air" },
];

export function WindHeightControls() {
  const config = useScenarioStore((s) => s.config);
  const setWind = useScenarioStore((s) => s.setWindDirectionDeg);
  const setWindSpeed = useScenarioStore((s) => s.setWindSpeedKmh);
  const setHeight = useScenarioStore((s) => s.setAirburstHeight);

  return (
    <>
      <section className="gz-section">
        <label className="gz-label" htmlFor="gz-wind">
          Wind from (degrees)
        </label>
        <p className="gz-muted text-xs">
          Fallout plume extends <strong>downwind</strong> (opposite the wind-from direction) on surface bursts.
        </p>
        <input
          id="gz-wind"
          type="range"
          min={0}
          max={359}
          value={config.windDirectionDeg}
          className="gz-range"
          onChange={(e) => setWind(Number(e.target.value))}
        />
        <p className="gz-muted text-xs text-center">{Math.round(config.windDirectionDeg)}° from north</p>
      </section>
      <section className="gz-section">
        <label className="gz-label" htmlFor="gz-wind-speed">
          Wind speed (km/h)
        </label>
        <p className="gz-muted text-xs">Stronger wind lengthens downwind fallout on surface bursts.</p>
        <input
          id="gz-wind-speed"
          type="range"
          min={0}
          max={150}
          value={config.windSpeedKmh}
          className="gz-range"
          onChange={(e) => setWindSpeed(Number(e.target.value))}
        />
        <p className="gz-muted text-xs text-center">{Math.round(config.windSpeedKmh)} km/h</p>
      </section>
      <section className="gz-section">
        <span className="gz-label">Airburst height</span>
        <p className="gz-muted text-xs">Applies when burst type is air.</p>
        <div className="gz-segmented" role="radiogroup" aria-label="Airburst height">
          {HEIGHT_OPTIONS.map((o) => (
            <SegmentedOption
              key={o.id}
              name="gz-airburst-height"
              label={o.label}
              selected={config.airburstHeight === o.id}
              disabled={config.burst === "surface"}
              onSelect={() => setHeight(o.id)}
            />
          ))}
        </div>
      </section>
    </>
  );
}