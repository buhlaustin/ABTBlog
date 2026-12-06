/**
 * Smoke: coerceNarrativeText + house intel rail.
 * Run: node scripts/hos-narrative-text-smoke.mjs
 */
import { coerceNarrativeText } from '../work/hos/modules/utils.js';
import { buildHouseIntelRail } from '../work/hos/modules/houseIntelRail.js';

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
}

const fromJson = coerceNarrativeText('{"feed":"Skyler here — loyalty play."}');
if (fromJson !== 'Skyler here — loyalty play.') {
  fail(`json feed: ${fromJson}`);
}

const fromObj = coerceNarrativeText({ text: 'Plain line.' });
if (fromObj !== 'Plain line.') fail(`object text: ${fromObj}`);

const fromQuote = coerceNarrativeText('{"quote":"I won the trivia and the house knows it."}');
if (fromQuote !== 'I won the trivia and the house knows it.') {
  fail(`quote json: ${fromQuote}`);
}

const fromNested = coerceNarrativeText({
  text: { speakerName: 'You', event: 'hoh_win' }
});
if (fromNested !== '') fail(`nested context became: ${fromNested}`);

if (coerceNarrativeText('[object Object]') !== '') {
  fail('literal [object Object] should be discarded');
}

const state = {
  week: 1,
  weekdayIndex: 0,
  phase: 'competition',
  gameOver: false,
  houseEventComplete: false,
  getPhaseDisplayLabel: () => 'Head of Household — live',
  isScheduledHouseEventDay: () => true,
  getActiveContestants: () => [],
  getPlayer: () => ({ evicted: false }),
  confessionalLog: [],
  doubleEvictionWeekActive: false
};

const rail = buildHouseIntelRail(state, () => []);
if (!rail.primary) fail('expected primary intel line');
if (rail.more.length > 12) fail(`too many intel lines: ${rail.more.length}`);

console.log('hos-narrative-text-smoke: ok');