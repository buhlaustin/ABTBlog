import { HOS_NARRATIVE_API_URL } from './hos-config.js';
import { PHASE_LABELS } from './GameState.js';
import { coerceNarrativeText } from './utils.js';

/** Resolved at runtime from inline script, module, or narrative-api.json. */
let resolvedUrl = null;

/** Same-origin proxy (/api/hos/narrative) avoids ad blockers on *.lambda-url.* */
export function resolveNarrativeApiUrl() {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || '';
    if (host === 'austinbuhltech.com' || host.endsWith('.austinbuhltech.com')) {
      return `${window.location.origin}/play/hos/narrate`;
    }
    if (window.location.pathname.startsWith('/play/hos')) {
      return `${window.location.origin}/play/hos/narrate`;
    }
  }
  return getNarrativeApiUrl();
}

export function getNarrativeApiUrl() {
  if (resolvedUrl) return resolvedUrl;
  if (typeof window !== 'undefined' && window.__HOS_NARRATIVE_API_URL) {
    const w = String(window.__HOS_NARRATIVE_API_URL).trim();
    if (w) {
      resolvedUrl = w.replace(/\/$/, '');
      return resolvedUrl;
    }
  }
  if (typeof HOS_NARRATIVE_API_URL === 'string' && HOS_NARRATIVE_API_URL.length > 0) {
    resolvedUrl = HOS_NARRATIVE_API_URL.replace(/\/$/, '');
    return resolvedUrl;
  }
  return null;
}

/** Load URL from narrative-api.json when build inject missed the module bundle. */
export async function initNarrativeApiUrl() {
  if (getNarrativeApiUrl()) return getNarrativeApiUrl();
  if (typeof document === 'undefined') return null;

  try {
    const script = document.querySelector('script[src*="game.js"]');
    const base = script?.src ? script.src.replace(/game\.js(\?.*)?$/, '') : '/play/hos/';
    const res = await fetch(`${base}narrative-api.json`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.url && typeof data.url === 'string') {
      resolvedUrl = data.url.replace(/\/$/, '');
    }
  } catch {
    /* offline or missing file */
  }
  return getNarrativeApiUrl();
}

export function isNarrativeApiEnabled() {
  return Boolean(resolveNarrativeApiUrl() || getNarrativeApiUrl());
}

