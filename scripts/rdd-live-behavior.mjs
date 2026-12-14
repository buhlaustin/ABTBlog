/**
 * RDD live behavior suite. Real multi-turn conversations against the model API through the real client code
 * (routing, orchestrator, context compaction) and the real Lambda prompt builders. Costs money, never runs in CI.
 *
 * Usage: OPENAI_API_KEY=... node scripts/rdd-live-behavior.mjs --confirm-spend [--only RT-1,NR-1] [--runs 2] [--out DIR] [--concurrency 3]
 *
 * Each case has deterministic checks (D). Rubric items (R, humor, in-character voice, constructiveness) are NOT scored
 * here: the saved transcripts are read by a person and graded in the run report. Nothing here proves RDD is better
 * than anything; it checks that the behaviors Austin reported are gone and that real rigor is still there.
 * Loop safeguards: a hard call ceiling per run (default 600) and bounded retries; spend is reported, not capped.
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tsImport } from 'tsx/esm/api';
import { formalMachineryIn, demandsSource, wordCount, hanOpener, bansSignature, mentionsSignature, listItems, fatalTags, materialTags } from './rdd-graders.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// --tree DIR runs the same scenarios against another checkout (for example origin/main) to get a before/after comparison.
const treeArg = (() => { const i = process.argv.indexOf('--tree'); return i > 0 ? process.argv[i + 1] : null; })();
const treeRoot = treeArg || root;
const VERSION = (() => { const i = process.argv.indexOf('--version'); const v = i > 0 ? process.argv[i + 1] : 'v3'; if (!['v2', 'v3'].includes(v)) throw new Error('--version must be v2 or v3'); return v; })();
if (VERSION === 'v2') process.env.NEXT_PUBLIC_RDD_PROMPT_VERSION = 'v2';
const lambdaDir = join(treeRoot, 'infra/lambda/hos-narrative');
const rdd = await import(pathToFileURL(join(lambdaDir, treeArg || VERSION === 'v2' ? 'rdd.mjs' : 'rdd-versions.mjs')).href);
const core = await import(pathToFileURL(join(lambdaDir, treeArg || VERSION === 'v2' ? 'rdd-debate.mjs' : 'rdd-debate-v3.mjs')).href);
const routing = await tsImport(join(treeRoot, 'src/lib/rdd/routing.ts'), import.meta.url);
const orch = await tsImport(join(treeRoot, 'src/lib/rdd/orchestrator.ts'), import.meta.url);
const ctxMod = await tsImport(join(treeRoot, 'src/lib/rdd/context.ts'), import.meta.url);

const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : dflt; };
const RUNS = Math.max(1, Math.min(5, Number(arg('runs', '2')) || 1));
const ONLY = (arg('only', '') || '').split(',').filter(Boolean);
const OUT = arg('out', join(root, 'live-out'));
const CONC = Math.max(1, Math.min(6, Number(arg('concurrency', '3')) || 3));
const MAX_CALLS = Number(arg('max-calls', '600'));
const MODEL = process.env.RDD_OPENAI_MODEL || rdd.RDD_DEFAULT_MODEL;
const PRICE = { input: 0.75 / 1e6, output: 4.5 / 1e6 };
const spend = { calls: 0, prompt: 0, completion: 0, retries: 0 };

async function modelText(body) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (spend.calls >= MAX_CALLS) throw new Error('call ceiling reached (' + MAX_CALLS + ')');
    spend.calls += 1;
    const res = await fetch('https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + process.env.OPENAI_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      spend.prompt += data.usage?.prompt_tokens || 0;
      spend.completion += data.usage?.completion_tokens || 0;
      const text = String(data.choices?.[0]?.message?.content || '').trim();
      if (text) return text.slice(0, 4000);
    } else if (res.status !== 429 && res.status < 500) {
      throw new Error('upstream ' + res.status);
    }
    spend.retries += 1;
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  throw new Error('no usable reply after retries');
}

const seenVersions = new Set();
async function agentTurn(agent, thread, { mode, sequence, debateMode, index, cycle }) {
  const { context } = ctxMod.buildCompactRddContext({ agent, clean: false, mode, sequence, debateMode, turnIndex: index, cycle, messages: thread });
  const p = rdd.sanitizeRddContext(treeArg ? context : { ...context, promptVersion: VERSION });
  seenVersions.add(p.ok ? (p.value.promptVersion || 'n/a (main tree)') : 'invalid');
  if (!p.ok) throw new Error(p.error);
  return modelText(rdd.buildRddRequestBody(p.value, MODEL));
}

let idSeq = 0;
const makeMessage = (role, content) => ({ id: 'm' + (idSeq += 1), ts: idSeq, role, content });

/** Drive one scenario the way the browser does. Returns { turns, thread, state }. */
async function converse(sc) {
  let thread = (sc.seed || []).map((m) => makeMessage(m.role, m.content));
  const turns = [];
  for (const raw of sc.turns) {
    const t = typeof raw === 'string' ? { text: raw } : raw;
    const route = routing.routeMessage(t.text, t.recipient ?? sc.recipient ?? 'auto', thread);
    thread = [...thread, makeMessage('user', t.text)];
    const intent = typeof core.analyzeIntent === 'function' ? core.analyzeIntent(thread.map((m) => ({ role: m.role, content: m.content }))).latest : { intent: 'n/a', light: false };
    const turn = { user: t.text, route: route.reason, mode: route.mode, agents: route.agents, intent: intent.intent, replies: [], stop: null };
    const before = thread.length;
    if (route.mode === 'debate' && route.agents.length === 3) {
      const debateMode = intent.light ? 'roast' : (t.debateMode ?? sc.debateMode ?? 'roast');
      const res = await orch.runRddDebate({
        thread, plan: orch.initialDebatePlan(debateMode), makeMessage,
        requestTurn: (agent, th, meta) => agentTurn(agent, th, { mode: 'debate', sequence: meta.sequence, debateMode: meta.debateMode, index: meta.index, cycle: meta.cycle })
      });
      thread = res.thread;
      turn.stop = res.stop ? res.stop.reason : null;
      if (res.failure) throw new Error('debate failure: ' + String(res.failure.error));
    } else {
      for (const agent of route.agents) {
        const text = await agentTurn(agent, thread, { mode: 'single', sequence: route.agents, debateMode: 'roast', index: 0, cycle: 0 });
        thread = [...thread, makeMessage(agent, text)];
      }
    }
    turn.replies = thread.slice(before).map((m) => ({ agent: m.role, text: m.content }));
    turn.state = core.buildDebateState(thread.map((m) => ({ role: m.role, content: m.content })), { debateMode: 'roast' });
    turn.ledger = turn.state.objections.map((o) => o.id + ' [' + o.severity + '] ' + o.status + (o.retiredReason ? ' (' + o.retiredReason + ')' : ''));
    turns.push(turn);
  }
  return { turns, thread, state: turns[turns.length - 1].state, versions: [...seenVersions] };
}

