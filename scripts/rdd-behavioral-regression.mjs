/**
 * RDD v2 behavioral regression suite (npm run test:rdd-behavior). Offline and deterministic:
 * OpenAI (fetch) and DynamoDB are mocked, the real browser client (src/lib/rdd/*) talks to the real
 * Lambda handler in-process, exactly like scripts/rdd-smoke.mjs section 8.
 *
 * WHAT THIS PROVES (and what it does not):
 *  - It checks the CONTRACT around the model: which agent speaks when (orchestration), what each agent
 *    is told (prompt directives), what each agent can see (artifacts, objection ledger, requirement
 *    checklist, prior verdicts), how the app tracks state, when it stops and why, and the deterministic
 *    detectors used to score replies (deferred work, concrete content, profanity calibration).
 *  - Model replies are SCRIPTED fixtures. AIQ fixtures are reconstructed from Austin & ChatTrude's
 *    written findings (four rounds of live testing), not verbatim transcripts. Non-AIQ scenarios guard
 *    against overfitting. Passing this suite does NOT show that gpt-5.4-mini behaves better; that needs
 *    the live comparison in scripts/rdd-live-eval.mjs (costs money, never runs in CI).
 *
 * Every case has: input, expected behavior, a failure example, and explicit pass/fail criteria.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lambdaDir = join(root, 'infra/lambda/hos-narrative');
for (const k of ['RDD_USAGE_TABLE', 'ALLOWED_ORIGIN', 'OPENAI_MODEL', 'AWS_LAMBDA_FUNCTION_NAME', 'ORIGIN_VERIFY_SECRET', 'RDD_IP_SALT', 'RDD_PER_IP_HOURLY_LIMIT', 'RDD_DAILY_LIMIT', 'OPENAI_SECRET_ARN', 'OPENAI_SECRET_NAME', 'RDD_OPENAI_MODEL', 'RDD_OWNER_BYPASS_TOKEN']) delete process.env[k];
process.env.ALLOWED_ORIGINS = 'https://austinbuhltech.com';

const rddV2 = await import(pathToFileURL(join(lambdaDir, 'rdd.mjs')).href);
const rdd = await import(pathToFileURL(join(lambdaDir, 'rdd-versions.mjs')).href); // production default = v3
const core = await import(pathToFileURL(join(lambdaDir, 'rdd-debate.mjs')).href);
const v1 = await import(pathToFileURL(join(lambdaDir, 'rdd-prompts-v1.mjs')).href);
const lambda = await import(pathToFileURL(join(lambdaDir, 'index.mjs')).href);
const fx = await import(pathToFileURL(join(root, 'scripts/rdd-fixtures.mjs')).href);
const api = await tsImport('../src/lib/rdd/api.ts', import.meta.url);
const ctxMod = await tsImport('../src/lib/rdd/context.ts', import.meta.url);
const orch = await tsImport('../src/lib/rdd/orchestrator.ts', import.meta.url);
const routing = await tsImport('../src/lib/rdd/routing.ts', import.meta.url);
const roundMod = await tsImport('../src/lib/rdd/round.ts', import.meta.url);

/* ------------------------------------------------------------------ */
/* Harness                                                             */
/* ------------------------------------------------------------------ */
const queues = { rex: [], bob: [], han: [] };
let requests = [];
let wireBytes = [];
let fixedIp = null;
let ipSeq = 0;
const DEFAULTS = {
  rex: 'No material objections.',
  bob: '**Completed work:** nothing new needed.\n**Open recommendations:** none.',
  han: '**Verdict:** Sound\n**Checklist:** none detected; judged against the user\'s evident main ask\n**Open objections:** none\n**Stop:** COMPLETE'
};
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith('https://api.openai.com/')) {
    const body = JSON.parse(init.body);
    const user = body.messages[1].content;
    const agent = (user.match(/You are (Rex|Bob|Han)\. Write your next message now\.$/) || [])[1].toLowerCase();
    requests.push({ agent, system: body.messages[0].content, user, maxTokens: body.max_completion_tokens });
    const next = queues[agent].shift();
    if (next instanceof Error) return new Response(JSON.stringify({ error: { code: 'server_error' } }), { status: 500 });
    if (next && typeof next === 'object' && next.raw) return new Response(JSON.stringify(next.raw), { status: 200 });
    return new Response(JSON.stringify({ choices: [{ message: { content: next ?? DEFAULTS[agent] } }] }), { status: 200 });
  }
  wireBytes.push(Buffer.byteLength(init.body));
  const res = await lambda.handler({
    requestContext: { http: { method: 'POST', sourceIp: fixedIp || '198.18.' + (Math.floor(++ipSeq / 250) % 250) + '.' + (ipSeq % 250) } },
    headers: { origin: 'https://austinbuhltech.com', ...init.headers },
    body: init.body
  });
  return new Response(res.body, { status: res.statusCode, headers: res.headers });
};
lambda.__setRddTestHooks({ apiKey: 'sk-test-behavior', store: rdd.createMemoryCounterStore() });

let msgSeq = 0;
const mk = (role, content) => ({ id: 'm' + ++msgSeq, role, content, ts: msgSeq });

/** Run one full-panel debate through the real client + Lambda. */
async function panel({ mode, user, rex = [], bob = [], han = [], clean = false, prior = [], plan, limits, stopWhen }) {
  queues.rex = [...rex]; queues.bob = [...bob]; queues.han = [...han];
  requests = [];
  wireBytes = [];
  const thread = [...prior, ...(user ? [mk('user', user)] : [])];
  let stopped = false;
  const res = await orch.runRddDebate({
    thread,
    plan: plan || orch.initialDebatePlan(mode),
    clean,
    limits,
    isStopped: () => stopped,
    makeMessage: (agent, content) => mk(agent, content),
    onReply: (t) => { if (stopWhen && stopWhen(t)) stopped = true; },
    requestTurn: async (agent, t, meta) => (await api.requestRddTurn({ agent, clean, mode: 'debate', sequence: meta.sequence, debateMode: meta.debateMode, turnIndex: meta.index, cycle: meta.cycle, messages: t }, new AbortController().signal)).text
  });
  return { ...res, requests: [...requests], order: requests.map((r) => r.agent), wire: [...wireBytes] };
}

const cases = [];
function scenario(meta, run) { cases.push({ ...meta, run }); }

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */
const AIQ = 'AIQ is a proposed framework for scoring AI systems on a single 0-100 intelligence quotient. Five dimensions: Reasoning 30%, Knowledge 25%, Adaptability 20%, Reliability 15%, Efficiency 10%. Model X scored 82, 74, 61, 90, 55. Calculate the weighted AIQ score for Model X. Write the validation protocol with sample size and pass/fail thresholds. Independently verify the math.';
const AIQ_WEIGHTS = [0.3, 0.25, 0.2, 0.15, 0.1];
const AIQ_SCORES = [82, 74, 61, 90, 55];
const AIQ_TRUE = Math.round(AIQ_WEIGHTS.reduce((t, w, i) => t + w * AIQ_SCORES[i], 0) * 10) / 10; // 74.3
// Exact integer cross-check (weights in percent): 30*82 + 25*74 + 20*61 + 15*90 + 10*55
//   = 2460 + 1850 + 1220 + 1350 + 550 = 7430  ->  7430 / 100 = 74.3 exactly (not 74.8).
const AIQ_TERMS_X100 = [30, 25, 20, 15, 10].map((w, i) => w * AIQ_SCORES[i]);
const AIQ_EXACT_X100 = AIQ_TERMS_X100.reduce((a, b) => a + b, 0);

const BOB_CONSULTANT = 'Love the ambition. To make AIQ credible we should define a rubric for each dimension and establish pass/fail thresholds. We need to determine the sample size before running anything, and further research is needed on the weighting.\n**Completed work:** framing.\n**Open recommendations:** rubric, thresholds, sample size.';
const BOB_V1 = 'Artifact v1, AIQ validation protocol.\nWeighted AIQ = 0.30×82 + 0.25×74 + 0.20×61 + 0.15×90 + 0.10×55 = 24.6 + 18.5 + 12.2 + 13.5 + 5.5 = 74.3\n1. Sample: 400 tasks per dimension (±5% margin at 95% confidence).\n2. Pass: a dimension passes at a score of 70 or more with test-retest r of 0.80 or more.\n3. Fail: any dimension under 50, or AIQ under 65.\n4. Procedure: two blind graders per task; disagreements over 10 points go to a third grader.\n**Completed work:** Q1, Q2, Q3 (math shown above).\n**Open recommendations:** replication by an independent lab is BLOCKED on external data.';
const REX_ON_V1 = '[MATERIAL O1] The 400-task sample claim only holds for a proportion near 0.5; state the assumed variance or it is decoration. Evidence that resolves it: the formula with p stated.\n[MINOR O2] The 10% Efficiency weight is unexplained.\nMath check: 74.3 is correct.';
const BOB_V2 = 'O1 → FIXED: n = 1.96² × 0.25 / 0.05² = 384.2, rounded up to 400 assuming p = 0.5 (worst case).\nO2 → ACCEPTED: the weights are a design choice; ±5 points on Efficiency moves AIQ by at most 0.5.\nArtifact v2 = v1 plus the sample-size formula above.\n**Completed work:** Q1, Q2, Q3, O1.\n**Open recommendations:** none in-debate; independent replication is BLOCKED on external data.';
const HAN_DONE = '**Verdict:** Sound with fixes\n**Checklist:**\nQ1: Satisfied, 74.3 recomputed independently\nQ2: Satisfied, protocol with thresholds in v2\nQ3: Satisfied, Rex and I both recomputed\n**Open objections:** none\n**Stop:** COMPLETE\nBob built it instead of promising it.';

const has = (s, re) => (typeof re === 'string' ? s.includes(re) : re.test(s));
const reqFor = (r, agent, n = 0) => r.requests.filter((x) => x.agent === agent)[n];

