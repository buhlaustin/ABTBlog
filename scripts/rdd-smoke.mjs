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
 * Long debates (fix/rdd-context-and-override): reproduces the old 12 KB "Payload too large" failure,
 * then checks byte-budgeted context compaction over 10 rounds, partial-round recovery (Retry from Bob
 * without re-running Rex), clear 413 messaging, and the fail-closed owner rate-limit override.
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
// RDD v2: Unfiltered is a real voice for all three ("Unfiltered language. Uncompromised reasoning."); v1 wording lives in rdd-prompts-v1.mjs.
check('bob unfiltered: battle-hardened engineer who swears naturally', /battle-hardened engineer/.test(rdd.buildRddSystemPrompt('bob', { clean: false })) && /Swear naturally/.test(rdd.buildRddSystemPrompt('bob', { clean: false })));
const hanP = rdd.buildRddSystemPrompt('han');
check('han can declare an idea sound', /can declare an idea sound/.test(hanP));
check('han avoids unnecessary changes', /do NOT recommend unnecessary changes/.test(hanP));
check('han unfiltered: zero patience, swears sparingly and pointedly', /zero patience for intellectual dishonesty/.test(hanP) && /Swear sparingly/.test(hanP));
check('han clean: no profanity', /No profanity at all/.test(rdd.buildRddSystemPrompt('han', { clean: true })));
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
const clientSrc = ['src/lib/rdd/api.ts', 'src/lib/rdd/context.ts', 'src/lib/rdd/round.ts', 'src/lib/rdd/routing.ts', 'src/lib/rdd/storage.ts', 'src/components/rdd/rdd-chat.tsx', 'src/app/(main)/rdd/page.tsx']
  .map((f) => readFileSync(join(root, f), 'utf8'))
  .join('\n');
