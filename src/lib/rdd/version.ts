import * as v2 from "../../../infra/lambda/hos-narrative/rdd-debate.mjs";
import * as v3 from "../../../infra/lambda/hos-narrative/rdd-debate-v3.mjs";

/**
 * Which RDD implementation the browser runs. The server picks the matching prompts from the
 * promptVersion this client sends (infra/lambda/hos-narrative/rdd-versions.mjs).
 *   v3 (default) intent-aware behavior
 *   v2 the previous implementation, kept selectable for comparisons: NEXT_PUBLIC_RDD_PROMPT_VERSION=v2
 * The v1 baseline is server-side only (frozen prompts, Roast order) and is not a browser setting.
 */
export type RddClientPromptVersion = "v2" | "v3";

export const RDD_CLIENT_PROMPT_VERSION: RddClientPromptVersion =
  process.env.NEXT_PUBLIC_RDD_PROMPT_VERSION === "v2" ? "v2" : "v3";

/** True when the intent-aware (v3) client behavior applies. */
export const RDD_INTENT_AWARE = RDD_CLIENT_PROMPT_VERSION === "v3";

/** The debate core for the selected version (same functions, v2 or v3 behavior). */
export const rddCore: typeof v3 = RDD_INTENT_AWARE ? v3 : (v2 as unknown as typeof v3);
