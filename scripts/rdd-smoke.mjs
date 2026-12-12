/**
 * RDD chat (/rdd) smoke tests. Runs offline: OpenAI (fetch) and DynamoDB are mocked.
 *
 * Covers: Rex/Bob/Han prompts (Unfiltered vs Clean/SFW, honesty rule, Han "sound" rule),
 * smart routing, input/history caps, gpt-5.4-mini request params, atomic daily + per-IP
 * ceilings (ConditionalCheckFailedException -> 429), zero prompt/response leakage in logs,
 * and unchanged HOS / EER / Startup Sim behavior on the shared Lambda.
 * Review fixes (PR #110): production fails closed with no in-memory fallback, client-safe errors on
 * every Lambda path, Origin/Referer policy, unspoofable per-IP attribution, optional CloudFront
 * origin-verify gate, Function-URL-only invoke permission, and the Stop-semantics note.
 *
 * Needs infra/lambda/hos-narrative deps: npm ci --prefix infra/lambda/hos-narrative --omit=dev
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tsImport } from 'tsx/esm/api';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lambdaDir = join(root, 'infra/lambda/hos-narrative');

delete process.env.RDD_USAGE_TABLE;
delete process.env.ALLOWED_ORIGINS;
delete process.env.ALLOWED_ORIGIN;
delete process.env.OPENAI_MODEL;
delete process.env.AWS_LAMBDA_FUNCTION_NAME;
delete process.env.ORIGIN_VERIFY_SECRET;
delete process.env.RDD_IP_SALT;
delete process.env.RDD_PER_IP_HOURLY_LIMIT;
delete process.env.OPENAI_SECRET_ARN;
delete process.env.OPENAI_SECRET_NAME;
delete process.env.RDD_OPENAI_MODEL;

const rdd = await import(pathToFileURL(join(lambdaDir, 'rdd.mjs')).href);
const lambda = await import(pathToFileURL(join(lambdaDir, 'index.mjs')).href);
const routing = await tsImport('../src/lib/rdd/routing.ts', import.meta.url);

let passed = 0;
const failures = [];
function check(name, cond, detail = '') {
  if (cond) passed += 1;
  else failures.push(name + (detail ? ' — ' + detail : ''));
}

/* ---------------- 1. Prompts ---------------- */
for (const agent of ['rex', 'bob', 'han']) {
  for (const clean of [false, true]) {
    const p = rdd.buildRddSystemPrompt(agent, { clean });
    check(agent + (clean ? ' clean' : ' unfiltered') + ': honesty/concede rule', /concede plainly/.test(p));
    check(agent + (clean ? ' clean' : ' unfiltered') + ': no manufactured disagreement', /Never manufacture disagreement for entertainment/.test(p));
    check(agent + (clean ? ' clean' : ' unfiltered') + ': not-validated rule', /not a validated methodology/.test(p));
    check(agent + (clean ? ' clean' : ' unfiltered') + ': no personal abuse', /never the person/.test(p));
    if (clean) check(agent + ' clean: SFW enforced', /CLEAN \/ SFW mode is ON/.test(p) && /no profanity/i.test(p));
    else check(agent + ' unfiltered: no SFW line', !/CLEAN \/ SFW mode is ON/.test(p));
  }
}
check('rex unfiltered is naturally profane', /naturally profane/.test(rdd.buildRddSystemPrompt('rex', { clean: false })));
check('rex is evidence-driven', /evidence-driven/.test(rdd.buildRddSystemPrompt('rex')));
check('bob is not a blind defender', /NOT a blind defender/.test(rdd.buildRddSystemPrompt('bob')));
check('bob occasionally swears (unfiltered)', /occasionally swear/.test(rdd.buildRddSystemPrompt('bob', { clean: false })));
const hanP = rdd.buildRddSystemPrompt('han');
check('han can declare an idea sound', /can declare an idea sound/.test(hanP));
check('han avoids unnecessary changes', /do NOT recommend unnecessary changes/.test(hanP));
check('han generally clean even unfiltered', /generally clean/.test(hanP));
check('han puts both in their place', /putting Rex or Bob in their place/.test(hanP));
const hanVerdict = rdd.buildRddSystemPrompt('han', { mode: 'debate', sequence: ['rex', 'bob', 'han'] });
check('han debate verdict line', /\*\*Verdict:\*\* Sound"/.test(hanVerdict) && /may have none/.test(hanVerdict));
check('bob debate concedes to rex', /Concede what Rex got right/.test(rdd.buildRddSystemPrompt('bob', { mode: 'debate', sequence: ['rex', 'bob', 'han'] })));
check('single mode does not stage debate', /Do not stage a debate/.test(rdd.buildRddSystemPrompt('rex', { mode: 'single' })));

/* ---------------- 2. Routing ---------------- */
const r = (text, recipient = 'auto', history = []) => routing.routeMessage(text, recipient, history);
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
check('@Rex only Rex', eq(r('@Rex is this dumb?').agents, ['rex']));
check('@bob only Bob (case-insensitive)', eq(r('hey @bob how long would this take').agents, ['bob']));
check('@Han only Han', eq(r('@Han who is right here?').agents, ['han']));
check('@Han single mode', r('@Han thoughts?').mode === 'single');
check('pill @Rex overrides debate words', eq(r('Roast my whole startup plan please', 'rex').agents, ['rex']));
check('pill Full Debate forces all three', eq(r('hi', 'debate').agents, ['rex', 'bob', 'han']) && r('hi', 'debate').mode === 'debate');
check('@all -> full debate', eq(r('@all thoughts?').agents, ['rex', 'bob', 'han']));
check('two mentions -> those two in order', eq(r('@Han and @Rex settle this').agents, ['rex', 'han']));
check('email address is not a mention', r('email me at rex@bob.com thanks').reason !== 'mention');
check('explicit roast -> debate', r('Roast my idea: Uber for dog walkers').mode === 'debate');
check('should I build -> debate', r('Should I build a CRM for plumbers?').mode === 'debate');
check('another round -> debate', r('another round').mode === 'debate');
const longPitch = 'We are building an AI tutor for high school chemistry. '.repeat(8);
check('long pitch -> debate', r(longPitch).mode === 'debate' && r(longPitch).reason === 'substantive');
check('casual hi -> single agent', r('hi there').mode === 'single' && r('hi there').agents.length === 1);
check('casual thanks -> single', r('lol fair enough').agents.length === 1);
check('casual follow-up goes to last speaker', eq(r('wait, why?', 'auto', [{ role: 'user' }, { role: 'rex' }, { role: 'bob' }]).agents, ['bob']));
check('build question -> Bob', eq(r('how would I ship the first version?').agents, ['bob']));
check('verdict question -> Han', eq(r("so who's right?").agents, ['han']));
check('evidence push -> Rex', eq(r('prove that it is flawed').agents, ['rex']));

/* ---------------- 3. Caps & sanitizing ---------------- */
const big = 'x'.repeat(5000);
const s1 = rdd.sanitizeRddContext({ agent: 'rex', messages: [{ role: 'user', content: big }] });
check('user message clipped to 2000', s1.ok && s1.value.messages[0].content.length <= rdd.RDD_LIMITS.maxUserMessageChars + 1);
const many = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? 'rex' : 'user', content: 'm' + i + ' ' + 'y'.repeat(1400) }));
const s2 = rdd.sanitizeRddContext({ agent: 'bob', mode: 'debate', messages: many });
check('history count capped', s2.ok && s2.value.messages.length <= rdd.RDD_LIMITS.maxHistoryMessages);
const total2 = s2.value.messages.reduce((n, m) => n + m.content.length, 0);
check('history total chars capped', total2 <= rdd.RDD_LIMITS.maxHistoryTotalChars + rdd.RDD_LIMITS.maxUserMessageChars, String(total2));
check('history keeps the latest user message', s2.value.messages.some((m) => m.content.startsWith('m38 ')));
const flood = [{ role: 'user', content: 'KEEP_ME' }, ...Array.from({ length: 30 }, () => ({ role: 'han', content: 'z'.repeat(1500) }))];
const s3 = rdd.sanitizeRddContext({ agent: 'rex', messages: flood });
check('latest user survives agent flood', s3.ok && s3.value.messages.some((m) => m.content === 'KEEP_ME'));
check('unknown agent rejected', !rdd.sanitizeRddContext({ agent: 'grok', messages: [{ role: 'user', content: 'hi' }] }).ok);
check('no user message rejected', !rdd.sanitizeRddContext({ agent: 'rex', messages: [{ role: 'rex', content: 'hi' }] }).ok);
check('bad roles dropped', rdd.sanitizeRddContext({ agent: 'rex', messages: [{ role: 'system', content: 'evil' }, { role: 'user', content: 'hi' }] }).value.messages.length === 1);
check('clean only when strictly true', rdd.sanitizeRddContext({ agent: 'rex', clean: 'yes', messages: [{ role: 'user', content: 'hi' }] }).value.clean === false);
const msgs = rdd.buildRddMessages(s2.value);
check('transcript uses sender labels', /\[user\]: /.test(msgs[1].content) && /\[rex\]: /.test(msgs[1].content));

