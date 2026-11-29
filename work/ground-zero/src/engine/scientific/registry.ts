import type { ScientificModelMeta } from "@/types";

export const GLASSTONE_EDUCATIONAL: ScientificModelMeta = {
  id: "glasstone-educational-v1",
  name: "Glasstone & Dolan scaling (educational approximation)",
  references: [
    "Glasstone, S. and Dolan, P. J. (1977). The Effects of Nuclear Weapons (3rd ed.). U.S. GPO.",
    "FEMA REP-10 / NUWA guidance on emergency planning distances (scaling framework).",
  ],
  assumptions: [
    "Spherical symmetry; ideal burst height for airburst unless surface is selected.",
    "Radii scaled from documented 1 kt reference distances via cube-root of yield (Y^(1/3)).",
    "Standard atmosphere; unobstructed terrain; no local shielding or weather.",
    "No weapon design, delivery, or targeting parameters.",
  ],
  limitations: [
    "Does not model terrain channeling, building hardening, or urban canyon effects.",
    "Fallout is highly weather- and burst-dependent; shown as broad educational band only.",
    "Not calibrated to any specific device or test.",
  ],
  uncertainty: "Distances are order-of-magnitude educational estimates; real outcomes vary widely.",
  provenance: "Implemented as open formulas in-repo; not a government operational model.",
};

export const VISUAL_MODEL_META: ScientificModelMeta = {
  id: "visual-illustrative-v1",
  name: "Visual mode — simplified illustrative bands",
  references: ["Cartographic teaching visualization (ABT Lab; not validated science)."],
  assumptions: [
    "Exaggerated ring spacing for map legibility.",
    "Colors encode effect category, not measured intensity.",
    "Cube-root yield scaling with tuned multipliers for classroom clarity.",
  ],
  limitations: [
    "Radii are not suitable for emergency planning or hazard analysis.",
    "Comparisons across yields are qualitative.",
  ],
  uncertainty: "Illustrative only — do not cite these distances as measured effects.",
  provenance: "Visual pathway in Ground Zero sim engine.",
};

export function modelForMode(mode: "visual" | "scientific"): ScientificModelMeta {
  return mode === "scientific" ? GLASSTONE_EDUCATIONAL : VISUAL_MODEL_META;
}