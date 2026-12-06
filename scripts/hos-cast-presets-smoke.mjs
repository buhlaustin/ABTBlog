/**
 * Smoke: cast presets + twist defaults + large casts + all-stars mix.
 *
 * All-Stars veteran → player opinions are random, so this file installs a seeded
 * source (see setRandomSource) before it builds casts. Production never calls
 * that hook and keeps using Math.random.
 *
 * Pass an integer seed to check the tension window on another draw:
 *   node scripts/hos-cast-presets-smoke.mjs 7
 *   HOS_CAST_SEED=7 node scripts/hos-cast-presets-smoke.mjs
 */
import { GameState } from '../work/hos/modules/GameState.js';
import {
  getCastPreset,
  getCastPresetTwistDefaults,
  resolveJuryStartHouseCount,
  resolveDoubleEvictionHouseCount,
  buildCastPresetIntelSection,
  getHouseguestCastMarks,
  getCastPresetBanner,
  getCastPresetCheatRows,
  formatHouseguestDisplayName
} from '../work/hos/modules/castPresets.js';
import { CAST_PRESETS, setRandomSource, totalCastSize } from '../work/hos/modules/utils.js';

function fail(msg) {
  console.error('FAIL:', msg);
  process.exit(1);
}

/** Mulberry32. Returns a unit draw in [0, 1), same contract as Math.random. */
function mulberry32(seed) {
  let s = Number(seed) >>> 0;
  return function random() {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fixed stream for every cast in this file except the All-Stars tension draw.
 * Keeps checks like the Brains strategist count from depending on Math.random.
 */
const HOUSE_SEED = 20261206;

/**
 * Seed for the All-Stars cast. Default locks six veteran opinions (below).
 * Any other integer still has to land inside the designed window.
 */
const DEFAULT_TENSION_SEED = 20261206;

function readTensionSeed() {
  const raw = process.env.HOS_CAST_SEED ?? process.argv[2];
  if (raw == null || raw === '') return DEFAULT_TENSION_SEED;
  const seed = Number(raw);
  if (!Number.isInteger(seed)) fail(`tension seed must be an integer, got ${raw}`);
  return seed;
}

const tensionSeed = readTensionSeed();

/**
 * Normal difficulty, from initRelationships + applyAllStarsMix:
 *   opinion = startingTrust + randomInt(-15, 15) - randomInt(14, 26)
 *   startingTrust is 5, so every veteran opinion of the rookie is in [-36, 6].
 * The player's opinion of each veteran adds randomInt(-8, 4) instead, so [-18, 24].
 *
 * A warm first impression (up to +20) plus the smallest veteran penalty (-14) is +6.
 * Requiring every veteran to be at or below -4 rejects legal casts.
 */
const VET_OPINION_MIN = -36;
const VET_OPINION_MAX = 6;
const PLAYER_VIEW_MIN = -18;
const PLAYER_VIEW_MAX = 24;

/** Veteran opinions of the player, house order, tension seed 20261206. */
const GOLDEN_VET_OPINIONS = [-8, -7, -15, -2, -6, -10];

if (getCastPreset('duo').id !== 'standard') fail('legacy duo map');

const starsTwists = getCastPresetTwistDefaults('all_stars');
if (!starsTwists.battleBack || !starsTwists.mvpTwist) fail('all_stars twists');

const sprintTwists = getCastPresetTwistDefaults('jury_sprint');
if (sprintTwists.doubleEviction) fail('jury sprint DE off');

setRandomSource(mulberry32(HOUSE_SEED));

const brainsState = new GameState({
  playerName: 'Tester',
  castPreset: 'brains',
  difficulty: 'normal',
  aiCount: CAST_PRESETS.brains.aiCount,
  mvpTwistEnabled: true
});
const stratN = brainsState.contestants.filter((c) => c.personality?.id === 'strategist').length;
if (stratN < 5) fail(`brains strategists ${stratN}`);

const megaState = new GameState({
  playerName: 'Tester',
  castPreset: 'megacast',
  aiCount: CAST_PRESETS.megacast.aiCount
});
if (megaState.getActiveContestants().length !== 24) fail('megacast size');
if (resolveJuryStartHouseCount(megaState) !== 14) fail('megacast jury');
if (resolveDoubleEvictionHouseCount(megaState) !== 12) fail('megacast DE');
if (!getCastPresetBanner(megaState).includes('DE≤12')) fail('mega banner');

const superState = new GameState({
  playerName: 'Tester',
  castPreset: 'supersized',
  aiCount: CAST_PRESETS.supersized.aiCount
});
if (totalCastSize(CAST_PRESETS.supersized.aiCount) !== 20) fail('supersized total');

setRandomSource(mulberry32(tensionSeed));

const starsState = new GameState({
  playerName: 'You',
  castPreset: 'all_stars',
  aiCount: CAST_PRESETS.all_stars.aiCount,
  battleBackEnabled: true
});
const vets = starsState.contestants.filter((c) => c.isVeteran);
const rookies = starsState.contestants.filter((c) => c.isRookie);
if (vets.length !== 6) fail(`vets ${vets.length}`);
if (rookies.length !== 12) fail(`rookies ${rookies.length}`);
if (!starsState.getPlayer()?.isRookie) fail('player rookie');
if (!vets.every((c) => c.veteranSeason)) fail('vet seasons');
if (!getHouseguestCastMarks(vets[0]).some((m) => m.key === 'veteran')) fail('vet mark');
if (!formatHouseguestDisplayName(vets[0]).includes('(')) fail('vet display name');
const player = starsState.getPlayer();
const vetOpinions = vets.map((v) => v.getRelationship(player.id));
const playerViews = vets.map((v) => player.getRelationship(v.id));
vetOpinions.forEach((score, i) => {
  if (score < VET_OPINION_MIN || score > VET_OPINION_MAX) {
    fail(
      `vet rookie tension: ${vets[i].name} opinion ${score} outside [${VET_OPINION_MIN}, ${VET_OPINION_MAX}]`
    );
  }
});
playerViews.forEach((score, i) => {
  if (score < PLAYER_VIEW_MIN || score > PLAYER_VIEW_MAX) {
    fail(
      `vet rookie tension: player opinion of ${vets[i].name} is ${score}, outside [${PLAYER_VIEW_MIN}, ${PLAYER_VIEW_MAX}]`
    );
  }
});
if (tensionSeed === DEFAULT_TENSION_SEED) {
  if (vetOpinions.some((score, i) => score !== GOLDEN_VET_OPINIONS[i])) {
    fail(
      `vet rookie tension: seed ${tensionSeed} opinions ${vetOpinions.join(',')} expected ${GOLDEN_VET_OPINIONS.join(',')}`
    );
  }
}
setRandomSource(null);

if (!getCastPresetCheatRows('all_stars').some((r) => r.label === 'All-Stars mix')) fail('cheat');

const sprintState = new GameState({
  playerName: 'Tester',
  castPreset: 'jury_sprint',
  aiCount: CAST_PRESETS.jury_sprint.aiCount
});
if (resolveJuryStartHouseCount(sprintState) !== 8) fail('jury sprint threshold');

const intel = buildCastPresetIntelSection(starsState);
if (!intel.items.some((i) => i.key === 'cast-vets')) fail('intel vets');
if (!intel.items.some((i) => i.key === 'cast-vet-roll')) fail('intel vet roll');

console.log(`OK: hos cast presets smoke (tension seed ${tensionSeed})`);