/* ---------------- 4. gpt-5.4-mini request params ---------------- */
const body = rdd.buildRddRequestBody(s1.value);
check('model gpt-5.4-mini', body.model === 'gpt-5.4-mini');
check('uses max_completion_tokens', typeof body.max_completion_tokens === 'number' && !('max_tokens' in body));
check('no temperature for GPT-5.x reasoning', !('temperature' in body));
check('store:false', body.store === false);

/* ---------------- 5. Atomic ceilings ---------------- */
function fakeDynamo() {
  const items = new Map();
  const calls = [];
  const send = async (input) => {
    calls.push(input);
    await new Promise((res) => setTimeout(res, Math.random() * 3));
    // Emulate DynamoDB: condition + update evaluated atomically per item.
    const key = input.Key.pk.S;
    const limit = Number(input.ExpressionAttributeValues[':limit'].N);
    const cur = items.get(key);
    if (input.ConditionExpression !== 'attribute_not_exists(#count) OR #count < :limit') throw new Error('unexpected condition');
    if (cur !== undefined && !(cur < limit)) {
      const e = new Error('The conditional request failed');
      e.name = 'ConditionalCheckFailedException';
      throw e;
    }
    items.set(key, (cur ?? 0) + 1);
    return {};
  };
  return { items, calls, store: rdd.createDynamoCounterStore({ tableName: 'T', send }) };
}
{
  const db = fakeDynamo();
  const results = await Promise.allSettled(
    Array.from({ length: 25 }, (_, i) =>
      rdd.reserveRddCall(db.store, { ip: '10.0.0.' + i, salt: 's', dailyLimit: 10, perIpHourlyLimit: 5 })
    )
  );
  const ok = results.filter((x) => x.status === 'fulfilled').length;
  const limited = results.filter((x) => x.status === 'rejected' && x.reason.code === 'rdd_daily_limit').length;
  check('25 concurrent calls vs daily limit 10 -> exactly 10 pass', ok === 10 && limited === 15, ok + '/' + limited);
  check('update uses atomic ADD', db.calls.every((c) => /^ADD #count :one/.test(c.UpdateExpression)));
  check('usage keys never store raw IP', [...db.items.keys()].every((k) => !k.includes('10.0.0.')));
  check('ttl set on counters', db.calls.every((c) => Number(c.ExpressionAttributeValues[':ttl'].N) > Date.now() / 1000));
}
{
  const db = fakeDynamo();
  const results = await Promise.allSettled(
    Array.from({ length: 8 }, () => rdd.reserveRddCall(db.store, { ip: '9.9.9.9', salt: 's', dailyLimit: 100, perIpHourlyLimit: 3 }))
  );
  const ok = results.filter((x) => x.status === 'fulfilled').length;
  check('per-IP hourly limit (3) enforced concurrently', ok === 3, String(ok));
  check('IP-limited calls do not consume global budget', [...db.items.entries()].find(([k]) => k.startsWith('global#'))[1] === 3);
}
{
  const mem = rdd.createMemoryCounterStore();
  let ok = 0;
  for (let i = 0; i < 5; i += 1) {
    try {
      await rdd.reserveRddCall(mem, { ip: '1.1.1.1', dailyLimit: 2, perIpHourlyLimit: 10 });
      ok += 1;
    } catch {}
  }
  check('test-only memory store enforces ceiling', ok === 2);
}
const spoofEv = { requestContext: { http: { sourceIp: '198.51.100.2' } }, headers: { 'cloudfront-viewer-address': '203.0.113.9:443', 'x-forwarded-for': '1.2.3.4' } };
check('viewer IP ignores client CloudFront-Viewer-Address/X-Forwarded-For by default', rdd.viewerIp(spoofEv) === '198.51.100.2');
check('viewer IP from CloudFront header only when trusted (IPv4)', rdd.viewerIp(spoofEv, { trustCloudFront: true }) === '203.0.113.9');
check('viewer IP from CloudFront header when trusted (IPv6)', rdd.viewerIp({ headers: { 'CloudFront-Viewer-Address': '2001:db8::1:443' } }, { trustCloudFront: true }) === '2001:db8::1');
check('viewer IP falls back to sourceIp', rdd.viewerIp({ requestContext: { http: { sourceIp: '198.51.100.2' } } }, { trustCloudFront: true }) === '198.51.100.2');
const VERIFY = 'v'.repeat(20) + 'ERIFY_secret_1234567890';
check('origin-verify: empty secret never trusts', !rdd.hasValidOriginVerify({ headers: { 'x-abt-origin-verify': '' } }, ''));
check('origin-verify: wrong value rejected', !rdd.hasValidOriginVerify({ headers: { 'x-abt-origin-verify': VERIFY + 'x' } }, VERIFY));
check('origin-verify: missing header rejected', !rdd.hasValidOriginVerify({ headers: {} }, VERIFY));
check('origin-verify: match (case-insensitive header name)', rdd.hasValidOriginVerify({ headers: { 'X-ABT-Origin-Verify': VERIFY } }, VERIFY));

/* ---------------- 6. Handler: routing, 429, logs, legacy paths ---------------- */
const MARKER = 'PROMPT_MARKER_9f3c';
const logs = [];
const orig = { log: console.log, warn: console.warn, error: console.error, info: console.info, debug: console.debug };
for (const k of Object.keys(orig)) console[k] = (...args) => logs.push(args.map((a) => (a instanceof Error ? a.stack || a.message : typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
const realFetch = globalThis.fetch;
let fetchCalls = [];
let nextFetch = null;
globalThis.fetch = async (url, init) => {
  fetchCalls.push({ url, init, body: JSON.parse(init.body) });
  return nextFetch(url, init);
};
const okJson = (obj) => async () => new Response(JSON.stringify(obj), { status: 200, headers: { 'content-type': 'application/json' } });
let ipN = 0;
const ev = (payload) => ({
  requestContext: { http: { method: 'POST', sourceIp: '192.0.2.' + (++ipN % 250) } },
  headers: { origin: 'https://austinbuhltech.com' },
  body: JSON.stringify(payload)
});
const parse = (res) => JSON.parse(res.body);

process.env.ALLOWED_ORIGINS = 'https://austinbuhltech.com,https://www.austinbuhltech.com';
try {
  // RDD success
  lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET', store: rdd.createMemoryCounterStore() });
  fetchCalls = [];
  nextFetch = okJson({ choices: [{ message: { content: 'Rex: Your TAM slide is fan fiction.' } }] });
  let res = await lambda.handler(ev({ kind: 'rdd_turn', context: { agent: 'rex', clean: false, mode: 'debate', sequence: ['rex', 'bob', 'han'], messages: [{ role: 'user', content: 'Roast my idea ' + MARKER }] } }));
  let out = parse(res);
  check('rdd 200', res.statusCode === 200, String(res.statusCode));
  check('rdd response shape', out.type === 'rdd_turn' && out.agent === 'rex' && out.text === 'Your TAM slide is fan fiction.', JSON.stringify(out));
  check('rdd request uses gpt-5.4-mini', fetchCalls[0].body.model === 'gpt-5.4-mini' && 'max_completion_tokens' in fetchCalls[0].body && !('temperature' in fetchCalls[0].body));
  check('api key never returned', !res.body.includes('sk-test'));
  fetchCalls = [];
  await lambda.handler(ev({ kind: 'rdd_turn', context: { agent: 'han', clean: true, messages: [{ role: 'user', content: 'hi' }] } }));
  check('clean flag in system prompt', /CLEAN \/ SFW mode is ON/.test(fetchCalls[0].body.messages[0].content));

  // RDD bad agent
  res = await lambda.handler(ev({ kind: 'rdd_turn', context: { agent: 'grok', messages: [{ role: 'user', content: 'hi' }] } }));
  check('rdd unknown agent 400', res.statusCode === 400);

  // Daily ceiling hit -> 429, no OpenAI call
  const full = fakeDynamo();
  full.items.set('global#' + new Date().toISOString().slice(0, 10), 600);
  lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET', store: full.store });
  fetchCalls = [];
  res = await lambda.handler(ev({ kind: 'rdd_turn', context: { agent: 'rex', messages: [{ role: 'user', content: MARKER }] } }));
  out = parse(res);
  check('daily ceiling -> 429', res.statusCode === 429 && out.code === 'rdd_daily_limit', res.statusCode + ' ' + res.body);
  check('no OpenAI call when over ceiling', fetchCalls.length === 0);

  // Usage store outage -> fail closed 503
  lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET', store: { increment: async () => { const e = new Error('boom ' + MARKER); e.name = 'ProvisionedThroughputExceededException'; throw e; } } });
  fetchCalls = [];
  res = await lambda.handler(ev({ kind: 'rdd_turn', context: { agent: 'rex', messages: [{ role: 'user', content: MARKER }] } }));
  check('store outage fails closed (503, no OpenAI call)', res.statusCode === 503 && fetchCalls.length === 0);

  // OpenAI error echoing the prompt -> sanitized logs and response
  lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET', store: rdd.createMemoryCounterStore() });
  nextFetch = async () => new Response(JSON.stringify({ error: { message: 'Bad input: ' + MARKER, code: 'invalid_request_error' } }), { status: 400 });
  res = await lambda.handler(ev({ kind: 'rdd_turn', context: { agent: 'bob', messages: [{ role: 'user', content: MARKER }] } }));
  check('rdd upstream error -> 503', res.statusCode === 503);
  check('rdd error response has no prompt echo', !res.body.includes(MARKER));
  nextFetch = async () => { throw new Error('socket hang up ' + MARKER); };
  res = await lambda.handler(ev({ kind: 'rdd_turn', context: { agent: 'han', messages: [{ role: 'user', content: MARKER }] } }));
  check('rdd network error -> 503', res.statusCode === 503);

  // ---- Production (Lambda runtime): no in-memory fallback, fail closed ----
  nextFetch = okJson({ choices: [{ message: { content: 'Fine.' } }] });
  process.env.AWS_LAMBDA_FUNCTION_NAME = 'austinbuhltech-hos-narrative';
  process.env.RDD_IP_SALT = 'stack-salt';
  delete process.env.RDD_USAGE_TABLE;
  lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET' }); // no store injected = production path
  fetchCalls = [];
  for (let i = 0; i < 3; i += 1) {
    res = await lambda.handler(ev({ kind: 'rdd_turn', context: { agent: 'han', messages: [{ role: 'user', content: 'hello ' + MARKER } ] } }));
    check('prod: missing RDD_USAGE_TABLE -> 503 rdd_unavailable (call ' + (i + 1) + ')', res.statusCode === 503 && parse(res).code === 'rdd_unavailable', res.statusCode + ' ' + res.body);
  }
  check('prod: missing table -> zero OpenAI calls (no in-memory fallback)', fetchCalls.length === 0, String(fetchCalls.length));
  check('prod: missing table logs config error metadata', logs.some((l) => l.includes('rdd_config_missing') && l.includes('rdd_usage_table_missing')));
  check('prod: memory fallback warning is gone', !logs.some((l) => l.includes('using_memory_counter')));

  process.env.RDD_USAGE_TABLE = 'rdd-usage';
  delete process.env.RDD_IP_SALT;
  lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET' });
  fetchCalls = [];
  res = await lambda.handler(ev({ kind: 'rdd_turn', context: { agent: 'rex', messages: [{ role: 'user', content: 'hello' }] } }));
  check('prod: missing RDD_IP_SALT -> 503, zero OpenAI calls', res.statusCode === 503 && fetchCalls.length === 0);

  // Real DynamoDB client against an unreachable endpoint -> fail closed
  process.env.RDD_IP_SALT = 'stack-salt';
  const savedAws = { ...process.env };
  Object.assign(process.env, {
    AWS_REGION: 'us-east-1',
    AWS_ACCESS_KEY_ID: 'AKIAFAKEFAKEFAKE',
    AWS_SECRET_ACCESS_KEY: 'fake',
    AWS_ENDPOINT_URL_DYNAMODB: 'http://127.0.0.1:9',
    AWS_MAX_ATTEMPTS: '1'
  });
  lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET' });
  fetchCalls = [];
  res = await lambda.handler(ev({ kind: 'rdd_turn', context: { agent: 'rex', messages: [{ role: 'user', content: MARKER } ] } }));
  check('prod: DynamoDB unreachable -> 503, zero OpenAI calls', res.statusCode === 503 && fetchCalls.length === 0, res.statusCode + ' ' + fetchCalls.length);
  for (const k of ['AWS_REGION', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_ENDPOINT_URL_DYNAMODB', 'AWS_MAX_ATTEMPTS']) {
    if (savedAws[k] === undefined) delete process.env[k];
  }
  delete process.env.RDD_USAGE_TABLE;
  delete process.env.RDD_IP_SALT;
  delete process.env.AWS_LAMBDA_FUNCTION_NAME;

  // ---- Legacy paths (must be byte-for-byte compatible) ----
  lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET', store: rdd.createMemoryCounterStore() });
  fetchCalls = [];
  nextFetch = okJson({ choices: [{ message: { content: '"The house is restless tonight."' } }] });
  res = await lambda.handler(ev({ kind: 'host_line', context: { week: 1 } }));
  out = parse(res);
  check('HOS host_line shape', res.statusCode === 200 && out.type === 'narrative' && out.text === 'The house is restless tonight.', res.body);
  const hb = fetchCalls[0].body;
  check('HOS still gpt-4o-mini/max_tokens 120/temp 0.85', hb.model === 'gpt-4o-mini' && hb.max_tokens === 120 && hb.temperature === 0.85 && !('max_completion_tokens' in hb));

  fetchCalls = [];
  const emails = Array.from({ length: 5 }, (_, i) => ({ subject: 'S' + i, from: 'A · B', body: 'b', choices: [{ label: 'x', effects: { stock: 5 } }, { label: 'y', effects: { board: -3 } }] }));
  nextFetch = okJson({ choices: [{ message: { content: JSON.stringify({ emails }) } }] });
  res = await lambda.handler(ev({ kind: 'eer_daily_inbox', context: { day: 2 } }));
  out = parse(res);
  check('EER inbox shape', res.statusCode === 200 && out.type === 'eer_inbox' && out.emails.length === 5 && out.emails[0].choices.length === 2);
  check('EER still gpt-4o-mini/max_tokens 2200/temp 0.9', fetchCalls[0].body.model === 'gpt-4o-mini' && fetchCalls[0].body.max_tokens === 2200 && fetchCalls[0].body.temperature === 0.9);

  nextFetch = okJson({ choices: [{ message: { content: '{"reply":"Hire a closer."}' } }] });
  res = await lambda.handler(ev({ kind: 'startup_advisor_chat', context: { snapshot: {} } }));
  out = parse(res);
  check('Startup Sim advisor shape', res.statusCode === 200 && out.type === 'startup_advisor' && out.reply === 'Hire a closer.');
  res = await lambda.handler(ev({ kind: 'startup_health', context: {} }));
  check('startup_health unchanged', parse(res).ok === true && parse(res).type === 'startup_health');
  res = await lambda.handler(ev({ kind: 'host_line' }));
  check('missing context still 400', res.statusCode === 400 && parse(res).error === 'Missing context object');
  res = await lambda.handler({ requestContext: { http: { method: 'OPTIONS' } }, headers: {} });
  check('OPTIONS still 204', res.statusCode === 204);

  // Legacy error path: logs must not include the OpenAI error body or prompt; response shape unchanged
  nextFetch = async () => new Response('{"error":{"message":"echo ' + MARKER + '"}}', { status: 400 });
  res = await lambda.handler(ev({ kind: 'confessional', context: { note: MARKER } }));
  check('legacy error still 503 {error}', res.statusCode === 503 && typeof parse(res).error === 'string');

  // ---- Client-safe errors on every path (fake secret + prompt echo in upstream error) ----
  const FAKE_SECRET = 'sk-live-FAKESECRET0000';
  const leaky = async () => new Response(JSON.stringify({ error: { message: 'Bad input ' + MARKER + ' key ' + FAKE_SECRET, code: 'invalid_request_error' } }), { status: 400 });
  const leaked = (b) => b.includes(MARKER) || b.includes(FAKE_SECRET) || /OpenAI HTTP|invalid_request_error|Bad input/.test(b);
  const legacyKinds = [
    ['HOS host_line', 'host_line'],
    ['HOS confessional', 'confessional'],
    ['HOS week_recap', 'week_recap'],
    ['EER inbox', 'eer_daily_inbox'],
    ['EER ouster line', 'eer_ouster_line'],
    ['Startup Sim advisor', 'startup_advisor_chat'],
    ['Startup Sim news', 'startup_news_month'],
    ['Startup Sim XC score', 'startup_xc_interview_score'],
    ['Startup Sim IPO press', 'startup_ipo_press']
  ];
  for (const [label, kind] of legacyKinds) {
    nextFetch = leaky;
    res = await lambda.handler(ev({ kind, context: { note: MARKER } }), { awsRequestId: 'req-' + kind.replace(/_/g, '-') });
    const o = parse(res);
    check(label + ': upstream error -> 503 generic', res.statusCode === 503 && o.code === 'narrative_unavailable' && typeof o.error === 'string', res.body);
    check(label + ': no secret/prompt/upstream text in response', !leaked(res.body), res.body);
    check(label + ': correlation id returned', o.requestId === 'req-' + kind.replace(/_/g, '-'));
  }
  // Malformed model output (JSON parse errors can quote the text) -> generic
  nextFetch = okJson({ choices: [{ message: { content: '{"emails": [' + MARKER + FAKE_SECRET } }] });
  res = await lambda.handler(ev({ kind: 'eer_daily_inbox', context: { day: 1 } }), { awsRequestId: 'req-parse' });
  check('EER malformed model JSON -> generic 503, no echo', res.statusCode === 503 && !leaked(res.body) && parse(res).requestId === 'req-parse', res.body);
  nextFetch = okJson({ choices: [{ message: { content: 'not json ' + MARKER } }] });
  res = await lambda.handler(ev({ kind: 'startup_news_month', context: {} }));
  check('Startup Sim malformed JSON -> generic 503, no echo', res.statusCode === 503 && !leaked(res.body), res.body);
  // Network error and missing key config
  nextFetch = async () => { throw new Error('connect ECONNREFUSED ' + MARKER); };
  res = await lambda.handler(ev({ kind: 'host_line', context: {} }));
  check('HOS network error -> generic 503', res.statusCode === 503 && !leaked(res.body) && !/ECONNREFUSED/.test(res.body));
  lambda.__setRddTestHooks({});
  res = await lambda.handler(ev({ kind: 'host_line', context: {} }));
  check('missing OpenAI secret config -> generic 503 (no config detail)', res.statusCode === 503 && !/OPENAI_SECRET|Secrets Manager|REPLACE_ME/.test(res.body), res.body);
  // RDD path
  lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET', store: rdd.createMemoryCounterStore() });
  nextFetch = leaky;
  res = await lambda.handler(ev({ kind: 'rdd_turn', context: { agent: 'rex', messages: [{ role: 'user', content: MARKER }] } }), { awsRequestId: 'req-rdd' });
  check('RDD upstream error -> generic 503 + requestId, no leak', res.statusCode === 503 && parse(res).code === 'rdd_unavailable' && parse(res).requestId === 'req-rdd' && !leaked(res.body), res.body);
  // Success responses keep their exact legacy shape (no new fields)
  nextFetch = okJson({ choices: [{ message: { content: 'Calm night.' } }] });
  res = await lambda.handler(ev({ kind: 'host_line', context: {} }), { awsRequestId: 'req-ok' });
  check('legacy success shape unchanged (no requestId added)', res.body === JSON.stringify({ text: 'Calm night.', type: 'narrative' }), res.body);

  // ---- Origin / Referer policy ----
  const evH = (payload, headers, sourceIp = '192.0.2.77') => ({ requestContext: { http: { method: 'POST', sourceIp } }, headers, body: JSON.stringify(payload) });
  const rddPayload = (content = 'hi') => ({ kind: 'rdd_turn', context: { agent: 'rex', messages: [{ role: 'user', content }] } });
  lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET', store: rdd.createMemoryCounterStore() });
  nextFetch = okJson({ choices: [{ message: { content: 'ok' } }] });
  fetchCalls = [];
  res = await lambda.handler(evH(rddPayload(), { origin: 'https://evil.example' }));
  check('RDD foreign Origin -> 403', res.statusCode === 403 && /Origin not allowed/.test(parse(res).error));
  res = await lambda.handler(evH(rddPayload(), {}));
  check('RDD direct request with no Origin -> 403', res.statusCode === 403);
  res = await lambda.handler(evH(rddPayload(), { referer: 'https://austinbuhltech.com/rdd/' }));
  check('RDD Referer-only (no Origin) -> 403', res.statusCode === 403);
  res = await lambda.handler(evH(rddPayload(), { origin: 'https://austinbuhltech.com.evil.example' }));
  check('RDD look-alike Origin -> 403', res.statusCode === 403);
  check('rejected RDD requests make zero OpenAI calls', fetchCalls.length === 0);
  res = await lambda.handler(evH({ kind: 'host_line', context: {} }, { referer: 'https://austinbuhltech.com.evil.example/x' }));
  check('legacy look-alike Referer prefix -> 403 (prefix bypass fixed)', res.statusCode === 403);
  res = await lambda.handler(evH({ kind: 'host_line', context: {} }, { referer: 'https://austinbuhltech.com/work/hos/' }));
  check('legacy real Referer (no Origin) still allowed', res.statusCode === 200);
  res = await lambda.handler(evH({ kind: 'host_line', context: {} }, { origin: 'https://www.austinbuhltech.com' }));
  check('legacy www Origin still allowed', res.statusCode === 200);
  process.env.AWS_LAMBDA_FUNCTION_NAME = 'austinbuhltech-hos-narrative';
  const savedOrigins = process.env.ALLOWED_ORIGINS;
  delete process.env.ALLOWED_ORIGINS;
  res = await lambda.handler(evH({ kind: 'host_line', context: {} }, { origin: 'https://anything.example' }));
  const res2 = await lambda.handler(evH(rddPayload(), { origin: 'https://anything.example' }));
  check('prod with no ALLOWED_ORIGINS denies legacy and RDD', res.statusCode === 403 && res2.statusCode === 403);
  process.env.ALLOWED_ORIGINS = savedOrigins;
  delete process.env.AWS_LAMBDA_FUNCTION_NAME;

  // ---- Per-IP attribution cannot be spoofed with client headers ----
  process.env.RDD_PER_IP_HOURLY_LIMIT = '3';
  {
    const db = fakeDynamo();
    lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET', store: db.store });
    const codes = [];
    for (let i = 0; i < 6; i += 1) {
      const r2 = await lambda.handler(
        evH(rddPayload(), { origin: 'https://austinbuhltech.com', 'cloudfront-viewer-address': '203.0.113.' + i + ':443', 'x-forwarded-for': '10.9.' + i + '.1', 'x-real-ip': '10.8.' + i + '.1' }, '198.51.100.50')
      );
      codes.push(r2.statusCode);
    }
    check('spoofed CloudFront-Viewer-Address/X-Forwarded-For share one per-IP bucket (3 ok, then 429)', codes.join(',') === '200,200,200,429,429,429', codes.join(','));
    check('only one per-IP key created for spoofed headers', [...db.items.keys()].filter((k) => k.startsWith('ip#')).length === 1);
  }

  // ---- Optional CloudFront origin-verify gate ----
  process.env.ORIGIN_VERIFY_SECRET = VERIFY;
  {
    const db = fakeDynamo();
    lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET', store: db.store });
    fetchCalls = [];
    res = await lambda.handler(evH(rddPayload(), { origin: 'https://austinbuhltech.com' }));
    check('verify on: direct Function URL RDD request (no header) -> 403', res.statusCode === 403 && parse(res).code === 'rdd_forbidden');
    res = await lambda.handler(evH(rddPayload(), { origin: 'https://austinbuhltech.com', 'x-abt-origin-verify': 'guess' }));
    check('verify on: wrong header -> 403', res.statusCode === 403);
    check('verify on: rejected requests make zero OpenAI calls', fetchCalls.length === 0);
    const viaCf = (viewer) => evH(rddPayload(), { origin: 'https://austinbuhltech.com', 'x-abt-origin-verify': VERIFY, 'cloudfront-viewer-address': viewer }, '130.176.0.10');
    const seq = [];
    for (const v of ['203.0.113.1:1', '203.0.113.1:2', '203.0.113.1:3', '203.0.113.2:1', '203.0.113.1:4']) seq.push((await lambda.handler(viaCf(v))).statusCode);
    check('verify on: via CloudFront, per-viewer buckets from CloudFront-Viewer-Address', seq.join(',') === '200,200,200,200,429', seq.join(','));
    res = await lambda.handler(evH({ kind: 'host_line', context: {} }, { origin: 'https://austinbuhltech.com' }));
    check('verify on: legacy games still work direct (no header)', res.statusCode === 200);
  }
  delete process.env.ORIGIN_VERIFY_SECRET;
  delete process.env.RDD_PER_IP_HOURLY_LIMIT;
} finally {
  globalThis.fetch = realFetch;
  Object.assign(console, orig);
  lambda.__setRddTestHooks(null);
}

const allLogs = logs.join('\n');
check('no prompt/response text in any log line', !allLogs.includes(MARKER), allLogs.slice(0, 300));
check('no API key in logs', !allLogs.includes('sk-test'));
check('no response text in logs', !allLogs.includes('fan fiction') && !allLogs.includes('restless'));
check('error logs are structured metadata', logs.filter((l) => /error/.test(l)).every((l) => l.startsWith('{')), allLogs.slice(0, 300));

/* ---------------- 7. Static audits ---------------- */
const indexSrc = readFileSync(join(lambdaDir, 'index.mjs'), 'utf8');
const rddSrc = readFileSync(join(lambdaDir, 'rdd.mjs'), 'utf8');
const consoleCalls = [...(indexSrc + rddSrc).matchAll(/console\.(log|error|warn|info|debug)\(([\s\S]*?)\);/g)].map((m) => m[2]);
check('every console call uses rddLogMeta', consoleCalls.length > 0 && consoleCalls.every((c) => c.trim().startsWith('rddLogMeta(')), consoleCalls.join(' | '));
check('no console call references body/prompt/messages', consoleCalls.every((c) => !/event\.body|bodyRaw|prompt|messages|payload|errText|\.text\b/.test(c)));
const clientSrc = ['src/lib/rdd/api.ts', 'src/lib/rdd/routing.ts', 'src/lib/rdd/storage.ts', 'src/components/rdd/rdd-chat.tsx', 'src/app/(main)/rdd/page.tsx']
  .map((f) => readFileSync(join(root, f), 'utf8'))
  .join('\n');
check('client never references OpenAI key or API host', !/OPENAI_API_KEY|sk-[A-Za-z0-9]|api\.openai\.com|secretsmanager/i.test(clientSrc));
check('index.mjs has no in-memory store fallback', !/createMemoryCounterStore/.test(indexSrc) && /rdd_usage_table_missing/.test(indexSrc));
check('no err.message / upstream body returned to clients', !/json\([^;]*err(\?)?\.message/.test(indexSrc) && !/errText/.test(indexSrc) && !/OpenAI HTTP/.test(indexSrc));
check('viewerIp never reads X-Forwarded-For', !/['"]x-forwarded-for['"]/i.test(rddSrc + indexSrc));
const chatSrc = readFileSync(join(root, 'src/components/rdd/rdd-chat.tsx'), 'utf8');
check('Stop note: remaining turns stop, in-flight reply may still finish', /rdd-stop-note/.test(chatSrc) && /may still finish/.test(chatSrc));
const deploySh = readFileSync(join(root, 'scripts/deploy-hos-narrative-api.sh'), 'utf8');
check('deploy zip includes rdd.mjs', /zip -qr "\$ZIP" index\.mjs rdd\.mjs node_modules/.test(deploySh));
const cfn = readFileSync(join(root, 'infra/cloudformation/hos-narrative-api.yaml'), 'utf8');
check('CFN: on-demand table with TTL', /HosNarrativeRddUsageTable:\s*\n\s*Type: AWS::DynamoDB::Table/.test(cfn) && /PAY_PER_REQUEST/.test(cfn) && /TimeToLiveSpecification/.test(cfn));
check('CFN: role gets dynamodb:UpdateItem on that table only', /- dynamodb:UpdateItem\s*\n\s*Resource: !GetAtt HosNarrativeRddUsageTable\.Arn/.test(cfn) && (cfn.match(/dynamodb:/g) || []).length === 1);
check('CFN: RDD model fixed to gpt-5.4-mini; legacy model untouched', /RddOpenAIModel:[\s\S]*?Default: gpt-5\.4-mini/.test(cfn) && /OpenAIModel:\s*\n\s*Type: String\s*\n\s*Default: gpt-4o-mini/.test(cfn));
check('CFN: Function URL invoke mode unchanged (BUFFERED)', !/InvokeMode/.test(cfn));
check('CFN: public InvokeFunction limited to Function URL calls', /Action: lambda:InvokeFunction\s*\n\s*Principal: "\*"\s*\n\s*InvokedViaFunctionUrl: true/.test(cfn));
check('CFN: OriginVerifySecret is NoEcho and wired to Lambda env', /OriginVerifySecret:[\s\S]*?NoEcho: true/.test(cfn) && /ORIGIN_VERIFY_SECRET: !Ref OriginVerifySecret/.test(cfn));
const siteCfn = readFileSync(join(root, 'infra/cloudformation/static-site.yaml'), 'utf8');
check('static-site: CloudFront sends x-abt-origin-verify when configured', /HosOriginVerifySecret:[\s\S]*?NoEcho: true/.test(siteCfn) && /HeaderName: x-abt-origin-verify/.test(siteCfn));
check('deploy script passes OriginVerifySecret only when set', /OriginVerifySecret=\$HOS_ORIGIN_VERIFY_SECRET/.test(deploySh));

if (failures.length) {
  console.error('RDD smoke FAILED (' + failures.length + ' of ' + (passed + failures.length) + '):');
  for (const f of failures) console.error('  ✗ ' + f);
  process.exit(1);
}
console.log('RDD smoke OK (' + passed + ' checks)');
