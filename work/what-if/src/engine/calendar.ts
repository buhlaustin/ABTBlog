import { END_AGE, START_AGE } from "./types";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** Fictional calendar: fall of 2018 at age 18 */
const BASE_YEAR = 2018;

export function ageFromMonth(monthIndex: number): number {
  return START_AGE + Math.floor(monthIndex / 12);
}

export function formatDate(monthIndex: number): string {
  const m = ((monthIndex % 12) + 12) % 12;
  const year = BASE_YEAR + Math.floor(monthIndex / 12);
  const age = ageFromMonth(monthIndex);
  return `${MONTHS[m]} ${year} · Age ${age}`;
}

export function shortDate(monthIndex: number): string {
  const m = ((monthIndex % 12) + 12) % 12;
  const year = BASE_YEAR + Math.floor(monthIndex / 12);
  return `${MONTHS[m].slice(0, 3)} ${year}`;
}

export function isTimelineComplete(monthIndex: number): boolean {
  return ageFromMonth(monthIndex) >= END_AGE;
}