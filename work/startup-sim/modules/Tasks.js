import { fetchGameJson } from './utils.js';
import { STAGES, getMonthlyTaskSlots, getMonthlyTaskOfferCount } from './constants.js';
import { getTaskStage } from './Workspace.js';
import { progressionTierForUnlocks } from './ProgressionEconomy.js';

const MID_GAME_TASK_ID_PREFIX = 'mid-';

function isMidGameHandcraftedTask(task) {
  return typeof task?.id === 'string' && task.id.startsWith(MID_GAME_TASK_ID_PREFIX);
}
import bundledCatalog from '../data/tasks.json' with { type: 'json' };
import bundledSignature from '../data/signature-tasks.json' with { type: 'json' };
import bundledLaunch from '../data/launch-tasks.json' with { type: 'json' };
import bundledLaunchCrowd from '../data/launch-crowdfunding-tasks.json' with { type: 'json' };
import bundledLaunchPostHandcrafted from '../data/launch-post-handcrafted-pack.json' with { type: 'json' };
import bundledAiToolsPrelaunch from '../data/ai-tools-prelaunch-tasks.json' with { type: 'json' };
import bundledAiToolsChatXgptLaunch from '../data/ai-tools-chatxgpt-launch-tasks.json' with { type: 'json' };
import bundledAiToolsPostXc from '../data/ai-tools-post-xc-tasks.json' with { type: 'json' };
import bundledAiToolsPostXcWhales from '../data/ai-tools-post-xc-whale-tasks.json' with { type: 'json' };
import bundledSpaceExploration from '../data/space-exploration-tasks.json' with { type: 'json' };
import bundledSpaceExpansion from '../data/space-exploration-expansion.json' with { type: 'json' };
import bundledAiToolsDeskExtra from '../data/ai-tools-desk-tasks-extra.json' with { type: 'json' };
import bundledAiToolsModelLab from '../data/ai-tools-model-lab-desk-tasks.json' with { type: 'json' };
import bundledCatalogExpansion from '../data/tasks-catalog-expansion.json' with { type: 'json' };
import bundledPublicLate from '../data/tasks-public-late-game.json' with { type: 'json' };
import bundledPublicLateExtra from '../data/tasks-public-late-game-extra.json' with { type: 'json' };
import bundledPublicWhaleHandcrafted from '../data/tasks-public-whale-handcrafted.json' with { type: 'json' };
import bundledPublicMegawhaleHandcrafted from '../data/tasks-public-megawhale-handcrafted.json' with { type: 'json' };
import bundledPublicAiMegawhaleGovHandcrafted from '../data/tasks-public-ai-megawhale-gov-handcrafted.json' with { type: 'json' };
import bundledPublicLateHandcrafted from '../data/tasks-public-late-handcrafted-pack.json' with { type: 'json' };
import bundledPublicPostIpoHandcrafted from '../data/tasks-public-post-ipo-handcrafted-pack.json' with { type: 'json' };
import bundledPublicPostIpoEngine from '../data/tasks-public-post-ipo-engine-pack.json' with { type: 'json' };
import bundledMidGameHandcrafted from '../data/tasks-mid-game-handcrafted-pack.json' with { type: 'json' };
import bundledPostXcPreSeed from '../data/post-xc-pre-seed-tasks.json' with { type: 'json' };
import bundledXcDemoDay from '../data/xc-demo-day-task.json' with { type: 'json' };
import bundledTaxFiling from '../data/tax-filing-task.json' with { type: 'json' };
import bundledQuarterlyTax from '../data/quarterly-tax-estimate-task.json' with { type: 'json' };
import bundledCeoPersonalTaxFiling from '../data/ceo-personal-tax-task.json' with { type: 'json' };
import bundledStartupConference from '../data/startup-conference-tasks.json' with { type: 'json' };
import {
  conferenceMonthActive,
  CONFERENCE_KEYNOTE_TASK_ID,
  isConferenceKeynoteMandatory
} from './StartupConference.js';
import { isPublicCompany } from './IPO.js';
import { publicCapTier, publicWealthHeat } from './PublicPostIpoEconomy.js';
import { isMegawhalePlay } from './WhaleScale.js';
import {
  isXcDemoDayMonth,
  isAiPostBatchApiReleaseMonth,
  XC_DEMO_DAY_TASK_ID,
  AI_POST_BATCH_API_RELEASE_TASK_ID
} from './XC.js';
import {
  isTaxFilingRequired,
  isQuarterlyEstimatedTaxRequired,
  TAX_FILING_TASK_ID,
  QUARTERLY_TAX_ESTIMATE_TASK_ID
} from './CorporateTax.js';
import {
  isCeoPersonalTaxFilingRequired,
  CEO_PERSONAL_TAX_FILING_TASK_ID
} from './CeoPersonalTax.js';
import {
  currentLaunchTaskPhase,
  launchPhaseAllowed,
  launchLifecycleActive,
  canSchedulePublicLaunch,
  CHATXGPT_LAUNCH_CATEGORY,
  getMonthlyTaskSlotsForState,
  getMonthlyTaskOfferCountForState
} from './LaunchLifecycle.js';

