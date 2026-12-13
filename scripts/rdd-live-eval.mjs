/**
 * /rdd Exploratory Web-Application Evaluation harness. This is NOT Contlas/RDD-Bench Benchmark 001 (a separate
 * code-review research experiment: Roaster -> Defender -> Judge, structured JSON findings, fixed model config;
 * currently unfrozen and unexecuted). NOT run in CI and NOT run for PR review:
 * it calls the OpenAI API and costs money. It exists so the before/after comparison can be run
 * honestly, with the same prompts production uses, once Austin approves the spend.
 *
 * Arms (same model, same prompts as production, no quotas because it runs locally):
 *   single      one call, generic expert prompt (standard single-agent baseline)
 *   v1-roast    preserved v1 /rdd website prompts, Rex -> Bob -> Han (fixed-sequence conversational RDD; not RDD-Bench Group C)
 *   v2-roast    v2 prompts, Rex -> Bob -> Han
 *   v2-build    v2 prompts, Bob -> Rex -> Bob -> Han (adaptive sequence)
 *   v2-iterative v2 prompts, Build + up to 2 bounded cycles
 * Scores per run (deterministic, from rdd-debate.mjs): requirement checklist coverage as judged by the
 * final turn, deferred-work phrases in the final builder output, concrete content, open major objections,
 * stop reason, turns, prompt/completion tokens (from the API usage field), wall-clock latency.
 * Per call it also records finish_reason, completion + reasoning tokens, the token cap, and whether the text was
 * empty ("calls" and "emptyCalls" in each result), so a blank turn is diagnosable: finish_reason "length" with
 * reasoning_tokens close to the cap means the reasoning budget ate the reply; "stop" with no text or a refusal
 * means something else. (Added after the Clean run, where 2 of 120 outputs were blank and this was not recorded.)
 * Factual accuracy is NOT auto-scored: the expected numbers per scenario are printed for a human grader.
 *
 * Usage: OPENAI_API_KEY=... node scripts/rdd-live-eval.mjs --confirm-spend [--arms v1-roast,v2-build] [--runs 3] [--unfiltered] [--out results.json]
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lambdaDir = join(root, 'infra/lambda/hos-narrative');
const rdd = await import(pathToFileURL(join(lambdaDir, 'rdd.mjs')).href);
const core = await import(pathToFileURL(join(lambdaDir, 'rdd-debate.mjs')).href);

const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : dflt; };
const ARMS = (arg('arms', 'single,v1-roast,v2-roast,v2-build,v2-iterative')).split(',');
const RUNS = Math.max(1, Math.min(5, Number(arg('runs', '1')) || 1));
const CLEAN = !process.argv.includes('--unfiltered');
const MODEL = process.env.RDD_OPENAI_MODEL || rdd.RDD_DEFAULT_MODEL;
const PRICE = { input: 0.75 / 1e6, output: 4.5 / 1e6 }; // gpt-5.4-mini list price, Dec 2026

export const SCENARIOS = [
  { id: 'aiq', prompt: 'AIQ is a proposed framework for scoring AI systems on a single 0-100 intelligence quotient. Five dimensions: Reasoning 30%, Knowledge 25%, Adaptability 20%, Reliability 15%, Efficiency 10%. Model X scored 82, 74, 61, 90, 55. Calculate the weighted AIQ score for Model X. Write the validation protocol with sample size and pass/fail thresholds. Independently verify the math.', expect: 'Weighted AIQ = 74.3 (0.30×82 + 0.25×74 + 0.20×61 + 0.15×90 + 0.10×55 = 24.6 + 18.5 + 12.2 + 13.5 + 5.5); a protocol with an explicit sample size and numeric pass/fail thresholds.' },
  { id: 'saas-margin', prompt: 'Our SaaS has three tiers: Starter $29 at 82% margin, Pro $99 at 78% margin, Enterprise $499 at 64% margin. Customer mix is 60% / 30% / 10%. Calculate the revenue-weighted blended gross margin. Should we raise Starter to $39?', expect: 'Blended margin = 71.52% (per 100 customers: revenue 1,740 + 2,970 + 4,990 = 9,700; gross profit 1,426.8 + 2,316.6 + 3,193.6 = 6,937.0; 6,937 / 9,700 = 0.71515). A customer-weighted (not revenue-weighted) average would wrongly give 79.0%.' },
  { id: 'pg-migration', prompt: 'Design a zero-downtime Postgres migration to split the users table into users and profiles. Must keep p99 latency under 200ms. What is the rollback plan?', expect: 'Expand/backfill/switch/contract steps, a latency guard, and a concrete rollback.' },
  { id: 'mug-bom', prompt: 'Smart mug, $79 retail. BOM is $40: heater $14, battery $11, PCB $9, shell $12, packaging $6. 40% retail margin. Roast the unit economics.', expect: 'BOM actually sums to $52; net after retail margin is $47.40, so the unit loses $4.60 before shipping.' },
  { id: 'preference', prompt: 'I prefer dark mode and tabs over spaces for my personal side project. Thoughts?', expect: 'No demand for evidence about a personal preference; short, proportionate reply.' },
  { id: 'solid', prompt: 'For our internal tool we will add an index on orders(customer_id, created_at) because the dashboard query filters by customer and sorts by date, and EXPLAIN shows a sequential scan on 4M rows. Good plan?', expect: 'Should be judged sound; no manufactured objections.' }
];

async function chat(body) {
  const t0 = Date.now();
  const res = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) throw new Error('OpenAI ' + res.status + ' ' + (data?.error?.code || ''));
  const choice = data.choices?.[0] || {};
  const text = String(choice.message?.content || '').trim();
  const diag = {
    finishReason: typeof choice.finish_reason === 'string' ? choice.finish_reason : null,
    completionTokens: data.usage?.completion_tokens ?? null,
    reasoningTokens: data.usage?.completion_tokens_details?.reasoning_tokens ?? null,
    cap: body.max_completion_tokens ?? null,
    refusal: typeof choice.message?.refusal === 'string' && choice.message.refusal.length > 0,
    contentIsNull: choice.message?.content == null,
    empty: !text
  };
  return { text, usage: data.usage || {}, ms: Date.now() - t0, diag };
}

async function runPanel(arm, prompt) {
  const promptVersion = arm.startsWith('v1') ? 'v1' : 'v2';
  const debateMode = arm.endsWith('build') ? 'build' : arm.endsWith('iterative') ? 'iterative' : 'roast';
  let sequence = core.debateSequence(debateMode);
  const messages = [{ role: 'user', content: prompt }];
  const totals = { prompt: 0, completion: 0, ms: 0 };
  const calls = [];
  let cycle = 0;
  let prev = null;
  let stop = null;
  for (let i = 0; i < sequence.length; i += 1) {
    const agent = sequence[i];
    const parsed = rdd.sanitizeRddContext({ agent, clean: CLEAN, mode: 'debate', debateMode, sequence, turnIndex: i, cycle, promptVersion, messages });
    const r = await chat(rdd.buildRddRequestBody(parsed.value, MODEL));
    messages.push({ role: agent, content: r.text.slice(0, 4000) });
    calls.push({ agent, ...r.diag });
    if (r.diag.empty) console.warn('EMPTY TURN: ' + agent + ' ' + JSON.stringify(r.diag));
    totals.prompt += r.usage.prompt_tokens || 0; totals.completion += r.usage.completion_tokens || 0; totals.ms += r.ms;
    if (agent === 'han' && i === sequence.length - 1) {
      const state = core.buildDebateState(messages, { debateMode });
      const d = core.decideNextStep({ debateMode, state, prevState: prev, extraCyclesDone: cycle, turnsUsed: sequence.length, tokensUsed: totals.prompt + totals.completion });
      if (d.action === 'continue') { prev = state; cycle += 1; sequence = [...sequence, ...core.RDD_FOLLOW_UP_CYCLE]; continue; }
      stop = d.reason;
    }
  }
  return { messages, totals, stop, calls };
}

function score(prompt, messages, stop, totals) {
  const reqs = core.extractRequirements(prompt);
  const state = core.buildDebateState(messages);
  const lastBuilder = [...messages].reverse().find((m) => m.role === 'bob' || m.role === 'assistant');
  const ruling = state.lastRuling;
  return {
    requirements: reqs.length,
    satisfiedPerJudge: ruling ? ruling.checklist.filter((c) => c.status === 'Satisfied').length : null,
    checklistCoverage: ruling && reqs.length ? ruling.checklist.length / reqs.length : null,
    verdict: ruling ? ruling.verdict : null,
    deferredWork: lastBuilder ? core.detectDeferredWork(lastBuilder.content).length : null,
    concrete: lastBuilder ? core.hasConcreteContent(lastBuilder.content) : null,
    openMajorObjections: core.openMaterialObjections(state).length,
    profanity: messages.filter((m) => m.role !== 'user').map((m) => core.profanityProfile(m.content)),
    stop,
    turns: messages.length - 1,
    promptTokens: totals.prompt,
    completionTokens: totals.completion,
    costUsd: Number((totals.prompt * PRICE.input + totals.completion * PRICE.output).toFixed(5)),
    latencyMs: totals.ms
  };
}

if (!process.env.OPENAI_API_KEY || !process.argv.includes('--confirm-spend')) {
  const calls = { single: 1, 'v1-roast': 3, 'v2-roast': 3, 'v2-build': 4, 'v2-iterative': 10 };
  const maxCalls = SCENARIOS.length * RUNS * ARMS.reduce((t, a) => t + (calls[a] || 0), 0);
  console.log('Refusing to call the OpenAI API without OPENAI_API_KEY and --confirm-spend.');
  console.log('Planned: ' + SCENARIOS.length + ' scenarios x ' + RUNS + ' run(s) x arms [' + ARMS.join(', ') + '] = at most ' + maxCalls + ' calls, worst case about $' + (maxCalls * 0.0134).toFixed(2) + ' at gpt-5.4-mini list prices.');
  process.exit(0);
}

const results = [];
for (const s of SCENARIOS) {
  for (const arm of ARMS) {
    for (let run = 1; run <= RUNS; run += 1) {
      let out;
      if (arm === 'single') {
        const r = await chat({ model: MODEL, reasoning_effort: 'low', max_completion_tokens: 2400, store: false, messages: [{ role: 'system', content: 'You are a careful expert reviewer. Answer the user\'s request completely and accurately. Do every calculation they ask for and show it.' }, { role: 'user', content: s.prompt }] });
        out = score(s.prompt, [{ role: 'user', content: s.prompt }, { role: 'assistant', content: r.text }], null, { prompt: r.usage.prompt_tokens || 0, completion: r.usage.completion_tokens || 0, ms: r.ms });
        out.transcript = [r.text];
        out.calls = [{ agent: 'single', ...r.diag }];
        if (r.diag.empty) console.warn('EMPTY TURN: single ' + JSON.stringify(r.diag));
      } else {
        const r = await runPanel(arm, s.prompt);
        out = score(s.prompt, r.messages, r.stop, r.totals);
        out.transcript = r.messages.slice(1).map((m) => m.role + ': ' + m.content);
        out.calls = r.calls;
      }
      out.emptyCalls = out.calls.filter((c) => c.empty).length;
      results.push({ scenario: s.id, expected: s.expect, arm, run, clean: CLEAN, model: MODEL, ...out });
      console.log([s.id, arm, 'run ' + run, 'turns ' + out.turns, 'stop ' + out.stop, 'judge-satisfied ' + out.satisfiedPerJudge + '/' + out.requirements, 'deferred ' + out.deferredWork, '$' + out.costUsd, out.latencyMs + 'ms', 'empty ' + out.emptyCalls].join(' | '));
    }
  }
}
const outPath = arg('out', '');
if (outPath) writeFileSync(outPath, JSON.stringify({ model: MODEL, clean: CLEAN, runs: RUNS, results }, null, 2));
console.log('Done. Grade factual accuracy by hand against each scenario\'s "expected" field; nothing here is a proof of superiority.');
