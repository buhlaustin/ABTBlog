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
    "Wind from (degrees) sets downwind fallout plume direction; wind speed lengthens the plume.",
    "Real-world weapon presets set nominal unclassified yields; radii are not warhead-specific hydro models.",
    "Standard atmosphere; flat terrain; unobstructed line of sight.",
  ],
  limitations: [
    "Flat earth-surface geometry; no urban canyon or ridge shielding in this version.",
    "Fallout plume is a simplified downwind cone, not a full transport model; hourly weather is not simulated.",
    "Radiation band reports distance scaling, not absorbed dose in sieverts.",
  ],
  uncertainty: "Distances are order-of-magnitude educational estimates; real outcomes vary with weapon, height, and environment.",
  provenance: "Glasstone scaling implementation in Ground Zero.",
};

export const VISUAL_MODEL_META: ScientificModelMeta = {
  id: "visual-illustrative-v1",
  name: "Visual mode — simplified bands",
  references: ["Simplified cartographic bands for map readability."],
  assumptions: [
    "Exaggerated ring spacing for map legibility.",
    "Colors encode effect category on the map.",
    "Same effect families as Scientific mode with a readability multiplier.",
  ],
  limitations: [
    "Ring spacing is tuned for classroom map reading.",
    "Yield comparisons emphasize qualitative size change.",
  ],
  uncertainty: "Ring sizes prioritize clarity on the map alongside scaled anchors.",
  provenance: "Visual mode in Ground Zero.",
};

export function modelForMode(mode: "visual" | "scientific"): ScientificModelMeta {
  return mode === "scientific" ? GLASSTONE_EDUCATIONAL : VISUAL_MODEL_META;
}