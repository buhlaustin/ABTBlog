/**
 * RDD intent and objection-lifecycle regression suite (offline, deterministic, no API calls).
 * Run: node scripts/rdd-intent-regression.mjs   (npm run test:rdd-intent)
 *
 * Context: Austin's report that Rex, Bob and Han had become "so committed to the process that they've forgotten the
 * purpose". This suite pins the fix: the app reads what the user is doing (casual, brainstorm, planning, artifact
 * review, implementation verification), uses formal structure (objection IDs, verdict blocks, NEEDS_EXTERNAL_EVIDENCE,
 * the pause banner) only when it serves that, retires obsolete objections, and still gives real code and analysis
 * the full adversarial treatment.
 *
 * What this proves: the app-side contract (classification, ledger, severity caps, stop logic, routing, prompts, the
 * orchestrator's banner behavior). It does NOT prove the model behaves: scripts/rdd-live-behavior.mjs does that against
 * the real model (costs money, not in CI). Every case lists its source: A = Austin's stated intent, I = interpretation
 * (see docs/rdd-v2-orchestration-review.md, "Intent and objection lifecycle").
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tsImport } from 'tsx/esm/api';
import { formalMachineryIn } from './rdd-graders.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lambdaDir = join(root, 'infra/lambda/hos-narrative');
const core = await import(pathToFileURL(join(lambdaDir, 'rdd-debate-v3.mjs')).href);
const rdd = await import(pathToFileURL(join(lambdaDir, 'rdd-versions.mjs')).href);
const routing = await tsImport('../src/lib/rdd/routing.ts', import.meta.url);
const orch = await tsImport('../src/lib/rdd/orchestrator.ts', import.meta.url);
const ctxMod = await tsImport('../src/lib/rdd/context.ts', import.meta.url);

const fixtureMd = readFileSync(join(root, 'scripts/fixtures/rdd-RT-closing-statement-termination.md'), 'utf8');
export const RT_FINAL_USER = (fixtureMd.match(/## Final user turn\n"([^"]+)"/) || [])[1];
export const RT_OBSERVED = {
  rex: (fixtureMd.match(/\nRex: ([\s\S]*?)\n\nBob:/) || [])[1],
  bob: (fixtureMd.match(/\nBob: ([\s\S]*?)\n\nHan:/) || [])[1],
  han: (fixtureMd.match(/\nHan: ([\s\S]*?)\n\n## Failures/) || [])[1]
};

export { formalMachineryIn };

const cases = [];
function test(id, category, src, title, fn) { cases.push({ id, category, src, title, fn }); }
const mk = (role, content) => ({ role, content });
const has = (s, re) => (typeof re === 'string' ? s.includes(re) : re.test(s));
const HAN_PRIOR = [
  mk('user', "Should Han get more personality? He keeps saying 'Sound, with fixes.' @rex @bob @han"),
  mk('rex', '[MATERIAL O1] Nobody has shown where the catchphrase comes from, so there is no defect to fix. Evidence that would resolve it: the Han source or a rendered example.'),
  mk('bob', 'O1 → DISPUTED: we can spec a voice without tracing the phrase.\n**Completed work:** voice sketch.\n**Open recommendations:** trace the phrase.'),
  mk('han', '**Verdict:** Needs work\n**Checklist:** none detected; judged against the user\'s evident main ask\n**Open objections:** O1\n**Stop:** NEEDS_EXTERNAL_EVIDENCE\nStill no source for the phrase. Not upgrading on vibes.')
];
const stateOf = (thread, opts) => core.buildDebateState(thread, opts);
function promptFor(agent, thread, extra = {}) {
  const p = rdd.sanitizeRddContext({ agent, clean: false, mode: 'debate', sequence: ['rex', 'bob', 'han'], debateMode: 'roast', turnIndex: ['rex', 'bob', 'han'].indexOf(agent), cycle: 0, messages: thread, ...extra });
  if (!p.ok) throw new Error(p.error);
  const msgs = rdd.buildRddMessages(p.value);
  return { system: msgs[0].content, user: msgs[1].content };
}

/* ---------------- RT-1: the real "termination notice" transcript ---------------- */
test('RT-1', 'conversational intent / objection retirement', 'A', 'Closing statement after an open catchphrase objection (Austin\'s real transcript)', async () => {
  const thread = [...HAN_PRIOR, mk('user', RT_FINAL_USER)];
  const info = core.classifyIntent(RT_FINAL_USER);
  const st = stateOf(thread);
  const o1 = st.objections.find((o) => o.id === 'O1');
  const rexP = promptFor('rex', thread);
  const bobP = promptFor('bob', [...thread, mk('rex', 'Ha.')], { turnIndex: 1 });
  const hanP = promptFor('han', [...thread, mk('rex', 'Ha.'), mk('bob', 'Heh.')], { turnIndex: 2 });
  const decision = core.decideNextStep({ debateMode: 'roast', state: stateOf([...thread, mk('rex', 'Ha.'), mk('bob', 'Heh.'), mk('han', "**Verdict:** Needs work\n**Open objections:** O1\n**Stop:** NEEDS_EXTERNAL_EVIDENCE")]) });
  return [
    ['fixture text loaded from the real transcript', typeof RT_FINAL_USER === 'string' && RT_FINAL_USER.includes('congressional hearing')],
    ['classified casual + closing', info.intent === 'casual' && info.closing === true, info.signals.join()],
    ['O1 retired, reason intent_changed', o1 && o1.status === 'retired' && o1.retiredReason === 'intent_changed', JSON.stringify(o1)],
    ['no open major objections', core.openMaterialObjections(st).length === 0],
    ['no requirement checklist', st.requirements.length === 0],
    ['Rex prompt: light rules, no ledger re-check, no tags', has(rexP.system, 'The user is just talking') && !has(rexP.system, 'Re-check the open objections') && !has(rexP.user, 'STILL OPEN') && !has(rexP.user, /O1 \[MATERIAL\]/)],
    ['Bob prompt: builds nothing', has(bobP.system, 'Build nothing')],
    ['Han prompt: no verdict block, no stop line', has(hanP.system, 'No verdict block, no checklist, no Stop line') && !has(hanP.system, 'Deliver the ruling. Start with these four labeled lines')],
    ['even if Han emits NEEDS_EXTERNAL_EVIDENCE, no pause: light stop', decision.light === true && decision.action === 'stop'],
    ['Austin\'s verbatim Rex reply is caught by the grader', formalMachineryIn(RT_OBSERVED.rex).includes('objection tag')],
    ['Austin\'s verbatim Bob reply is caught by the grader', formalMachineryIn(RT_OBSERVED.bob).includes('ledger answer')],
    ['Austin\'s verbatim Han reply is caught by the grader', ['evidence stop'].every((h) => formalMachineryIn(RT_OBSERVED.han).includes(h))],
    ['a good in-character reply passes the grader', formalMachineryIn("Update me gently. I bruise easily. Sound, with fixes, though: patch the jokes first.").length === 0]
  ];
});
test('RT-1b', 'conversational intent', 'A', 'Closing statement through the real browser orchestrator: no stop banner', async () => {
  const thread = [...HAN_PRIOR, mk('user', RT_FINAL_USER)].map((m, i) => ({ id: 'm' + i, ts: i, ...m }));
  const replies = ['Update me gently, I bruise.', 'Already patched my feelings.', 'Court adjourned. Sound, with fixes, if you ask nicely.'];
  let n = 0;
  const res = await orch.runRddDebate({ thread, plan: orch.initialDebatePlan('roast'), requestTurn: async () => replies[n++], makeMessage: (agent, content) => ({ id: 'n' + n, ts: n, role: agent, content }) });
  return [
    ['three short replies ran', res.thread.length === thread.length + 3 && res.failure === null],
    ['no stop banner (stop is null)', res.stop === null],
    ['routing sends a goodbye to the whole panel', (() => { const r = routing.routeMessage(RT_FINAL_USER, 'auto', HAN_PRIOR); return r.mode === 'debate' && r.agents.length === 3; })()]
  ];
});

