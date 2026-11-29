import type { ScientificModelMeta } from "@/types";

export const GLASSTONE_EDUCATIONAL: ScientificModelMeta = {
  id: "glasstone-educational-v1",
  name: "Glasstone & Dolan scaling (educational approximation)",
  references: [
    "Glasstone, S. and Dolan, P. J. (1977). The Effects of Nuclear Weapons (3rd ed.). U.S. GPO.",
    "FEMA REP-10 / NUWA guidance on emergency planning distances (scaling framework).",
  ],
  assumptions: [
    "Separate scaling law per effect (fireball Y^0.4; blast/thermal/radiation Y^(1/3)).",
    "Airburst height presets adjust blast and thermal distances; surface burst enables fallout.",
    "Wind direction sets fallout ellipse orientation — not full transport modeling.",
    "Standard atmosphere; flat terrain; no urban shielding.",
  ],
  limitations: [
    "No terrain channeling, building hardening, or city canyon propagation.",
    "Fallout extent is a simplified ellipse, not a weather-driven plume.",
    "Radiation band is a broad proxy, not a dose calculation.",
    "Not calibrated to a specific weapon test.",
  ],
  uncertainty: "Distances are order-of-magnitude educational estimates; real outcomes vary widely.",
  provenance: "Glasstone scaling implementation in Ground Zero.",
};

export const VISUAL_MODEL_META: ScientificModelMeta = {
  id: "visual-illustrative-v1",
  name: "Visual mode — simplified bands",
  references: ["Simplified cartographic bands for map readability."],
  assumptions: [
    "Exaggerated ring spacing for map legibility.",
    "Colors encode effect category, not measured intensity.",
    "Cube-root yield scaling with tuned multipliers for classroom clarity.",
  ],
  limitations: [
    "Radii are not suitable for emergency planning or hazard analysis.",
    "Comparisons across yields are qualitative.",
  ],
  uncertainty: "Ring sizes are tuned for clarity on the map, not field measurements.",
  provenance: "Visual mode in Ground Zero.",
};

export function modelForMode(mode: "visual" | "scientific"): ScientificModelMeta {
  return mode === "scientific" ? GLASSTONE_EDUCATIONAL : VISUAL_MODEL_META;
}