check('client never references OpenAI key or API host', !/OPENAI_API_KEY|sk-[A-Za-z0-9]|api\.openai\.com|secretsmanager/i.test(clientSrc));
check('index.mjs has no in-memory store fallback', !/createMemoryCounterStore/.test(indexSrc) && /rdd_usage_table_missing/.test(indexSrc));
check('no err.message / upstream body returned to clients', !/json\([^;]*err(\?)?\.message/.test(indexSrc) && !/errText/.test(indexSrc) && !/OpenAI HTTP/.test(indexSrc));
check('viewerIp never reads X-Forwarded-For', !/['"]x-forwarded-for['"]/i.test(rddSrc + indexSrc));
const chatSrc = readFileSync(join(root, 'src/components/rdd/rdd-chat.tsx'), 'utf8');
check('Stop note: remaining turns stop, in-flight reply may still finish', /rdd-stop-note/.test(chatSrc) && /may still finish/.test(chatSrc));
const deploySh = readFileSync(join(root, 'scripts/deploy-hos-narrative-api.sh'), 'utf8');
check('deploy zip includes rdd.mjs + the v2 debate core + frozen v1 prompts + the v3 router and v3 files', /zip -qr "\$ZIP" index\.mjs rdd\.mjs rdd-debate\.mjs rdd-prompts-v1\.mjs rdd-versions\.mjs rdd-prompts-v3\.mjs rdd-debate-v3\.mjs node_modules/.test(deploySh));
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

/* ---------------- 8. Long debates: context budget, partial-failure recovery, owner override ---------------- */
{
  const fx = await import(pathToFileURL(join(root, 'scripts/rdd-fixtures.mjs')).href);
  const ctxMod = await tsImport('../src/lib/rdd/context.ts', import.meta.url);
  const api = await tsImport('../src/lib/rdd/api.ts', import.meta.url);
  const round = await tsImport('../src/lib/rdd/round.ts', import.meta.url);
  const L = ctxMod.RDD_CONTEXT_LIMITS;
  const OWNER = 'owner_' + 'Z9'.repeat(20);
  const logs8 = [];
  const saved8 = { log: console.log, warn: console.warn, error: console.error, info: console.info, debug: console.debug };
  for (const k of Object.keys(saved8)) console[k] = (...args) => logs8.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
  const realFetch8 = globalThis.fetch;
  const bodies8 = [];
  let openai = []; // OpenAI request bodies (as the Lambda sends them)
  let replies = []; // queue of reply texts / errors for the mocked OpenAI
  let ipSeq = 0;
  let fixedIp = null;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('https://api.openai.com/')) {
      openai.push(JSON.parse(init.body));
      const next = replies.shift();
      if (next instanceof Error) return new Response(JSON.stringify({ error: { code: 'server_error' } }), { status: 500 });
      return new Response(JSON.stringify({ choices: [{ message: { content: next ?? 'ok' } }] }), { status: 200 });
    }
    // Browser -> CloudFront -> Lambda, in-process.
    bodies8.push(init.body);
    const res = await lambda.handler({
      requestContext: { http: { method: 'POST', sourceIp: fixedIp || '203.0.113.' + (++ipSeq % 250) } },
      headers: { origin: 'https://austinbuhltech.com', ...init.headers },
      body: init.body
    });
    return new Response(res.body, { status: res.statusCode, headers: res.headers });
  };
  process.env.ALLOWED_ORIGINS = 'https://austinbuhltech.com';
  const transcriptOf = (b) => b.messages[1].content;
  const seq = ['rex', 'bob', 'han'];
  try {
    lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET', store: rdd.createMemoryCounterStore() });

    // 8a. Reproduce the old failure shape: 3 rounds + a 1,531-char prompt, sent the pre-fix way
    // (last 14 messages, 1,500 chars each). Rex fit under 12,000 bytes; Bob did not.
    {
      const legacy = (msgs) => JSON.stringify({ kind: 'rdd_turn', context: { agent: 'bob', clean: false, mode: 'debate', sequence: seq, messages: msgs.slice(-14).map((m) => ({ role: m.role, content: m.content.slice(0, 1500) })) } });
      const cur = fx.debateRound(4, { userChars: 1531 });
      const rexBody = legacy([...fx.debateThread(3), cur[0]]);
      const bobBody = legacy([...fx.debateThread(3), cur[0], cur[1]]);
      const rb = Buffer.byteLength(rexBody), bb = Buffer.byteLength(bobBody);
      check('repro: pre-fix Rex request fit under the old 12,000-byte cap, Bob\'s did not', rb <= 12000 && bb > 12000, rb + ' / ' + bb);
      const r413 = await lambda.handler({ requestContext: { http: { method: 'POST', sourceIp: '198.51.100.9' } }, headers: { origin: 'https://austinbuhltech.com' }, body: bobBody });
      check('repro: that exact pre-fix Bob payload is now accepted (rdd_turn cap is 64 KiB, not 12 KB)', r413.statusCode === 200, r413.statusCode + ' ' + r413.body);
    }

    // 8b. Extended 10-round debate, ~1,600-char prompts, full Rex -> Bob -> Han each round, through the real client.
    let thread = [];
    let maxBytes = 0;
    let all200 = true;
    let bobSawRex = true;
    let hanSawBoth = true;
    let digestOk = true;
    let digestDetail = '';
    for (let r = 1; r <= 10; r += 1) {
      const msgs = fx.debateRound(r, { userChars: 1600 });
      thread = [...thread, { id: 'u' + r, role: 'user', content: msgs[0].content, ts: r }];
      const res = await round.runRddRound({
        thread,
        agents: seq,
        makeMessage: (agent, content) => ({ id: agent + r, role: agent, content, ts: r }),
        requestTurn: async (agent, t) => {
          replies.push(msgs[1 + seq.indexOf(agent)].content);
          openai = [];
          const b = ctxMod.buildCompactRddContext({ agent, clean: false, mode: 'debate', sequence: seq, messages: t });
          maxBytes = Math.max(maxBytes, b.stats.bytes);
          const reply = await api.requestRddTurn({ agent, clean: false, mode: 'debate', sequence: seq, messages: t }, new AbortController().signal);
          const tx = transcriptOf(openai[0]);
          if (agent === 'bob' && !tx.includes(msgs[1].content)) bobSawRex = false;
          if (agent === 'han' && !(tx.includes(msgs[1].content) && tx.includes(msgs[2].content) && tx.includes(msgs[0].content))) hanSawBoth = false;
          if (r >= 6 && agent === 'han') {
            // Facts from rounds 1-4 must reach Han whether they are still verbatim or already digested.
            const need = ['PITCH-R1', 'budget of $0', '6 weeks', 'zero paying customers', /R1: Verdict: Needs work/, /Verdict:(\*\*)? Don't build it/, 'Recent messages (verbatim)'];
            const missing = need.filter((n) => (typeof n === 'string' ? !tx.includes(n) : !n.test(tx))).map(String);
            if (missing.length) { digestOk = false; digestDetail = 'R' + r + ' missing ' + missing.join(', '); }
          }
          return reply.text;
        }
      });
      if (res.failure) { all200 = false; digestDetail += ' failure ' + res.failure.agent + ': ' + (res.failure.error && res.failure.error.message); break; }
      thread = res.thread;
    }
    check('10-round debate with 1,600-char prompts: every Rex/Bob/Han turn succeeds (no "Payload too large")', all200 && thread.length === 40, digestDetail + ' len ' + thread.length);
    check('every request stays under the 24,000-byte client budget', maxBytes > 12000 && maxBytes <= L.maxRequestBytes, String(maxBytes));
    check('no request body ever exceeded the budget on the wire', bodies8.every((b) => Buffer.byteLength(b) <= L.maxRequestBytes), String(Math.max(...bodies8.map((b) => Buffer.byteLength(b)))));
    check('Bob always receives Rex\'s current reply verbatim', bobSawRex);
    check('Han always receives the prompt + Rex + Bob verbatim', hanSawBoth);
    check('compacted digest keeps the original pitch, constraints (budget/timeline/traction) and Han\'s verdicts', digestOk, digestDetail);
    const final = ctxMod.buildCompactRddContext({ agent: 'han', clean: false, mode: 'debate', sequence: seq, messages: thread });
    check('long thread: older rounds are compacted into a digest, not dropped', final.context.digest && final.context.digest.omittedMessages + final.context.messages.length === thread.length, JSON.stringify(final.stats));
    check('verbatim window is whole rounds (starts at a user message)', final.context.messages[0].role === 'user');
    check('token estimate for a long-debate turn stays modest (< 8K)', final.stats.estimatedTokens < 8000, String(final.stats.estimatedTokens));

    // 8c. Worst case: max-length prompt + two 4,000-char replies of 3-byte chars + long history -> still sendable and accepted.
    {
      const wide = '—'.repeat(4000);
      const t = [...fx.debateThread(8), { role: 'user', content: '✓'.repeat(2000) }, { role: 'rex', content: wide }, { role: 'bob', content: wide }];
      const b = ctxMod.buildCompactRddContext({ agent: 'han', clean: false, mode: 'debate', sequence: seq, messages: t });
      check('worst-case round stays under the 64 KiB hard cap and keeps Rex + Bob verbatim', b.stats.bytes <= L.hardMaxRequestBytes && b.context.messages.slice(-2).every((m) => m.content === wide), String(b.stats.bytes));
      check('client hard cap equals the Lambda rdd_turn cap', L.hardMaxRequestBytes === rdd.RDD_MAX_BODY_BYTES);
      replies.push('Ruling.');
      openai = [];
      const rep = await api.requestRddTurn({ agent: 'han', clean: false, mode: 'debate', sequence: seq, messages: t }, new AbortController().signal);
      check('worst-case round accepted by the Lambda; Han sees both 4,000-char replies', rep.text === 'Ruling.' && transcriptOf(openai[0]).split(wide).length === 3);
    }

    // 8d. Server structured limits: current round always survives; omitted history is named, not silent.
    {
      const flood = [...Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? 'bob' : 'user', content: 'old' + i + ' ' + 'q'.repeat(1990) })), { role: 'user', content: 'LATEST' }, { role: 'rex', content: 'R'.repeat(4000) }, { role: 'bob', content: 'B'.repeat(4000) }];
      const sv = rdd.sanitizeRddContext({ agent: 'han', mode: 'debate', messages: flood });
      const tail3 = sv.value.messages.slice(-3).map((m) => m.content);
      check('server keeps the whole current round verbatim under a history flood', tail3[0] === 'LATEST' && tail3[1] === 'R'.repeat(4000) && tail3[2] === 'B'.repeat(4000));
      check('server counts omitted history', sv.value.omitted > 0 && sv.value.messages.length <= rdd.RDD_LIMITS.maxHistoryMessages, String(sv.value.omitted));
      check('server tells the model history was omitted (never silent)', /earlier transcript messages were not included verbatim/.test(rdd.buildRddMessages(sv.value)[1].content));
      const dg = rdd.sanitizeRddDigest({ pitches: Array.from({ length: 50 }, (_, i) => 'p' + i + ' ' + 'x'.repeat(900)), verdicts: ['Verdict: Sound', 42, null], constraints: 'nope', omittedMessages: 1e9 });
      const dsize = ['pitches', 'constraints', 'verdicts', 'positions'].reduce((t, f) => t + dg[f].reduce((s, x) => s + x.length, 0), 0);
      check('digest sanitized: bounded total, per item, non-strings dropped, counts clamped', dsize <= rdd.RDD_LIMITS.maxDigestChars && dg.pitches.every((p) => p.length <= 401) && dg.verdicts.length === 1 && dg.constraints.length === 0 && dg.omittedMessages === 10000 && dg.truncatedItems > 0, dsize + ' ' + dg.truncatedItems);
      check('digest absent -> null', rdd.sanitizeRddDigest(undefined) === null && rdd.sanitizeRddDigest([]) === null);
    }

    // 8e. Body caps: rdd > 64 KiB -> clear 413; legacy 12 KB cap byte-for-byte unchanged.
    {
      const huge = JSON.stringify({ kind: 'rdd_turn', context: { agent: 'rex', messages: [{ role: 'user', content: 'x'.repeat(70000) }] } });
      const r1 = await lambda.handler({ requestContext: { http: { method: 'POST', sourceIp: '198.51.100.3' } }, headers: { origin: 'https://austinbuhltech.com' }, body: huge });
      const o1 = JSON.parse(r1.body);
      check('rdd over 64 KiB -> 413 with a clear message (not a bare "Payload too large")', r1.statusCode === 413 && o1.code === 'rdd_payload_too_large' && /too long to send/.test(o1.error));
      const legacyBig = JSON.stringify({ kind: 'host_line', context: { pad: 'y'.repeat(13000) } });
      const r2 = await lambda.handler({ requestContext: { http: { method: 'POST', sourceIp: '198.51.100.4' } }, headers: { origin: 'https://austinbuhltech.com' }, body: legacyBig });
      check('legacy kind over 12 KB still 413 {"error":"Payload too large"}', r2.statusCode === 413 && r2.body === JSON.stringify({ error: 'Payload too large' }));
      const r3 = await lambda.handler({ requestContext: { http: { method: 'POST', sourceIp: '198.51.100.5' } }, headers: { origin: 'https://austinbuhltech.com' }, body: '{' + 'z'.repeat(13000) });
      check('invalid JSON over 12 KB still 413 (not 400)', r3.statusCode === 413);
      const r4 = await lambda.handler({ requestContext: { http: { method: 'POST', sourceIp: '198.51.100.6' } }, headers: { origin: 'https://austinbuhltech.com' }, body: JSON.stringify({ kind: 'eer_daily_inbox', context: { pad: 'w'.repeat(70000) } }) });
      check('legacy kind over 64 KiB still 413 {"error":"Payload too large"}', r4.statusCode === 413 && r4.body === JSON.stringify({ error: 'Payload too large' }));
      check('client maps 413 to a clear message', /too long to send/.test(api.rddErrorMessage(413, { error: 'Payload too large' })));
    }

    // 8f. Partial-debate recovery: Bob fails once -> Rex kept; resume runs only Bob -> Han.
    {
      const msgs = fx.debateRound(11, { userChars: 1600 });
      const base = [...thread, { id: 'u11', role: 'user', content: msgs[0].content, ts: 11 }];
      const calls = [];
      let bobAttempts = 0;
      const turn = async (agent, t) => {
        calls.push(agent);
        if (agent === 'bob') bobAttempts += 1;
        replies.push(agent === 'bob' && bobAttempts === 1 ? new Error('upstream down') : msgs[1 + seq.indexOf(agent)].content);
        openai = [];
        const r = await api.requestRddTurn({ agent, clean: false, mode: 'debate', sequence: seq, messages: t }, new AbortController().signal);
        return r.text;
      };
      const mk = (agent, content) => ({ id: agent + '-x', role: agent, content, ts: 1 });
      const first = await round.runRddRound({ thread: base, agents: seq, requestTurn: turn, makeMessage: mk });
      check('partial failure: Rex\'s reply kept in the thread', first.thread.length === base.length + 1 && first.thread.at(-1).role === 'rex' && first.thread.at(-1).content === msgs[1].content);
      check('partial failure: remaining queue is Bob -> Han', first.failure && first.failure.agent === 'bob' && first.failure.remaining.join(',') === 'bob,han' && !first.failure.stopped);
      const banner = round.describeRddFailure(first.failure, { completed: ['rex'] });
      check('partial failure: clear banner + "Retry from Bob"', /^Bob couldn’t answer: /.test(banner) && /Rex’s reply is saved/.test(banner) && round.resumeLabel(first.failure) === 'Retry from Bob', banner);
      calls.length = 0;
      let bobTx = '';
      const second = await round.runRddRound({
        thread: first.thread,
        agents: first.failure.remaining,
        makeMessage: mk,
        requestTurn: async (agent, t) => {
          const out = await turn(agent, t);
          if (agent === 'bob') bobTx = transcriptOf(openai[0]);
          return out;
        }
      });
      check('resume: only Bob and Han are requested (Rex not re-run or re-billed)', calls.join(',') === 'bob,han' && !second.failure, calls.join(','));
      check('resume: Bob still sees Rex\'s reply verbatim', bobTx.includes(msgs[1].content));
      check('resume: thread ends Rex, Bob, Han exactly once', second.thread.slice(-3).map((m) => m.role).join(',') === 'rex,bob,han' && second.thread.length === base.length + 3);
      const stoppedRes = await round.runRddRound({ thread: base, agents: ['han'], requestTurn: turn, makeMessage: mk, isStopped: () => true });
      check('stopped round offers "Continue from Han"', stoppedRes.failure.stopped && round.resumeLabel(stoppedRes.failure) === 'Continue from Han');
      const t429 = round.describeRddFailure({ agent: 'han', remaining: ['han'], stopped: false, error: new api.RddApiError(api.rddErrorMessage(429, { code: 'rdd_ip_limit', error: 'You have hit the hourly limit. Give the panel a breather and try again later.' }), 429, 'rdd_ip_limit') }, { completed: ['rex', 'bob'] });
      check('429 mid-debate: names Han, the hourly limit, and that Rex/Bob are saved', /^Han couldn’t answer: You have hit the hourly limit/.test(t429) && /Rex and Bob’s replies are saved/.test(t429), t429);
    }

    // 8g. Owner rate-limit override.
    {
      process.env.RDD_PER_IP_HOURLY_LIMIT = '1';
      const db = fakeDynamo();
      db.items.set('global#' + new Date().toISOString().slice(0, 10), 600); // daily ceiling already hit
      lambda.__setRddTestHooks({ apiKey: 'sk-test-SECRET', store: db.store });
      fixedIp = '198.51.100.77';
      const call = (headers = {}, origin = 'https://austinbuhltech.com') =>
        lambda.handler({ requestContext: { http: { method: 'POST', sourceIp: fixedIp } }, headers: { origin, ...headers }, body: JSON.stringify({ kind: 'rdd_turn', context: { agent: 'rex', messages: [{ role: 'user', content: 'hi' }] } }) });
      const outs = [];
      process.env.RDD_OWNER_BYPASS_TOKEN = OWNER;
      let res = await call();
      check('owner: no header -> normal 429 (daily ceiling)', res.statusCode === 429, res.body);
      res = await call({ 'x-rdd-owner-key': OWNER + 'x' });
      outs.push(res.body);
      check('owner: wrong key -> still 429', res.statusCode === 429);
      res = await call({ 'x-rdd-owner-key': OWNER.slice(0, -1) });
      check('owner: truncated key -> still 429', res.statusCode === 429);
      const codes = [];
      for (let i = 0; i < 4; i += 1) {
        replies.push('owner ok');
        res = await call({ 'X-RDD-Owner-Key': OWNER });
        outs.push(res.body);
        codes.push(res.statusCode + (JSON.parse(res.body).owner === true ? 'o' : ''));
      }
      check('owner: valid key bypasses per-IP + daily 429s (4 in a row)', codes.join(',') === '200o,200o,200o,200o', codes.join(','));
      res = await call({ 'x-rdd-owner-key': OWNER }, 'https://evil.example');
      check('owner: Origin check still enforced', res.statusCode === 403);
      const hugeOwner = await lambda.handler({ requestContext: { http: { method: 'POST', sourceIp: fixedIp } }, headers: { origin: 'https://austinbuhltech.com', 'x-rdd-owner-key': OWNER }, body: JSON.stringify({ kind: 'rdd_turn', context: { agent: 'rex', messages: [{ role: 'user', content: 'x'.repeat(70000) }] } }) });
      check('owner: body-size cap still enforced', hugeOwner.statusCode === 413);
      const badInput = await lambda.handler({ requestContext: { http: { method: 'POST', sourceIp: fixedIp } }, headers: { origin: 'https://austinbuhltech.com', 'x-rdd-owner-key': OWNER }, body: JSON.stringify({ kind: 'rdd_turn', context: { agent: 'grok', messages: [{ role: 'user', content: 'hi' }] } }) });
      check('owner: input validation still enforced', badInput.statusCode === 400);
      process.env.ORIGIN_VERIFY_SECRET = VERIFY;
      res = await call({ 'x-rdd-owner-key': OWNER });
      check('owner: CloudFront origin-verify gate still enforced', res.statusCode === 403);
      delete process.env.ORIGIN_VERIFY_SECRET;
      // client path: header sent by requestRddTurn, owner flag surfaced
      replies.push('client owner ok');
      const viaClient = await api.requestRddTurn({ agent: 'bob', clean: false, mode: 'single', sequence: ['bob'], messages: [{ role: 'user', content: 'hi' }] }, new AbortController().signal, { ownerKey: OWNER });
      check('owner: browser client sends x-rdd-owner-key and sees owner:true', viaClient.owner === true && viaClient.text === 'client owner ok');
      // fail closed
      process.env.RDD_OWNER_BYPASS_TOKEN = '';
      res = await call({ 'x-rdd-owner-key': '' });
      const r2 = await call({ 'x-rdd-owner-key': 'anything-at-all-anything-at-all-anything' });
      check('owner: empty server token ignores any header (429)', res.statusCode === 429 && r2.statusCode === 429);
      delete process.env.RDD_OWNER_BYPASS_TOKEN;
      res = await call({ 'x-rdd-owner-key': OWNER });
      check('owner: unset server token ignores the header (429)', res.statusCode === 429);
      process.env.RDD_OWNER_BYPASS_TOKEN = 'short_token_123';
      res = await call({ 'x-rdd-owner-key': 'short_token_123' });
      check('owner: weak (<32 char) server token never bypasses', res.statusCode === 429);
      delete process.env.RDD_OWNER_BYPASS_TOKEN;
      check('owner: hasValidOwnerKey unit (empty/unset/short/wrong/right)', !rdd.hasValidOwnerKey({ headers: { 'x-rdd-owner-key': '' } }, '') && !rdd.hasValidOwnerKey({ headers: { 'x-rdd-owner-key': OWNER } }, undefined) && !rdd.hasValidOwnerKey({ headers: {} }, OWNER) && !rdd.hasValidOwnerKey({ headers: { 'x-rdd-owner-key': OWNER.toLowerCase() } }, OWNER) && rdd.hasValidOwnerKey({ headers: { 'x-rdd-owner-key': OWNER } }, OWNER));
      check('owner: token never appears in any response body', outs.every((b) => !b.includes(OWNER) && !b.includes(OWNER.slice(6))));
      check('owner: bypass logged only as safe metadata', logs8.some((l) => l.includes('rdd_owner_bypass') && l.includes('"ownerBypass":"true"')) && logs8.some((l) => l.includes('rdd_owner_key_rejected')));
      fixedIp = null;
      delete process.env.RDD_PER_IP_HOURLY_LIMIT;
    }
  } finally {
    globalThis.fetch = realFetch8;
    Object.assign(console, saved8);
    lambda.__setRddTestHooks(null);
    delete process.env.ALLOWED_ORIGINS;
    delete process.env.RDD_OWNER_BYPASS_TOKEN;
  }
  const all8 = logs8.join('\n');
  check('owner token never appears in logs', !all8.includes(OWNER) && !all8.includes(OWNER.slice(6)));
  check('long-debate prompts/replies never appear in logs', !all8.includes('PITCH-R1') && !all8.includes('REX-R') && !all8.includes('owner ok'));

  // Static: rebrand strings, CORS, CloudFormation, deploy wiring, UI.
  const idx8 = readFileSync(join(lambdaDir, 'index.mjs'), 'utf8');
  check('Lambda strings say Roast-Driven Development (no "Rex has hit" / "Rex is temporarily unavailable")', !/Rex has hit today|Rex is temporarily unavailable/.test(idx8) && /Roast-Driven Development has hit today/.test(idx8) && /Roast-Driven Development is temporarily unavailable/.test(idx8));
  const cfn8 = readFileSync(join(root, 'infra/cloudformation/hos-narrative-api.yaml'), 'utf8');
  check('CFN: RddOwnerBypassToken is NoEcho, default empty, strict pattern, wired to RDD_OWNER_BYPASS_TOKEN', /RddOwnerBypassToken:\s*\n\s*Type: String\s*\n\s*Default: ""\s*\n\s*NoEcho: true\s*\n\s*AllowedPattern: "\^\$\|\^\[A-Za-z0-9_-\]\{32,128\}\$"/.test(cfn8) && /RDD_OWNER_BYPASS_TOKEN: !Ref RddOwnerBypassToken/.test(cfn8));
  check('CFN: Function URL CORS allows x-rdd-owner-key', /AllowHeaders:\s*\n\s*- content-type\s*\n\s*- x-rdd-owner-key/.test(cfn8));
  const dep8 = readFileSync(join(root, 'scripts/deploy-hos-narrative-api.sh'), 'utf8');
  check('deploy script passes RddOwnerBypassToken only when set, never echoes it', /RddOwnerBypassToken=\$HOS_RDD_OWNER_BYPASS_TOKEN/.test(dep8) && !/echo[^\n]*\$HOS_RDD_OWNER_BYPASS_TOKEN/.test(dep8) && /--parameter-overrides "\$\{PARAMS\[@\]\}"/.test(dep8));
  const chat8 = readFileSync(join(root, 'src/components/rdd/rdd-chat.tsx'), 'utf8');
  check('UI: owner access is a masked, clearable control with an active pill', /data-testid="rdd-owner-access"/.test(chat8) && /type="password"/.test(chat8) && /Remove owner key/.test(chat8) && /Owner override active/.test(chat8));
  check('UI: partial-round resume banner', /data-testid="rdd-resume"/.test(chat8) && /resumeRound/.test(chat8));
  const store8 = readFileSync(join(root, 'src/lib/rdd/storage.ts'), 'utf8');
  check('owner key stored under its own localStorage key, untouched by Clear history', /OWNER_KEY_STORAGE = "rdd:v1:owner-key"/.test(store8) && !/removeItem\(OWNER_KEY_STORAGE\)[\s\S]*?clearAllConversations/.test(store8.split('export function clearAllConversations')[1] || ''));
}

if (failures.length) {
  console.error('RDD smoke FAILED (' + failures.length + ' of ' + (passed + failures.length) + '):');
  for (const f of failures) console.error('  ✗ ' + f);
  process.exit(1);
}
console.log('RDD smoke OK (' + passed + ' checks)');
