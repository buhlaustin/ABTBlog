// Historical eligibility for newly generated productions.
// Festival pickups and rival slates use this; recorded historical credits stay intact.
import { TALENT_LIFESPAN } from "./talent-lifespan.js";
import { TALENT_FILMOGRAPHY } from "./talent-credits.js";
import { multiRoleSpec } from "./talent-history.js";
import { simDate } from "./history.js";

const MIN_AGE = { Actor: 8, Director: 18, Writer: 18, Producer: 18, Showrunner: 18 };

export function calendarYear(s, week = s?.week ?? 0) {
  return simDate(s, week).year;
}

export function lifespanFor(name) {
  return (name && TALENT_LIFESPAN[name]) || null;
}

export function talentAgeInYear(s, p, year = calendarYear(s)) {
  const span = lifespanFor(p?.name);
  if (span?.b) return year - span.b;
  if (!p || typeof p.age !== "number") return null;
  const startYear = s?.year || year;
  return p.age + Math.max(0, year - startYear);
}

export function careerStartYear(p) {
  if (!p) return null;
  const spec = multiRoleSpec(p.name);
  if (spec?.roles?.length) return Math.min(...spec.roles.map((r) => r.since));
  const credits = TALENT_FILMOGRAPHY[p.name];
  if (credits?.length) return Math.min(...credits.map((c) => c[1]));
  return null;
}

export function isDeceasedInYear(p, year) {
  const span = lifespanFor(p?.name);
  return Boolean(span?.d && year > span.d);
}

export function isBelowWorkingAge(s, p, year = calendarYear(s)) {
  const age = talentAgeInYear(s, p, year);
  if (age == null) return false;
  const min = MIN_AGE[p.role] ?? 16;
  return age < min;
}

export function isOutsideCareerWindow(s, p, year = calendarYear(s)) {
  if (!p) return true;
  if (p.debutWeek != null && p.debutWeek > (s?.week ?? 0) && !s?.rules?.available) return true;
  const start = careerStartYear(p);
  if (start != null && year < start) return true;
  return false;
}

export function feeFitsBudget(p, budget, role = p?.role) {
  if (!p) return false;
  const fee = Number(p.fee) || 20;
  const share = role === "Actor" ? 0.35 : role === "Director" ? 0.25 : 0.15;
  const cap = Math.max(80, Math.ceil((Number(budget) || 0) * share));
  // Tiny films cannot carry star quotes; mid-budget titles can still hire working directors.
  if ((budget || 0) < 800 && fee > 500) return false;
  if ((budget || 0) < 2500 && fee > 2500) return false;
  return fee <= Math.max(cap, role === "Writer" ? 80 : 200);
}

export function isTalentEligibleForNewWork(s, p, opts = {}) {
  if (!p) return false;
  const year = opts.year ?? calendarYear(s, opts.week ?? s.week);
  if (p.retired && !s?.rules?.available) return false;
  if (isDeceasedInYear(p, year)) return false;
  if (isBelowWorkingAge(s, p, year)) return false;
  if (isOutsideCareerWindow(s, p, year)) return false;
  if (opts.budget != null && !feeFitsBudget(p, opts.budget, opts.role || p.role)) return false;
  if (opts.requireFree) {
    if (p.job) return false;
    if (p.until > (s?.week ?? 0)) return false;
    if (p.options) return false;
    if (p.exclusive > (s?.week ?? 0)) return false;
  }
  return true;
}

export function eligibleTalentPool(s, role, opts = {}) {
  return (s.people || []).filter(
    (p) => p.role === role && isTalentEligibleForNewWork(s, p, { ...opts, role }),
  );
}

export function pickEligibleTalent(s, pool, rollFn) {
  if (!pool.length) return null;
  return pool[rollFn(s, pool.length)];
}

// Confirm a generated credit list is historically plausible. Does not mutate films.
export function creditListIsEligible(s, ids, opts = {}) {
  return (ids || []).every((id) => {
    if (typeof id !== "number") return true;
    return isTalentEligibleForNewWork(s, s.people?.[id], opts);
  });
}