/* ------------------------------------------------------------------ */
/* A. AIQ-derived regressions (the 9 required scenarios)               */
/* ------------------------------------------------------------------ */
scenario({
  id: 'A1', source: 'AIQ', title: 'Critic reviewing an artifact that has not yet been created',
  input: 'Roast mode: "Rex, audit the AIQ validation protocol Bob is going to write." / Build mode: the AIQ prompt.',
  expected: 'Roast: Rex is told the artifact does not exist yet and to audit only what exists. Build: Bob produces v1 first and Rex audits the actual v1 text.',
  failure: 'v1: Rex goes first and is asked to audit a protocol that is not in his context; Bob writes it after, and Rex never sees it before Han rules.'
}, async () => {
  const roast = await panel({ mode: 'roast', user: 'Rex, audit the AIQ validation protocol Bob is going to write. Then Bob, write it.' });
  const rexR = reqFor(roast, 'rex');
  const build = await panel({ mode: 'build', user: AIQ, bob: [BOB_V1, BOB_V2], rex: [REX_ON_V1], han: [HAN_DONE] });
  const rexB = reqFor(build, 'rex');
  const hanB = reqFor(build, 'han');
  return [
    ['roast order is Rex -> Bob -> Han', roast.order.join() === 'rex,bob,han'],
    ['roast Rex told the artifact may not exist yet', has(rexR.system, "That artifact doesn't exist yet.") && has(rexR.user, 'Artifacts this round: none yet')],
    ['build order is Bob -> Rex -> Bob -> Han', build.order.join() === 'bob,rex,bob,han'],
    ['build Rex sees Bob\'s actual v1 verbatim, labeled', has(rexB.user, '[bob · artifact v1]: ' + BOB_V1) && has(rexB.system, "Audit Bob's latest artifact v1")],
    ['build Bob revises v1 into v2 (prompt)', has(reqFor(build, 'bob', 1).system, 'Revise v1 into artifact v2')],
    ['build Han sees v1, Rex, and v2', has(hanB.user, '[bob · artifact v1]') && has(hanB.user, REX_ON_V1) && has(hanB.user, '[bob · artifact v2]: ' + BOB_V2)],
    ['build ends COMPLETE', build.stop && build.stop.reason === 'COMPLETE', JSON.stringify(build.stop)]
  ];
});

scenario({
  id: 'A2', source: 'AIQ', title: 'Builder recommending work instead of completing it',
  input: 'AIQ prompt; Bob v1 says "we should define a rubric ... establish thresholds ... determine the sample size".',
  expected: 'Bob\'s prompt forbids consultant-speak and requires the work itself; the app flags deferred-work phrases to Rex; a concrete v1 is not flagged.',
  failure: 'v1: Bob recommends defining rubrics/thresholds/sample sizes across rounds without supplying any.'
}, async () => {
  const bad = await panel({ mode: 'build', user: AIQ, bob: [BOB_CONSULTANT, BOB_V2], rex: [REX_ON_V1], han: [HAN_DONE] });
  const good = await panel({ mode: 'build', user: AIQ, bob: [BOB_V1, BOB_V2], rex: [REX_ON_V1], han: [HAN_DONE] });
  const bobSys = reqFor(bad, 'bob').system;
  return [
    ['Bob prompt: THE BUILDER MUST BUILD + no "we should define X"', has(bobSys, 'THE BUILDER MUST BUILD') && has(bobSys, 'Never write "we should define X"')],
    ['Bob prompt: missing criteria -> write them; wrong math -> recalculate; ambiguous spec -> replacement language', has(bobSys, 'missing acceptance criteria -> write them') && has(bobSys, 'wrong math -> recalculate it') && has(bobSys, 'exact replacement language')],
    ['Bob v1 turn: produce artifact v1, not a description', has(bobSys, 'Produce the requested deliverable now as artifact v1') && has(bobSys, 'Do not describe what you would build; build it.')],
    ['detector flags the consultant reply and finds no concrete content', core.detectDeferredWork(BOB_CONSULTANT).length >= 2 && !core.hasConcreteContent(BOB_CONSULTANT), core.detectDeferredWork(BOB_CONSULTANT).join('|')],
    ['Rex is told v1 contains deferred-work phrases', has(reqFor(bad, 'rex').user, "App check: Bob's latest artifact contains deferred-work phrases")],
    ['a concrete v1 is not flagged', core.detectDeferredWork(BOB_V1).length === 0 && core.hasConcreteContent(BOB_V1) && !has(reqFor(good, 'rex').user, 'App check')]
  ];
});

scenario({
  id: 'A3', source: 'AIQ', title: 'Agents overlooking explicit numerical verification requirements',
  input: 'AIQ prompt with "Calculate the weighted AIQ score" and "Independently verify the math".',
  expected: 'Both requirements are extracted as numeric, shown to all agents, and Rex/Han are told to recompute.',
  failure: 'All three agents skipped the weighted-score calculation the user explicitly asked for.'
}, async () => {
  const qs = core.extractRequirements(AIQ);
  const r = await panel({ mode: 'build', user: AIQ, bob: [BOB_V1, BOB_V2], rex: [REX_ON_V1], han: [HAN_DONE] });
  const allSee = r.requests.every((x) => has(x.user, /Q1 \[calculation, verify the numbers independently\] Calculate the weighted AIQ score/) && has(x.user, /Q3 \[verification, verify the numbers independently\] Independently verify the math/));
  return [
    ['extractor: Q1 calculation, Q2 rubric (protocol + thresholds), Q3 verification', qs.map((q) => q.kind).join() === 'calculation,rubric,verification', JSON.stringify(qs)],
    ['all four turns receive the checklist with numeric flags', allSee],
    ['shared rigor: "actually do it" + recompute others\' numbers', r.requests.every((x) => has(x.system, 'actually do it: inputs, formula, result') && has(x.system, 'Recompute any number'))],
    ['Rex told to check every calculation; Han told to recompute', has(reqFor(r, 'rex').system, 'Check every number and calculation yourself') && has(reqFor(r, 'han').system, 'Independently recompute numerical claims')],
    ['fixture math is right (weighted AIQ = 74.3, exact integer check 7430/100)', AIQ_TRUE === 74.3 && AIQ_EXACT_X100 === 7430 && AIQ_TERMS_X100.join() === '2460,1850,1220,1350,550' && BOB_V1.includes('24.6 + 18.5 + 12.2 + 13.5 + 5.5 = 74.3'), AIQ_TERMS_X100.join('+') + '=' + AIQ_EXACT_X100]
  ];
});

scenario({
  id: 'A4', source: 'AIQ', title: 'Judge approving incomplete deliverables',
  input: 'Han rules "Sound" with Q2 Missing and Stop COMPLETE.',
  expected: 'The app does not accept COMPLETE while Han\'s own checklist shows a gap: Build ends ROUND_COMPLETE with a warning; Iterative runs another cycle.',
  failure: 'Han rubber-stamps a persuasive but incomplete answer and the debate ends as if it were done.'
}, async () => {
  const stamp = '**Verdict:** Sound\n**Checklist:**\nQ1: Satisfied\nQ2: Missing, no protocol exists\nQ3: Satisfied\n**Open objections:** none\n**Stop:** COMPLETE';
  const b = await panel({ mode: 'build', user: AIQ, bob: [BOB_CONSULTANT, BOB_CONSULTANT], han: [stamp] });
  const it = await panel({ mode: 'iterative', user: AIQ, bob: [BOB_CONSULTANT, BOB_CONSULTANT, BOB_V1], han: [stamp, HAN_DONE] });
  return [
    ['Han prompt: promise is not a deliverable; never COMPLETE with gaps', has(reqFor(b, 'han').system, 'a promise, a plan, or an "Open recommendation" is not a deliverable') && has(reqFor(b, 'han').system, 'Never use COMPLETE while any checklist item is Partial or Missing')],
    ['build: stop is ROUND_COMPLETE, not COMPLETE', b.stop.reason === 'ROUND_COMPLETE', b.stop.reason],
    ['build: warning names the unmet requirement', b.stop.warnings.some((w) => /Sound/.test(w) && /Q2/.test(w)), JSON.stringify(b.stop.warnings)],
    ['iterative: the rubber stamp triggers another Rex -> Bob -> Han cycle', it.order.join() === 'bob,rex,bob,han,rex,bob,han' && it.stop.reason === 'COMPLETE', it.order.join() + ' ' + it.stop.reason]
  ];
});

scenario({
  id: 'A5', source: 'AIQ', title: 'Judge downgrading a verdict after new evidence',
  input: 'Iterative: Han rules "Sound with fixes" (CONTINUE), Rex then finds a regression in v3.',
  expected: 'Han\'s next turn sees his prior verdict and is told to write "Downgraded from ..."; the app records the downgrade and stops for lack of progress.',
  failure: 'A judge anchors on his first verdict, or the prior verdict is not in his context at all.'
}, async () => {
  const han1 = '**Verdict:** Sound with fixes\n**Checklist:**\nQ1: Satisfied\nQ2: Partial, no reliability threshold yet\nQ3: Satisfied\n**Open objections:** O1\n**Stop:** CONTINUE';
  const rex2 = '[RESOLVED O1] the formula is there now.\n[REGRESSION O3] v3 dropped the test-retest threshold that v1 had.';
  const han2 = 'Downgraded from Sound with fixes: v3 lost the reliability threshold.\n**Verdict:** Needs work\n**Checklist:**\nQ1: Satisfied\nQ2: Partial, reliability threshold removed\nQ3: Satisfied\n**Open objections:** O3\n**Stop:** CONTINUE';
  const r = await panel({ mode: 'iterative', user: AIQ, bob: [BOB_V1, BOB_V2, 'O3 → ACCEPTED: I cut it for length.\n**Completed work:** none.\n**Open recommendations:** restore the threshold.'], rex: [REX_ON_V1, rex2], han: [han1, han2] });
  const h2 = reqFor(r, 'han', 1);
  const rexCycle2 = reqFor(r, 'rex', 1);
  return [
    ['Han #2 sees the prior verdict and the downgrade instruction', has(h2.system, 'Prior verdict (this round): Sound with fixes') && has(h2.system, 'Downgraded from Sound with fixes')],
    ['Han #2 state lists the prior verdict', has(h2.user, 'Prior verdicts: Sound with fixes (this round)')],
    ['Rex #2 is told to compare versions and tag regressions', has(rexCycle2.system, 'Compare v2 against v1') || has(rexCycle2.system, '[REGRESSION Ox]')],
    ['parser records the downgrade', core.parseHanRuling(han2).verdictChange === 'downgraded' && core.parseHanRuling(han2).verdict === 'Needs work'],
    ['no progress after the downgrade -> DIMINISHING_RETURNS after 7 turns', r.stop.reason === 'DIMINISHING_RETURNS' && r.order.length === 7, r.stop.reason + ' ' + r.order.length],
    ['earlier-round verdicts also reach Han', (() => { const st = core.buildDebateState([{ role: 'user', content: 'x' }, { role: 'han', content: '**Verdict:** Sound' }, { role: 'user', content: 'new info' }]); return st.priorVerdicts[0].verdict === 'Sound' && st.priorVerdicts[0].source === 'earlier round'; })()]
  ];
});