/** Shipped catalog — always available with the game bundle. */
function mergeSignatureTasks(base) {
  const sig = bundledSignature?.tasks ?? [];
  if (!sig.length) return base;
  const ids = new Set((base.tasks ?? []).map((t) => t.id));
  const merged = [...(base.tasks ?? [])];
  for (const t of sig) {
    if (!ids.has(t.id)) merged.push(t);
  }
  return { ...base, tasks: merged };
}

function mergeLaunchTasks(base) {
  const launch = [
    ...(bundledLaunch?.tasks ?? []),
    ...(bundledLaunchCrowd?.tasks ?? []),
    ...(bundledLaunchPostHandcrafted?.tasks ?? []),
    ...(bundledAiToolsPrelaunch?.tasks ?? []),
    ...(bundledAiToolsChatXgptLaunch?.tasks ?? [])
  ];
  if (!launch.length) return base;
  const ids = new Set((base.tasks ?? []).map((t) => t.id));
  const merged = [...(base.tasks ?? [])];
  for (const t of launch) {
    if (!ids.has(t.id)) merged.push(t);
  }
  return { ...base, tasks: merged };
}

function mergePostXcPreSeedTasks(base) {
  const extra = bundledPostXcPreSeed?.tasks ?? [];
  if (!extra.length) return base;
  const ids = new Set((base.tasks ?? []).map((t) => t.id));
  const merged = [...(base.tasks ?? [])];
  for (const t of extra) {
    if (!ids.has(t.id)) merged.push(t);
  }
  return { ...base, tasks: merged };
}

function mergeXcDemoDayTasks(base) {
  const extra = bundledXcDemoDay?.tasks ?? [];
  if (!extra.length) return base;
  const ids = new Set((base.tasks ?? []).map((t) => t.id));
  const merged = [...(base.tasks ?? [])];
  for (const t of extra) {
    if (!ids.has(t.id)) merged.push(t);
  }
  return { ...base, tasks: merged };
}

function mergeTaxFilingTasks(base) {
  let out = base;
  for (const pack of [bundledTaxFiling, bundledQuarterlyTax, bundledCeoPersonalTaxFiling]) {
    const extra = pack?.tasks ?? [];
    if (!extra.length) continue;
    const ids = new Set((out.tasks ?? []).map((t) => t.id));
    const merged = [...(out.tasks ?? [])];
    for (const t of extra) {
      if (!ids.has(t.id)) merged.push(t);
    }
    out = { ...out, tasks: merged };
  }
  return out;
}

function mergeSpaceExplorationTasks(base) {
  let out = base;
  for (const pack of [bundledSpaceExploration, bundledSpaceExpansion]) {
    out = mergeTaskPack(out, pack?.tasks ?? []);
  }
  return out;
}

function mergeAiToolsDeskTasks(base) {
  let out = mergeTaskPack(base, bundledAiToolsDeskExtra?.tasks ?? []);
  out = mergeTaskPack(out, bundledAiToolsModelLab?.tasks ?? []);
  out = mergeTaskPack(out, bundledAiToolsPostXc?.tasks ?? []);
  out = mergeTaskPack(out, bundledAiToolsPostXcWhales?.tasks ?? []);
  return out;
}

function mergeCatalogExpansion(base) {
  return mergeTaskPack(base, bundledCatalogExpansion?.tasks ?? []);
}

function mergeMidGameHandcrafted(base) {
  return mergeTaskPack(base, bundledMidGameHandcrafted?.tasks ?? []);
}

