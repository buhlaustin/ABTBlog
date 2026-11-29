import {
  REAL_WEAPON_PRESETS,
  WEAPON_CATEGORY_LABELS,
  weaponYieldLabel,
  type WeaponCategory,
} from "@/engine/scenario/realWeapons";
import { useScenarioStore } from "@/store/scenarioStore";

const CATEGORY_ORDER: WeaponCategory[] = [
  "historical",
  "us-stockpile",
  "uk-stockpile",
  "russia",
  "france",
  "landmark-test",
  "contemporary-test",
];

export function WeaponLibrary() {
  const presetId = useScenarioStore((s) => s.config.presetId);
  const applyWeapon = useScenarioStore((s) => s.applyWeaponPreset);
  const selected = REAL_WEAPON_PRESETS.find((w) => w.id === presetId);

  return (
    <section className="gz-section gz-weapon-library" aria-label="Real-world weapons">
      <span className="gz-label">Real-world weapons</span>
      <p className="gz-muted text-xs mb-2">
        Nominal yields from open sources; selects scientific mode, burst type, and height-of-burst defaults.
      </p>
      {CATEGORY_ORDER.map((cat) => {
        const items = REAL_WEAPON_PRESETS.filter((w) => w.category === cat);
        if (!items.length) return null;
        return (
          <div key={cat} className="gz-weapon-group">
            <h3 className="gz-weapon-group-title">{WEAPON_CATEGORY_LABELS[cat]}</h3>
            <div className="gz-preset-list">
              {items.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  className={`gz-preset gz-weapon-preset ${presetId === w.id ? "active" : ""}`}
                  onClick={() => applyWeapon(w.id)}
                  title={`${w.note}\n\nYield: ${weaponYieldLabel(w)}\nSource: ${w.yieldSource}`}
                >
                  <span className="gz-weapon-preset-name">{w.label}</span>
                  <span className="gz-weapon-preset-meta">
                    {w.yieldKt >= 1000 ? `${w.yieldKt / 1000} Mt` : `${w.yieldKt} kt`} · {w.burst}
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {selected && (
        <div className="gz-weapon-detail" role="status">
          <p className="gz-weapon-detail-title">
            {selected.label} <span className="gz-muted">({selected.designator})</span>
          </p>
          <p className="gz-muted text-xs">{selected.note}</p>
          <dl className="gz-dl gz-dl-compact text-xs">
            <div>
              <dt>Nominal yield</dt>
              <dd>{weaponYieldLabel(selected)}</dd>
            </div>
            <div>
              <dt>Basis</dt>
              <dd>{selected.yieldSource}</dd>
            </div>
            {selected.deliverySystem && (
              <div>
                <dt>Delivery</dt>
                <dd>{selected.deliverySystem}</dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </section>
  );
}