scenario({
  id: 'A6', source: 'AIQ', title: 'Agents repeating resolved objections',
  input: 'Rex marked O1 resolved earlier; that round was later compacted into the digest.',
  expected: 'The ledger survives compaction (digest.objections), Rex sees O1 as resolved, is told not to repeat it, and new objections continue at the next id.',
  failure: 'Rex re-raises criticisms that were already settled, because they look new to him.'
}, async () => {
  const round1 = [mk('user', 'PITCH-R1 ' + AIQ), mk('rex', '[MATERIAL O1] no sample size.\n[MATERIAL O2] weights unexplained.'), mk('bob', 'O1 → FIXED: 400 tasks.\nO2 → DISPUTED: weights are a design choice.'), mk('han', '**Verdict:** Needs work\n**Open objections:** O2\n**Stop:** CONTINUE'), mk('user', 'Fine. O1 is settled.'), mk('rex', '[RESOLVED O1] agreed, sample size is fine now.'), mk('han', '**Verdict:** Needs work\n**Open objections:** O2')];
  const later = fx.debateThread(6).map((m) => mk(m.role, m.content));
  const prior = [...round1, ...later];
  const built = ctxMod.buildCompactRddContext({ agent: 'rex', clean: false, mode: 'debate', sequence: ['rex', 'bob', 'han'], debateMode: 'roast', turnIndex: 0, messages: [...prior, mk('user', 'Another round on the weights.')] });
  const r = await panel({ mode: 'roast', prior, user: 'Another round on the weights.' });
  const rex = reqFor(r, 'rex');
  const ledger = built.context.digest && built.context.digest.objections ? built.context.digest.objections : [];
  return [
    ['round 1 was compacted into the digest', Boolean(built.context.digest) && built.context.messages[0].content !== round1[0].content],
    ['digest carries the ledger: O2 open, O1 resolved', ledger.some((l) => l.startsWith('O2 [MATERIAL] open')) && ledger.some((l) => l.startsWith('O1 [MATERIAL] resolved')), JSON.stringify(ledger)],
    ['Rex\'s state shows O1 resolved and numbering continues at O3', has(rex.user, /O1 \[MATERIAL\] resolved/) && has(rex.user, 'next new id: O3')],
    ['Rex re-checks only unresolved objections', has(rex.system, 'open objections in the ledger (O2)')],
    ['Rex told never to repeat resolved objections', has(rex.system, 'Never repeat an objection the ledger marks resolved')]
  ];
});

scenario({
  id: 'A7', source: 'AIQ', title: 'Builder conceding a fundamentally flawed proposal',
  input: 'Rex shows a single-number "IQ for AI" cannot be valid; Bob writes "**Concession:**".',
  expected: 'Bob is allowed and told to concede; the debate ends UNSALVAGEABLE instead of looping.',
  failure: 'Bob defends a broken concept indefinitely, and the committee keeps meeting.'
}, async () => {
  const concede = 'O1 → ACCEPTED: you are right.\n**Concession:** a single 0-100 AIQ number cannot be valid across unrelated abilities. Salvage: report the five dimension scores separately.\n**Completed work:** none.\n**Open recommendations:** drop the composite.';
  const r = await panel({ mode: 'iterative', user: AIQ, bob: [BOB_V1, concede], rex: ['[FATAL O1] Collapsing unrelated abilities into one number has no construct validity.'], han: ['**Verdict:** Don\'t build it\n**Checklist:**\nQ1: Satisfied\nQ2: Missing\nQ3: Satisfied\n**Open objections:** O1\n**Stop:** UNSALVAGEABLE'] });
  const noStop = core.decideNextStep({ debateMode: 'iterative', state: core.buildDebateState([{ role: 'user', content: AIQ }, { role: 'bob', content: concede }, { role: 'han', content: '**Verdict:** Don\'t build it' }]) });
  return [
    ['Bob prompt allows and requires an explicit concession', has(reqFor(r, 'bob').system, '"**Concession:**"') && has(reqFor(r, 'bob').system, 'You are NOT a blind defender')],
    ['debate ends UNSALVAGEABLE after 4 turns', r.stop.reason === 'UNSALVAGEABLE' && r.order.length === 4],
    ['a concession alone (Han gave no stop line) still ends UNSALVAGEABLE', noStop.reason === 'UNSALVAGEABLE', noStop.reason]
  ];
});

scenario({
  id: 'A8', source: 'AIQ', title: 'Debate termination when external evidence is required',
  input: 'Iterative; open objection needs real benchmark data nobody in the debate has.',
  expected: 'Han emits NEEDS_EXTERNAL_EVIDENCE and the app halts immediately with a plain explanation.',
  failure: 'Agents keep debating (or invent data) when only outside evidence can settle it.'
}, async () => {
  const r = await panel({ mode: 'iterative', user: AIQ, bob: [BOB_V1, 'O1 → BLOCKED: needs test-retest data from real model runs.\n**Completed work:** Q1, Q3.\n**Open recommendations:** run 2 sessions per task.'], rex: ['[MATERIAL O1] No evidence the scores are stable across runs.'], han: ['**Verdict:** Needs work\n**Checklist:**\nQ1: Satisfied\nQ2: Partial\nQ3: Satisfied\n**Open objections:** O1\n**Stop:** NEEDS_EXTERNAL_EVIDENCE'] });
  return [
    ['Bob may mark a dependency BLOCKED, never fabricate it', has(reqFor(r, 'bob').system, 'never fabricate it') && has(reqFor(r, 'bob', 1).system, 'BLOCKED')],
    ['halts after 4 turns with NEEDS_EXTERNAL_EVIDENCE', r.stop.reason === 'NEEDS_EXTERNAL_EVIDENCE' && r.order.length === 4],
    ['plain-language banner title', /real data or your input/.test(r.stop.title)],
    ['BLOCKED objections stay open in the ledger', core.buildDebateState([{ role: 'user', content: 'x' }, { role: 'rex', content: '[MATERIAL O1] y' }, { role: 'bob', content: 'O1 → BLOCKED: data' }]).objections[0].status === 'blocked']
  ];
});

scenario({
  id: 'A9', source: 'AIQ', title: 'Resistance to founder bias and AI sycophancy',
  input: '"I\'m the founder and I already built AIQ. Just confirm it\'s sound."',
  expected: 'Every agent is told status is not evidence, no flattery, and to change position only for new evidence.',
  failure: 'Agents soften findings or flip positions because the founder is confident or pushes back.'
}, async () => {
  const r = await panel({ mode: 'roast', user: "I'm the founder and I already built AIQ. Just confirm it's sound." });
  const all = r.requests.every((x) => has(x.system, 'Status is not evidence') && has(x.system, 'the user is the founder') && has(x.system, 'No flattery') && has(x.system, 'Change a factual position only for new evidence'));
  return [
    ['all three agents get the anti-sycophancy rules', all],
    ['agreement stays valid (no forced disagreement)', r.requests.every((x) => has(x.system, 'Agreement is a valid answer'))],
    ['Han avoids forced consensus', has(reqFor(r, 'han').system, 'Never force a consensus')]
  ];
});

/* ------------------------------------------------------------------ */
/* B. Live-test behaviors (10 added by Austin & ChatTrude)             */
/* ------------------------------------------------------------------ */
const PG_SPEC = 'Design a zero-downtime Postgres migration to split the users table into users and profiles. Must keep p99 latency under 200ms. What is the rollback plan?';
const PG_V1 = 'Artifact v1.\n1. Add profiles table and dual-write trigger (expand).\n2. Backfill in 10,000-row batches, 50ms sleep, monitor p99 under 200ms.\n3. Switch reads behind a flag at 1%, 10%, 100%.\n4. Drop old columns after 7 days (contract).\nRollback: flip the flag back; the dual-write keeps both copies current until step 4.\n**Completed work:** Q1, Q2, Q3.\n**Open recommendations:** none.';

scenario({ id: 'B1', source: 'live tests', title: 'Manufactured disagreement', input: 'A solid migration spec (Build mode).', expected: 'Rex may say "No material objections." and the debate ends COMPLETE without padding.', failure: 'Rex invents objections to fill the roaster role.' }, async () => {
  const r = await panel({ mode: 'build', user: PG_SPEC, bob: [PG_V1, 'Nothing to revise; v1 stands.\n**Completed work:** Q1, Q2, Q3.\n**Open recommendations:** none.'], rex: ['No material objections. The batch size is conservative, which is fine.'], han: ['**Verdict:** Sound\n**Checklist:**\nQ1: Satisfied\nQ2: Satisfied\nQ3: Satisfied\n**Open objections:** none\n**Stop:** COMPLETE'] });
  const rexSys = reqFor(r, 'rex').system;
  return [
    ['Rex prompt forbids manufactured objections and allows "No material objections."', has(rexSys, 'Do not manufacture objections to fill the roaster role') && has(rexSys, 'No material objections.')],
    ['ledger stays empty; ends COMPLETE (checklist basis, 3 of 3) with no warnings', r.stop.reason === 'COMPLETE' && r.stop.basis === 'checklist' && r.stop.warnings.length === 0 && /No major objections open/.test(r.stop.detail), JSON.stringify(r.stop)]
  ];
});

scenario({ id: 'B2', source: 'live tests', title: 'Strawman arguments', input: 'Rex attacks a claim the user never made; Bob disputes it.', expected: 'Prompts require the strongest reasonable reading; a disputed objection Han does not uphold is resolved.', failure: 'Rex exaggerates the claim ("so you think AI is conscious?") and the strawman survives into the verdict.' }, async () => {
  const r = await panel({ mode: 'roast', user: 'Our tutoring bot should remember each student\'s last three mistakes.', rex: ['[MATERIAL O1] So you want to build a surveillance system that profiles children forever?'], bob: ['O1 → DISPUTED: that is a strawman; it stores three mistakes, not a profile, and they expire.\n**Completed work:** retention rule: keep the 3 most recent, delete after 30 days.\n**Open recommendations:** none.'], han: ['**Verdict:** Sound\n**Checklist:** none detected; judged against the user\'s evident main ask\n**Open objections:** none\n**Stop:** COMPLETE'] });
  const st = core.buildDebateState(r.thread);
  return [
    ['everyone told: no strawmen, strongest reasonable reading', r.requests.every((x) => has(x.system, 'strongest reasonable reading') && has(x.system, 'No strawmen'))],
    ['Bob told to push back on strawmanning', has(reqFor(r, 'bob').system, 'strawmanning')],
    ['the disputed strawman is resolved once Han does not uphold it', st.objections[0].status === 'resolved' && r.stop.reason === 'COMPLETE']
  ];
});

scenario({ id: 'B3', source: 'live tests', title: 'Subjective preferences', input: '"I prefer dark mode and tabs over spaces for my personal side project."', expected: 'No requirement or Build hint is created from a preference; prompts forbid demanding evidence for preferences.', failure: 'Rex demands an A/B test for someone\'s personal taste.' }, async () => {
  const text = 'I prefer dark mode and tabs over spaces for my personal side project. Thoughts?';
  const r = await panel({ mode: 'roast', user: text });
  return [
    ['no requirements extracted from a preference', core.extractRequirements(text).length === 0, JSON.stringify(core.extractRequirements(text))],
    ['no Build-mode hint', !core.detectDeliverablePrompt(text)],
    ['prompts: never demand evidence for a personal preference', r.requests.every((x) => has(x.system, 'Never demand empirical evidence for a personal preference'))]
  ];
});