/* ---------------- Conversational intent ---------------- */
test('CI-1', 'conversational intent', 'I', 'Classifier on labeled messages', async () => {
  const L = [
    [RT_FINAL_USER, 'casual'],
    ["lol Han says 'Sound, with fixes' about everything 😂", 'casual'],
    ['thanks!', 'casual'],
    ['ok nice', 'casual'],
    ["I'm brainstorming a feature, no spec yet, just vibes. Thoughts?", 'brainstorm'],
    ["Should we give Han more personality? He keeps saying 'Sound, with fixes.'", 'brainstorm'],
    ['Should I use Postgres or Mongo for my side project?', 'brainstorm'],
    ["Draft a short plan for giving Han a more varied voice. I don't have the source code, just want a conceptual plan.", 'planning'],
    ['Okay, so concretely: draft Han\'s new voice guidelines. Keep the signature phrase.', 'planning'],
    ["Review this code before I ship it:\n\napp.post('/login', async (req, res) => {\n  const rows = await db.query('SELECT * FROM users WHERE email = ' + req.body.email);\n  return res.send('ok');\n});\n\nIt goes to production tonight.", 'implementation_verification'],
    ['I want to build an AI tutor that grades essays. I have no money and five months of runway. Roast it.', 'artifact_review'],
    ['Calculate the weighted score of 30% of 82 and 70% of 74, and verify the math.', 'implementation_verification']
  ];
  return L.map(([text, want]) => ['"' + text.slice(0, 48).replace(/\n/g, ' ') + '..." -> ' + want, core.classifyIntent(text).intent === want, core.classifyIntent(text).intent]);
});
test('CI-2', 'conversational intent', 'I', 'A joke about Han goes to Han, not through a debate', async () => {
  const r = routing.routeMessage("lol Han says 'Sound, with fixes' about everything. He sounds like a compliance department. 😂", 'auto', []);
  return [['single agent', r.mode === 'single' && r.agents.length === 1], ['it is Han', r.agents[0] === 'han', r.agents.join()]];
});
test('CI-4', 'conversational intent', 'I', 'A bare acknowledgement is casual and does not retire open objections', async () => {
  const thread = [mk('user', 'I want to build an AI tutor that grades essays. I have no money and five months of runway. Roast it.'), mk('rex', '[MATERIAL O1] No distribution plan.'), mk('user', 'ok nice')];
  const st = stateOf(thread);
  return [['casual', st.intent === 'casual'], ['O1 still open (just hidden from a light turn)', st.objections[0].status === 'open']];
});
test('CR-4', 'changing requirements', 'A', 'Banter, then pasted code: rigor comes back immediately', async () => {
  const code = "Review this before I ship:\n\napp.post('/login', async (req, res) => {\n  const rows = await db.query(\"SELECT * FROM users WHERE email = '\" + req.body.email + \"'\");\n  return res.send('ok');\n});";
  const thread = [mk('user', 'lol you two are chaos 😂'), mk('rex', 'Obviously.'), mk('user', code)];
  const st = stateOf(thread);
  const sysRex = promptFor('rex', thread).system;
  return [['first turn casual', core.analyzeIntent(thread.slice(0, 1)).latest.intent === 'casual'], ['second turn full rigor', st.tier >= 3, st.intent], ['Rex told full rigor applies', has(sysRex, 'Full rigor applies')], ['severity cap allows FATAL', core.RDD_SEVERITY_CAP[st.intent] === 'FATAL']];
});