/** Safe snapshot for the server — no hidden alliance rosters, no full relationship matrix. */
export function buildNarrativeContext(state) {
  const player = state.getPlayer();
  const active = state.getActiveContestants();
  const hoh = active.find((c) => c.isHOH);
  const nomineeContestants = state.nominees
    .map((id) => state.getContestant(id))
    .filter(Boolean);
  const nominees = nomineeContestants.map((c) => c.name);

  const vetoHolder = state.vetoHolderId
    ? state.getContestant(state.vetoHolderId)
    : null;
  const compWinnerRaw = state.competitionWinner;
  const competitionWinner =
    compWinnerRaw && typeof compWinnerRaw === 'object'
      ? compWinnerRaw
      : compWinnerRaw
        ? state.getContestant(compWinnerRaw)
        : null;
  const evictedTonight = state.evictedThisWeek
    ? state.getContestant(state.evictedThisWeek)
    : null;

  const recentEvents = state.storyLog
    .slice(-8)
    .map((e) => (typeof e.text === 'string' ? e.text.replace(/<[^>]+>/g, '') : ''))
    .filter(Boolean);

  const playerAllianceIds = player?.allianceIds?.length
    ? player.allianceIds
    : player?.allianceId
      ? [player.allianceId]
      : [];
  const playerAlliances = playerAllianceIds
    .map((id) => state.alliances.find((a) => a.id === id))
    .filter(Boolean);

  return {
    week: state.week,
    weekday: state.getWeekdayName(),
    phase: PHASE_LABELS[state.phase] || state.phase,
    playerName: player?.name || 'You',
    houseguestCount: active.length,
    hohName: hoh?.name || null,
    hohArchetype: hoh?.personality?.name || null,
    hohNomStyle:
      hoh?.personality?.strategy && typeof hoh.personality.strategy === 'string'
        ? hoh.personality.strategy
        : null,
    nominationLeanNames: Array.isArray(state.nominationLeanNames)
      ? state.nominationLeanNames
      : [],
    nominees,
    vetoHolderName: vetoHolder?.name || null,
    vetoUsed: Boolean(state.vetoUsed),
    vetoSavedName: state.vetoSavedNomineeId
      ? state.getContestant(state.vetoSavedNomineeId)?.name || null
      : null,
    competitionWinnerName: competitionWinner?.name || null,
    evictedTonightName: evictedTonight?.name || null,
    doubleEvictionNight: Boolean(state.doubleEvictionWeekActive),
    battleBackTonight: Boolean(
      state.battleBackWeekActive && !state.battleBackResolvedTonight
    ),
    mvpRaceOpen: Boolean(state.mvpTwistWeekActive && state.mvpRaceOpen),
    inFinale: Boolean(state.inFinale),
    lastHostBeatKind: state.lastHostBeatKind || null,
    confessional: state.confessionalPayload || null,
    weekRecap: state.weekRecapPayload || null,
    playerIsNominated: Boolean(player?.isNominated),
    playerIsHOH: Boolean(player?.isHOH),
    playerAllianceCount: playerAlliances.length,
    playerAllianceNames: playerAlliances.map((a) => a.name),
    playerAllianceSize: playerAlliances.reduce((n, a) => Math.max(n, a.members.length), 0),
    houseEventComplete: Boolean(state.houseEventComplete),
    exposedAllianceCount: state.alliances.filter((a) => a.exposed).length,
    recentEvents
  };
}

/**
 * @param {'daily_beat' | 'host_line' | 'week_recap' | 'confessional' | 'premiere_move_in' | 'nomination_ceremony' | 'hoh_competition' | 'hoh_competition_result' | 'nomination_pre_ceremony' | 'veto_competition' | 'veto_competition_result' | 'veto_ceremony_pre' | 'veto_ceremony' | 'eviction_pre' | 'eviction_ceremony' | 'finale_live'} kind
 * @returns {Promise<{ text: string, type: string } | null>}
 */
async function fetchNarrativeBeatDirect(kind, state, apiUrl) {
  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind, context: buildNarrativeContext(state) }),
      credentials: 'omit'
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.text) return null;
    const text = coerceNarrativeText(data.text);
    if (!text) return null;
    return { text, type: data.type || 'narrative' };
  } catch {
    return null;
  }
}

function isSiteProductionHost() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname || '';
  return host === 'austinbuhltech.com' || host.endsWith('.austinbuhltech.com');
}

export function getDirectNarrativeApiUrl() {
  const configured = getNarrativeApiUrl();
  if (configured?.includes('lambda-url')) return configured.replace(/\/$/, '');
  return null;
}

export function getClientNarrativeApiUrl() {
  const direct = getDirectNarrativeApiUrl();
  if (direct) return direct;
  if (isSiteProductionHost()) {
    return `${window.location.origin}/play/hos/narrate`;
  }
  return resolveNarrativeApiUrl() || getNarrativeApiUrl();
}

async function postNarrative(apiUrl, body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
      credentials: 'omit'
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchNarrativeBeat(kind, state) {
  const body = { kind, context: buildNarrativeContext(state) };
  const primary = getClientNarrativeApiUrl();
  const proxy =
    isSiteProductionHost() ? `${window.location.origin}/play/hos/narrate` : null;
  const unique = [...new Set([primary, proxy, getDirectNarrativeApiUrl()].filter(Boolean))];

  for (const apiUrl of unique) {
    const data = await postNarrative(apiUrl, body);
    if (data?.text) {
      const text = coerceNarrativeText(data.text);
      if (text) return { text, type: data.type || 'narrative' };
    }
  }
  return null;
}
