import { Loader2, Play, RotateCcw, FlaskConical, Eye } from "lucide-react";
import { HYPOTHETICAL_PRESETS, YIELD_OPTIONS_KT } from "@/engine/scenario/defaults";
import { findWeaponPreset } from "@/engine/scenario/realWeapons";
import { formatYield } from "@/engine/scenario/yieldFormat";
import { WeaponLibrary } from "./WeaponLibrary";
import { WeaponReferencesCollapsible } from "./WeaponDetailPanel";
import { useScenarioStore } from "@/store/scenarioStore";
import { useSimulation } from "@/hooks/useSimulation";
import { ScientificModelSelect } from "@/components/controls/ScientificModelSelect";
import { PlacementNudge } from "@/components/controls/PlacementNudge";
import { HelpPanel } from "@/components/controls/HelpPanel";
import { LocationSearch } from "./LocationSearch";
import { QuickLocations } from "./QuickLocations";
import { ScenarioImport } from "./ScenarioImport";
import { ShareScenarioLink } from "./ShareScenarioLink";
import { WindHeightControls } from "./WindHeightControls";
import { SegmentedOption } from "@/components/controls/SegmentedOption";

export function ScenarioSidebar() {
  const config = useScenarioStore((s) => s.config);
  const errors = useScenarioStore((s) => s.errors);
  const status = useScenarioStore((s) => s.status);
  const populationLoading = useScenarioStore((s) => s.populationLoading);
  const setMode = useScenarioStore((s) => s.setMode);
  const setYield = useScenarioStore((s) => s.setYield);
  const setBurst = useScenarioStore((s) => s.setBurst);
  const applyPreset = useScenarioStore((s) => s.applyPreset);
  const reset = useScenarioStore((s) => s.reset);
  const { runWithPopulation } = useSimulation();

  const busy = status === "running" || populationLoading;
  const canRun = Boolean(config.location);
  const activeWeapon = findWeaponPreset(config.presetId);
  const yieldInMenu = YIELD_OPTIONS_KT.includes(config.yieldKt);

  return (
    <aside className="gz-sidebar gz-sidebar-left" aria-label="Scenario configuration">
      <header className="gz-sidebar-head">
        <h1>Ground Zero</h1>
      </header>
      <LocationSearch />
      <QuickLocations />
      <ScenarioImport />
      <HelpPanel />
      <section className="gz-section">
        <PlacementNudge />
      </section>
      <section className="gz-section">
        <span className="gz-label">Simulation mode</span>
        <div className="gz-segmented" role="radiogroup" aria-label="Simulation mode">
          <SegmentedOption
            name="gz-mode"
            label="Visual"
            selected={config.mode === "visual"}
            onSelect={() => setMode("visual")}
          >
            <Eye size={14} aria-hidden />
          </SegmentedOption>
          <SegmentedOption
            name="gz-mode"
            label="Scientific"
            selected={config.mode === "scientific"}
            onSelect={() => setMode("scientific")}
          >
            <FlaskConical size={14} aria-hidden />
          </SegmentedOption>
        </div>
      </section>
      <ScientificModelSelect />
      <WeaponLibrary />
      <WeaponReferencesCollapsible />
      <section className="gz-section">
        <label className="gz-label" htmlFor="gz-yield">
          Custom yield (kt TNT equivalent)
        </label>
        <select
          id="gz-yield"
          className="gz-input"
          value={String(config.yieldKt)}
          onChange={(e) => setYield(Number(e.target.value))}
        >
          {!yieldInMenu && (
            <option value={String(config.yieldKt)}>
              {formatYield(config.yieldKt)}
              {activeWeapon ? ` · ${activeWeapon.label}` : ""}
            </option>
          )}
          {YIELD_OPTIONS_KT.map((kt) => (
            <option key={kt} value={String(kt)}>
              {formatYield(kt)}
            </option>
          ))}
        </select>
        <p className="gz-muted text-xs mt-1">
          {activeWeapon ? (
            <>
              Weapon: <strong className="text-slate-300">{activeWeapon.label}</strong> at{" "}
              {formatYield(config.yieldKt)}. Change yield to leave preset.
            </>
          ) : (
            <>
              Selected: {formatYield(config.yieldKt)} ({config.yieldKt.toLocaleString()} kt)
            </>
          )}
        </p>
      </section>
      <section className="gz-section">
        <span className="gz-label">Burst type</span>
        <div className="gz-segmented" role="radiogroup" aria-label="Burst type">
          <SegmentedOption
            name="gz-burst"
            label="Air"
            selected={config.burst === "air"}
            onSelect={() => setBurst("air")}
          />
          <SegmentedOption
            name="gz-burst"
            label="Surface"
            selected={config.burst === "surface"}
            onSelect={() => setBurst("surface")}
          />
        </div>
      </section>
      <WindHeightControls />
      <section className="gz-section">
        <span className="gz-label">Generic scenarios</span>
        <div className="gz-preset-list">
          {HYPOTHETICAL_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`gz-preset ${config.presetId === p.id ? "active" : ""}`}
              onClick={() => applyPreset(p.yieldKt, p.burst, p.id)}
              title={p.note}
            >
              {p.label}
            </button>
          ))}
        </div>
      </section>
      <ShareScenarioLink />
      {errors.length > 0 && (
        <div className="gz-error-box" role="alert">
          {errors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      )}
      <div className="gz-actions">
        <button
          type="button"
          className="gz-btn-primary"
          disabled={busy || !canRun}
          aria-disabled={busy || !canRun}
          onClick={() => void runWithPopulation()}
        >
          {busy ? <Loader2 size={16} className="gz-spin" /> : <Play size={16} />}
          {populationLoading ? "Loading population…" : "Run simulation"}
        </button>
        {!canRun && (
          <p className="gz-muted text-xs">Set a detonation point on the map, search, or coordinates to run.</p>
        )}
        <button type="button" className="gz-btn-secondary" onClick={reset}>
          <RotateCcw size={16} /> Reset scenario
        </button>
        <p className="gz-muted text-xs">Shortcuts: Ctrl/Cmd+Enter run · R recenter · Esc reset</p>
      </div>
    </aside>
  );
}