function mergePublicLateGameTasks(base) {
  return mergeTaskPack(
    mergeTaskPack(
      mergeTaskPack(
        mergeTaskPack(
          mergeTaskPack(
            mergeTaskPack(
              mergeTaskPack(
                mergeTaskPack(base, bundledPublicLate?.tasks ?? []),
                bundledPublicLateExtra?.tasks ?? []
              ),
              bundledPublicWhaleHandcrafted?.tasks ?? []
            ),
            bundledPublicMegawhaleHandcrafted?.tasks ?? []
          ),
          bundledPublicAiMegawhaleGovHandcrafted?.tasks ?? []
        ),
        bundledPublicLateHandcrafted?.tasks ?? []
      ),
      bundledPublicPostIpoHandcrafted?.tasks ?? []
    ),
    bundledPublicPostIpoEngine?.tasks ?? []
  );
}

function mergeStartupConferenceTasks(base) {
  return mergeTaskPack(base, bundledStartupConference?.tasks ?? []);
}

function mergeCatalog(base) {
  return mergeStartupConferenceTasks(
    mergeTaxFilingTasks(
      mergeXcDemoDayTasks(
        mergePostXcPreSeedTasks(
          mergeLaunchTasks(
            mergeAiToolsDeskTasks(
              mergeSpaceExplorationTasks(
                mergePublicLateGameTasks(
                  mergeMidGameHandcrafted(mergeCatalogExpansion(mergeSignatureTasks(base)))
                )
              )
            )
          )
        )
      )
    )
  );
}

let taskCatalog = mergeCatalog(bundledCatalog);

export async function loadTaskCatalog() {
  if (!taskCatalog?.tasks?.length) {
    throw new Error('startup-sim: bundled tasks.json is empty');
  }
  taskCatalog = mergeCatalog(taskCatalog);
  try {
    const data = await fetchGameJson('data/tasks.json');
    if (Array.isArray(data?.tasks) && data.tasks.length > 0) {
      taskCatalog = mergeCatalog(data);
    }
  } catch {
    /* keep bundled catalog */
  }
  return taskCatalog;
}

export function getTaskDefinitions() {
  return taskCatalog?.tasks ?? [];
}

export function taskCatalogSize() {
  return getTaskDefinitions().length;
}

/** Headless tests — eligible desk pool for the current run state. */
export function getTaskPoolSize(state) {
  return buildTaskPool(state).length;
}

/** Eligible desk tasks for tests and diagnostics. */
export function getEligibleDeskTasks(state) {
  return buildTaskPool(state);
}

export function isTaskCatalogReady() {
  return getTaskDefinitions().length > 0;
}

