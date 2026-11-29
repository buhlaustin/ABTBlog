import type { ReferenceAnchor } from "./glasstoneScaling";
import { GLASSTONE_REFERENCE_ANCHORS } from "./glasstoneScaling";
import { FEMA_REFERENCE_ANCHORS } from "./femaScaling";
import { VISUAL_REFERENCE_ANCHORS } from "@/engine/visual/visualScaling";
import { VISUAL_MODEL_META } from "./registry";
import { FEMA_PLANNING_META } from "./femaPlanningModel";

export type ModelReferenceAnchor =
  | ReferenceAnchor
  | (typeof FEMA_REFERENCE_ANCHORS)[number]
  | (typeof VISUAL_REFERENCE_ANCHORS)[number];

export function referenceAnchorsForModel(modelId: string, mode: "visual" | "scientific"): ModelReferenceAnchor[] {
  if (mode === "visual" || modelId === VISUAL_MODEL_META.id) return [...VISUAL_REFERENCE_ANCHORS];
  if (modelId === FEMA_PLANNING_META.id) return [...FEMA_REFERENCE_ANCHORS];
  return [...GLASSTONE_REFERENCE_ANCHORS];
}