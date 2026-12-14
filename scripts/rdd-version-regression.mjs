/**
 * RDD version regression (offline, deterministic). Checks that:
 *  - v2 (rdd.mjs, rdd-debate.mjs, rdd-debate.d.mts) and the frozen v1 prompts are byte-identical to origin/main,
 *  - the production default is v3, and v1 / v2 stay selectable by context.promptVersion,
 *  - v3 default messages equal the implementation that was reviewed before versioning,
 *  - v2 messages equal main's messages.
 * Run: node scripts/rdd-version-regression.mjs
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const L = 'infra/lambda/hos-narrative/';
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => { if (ok) pass += 1; else fail += 1; console.log((ok ? '  ok  ' : '  FAIL') + ' ' + name + (detail ? '  [' + detail + ']' : '')); };

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
let base = null;
for (const ref of ['origin/main', 'main']) { try { git('rev-parse', '--verify', ref); base = ref; break; } catch { /* next */ } }
console.log('RDD version regression (base: ' + (base || 'none') + ')');
for (const f of ['rdd.mjs', 'rdd-debate.mjs', 'rdd-debate.d.mts', 'rdd-prompts-v1.mjs']) {
  if (!base) { console.log('  skip ' + f + ': no origin/main or main ref available'); continue; }
  let same = false;
  try { same = git('show', base + ':' + L + f) === readFileSync(join(root, L + f), 'utf8'); } catch { same = false; }
  check(f + ' is byte-identical to ' + base, same);
}


// Pinned SHA-256 of the origin/main files, so the byte-identity check also runs where git history is unavailable (shallow CI checkout).
const PINNED_SHA256 = {"rdd.mjs": "fa2840b98378fe5617af2815cb6e6de0abdb438b86a706ae279a4bf8bf7d3152", "rdd-debate.mjs": "bade321363c6212e67350c313c571aa3d49d50914448b2ddd9564d08020601c2", "rdd-debate.d.mts": "c483a198fe3b77b5ef368da8819601a2aad2a9143dd06e02fbe6d0a493fb269a", "rdd-prompts-v1.mjs": "cdabcfbc22e711b5d7ba164bf8d3f47bbfc878ab80f5ad20869b1da37f271816"};
const sha = (f) => createHash('sha256').update(readFileSync(join(root, L + f))).digest('hex');
for (const f of Object.keys(PINNED_SHA256)) check(f + ' matches the pinned origin/main SHA-256', sha(f) === PINNED_SHA256[f], sha(f).slice(0, 12));

const versions = await import(pathToFileURL(join(root, L, 'rdd-versions.mjs')).href);
const v2 = await import(pathToFileURL(join(root, L, 'rdd.mjs')).href);
const v3 = await import(pathToFileURL(join(root, L, 'rdd-prompts-v3.mjs')).href);
check("router default is v3", versions.RDD_DEFAULT_PROMPT_VERSION === 'v3');
check("router lists v1, v2, v3", versions.RDD_PROMPT_VERSIONS.join(',') === 'v1,v2,v3');

const msgs = [
  [{ role: 'user', content: 'lol you three are chaos' }],
  [{ role: 'user', content: 'Review this login code before I ship it. It is going to production tonight.' }],
  [{ role: 'user', content: "Should we give Han more personality? He keeps saying 'Sound, with fixes.'" }, { role: 'rex', content: '[MATERIAL O1] Nobody has shown where the catchphrase comes from.' }, { role: 'han', content: '**Verdict:** Needs work\n**Stop:** NEEDS_EXTERNAL_EVIDENCE' }, { role: 'user', content: 'This is supposed to be a roast, not a congressional hearing.' }]
];
const resolved = {};
for (const pv of [undefined, 'v1', 'v2', 'v3', 'zzz']) resolved[String(pv)] = versions.sanitizeRddContext({ agent: 'rex', mode: 'debate', sequence: ['rex', 'bob', 'han'], messages: msgs[0], ...(pv ? { promptVersion: pv } : {}) }).value.promptVersion;
check('no promptVersion -> v3', resolved.undefined === 'v3', resolved.undefined);
check("promptVersion 'v1' -> v1", resolved.v1 === 'v1');
check("promptVersion 'v2' -> v2", resolved.v2 === 'v2');
check("promptVersion 'v3' -> v3", resolved.v3 === 'v3');
check('unknown promptVersion -> default v3', resolved.zzz === 'v3');

let n = 0, badV2 = 0, badV3 = 0, differ = 0;
for (const messages of msgs) for (const agent of ['rex', 'bob', 'han']) for (const mode of ['debate', 'single']) for (const debateMode of ['roast', 'build', 'iterative']) for (const clean of [false, true]) {
  const baseReq = { agent, clean, mode, debateMode, sequence: mode === 'debate' ? (debateMode === 'build' ? ['bob', 'rex', 'bob', 'han'] : ['rex', 'bob', 'han']) : [agent], cycle: 0, messages };
  const dflt = versions.sanitizeRddContext(baseReq).value;
  const asV2 = versions.sanitizeRddContext({ ...baseReq, promptVersion: 'v2' }).value;
  const mainV2 = v2.sanitizeRddContext({ ...baseReq, promptVersion: 'v2' }).value;
  n += 1;
  const mDefault = JSON.stringify(versions.buildRddMessages(dflt));
  const mV3 = JSON.stringify(v3.buildRddMessages({ ...dflt }));
  if (mDefault !== mV3) badV3 += 1;
  if (JSON.stringify(versions.buildRddMessages(asV2)) !== JSON.stringify(v2.buildRddMessages(mainV2))) badV2 += 1;
  if (mDefault !== JSON.stringify(versions.buildRddMessages(asV2))) differ += 1;
}
check('default (v3) messages come from the v3 prompt file (' + n + ' combinations)', badV3 === 0, badV3 + ' differ');
check("promptVersion 'v2' messages equal the untouched v2 module (" + n + ' combinations)', badV2 === 0, badV2 + ' differ');
check('v3 and v2 messages actually differ somewhere (v3 is a distinct implementation)', differ > 0, differ + ' of ' + n + ' differ');
const v3Text = v3.buildRddSystemPrompt('han', { mode: 'debate' });
const v2Text = v2.buildRddSystemPrompt('han', { mode: 'debate' });
check('v3 prompt carries the intent-aware product text, v2 does not', v3Text.includes('The product you live in') && !v2Text.includes('The product you live in'));
check('deploy zip ships the v3 files', /rdd-versions\.mjs rdd-prompts-v3\.mjs rdd-debate-v3\.mjs/.test(readFileSync(join(root, 'scripts/deploy-hos-narrative-api.sh'), 'utf8')));

console.log(fail ? 'RDD version regression FAILED (' + fail + ' of ' + (pass + fail) + ')' : 'RDD version regression OK (' + pass + ' checks)');
process.exit(fail ? 1 : 0);
