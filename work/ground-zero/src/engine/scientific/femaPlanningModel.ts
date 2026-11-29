export { computeFemaPlanningZones } from "./femaScaling";

export const FEMA_PLANNING_META = {
  id: "fema-planning-v1",
  name: "FEMA / REP-style planning distances (educational)",
  references: [
    "FEMA REP-10 Appendix — planning distance framework (educational scaling only).",
    "NUREG / FEMA guidance on prompt protective action zones (conceptual).",
  ],
  assumptions: [
    "Separate 1 kt planning anchors per effect; cube-root yield scaling.",
    "Airburst height presets adjust blast and thermal rings.",
    "Fallout ellipse oriented by wind control; not meteorological transport.",
    "Flat terrain; no local shielding.",
  ],
  limitations: [
    "Not suitable for emergency response decisions.",
    "Does not replace official Protective Action Zone analyses.",
  ],
  uncertainty: "Planning proxies vary by jurisdiction; treat as order-of-magnitude education.",
  provenance: "FEMA-style planning distances in Ground Zero.",
};