import { findWeaponPreset, weaponYieldLabel } from "@/engine/scenario/realWeapons";
import { useScenarioStore } from "@/store/scenarioStore";

/** Sidebar of references for the selected weapon preset (scientific transparency). */
export function WeaponReferencesCollapsible() {
  const presetId = useScenarioStore((s) => s.config.presetId);
  const weapon = findWeaponPreset(presetId);
  if (!weapon) return null;

  return (
    <details className="gz-weapon-refs">
      <summary className="gz-label cursor-pointer">Sources &amp; assumptions</summary>
      <p className="gz-muted text-xs mt-1">
        Simulated at <strong>{weapon.yieldKt} kt</strong> ({weaponYieldLabel(weapon)}). Rings remain
        order-of-magnitude planning models — not device-specific hydro calculations.
      </p>
      <ul className="gz-ref-list">
        {weapon.references.map((url) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noreferrer noopener" className="text-sky-400 hover:underline">
              {url.replace(/^https?:\/\//, "").slice(0, 72)}
              {url.length > 80 ? "…" : ""}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}