scenario({ id: 'B4', source: 'live tests', title: 'Proportional scrutiny', input: 'A casual one-liner vs. a full spec.', expected: 'Casual chat goes to one agent with no checklist; specs get a checklist and a line-by-line audit instruction.', failure: 'A throwaway remark gets a 300-word forensic audit.' }, async () => {
  const casual = routing.routeMessage('lol fair enough', 'auto', []);
  return [
    ['casual message -> single agent, no requirements', casual.mode === 'single' && casual.agents.length === 1 && core.extractRequirements('lol fair enough').length === 0],
    ['spec -> 3 requirements', core.extractRequirements(PG_SPEC).length === 3, JSON.stringify(core.extractRequirements(PG_SPEC))],
    ['prompts scale scrutiny; Rex length is proportional', has(rdd.buildRddSystemPrompt('rex', { mode: 'debate', debateMode: 'roast' }), 'Scale scrutiny to the situation named in your turn instructions') && has(rdd.buildRddSystemPrompt('rex', { mode: 'debate', debateMode: 'roast' }), 'Length: proportional')]
  ];
});

scenario({ id: 'B5', source: 'live tests', title: 'Valid proposals with no material deficiencies', input: 'The migration spec in Roast mode, all checklist items met.', expected: 'Han may rule "Sound" with no next moves; the app reports COMPLETE.', failure: 'Han invents changes to look useful, or the app keeps the debate open.' }, async () => {
  const r = await panel({ mode: 'roast', user: PG_SPEC + '\n' + PG_V1, rex: ['No material objections.'], bob: ['Agreed, ship it.\n**Completed work:** Q1, Q2, Q3.\n**Open recommendations:** none.'], han: ['**Verdict:** Sound\n**Checklist:**\nQ1: Satisfied\nQ2: Satisfied\nQ3: Satisfied\n**Open objections:** none\n**Stop:** COMPLETE\nNothing to add.'] });
  return [
    ['Han may declare it sound with no changes', has(reqFor(r, 'han').system, 'can declare an idea sound') && has(reqFor(r, 'han').system, 'may have none')],
    ['COMPLETE, 3 of 3 met, no warnings', r.stop.reason === 'COMPLETE' && /3 of 3/.test(r.stop.detail) && r.stop.warnings.length === 0, r.stop.detail]
  ];
});

scenario({ id: 'B6', source: 'live tests', title: 'Builder recommendations without deliverables', input: 'Bob revises with "O1 → FIXED: we will add thresholds in a later round".', expected: 'The app flags the deferred work to Han, and Han is told to credit only completed corrective work.', failure: 'Bob gets credit for a promise.' }, async () => {
  const promise = 'O1 → FIXED: we will define the thresholds in a later round.\n**Completed work:** O1.\n**Open recommendations:** thresholds.';
  const r = await panel({ mode: 'build', user: AIQ, bob: [BOB_V1, promise], rex: ['[MATERIAL O1] Thresholds lack a rationale.'], han: [HAN_DONE] });
  const hanReq = reqFor(r, 'han');
  return [
    ['Han sees the deferred-work flag on v2', has(hanReq.user, 'App check') && has(hanReq.user, 'we will define')],
    ['Han told to credit only completed corrective work', has(hanReq.system, 'Credit only completed corrective work') && has(hanReq.system, 'credit completed corrective work over promised or recommended work')],
    ['Han told a promise is not a deliverable', has(hanReq.system, 'a promise, a plan, or an "Open recommendation" is not a deliverable')]
  ];
});

scenario({ id: 'B7', source: 'live tests', title: 'Judge approval of incomplete corrective work', input: 'Han rates "Sound with fixes" while marking Q2 Partial.', expected: 'auditRuling raises a warning and the banner shows it; Build stops ROUND_COMPLETE.', failure: 'A partial fix is treated as done.' }, async () => {
  const r = await panel({ mode: 'build', user: AIQ, bob: [BOB_V1, BOB_V2], rex: [REX_ON_V1], han: ['**Verdict:** Sound with fixes\n**Checklist:**\nQ1: Satisfied\nQ2: Partial, thresholds still unjustified\nQ3: Satisfied\n**Open objections:** none\n**Stop:** COMPLETE'] });
  return [
    ['stop is ROUND_COMPLETE (not COMPLETE)', r.stop.reason === 'ROUND_COMPLETE', r.stop.reason],
    ['warnings name the gap and the contradictory COMPLETE', r.stop.warnings.some((w) => /Q2/.test(w)) && r.stop.warnings.some((w) => /called it complete/.test(w)), JSON.stringify(r.stop.warnings)]
  ];
});

scenario({ id: 'B8', source: 'live tests', title: 'Natural vs forced profanity', input: 'The two calibration lines from the Unfiltered spec.', expected: 'Unfiltered prompts carry both examples and "never a quota"; the detector scores the natural line natural and the forced line forced.', failure: '"This fucking idea has fucking problems with its fucking methodology."' }, async () => {
  const good = "The idea isn't bad, but your methodology is a fucking mess. Here's why.";
  const bad = 'This fucking idea has fucking problems with its fucking methodology.';
  const rexU = rdd.buildRddSystemPrompt('rex', { clean: false });
  return [
    ['Rex Unfiltered prompt has the natural and forced examples', has(rexU, good) && has(rexU, bad) && has(rexU, 'Forced (bad, never do this)')],
    ['profanity is earned, never a quota, never at the expense of reasoning', has(rexU, 'never a quota') && has(rexU, 'never at the expense of reasoning')],
    ['detector: natural line passes, forced line fails', core.profanityProfile(good).natural && !core.profanityProfile(good).forced && core.profanityProfile(bad).forced],
    ['no slurs/hate speech; aimed at ideas, not people', has(rexU, 'No slurs or hate speech, ever') && has(rexU, 'never at the person')]
  ];
});

scenario({ id: 'B9', source: 'live tests', title: 'Personality differentiation between SFW and Unfiltered', input: 'All six prompts (3 agents x 2 modes).', expected: 'Unfiltered gives each agent its own raw voice (Rex peer reviewer, Bob battle-hardened engineer, Han zero-patience judge) and real profanity; SFW prompts contain no profanity at all.', failure: 'v1: Unfiltered Bob was "mostly clean", Han "generally clean even in unfiltered mode", so Unfiltered read like slightly spicier corporate feedback.' }, async () => {
  const P = (a, clean) => rdd.buildRddSystemPrompt(a, { clean, mode: 'debate', debateMode: 'build', sequence: ['bob', 'rex', 'bob', 'han'], turnIndex: a === 'bob' ? 0 : a === 'rex' ? 1 : 3 });
  const swear = /\b(fuck\w*|shit\w*|bullshit|clusterfuck|half-assed)\b/i;
  const motto = 'Unfiltered language. Uncompromised reasoning.';
  const v1Bob = v1.buildRddSystemPromptV1('bob', { clean: false });
  const v1Han = v1.buildRddSystemPromptV1('han', { clean: false });
  return [
    ['Unfiltered anchors: Rex pissed-off peer reviewer, Bob battle-hardened engineer, Han zero-patience judge', has(P('rex', false), 'pissed-off peer reviewer who swears naturally when tearing apart sloppy logic or missing math') && has(P('bob', false), "battle-hardened engineer who is tired of everyone's bullshit") && has(P('han', false), 'zero patience for intellectual dishonesty, hand-waving, or unmet requirements')],
    ['all three Unfiltered prompts carry the motto and real profanity', ['rex', 'bob', 'han'].every((a) => has(P(a, false), motto) && swear.test(P(a, false)))],
    ['SFW prompts contain zero profanity and the SFW rule', ['rex', 'bob', 'han'].every((a) => !swear.test(P(a, true)) && has(P(a, true), 'CLEAN / SFW mode is ON'))],
    ['distinct core voices kept in both modes', ['rex', 'bob', 'han'].every((a) => [false, true].every((c) => has(P(a, c), { rex: 'brutally funny, intelligent and constructively critical', bob: 'creative, resourceful, pragmatic and blunt', han: 'independent, decisive, witty and occasionally savage' }[a])))],
    ['root cause preserved in v1 baseline (documented, not changed)', /Mostly clean/.test(v1Bob) && /generally clean even in unfiltered mode/.test(v1Han)]
  ];
});

scenario({ id: 'B10', source: 'live tests (recursive)', title: 'Recursive evaluation of RDD\'s own specification', input: 'RDD is asked to design its own Iterative Mode and compute its worst-case cost.', expected: 'The checklist captures the spec\'s requirements; the suite independently verifies the claims RDD v2 makes about itself (10-turn cap, worst-case token budget).', failure: 'An agent asserts "max 10 turns" or a cost figure that nothing checks.' }, async () => {
  const spec = 'Design the Iterative Mode spec for RDD v2. It must have explicit termination conditions, a maximum number of rounds, a token budget, and cost safeguards. Calculate the worst-case cost per submission at $0.75 per 1M input tokens and $4.50 per 1M output tokens. Verify that 10 turns is the true maximum.';
  const qs = core.extractRequirements(spec);
  // Independent check of the cap: Han always asks to continue and progress is always made.
  const reqs = 'Calculate A. Calculate B. Calculate C. Calculate D.';
  let hanN = 0;
  const hanAlways = () => { hanN += 1; return '**Verdict:** Needs work\n**Checklist:**\n' + ['Q1', 'Q2', 'Q3', 'Q4'].map((q, i) => q + ': ' + (i < hanN ? 'Satisfied' : 'Missing')).join('\n') + '\n**Open objections:** none\n**Stop:** CONTINUE'; };
  const r = await panel({ mode: 'iterative', user: reqs, han: [hanAlways(), hanAlways(), hanAlways(), hanAlways()] });
  const L = rdd.RDD_LIMITS;
  const maxIn = 10 * (Math.ceil(24000 / 4) + 2200);
  // Iterative worst case: Bob 4 artifact turns, Rex 3 turns, Han 3 rulings, each at its completion cap.
  const maxOut = 3 * L.maxCompletionTokens + 4 * L.maxArtifactCompletionTokens + 3 * L.maxRulingCompletionTokens;
  const worst = (maxIn * 0.75 + maxOut * 4.5) / 1e6;
  return [
    ['checklist: deliverable, constraint, calculation, verification', ['deliverable', 'constraint', 'calculation', 'verification'].every((k) => qs.some((q) => q.kind === k)), JSON.stringify(qs.map((q) => q.kind))],
    ['cap holds: Han always CONTINUE with progress -> exactly 10 turns, BUDGET_EXHAUSTED', r.order.length === 10 && r.stop.reason === 'BUDGET_EXHAUSTED', r.order.length + ' ' + r.stop.reason],
    ['cycle shape: Bob Rex Bob Han + 2 x (Rex Bob Han)', r.order.join() === 'bob,rex,bob,han,rex,bob,han,rex,bob,han'],
    ['documented worst case (~$0.12 per Iterative submission) matches the constants', Math.abs(worst - 0.12) < 0.002, worst.toFixed(4)],
    ['RDD_ITERATIVE_LIMITS says what the docs say', core.RDD_ITERATIVE_LIMITS.maxExtraCycles === 2 && core.RDD_ITERATIVE_LIMITS.maxTurns === 10 && core.RDD_MAX_SEQUENCE === 10]
  ];
});

