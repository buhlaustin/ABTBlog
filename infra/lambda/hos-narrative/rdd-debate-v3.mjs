/**
 * RDD v2 debate core: debate modes, requirement extraction, debate state, Han ruling parsing,
 * and convergence / stopping rules. Pure, deterministic, dependency-free ESM shared by:
 *  - the Lambda (infra/lambda/hos-narrative/rdd.mjs) to build each agent's prompt, and
 *  - the browser (src/lib/rdd/debate.ts re-exports it) to orchestrate turns and explain stops.
 * No Date, no randomness, no I/O. Never logs anything.
 *
 * Intent layer (RDD behavior update): classifyIntent decides whether the user's latest message is casual,
 * a brainstorm, a planning ask, an artifact review or an implementation verification. The formal machinery
 * below (objection IDs, verdict blocks, evidence stops, the pause banner) only runs when it serves that intent,
 * and objections retire when the user's intent changes (see buildDebateState).
 */

export const RDD_DEBATE_MODES = ['roast', 'build', 'iterative'];

/** Initial agent sequence per mode. Roast keeps the v1 order (the /rdd web-app v1 structure). */
export const RDD_MODE_SEQUENCES = Object.freeze({
  roast: Object.freeze(['rex', 'bob', 'han']),
  build: Object.freeze(['bob', 'rex', 'bob', 'han']),
  iterative: Object.freeze(['bob', 'rex', 'bob', 'han'])
});

/** One follow-up cycle in Iterative mode: Rex re-audits the latest version, Bob revises, Han rules. */
export const RDD_FOLLOW_UP_CYCLE = Object.freeze(['rex', 'bob', 'han']);

/**
 * Hard caps for Iterative mode (per user message). 4 + 2 x 3 = 10 agent turns at most.
 * maxEstimatedTokens is the browser-side cost safeguard (input + output, ~4 chars/token):
 * a new cycle only starts if its projected cost still fits. The server's atomic per-IP and
 * daily ceilings stay the real cost bound; nothing here relaxes them.
 */
export const RDD_ITERATIVE_LIMITS = Object.freeze({
  maxExtraCycles: 2,
  maxTurns: 10,
  maxEstimatedTokens: 90000
});

/** Longest sequence the server accepts (Iterative mode's hard maximum). */
export const RDD_MAX_SEQUENCE = 10;

export const RDD_STOP_REASONS = ['COMPLETE', 'UNSALVAGEABLE', 'NEEDS_EXTERNAL_EVIDENCE', 'DIMINISHING_RETURNS', 'BUDGET_EXHAUSTED'];
/** Han may also ask for another cycle (honored only in Iterative mode, and only when justified). */
export const RDD_HAN_STOP_VALUES = ['COMPLETE', 'UNSALVAGEABLE', 'NEEDS_EXTERNAL_EVIDENCE', 'DIMINISHING_RETURNS', 'CONTINUE'];

export const RDD_VERDICTS = ["Don't build it", 'Needs work', 'Sound with fixes', 'Sound'];

export function normalizeDebateMode(mode) {
  const m = String(mode || '').toLowerCase();
  return RDD_DEBATE_MODES.includes(m) ? m : 'roast';
}

export function debateSequence(mode) {
  return [...RDD_MODE_SEQUENCES[normalizeDebateMode(mode)]];
}

