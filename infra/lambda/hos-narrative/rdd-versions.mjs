/**
 * RDD prompt-version router (/rdd). Three implementations stay intact and selectable:
 *   v1  frozen /rdd web-app v1 baseline (rdd-prompts-v1.mjs), Roast only
 *   v2  the v2 prompts and debate core (rdd.mjs, rdd-debate.mjs), byte-identical to main before v3
 *   v3  intent-aware behavior (rdd-prompts-v3.mjs, rdd-debate-v3.mjs)
 *
 * Selection: context.promptVersion 'v1' or 'v2' picks that version explicitly; anything else
 * (missing, 'v3', unknown) gets the production default, which is v3.
 * rdd.mjs itself is not edited: its sanitizer maps every non-v1 request to 'v2', so this router
 * re-labels the sanitized value with the version that will actually answer it.
 */
import * as v2 from './rdd.mjs';
import * as v3 from './rdd-prompts-v3.mjs';

// Everything else (limits, stores, upstream helpers, log meta) is shared and comes straight from rdd.mjs.
export * from './rdd.mjs';

export const RDD_PROMPT_VERSIONS = Object.freeze(['v1', 'v2', 'v3']);
export const RDD_DEFAULT_PROMPT_VERSION = 'v3';

/** The version a request will be answered with. */
export function resolvePromptVersion(requested) {
  return requested === 'v1' || requested === 'v2' ? requested : RDD_DEFAULT_PROMPT_VERSION;
}

/** Same contract as rdd.mjs sanitizeRddContext, with value.promptVersion set to the resolved version. */
export function sanitizeRddContext(context, limits = v2.RDD_LIMITS) {
  const parsed = v2.sanitizeRddContext(context, limits);
  if (!parsed.ok) return parsed;
  const requested = context && typeof context === 'object' ? context.promptVersion : undefined;
  return { ok: true, value: { ...parsed.value, promptVersion: resolvePromptVersion(requested) } };
}

const isV3 = (value) => value && value.promptVersion === 'v3';

export function buildRddSystemPrompt(agent, opts = {}) {
  const version = resolvePromptVersion(opts.promptVersion);
  if (version === 'v3') return v3.buildRddSystemPrompt(agent, opts);
  return v2.buildRddSystemPrompt(agent, { ...opts, promptVersion: version });
}

export function buildRddMessages(value) {
  return isV3(value) ? v3.buildRddMessages(value) : v2.buildRddMessages(value);
}

export function buildRddRequestBody(value, model = v2.RDD_DEFAULT_MODEL, limits = v2.RDD_LIMITS) {
  return { ...v2.buildRddRequestBody(value, model, limits), messages: buildRddMessages(value) };
}

/** Same upstream call as rdd.mjs callRddOpenAI, with the request body built for the resolved version. */
export async function callRddOpenAI(apiKey, value, { fetchImpl = fetch, model } = {}) {
  if (!isV3(value)) return v2.callRddOpenAI(apiKey, value, { fetchImpl, model });
  const res = await fetchImpl('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + apiKey, 'content-type': 'application/json' },
    body: JSON.stringify(buildRddRequestBody(value, model || v2.RDD_DEFAULT_MODEL))
  });
  if (!res.ok) {
    let code = 'http_error';
    try {
      const body = await res.json();
      const c = body?.error?.code || body?.error?.type;
      if (typeof c === 'string' && /^[a-z0-9_.-]{1,60}$/i.test(c)) code = c;
    } catch {
      /* ignore */
    }
    throw new v2.RddUpstreamError(res.status, code);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) {
    const diag = v2.emptyReplyDiag(data);
    const code = diag.finishReason === 'length' ? 'empty_length' : diag.refusal || diag.finishReason === 'content_filter' ? 'empty_refusal' : 'empty';
    throw new v2.RddUpstreamError(502, code, diag);
  }
  return text.trim().replace(/^\**(rex|bob|han)\**\s*:\s*/i, '').slice(0, 4000);
}

/** Version id for logs and responses (always one of v1, v2, v3). */
export function versionIdOf(value) {
  return value && RDD_PROMPT_VERSIONS.includes(value.promptVersion) ? value.promptVersion : 'unknown';
}