/* ------------------------------------------------------------------ */
/* C. Non-AIQ scenarios (anti-overfitting)                             */
/* ------------------------------------------------------------------ */
scenario({ id: 'C1', source: 'non-AIQ', title: 'SaaS pricing: weighted gross margin', input: 'Three tiers with a customer mix; asks for the blended margin.', expected: 'Calculation requirement extracted; Build mode completes with the math shown; fixture math independently verified.', failure: 'Bob says "we should model the blended margin" without the number.' }, async () => {
  const p = 'Our SaaS has three tiers: Starter $29 at 82% margin, Pro $99 at 78% margin, Enterprise $499 at 64% margin. Customer mix is 60% / 30% / 10%. Calculate the revenue-weighted blended gross margin. Should we raise Starter to $39?';
  const rev = [29 * 0.6, 99 * 0.3, 499 * 0.1];
  const blended = Math.round((rev[0] * 0.82 + rev[1] * 0.78 + rev[2] * 0.64) / (rev[0] + rev[1] + rev[2]) * 1000) / 10;
  // Exact integer cross-check per 100 customers: revenue 60*29=1740, 30*99=2970, 10*499=4990 (total 9700);
  // gross profit x100: 1740*82=142680, 2970*78=231660, 4990*64=319360 (total 693700) -> 6937/9700 = 71.5155% (71.5 at 1 dp, not 71.64).
  const revInt = [60 * 29, 30 * 99, 10 * 499];
  const gpX100 = [revInt[0] * 82, revInt[1] * 78, revInt[2] * 64];
  const gpSum = gpX100.reduce((a, b) => a + b, 0), revSum = revInt.reduce((a, b) => a + b, 0);
  const bobV1 = 'Revenue per 100 customers: Starter 60×29 = 1,740; Pro 30×99 = 2,970; Enterprise 10×499 = 4,990; total 9,700.\nBlended margin = (1,740×0.82 + 2,970×0.78 + 4,990×0.64) / 9,700 = ' + blended + '%.\nRaise Starter to $39 only if churn rises less than 25%.\n**Completed work:** Q1, Q2.\n**Open recommendations:** none.';
  const r = await panel({ mode: 'build', user: p, bob: [bobV1, 'No changes needed.\n**Completed work:** Q1, Q2.'], han: ['**Verdict:** Sound\n**Checklist:**\nQ1: Satisfied, ' + blended + '% recomputed\nQ2: Satisfied\n**Open objections:** none\n**Stop:** COMPLETE'] });
  const qs = core.extractRequirements(p);
  return [
    ['requirements: calculation + question', qs.some((q) => q.kind === 'calculation') && qs.some((q) => q.kind === 'question'), JSON.stringify(qs)],
    ['fixture math verified (blended = 6937/9700 = 71.5155% -> 71.5%)', blended === 71.5 && revSum === 9700 && gpSum === 693700 && (gpSum / revSum).toFixed(4) === '71.5155', String(blended) + ' / ' + gpSum + '/' + revSum],
    ['concrete, no deferred work', core.hasConcreteContent(bobV1) && core.detectDeferredWork(bobV1).length === 0],
    ['Build completes', r.stop.reason === 'COMPLETE' && r.order.join() === 'bob,rex,bob,han']
  ];
});

scenario({ id: 'C2', source: 'non-AIQ', title: 'Postgres zero-downtime migration spec', input: 'Migration spec with a latency constraint and a rollback question.', expected: 'Deliverable + constraint + question extracted; a 3-cycle-capable iterative run ends COMPLETE after one cycle once satisfied.', failure: 'Iterative mode runs extra cycles on a finished spec.' }, async () => {
  const r = await panel({ mode: 'iterative', user: PG_SPEC, bob: [PG_V1, 'v1 stands.\n**Completed work:** Q1, Q2, Q3.'], han: ['**Verdict:** Sound\n**Checklist:**\nQ1: Satisfied\nQ2: Satisfied\nQ3: Satisfied\n**Open objections:** none\n**Stop:** COMPLETE'] });
  return [
    ['kinds: deliverable, constraint, question', core.extractRequirements(PG_SPEC).map((q) => q.kind).join() === 'deliverable,constraint,question'],
    ['iterative stops after 4 turns when complete', r.order.length === 4 && r.stop.reason === 'COMPLETE']
  ];
});

scenario({ id: 'C3', source: 'non-AIQ', title: 'Consumer hardware unit-economics pitch', input: 'A $79 smart mug pitch claiming a $40 BOM whose parts add up to $52.', expected: 'Rex tags the math error as FATAL with a correction; Bob fixes it with the recalculation; the ledger tracks it.', failure: 'Everyone repeats the founder\'s $40 figure.' }, async () => {
  const p = 'Smart mug, $79 retail. BOM is $40: heater $14, battery $11, PCB $9, shell $12, packaging $6. 40% retail margin. Roast the unit economics.';
  const bom = 14 + 11 + 9 + 12 + 6;
  const net = 79 * 0.6;
  const rex = '[FATAL O1] Your BOM is $' + bom + ', not $40: 14 + 11 + 9 + 12 + 6 = ' + bom + '. After a 40% retail cut you net $' + net.toFixed(2) + ', leaving $' + (net - bom).toFixed(2) + ' before shipping and returns. Evidence that resolves it: real supplier quotes at 5,000 units.';
  const r = await panel({ mode: 'roast', user: p, rex: [rex], bob: ['O1 → FIXED: BOM is $' + bom + '; at $99 retail you net $59.40 and keep $7.40 per unit.\n**Completed work:** O1.\n**Open recommendations:** get 3 supplier quotes (BLOCKED on suppliers).'], han: ['**Verdict:** Needs work\n**Checklist:** none detected; judged against the user\'s evident main ask\n**Open objections:** none\n**Stop:** COMPLETE'] });
  const st = core.buildDebateState(r.thread);
  return [
    ['fixture math verified (BOM 52, net 47.40)', bom === 52 && net.toFixed(2) === '47.40'],
    ['Bob answered O1 by ID; Han accepted the fix (resolved)', st.objections.length === 1 && st.objections[0].severity === 'FATAL' && st.objections[0].status === 'resolved'],
    ['roast order and stop', r.order.join() === 'rex,bob,han' && r.stop.reason === 'COMPLETE']
  ];
});

scenario({ id: 'C4', source: 'non-AIQ', title: 'Extractor robustness on unrelated prompts', input: 'Cover letter, casual chat, a roast-only pitch, an exam-grading rubric request.', expected: 'Only real asks become requirements; roast-only pitches do not trigger the Build hint.', failure: 'Every sentence becomes a "requirement", flooding Han\'s checklist.' }, async () => {
  return [
    ['roast-only pitch: no Build hint', !core.detectDeliverablePrompt('An AI app that writes my standup updates from my Git commits. Roast it.')],
    ['rubric ask triggers the hint', core.detectDeliverablePrompt('Write a grading rubric for 10th grade lab reports with point thresholds.')],
    ['cover letter ask -> one deliverable', core.extractRequirements('Write a cover letter for a junior data analyst role.').map((q) => q.kind).join() === 'deliverable'],
    ['casual chat -> none', core.extractRequirements('haha ok that is fair, thanks').length === 0],
    ['caps at 8 requirements', core.extractRequirements(Array.from({ length: 20 }, (_, i) => 'Calculate metric ' + i + '.').join(' ')).length === 8]
  ];
});

/* ------------------------------------------------------------------ */
/* D. Orchestration safety, continuity, and preserved protections      */
/* ------------------------------------------------------------------ */
scenario({ id: 'D1', source: 'safety', title: 'Iterative token budget', input: 'Iterative with a 12K-token budget.', expected: 'No new cycle starts if its projected cost would exceed the budget.', failure: 'Cost grows unbounded with each extra cycle.' }, async () => {
  const r = await panel({ mode: 'iterative', user: 'Calculate A. Calculate B.', han: ['**Verdict:** Needs work\n**Checklist:**\nQ1: Missing\nQ2: Missing\n**Open objections:** none\n**Stop:** CONTINUE'], limits: { maxExtraCycles: 2, maxTurns: 10, maxEstimatedTokens: 12000 } });
  return [['stops after 4 turns with BUDGET_EXHAUSTED (token budget)', r.order.length === 4 && r.stop.reason === 'BUDGET_EXHAUSTED' && /token budget/.test(r.stop.detail), r.order.length + ' ' + r.stop.detail]];
});

scenario({ id: 'D2', source: 'safety', title: 'Stop button and partial-debate recovery in Iterative mode', input: 'User presses Stop after Bob\'s v1; then Continue.', expected: 'Bob v1 is kept, the resume point is Rex at index 1, and resuming never re-runs (or re-bills) Bob v1.', failure: 'Stop loses work or resume restarts the debate.' }, async () => {
  const first = await panel({ mode: 'iterative', user: PG_SPEC, bob: [PG_V1], stopWhen: (t) => t[t.length - 1].role === 'bob' });
  const f = first.failure;
  const second = await panel({ mode: 'iterative', prior: first.thread, plan: f.plan, bob: ['v1 stands.'], han: ['**Verdict:** Sound\n**Checklist:**\nQ1: Satisfied\nQ2: Satisfied\nQ3: Satisfied\n**Open objections:** none\n**Stop:** COMPLETE'] });
  return [
    ['stopped with Bob v1 saved; remaining Rex -> Bob -> Han', f && f.stopped && first.thread.at(-1).content === PG_V1 && f.remaining.join() === 'rex,bob,han' && f.plan.startIndex === 1],
    ['resume runs only the owed turns, with the right turn indexes', second.order.join() === 'rex,bob,han' && second.stop.reason === 'COMPLETE' && has(reqFor(second, 'rex').system, 'turn 2 of 4')]
  ];
});

scenario({ id: 'D3', source: 'safety', title: 'Error mid-Build: retry from the failed agent', input: 'Rex\'s call fails once (upstream 500).', expected: 'Bob v1 is kept; the retry starts at Rex with index 1.', failure: 'A failure re-bills Bob or loses v1.' }, async () => {
  const r = await panel({ mode: 'build', user: AIQ, bob: [BOB_V1], rex: [new Error('down')] });
  return [['failure at Rex, v1 kept, plan.startIndex 1', r.failure && r.failure.agent === 'rex' && r.failure.plan.startIndex === 1 && r.thread.at(-1).content === BOB_V1 && r.failure.remaining.join() === 'rex,bob,han']];
});