/** Used by headless smoke tests only (loads tasks.json without fetch). */
export function hydrateTaskCatalog(data) {
  if (data?.tasks?.length) taskCatalog = mergeCatalog(data);
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Cross-month cooldown — task ids stay out of the offer board for this many deal cycles. */
export const RECENT_TASK_COOLDOWN_MONTHS = 12;

function mergeTaskPack(base, extraTasks) {
  if (!extraTasks?.length) return base;
  const merged = [...(base.tasks ?? [])];
  const ids = new Set(merged.map((t) => t.id));
  for (const t of extraTasks) {
    if (!ids.has(t.id)) {
      ids.add(t.id);
      merged.push(t);
    }
  }
  if (merged.length === (base.tasks ?? []).length) return base;
  return { ...base, tasks: merged };
}

/**
 * Pick up to `slots` tasks from `pool` with unique ids per month.
 * Prefers tasks not seen in `recentTaskIds` (cross-month variety).
 * Duplicates in one month only when pool.length < slots (should not happen in shipped catalog).
 */
export function pickMonthlyTaskDefs(pool, slots, recentTaskIds = []) {
  if (!pool.length || slots <= 0) return [];

  const cap = Math.min(slots, pool.length);
  const cooldownLen = cap * RECENT_TASK_COOLDOWN_MONTHS;
  const recent = new Set((recentTaskIds ?? []).slice(-cooldownLen));
  const fresh = pool.filter((t) => !recent.has(t.id));
  const stale = pool.filter((t) => recent.has(t.id));

  const picked = [];
  const used = new Set();

  function takeUnique(source) {
    for (const def of shuffle(source)) {
      if (picked.length >= cap) break;
      if (used.has(def.id)) continue;
      used.add(def.id);
      picked.push(def);
    }
  }

  const signaturePool = pool.filter((t) => t.signature && !recent.has(t.id));
  if (signaturePool.length && cap > 0 && !pool.some((t) => t.launchPhase)) {
    const sig = shuffle(signaturePool)[0];
    used.add(sig.id);
    picked.push(sig);
  }

  takeUnique(fresh.length ? fresh : pool);
  if (picked.length < cap) takeUnique(stale);
  if (picked.length < cap) takeUnique(pool);

  return picked.slice(0, cap);
}

/** Force-inject a task into offers without duplicate ids. */
export function mergeUniqueTaskOffers(offered, def, offerCount) {
  if (!def) return offered;
  const rest = offered.filter((t) => t.id !== def.id);
  const next = [def, ...rest];
  const seen = new Set();
  const unique = [];
  for (const t of next) {
    if (seen.has(t.id)) continue;
    seen.add(t.id);
    unique.push(t);
  }
  return unique.slice(0, Math.min(offerCount, unique.length));
}

export function monthDealHasDuplicateTaskIds(picked) {
  const seen = new Set();
  for (const def of picked) {
    if (seen.has(def.id)) return true;
    seen.add(def.id);
  }
  return false;
}

function categoryAllowed(task, categoryId) {
  const phase = task.launchPhase;
  if (phase === 'launch' || phase === 'post_launch') {
    if (categoryId === CHATXGPT_LAUNCH_CATEGORY) {
      return task.categories?.includes(CHATXGPT_LAUNCH_CATEGORY) === true;
    }
    if (task.categories?.includes(CHATXGPT_LAUNCH_CATEGORY)) return false;
    if (task.categories?.length) return task.categories.includes(categoryId);
    return true;
  }
  const cats = task.categories;
  if (!cats?.length) return true;
  return cats.includes(categoryId);
}

function stageAllowed(task, stage, state) {
  const stages = task.stages ?? ['garage'];
  if (
    task.launchPhase &&
    launchLifecycleActive(state) &&
    stages.includes('garage') &&
    (stage === STAGES.GARAGE || stage === STAGES.OFFICE)
  ) {
    return true;
  }
  if (stage === STAGES.GARAGE || stage === STAGES.OFFICE) {
    return stages.includes(stage);
  }
  if (stage === STAGES.XC) {
    return stages.includes('xc');
  }
  if (stage === STAGES.POST_XC) {
    return stages.includes('post_xc');
  }
  if (stage === STAGES.PUBLIC) {
    return stages.includes('public') || stages.includes('post_xc');
  }
  return stages.includes(stage);
}

function postXcRevenueBand(rMax) {
  if (rMax >= 500_000) return { min: 5, max: 99 };
  if (rMax >= 120_000) return { min: 4, max: 99 };
  if (rMax >= 40_000) return { min: 3, max: 5 };
  if (rMax >= 12_000) return { min: 2, max: 4 };
  return { min: 1, max: 2 };
}

/** Union tier bands when a task spans multiple stages (e.g. post_xc + public). */
function inferredTierBand(task) {
  if (task.tierMin != null || task.tierMax != null) {
    return { min: task.tierMin ?? 0, max: task.tierMax ?? 99 };
  }
  const stages = task.stages ?? [];
  const rMax = task.revenue?.[1] ?? 0;
  let min = 99;
  let max = 0;
  const add = (lo, hi) => {
    min = Math.min(min, lo);
    max = Math.max(max, hi);
  };
  if (stages.includes('garage') || stages.includes('office')) add(0, 1);
  if (stages.includes('xc')) add(0, 2);
  if (stages.includes('post_xc')) {
    const b = postXcRevenueBand(rMax);
    add(b.min, b.max);
  }
  if (stages.includes('public')) add(5, 99);
  if (min === 99) return postXcRevenueBand(rMax);
  return { min, max };
}

function publicMarketTierAllowed(task, state) {
  if (!isPublicCompany(state)) return true;
  if (task.publicTierMin == null && task.publicTierMax == null) return true;
  const pt = publicCapTier(state);
  const min = task.publicTierMin ?? 0;
  const max = task.publicTierMax ?? 99;
  return pt >= min && pt <= max;
}

function taskTierAllowed(task, state) {
  const tier = progressionTierForUnlocks(state);
  const { min, max } = inferredTierBand(task);
  return tier >= min && tier <= max && publicMarketTierAllowed(task, state);
}

function mandatoryDeskTasks(state) {
  const defs = getTaskDefinitions();
  const pick = (id) => defs.find((t) => t.id === id);
  const out = [];
  if (isXcDemoDayMonth(state) && !state.xc?.demoDayTaskDone) {
    const t = pick(XC_DEMO_DAY_TASK_ID);
    if (t) out.push(t);
  }
  if (isAiPostBatchApiReleaseMonth(state)) {
    const t = pick(AI_POST_BATCH_API_RELEASE_TASK_ID);
    if (t) out.push(t);
  }
  if (isTaxFilingRequired(state)) {
    const t = pick(TAX_FILING_TASK_ID);
    if (t) out.push(t);
  }
  if (isQuarterlyEstimatedTaxRequired(state)) {
    const t = pick(QUARTERLY_TAX_ESTIMATE_TASK_ID);
    if (t) out.push(t);
  }
  if (isCeoPersonalTaxFilingRequired(state)) {
    const t = pick(CEO_PERSONAL_TAX_FILING_TASK_ID);
    if (t) out.push(t);
  }
  if (isConferenceKeynoteMandatory(state)) {
    const t = pick(CONFERENCE_KEYNOTE_TASK_ID);
    if (t) out.push(t);
  }
  return out;
}

function dedupeTasksById(tasks) {
  const seen = new Set();
  const out = [];
  for (const t of tasks) {
    if (!t?.id || seen.has(t.id)) continue;
    seen.add(t.id);
    out.push(t);
  }
  return out;
}

function taskEligibleForState(t, state, taskStage, categoryId) {
  const demoMonth = isXcDemoDayMonth(state) && !state.xc?.demoDayTaskDone;
  if (t.xcDemoDay && !demoMonth) return false;
  if (t.aiPostBatchApiRelease && !isAiPostBatchApiReleaseMonth(state)) return false;
  if (t.taxFiling && !isTaxFilingRequired(state)) return false;
  if (t.quarterlyTaxEstimate && !isQuarterlyEstimatedTaxRequired(state)) return false;
  if (t.ceoPersonalTaxFiling && !isCeoPersonalTaxFilingRequired(state)) return false;
  const launchOk = t.startupConference ? true : launchPhaseAllowed(t, state);
  const tierOk = t.startupConference ? true : taskTierAllowed(t, state);
  return (
    stageAllowed(t, taskStage, state) &&
    categoryAllowed(t, categoryId) &&
    tierOk &&
    launchOk
  );
}

function buildTaskPool(state) {
  const taskStage = getTaskStage(state);
  const categoryId = state.company?.categoryId;
  const mandatory = mandatoryDeskTasks(state);
  const mandatoryIds = new Set(mandatory.map((t) => t.id));

  // Launch-phase, stage, and tier gates hide tasks outside this month's playbook.
  // A filing can still be mandatory (April taxes during the garage launch arc,
  // quarterly estimates, a post-batch API release past its tier band). Union those
  // in so confirmTaskLineup never demands a task the board does not offer.
  const rest = getTaskDefinitions().filter((t) => {
    if (mandatoryIds.has(t.id)) return false;
    if (conferenceMonthActive(state)) {
      return t.startupConference && taskEligibleForState(t, state, taskStage, categoryId);
    }
    return !t.startupConference && taskEligibleForState(t, state, taskStage, categoryId);
  });
  return dedupeTasksById([...mandatory, ...rest]);
}

/** Keep required tasks on the board after later flavor pins, growing the board if needed. */
function retainMandatoryOffers(offered, state, offerCount) {
  const mandatory = mandatoryDeskTasks(state);
  if (!mandatory.length) return offered;
  const cap = Math.max(offerCount, mandatory.length);
  let next = offered;
  for (let i = mandatory.length - 1; i >= 0; i -= 1) {
    next = mergeUniqueTaskOffers(next, mandatory[i], cap);
  }
  return next;
}

function countMandatoryOffers(offered, state) {
  const ids = new Set(mandatoryDeskTasks(state).map((t) => t.id));
  return offered.filter((t) => ids.has(t.id)).length;
}

/**
 * The lineup must have room for every mandatory offer. When the eligible catalog
 * is thinner than the usual slot count, shrink to the board so the month can close.
 */
function lineupSlotTarget(offeredLength, mandatoryOnBoard, slots) {
  const desired = Math.max(slots, mandatoryOnBoard);
  return Math.min(desired, offeredLength);
}

/** Offer extra tasks; player confirms lineup before work counts. */
export function dealMonthlyTasks(state) {
  const taskStage = getTaskStage(state);
  const categoryId = state.company?.categoryId;
  const slots = getMonthlyTaskSlotsForState(state);
  const offerCount = getMonthlyTaskOfferCountForState(state);
  const pool = buildTaskPool(state);
  if (!pool.length) {
    state.calendar.taskCatalogError = true;
    state.calendar.monthTaskOffers = [];
    state.calendar.monthTasks = [];
    state.calendar.tasksCompleted = 0;
    state.calendar.monthRevenue = 0;
    state.calendar.monthSpend = 0;
    state.calendar.taskLineupConfirmed = false;
    return state;
  }
  state.calendar.taskCatalogError = false;
  const recent = state.calendar.recentTaskIds ?? [];
  let offered = pickMonthlyTaskDefs(pool, offerCount, recent);
  const launchDesk = currentLaunchTaskPhase(state);
  if (launchDesk === 'pre_launch' && state.launch?.phase === 'pre_launch' && canSchedulePublicLaunch(state)) {
    const sched = pool.find((t) => t.scheduleLaunch);
    if (sched) offered = mergeUniqueTaskOffers(offered, sched, offerCount);
  }
  if (launchDesk === 'pre_launch' && state.launch?.phase === 'pre_launch') {
    const crowdPool = pool.filter((t) => t.crowdfunding);
    if (crowdPool.length && !offered.some((t) => t.crowdfunding)) {
      const pick = shuffle(crowdPool)[0];
      offered = mergeUniqueTaskOffers(offered, pick, offerCount);
    }
  }
  if (isXcDemoDayMonth(state) && !state.xc?.demoDayTaskDone) {
    const demo = pool.find((t) => t.id === XC_DEMO_DAY_TASK_ID);
    if (demo) offered = mergeUniqueTaskOffers(offered, demo, offerCount);
  }
  if (isAiPostBatchApiReleaseMonth(state)) {
    const apiRelease = pool.find((t) => t.id === AI_POST_BATCH_API_RELEASE_TASK_ID);
    if (apiRelease) offered = mergeUniqueTaskOffers(offered, apiRelease, offerCount);
  }
  if (
    taskStage === STAGES.POST_XC &&
    categoryId === CHATXGPT_LAUNCH_CATEGORY &&
    !launchLifecycleActive(state) &&
    !offered.some((t) => t.apiCreditsWhale)
  ) {
    const creditWhales = pool.filter((t) => t.apiCreditsWhale && t.whale);
    if (creditWhales.length) {
      const recentIds = new Set(state.calendar.recentTaskIds ?? []);
      const freshWhales = creditWhales.filter((t) => !recentIds.has(t.id));
      const pickFrom = freshWhales.length ? freshWhales : creditWhales;
      offered = mergeUniqueTaskOffers(offered, shuffle(pickFrom)[0], offerCount);
    }
  }
  if (isTaxFilingRequired(state)) {
    const taxTask = pool.find((t) => t.id === TAX_FILING_TASK_ID);
    if (taxTask) offered = mergeUniqueTaskOffers(offered, taxTask, offerCount);
  }
  if (isQuarterlyEstimatedTaxRequired(state)) {
    const qTask = pool.find((t) => t.id === QUARTERLY_TAX_ESTIMATE_TASK_ID);
    if (qTask) offered = mergeUniqueTaskOffers(offered, qTask, offerCount);
  }
  if (isCeoPersonalTaxFilingRequired(state)) {
    const ceoTax = pool.find((t) => t.id === CEO_PERSONAL_TAX_FILING_TASK_ID);
    if (ceoTax) offered = mergeUniqueTaskOffers(offered, ceoTax, offerCount);
  }
  if (isConferenceKeynoteMandatory(state)) {
    const keynote = pool.find((t) => t.id === CONFERENCE_KEYNOTE_TASK_ID);
    if (keynote) offered = mergeUniqueTaskOffers(offered, keynote, offerCount);
  }
  const midTier = progressionTierForUnlocks(state);
  if (
    taskStage === STAGES.POST_XC &&
    midTier >= 2 &&
    midTier <= 5 &&
    !offered.some(isMidGameHandcraftedTask)
  ) {
    const midPool = pool.filter(isMidGameHandcraftedTask);
    if (midPool.length) {
      const recentIds = new Set(state.calendar.recentTaskIds ?? []);
      const fresh = midPool.filter((t) => !recentIds.has(t.id));
      const pickFrom = fresh.length ? fresh : midPool;
      offered = mergeUniqueTaskOffers(offered, shuffle(pickFrom)[0], offerCount);
    }
  }
  if (
    taskStage === STAGES.POST_XC &&
    midTier >= 4 &&
    midTier <= 5 &&
    !offered.some((t) => isMidGameHandcraftedTask(t) && t.whale)
  ) {
    const midWhales = pool.filter((t) => isMidGameHandcraftedTask(t) && t.whale);
    if (midWhales.length) {
      const recentIds = new Set(state.calendar.recentTaskIds ?? []);
      const fresh = midWhales.filter((t) => !recentIds.has(t.id));
      const pickFrom = fresh.length ? fresh : midWhales;
      offered = mergeUniqueTaskOffers(offered, shuffle(pickFrom)[0], offerCount);
    }
  }
  if (
    (isPublicCompany(state) || taskStage === STAGES.PUBLIC) &&
    publicWealthHeat(state) >= 0.55 &&
    !offered.some(isMegawhalePlay)
  ) {
    const megaPool = pool.filter(isMegawhalePlay);
    if (megaPool.length) {
      const recentIds = new Set(state.calendar.recentTaskIds ?? []);
      const fresh = megaPool.filter((t) => !recentIds.has(t.id));
      const pickFrom = fresh.length ? fresh : megaPool;
      offered = mergeUniqueTaskOffers(offered, shuffle(pickFrom)[0], offerCount);
    }
  }
  if (!launchLifecycleActive(state)) {
    const sigPool = pool.filter((t) => t.signature);
    if (sigPool.length && !offered.some((t) => t.signature) && offered.length > 0) {
      const available = sigPool.filter((t) => !offered.some((o) => o.id === t.id));
      const sig = shuffle(available.length ? available : sigPool)[0];
      if (sig) {
        const trimmed = offered.filter((t) => t.id !== sig.id);
        if (trimmed.length >= offerCount) {
          offered = mergeUniqueTaskOffers(trimmed.slice(0, offerCount - 1), sig, offerCount);
        } else {
          offered = mergeUniqueTaskOffers(offered, sig, offerCount);
        }
      }
    }
  }

  if (monthDealHasDuplicateTaskIds(offered)) {
    const seen = new Set();
    offered = offered.filter((t) => {
      if (seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });
  }

  offered = retainMandatoryOffers(offered, state, offerCount);
  const mandatoryOnBoard = countMandatoryOffers(offered, state);
  const slotTarget = lineupSlotTarget(offered.length, mandatoryOnBoard, slots);
  const cooldownBasis = Math.max(offerCount, offered.length);

  const offeredIds = offered.map((t) => t.id);
  state.calendar.recentTaskIds = [...(state.calendar.recentTaskIds ?? []), ...offeredIds].slice(
    -cooldownBasis * RECENT_TASK_COOLDOWN_MONTHS
  );
  state.calendar.monthTaskSlotTarget = slotTarget;
  state.calendar.monthTaskOffers = offered.map((def, index) => ({
    offerId: `${state.calendar.year}-${state.calendar.monthIndex}-offer-${def.id}-${index}`,
    taskId: def.id,
    selected: false
  }));
  state.calendar.monthTasks = [];
  state.calendar.taskLineupConfirmed = false;
  state.calendar.tasksCompleted = 0;
  state.calendar.monthRevenue = 0;
  state.calendar.monthSpend = 0;
  return state;
}

export function selectedOfferCount(state) {
  return (state.calendar.monthTaskOffers ?? []).filter((o) => o.selected).length;
}

export function toggleTaskOffer(state, offerId) {
  const slots = state.calendar.monthTaskSlotTarget ?? getMonthlyTaskSlotsForState(state);
  if (state.calendar.taskLineupConfirmed) {
    return { ok: false, reason: 'Lineup locked — complete tasks or finish the month.' };
  }
  const offer = state.calendar.monthTaskOffers?.find((o) => o.offerId === offerId);
  if (!offer) return { ok: false, reason: 'Task not on this month’s board.' };
  if (offer.selected) {
    offer.selected = false;
    return { ok: true };
  }
  if (selectedOfferCount(state) >= slots) {
    return { ok: false, reason: `Pick ${slots} tasks only.` };
  }
  offer.selected = true;
  return { ok: true };
}

export function confirmTaskLineup(state) {
  const slots = state.calendar.monthTaskSlotTarget ?? getMonthlyTaskSlotsForState(state);
  const selected = (state.calendar.monthTaskOffers ?? []).filter((o) => o.selected);
  if (selected.length !== slots) {
    return { ok: false, reason: `Select exactly ${slots} tasks for this month.` };
  }
  if (isXcDemoDayMonth(state) && !state.xc?.demoDayTaskDone) {
    if (!selected.some((o) => o.taskId === XC_DEMO_DAY_TASK_ID)) {
      return { ok: false, reason: 'Demo Day is mandatory in your final batch month — include it in your lineup.' };
    }
  }
  if (isAiPostBatchApiReleaseMonth(state)) {
    if (!selected.some((o) => o.taskId === AI_POST_BATCH_API_RELEASE_TASK_ID)) {
      return {
        ok: false,
        reason: 'Post-batch month — release the ChatXGPT API is mandatory in your lineup.'
      };
    }
  }
  if (isTaxFilingRequired(state)) {
    if (!selected.some((o) => o.taskId === TAX_FILING_TASK_ID)) {
      return { ok: false, reason: 'April corporate tax filing is mandatory — include it in your lineup.' };
    }
  }
  if (isQuarterlyEstimatedTaxRequired(state)) {
    if (!selected.some((o) => o.taskId === QUARTERLY_TAX_ESTIMATE_TASK_ID)) {
      return { ok: false, reason: 'Quarterly estimated corporate tax is mandatory — include it in your lineup.' };
    }
  }
  if (isCeoPersonalTaxFilingRequired(state)) {
    if (!selected.some((o) => o.taskId === CEO_PERSONAL_TAX_FILING_TASK_ID)) {
      return { ok: false, reason: 'April CEO personal tax filing is mandatory — include it in your lineup.' };
    }
  }
  if (isConferenceKeynoteMandatory(state)) {
    if (!selected.some((o) => o.taskId === CONFERENCE_KEYNOTE_TASK_ID)) {
      return {
        ok: false,
        reason: 'Conference month — the main stage keynote / presentation is mandatory in your lineup.'
      };
    }
  }
  const recent = state.calendar.recentTaskIds ?? [];
  const dealtIds = selected.map((o) => o.taskId);
  state.calendar.recentTaskIds = [...recent, ...dealtIds].slice(
    -slots * RECENT_TASK_COOLDOWN_MONTHS * 2
  );
  state.calendar.monthTasks = selected.map((o, index) => ({
    instanceId: `${state.calendar.year}-${state.calendar.monthIndex}-${o.taskId}-${index}`,
    taskId: o.taskId,
    status: 'pending'
  }));
  state.calendar.taskLineupConfirmed = true;
  return { ok: true };
}

export function needsTaskLineup(state) {
  if (state.calendar?.taskCatalogError) return false;
  return !state.calendar?.taskLineupConfirmed;
}

export function getTaskDef(taskId) {
  return getTaskDefinitions().find((t) => t.id === taskId);
}

export function pendingTasks(state) {
  return (state.calendar.monthTasks ?? []).filter((t) => t.status === 'pending');
}

export function allTasksComplete(state) {
  return pendingTasks(state).length === 0;
}

export function canEndMonth(state) {
  if (state.flags?.gameOver) return false;
  if (state.calendar?.taskCatalogError) return false;
  if (state.crisis?.active) return false;
  if (state.decision?.active) return false;
  if (needsTaskLineup(state)) return false;
  return allTasksComplete(state);
}