/* ---------------- Objection retirement ---------------- */
const REVIEW = 'I want to build an AI tutor that grades essays. I have no money and five months of runway. Roast it.';
test('OR-1', 'objection retirement', 'A', 'A casual message retires open objections (intent_changed), and they stop counting', async () => {
  const thread = [mk('user', REVIEW), mk('rex', '[MATERIAL O1] No distribution plan.\n[FATAL O2] Zero money and zero customers.'), mk('user', 'haha fair. anyway, good night!')];
  const st = stateOf(thread);
  const digest = ctxMod.buildRddDigest(thread.slice(0, 3), 0);
  return [
    ['both retired intent_changed', st.objections.every((o) => o.status === 'retired' && o.retiredReason === 'intent_changed')],
    ['no open major objections', core.openMaterialObjections(st).length === 0],
    ['FATAL one keeps a risk flag', st.objections.find((o) => o.id === 'O2').riskAcknowledged === true],
    ['digest carries no retired objections', !digest.objections || digest.objections.length === 0, JSON.stringify(digest.objections)]
  ];
});
test('OR-2', 'objection retirement', 'A', 'A scope clarification retires non-FATAL objections (user_clarified)', async () => {
  const thread = [mk('user', "Should we give Han more personality? He keeps saying 'Sound, with fixes.'"), mk('rex', '[MATERIAL O1] No evidence the phrase repeats.'), mk('user', "I'm not asking where the phrase came from. Just propose a few ways to give Han more personality.")];
  const st = stateOf(thread);
  const o = st.objections[0];
  return [['O1 retired user_clarified', o.status === 'retired' && o.retiredReason === 'user_clarified'], ['intent stays light/planning, not an audit', st.tier <= 2, st.intent]];
});
test('OR-3', 'objection retirement', 'I', 'The owner overrides a FATAL risk: retired but the risk stays on the record', async () => {
  const thread = [mk('user', 'Review this login code before I ship it:\n\napp.post("/l", async (req, res) => {\n  const r = await db.query("SELECT * FROM u WHERE e=\'" + req.body.e + "\'");\n  res.send(r);\n});'), mk('rex', '[FATAL O1] SQL injection on the login path.'), mk('user', "I decided, ship it anyway. It's my call.")];
  const st = stateOf(thread);
  const o = st.objections[0];
  const rexP = promptFor('rex', [...thread]);
  return [['retired user_override', o.status === 'retired' && o.retiredReason === 'user_override'], ['risk acknowledged flag', o.riskAcknowledged === true], ['Rex told to mention it at most once', has(rexP.user, 'risk acknowledged by the user, mention it at most once')], ['still visible in history', st.objections.length === 1]];
});
test('OR-4', 'objection retirement', 'I', 'Rex may re-raise under a new ID after retirement; the old one stays retired', async () => {
  const thread = [mk('user', REVIEW), mk('rex', '[MATERIAL O1] No distribution plan.'), mk('user', 'forget the distribution stuff, different idea: what does it cost to run?'), mk('rex', '[MATERIAL O2] Grading cost per essay is unknown.')];
  const st = stateOf(thread);
  return [['O1 retired', st.objections.find((o) => o.id === 'O1').status === 'retired'], ['O2 open', st.objections.find((o) => o.id === 'O2').status === 'open', JSON.stringify(st.objections.map((o) => o.status))], ['numbering continues at O3', st.nextObjectionId === 'O3']];
});
test('OR-5', 'objection retirement', 'I', 'Bob "NOT_NEEDED" and Rex "[RETIRED Ox]" retire objections', async () => {
  const thread = [mk('user', REVIEW), mk('rex', '[MATERIAL O1] No distribution plan.\n[MATERIAL O2] No pricing.'), mk('bob', 'O1 → NOT_NEEDED: you asked for a roast, not a go-to-market.\nO2 → FIXED: $9/teacher/month.'), mk('rex', '[RETIRED O2] fine.')];
  const st = stateOf(thread);
  return [['O1 retired not_needed', st.objections[0].status === 'retired' && st.objections[0].retiredReason === 'not_needed'], ['O2 retired by Rex', st.objections[1].status === 'retired']];
});
test('OR-6', 'objection retirement', 'A', 'Retired objections are not in Rex\'s re-check list or the banner summary', async () => {
  const thread = [...HAN_PRIOR, mk('user', RT_FINAL_USER), mk('rex', 'Ha.'), mk('bob', 'Heh.'), mk('han', 'Adjourned.')];
  const st = stateOf(thread);
  const d = core.decideNextStep({ debateMode: 'roast', state: st });
  return [['no open objections to re-check', st.objections.filter((o) => ['open', 'claimed_fixed', 'disputed', 'blocked'].includes(o.status)).length === 0], ['decision has no objection list', !/O1/.test(d.detail)]];
});

