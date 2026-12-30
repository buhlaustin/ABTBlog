import { num, clamp, roll } from "./world.js";

export const RUNTIME_MIN = 70;
export const RUNTIME_MAX = 210;
export const RUNTIME_DEFAULT = 110;

const GENRE_RUNTIME = {
  Documentary: 92,
  Horror: 96,
  Animation: 98,
  Comedy: 102,
  Romance: 108,
  Satire: 102,
  Thriller: 108,
  Mystery: 108,
  Western: 110,
  Sports: 112,
  Drama: 112,
  Crime: 114,
  Musical: 116,
  Action: 118,
  Disaster: 118,
  Biopic: 120,
  "Sci-Fi": 122,
  Fantasy: 124,
  War: 126,
  Superhero: 128,
  "Historical Epic": 142,
};

export function defaultRuntimeForGenre(genre) {
  return GENRE_RUNTIME[genre] ?? RUNTIME_DEFAULT;
}

function asMinutes(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

export function finalizedRuntimeMinutes(f) {
  return asMinutes(f?.runtime) ?? asMinutes(f?.recut);
}

export function displayRuntimeMinutes(f) {
  const finalized = finalizedRuntimeMinutes(f);
  if (finalized) return finalized;
  if (f?.genre) return defaultRuntimeForGenre(f.genre);
  return null;
}

export function filmRuntimeLabel(f) {
  const minutes = displayRuntimeMinutes(f);
  return minutes ? minutes + " min" : "";
}

export function formatRuntimeHoursMinutes(value) {
  const minutes = asMinutes(value);
  if (!minutes) return "—";
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  const hourPart = hours === 0 ? "" : hours === 1 ? "1 hour" : hours + " hours";
  const minutePart = rem === 0 ? "" : rem === 1 ? "1 minute" : rem + " minutes";
  if (hourPart && minutePart) return hourPart + " " + minutePart;
  return hourPart || minutePart;
}

export function runtimeSubmitted(value) {
  return value != null && value !== "";
}

export function applyChosenRuntime(s, f, raw, { recut = false } = {}) {
  const minutes = num(raw, RUNTIME_MIN, RUNTIME_MAX);
  f.runtime = minutes;
  if (recut) f.recut = minutes;
  // Recut keeps the original re-edit swing. Choosing runtime at post only
  // applies the existing distance-from-110 quality effect.
  const swing = recut ? roll(s.empire || s, 11) - 3 : 0;
  f.quality =
    f.override?.quality ??
    clamp((f.quality || 0) + swing - Math.abs(minutes - RUNTIME_DEFAULT) / 12);
  return minutes;
}
