import { profiles } from "./talent-profiles.js";
import { roster } from "./roster.js";

const roles = new Map(
  Object.entries(roster).flatMap(([role, items]) =>
    items.map((item) => [role === "Actor" ? item[0] : item, role]),
  ),
);
const rating = (n) => Math.max(0, Math.min(100, Math.round(n)));

// Quotes use game dollars in thousands. Public recognition carries more
// weight for performers, industry standing for writers and directors.
export function askingFee(role, pop, skill, rep) {
  const draw =
    role === "Actor"
      ? pop * 0.65 + skill * 0.15 + rep * 0.2
      : pop * 0.25 + skill * 0.35 + rep * 0.4;
  const ceiling = { Actor: 5800, Director: 3900, Writer: 560 }[role];
  return 20 + Math.round(ceiling * (draw / 100) ** 5);
}

export function baseline(name, role) {
  if (roles.get(name) !== role) return null;
  const [genre, secondary, pop, skill, rep, age] = profiles[name];
  return {
    genre,
    secondary,
    pop,
    skill,
    rep,
    age,
    retireAt: Math.max(72, age + 6),
    fee: askingFee(role, pop, skill, rep),
  };
}

export function genreFit(p, f) {
  const matches = (g) => g && (g === f.genre || g === f.secondary);
  return matches(p.genre) ? 1 : matches(p.secondary) ? 0.75 : 0;
}

export function releaseDelta(f) {
  if (f.original)
    return Math.max(
      -4,
      Math.round((0.75 * f.audienceScore + 0.25 * f.critics - 55) / 2),
    );
  const gain = f.revenue - f.cost;
  return gain > 0 ? Math.min(30, 8 + gain / 800) : -4;
}

// Older saves store cumulative ratings but no initial rolls. Rebuild the
// career changes from finished credits, keeping earned highs and awards.
export function rebaseTalent(s) {
  const changes = new Map();
  function record(ids, delta) {
    for (const id of new Set(ids)) {
      if (!changes.has(id)) changes.set(id, []);
      changes.get(id).push(delta);
    }
  }
  for (const f of s.films)
    if (f.stage === "Library")
      record([f.writer, ...(f.cast || [])].filter((id) => typeof id === "number"), releaseDelta(f));
  for (const f of s.competition)
    if (f.done && f.crew) record(f.crew, f.power > 6500 ? 4 : -1);
  for (const p of s.people) {
    if (p.bio != null || p.retired || p.secondary) continue;
    const base = baseline(p.name, p.role);
    if (!base) continue;
    const deltas = changes.get(p.id) || [];
    const credits = p.credits.length;
    base.skill = rating(base.skill + credits);
    for (const delta of deltas) {
      base.pop = rating(base.pop + delta);
      base.rep = rating(base.rep + delta * 0.8);
      base.fee = Math.max(
        20,
        Math.min(6000, Math.round(base.fee * (1 + delta / 90))),
      );
    }
    for (const a of p.awards) {
      const delta =
        (a.show === "Golden Raspberry Awards" ? -1 : 1) * (a.win ? 3 : 1);
      base.rep = rating(base.rep + delta);
      base.fee = Math.max(20, Math.round(base.fee * (1 + delta * 0.02)));
    }
    if (credits || p.awards.length) {
      for (const field of ["skill", "pop", "rep", "fee"])
        base[field] = Math.max(p[field], base[field]);
    }
    // Preserve the existing retirement timeline and signed terms.
    for (const field of ["genre", "secondary", "skill", "pop", "rep", "fee"])
      p[field] = base[field];
  }
}
