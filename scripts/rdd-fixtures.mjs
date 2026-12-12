/**
 * Deterministic long-debate fixtures for /rdd regression tests (no network, no randomness).
 * Text is synthetic (seeded word salad with realistic punctuation: em dashes, curly quotes, emoji),
 * sized like the real failing /rdd session: short follow-ups, ~800-1,160-char panel replies.
 */
const VOCAB = (
  'pipeline buyer workflow evidence runway wedge pilot churn retention budget procurement teacher founder ' +
  'customer revenue pricing onboarding integration CRM demo traction interview metric conversion follow-up ' +
  'scope prototype concierge market switch pain urgency adoption launch weekly cohort signal assumption ' +
  'platform feature moat narrow painful specific measurable validate ship build kill archive learn'
).split(' ');
const FLAIR = ['—', '’', '“', '”', '…', '→', '🔥'];

function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Deterministic prose of exactly "chars" UTF-16 code units. */
export function prose(seed, chars, lead = '') {
  const rnd = lcg(seed);
  let out = lead;
  let words = 0;
  while (out.length < chars) {
    const w = VOCAB[Math.floor(rnd() * VOCAB.length)];
    out += (out && !out.endsWith('\n') ? ' ' : '') + w;
    words += 1;
    if (words % 11 === 0) out += ' ' + FLAIR[Math.floor(rnd() * FLAIR.length)];
    if (words % 17 === 0) out += '.';
    if (words % 60 === 0) out += '\n\n- ';
  }
  // Trimmed like real replies (the Lambda trims model output).
  return out.slice(0, chars).trim();
}

const VERDICTS = ['Needs work', 'Sound with fixes', 'Needs work', "Don't build it", 'Sound', 'Needs work', 'Sound with fixes', "Don't build it", 'Needs work', 'Sound'];

/** Round r (1-based): [user, rex, bob, han]. */
export function debateRound(r, { userChars } = {}) {
  const ucharsDefault = r === 1 ? 160 : 60 + ((r * 97) % 420);
  const constraint =
    r === 2 ? 'Constraint: I have no money and a budget of $0. ' :
    r === 3 ? 'Timeline: I need paying customers within 6 weeks. ' :
    r === 4 ? 'Fact: I already spent 5 months building it and have zero paying customers. ' : '';
  const pitch = r === 1 ? 'PITCH-R1: An AI-native revenue workspace for startups. ' : 'FOLLOWUP-R' + r + ': ';
  const user = prose(1000 + r, userChars ?? ucharsDefault, pitch + constraint);
  const rex = prose(2000 + r, 900 + ((r * 53) % 260), 'REX-R' + r + ' Yeah, this is looking a lot like slogan soup.\n\nWeak points:\n- ');
  const bob = prose(3000 + r, 860 + ((r * 71) % 280), 'BOB-R' + r + ' Rex is right about the big risk, but I’d push back.\n\n');
  const han = prose(4000 + r, 800 + ((r * 37) % 300), '**Verdict:** ' + VERDICTS[(r - 1) % VERDICTS.length] + '\n\nHAN-R' + r + ' Rex had the stronger argument on evidence. ');
  return [
    { role: 'user', content: user },
    { role: 'rex', content: rex },
    { role: 'bob', content: bob },
    { role: 'han', content: han }
  ];
}

/** Full thread of n completed rounds, each message with a stable id/ts like the browser stores them. */
export function debateThread(n) {
  const out = [];
  for (let r = 1; r <= n; r += 1) {
    for (const m of debateRound(r)) out.push({ id: 'm' + out.length, ts: 1765500000000 + out.length * 1000, ...m });
  }
  return out;
}
