/**
 * Reproduces the /rdd "Payload too large" failure deterministically (no network).
 *
 * For a long debate (N completed rounds + a 1,531-char prompt) it builds each Rex -> Bob -> Han request
 * exactly the way the browser does (src/lib/rdd/api.ts buildRddContext), prints its size, and sends it
 * through the real Lambda handler with OpenAI mocked.
 *   On main before the fix: after 3 rounds Rex's request is 11,659 bytes (200) and Bob's is 12,828
 *   bytes (413 "Payload too large", over the handler's 12,000-byte cap). Each turn re-sends the thread
 *   plus the previous agent's reply, so the round crosses the cap mid-debate.
 *   After the fix: every request is compacted to the 24,000-byte budget and returns 200.
 *
 * Run: npm ci --prefix infra/lambda/hos-narrative --omit=dev && node scripts/rdd-payload-repro.mjs
 */
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tsImport } from 'tsx/esm/api';
import { debateThread, debateRound } from './rdd-fixtures.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const lambda = await import(pathToFileURL(join(root, 'infra/lambda/hos-narrative/index.mjs')).href);
const rdd = await import(pathToFileURL(join(root, 'infra/lambda/hos-narrative/rdd.mjs')).href);
const api = await tsImport('../src/lib/rdd/api.ts', import.meta.url);

lambda.__setRddTestHooks({ apiKey: 'sk-test', store: rdd.createMemoryCounterStore() });
globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }), { status: 200 });

let failures = 0;
for (const rounds of [2, 3, 4, 5, 6, 8]) {
  const thread = debateThread(rounds);
  const cur = debateRound(rounds + 1, { userChars: 1531 });
  const rows = [];
  let t = [...thread, cur[0]];
  for (const [i, agent] of ['rex', 'bob', 'han'].entries()) {
    const ctx = api.buildRddContext({ agent, clean: false, mode: 'debate', sequence: ['rex', 'bob', 'han'], messages: t });
    const body = JSON.stringify({ kind: 'rdd_turn', context: ctx });
    const bytes = Buffer.byteLength(body, 'utf8');
    const res = await lambda.handler({ requestContext: { http: { method: 'POST', sourceIp: '192.0.2.' + rounds + i } }, headers: { origin: 'https://austinbuhltech.com' }, body });
    if (res.statusCode !== 200) failures += 1;
    const chars = ctx.messages.reduce((n, m) => n + m.content.length, 0);
    rows.push(agent + ': ' + ctx.messages.length + ' msgs, ' + chars + ' chars' + (ctx.digest ? ' + digest of ' + ctx.digest.omittedMessages + ' msgs' : '') + ', ' + bytes + ' bytes -> ' + res.statusCode + (res.statusCode !== 200 ? ' ' + res.body : ''));
    t = [...t, { role: agent, content: cur[i + 1].content }];
  }
  console.log('After ' + rounds + ' rounds + 1,531-char prompt:\n  ' + rows.join('\n  '));
}
process.exit(failures ? 1 : 0);
