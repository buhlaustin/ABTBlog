import { getTwistRulesBanner } from './SeasonTwists.js';
import { getCastPresetBanner } from './castPresets.js';
import { getHostScheduleBanner } from './hostPhaseBeats.js';
import { getConfessionalFeedBanner } from './confessionals.js';
import { getWeekRecapBanner } from './weekEndRecap.js';
import { getScheduleRepairBanner } from './scheduleRepair.js';
import { getThreatNominationAlert } from './threatBands.js';
import { getLayLowBanner } from './layLowFeedback.js';
import { getPawnShieldWatchBanner } from './floaterShields.js';
import {
  getBackdoorPlanBanner,
  getThrowCompBanner
} from './strategicVerbs.js';
import { buildVetoBlockBanner } from './vetoCeremonySummary.js';
import { getHohWatchBanner } from './hohNomPersonas.js';

/**
 * Compact house intel: one primary line + optional detail list (replaces mega twist banner).
 * @param {import('./GameState.js').GameState} state
 * @param {(hoh: object, limit: number) => unknown} previewLeans
 */
export function buildHouseIntelRail(state, previewLeans) {
  /** @type {string[]} */
  const pool = [];

  const twist = getTwistRulesBanner(state);
  if (twist) pool.push(twist);
  const castBanner = getCastPresetBanner(state);
  if (castBanner) pool.push(castBanner);

  const threatAlert = getThreatNominationAlert(state, previewLeans);
  const vetoBlockBanner = buildVetoBlockBanner(state);
  const backdoorBanner = getBackdoorPlanBanner(state);
  const scheduleRepairBanner = getScheduleRepairBanner(state);
  const hostScheduleBanner = getHostScheduleBanner(state);
  const hohWatch = getHohWatchBanner(state, previewLeans);
  const pawnWatch = getPawnShieldWatchBanner(state, previewLeans);
  const throwBanner = getThrowCompBanner(state);
  const layLowBanner = getLayLowBanner(state);
  const confessionalBanner = getConfessionalFeedBanner(state);
  const weekRecapBanner = getWeekRecapBanner(state);

  const urgent = [threatAlert, vetoBlockBanner, backdoorBanner, scheduleRepairBanner].filter(Boolean);
  const situational = [
    hostScheduleBanner,
    hohWatch,
    pawnWatch,
    throwBanner,
    layLowBanner,
    confessionalBanner,
    weekRecapBanner
  ].filter(Boolean);

  const primary =
    urgent[0]
    || hostScheduleBanner
    || situational.find((line) => line && line !== hostScheduleBanner)
    || pool[0]
    || '';

  /** @type {string[]} */
  const more = [];
  const seen = new Set();
  const addMore = (line) => {
    const t = (line || '').trim();
    if (!t || t === primary || seen.has(t)) return;
    seen.add(t);
    more.push(t);
  };

  for (const line of [...urgent.slice(1), ...situational, ...pool]) {
    addMore(line);
  }

  return { primary: primary.trim(), more };
}