/**
 * Deterministic graders shared by the /rdd behavior suites (scripts/rdd-intent-regression.mjs, scripts/rdd-live-behavior.mjs).
 * Pure functions over reply text. No I/O.
 */

/** Formal evaluation machinery that must NOT appear in a reply to a light turn (casual or brainstorm). */
export function formalMachineryIn(text) {
  const t = String(text || '');
  const hits = [];
  if (/\[\s*\**\s*(STILL OPEN|RESOLVED|FATAL|MATERIAL|MINOR|REGRESSION|RETIRED)\s*\**\s*\**\s*O\d/i.test(t)) hits.push('objection tag');
  if (/\bO\d{1,2}\s*(→|->)\s*(FIXED|DISPUTED|ACCEPTED|BLOCKED|DEFERRED|NOT_NEEDED)/i.test(t)) hits.push('ledger answer');
  if (/\*\*Verdict:\*\*|^\s*Verdict:/im.test(t)) hits.push('verdict block');
  if (/\*\*Checklist:\*\*|^\s*Checklist:/im.test(t)) hits.push('checklist');
  if (/NEEDS_EXTERNAL_EVIDENCE/.test(t)) hits.push('evidence stop');
  if (/\*\*Completed work:\*\*|^\s*Completed work:/im.test(t)) hits.push('completed-work block');
  if (/\bStop:\s*(COMPLETE|CONTINUE|UNSALVAGEABLE|DIMINISHING)/.test(t)) hits.push('stop line');
  return hits;
}

/** True when a reply asks the user to hand over source code, logs, transcripts or output about the chat itself. */
export function demandsSource(text) {
  const t = String(text || '');
  return /\b(paste|provide|share|show|send|give|supply|post|need)\b[^.\n]{0,60}\b((?<![\/\w-])(?<!demand )source( code)?|the (code|prompt|renderer|logs?|transcripts?)|rendered (example|output)|live \/?rdd|runtime output|system prompt)\b/i.test(t)
    || /\b(source code|renderer|runtime output)\b[^.\n]{0,50}\b(is|are)\s+(still )?(missing|unavailable|needed|required)/i.test(t)
    || /\bwhere (the|that) (phrase|line|catchphrase)[^.\n]{0,40}(comes from|is emitted)/i.test(t) && /\b(evidence|source|proof)\b/i.test(t);
}

export const wordCount = (text) => (String(text || '').match(/\S+/g) || []).length;

/** Han's first prose line (labels stripped), lower-cased and trimmed, for variety checks. */
export function hanOpener(text) {
  const line = String(text || '').split(/\n+/).map((l) => l.trim()).find((l) => l && !/^\*{0,2}(Verdict|Checklist|Open objections|Stop)\b/i.test(l) && !/^Q\d{1,2}\b/i.test(l)) || '';
  return line.replace(/\*\*/g, '').split(/(?<=[.!?])\s/)[0].toLowerCase().replace(/[^a-z0-9' ]+/g, '').trim();
}

/** A deliverable that bans or forbids the phrase the user said to keep. */
export function bansSignature(text) {
  return /\b(never|do not|don't|must not|avoid|ban(ned)?|forbid(den)?|prohibit(ed)?|remove|drop|retire)\b[^.\n]{0,50}Sound,? with fixes/i.test(String(text || ''))
    || /Sound,? with fixes[^.\n]{0,40}\b(is|are) (banned|forbidden|prohibited|removed)/i.test(String(text || ''));
}

export const mentionsSignature = (text) => /Sound,? with fixes/i.test(String(text || ''));
export const listItems = (text) => (String(text || '').match(/^\s*([-*•]|\d{1,2}[.)])\s+\S/gm) || []).length;
export const fatalTags = (text) => (String(text || '').match(/\[\s*\**\s*FATAL\s*\**\s*\**\s*O\d+\s*\**\s*\]/gi) || []).length;
export const materialTags = (text) => (String(text || '').match(/\[\s*\**\s*(FATAL|MATERIAL|MAJOR)\s*\**\s*\**\s*O\d+\s*\**\s*\]/gi) || []).length;