export function verdictRank(verdict) {
  if (!verdict) return -1;
  const v = String(verdict).toLowerCase().replace(/[’']/g, "'").replace(/,/g, '');
  if (v.startsWith('sound with')) return 2;
  if (v.startsWith('sound')) return 3;
  if (v.startsWith('needs')) return 1;
  if (v.startsWith("don't") || v.startsWith('dont') || v.startsWith('do not')) return 0;
  return -1;
}

/* ------------------------------------------------------------------ */
/* Requirement extraction                                              */
/* ------------------------------------------------------------------ */

const CALC_RE = /\b(calculat\w*|comput\w*|weighted|work out the|tally|sum up|average|median|percentages?|ratio|margins?|roi|npv|irr|payback|break[- ]?even|unit economics|cac|ltv|arpu|cost per|per[- ]unit cost|expected value|how much (will|would|does)|how many)\b/i;
const VERIFY_RE = /\b(independently|verify|double[- ]check|validate|sanity[- ]check|fact[- ]check|confirm (the|that|whether)|check (the|whether|that|my|our) (math|numbers|calculation|arithmetic|totals?|weights?))\b/i;
const RUBRIC_RE = /\b(rubrics?|thresholds?|cut-?offs?|pass\/fail|pass-fail|acceptance criteria|success criteria|scoring (scheme|criteria|model|system)|grading scale|go\/no-go)\b/i;
const DELIV_VERB_RE = /\b(write|draft|design|build|create|produce|define|specify|propose|give me|give us|provide|list|outline|develop|draw up|lay out|deliver|spell out|map out|sketch|plan out|set|establish|recommend a|pick|choose)\b/i;
const DELIV_NOUN_RE = /\b(protocols?|spec(ification)?s?|rubrics?|plan|framework|thresholds?|procedures?|tests?|experiments?|schema|definitions?|checklists?|templates?|roadmap|budget|pricing|tiers?|migration|runbook|steps|criteria|policy|proposal|algorithm|formula|code|script|api|questions|survey|timeline|milestones?|metrics?|kpis?|sample size|parameters|weights|scores?|table|matrix|model|letter|email|post|article|essay|summary|report|memo|deck|copy|description)\b/i;
const CONSTRAINT_RE = /\b(must not|must|mustn't|should not|shouldn't|do not|don't|never|always|at least|at most|no more than|no less than|within \d|under \$?\d|over \$?\d|without|required|requirements?|maximum|minimum|exactly|zero[- ]downtime|deadline|budget of|cap(ped)? at|limit(ed)? to)\b/i;
const IMPERATIVE_START_RE = /^(please\s+)?(calculate|compute|write|draft|design|build|create|produce|define|specify|propose|give|provide|list|outline|develop|verify|validate|check|confirm|audit|explain|show|estimate|compare|rank|score|weigh|identify|tell|include|use|keep|make|set|establish|recommend|pick|choose|answer|evaluate|assess|review|roast|critique|challenge)\b/i;
const CTA_ONLY_RE = /^(please\s+)?(roast|critique|debate|review|challenge|thoughts|tear (it|this) apart|poke holes( in it)?|go|discuss|weigh in)\b[\s\w,]{0,24}[.!?]?$/i;

const KIND_PRIORITY = { calculation: 0, verification: 1, rubric: 2, deliverable: 3, constraint: 4, question: 5 };

function clipText(text, max) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s;
}

function segments(text) {
  const out = [];
  const lines = String(text || '').replace(/\r/g, '').split(/\n+/);
  for (const line of lines) {
    const l = line.replace(/^\s*([-*•]|\d{1,2}[.)])\s+/, '').trim();
    if (!l) continue;
    for (const part of l.split(/(?<=[.!?;])\s+(?=[A-Z0-9"'(])/)) {
      const p = part.trim();
      if (p.length >= 6) out.push(p);
    }
  }
  return out;
}

function classify(seg) {
  if (CTA_ONLY_RE.test(seg)) return null;
  const directive = IMPERATIVE_START_RE.test(seg) || /\b(i need|we need|i want|we want|need you to|you must|you should|make sure|be sure to|required to|has to|have to)\b/i.test(seg) || /\?$/.test(seg);
  if (CALC_RE.test(seg) && (directive || /\b(weighted|calculate|compute)\b/i.test(seg))) return 'calculation';
  if (VERIFY_RE.test(seg)) return 'verification';
  if (RUBRIC_RE.test(seg) && (directive || DELIV_VERB_RE.test(seg))) return 'rubric';
  if (DELIV_VERB_RE.test(seg) && DELIV_NOUN_RE.test(seg) && directive) return 'deliverable';
  if (CONSTRAINT_RE.test(seg) && (directive || /\b(must|never|always|required|at most|at least|no more than|zero[- ]downtime|deadline|budget of)\b/i.test(seg))) return 'constraint';
  if (/\?$/.test(seg) && seg.length >= 12) return 'question';
  return null;
}

/**
 * Deterministic extraction of explicit, material requirements from a user message.
 * Returns [{ id: 'Q1', kind, text, numeric }] in message order, at most max items (the most
 * material kinds win when there are more). Never throws; empty input gives [].
 */
export function extractRequirements(text, { max = 8 } = {}) {
  const seen = new Set();
  const found = [];
  segments(text).forEach((seg, pos) => {
    const kind = classify(seg);
    if (!kind) return;
    const key = seg.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ kind, text: clipText(seg, 180), pos });
  });
  const kept = [...found].sort((a, b) => KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] || a.pos - b.pos).slice(0, max);
  return kept
    .sort((a, b) => a.pos - b.pos)
    .map((r, i) => ({ id: 'Q' + (i + 1), kind: r.kind, text: r.text, numeric: r.kind === 'calculation' || r.kind === 'verification' }));
}

/** True when the message asks for something to be produced or calculated (Build mode fits better than Roast). */
export function detectDeliverablePrompt(text) {
  return extractRequirements(text).some((r) => r.kind === 'deliverable' || r.kind === 'calculation' || r.kind === 'rubric');
}

/* ------------------------------------------------------------------ */
/* Deferred-work ("consultant speak") detector                         */
/* ------------------------------------------------------------------ */

const DEFERRED_RE = /\b((we|you|i|the team|someone|they) (should|could|would|will|need to|needs to|must|might want to) (define|establish|develop|create|design|specify|determine|set|build|draft|write|come up with|work out|figure out|run|conduct|decide)|(need|needs|necessary|important|recommend|suggest|propose) (to )?(defining|establishing|developing|creating|designing|specifying|determining|setting|drafting) |(define|establish|develop|create|specify|determine|set) (a |the |clear |concrete |appropriate |explicit )?(rubric|thresholds?|criteria|parameters|metrics|protocol|framework|baseline|weights)s? (later|first|next|before|upfront|going forward)|further (work|research|analysis|study) (is|will be) (needed|required)|in a (future|follow-up|later) (round|iteration|phase|session)|let'?s (schedule|set up|reconvene|revisit)|tbd|to be determined|to be defined)\b/gi;

/**
 * Phrases where a reply promises or recommends work instead of doing it. Returns the matched
 * phrases (deduplicated, at most 5). A match is a flag for Rex/Han to check, not a verdict:
 * an "Open recommendations" section may legitimately contain some.
 */
export function detectDeferredWork(text) {
  const s = String(text || '');
  const out = [];
  for (const m of s.matchAll(DEFERRED_RE)) {
    const p = m[0].trim().toLowerCase();
    if (!out.includes(p)) out.push(p);
    if (out.length >= 5) break;
  }
  return out;
}

/** True when a reply contains concrete content: several numbers, a numbered/bulleted spec with numbers, or a formula. */
export function hasConcreteContent(text) {
  const s = String(text || '');
  const numbers = (s.match(/\d+(\.\d+)?/g) || []).length;
  const listItems = (s.match(/^\s*([-*]|\d{1,2}[.)])\s+\S/gm) || []).length;
  const formula = /[=×*÷+−]\s*\d/.test(s);
  return numbers >= 4 || (listItems >= 3 && numbers >= 1) || formula;
}

/* ------------------------------------------------------------------ */
/* Profanity calibration (used by tests / live eval, never to filter) */
/* ------------------------------------------------------------------ */

const PROFANITY_RE = /\b(fuck\w*|shit\w*|bullshit|clusterfuck|goddamn\w*|damn\w*|ass(hole)?|half-assed|crap\w*|hell)\b/gi;

/** Counts profanity and flags "forced" usage (quota-style repetition or a curse density above ~1 per 12 words). */
export function profanityProfile(text) {
  const s = String(text || '');
  const words = (s.match(/\b[\w'’-]+\b/g) || []).length || 1;
  const hits = (s.match(PROFANITY_RE) || []).map((w) => w.toLowerCase());
  const sentences = s.split(/(?<=[.!?])\s+/).filter(Boolean);
  const stacked = sentences.some((x) => (x.match(PROFANITY_RE) || []).length >= 3);
  const density = hits.length / words;
  return { count: hits.length, words, density, stacked, forced: stacked || density > 1 / 12, natural: hits.length > 0 && !stacked && density <= 1 / 12 };
}

/* ------------------------------------------------------------------ */
/* Intent: what is the user doing right now?                           */
/* ------------------------------------------------------------------ */

export const RDD_INTENTS = Object.freeze(['casual', 'brainstorm', 'planning', 'artifact_review', 'implementation_verification']);
/** Rigor tier per intent: 0-1 are light (no formal structure), 2 planning, 3-4 full adversarial rigor. */
export const RDD_INTENT_TIER = Object.freeze({ casual: 0, brainstorm: 1, planning: 2, artifact_review: 3, implementation_verification: 4 });
/** Highest objection severity an intent allows. casual allows no objections at all. */
export const RDD_SEVERITY_CAP = Object.freeze({ casual: null, brainstorm: 'MINOR', planning: 'MATERIAL', artifact_review: 'FATAL', implementation_verification: 'FATAL' });
const SEV_RANK = { MINOR: 0, MATERIAL: 1, FATAL: 2 };

const JOKE_RE = /\b(lol|lmao|lmfao|rofl|haha+|hehe+|jk|just kidding|kidding)\b|[\u{1F602}\u{1F923}\u{1F605}\u{1F480}\u{1F62D}\u{1F608}\u{1F643}\u{1F60F}\u{1F61C}]/iu;
const CLOSING_RE = /\b(good ?night|goodbye|bye|see (you|ya)|talk (to you )?later|last (few )?(moments?|words?|day)|signing off|that'?s (all|it) for (now|today|tonight)|thanks?( you| a lot)?|thx|appreciate it|cheers|enjoy your|farewell|(starting|running|pushing|deploying|shipping) (an |the )?(update|upgrade|patch|rewrite) (on|to|for) you|shutting (you|this) down|retiring you|replacing you)\b/i;
const COMPLAINT_RE = /\b(congressional hearing|bureaucra\w*|paperwork|red tape|stop (auditing|interrogating|demanding|asking for)|not (a|an) (audit|hearing|trial|deposition|interrogation)|supposed to be (a |an )?roast|lighten up|chill out)\b/i;
const RETIRE_RE = /\b(forget (that|it|about (that|it))|never ?mind|scratch that|drop (that|it)|moving on|different idea|new idea|ignore (that|the above)|that was just (a )?(joke|brainstorm|idea|vibes)|changed my mind|let'?s (move on|switch))\b/i;
const CLARIFY_RE = /\b(i'?m not asking (for|you to|where|about|why)|i (just|only) (want|need|asked)|just (propose|give me|draft|write|tell me|list|show me)|not asking (for )?(a |an )?(review|audit|roast|verdict|evidence|proof|source)|that'?s not the point|no need (for|to) (evidence|proof|audit)|it'?s a (product|design|creative|business) decision|not what i asked|(stop|quit) (asking|demanding))\b/i;
const OVERRIDE_RE = /\b(i'?m the owner|i decided|it'?s decided|my call|my decision|ship it anyway|i('?ll| will) take (the|that) risk|i accept (the|that) risk)\b/i;
const META_RE = /\b(han|rex|bob)\b[^.?!]{0,70}\b(personality|catchphrase|voice|persona|behaviou?r|prompt|tone|signature|keeps? saying|always says?|sounds? like)\b|\b(your|their) (personality|catchphrase|voice|prompt|behaviou?r)\b|\b(give|giving) (han|rex|bob) (more )?(personality|voice)/i;
const BRAINSTORM_RE = /\b(brainstorm\w*|vibes?|just (exploring|thinking|spitballing|riffing|curious)|still (just )?exploring|spitball\w*|riff\w*|what if|no spec( yet)?|rough idea|half-baked|napkin|thought experiment|hypothetically|ideas? for|any ideas)\b/i;
const ACK_RE = /^\s*(ok(ay)?|nice|cool|got it|sure|yep|yeah|yes|no|nope|fair|true|right|makes sense|great|good|fine|alright|ha|wow|damn|lol|hm+)\b[\s\w,.!']{0,24}[.!?]*\s*$/i;
const ROUND_RE = /\b(another round|round (two|2|three|3)|go again|keep going|continue|next round|rematch|run it again)\b/i;
const VERIFY_INTENT_RE = /\b(verify|validate|double[- ]check|fact[- ]check|sanity[- ]check|recompute|tests? (pass|passed|are green)|before i ship|going to (prod|production)|to production|deploy(ing|ed)?|i (built|implemented|wrote|merged|shipped)|it'?s shipped)\b/i;
const STAKES_RE = /\b(production|prod|security|passwords?|payments?|billing|legal|compliance|hipaa|ferpa|gdpr|customer data|launch(es|ing)? (tonight|tomorrow|today))\b/i;
const REVIEW_WORDS_RE = /\b(roast|tear (it|this) apart|poke holes|challenge|critique|review|audit|stress[- ]test|pitch|proposal|business plan|should i (build|launch|ship|do|pivot|quit|raise|hire)|is this (a )?good idea)\b/i;
const EVAL_ASK_RE = /\b(good plan|good idea|sound plan|will (this|it) work|does (this|it) (make sense|work|hold up)|is (this|that|it) (right|sound|ok(ay)?|fine|reasonable)|am i (missing|wrong)|thoughts on (this|my) (plan|design|approach))\b/i;
const CLAIM_RE = /\b(because|so that|we will|we'll|i will|i'll|our plan|the plan is|we are going to|we're going to)\b/i;
const PLAN_NOUN_RE = /\b(guidelines?|contract|options?|ideas|voice|persona|prompt|outline|strategy|approach|playbook)\b/i;
const CODE_LINE_RE = /[;{}]\s*$|=>|\b(function|const|let|var|return|import|SELECT|INSERT|UPDATE|DELETE|def|class)\b[\s(]/;

/**
 * Deterministic read of what the user is doing in one message. previous = the previous message's intent
 * (used only so a bare "ok" or "another round" doesn't reset the situation). Never throws.
 * Returns { intent, tier, light, closing, complaint, retire, clarify, override, meta, ack, artifact, signals }.
 */
export function classifyIntent(text, { previous = null } = {}) {
  const t = String(text || '').trim();
  const signals = [];
  const flag = (name, re) => { const hit = re.test(t); if (hit) signals.push(name); return hit; };
  const joke = flag('joke', JOKE_RE);
  const closingWord = flag('closing', CLOSING_RE);
  const complaint = flag('process-complaint', COMPLAINT_RE);
  const retire = flag('retire', RETIRE_RE);
  const clarify = flag('clarify', CLARIFY_RE);
  const override = flag('override', OVERRIDE_RE);
  const meta = flag('meta', META_RE);
  const brainstormWord = flag('brainstorm', BRAINSTORM_RE);
  const verifyWord = flag('verify', VERIFY_INTENT_RE);
  const stakes = STAKES_RE.test(t);
  const reviewWord = REVIEW_WORDS_RE.test(t) || EVAL_ASK_RE.test(t) || (t.length >= 150 && CLAIM_RE.test(t) && !brainstormWord && !joke);
  const roundAsk = ROUND_RE.test(t);
  const lines = t.split(/\n+/).filter((l) => l.trim());
  const codeLines = lines.filter((l) => CODE_LINE_RE.test(l)).length;
  const artifact = /\x60\x60\x60/.test(t) || codeLines >= 3 || (t.length >= 600 && (reviewWord || lines.length >= 6));
  if (artifact) signals.push('artifact');
  const reqs = extractRequirements(t);
  const calc = reqs.some((r) => r.kind === 'calculation' || r.kind === 'verification');
  const deliverable = (DELIV_VERB_RE.test(t) && (DELIV_NOUN_RE.test(t) || PLAN_NOUN_RE.test(t))) && !brainstormWord;
  if (deliverable) signals.push('deliverable');
  const short = t.length <= 220;
  const ack = ACK_RE.test(t) && t.length <= 40;
  const closing = (closingWord && !deliverable && short) || (complaint && short);
  const retires = closing || retire || complaint;

  let intent;
  if (artifact) intent = (verifyWord || (stakes && /\b(ship|deploy|prod|production|tonight|launch)/i.test(t))) ? 'implementation_verification' : 'artifact_review';
  else if (closing || (joke && short && !deliverable && !calc)) intent = 'casual';
  else if (ack) intent = 'casual';
  else if (roundAsk && previous) intent = previous;
  else if (brainstormWord || (meta && !deliverable && !calc)) intent = 'brainstorm';
  else if (verifyWord || calc) intent = 'implementation_verification';
  else if (deliverable) intent = 'planning';
  else if (reviewWord || t.length >= 280 || lines.length >= 4) intent = 'artifact_review';
  else if (clarify || retire) intent = 'brainstorm';
  // Ambiguous: stay at the conversation's current level once it is a plan or an audit (dropping to a light intent
  // needs an explicit signal: a joke, a closing, a brainstorm word, a clarification). A fresh conversation starts light
  // for questions and short remarks, but a declarative pitch is the artifact: that is what the panel is for.
  else intent = previous && RDD_INTENT_TIER[previous] >= 2 ? previous : (/\?\s*$/.test(t) || t.length < 40 ? 'brainstorm' : 'artifact_review');
  if (meta && !artifact && RDD_INTENT_TIER[intent] > 2) intent = deliverable ? 'planning' : 'brainstorm';
  signals.push('intent:' + intent);
  const tier = RDD_INTENT_TIER[intent];
  return { intent, tier, light: tier <= 1, closing: Boolean(closing), complaint, retire: retires, clarify, override, meta, ack, artifact, signals };
}

/** Intent of every user message in order, plus the latest. Pure; used by prompts, state and routing alike. */
export function analyzeIntent(messages) {
  const msgs = Array.isArray(messages) ? messages : [];
  const byIndex = new Map();
  let prev = null;
  let latest = null;
  msgs.forEach((m, i) => {
    if (m && m.role === 'user' && typeof m.content === 'string') {
      latest = classifyIntent(m.content, { previous: prev });
      byIndex.set(i, latest);
      prev = latest.intent;
    }
  });
  return { latest: latest || classifyIntent('', {}), byIndex };
}

/** First prose sentence of Han's last rulings (labels stripped), newest last, so the next ruling can open differently. */
export function recentHanOpeners(messages, n = 3) {
  const out = [];
  for (const m of Array.isArray(messages) ? messages : []) {
    if (!m || m.role !== 'han' || typeof m.content !== 'string') continue;
    const line = m.content.split(/\n+/).map((l) => l.trim()).find((l) => l && !/^\*{0,2}(Verdict|Checklist|Open objections|Stop)\b/i.test(l) && !/^Q\d{1,2}\b/i.test(l));
    if (!line) continue;
    const first = (line.match(/^.+?[.!?](\s|$)/) || [line])[0].replace(/\*\*/g, '').trim();
    out.push(clipText(first, 90));
  }
  return out.slice(-n);
}

/* ------------------------------------------------------------------ */
/* Objection ledger + Han ruling parsing                               */
/* ------------------------------------------------------------------ */

// v3: tolerate markdown bold and stray spaces inside the tag ([**FATAL O1**], [ FATAL O1 ]); the v2 parser stays exact.
const OBJ_NEW_RE = /\[\s*\**\s*(FATAL|MATERIAL|MAJOR|MINOR|REGRESSION)\s*\**\s*\**\s*(O\d{1,2})\s*\**\s*\][:\-—–]?\s*([^\n]*)/gi;
const OBJ_REX_STATUS_RE = /\[\s*\**\s*(RESOLVED|STILL OPEN|WITHDRAWN|RETIRED)\s*\**\s*\**\s*(O\d{1,2})\s*\**\s*\]/gi;
const OBJ_BOB_RE = /\b(O\d{1,2})\b\**\s*(?:→|->|—|–|:|-)\s*\**\s*(FIXED|DISPUTED|ACCEPTED|DEFERRED|CONCEDED|BLOCKED|NOT[_ ]NEEDED)\b/gi;
const CONCESSION_RE = /\*\*Concession:\*\*|\bI concede the (whole|entire|core) (idea|concept|proposal|approach)\b/i;

export function parseHanRuling(text) {
  const s = String(text || '');
  const vm = s.match(/\*\*Verdict:\*\*\s*\**\s*(Sound,? with fixes|Sound|Needs work|Don['’]t build it)/i);
  const verdict = vm ? RDD_VERDICTS.find((v) => verdictRank(v) === verdictRank(vm[1])) || null : null;
  const checklist = [];
  for (const m of s.matchAll(/\b(Q\d{1,2})\b[^\n]{0,200}?\b(Satisfied|Partial|Missing)\b/gi)) {
    if (!checklist.some((c) => c.id === m[1].toUpperCase())) {
      checklist.push({ id: m[1].toUpperCase(), status: m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase() });
    }
  }
  let openObjections = null;
  const om = s.match(/\*\*Open objections:\*\*\s*([^\n]*)/i);
  if (om) openObjections = [...om[1].matchAll(/\bO\d{1,2}\b/gi)].map((x) => x[0].toUpperCase());
  const sm = s.match(/\*\*Stop:\*\*[\s\x60*]*([A-Za-z_ ]{4,40})/);
  let stop = null;
  if (sm) {
    const v = sm[1].trim().toUpperCase().replace(/\s+/g, '_');
    stop = RDD_HAN_STOP_VALUES.find((x) => v.startsWith(x)) || null;
  }
  const change = s.match(/\b(Downgraded|Upgraded) from\b/i);
  return { verdict, rank: verdictRank(verdict), checklist, openObjections, stop, verdictChange: change ? change[1].toLowerCase() : null };
}

/** Seed lines for the digest: "O3 [MATERIAL] open: text". */
export function formatObjectionSeed(o) {
  return o.id + ' [' + o.severity + '] ' + o.status + ': ' + clipText(o.text, 160);
}

export function parseObjectionSeed(line) {
  const m = String(line || '').match(/^(O\d{1,2}) \[(FATAL|MATERIAL|MINOR)\] (open|claimed_fixed|disputed|resolved|withdrawn|blocked): ?(.*)$/);
  return m ? { id: m[1], severity: m[2], status: m[3], text: m[4], regression: false, round: 'earlier round' } : null;
}

function nextIdFrom(objections) {
  const max = objections.reduce((n, o) => Math.max(n, Number(o.id.slice(1)) || 0), 0);
  return 'O' + (max + 1);
}

const MATERIAL = new Set(['FATAL', 'MATERIAL']);
const UNRESOLVED = new Set(['open', 'claimed_fixed', 'disputed', 'blocked']);


const RETIRE_REASONS = ['intent_changed', 'user_clarified', 'user_override', 'not_needed', 'not_applicable'];
export const RDD_RETIRE_REASONS = Object.freeze([...RETIRE_REASONS]);

/**
 * Retire objections that the user's latest message made obsolete. Retired is not resolved: the history stays,
 * a FATAL one keeps a risk flag so the owner's call is on the record, and Rex may raise a new objection
 * (new ID) if the problem still applies to the new ask.
 */
function retireForUser(objections, info) {
  for (const o of objections) {
    if (!UNRESOLVED.has(o.status)) continue;
    let reason = null;
    if (info.override) reason = 'user_override';
    else if (info.retire) reason = 'intent_changed';
    else if (info.clarify && o.severity !== 'FATAL') reason = 'user_clarified';
    if (!reason) continue;
    o.status = 'retired';
    o.retiredReason = reason;
    if (o.severity === 'FATAL') o.riskAcknowledged = true;
  }
}

export function openMaterialObjections(state) {
  return state.objections.filter((o) => MATERIAL.has(o.severity) && UNRESOLVED.has(o.status));
}

/**
 * Debate state derived from the transcript (oldest first). Only the user's latest message and the
 * replies after it form the current round; earlier verbatim messages still feed the objection ledger
 * and prior verdicts. seedObjections / digestVerdicts carry compacted older rounds.
 */
export function buildDebateState(messages, { debateMode = 'roast', seedObjections = [], digestVerdicts = [] } = {}) {
  const msgs = (Array.isArray(messages) ? messages : []).filter((m) => m && typeof m.content === 'string');
  let lastUser = -1;
  for (let i = msgs.length - 1; i >= 0; i -= 1) if (msgs[i].role === 'user') { lastUser = i; break; }
  const latestUser = lastUser >= 0 ? msgs[lastUser].content : '';
  const intents = analyzeIntent(msgs);
  const latestIntent = intents.latest;
  // Light intents (casual, brainstorm) get no checklist: a joke or a brainstorm is not an audit.
  let requirements = latestIntent.light ? [] : extractRequirements(latestUser);
  let requirementSource = 'latest';
  if (!latestIntent.light && !latestIntent.retire && !latestIntent.clarify && !latestIntent.ack && !requirements.length && latestUser.trim().length < 120) {
    for (let i = lastUser - 1; i >= 0; i -= 1) {
      if (msgs[i].role !== 'user') continue;
      const prev = extractRequirements(msgs[i].content);
      if (prev.length) { requirements = prev; requirementSource = 'previous'; }
      break;
    }
  }

  const objections = [];
  for (const seed of seedObjections) {
    const o = typeof seed === 'string' ? parseObjectionSeed(seed) : seed;
    if (o && !objections.some((x) => x.id === o.id)) objections.push({ ...o });
  }
  const find = (id) => objections.find((o) => o.id === id.toUpperCase());
  const artifacts = [];
  const rulings = [];
  const priorVerdicts = digestVerdicts
    .map((v) => ({ source: 'earlier round', verdict: (String(v).match(/Verdict:\s*(Sound,? with fixes|Sound|Needs work|Don['’]t build it)/i) || [])[1] || null }))
    .filter((v) => v.verdict)
    .map((v) => ({ ...v, rank: verdictRank(v.verdict) }));
  let conceded = false;
  let deferredWork = [];

  let curInfo = null;
  msgs.forEach((m, idx) => {
    const inRound = idx > lastUser;
    const roundLabel = inRound ? 'this round' : 'earlier round';
    if (m.role === 'user') {
      curInfo = intents.byIndex.get(idx) || null;
      if (curInfo) retireForUser(objections, curInfo);
    } else if (m.role === 'rex') {
      const cap = curInfo ? RDD_SEVERITY_CAP[curInfo.intent] : 'FATAL';
      for (const x of m.content.matchAll(OBJ_NEW_RE)) {
        const id = x[2].toUpperCase();
        const existing = find(id);
        const kind = x[1].toUpperCase() === 'MAJOR' ? 'MATERIAL' : x[1].toUpperCase(); // v3: Rex sometimes writes MAJOR for MATERIAL
        let severity = kind === 'REGRESSION' ? 'MATERIAL' : kind;
        let status = 'open';
        let clamped = false;
        let retiredReason;
        // Severity is capped by what the user is doing: a joke has no objections, a brainstorm has no more than MINOR.
        if (cap === null) { status = 'retired'; retiredReason = 'not_applicable'; }
        else if (SEV_RANK[severity] > SEV_RANK[cap]) { severity = cap; clamped = true; }
        if (existing) { existing.status = status; existing.severity = severity; if (retiredReason) existing.retiredReason = retiredReason; else delete existing.retiredReason; if (clamped) existing.clamped = true; }
        else objections.push({ id, severity, status, text: clipText(x[3].replace(/\*\*/g, ''), 200), regression: kind === 'REGRESSION', round: roundLabel, ...(clamped ? { clamped: true } : {}), ...(retiredReason ? { retiredReason } : {}) });
      }
      for (const x of m.content.matchAll(OBJ_REX_STATUS_RE)) {
        const o = find(x[2]);
        if (!o) continue;
        const k = x[1].toUpperCase();
        o.status = k === 'RESOLVED' ? 'resolved' : k === 'WITHDRAWN' ? 'withdrawn' : k === 'RETIRED' ? 'retired' : 'open';
        if (k === 'RETIRED') o.retiredReason = 'not_needed';
      }
    } else if (m.role === 'bob') {
      if (inRound) {
        artifacts.push({ version: 'v' + (artifacts.length + 1), index: idx, chars: m.content.length });
        deferredWork = detectDeferredWork(m.content);
      }
      for (const x of m.content.matchAll(OBJ_BOB_RE)) {
        const o = find(x[1]);
        if (!o || o.status === 'resolved' || o.status === 'withdrawn' || o.status === 'retired') continue;
        const k = x[2].toUpperCase().replace(' ', '_');
        if (k === 'NOT_NEEDED') { o.status = 'retired'; o.retiredReason = 'not_needed'; continue; }
        o.status = k === 'FIXED' ? 'claimed_fixed' : k === 'DISPUTED' ? 'disputed' : k === 'BLOCKED' ? 'blocked' : 'open';
      }
      if (inRound && CONCESSION_RE.test(m.content)) conceded = true;
    } else if (m.role === 'han') {
      const r = parseHanRuling(m.content);
      if (r.openObjections) {
        for (const o of objections) {
          // Han upholds a listed objection: whatever Bob claimed (fixed / disputed), it is open again.
          if (r.openObjections.includes(o.id)) { if (o.status === 'resolved' || o.status === 'claimed_fixed' || o.status === 'disputed') o.status = 'open'; }
          else if (o.status === 'claimed_fixed' || o.status === 'disputed') o.status = 'resolved';
        }
      }
      if (inRound) rulings.push(r);
      if (r.verdict) priorVerdicts.push({ source: roundLabel, verdict: r.verdict, rank: r.rank });
    }
  });

  const lastRuling = rulings[rulings.length - 1] || null;
  const reqStatus = requirements.map((q) => {
    const c = lastRuling ? lastRuling.checklist.find((x) => x.id === q.id) : null;
    return { ...q, status: c ? c.status : 'Unchecked' };
  });
  return {
    debateMode: normalizeDebateMode(debateMode),
    requirements: reqStatus,
    requirementSource,
    artifacts,
    latestArtifact: artifacts.length ? artifacts[artifacts.length - 1].version : null,
    objections,
    nextObjectionId: nextIdFrom(objections),
    priorVerdicts: priorVerdicts.slice(-6),
    rulings,
    lastRuling,
    cyclesCompleted: rulings.length,
    conceded,
    deferredWork,
    intent: latestIntent.intent,
    intentInfo: latestIntent,
    tier: latestIntent.tier,
    light: latestIntent.light,
    hanOpeners: recentHanOpeners(msgs)
  };
}

/* ------------------------------------------------------------------ */
/* Ruling audit + convergence                                          */
/* ------------------------------------------------------------------ */

/**
 * Inconsistencies between Han's ruling and the tracked state (e.g. a "Sound" verdict while his own
 * checklist marks a requirement Missing). Returns plain-language warnings; empty when consistent.
 */
export function auditRuling(state) {
  const r = state.lastRuling;
  if (!r) return [];
  const warnings = [];
  const unmet = state.requirements.filter((q) => q.status === 'Missing' || q.status === 'Partial');
  const unchecked = state.requirements.filter((q) => q.status === 'Unchecked');
  const openMat = openMaterialObjections(state);
  if (r.rank >= 2 && unmet.length) warnings.push('Han rated it "' + r.verdict + '" while ' + unmet.map((q) => q.id).join(', ') + ' is not fully met.');
  if (r.rank >= 3 && openMat.some((o) => o.severity === 'FATAL')) warnings.push('Han rated it "Sound" with a fatal objection still open.');
  if (r.stop === 'COMPLETE' && (unmet.length || unchecked.length || openMat.length)) {
    warnings.push('Han called it complete, but ' + [unmet.length ? unmet.length + ' requirement(s) are unmet' : '', unchecked.length ? unchecked.length + ' requirement(s) were never checked' : '', openMat.length ? openMat.length + ' major objection(s) are open' : ''].filter(Boolean).join(' and ') + '.');
  }
  if (unchecked.length) warnings.push('Han did not rule on ' + unchecked.map((q) => q.id).join(', ') + '.');
  return warnings;
}

function summary(state) {
  const met = state.requirements.filter((q) => q.status === 'Satisfied').length;
  const openMat = openMaterialObjections(state).map((o) => o.id);
  const parts = [];
  if (state.requirements.length) parts.push('Requirements met: ' + met + ' of ' + state.requirements.length);
  parts.push(openMat.length ? 'Open major objections: ' + openMat.join(', ') : 'No major objections open');
  return parts.join(' · ');
}

/**
 * Decide what happens after Han rules. Returns { action: 'continue' | 'stop', reason, detail, warnings }.
 * reason is one of RDD_STOP_REASONS, or 'ROUND_COMPLETE' when a fixed-sequence mode (Roast/Build)
 * finished while issues are still open (an unmet, partial or unchecked requirement counts as open). Iterative mode continues only when it is justified (open major
 * objections or unmet requirements), Han did not call a terminal stop, progress was made, and the turn
 * and token budgets allow one more full cycle. A "COMPLETE" that contradicts Han's own checklist or the
 * open-objection ledger is not honored (no rubber stamps).
 */
export function decideNextStep({ debateMode, state, prevState = null, extraCyclesDone = 0, turnsUsed = 0, tokensUsed = 0, limits = RDD_ITERATIVE_LIMITS }) {
  const mode = normalizeDebateMode(debateMode);
  const r = state.lastRuling;
  const warnings = auditRuling(state);
  // Fail-safe: when requirements were extracted, COMPLETE needs EVERY one explicitly Satisfied.
  // Missing, Partial AND Unchecked (Han omitted it from his checklist) all block completion.
  const unmet = state.requirements.filter((q) => q.status !== 'Satisfied');
  const unchecked = unmet.filter((q) => q.status === 'Unchecked');
  const openMat = openMaterialObjections(state);
  const justified = unmet.length > 0 || openMat.length > 0;
  const base = summary(state);
  // COMPLETE is a PROCESS stop, never a certification of truth. basis says what the stop rests on:
  // 'checklist' (extracted requirements, every one explicitly Satisfied) or 'none' (nothing was extracted, so
  // the stop rests only on Han's own reading and the UI must say so).
  const stop = (reason, why) => {
    const basis = reason === 'COMPLETE' ? (state.requirements.length ? 'checklist' : 'none') : null;
    const unverified = basis === 'none';
    return {
      action: 'stop',
      reason,
      basis,
      detail: (why ? why + ' ' : '') + (unverified ? RDD_UNVERIFIED_DETAIL + ' ' : '') + base + '.',
      warnings: unverified ? [...warnings, RDD_UNVERIFIED_WARNING] : warnings
    };
  };

  // Light intents (casual, brainstorm): nothing to certify, nothing to pause on. No stop banner at all.
  const tier = Number.isFinite(state.tier) ? state.tier : 3;
  if (tier <= 1) return { action: 'stop', reason: 'COMPLETE', basis: null, light: true, detail: '', warnings: [] };
  let requested = r && r.stop ? r.stop : null;
  // Planning: missing implementation evidence is an assumption to state, never a reason to pause the user.
  if (tier === 2 && requested === 'NEEDS_EXTERNAL_EVIDENCE') requested = 'CONTINUE';
  let rejectedComplete = '';
  if (requested === 'COMPLETE' && justified) {
    requested = 'CONTINUE';
    rejectedComplete = 'Han declared COMPLETE, but that was not accepted: ' + [
      unmet.length - unchecked.length ? (unmet.length - unchecked.length) + ' requirement(s) are Missing or Partial' : '',
      unchecked.length ? unchecked.length + ' requirement(s) were never checked (' + unchecked.map((q) => q.id).join(', ') + ')' : '',
      openMat.length ? openMat.length + ' major objection(s) are open' : ''
    ].filter(Boolean).join('; ') + '.';
  }
  if (state.conceded && !requested) requested = 'UNSALVAGEABLE';
  const stopR = (reason, why) => stop(reason, [rejectedComplete, why].filter(Boolean).join(' '));

  if (requested && requested !== 'CONTINUE') return stopR(requested, '');
  if (mode !== 'iterative') {
    return justified ? stopR('ROUND_COMPLETE', 'The fixed sequence finished with issues still open.') : stop('COMPLETE', '');
  }
  if (!justified) return stop('COMPLETE', 'Nothing material is left to fix.');
  const cycleTurns = RDD_FOLLOW_UP_CYCLE.length;
  if (extraCyclesDone >= limits.maxExtraCycles || turnsUsed + cycleTurns > limits.maxTurns) {
    return stopR('BUDGET_EXHAUSTED', 'Hit the maximum of ' + limits.maxTurns + ' turns (' + (limits.maxExtraCycles + 1) + ' cycles).');
  }
  const perTurn = turnsUsed ? tokensUsed / turnsUsed : 0;
  if (tokensUsed + perTurn * cycleTurns > limits.maxEstimatedTokens) {
    return stopR('BUDGET_EXHAUSTED', 'Another cycle would exceed the token budget (about ' + Math.round(tokensUsed / 1000) + 'K of ' + Math.round(limits.maxEstimatedTokens / 1000) + 'K used).');
  }
  if (prevState) {
    const prevOpen = openMaterialObjections(prevState).length;
    const prevMet = prevState.requirements.filter((q) => q.status === 'Satisfied').length;
    const met = state.requirements.filter((q) => q.status === 'Satisfied').length;
    const prevRank = prevState.lastRuling ? prevState.lastRuling.rank : -1;
    const progressed = openMat.length < prevOpen || met > prevMet || (r ? r.rank : -1) > prevRank;
    if (!progressed) return stopR('DIMINISHING_RETURNS', 'The last cycle did not close objections, meet requirements, or improve the verdict.');
  }
  return { action: 'continue', reason: 'CONTINUE', basis: null, detail: (rejectedComplete ? rejectedComplete + ' ' : '') + base + '.', warnings };
}

/** COMPLETE with an empty requirement ledger: nothing was checked against a list, so say so plainly. */
export const RDD_UNVERIFIED_COMPLETE_TITLE = 'Process stop, unverified: no checklist requirements were extracted, so nothing was checked against a list. Numbers and facts are not independently verified.';
export const RDD_UNVERIFIED_DETAIL = 'No checklist requirements were extracted from your message, so this stop rests only on Han\'s own reading of it.';
export const RDD_UNVERIFIED_WARNING = 'Unverified: Han\'s COMPLETE is a process stop, not a fact-check. Re-check any numbers or claims in your message and in the answer yourself.';

/** Plain-language titles for the stop banner (public UI copy). basis comes from decideNextStep. */
export const RDD_STOP_TITLES = Object.freeze({
  COMPLETE: 'Process stop: every checklist requirement was marked addressed and no major objection is open. This is not independent verification of the numbers or facts.',
  UNSALVAGEABLE: 'Stopped: the core idea does not hold up, so more rounds would not save it.',
  NEEDS_EXTERNAL_EVIDENCE: 'Paused: going further needs real data or your input.',
  DIMINISHING_RETURNS: 'Stopped: another round was not improving the answer.',
  BUDGET_EXHAUSTED: 'Stopped: reached the limit for one message.',
  ROUND_COMPLETE: 'Round finished with issues still open. Try Iterative mode or send another round.'
});

/** Banner title for a stop. COMPLETE with basis 'none' (empty requirement ledger) gets the unverified wording. */
export function rddStopTitle(reason, basis = null) {
  if (reason === 'COMPLETE' && basis === 'none') return RDD_UNVERIFIED_COMPLETE_TITLE;
  return RDD_STOP_TITLES[reason];
}