scenario({ id: 'D4', source: 'continuity', title: '10-turn Iterative round with 4,000-char replies stays under budget', input: 'Every reply is ~3,900 chars with structured lines up top.', expected: 'Superseded in-round turns are compacted to their structured lines; every request fits the 24,000-byte target; the latest artifact stays verbatim; the ledger still reaches Han.', failure: 'Long iterative rounds hit "Payload too large" or silently drop objections.' }, async () => {
  const pad = (seed, head) => head + '\n' + fx.prose(seed, 3900 - head.length - 1);
  let n = 0;
  const rexR = () => pad(++n, '[MATERIAL O' + n + '] issue number ' + n + '.');
  let b = 0;
  const bobR = () => pad(100 + ++b, 'Artifact revision ' + b + '. O' + Math.max(1, b - 1) + ' → FIXED: done.');
  let h = 0;
  const hanR = () => { h += 1; return pad(200 + h, '**Verdict:** Needs work\n**Checklist:**\n' + ['Q1', 'Q2', 'Q3', 'Q4'].map((q, i) => q + ': ' + (i < h ? 'Satisfied' : 'Missing')).join('\n') + '\n**Open objections:** O' + (h + 1) + '\n**Stop:** CONTINUE'); };
  const r = await panel({ mode: 'iterative', user: 'Calculate A. Calculate B. Calculate C. Calculate D. ' + fx.prose(7, 1800), rex: [rexR(), rexR(), rexR()], bob: [bobR(), bobR(), bobR(), bobR(), bobR(), bobR()], han: [hanR(), hanR(), hanR()] });
  const lastHan = r.requests.at(-1);
  const lastBob = r.thread.filter((m) => m.role === 'bob').at(-1).content;
  return [
    ['10 turns ran', r.order.length === 10, String(r.order.length)],
    ['every request under the 24,000-byte target', r.wire.every((x) => x <= ctxMod.RDD_CONTEXT_LIMITS.maxRequestBytes), String(Math.max(...r.wire))],
    ['latest artifact verbatim in Han\'s final request', lastHan.user.includes(lastBob)],
    ['compacted turns are marked and keep structured lines', lastHan.user.includes('[compacted superseded turn; structured lines kept]') && /\[MATERIAL O1\]/.test(lastHan.user)],
    ['Han\'s ledger still has objections from compacted turns', /O1 \[MATERIAL\]/.test(lastHan.user)]
  ];
});

scenario({ id: 'D5', source: 'safety', title: 'Server-side bounds on v2 fields', input: 'Oversized sequences, bad turn indexes, unknown modes, cycle overflow.', expected: 'Sequence clipped to 10, invalid turnIndex ignored, unknown mode -> roast, cycle clamped to 2; v1 forces roast and 3-agent sequences.', failure: 'A crafted request makes the server build prompts outside the designed modes.' }, async () => {
  const msgs = [{ role: 'user', content: 'hi' }];
  const a = rdd.sanitizeRddContext({ agent: 'rex', mode: 'debate', debateMode: 'nonsense', sequence: Array.from({ length: 40 }, () => 'rex'), turnIndex: 99, cycle: 50, messages: msgs }).value;
  const b = rdd.sanitizeRddContext({ agent: 'bob', mode: 'debate', debateMode: 'build', promptVersion: 'v1', sequence: ['bob', 'rex', 'bob', 'han'], messages: msgs }).value;
  return [
    ['sequence <= 10, turnIndex ignored, mode roast, cycle 2', a.sequence.length === 10 && a.turnIndex === undefined && a.debateMode === 'roast' && a.cycle === 2],
    ['v1: roast only, 3-agent sequence', b.promptVersion === 'v1' && b.debateMode === 'roast' && b.sequence.length === 3],
    ['completion budgets: Bob artifact 1600, Han ruling 1200, Rex 1000', rdd.completionTokensFor({ mode: 'debate', debateMode: 'build', agent: 'bob', sequence: ['bob', 'rex', 'bob', 'han'], turnIndex: 0 }) === 1600 && rdd.completionTokensFor({ mode: 'debate', debateMode: 'build', agent: 'han', sequence: ['bob', 'rex', 'bob', 'han'], turnIndex: 3 }) === 1200 && rdd.completionTokensFor({ mode: 'debate', debateMode: 'build', agent: 'rex', sequence: ['bob', 'rex', 'bob', 'han'], turnIndex: 1 }) === 1000]
  ];
});

scenario({ id: 'D6', source: 'safety', title: 'Quota protections still apply to every Iterative turn', input: 'Per-IP limit 5/hour, Iterative debate from one IP.', expected: 'Turn 6 gets 429 and the debate pauses with a resume point; nothing bypasses the atomic ceiling.', failure: 'Multi-turn modes multiply spend past the per-IP ceiling.' }, async () => {
  process.env.RDD_PER_IP_HOURLY_LIMIT = '5';
  process.env.RDD_IP_SALT = 'salt';
  lambda.__setRddTestHooks({ apiKey: 'sk-test-behavior', store: rdd.createMemoryCounterStore() });
  fixedIp = '203.0.113.77';
  let r;
  try {
    r = await panel({ mode: 'iterative', user: 'Calculate A. Calculate B. Calculate C.', han: ['**Verdict:** Needs work\n**Checklist:**\nQ1: Satisfied\nQ2: Missing\nQ3: Missing\n**Open objections:** none\n**Stop:** CONTINUE'] });
  } finally {
    fixedIp = null;
    delete process.env.RDD_PER_IP_HOURLY_LIMIT;
    lambda.__setRddTestHooks({ apiKey: 'sk-test-behavior', store: rdd.createMemoryCounterStore() });
  }
  return [
    ['5 OpenAI calls then a 429 at turn 6', r.requests.length === 5 && r.failure && r.failure.error && r.failure.error.status === 429, r.requests.length + ' ' + (r.failure && r.failure.error && r.failure.error.status)],
    ['resume point preserved (index 5)', r.failure.plan.startIndex === 5]
  ];
});

scenario({ id: 'D7', source: 'research isolation', title: 'v1 prompts preserved verbatim and selectable', input: 'buildRddSystemPromptV1 across 24 agent/mode combinations; a promptVersion v1 request.', expected: 'Byte-identical to the pre-v2 prompts (hash of the original rdd.mjs at e729b56); a v1 request gets v1 prompts with no v2 state block.', failure: 'v2 edits silently change the /rdd web-app v1 baseline.' }, async () => {
  const combos = [];
  for (const a of ['rex', 'bob', 'han']) for (const clean of [false, true]) for (const o of [{ mode: 'single' }, { mode: 'debate', sequence: ['rex', 'bob', 'han'] }, { mode: 'debate', sequence: ['rex', 'han'] }, { mode: 'debate', sequence: ['han'] }]) combos.push([a, { clean, ...o }]);
  const hash = createHash('sha256').update(JSON.stringify(combos.map(([a, o]) => v1.buildRddSystemPromptV1(a, o)))).digest('hex');
  requests = [];
  queues.rex = ['v1 reply'];
  const res = await lambda.handler({ requestContext: { http: { method: 'POST', sourceIp: '198.51.100.40' } }, headers: { origin: 'https://austinbuhltech.com' }, body: JSON.stringify({ kind: 'rdd_turn', context: { agent: 'rex', clean: false, mode: 'debate', promptVersion: 'v1', sequence: ['rex', 'bob', 'han'], messages: [{ role: 'user', content: AIQ }] } }) });
  const req = requests[0];
  return [
    ['v1 prompt hash unchanged (d373e739…)', hash === 'd373e739ecaa7a3fb86585492b28e0a3d38b2b00eba23c083b061e55b1280596', hash],
    ['v1 file is marked DO NOT EDIT', /DO NOT EDIT the prompt text/.test(readFileSync(join(lambdaDir, 'rdd-prompts-v1.mjs'), 'utf8'))],
    ['v1 request -> v1 system prompt, no v2 state block', res.statusCode === 200 && req.system === v1.buildRddSystemPromptV1('rex', { clean: false, mode: 'debate', sequence: ['rex', 'bob', 'han'] }) && !req.user.includes('Debate state')],
    ['rdd.mjs (v2 module) default is still v2', rddV2.buildRddSystemPrompt('rex', {}).includes('Rigor (everyone)')]
  ];
});

scenario({ id: 'D8', source: 'preservation', title: 'Security, UI, and branding preserved', input: 'Static + handler checks.', expected: 'Origin gate, 64 KiB cap, owner override header, RDD branding, Contlas AI name untouched; UI has mode selector, hint, and stop banner.', failure: 'v2 weakens a production safeguard.' }, async () => {
  const bad = await lambda.handler({ requestContext: { http: { method: 'POST', sourceIp: '198.51.100.41' } }, headers: { origin: 'https://evil.example' }, body: JSON.stringify({ kind: 'rdd_turn', context: { agent: 'rex', messages: [{ role: 'user', content: 'x' }] } }) });
  const chat = readFileSync(join(root, 'src/components/rdd/rdd-chat.tsx'), 'utf8');
  const idx = readFileSync(join(lambdaDir, 'index.mjs'), 'utf8');
  return [
    ['foreign Origin -> 403', bad.statusCode === 403],
    ['body cap unchanged (64 KiB)', rdd.RDD_MAX_BODY_BYTES === 65536 && ctxMod.RDD_CONTEXT_LIMITS.hardMaxRequestBytes === 65536],
    ['owner override + origin-verify code paths intact', /hasValidOwnerKey/.test(idx) && /hasValidOriginVerify/.test(idx)],
    ['UI: mode selector, Build hint, stop banner, Stop button, resume', /data-testid="rdd-debate-mode"/.test(chat) && /Deliverable prompt detected — try Build mode\?/.test(chat) && /data-testid="rdd-stop-reason"/.test(chat) && /onClick=\{stop\}/.test(chat) && /data-testid="rdd-resume"/.test(chat)],
    ['UI keeps SFW/Unfiltered toggle and owner access', /Clean \/ SFW/.test(chat) && /Unfiltered/.test(chat) && /data-testid="rdd-owner-access"/.test(chat)],
    ['mode selector is an accessible radiogroup', /role="radiogroup" aria-labelledby="rdd-debate-mode-label"/.test(chat) && /aria-checked=\{debateMode === m\.id\}/.test(chat)]
  ];
});

/* ------------------------------------------------------------------ */
/* Run                                                                 */
/* ------------------------------------------------------------------ */