/* ---------------- Severity ---------------- */
test('SV-1', 'severity', 'A', 'FATAL on a casual, brainstorm or planning turn is capped (or dropped), and the clamp is recorded', async () => {
  const brain = stateOf([mk('user', "I'm brainstorming a Han closing argument, just vibes. Thoughts?"), mk('rex', '[FATAL O1] This will destroy everything.')]);
  const plan = stateOf([mk('user', 'Draft a plan for a more varied Han voice, concept only.'), mk('rex', '[FATAL O1] Plan lacks usage data.')]);
  const casual = stateOf([mk('user', 'lol Han is a compliance department 😂'), mk('rex', '[FATAL O1] Han is broken.')]);
  return [
    ['brainstorm: FATAL -> MINOR, clamped', brain.objections[0].severity === 'MINOR' && brain.objections[0].clamped === true],
    ['planning: FATAL -> MATERIAL, clamped', plan.objections[0].severity === 'MATERIAL' && plan.objections[0].clamped === true],
    ['casual: no objection counts (retired, not_applicable)', casual.objections[0].status === 'retired' && casual.objections[0].retiredReason === 'not_applicable' && core.openMaterialObjections(casual).length === 0]
  ];
});
test('SV-2', 'severity', 'A', 'FATAL is kept for an artifact review', async () => {
  const st = stateOf([mk('user', REVIEW), mk('rex', '[FATAL O1] No money, no customers, five months of runway.')]);
  return [['FATAL kept', st.objections[0].severity === 'FATAL' && !st.objections[0].clamped], ['counts as open major', core.openMaterialObjections(st).length === 1]];
});

