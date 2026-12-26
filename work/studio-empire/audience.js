// Canonical target-audience labels for films. UI, simulation, and saves all
// share these helpers so Teen/Family aliases and missing values never collapse
// a Families or Teens picture into Adults.
export const AUDIENCES = ["Adults", "Teens", "Families"];

const ALIASES = {
  adult: "Adults",
  adults: "Adults",
  general: "Adults",
  teen: "Teens",
  teens: "Teens",
  "young adult": "Teens",
  "young adults": "Teens",
  family: "Families",
  families: "Families",
};

export function canonicalAudience(value) {
  if (value == null || value === "") return null;
  const key = String(value).trim().toLowerCase();
  return ALIASES[key] || null;
}

export function inferAudience({ genre, rating } = {}) {
  if (rating === "R" || rating === "NC-17") return "Adults";
  if (genre === "Animation" || rating === "G" || rating === "PG") return "Families";
  return "Adults";
}

export function resolveAudience(source, extras = {}) {
  if (source && typeof source === "object") {
    return (
      canonicalAudience(source.audience) ||
      inferAudience({
        genre: source.genre ?? extras.genre,
        rating: source.rating ?? extras.rating,
      })
    );
  }
  return canonicalAudience(source) || inferAudience(extras);
}

export const filmAudience = (film) => resolveAudience(film);

export function audiencesMatch(a, b) {
  const left = canonicalAudience(a) || (typeof a === "object" ? filmAudience(a) : null);
  const right = canonicalAudience(b) || (typeof b === "object" ? filmAudience(b) : null);
  return !!left && left === right;
}

export function migrateAudiences(s) {
  if (!s) return s;
  for (const film of s.films || []) {
    if (film) film.audience = resolveAudience(film);
  }
  for (const film of s.competition || []) {
    if (!film) continue;
    const canon = canonicalAudience(film.audience);
    if (canon) film.audience = canon;
  }
  for (const script of s.market || []) {
    if (script) script.audience = resolveAudience(script);
  }
  for (const listing of s.markets || []) {
    if (listing) listing.audience = resolveAudience(listing);
  }
  return s;
}