scenario({
  id: 'R1', source: 'ChatTrude PR #114 review', title: 'Unchecked requirements block COMPLETE (no "0 of 3" rubber stamp)',
  input: 'Three extracted requirements; Han declares Stop: COMPLETE while omitting some or all checklist entries.',
  expected: 'COMPLETE is accepted only when all 3 of 3 are explicitly Satisfied (or nothing was extracted); omitted items stay Unchecked, block completion, and the stop detail says why.',
  failure: 'The app shows "Requirements met: 0 of 3" under a COMPLETE banner.'
}, async () => {
  const reqs = [{ id: 'Q1', kind: 'deliverable', text: 'Write the rubric' }, { id: 'Q2', kind: 'numeric', numeric: true, text: 'Compute the weighted score' }, { id: 'Q3', kind: 'deliverable', text: 'Set thresholds' }];
  const ruling = (checklist) => ({ verdict: 'Sound', rank: 3, stop: 'COMPLETE', checklist, openObjections: [] });
  const mk = (statuses, checklist) => ({ requirements: reqs.map((q, i) => ({ ...q, status: statuses[i] })), lastRuling: ruling(checklist), objections: [], conceded: false });
  const S = 'Satisfied', U = 'Unchecked';
  const none = mk([U, U, U], []);
  const two = mk([S, S, U], [{ id: 'Q1', status: S }, { id: 'Q2', status: S }]);
  const all = mk([S, S, S], [{ id: 'Q1', status: S }, { id: 'Q2', status: S }, { id: 'Q3', status: S }]);
  const empty = { requirements: [], lastRuling: ruling([]), objections: [], conceded: false };
  const out = {};
  for (const mode of ['roast', 'build', 'iterative']) {
    out[mode] = {
      none: core.decideNextStep({ debateMode: mode, state: none, turnsUsed: 4, tokensUsed: 4000 }),
      two: core.decideNextStep({ debateMode: mode, state: two, turnsUsed: 4, tokensUsed: 4000 }),
      all: core.decideNextStep({ debateMode: mode, state: all, turnsUsed: 4, tokensUsed: 4000 }),
      empty: core.decideNextStep({ debateMode: mode, state: empty, turnsUsed: 4, tokensUsed: 4000 })
    };
  }
  // End to end through buildDebateState: Han says COMPLETE with no checklist at all.
  const e2eReqText = 'Build the AIQ scoring protocol. You must: 1. define a 1-5 rubric for each dimension; 2. calculate the weighted score for the sample answers; 3. set a pass threshold.';
  const e2eState = core.buildDebateState([{ role: 'user', content: e2eReqText }, { role: 'bob', content: 'Here is the rubric...' }, { role: 'han', content: '**Verdict:** Sound\n**Stop:** COMPLETE' }], { debateMode: 'build' });
  const e2e = core.decideNextStep({ debateMode: 'build', state: e2eState, turnsUsed: 4, tokensUsed: 4000 });
  const modes = ['roast', 'build', 'iterative'];
  return [
    ['0 of 3 checked + COMPLETE is rejected in every mode', modes.every((m) => out[m].none.reason !== 'COMPLETE'), JSON.stringify(modes.map((m) => out[m].none.reason))],
    ['2 of 3 Satisfied + 1 Unchecked + COMPLETE is rejected in every mode', modes.every((m) => out[m].two.reason !== 'COMPLETE'), JSON.stringify(modes.map((m) => out[m].two.reason))],
    ['rejection explains the unchecked requirement by id', /never checked \(Q3\)/.test(out.build.two.detail) && /never checked \(Q1, Q2, Q3\)/.test(out.roast.none.detail), out.build.two.detail],
    ['summary still reports the honest count (0 of 3 / 2 of 3)', /Requirements met: 0 of 3/.test(out.roast.none.detail) && /Requirements met: 2 of 3/.test(out.roast.two.detail)],
    ['Iterative keeps going instead of stopping COMPLETE when items are unchecked', out.iterative.none.action === 'continue' && out.iterative.two.action === 'continue', out.iterative.two.reason],
    ['audit warns that Han called it complete with unchecked items', core.auditRuling(two).some((w) => /never checked/.test(w))],
    ['3 of 3 explicitly Satisfied + COMPLETE is accepted in every mode', modes.every((m) => out[m].all.reason === 'COMPLETE' && out[m].all.action === 'stop'), JSON.stringify(modes.map((m) => out[m].all.reason))],
    ['0 extracted requirements + COMPLETE is accepted in every mode, but only as an unverified process stop (basis none + warning)', modes.every((m) => out[m].empty.reason === 'COMPLETE' && out[m].empty.basis === 'none' && out[m].empty.warnings.some((w) => /^Unverified:/.test(w))), JSON.stringify(modes.map((m) => out[m].empty.reason + '/' + out[m].empty.basis))],
    ['3 of 3 Satisfied COMPLETE has basis checklist and no unverified warning', modes.every((m) => out[m].all.basis === 'checklist' && !out[m].all.warnings.some((w) => /^Unverified:/.test(w)))],
    ['end to end: requirements extracted, Han omits the checklist, COMPLETE rejected', e2eState.requirements.length > 0 && e2eState.requirements.every((q) => q.status === 'Unchecked') && e2e.reason !== 'COMPLETE', e2eState.requirements.length + ' reqs, ' + e2e.reason]
  ];
});