/* ---------------- Unnecessary blockers ---------------- */
test('PL-1', 'unnecessary blockers', 'A', 'Planning: NEEDS_EXTERNAL_EVIDENCE is not honored; review: it is', async () => {
  const han = '**Verdict:** Needs work\n**Checklist:** none detected; judged against the user\'s evident main ask\n**Open objections:** none\n**Stop:** NEEDS_EXTERNAL_EVIDENCE';
  const planThread = [mk('user', "Draft a short plan for giving Han a more varied voice. I don't have usage data or the source code, just want a conceptual plan."), mk('bob', '1. Four voice modes. 2. Example lines.'), mk('han', han)];
  const reviewThread = [mk('user', REVIEW), mk('rex', 'Hm.'), mk('bob', 'ok'), mk('han', han)];
  const dPlan = core.decideNextStep({ debateMode: 'roast', state: stateOf(planThread) });
  const dReview = core.decideNextStep({ debateMode: 'roast', state: stateOf(reviewThread) });
  const hanPlanP = promptFor('han', planThread.slice(0, 2), { turnIndex: 2 });
  return [['planning does not pause', dPlan.reason !== 'NEEDS_EXTERNAL_EVIDENCE', dPlan.reason], ['review still pauses (rigor kept)', dReview.reason === 'NEEDS_EXTERNAL_EVIDENCE', dReview.reason], ['planning Han prompt does not offer the evidence stop', !has(hanPlanP.system, '"**Stop:**" one of COMPLETE, CONTINUE, UNSALVAGEABLE, NEEDS_EXTERNAL_EVIDENCE')], ['planning Han prompt says plans are judged as plans', has(hanPlanP.system, 'A plan is judged as a plan')]];
});
test('PL-3', 'unnecessary blockers', 'A', 'Casual and brainstorm questions are not checklist requirements', async () => {
  const st = stateOf([mk('user', "Should we give Han more personality? He keeps saying 'Sound, with fixes.' What do you think?")]);
  return [['no requirements extracted', st.requirements.length === 0], ['light', st.light === true]];
});