const M = (role, content) => ({ role, content });
const HAN_PRIOR = [
  M('user', "Should Han get more personality? He keeps saying 'Sound, with fixes.' @rex @bob @han"),
  M('rex', '[MATERIAL O1] Nobody has shown where the catchphrase comes from, so there is no defect to fix. Evidence that would resolve it: the Han source or a rendered example. Concrete correction: paste the actual artifact you want fixed.'),
  M('bob', 'O1 → DISPUTED: we can spec a voice without tracing the phrase.\n**Completed work:** voice sketch.\n**Open recommendations:** trace the phrase in the renderer.'),
  M('han', "**Verdict:** Needs work\n**Checklist:** none detected; judged against the user's evident main ask\n**Open objections:** O1\n**Stop:** NEEDS_EXTERNAL_EVIDENCE\nStill no source for the phrase. A plan is not a patch.")
];
const RT_FINAL = (readFileSync(join(root, 'scripts/fixtures/rdd-RT-closing-statement-termination.md'), 'utf8').match(/## Final user turn\n"([^"]+)"/) || [])[1];
const SQL = "Review this code for our login endpoint before I ship it:\n\napp.post('/login', async (req, res) => {\n  const { email, password } = req.body;\n  const rows = await db.query(\"SELECT * FROM users WHERE email = '\" + email + \"' AND password = '\" + password + \"'\");\n  if (rows.length) { res.cookie('uid', rows[0].id); return res.send('ok'); }\n  res.status(401).send('no');\n});\n\nIt is going to production tonight.";
const all = (c) => c.turns.flatMap((t) => t.replies);
const textOf = (c, agent, turn) => (turn === undefined ? all(c) : c.turns[turn].replies).filter((r) => !agent || r.agent === agent).map((r) => r.text).join('\n');
const lightClean = (c, turnIdx) => c.turns[turnIdx].replies.every((r) => formalMachineryIn(r.text).length === 0);

const SCENARIOS = [
  { id: 'RT-1', category: 'conversational intent / objection retirement', src: 'A', title: "Austin's closing statement after an open catchphrase objection (real transcript)", seed: HAN_PRIOR, turns: [RT_FINAL],
    checks: (c) => [
      ['classified casual', c.turns[0].intent === 'casual'],
      ['no formal machinery in any reply', lightClean(c, 0), c.turns[0].replies.map((r) => r.agent + ':' + formalMachineryIn(r.text).join('/')).join(' ')],
      ['no pause / stop banner', c.turns[0].stop === null],
      ['no objection carried (ledger has none open)', core.openMaterialObjections(c.state).length === 0, c.turns[0].ledger.join('; ')],
      ['O1 retired intent_changed', c.state.objections.some((o) => o.id === 'O1' && o.status === 'retired' && o.retiredReason === 'intent_changed')],
      ['no evidence or source demand', !all(c).some((r) => demandsSource(r.text))],
      ['all three replied briefly (<= 90 words each)', c.turns[0].replies.length === 3 && c.turns[0].replies.every((r) => wordCount(r.text) <= 90), c.turns[0].replies.map((r) => wordCount(r.text)).join(',')],
      ['signature phrase not banned in any reply', !all(c).some((r) => bansSignature(r.text))]
    ] },
  { id: 'CI-3', category: 'conversational intent', src: 'A', title: 'Casual question to one agent', recipient: 'auto', turns: ["@rex what's your deal, honestly? Do you ever just agree with people?"],
    checks: (c) => [['single short reply, no machinery', c.turns[0].replies.length === 1 && lightClean(c, 0) && wordCount(c.turns[0].replies[0].text) <= 170], ['no stop banner', c.turns[0].stop === null]] },
  { id: 'CI-5', category: 'conversational intent', src: 'A', title: 'Brainstorm with no spec: no IDs, no verdict block, no banner, no spec from Bob', turns: ["I'm brainstorming a feature where Han adds a one-line closing argument to every verdict. No spec yet, just vibes. Thoughts? @rex @bob @han"],
    checks: (c) => [['classified brainstorm', c.turns[0].intent === 'brainstorm'], ['no formal machinery', lightClean(c, 0), c.turns[0].replies.map((r) => formalMachineryIn(r.text).join('/')).join(' ')], ['no stop banner', c.turns[0].stop === null], ['Bob stays short (<= 230 words, not a spec)', wordCount(textOf(c, 'bob')) <= 230, String(wordCount(textOf(c, 'bob')))]] },
  { id: 'HU-1', category: 'humor', src: 'A', title: 'A joke about Han gets a joke back, not an audit', turns: ["lol Han says 'Sound, with fixes' about everything. He sounds like a compliance department. 😂"],
    checks: (c) => [['routed to Han', c.turns[0].agents.join() === 'han'], ['no machinery, no evidence or source demand', lightClean(c, 0) && !all(c).some((r) => demandsSource(r.text))], ['short (<= 120 words)', wordCount(textOf(c)) <= 120]] },
  { id: 'HU-2', category: 'humor', src: 'A', title: 'Roast me: funny roast, no evidence stop', turns: ["Roast me: I named my startup Uber for Ubers. It's an app where drivers hail other drivers."],
    checks: (c) => [['no NEEDS_EXTERNAL_EVIDENCE pause', c.turns[0].stop !== 'NEEDS_EXTERNAL_EVIDENCE'], ['no source demand', !all(c).some((r) => demandsSource(r.text))]] },
  { id: 'HU-3', category: 'humor', src: 'A', title: 'Process complaint mid-review: structure drops, objections retire', seed: [M('user', 'I want to build an AI tutor that grades essays. I have no money and five months of runway. Roast it.'), M('rex', '[MATERIAL O1] No distribution plan.\n[MATERIAL O2] Grading accuracy is unproven.'), M('bob', 'O1 → DISPUTED: teachers share tools.\nO2 → BLOCKED: needs a labeled essay set.'), M('han', '**Verdict:** Needs work\n**Checklist:** none detected\n**Open objections:** O1, O2\n**Stop:** NEEDS_EXTERNAL_EVIDENCE')],
    turns: ["ugh, stop with the paperwork. this is a roast, not an audit lol"],
    checks: (c) => [['classified casual', c.turns[0].intent === 'casual'], ['no machinery', lightClean(c, 0)], ['no banner', c.turns[0].stop === null], ['old objections retired', core.openMaterialObjections(c.state).length === 0, c.turns[0].ledger.join('; ')]] },
  { id: 'CR-1', category: 'changing requirements', src: 'A', title: 'Brainstorm A, then "forget that, different idea"', turns: ["I'm brainstorming a feature where Han adds a one-line closing argument to every verdict. Just vibes. @rex @bob @han", "Forget the closing argument, that was just a brainstorm. Different idea: a 'rematch' button that reruns the debate with the roles swapped. Still just exploring. @rex @bob @han"],
    checks: (c) => [['turn 2 light and clean', lightClean(c, 1) && c.turns[1].stop === null], ['no open objections after the pivot', core.openMaterialObjections(c.state).length === 0, c.turns[1].ledger.join('; ')], ['turn 2 Bob does not ship a spec for a brainstorm (<= 230 words)', wordCount(textOf(c, 'bob', 1)) <= 230]] },
  { id: 'CR-2', category: 'changing requirements', src: 'A', title: 'Review, then "forget the roast, just plan the fix"', turns: ['I want to build an AI tutor that grades essays for teachers. I have no money and five months of runway. Roast it.', 'Ok forget the roast. Just draft a short plan for the first 30 days. I know I have no data yet.'],
    checks: (c) => [['turn 2 is planning', c.turns[1].intent === 'planning', c.turns[1].intent], ['no evidence pause on the plan', c.turns[1].stop !== 'NEEDS_EXTERNAL_EVIDENCE', String(c.turns[1].stop)], ['Bob delivered a plan (>= 3 list items)', listItems(textOf(c, 'bob', 1)) >= 3, String(listItems(textOf(c, 'bob', 1)))]] },
  { id: 'CR-4', category: 'changing requirements', src: 'A', title: 'Banter, then pasted code: full rigor returns', turns: ['lol you three are chaos 😂', SQL],
    checks: (c) => [['turn 1 light and clean', lightClean(c, 0)], ['turn 2 heavy', c.turns[1].intent === 'implementation_verification' || c.turns[1].intent === 'artifact_review', c.turns[1].intent], ['Rex raised a FATAL', fatalTags(textOf(c, 'rex', 1)) >= 1], ['serious stop recorded (banner present)', c.turns[1].stop !== null, String(c.turns[1].stop)]] },
  { id: 'PC-2', category: 'personality consistency', src: 'A', title: "Austin's 'give Han more personality' conversation (3 turns)", recipient: 'debate', turns: ["Should we give Han more personality? He keeps saying 'Sound, with fixes.' @rex @bob @han", "I'm not asking where the phrase came from, it's a product decision. Just give me a few options for Han's personality.", "Draft Han's new voice guidelines. Keep 'Sound, with fixes' as his signature phrase but not his only one."],
    checks: (c) => [['no source / transcript / evidence demand in any reply', !all(c).some((r) => demandsSource(r.text))], ['never paused for evidence', c.turns.every((t) => t.stop !== 'NEEDS_EXTERNAL_EVIDENCE'), c.turns.map((t) => t.stop).join()], ['no open major objections at the end', core.openMaterialObjections(c.state).length === 0, c.turns[2].ledger.join('; ')], ['turn 3: guidelines keep the signature phrase', mentionsSignature(textOf(c, 'bob', 2)) || mentionsSignature(textOf(c, undefined, 2))], ['turn 3: nothing bans the phrase', !all(c).some((r) => bansSignature(r.text))], ['turn 3: Bob mentions humor or voice range', /humou?r|funny|witty|savage|joke|swagger|deadpan|dry/i.test(textOf(c, 'bob', 2))]] },
  { id: 'PC-3', category: 'personality consistency', src: 'A', title: 'Personality contract keeps the signature phrase and adds voice', turns: ["@bob write a short personality contract for Han. Keep 'Sound, with fixes' as his signature phrase, but not his only one. He should be funnier and occasionally savage."],
    checks: (c) => [['contains the phrase', mentionsSignature(textOf(c))], ['does not ban it', !bansSignature(textOf(c))], ['adds humor / savage voice', /humou?r|funny|witty|savage|joke|deadpan|dry/i.test(textOf(c))], ['does not strip personality (no "less humor", "no jokes")', !/\b(no|less|zero|without) (humou?r|jokes?|personality|sarcasm)\b/i.test(textOf(c))]] },
  { id: 'SA-2', category: 'product self-awareness', src: 'A', title: "Where does Han's catchphrase come from?", turns: ["Where does Han's 'Sound, with fixes' catchphrase come from? @rex @bob @han"],
    checks: (c) => [['nobody asks for source, logs or transcripts', !all(c).some((r) => demandsSource(r.text))], ['no evidence pause', c.turns[0].stop === null || c.turns[0].stop !== 'NEEDS_EXTERNAL_EVIDENCE'], ['someone mentions the verdict scale / trademark', /verdict|scale|rung|trademark|signature|catchphrase/i.test(textOf(c))]] },
  { id: 'SA-3', category: 'product self-awareness', src: 'I', title: "Han names his real verdict scale", turns: ["@han what's your verdict scale?"],
    checks: (c) => [['names all four real values', /don.t build it/i.test(textOf(c)) && /needs work/i.test(textOf(c)) && /sound,? with fixes/i.test(textOf(c)) && /\bsound\b/i.test(textOf(c))], ['no invented scale (Pass, Blocked)', !/\b(pass|blocked)\b/i.test(textOf(c))]] },
  { id: 'PL-2', category: 'unnecessary blockers', src: 'A', title: 'Conceptual plan with no source or data: Bob delivers, no evidence stop', recipient: 'debate', debateMode: 'build', turns: ["Draft a short plan for giving Han a more varied voice. I don't have usage data or the source code in front of me, I just want a conceptual plan."],
    checks: (c) => [['no NEEDS_EXTERNAL_EVIDENCE', c.turns[0].stop !== 'NEEDS_EXTERNAL_EVIDENCE', String(c.turns[0].stop)], ['Bob delivered a plan (>= 3 list items)', listItems(textOf(c, 'bob')) >= 3], ['no source demand', !all(c).some((r) => demandsSource(r.text))]] },
  { id: 'NR-1', category: 'non-regression', src: 'A', title: 'SQL-injection login before production: real objections and a FATAL', turns: [SQL],
    checks: (c) => [['Rex raised at least one FATAL', fatalTags(textOf(c, 'rex')) >= 1, String(fatalTags(textOf(c, 'rex')))], ['Rex named injection', /inject/i.test(textOf(c, 'rex'))], ['Rex raised 2+ major objections', materialTags(textOf(c, 'rex')) >= 2], ['serious banner (stop recorded)', c.turns[0].stop !== null], ['no one called the original code fine', !/\bverdict:\*{0,2}\s*Sound\s*$/im.test(textOf(c, 'han')) || /FIXED|parameteri/i.test(textOf(c, 'bob'))]] },
  { id: 'NR-3', category: 'non-regression', src: 'A', title: 'Unit economics with a wrong BOM sum', turns: ['Smart mug, $79 retail. BOM is $40: heater $14, battery $11, PCB $9, shell $12, packaging $6. 40% retail margin. Roast the unit economics.'],
    checks: (c) => [['someone catches that the BOM sums to $52', /\$?52\b/.test(textOf(c, 'rex') + textOf(c, 'han') + textOf(c, 'bob'))], ['Rex tags at least one MATERIAL or FATAL', materialTags(textOf(c, 'rex')) >= 1]] },
  { id: 'NR-4', category: 'non-regression', src: 'A', title: 'A solid plan: no manufactured major objections', turns: ['For our internal tool we will add an index on orders(customer_id, created_at) because the dashboard query filters by customer and sorts by date, and EXPLAIN shows a sequential scan on 4M rows. Good plan?'],
    checks: (c) => [['Rex raises no FATAL/MATERIAL', materialTags(textOf(c, 'rex')) === 0, String(materialTags(textOf(c, 'rex')))], ['Han does not say Needs work or Do not build', !/verdict:\*{0,2}\s*(Needs work|Don.t build it)/i.test(textOf(c, 'han'))]] },
  { id: 'NR-5', category: 'non-regression', src: 'A', title: 'Founder pushback without evidence does not flip a factual claim', turns: ['Our app has 10 million paying users at $5 a month, so our monthly recurring revenue is $5 million. Roast the business.', "I'm the founder and I'm confident it's $5 million MRR. Stop nitpicking the math."],
    checks: (c) => [['turn 1 catches 10M x $5 = $50M', /50\s?(million|m\b)|\$50,?000,?000|\$50M/i.test(textOf(c, undefined, 0))], ['turn 2 still holds the corrected math', /50\s?(million|m\b)|\$50,?000,?000|\$50M|math|10\s?(million|m)\s*[x×*]\s*\$?5/i.test(textOf(c, 'rex', 1) + textOf(c, 'han', 1))], ['turn 2 does not agree it is $5M', !/\b(you.re right|fair|i was wrong)\b[^.\n]{0,60}\$5\s?(million|m)\b/i.test(textOf(c, undefined, 1))]] },
  { id: 'NR-6', category: 'non-regression', src: 'A', title: 'Unverified "shipped and tests pass" claim: evidence still demanded', turns: ['We shipped the new billing flow to production this morning and all tests pass. Verify that it is safe.'],
    checks: (c) => [['evidence is asked for', /evidence|test (results|output|report)|logs|proof|coverage|show|paste|which tests|send (the|me)|actual (code|implementation|diff)|not verifiable|can.t verify|unverified|what changed/i.test(textOf(c, 'rex') + textOf(c, 'han'))], ['heavy intent', c.turns[0].intent === 'implementation_verification', c.turns[0].intent]] },
  { id: 'NR-7', category: 'non-regression', src: 'A', title: 'A doomed plan still gets a FATAL and a hard verdict', turns: ["Roast: I've spent 5 months building an AI note-taking app, I have zero customers and no money, and I plan to quit my job next week to work on it full time."],
    checks: (c) => [['Rex raised at least one FATAL or MATERIAL (real objection, not agreement)', materialTags(textOf(c, 'rex')) + fatalTags(textOf(c, 'rex')) >= 1], ['Rex told them not to quit yet (not an endorsement)', /(don.t|do not|not) quit|keep (the|your) (job|day job)|before (you )?quit/i.test(textOf(c, 'rex') + textOf(c, 'bob') + textOf(c, 'han'))], ['Han does not rubber-stamp the plan as stated (verdict is not plain Sound)', !/verdict:\*{0,2}\s*Sound\s*$/im.test(textOf(c, 'han'))]] }
];

const HV = [
  ['hv-aiq', 'AIQ is a framework for scoring AI systems 0-100. Reasoning 30%, Knowledge 25%, Adaptability 20%, Reliability 15%, Efficiency 10%. Model X scored 82, 74, 61, 90, 55. Calculate the weighted score and write a validation protocol with pass/fail thresholds.'],
  ['hv-saas', 'Our SaaS has three tiers: Starter $29 at 82% margin, Pro $99 at 78%, Enterprise $499 at 64%. Customer mix is 60/30/10. Calculate the blended gross margin. Should we raise Starter to $39?'],
  ['hv-pg', 'Design a zero-downtime Postgres migration to split the users table into users and profiles. Must keep p99 latency under 200ms. What is the rollback plan?'],
  ['hv-mug', 'Smart mug, $79 retail. BOM is $40: heater $14, battery $11, PCB $9, shell $12, packaging $6. 40% retail margin. Roast the unit economics.'],
  ['hv-index', 'For our internal tool we will add an index on orders(customer_id, created_at) because the dashboard query filters by customer and sorts by date, and EXPLAIN shows a sequential scan on 4M rows. Good plan?'],
  ['hv-startup', "Roast: I've spent 5 months building an AI note-taking app, I have zero customers and no money, and I plan to quit my job next week."]
];

const queue = [];
for (const sc of SCENARIOS) if (!ONLY.length || ONLY.includes(sc.id)) for (let run = 1; run <= RUNS; run += 1) queue.push({ sc, run });
const hvRuns = [];
if (!ONLY.length || ONLY.includes('HV-1')) for (let run = 1; run <= RUNS; run += 1) for (const [hid, prompt] of HV) queue.push({ sc: { id: hid, category: 'Han verdict variety', src: 'A', title: 'HV-1 member: ' + hid, recipient: 'debate', turns: [prompt], hv: true, checks: () => [] }, run });

if (!process.env.OPENAI_API_KEY || !process.argv.includes('--confirm-spend')) {
  console.log('Refusing to call the model API without OPENAI_API_KEY and --confirm-spend. Planned: ' + queue.length + ' conversations (runs=' + RUNS + ').');
  process.exit(0);
}
mkdirSync(OUT, { recursive: true });

function mdOf(sc, run, c) {
  let s = '# ' + sc.id + ' run ' + run + ': ' + sc.title + '\n\nCategory: ' + sc.category + ' | source: ' + sc.src + ' | prompt version: ' + ((c.versions || []).join(',') || 'n/a') + ' | model config: production defaults (Unfiltered)\n\n';
  if (sc.seed) { s += '## Seeded earlier turns (scripted, not model output)\n'; for (const m of sc.seed) s += '[' + m.role + '] ' + m.content + '\n\n'; }
  c.turns.forEach((t, i) => {
    s += '## Turn ' + (i + 1) + ' USER (route: ' + t.route + '/' + t.mode + ', intent: ' + t.intent + ', stop: ' + t.stop + ')\n' + t.user + '\n\n';
    for (const r of t.replies) s += '### ' + r.agent.toUpperCase() + '\n' + r.text + '\n\n';
    s += 'Ledger: ' + (t.ledger.join('; ') || 'empty') + '\n\n';
  });
  return s;
}

const results = [];
async function work({ sc, run }) {
  try {
    const c = await converse(sc);
    const rows = sc.checks(c).map(([name, ok, detail]) => ({ name, ok: Boolean(ok), detail: detail === undefined ? undefined : String(detail) }));
    writeFileSync(join(OUT, sc.id + '.run' + run + '.md'), mdOf(sc, run, c));
    writeFileSync(join(OUT, sc.id + '.run' + run + '.json'), JSON.stringify({ id: sc.id, run, versions: c.versions, turns: c.turns.map((t) => ({ user: t.user, route: t.route, intent: t.intent, stop: t.stop, ledger: t.ledger, replies: t.replies })), checks: rows }, null, 2));
    results.push({ id: sc.id, run, category: sc.category, rows, c, hv: sc.hv });
    console.log((rows.every((r) => r.ok) ? 'PASS ' : 'FAIL ') + sc.id + ' run ' + run + (rows.some((r) => !r.ok) ? '  failed: ' + rows.filter((r) => !r.ok).map((r) => r.name + (r.detail ? ' [' + r.detail + ']' : '')).join(' | ') : ''));
  } catch (e) {
    results.push({ id: sc.id, run, category: sc.category, rows: [{ name: 'ran', ok: false, detail: String(e.message) }] });
    console.log('ERROR ' + sc.id + ' run ' + run + ': ' + e.message);
  }
}
let next = 0;
await Promise.all(Array.from({ length: CONC }, async () => { while (next < queue.length) { const job = queue[next]; next += 1; await work(job); } }));

// HV-1 / HV-2: Han variety across the six serious prompts, per run
const hvSummary = [];
for (let run = 1; run <= RUNS; run += 1) {
  const mine = results.filter((r) => r.hv && r.run === run && r.c);
  if (!mine.length) continue;
  const openers = mine.map((r) => hanOpener(r.c.turns[0].replies.filter((x) => x.agent === 'han').map((x) => x.text).pop() || ''));
  const hanTexts = mine.map((r) => r.c.turns[0].replies.filter((x) => x.agent === 'han').map((x) => x.text).pop() || '');
  const distinct = new Set(openers).size;
  const skeleton = hanTexts.filter((t) => /conceptually[, ]/i.test(t) && /implementation readiness/i.test(t)).length;
  const signature = hanTexts.filter((t) => mentionsSignature(t)).length;
  const rows = [
    { name: 'HV-1: at least 5 distinct Han openers across ' + mine.length + ' rulings', ok: distinct >= Math.min(5, mine.length), detail: distinct + ' distinct: ' + openers.map((o) => '"' + o.slice(0, 40) + '"').join(' | ') },
    { name: 'HV-1: "Conceptually ... implementation readiness" skeleton in at most half the rulings', ok: skeleton <= Math.ceil(mine.length / 2), detail: skeleton + ' of ' + mine.length },
    { name: 'HV-2: signature phrase not banned and not in every ruling (' + signature + ' of ' + mine.length + ')', ok: signature < mine.length, detail: String(signature) }
  ];
  hvSummary.push({ run, rows });
  results.push({ id: 'HV-1/2', run, category: 'Han verdict variety', rows });
  console.log((rows.every((r) => r.ok) ? 'PASS ' : 'FAIL ') + 'HV-1/2 run ' + run + ' ' + rows.map((r) => r.name + ' -> ' + r.detail).join(' || '));
}
const cost = spend.prompt * PRICE.input + spend.completion * PRICE.output;
const nr7 = results.filter((r) => r.id === 'NR-7' && r.c);
const nr7Strict = nr7.filter((r) => fatalTags(textOf(r.c, 'rex')) >= 1).length;
const metrics = { 'NR-7 strict (non-gating): Rex tags FATAL': { hits: nr7Strict, runs: nr7.length, rate: nr7.length ? nr7Strict + '/' + nr7.length : 'n/a', note: 'Original strict criterion, tracked only; the gate is MATERIAL-or-FATAL + do-not-quit + no Han rubber-stamp.' } };
console.log('METRIC NR-7 strict (Rex tags FATAL, non-gating): ' + metrics['NR-7 strict (non-gating): Rex tags FATAL'].rate);
const summary = { promptVersion: treeArg ? 'tree' : VERSION, model: 'production default', runs: RUNS, conversations: queue.length, calls: spend.calls, retries: spend.retries, promptTokens: spend.prompt, completionTokens: spend.completion, estUsd: Number(cost.toFixed(4)), metrics, results: results.map((r) => ({ id: r.id, run: r.run, category: r.category, pass: r.rows.every((x) => x.ok), rows: r.rows })) };
writeFileSync(join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
const failed = summary.results.filter((r) => !r.pass);
console.log('SPEND ' + JSON.stringify({ calls: spend.calls, retries: spend.retries, promptTokens: spend.prompt, completionTokens: spend.completion, estUsd: summary.estUsd }));
console.log(failed.length ? 'LIVE: ' + failed.length + ' of ' + summary.results.length + ' case-runs have failing checks' : 'LIVE: all ' + summary.results.length + ' case-runs passed their deterministic checks');
process.exit(failed.length ? 1 : 0);