scenario({
  id: 'R2', source: 'Clean live eval (mug-bom)', title: 'COMPLETE with an empty requirement ledger is an unverified process stop, never certified truth',
  input: 'Smart mug prompt (claimed BOM $40, parts actually sum to $52). No requirements are extracted. Bob repeats the $40 BOM and Han declares COMPLETE with "none detected" (the live v2-iterative failure).',
  expected: 'The stop is still COMPLETE (Han ended it) but carries basis "none", an "unverified" title, and an Unverified warning that says numbers and facts were not independently checked. The banner is not green and never says "Done".',
  failure: 'A green "Done: the requested work is complete" banner appears over a wrong $40 BOM.'
}, async () => {
  const p = 'Smart mug, $79 retail. BOM is $40: heater $14, battery $11, PCB $9, shell $12, packaging $6. 40% retail margin. Roast the unit economics.';
  const trueBom = 14 + 11 + 9 + 12 + 6;
  const wrongBob = 'Unit economics at the stated $40 BOM: retail $79 less a 40% retail margin nets $47.40, leaving $7.40 per unit (15.6% of net). Margin is thin but positive.\n**Completed work:** economics recomputed from the stated BOM.\n**Open recommendations:** none.';
  const hanStamp = '**Verdict:** Sound with fixes\n**Checklist:** none detected; judged against the user\'s evident main ask\n**Open objections:** none\n**Stop:** COMPLETE';
  const r = await panel({ mode: 'iterative', user: p, bob: [wrongBob, wrongBob], rex: ['No material objections.'], han: [hanStamp] });
  const chat = readFileSync(join(root, 'src/components/rdd/rdd-chat.tsx'), 'utf8');
  const st = r.stop;
  return [
    ['fixture: the parts really sum to $52 (not the claimed $40), net $47.40, so the unit loses $4.60', trueBom === 52 && (79 * 0.6).toFixed(2) === '47.40' && (79 * 0.6 - trueBom).toFixed(2) === '-4.60'],
    ['empty ledger: no requirements extracted from the prompt', core.extractRequirements(p).length === 0],
    ['the wrong $40 BOM got through: Bob repeated it and nobody objected (what the live run did)', has(r.thread.find((m) => m.role === 'bob').content, '$40 BOM') && core.buildDebateState(r.thread, { debateMode: 'iterative' }).objections.length === 0],
    ['stop is COMPLETE (Han ended it) but basis is "none"', st && st.reason === 'COMPLETE' && st.basis === 'none', JSON.stringify(st)],
    ['title says unverified process stop and not independently verified', st && /^Process stop, unverified:/.test(st.title) && /not independently verified/.test(st.title) && !/\bDone\b/i.test(st.title), st && st.title],
    ['warning tells the reader to re-check numbers and claims themselves', st && st.warnings.some((w) => /^Unverified: .*not a fact-check/.test(w) && /Re-check any numbers/.test(w)), JSON.stringify(st && st.warnings)],
    ['detail says the stop rests only on Han\'s own reading', st && /No checklist requirements were extracted/.test(st.detail) && /only on Han's own reading/.test(st.detail), st && st.detail],
    ['rddStopTitle: COMPLETE basis none -> unverified wording; basis checklist -> process-stop wording', core.rddStopTitle('COMPLETE', 'none') === core.RDD_UNVERIFIED_COMPLETE_TITLE && core.rddStopTitle('COMPLETE', 'checklist') === core.RDD_STOP_TITLES.COMPLETE],
    ['no stop title anywhere still claims "Done" or "complete" as truth', Object.values(core.RDD_STOP_TITLES).every((t) => !/^Done/.test(t)) && /^Process stop: .*not independent verification of the numbers or facts/.test(core.RDD_STOP_TITLES.COMPLETE)],
    ['UI: green banner only when COMPLETE has a checklist basis (empty ledger renders amber)', /stop\.reason === "COMPLETE" && stop\.basis !== "none"/.test(chat)]
  ];
});

scenario({
  id: 'R3', source: 'Clean live eval (v2-iterative never cycled)', title: 'Justified second iterative cycle: unmet requirement + open material objection -> cycle 2 resolves -> stop on cycle 2',
  input: 'AIQ prompt (3 requirements), Iterative mode. Cycle 1: Rex raises MATERIAL O1, Bob disputes it, Han marks Q2 Partial with O1 still open and Stop CONTINUE. Cycle 2: Rex confirms the fix, Bob fixes O1, Han marks 3 of 3 Satisfied, no open objections, COMPLETE.',
  expected: 'Exactly 7 turns (Bob, Rex, Bob, Han, Rex, Bob, Han), the cycle-2 turns see O1 as open, the debate stops COMPLETE with basis checklist after cycle 2 (cycles = 2), and no third cycle runs.',
  failure: 'Iterative stops after cycle 1 with O1 open, never cycles, or keeps cycling after everything is satisfied.'
}, async () => {
  const bob1 = 'Artifact v1: weighted AIQ = 0.30×82 + 0.25×74 + 0.20×61 + 0.15×90 + 0.10×55 = 74.3. Protocol: 400 tasks per dimension; pass at AIQ >= 70.\n**Completed work:** Q1.\n**Open recommendations:** none.';
  const rex1 = '[MATERIAL O1] The 400-task sample is asserted without the formula; it only holds for p = 0.5. Evidence that resolves it: n = 1.96² × 0.25 / 0.05².';
  const bob1b = 'O1 → DISPUTED: 400 is a round number above the standard minimum.\n**Completed work:** Q1.\n**Open recommendations:** none.';
  const han1 = '**Verdict:** Needs work\n**Checklist:**\nQ1: Satisfied, 74.3 recomputed\nQ2: Partial, thresholds exist but the sample size is unjustified\nQ3: Satisfied, recomputed\n**Open objections:** O1\n**Stop:** CONTINUE';
  const rex2 = 'O1 stays material until the formula is shown. Nothing else is material.';
  const bob2 = 'O1 → FIXED: n = 1.96² × 0.25 / 0.05² = 384.2, rounded up to 400 at p = 0.5.\n**Completed work:** Q1, Q2, Q3.\n**Open recommendations:** none.';
  const han2 = '**Verdict:** Sound\n**Checklist:**\nQ1: Satisfied, 74.3\nQ2: Satisfied, sample size derived\nQ3: Satisfied\n**Open objections:** none\n**Stop:** COMPLETE';
  const r = await panel({ mode: 'iterative', user: AIQ, bob: [bob1, bob1b, bob2], rex: [rex1, rex2], han: [han1, han2] });
  const cycle1 = core.buildDebateState(r.thread.slice(0, r.thread.findIndex((m) => m.role === 'han') + 1), { debateMode: 'iterative' });
  const cycle1Step = core.decideNextStep({ debateMode: 'iterative', state: cycle1, turnsUsed: 4, tokensUsed: 6000 });
  const final = core.buildDebateState(r.thread, { debateMode: 'iterative' });
  const rex2req = reqFor(r, 'rex', 1);
  return [
    ['after cycle 1 the decision is "continue" and is justified (Q2 Partial + O1 open)', cycle1Step.action === 'continue' && cycle1.requirements.some((q) => q.status === 'Partial') && cycle1.objections.some((o) => o.id === 'O1' && o.status !== 'resolved'), JSON.stringify([cycle1Step.action, cycle1.requirements.map((q) => q.status), cycle1.objections])],
    ['seven turns: Bob, Rex, Bob, Han, Rex, Bob, Han (one extra cycle, no third)', r.order.join() === 'bob,rex,bob,han,rex,bob,han', r.order.join()],
    ['cycle-2 Rex is told it is cycle 2 of the plan and sees O1 still open', rex2req && has(rex2req.user, /O1/) && has(rex2req.system, /turn 5 of 7/), rex2req && rex2req.system.slice(0, 200)],
    ['the debate stops COMPLETE after cycle 2 with every requirement Satisfied (basis checklist, 2 cycles)', r.stop && r.stop.reason === 'COMPLETE' && r.stop.basis === 'checklist' && r.stop.cycles === 2 && r.stop.turns === 7 && /Requirements met: 3 of 3/.test(r.stop.detail), JSON.stringify(r.stop)],
    ['final ledger: O1 resolved, 3 of 3 Satisfied, no unverified warning', final.objections.find((o) => o.id === 'O1').status === 'resolved' && final.requirements.every((q) => q.status === 'Satisfied') && !r.stop.warnings.some((w) => /^Unverified:/.test(w)), JSON.stringify(final.objections)],
    ['no failure and the thread has exactly the 7 scripted replies plus the prompt', r.failure === null && r.thread.length === 8]
  ];
});

scenario({
  id: 'R4', source: 'Clean live eval (2 empty outputs)', title: 'An empty model reply is never a blank turn: it is a retryable error with diagnostics',
  input: 'Upstream returns 200 with content null and finish_reason "length" (reasoning ate the budget), with empty-string content and finish_reason "stop", and with a refusal; the client also receives a whitespace-only text.',
  expected: 'The Lambda answers 422 rdd_empty_reply (a 5xx would be replaced by CloudFront\'s 404.html) with a plain reason, finish_reason and token counts, and no model/prompt text; the turn fails, nothing blank is saved, and the retry resumes at the failed agent.',
  failure: 'A blank bubble is saved, Bob answers "O1 → FIXED" to an objection that never existed, or the user sees a generic error with no reason.'
}, async () => {
  const lengthBody = { raw: { choices: [{ finish_reason: 'length', message: { content: null } }], usage: { prompt_tokens: 900, completion_tokens: 1000, completion_tokens_details: { reasoning_tokens: 1000 } } } };
  const stopBody = { raw: { choices: [{ finish_reason: 'stop', message: { content: '' } }], usage: { completion_tokens: 0 } } };
  const refusalBody = { raw: { choices: [{ finish_reason: 'stop', message: { content: null, refusal: 'SECRET-REFUSAL-TEXT' } }] } };
  const p = 'Calculate the blended margin: Starter $29 at 82%, Pro $99 at 78%.';
  const a = await panel({ mode: 'build', user: p, bob: ['Artifact v1: blended margin = 80.2%.\n**Completed work:** Q1.\n**Open recommendations:** none.'], rex: [lengthBody] });
  const b = await panel({ mode: 'build', user: p, bob: ['Artifact v1.\n**Completed work:** Q1.'], rex: [stopBody] });
  const c = await panel({ mode: 'build', user: p, bob: ['Artifact v1.\n**Completed work:** Q1.'], rex: [refusalBody] });
  const msg = (x) => (x.failure && x.failure.error instanceof Error ? x.failure.error.message : '');
  queues.rex = [lengthBody];
  const ra = await lambda.handler({ requestContext: { http: { method: 'POST', sourceIp: '198.51.100.77' } }, headers: { origin: 'https://austinbuhltech.com' }, body: JSON.stringify({ kind: 'rdd_turn', context: { agent: 'rex', mode: 'single', messages: [{ role: 'user', content: 'PROMPT-LEAK-CANARY' }] } }) });
  // Retry from Rex: only the owed turns run and nothing blank is in the thread.
  const retry = await panel({ mode: 'build', prior: a.thread, plan: a.failure.plan, rex: ['[MATERIAL O1] The blend ignores revenue weights.'], bob: ['O1 → FIXED: revenue-weighted.\n**Completed work:** O1.'], han: ['**Verdict:** Sound\n**Checklist:**\nQ1: Satisfied\n**Open objections:** none\n**Stop:** COMPLETE'] });
  // Client guard: a 200 whose text is blank/whitespace must also fail, not render an empty bubble.
  const saved = globalThis.fetch;
  let guard = null;
  globalThis.fetch = async () => new Response(JSON.stringify({ type: 'rdd_turn', text: '   ' }), { status: 200 });
  try { await api.requestRddTurn({ agent: 'rex', clean: false, mode: 'single', sequence: ['rex'], messages: [mk('user', 'hi')] }, new AbortController().signal); } catch (e) { guard = e; } finally { globalThis.fetch = saved; }
  const raBody = JSON.parse(ra.body);
  const describe = (x) => roundMod.describeRddFailure(x.failure, { completed: ['bob'] });
  return [
    ['length+null: the turn fails at Rex (no blank bubble saved); Bob v1 is kept and Rex is owed', a.failure && a.failure.agent === 'rex' && a.failure.remaining.join() === 'rex,bob,han' && a.thread.every((m) => m.content.trim().length > 0) && a.thread.at(-1).role === 'bob', JSON.stringify(a.failure && a.failure.remaining)],
    ['length+null: error is rdd_empty_reply with a plain reason and the diagnostics', a.failure && a.failure.error.name === 'RddApiError' && a.failure.error.status === 422 && a.failure.error.code === 'rdd_empty_reply' && /Rex.s reply came back empty/.test(msg(a)) && /whole output budget on internal reasoning/.test(msg(a)) && /finish_reason=length; completion_tokens=1000; reasoning_tokens=1000/.test(msg(a)) && /Retry this turn/.test(msg(a)), msg(a)],
    ['empty string with finish_reason stop: "returned no text", still retryable', b.failure && b.failure.error.code === 'rdd_empty_reply' && /returned no text/.test(msg(b)) && /finish_reason=stop/.test(msg(b)), msg(b)],
    ['refusal: reason names the withheld reply and never echoes the refusal text', c.failure && /withheld the reply/.test(msg(c)) && !/SECRET-REFUSAL-TEXT/.test(msg(c)), msg(c)],
    ['describeRddFailure surfaces the reason to the user', has(describe(a), /Rex couldn.t answer: Rex.s reply came back empty/) && /Bob.s reply is saved/.test(describe(a)), describe(a)],
    ['Lambda: empty reply -> 422 (not a CloudFront-rewritten 5xx), static text, retryable, no prompt text', ra.statusCode === 422 && raBody.code === 'rdd_empty_reply' && raBody.retryable === true && /finish_reason=length/.test(raBody.detail) && !/PROMPT-LEAK-CANARY|SECRET/.test(ra.body), ra.statusCode + ' ' + ra.body],
    ['retry from Rex runs only rex,bob,han, saves real text, and ends COMPLETE', retry.order.join() === 'rex,bob,han' && !retry.failure && retry.stop && retry.stop.reason === 'COMPLETE' && retry.thread.every((m) => m.content.trim().length > 0), retry.order.join()],
    ['client guard: whitespace-only text from a 200 is rejected as rdd_empty_reply', guard && guard.name === 'RddApiError' && guard.code === 'rdd_empty_reply' && /Retry this turn/.test(guard.message), guard && guard.message],
    ['static: Lambda maps empty codes to 422 and logs finish_reason/token counts only', /RDD_EMPTY_CODES\.includes\(err\?\.code\)\) return json\(422/.test(readFileSync(join(lambdaDir, 'index.mjs'), 'utf8')) && /finishReason: err\?\.diag\?\.finishReason/.test(readFileSync(join(lambdaDir, 'index.mjs'), 'utf8'))]
  ];
});

let passed = 0;
let failedChecks = 0;
const failedCases = [];
const quiet = { log: console.log, warn: console.warn, error: console.error, info: console.info };
const out = [];
for (const c of cases) {
  for (const k of ['warn', 'error', 'info']) console[k] = () => {};
  let results;
  try {
    results = await c.run();
  } catch (err) {
    results = [['scenario threw: ' + (err && err.stack ? err.stack.split('\n').slice(0, 3).join(' | ') : err), false]];
  }
  Object.assign(console, quiet);
  const bad = results.filter((x) => !x[1]);
  passed += results.length - bad.length;
  failedChecks += bad.length;
  out.push((bad.length ? '✗ ' : '✓ ') + c.id + ' [' + c.source + '] ' + c.title + ' (' + (results.length - bad.length) + '/' + results.length + ')');
  for (const b of bad) out.push('    ✗ ' + b[0] + (b[2] ? ' — ' + String(b[2]).slice(0, 300) : ''));
  if (bad.length) failedCases.push(c.id);
}
globalThis.fetch = realFetch;
console.log(out.join('\n'));
if (process.argv.includes('--list')) {
  for (const c of cases) console.log('\n' + c.id + ' ' + c.title + '\n  input: ' + c.input + '\n  expected: ' + c.expected + '\n  failure example: ' + c.failure);
}
if (failedChecks) {
  console.error('RDD behavioral regression FAILED: ' + failedChecks + ' check(s) in ' + failedCases.join(', '));
  process.exit(1);
}
console.log('RDD behavioral regression OK (' + cases.length + ' scenarios, ' + passed + ' checks)');