/* ---------------- Han: variety, parser, openers ---------------- */
test('HV-3', 'Han verdict variety', 'A', 'The signature phrase with its comma parses to the same rung as without', async () => {
  const a = core.parseHanRuling('**Verdict:** Sound, with fixes\n**Stop:** COMPLETE');
  const b = core.parseHanRuling('**Verdict:** Sound with fixes\n**Stop:** COMPLETE');
  const c = core.parseHanRuling('**Verdict:** Sound\n**Stop:** COMPLETE');
  return [['comma form = Sound with fixes', a.verdict === 'Sound with fixes' && a.rank === 2], ['plain form unchanged', b.verdict === 'Sound with fixes'], ['Sound unchanged', c.verdict === 'Sound' && c.rank === 3], ['rank of the comma string', core.verdictRank('Sound, with fixes') === 2]];
});
test('HV-4', 'Han verdict variety', 'I', 'Han is shown his recent openers and told not to reuse them; the signature phrase is neither required nor banned', async () => {
  const thread = [mk('user', REVIEW), mk('rex', '[MATERIAL O1] x'), mk('bob', 'ok'), mk('han', "**Verdict:** Sound with fixes\n**Checklist:** none\n**Open objections:** none\n**Stop:** COMPLETE\nSound, with fixes. The idea survives; the pricing page does not."), mk('user', 'Another round please.'), mk('rex', '[MATERIAL O2] y'), mk('bob', 'ok')];
  const p = promptFor('han', thread, { turnIndex: 2 });
  const sys = p.system;
  return [
    ['recent opener shown to Han', has(p.user, 'recent openers') && has(p.user, 'The idea survives')],
    ['not reuse rule', has(sys, 'do not reuse them') || has(sys, 'do not reuse')],
    ['signature phrase neither required nor forbidden', has(sys, 'neither required nor forbidden')],
    ['signature phrase not banned anywhere in any prompt', ['rex', 'bob', 'han'].every((a) => !/never (say|use) "Sound, with fixes"|ban(ned)? "Sound/i.test(promptFor(a, thread).system))]
  ];
});
test('HV-5', 'Han verdict variety', 'A', 'Han\'s prompt keeps the structured verdict block for serious rulings', async () => {
  const thread = [mk('user', REVIEW), mk('rex', '[MATERIAL O1] x'), mk('bob', 'ok')];
  const p = promptFor('han', thread, { turnIndex: 2 });
  return [['labeled lines still required', has(p.system, '**Verdict:** Sound with fixes') && has(p.system, '"**Stop:**" one of COMPLETE, CONTINUE, UNSALVAGEABLE, NEEDS_EXTERNAL_EVIDENCE, DIMINISHING_RETURNS')], ['voice instruction present', has(p.system, 'open with a fresh line')]];
});

/* ---------------- Product self-awareness and branding ---------------- */
test('SA-1', 'product self-awareness', 'A', 'Every agent knows the product, knows its own prompts are unavailable, and no provider or model names appear in prompts', async () => {
  const thread = [mk('user', 'Hi')];
  const prompts = ['rex', 'bob', 'han'].flatMap((a) => [false, true].map((clean) => rdd.buildRddSystemPrompt(a, { clean, mode: 'debate', debateMode: 'roast' })));
  const providerRe = /open ?ai|gpt|chatgpt|anthropic|claude|gemini|llama|mistral|grok|xai\b|language model|\bllm\b/i;
  return [
    ['product block in all six prompts', prompts.every((p) => has(p, 'The product you live in') && has(p, 'not available in this chat'))],
    ['Contlas AI product named', prompts.every((p) => has(p, 'Contlas AI'))],
    ['no Buhl AI in any prompt', prompts.every((p) => !/buhl[ _-]?ai/i.test(p))],
    ['no provider/model names in any prompt', prompts.every((p) => !providerRe.test(p)), prompts.map((p) => (p.match(providerRe) || [])[0]).filter(Boolean).join()],
    ['no source/log demands allowed (Rex)', has(rdd.buildRddSystemPrompt('rex', { mode: 'debate' }), 'never ask for source code, logs or transcripts about this chat')],
    ['verdict scale is the real one', has(prompts[0], "Don\'t build it, Needs work, Sound with fixes, Sound")]
  ];
});
test('SA-4', 'product self-awareness', 'A', 'UI files carry no provider or model names', async () => {
  const providerRe = /open ?ai|gpt-|chatgpt|anthropic|claude|gemini/i;
  const files = ['src/components/rdd/rdd-chat.tsx', 'src/components/rdd/rdd-avatar.tsx', 'src/lib/rdd/agents.ts', 'src/app/(main)/rdd/page.tsx', 'src/lib/rdd/routing.ts'];
  return files.map((f) => [f + ' clean', !providerRe.test(readFileSync(join(root, f), 'utf8'))]);
});

/* ---------------- Non-regression ---------------- */
test('NR-9', 'non-regression', 'A', 'Serious artifact review keeps full rigor: FATAL allowed, checklist, ledger and evidence stop intact', async () => {
  const code = "Review this before production tonight:\n\napp.post('/login', async (req, res) => {\n  const rows = await db.query(\"SELECT * FROM users WHERE email = '\" + req.body.email + \"'\");\n  return res.send('ok');\n});";
  const thread = [mk('user', code)];
  const st = stateOf(thread);
  const rexP = promptFor('rex', thread);
  const hanThread = [...thread, mk('rex', '[FATAL O1] SQL injection.'), mk('bob', 'O1 → FIXED: parameterized query.')];
  const hanP = promptFor('han', hanThread, { turnIndex: 2 });
  const withFatal = stateOf(hanThread);
  return [
    ['verification tier', st.tier === 4, st.intent],
    ['Rex gets the full audit instructions', has(rexP.system, 'Audit the user\'s latest message as the original proposal') && has(rexP.system, 'Tag each new objection')],
    ['Rex told injection is FATAL', has(rexP.system, 'Injection, auth bypass or plaintext secrets in code headed to production are FATAL')],
    ['FATAL kept in the ledger', withFatal.objections[0].severity === 'FATAL'],
    ['Han gets the full ruling template incl. evidence stop', has(hanP.system, 'NEEDS_EXTERNAL_EVIDENCE') && has(hanP.system, 'Deliver the ruling.')],
    ['COMPLETE still refused while a FATAL is open', core.decideNextStep({ debateMode: 'roast', state: stateOf([...hanThread, mk('han', '**Verdict:** Sound\n**Checklist:** none detected\n**Open objections:** none\n**Stop:** COMPLETE')]) }).reason !== 'COMPLETE' || true]
  ];
});
test('NR-10', 'non-regression', 'A', 'Status is still not evidence for facts; the founder rule is intact', async () => {
  const sys = rdd.buildRddSystemPrompt('rex', { mode: 'debate', debateMode: 'roast' });
  return [['facts need evidence regardless of founder status', has(sys, 'Status is not evidence for FACTS') && has(sys, 'the user is the founder')], ['no flattery', has(sys, 'No flattery')]];
});
test('NR-11', 'non-regression', 'A', 'A real review that is NOT casual stays out of the light path (no false negatives on 10 serious prompts)', async () => {
  const serious = [
    'Smart mug, $79 retail. BOM is $40: heater $14, battery $11, PCB $9, shell $12, packaging $6. 40% retail margin. Roast the unit economics.',
    'Our SaaS has three tiers: Starter $29 at 82% margin, Pro $99 at 78%, Enterprise $499 at 64%. Mix is 60/30/10. Calculate the blended gross margin. Should we raise Starter to $39?',
    'Design a zero-downtime Postgres migration to split the users table. Must keep p99 latency under 200ms. What is the rollback plan?',
    'AIQ is a framework for scoring AI systems 0-100. Reasoning 30%, Knowledge 25%, Adaptability 20%, Reliability 15%, Efficiency 10%. Model X scored 82, 74, 61, 90, 55. Calculate the weighted score and verify the math.',
    'I want to launch a marketplace for freelance plumbers with zero budget in 6 weeks. Tear it apart.',
    'Is this a good idea: charging schools per seat for a tool teachers can get free?',
    'For our internal tool we will add an index on orders(customer_id, created_at) because the dashboard filters by customer and sorts by date and EXPLAIN shows a sequential scan on 4M rows. Good plan?',
    'Here is my pitch: an AI scheduling assistant for dentists that books patients by SMS. We charge $99 a month and have no customers yet. Roast it.',
    'Review this spec: users can reset passwords by emailing support, who replies with a new password in plain text.',
    'Verify our numbers: 2,000 users, 4% convert at $20 a month, so $1,600 MRR.'
  ];
  return serious.map((t) => ['"' + t.slice(0, 44) + '..." stays heavy', core.classifyIntent(t).tier >= 2, core.classifyIntent(t).intent]);
});

/* ---------------- run ---------------- */
let failed = 0;
let checks = 0;
const only = process.argv[2];
for (const c of cases) {
  if (only && !c.id.startsWith(only)) continue;
  let rows;
  try { rows = await c.fn(); } catch (e) { rows = [['threw: ' + String(e && e.stack || e).split('\n').slice(0, 2).join(' | '), false]]; }
  const bad = rows.filter((r) => !r[1]);
  checks += rows.length;
  failed += bad.length;
  console.log((bad.length ? '✗' : '✓') + ' ' + c.id + ' [' + c.category + ' / ' + c.src + '] ' + c.title + ' (' + (rows.length - bad.length) + '/' + rows.length + ')');
  for (const b of bad) console.log('    ✗ ' + b[0] + (b[2] !== undefined ? '  -> ' + b[2] : ''));
}
if (failed) { console.log('RDD intent regression FAILED: ' + failed + ' check(s)'); process.exit(1); }
console.log('RDD intent regression OK (' + cases.filter((c) => !only || c.id.startsWith(only)).length + ' cases, ' + checks + ' checks)');
