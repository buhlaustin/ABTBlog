// Founder birth month/year and live age from the in-game 52-week calendar.
import { check, monthIndex, num } from "./world.js";

export const BIRTH_MONTHS = [
  [1, "January"],
  [2, "February"],
  [3, "March"],
  [4, "April"],
  [5, "May"],
  [6, "June"],
  [7, "July"],
  [8, "August"],
  [9, "September"],
  [10, "October"],
  [11, "November"],
  [12, "December"],
];

export const BIRTH_MONTH_SHORT = [
  "",
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const DEFAULT_FOUNDER_AGE = 26;
export const MIN_BIRTH_YEAR = 1800;

export function defaultBirthYear(startYear) {
  const year = Number(startYear);
  const start = Number.isInteger(year) ? year : 2026;
  return start - DEFAULT_FOUNDER_AGE;
}

export function defaultBirthMonth() {
  return 1;
}

// Same month/year the header calendar uses (world.date / history.simDate).
export function gameCalendar(s, week = s?.week ?? 0) {
  const startYear = Number(s?.year) || 2026;
  const w = Number(week) || 0;
  return {
    year: startYear + Math.floor(w / 52),
    month: monthIndex(w) + 1,
  };
}

function asInt(value) {
  if (value === "" || value == null) return null;
  const n = Number(value);
  return Number.isInteger(n) ? n : null;
}

export function readFounderBirth(s) {
  const month = asInt(s?.career?.birthMonth ?? s?.birthMonth);
  const year = asInt(s?.career?.birthYear ?? s?.birthYear);
  if (month == null || year == null) return null;
  if (month < 1 || month > 12) return null;
  return { birthMonth: month, birthYear: year };
}

export function hasFounderBirth(s) {
  return readFounderBirth(s) != null;
}

export function canEditFounderBirth(s) {
  return !hasFounderBirth(s) || s?.mode === "Sandbox";
}

export function founderAge(s, week = s?.week ?? 0) {
  const birth = readFounderBirth(s);
  if (!birth) return null;
  const { year, month } = gameCalendar(s, week);
  return year - birth.birthYear - (month < birth.birthMonth ? 1 : 0);
}

export function formatFounderBirth(s) {
  const birth = readFounderBirth(s);
  if (!birth) return null;
  return BIRTH_MONTH_SHORT[birth.birthMonth] + " " + birth.birthYear;
}

export function formatFounderAge(s, week = s?.week ?? 0) {
  const age = founderAge(s, week);
  const born = formatFounderBirth(s);
  if (age == null || !born) return null;
  return age + " (Born " + born + ")";
}

export function validateFounderBirth(birthMonth, birthYear, startYear) {
  const month = num(birthMonth, 1, 12);
  const year = num(birthYear, MIN_BIRTH_YEAR, 2199);
  const start = num(startYear, 1900, 2200);
  check(year < start, "Birth year must be before the starting year");
  return { birthMonth: month, birthYear: year };
}

export function resolveSetupBirth(o, startYear) {
  const start = Number(startYear);
  const monthRaw = o?.birthMonth;
  const yearRaw = o?.birthYear;
  const monthMissing = monthRaw === "" || monthRaw == null;
  const yearMissing = yearRaw === "" || yearRaw == null;
  if (monthMissing && yearMissing) {
    return {
      birthMonth: defaultBirthMonth(),
      birthYear: defaultBirthYear(start),
    };
  }
  return validateFounderBirth(
    monthMissing ? defaultBirthMonth() : monthRaw,
    yearMissing ? defaultBirthYear(start) : yearRaw,
    start,
  );
}

export function applyFounderBirth(s, birthMonth, birthYear) {
  const birth = validateFounderBirth(birthMonth, birthYear, s.year);
  if (!s.career || typeof s.career !== "object") s.career = {};
  s.career.birthMonth = birth.birthMonth;
  s.career.birthYear = birth.birthYear;
  s.birthMonth = birth.birthMonth;
  s.birthYear = birth.birthYear;
  return birth;
}

export function syncFounderBirth(s) {
  if (!s) return null;
  const birth = readFounderBirth(s);
  if (!birth) return null;
  if (!s.career || typeof s.career !== "object") s.career = {};
  s.career.birthMonth = birth.birthMonth;
  s.career.birthYear = birth.birthYear;
  s.birthMonth = birth.birthMonth;
  s.birthYear = birth.birthYear;
  return birth;
}

export function setFounderBirth(s, d = {}) {
  check(canEditFounderBirth(s), "Birth month and year can be set here when they are missing, or anytime in Sandbox Mode");
  return applyFounderBirth(s, d.birthMonth, d.birthYear);
}
