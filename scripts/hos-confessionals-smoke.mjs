/**
 * Headless confessionals checks for House of Strategy.
 * Run: node scripts/hos-confessionals-smoke.mjs
 */
import {
  CONFESSIONAL_EVENT_LABELS,
  buildConfessionalEntry,
  buildConfessionalIntelSection,
  buildReplacementConfessionalExtras,
  countConfessionalsThisWeek,
  getConfessionalFeedBanner,
  pickConfessionalLine,
  recordConfessional
} from '../work/hos/modules/confessionals.js';
import { PERSONALITY_TYPES, coerceNarrativeText } from '../work/hos/modules/utils.js';

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
}

const player = {
  id: 'p1',
  name: 'Riley',
  isPlayer: true,
  personality: { name: 'Player', strategy: 'custom' }
};

const strategist = {
  id: 'a1',
  name: 'Jordan',
  isPlayer: false,
  personality: { name: 'Strategist', strategy: 'manipulate' }
};

const campaignLine = pickConfessionalLine(player, 'campaign', { target: 'Alex' });
if (!campaignLine) fail('player campaign line missing');

const betrayedLine = pickConfessionalLine(strategist, 'betrayed_by', { betrayer: 'Sam' });
if (!betrayedLine || !betrayedLine.includes('Sam')) {
  fail(`betrayed_by line: ${betrayedLine}`);
}

const layLow = pickConfessionalLine(player, 'lay_low');
if (!layLow) fail('lay_low player line missing');

const vetoSpared = pickConfessionalLine(player, 'veto_spared', { saver: 'Casey' });
if (!vetoSpared) fail('veto_spared line missing');

const state = {
  week: 2,
  day: 3,
  confessionalLog: [],
  getPlayer() {
    return player;
  },
  getActiveContestants() {
    return [player, strategist];
  },
  getContestant(id) {
    return id === 'p1' ? player : strategist;
  },
  vetoSavedNomineeId: 'a1'
};

recordConfessional(state, player, campaignLine, 'campaign', 'local');
recordConfessional(state, strategist, betrayedLine, 'betrayed_by', 'local');
recordConfessional(state, player, vetoSpared, 'veto_spared', 'api');

if (countConfessionalsThisWeek(state) !== 3) {
  fail(`week count expected 3 got ${countConfessionalsThisWeek(state)}`);
}

const banner = getConfessionalFeedBanner(state);
if (!banner.includes('3 this week') || !banner.includes('Saved by veto')) {
  fail(`banner: ${banner}`);
}

const intel = buildConfessionalIntelSection(state);
if (!intel?.items?.length) fail('intel section empty');
const weekItem = intel.items.find((i) => i.key === 'conf-week-count');
if (!weekItem?.detail?.includes('2 HGs')) {
  fail(`intel week detail: ${weekItem?.detail}`);
}
if (!intel.items.some((i) => i.detail?.includes('narrated'))) {
  fail('intel missing narrated tag for api line');
}

const extras = buildReplacementConfessionalExtras(state, strategist);
if (extras.length < 1 || extras[0].eventKey !== 'replacement_nom') {
  fail(`replacement extras: ${JSON.stringify(extras)}`);
}

const jsonLine = '{"feed":"I am here for loyalty."}';
if (coerceNarrativeText(jsonLine) !== 'I am here for loyalty.') {
  fail(`coerce json: ${coerceNarrativeText(jsonLine)}`);
}
recordConfessional(state, player, jsonLine, 'premiere', 'api');
const jsonBanner = getConfessionalFeedBanner(state);
if (jsonBanner.includes('{') || !jsonBanner.includes('loyalty')) {
  fail(`json banner: ${jsonBanner}`);
}

const quoteObject = { quote: 'I have the keys — every nom has to serve my game.' };
const quoteEntry = buildConfessionalEntry(player, quoteObject, 'hoh_win');
if (!quoteEntry?.text?.includes('I have the keys') || quoteEntry.text.includes('[object Object]')) {
  fail(`quote object entry: ${quoteEntry?.text}`);
}
const nestedContext = { text: { speakerName: 'You', event: 'hoh_win', speakerStrategy: 'custom' } };
if (coerceNarrativeText(nestedContext) !== '') {
  fail(`context object should not become a quote: ${coerceNarrativeText(nestedContext)}`);
}
const beforeJunk = state.confessionalLog.length;
recordConfessional(state, player, nestedContext, 'hoh_win', 'api');
if (state.confessionalLog.length !== beforeJunk) {
  fail('unusable confessional object was stored');
}
if (state.confessionalLog.some((row) => String(row.line).includes('[object Object]'))) {
  fail('log contains [object Object]');
}

const objectCtx = {
  partner: { name: 'Alex' },
  target: { name: 'Sam' },
  betrayer: { name: 'Casey' },
  a: { name: 'Riley' },
  b: { name: 'Jordan' },
  other: { name: 'Morgan' },
  hoh: { name: 'Quinn' },
  saved: { name: 'Avery' },
  saver: { name: 'Blake' },
  dealType: 'loyalty'
};
const events = Object.keys(CONFESSIONAL_EVENT_LABELS);
const speakers = [
  player,
  ...PERSONALITY_TYPES.map((persona) => ({
    id: persona.id,
    name: persona.name,
    isPlayer: false,
    personality: { name: persona.name, strategy: persona.strategy }
  }))
];
for (const speaker of speakers) {
  for (const eventKey of events) {
    const line = pickConfessionalLine(speaker, eventKey, objectCtx);
    if (typeof line !== 'string' || !line.trim()) {
      fail(`missing line for ${speaker.name} / ${eventKey}`);
    }
    if (line.includes('[object Object]') || line.includes('undefined')) {
      fail(`bad line for ${speaker.name} / ${eventKey}: ${line}`);
    }
    const entry = buildConfessionalEntry(speaker, line, eventKey);
    if (!entry?.text?.includes(line) || entry.text.includes('[object Object]')) {
      fail(`feed entry for ${speaker.name} / ${eventKey}: ${entry?.text}`);
    }
  }
}

const hohLine = pickConfessionalLine(player, 'hoh_win');
const hohEntry = buildConfessionalEntry(player, hohLine, 'hoh_win');
if (!hohEntry.text.startsWith('Confessional — <strong>Riley</strong>:') || hohEntry.text.includes('[object Object]')) {
  fail(`hoh player feed: ${hohEntry.text}`);
}

console.log('OK: hos confessionals smoke');
