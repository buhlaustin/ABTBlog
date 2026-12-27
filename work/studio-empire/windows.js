import { releases } from "./calendar.js";
import { check, num, date, monthIndex, news, clamp } from "./world.js";
import { checkReleaseEligibility, updateBookingReleaseWeek } from "./distribution.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { canonicalAudience } from "./audience.js";
export const profiles = {
  Horror: [90, 88, 85, 95, 95, 100, 100, 105, 118, 145, 105, 90],
  Drama: [106, 104, 97, 94, 94, 96, 98, 96, 108, 112, 117, 124],
  Action: [90, 94, 98, 100, 112, 119, 124, 112, 96, 96, 105, 116],
  Fantasy: [95, 92, 99, 101, 108, 116, 119, 110, 94, 100, 113, 124],
  Comedy: [98, 110, 99, 100, 106, 111, 112, 105, 95, 98, 110, 120],
  Thriller: [98, 95, 99, 98, 100, 102, 103, 99, 112, 118, 110, 104],
  "Sci-Fi": [92, 94, 102, 104, 114, 118, 122, 108, 96, 100, 112, 122],
  Superhero: [92, 104, 106, 114, 126, 120, 124, 106, 94, 98, 116, 120],
  Animation: [96, 95, 104, 106, 112, 122, 120, 108, 94, 98, 122, 126],
  Musical: [96, 104, 100, 98, 102, 106, 106, 100, 98, 102, 118, 128],
  Western: [100, 98, 98, 98, 102, 104, 104, 102, 104, 108, 110, 114],
  Sports: [102, 104, 106, 104, 104, 106, 106, 104, 106, 108, 114, 112],
  Biopic: [106, 104, 96, 94, 94, 96, 98, 96, 108, 114, 120, 126],
  Mystery: [102, 100, 98, 98, 98, 100, 100, 100, 108, 116, 114, 112],
  Crime: [102, 100, 100, 98, 100, 102, 102, 102, 108, 112, 112, 110],
  War: [104, 100, 98, 98, 106, 102, 104, 100, 104, 108, 120, 122],
  "Historical Epic": [104, 100, 98, 98, 104, 104, 104, 98, 106, 112, 122, 126],
  Disaster: [92, 94, 100, 104, 118, 122, 124, 112, 96, 98, 106, 114],
  Satire: [102, 104, 100, 98, 100, 102, 102, 100, 106, 112, 114, 116],
  Documentary: [106, 104, 106, 108, 104, 100, 98, 98, 104, 110, 116, 118],
  Christmas: [83, 80, 80, 80, 80, 82, 83, 82, 85, 95, 125, 145],
  Romance: [99, 130, 100, 95, 96, 99, 98, 94, 98, 99, 110, 118],
  Family: [100, 97, 103, 106, 109, 119, 123, 116, 94, 100, 117, 130],
};
const events = {
  0: ["New Year", "Comedy", "Family"],
  6: ["Valentine’s Day", "Romance", "Comedy"],
  11: ["Spring break", "Family", "Comedy"],
  21: ["Memorial Day", "Action", "Fantasy"],
  24: ["Summer vacation", "Family", "Action"],
  26: ["Independence Day", "Action"],
  35: ["Labor Day", "Comedy"],
  43: ["Halloween", "Horror", "Thriller"],
  46: ["Thanksgiving", "Family", "Drama"],
  50: ["Christmas", "Christmas", "Family", "Fantasy"],
  51: ["New Year", "Comedy", "Drama"],
};
export function seasonal(s, f, w) {
  const week = w % 52,
    m = monthIndex(w),
    [event, ...strong] = events[week] || [""];
  const factor = (g) => {
    const base = (profiles[g]?.[m] ?? 100) / 100;
    const peak = strong.includes(g) ? Math.max(base, 1.25) : base;
    return 0.4 * peak + 0.6 * (1 + (base - 1) * 0.85);
  };
  let value = factor(f.genre);
  if (profiles[f.secondary]) value = value * 0.7 + factor(f.secondary) * 0.3;
  if (canonicalAudience(f.audience) === "Families") value = value * 0.75 + factor("Family") * 0.25;
  if (profiles[f.theme]) value = value * 0.45 + factor(f.theme) * 0.55;
  return { event, season: s.rules?.noSeasons ? 1 : value };
}
export function target(s, f) {
  const r = s.plans.find((x) => !x.closed && x.film === f.id);
  return {
    week: f.release ?? r?.due ?? f.targetWeek,
    public: !!(f.release || r?.public || f.announced),
  };
}
export function windowInfo(s, f, w) {
  const { event, season } = seasonal(s, f, w);
  let pressure = 0,
    direct = 0,
    close = false;
  const titles = [];
  for (const x of releases(s)) {
    if (x.id === f.id || x.stage === "Cancelled" || x.strategy === "Streaming")
      continue;
    // Unfinished plans inform forecasts, never actual ticket sales.
    if (
      !x.release &&
      (w <= s.week || (f.company != null && !target(s, x).public))
    )
      continue;
    const opening = x.release ?? target(s, x).week;
    if (opening == null) continue;
    const age = w - opening;
    const shared = f.brands?.some((i) => x.brands?.includes(i));
    if (shared && Math.abs(age) < 8) close = true;
    if (age < -1 || age > 6 || (age > 1 && (x.done || x.stage === "Library")))
      continue;
    const match =
      x.genre === f.genre || x.secondary === f.genre || x.genre === f.secondary;
    const same =
      canonicalAudience(x.audience) &&
      canonicalAudience(x.audience) === canonicalAudience(f.audience);
    const strength = Math.min(
      1,
      ((x.ads || x.campaign || 0) +
        (x.budget || 0) / 3 +
        (age > 0 ? x.weekly?.at(-1)?.total || 0 : 0)) /
        40000 +
        (x.brands?.length ? s.brands[x.brands[0]]?.recognition / 200 || 0 : 0),
    );
    if (age > 1 && strength < 0.3) continue;
    const overlap =
      0.07 +
      (match ? 0.17 : 0) +
      (same ? 0.12 : 0) +
      (shared ? 0.34 : 0) +
      strength * 0.12;
    pressure += overlap * (age === 0 ? 1 : 0.55 ** Math.abs(age));
    if (match || same || shared) direct++;
    titles.push(x.title);
  }
  const activeStudios = Math.max(5, (s.companies || []).filter((c) => !c.acquired).length);
  const scaledPressure = pressure * (5 / activeStudios);
  const penalty =
    s.rules?.noCompetition || f.strategy === "Streaming"
      ? 1
      : 1 + Math.min(1.8, scaledPressure);
  return {
    season,
    event,
    direct,
    titles,
    penalty,
    close,
    score: season / penalty,
  };
}
export function moveDate(s, f, w, strict = false, opts = {}) {
  if (f.original)
    check(w >= s.empire.service.launch, "Schedule after platform launch");
  if (
    f &&
    f.strategy !== "Streaming" &&
    !f.original &&
    (f.release != null || f.heldBooking) &&
    !opts.allowConflicts
  ) {
    const eligibility = checkReleaseEligibility(s, f, w, f.strategy);
    check(eligibility.ok, eligibility.reasons?.[0] || "This date conflicts with a distribution agreement");
    if (eligibility.formatNotes?.length) f.formatBookingNotes = eligibility.formatNotes;
  }
  const previous = f.release ?? f.targetWeek ?? w;
  const syncedIntl = f.intlRelease == null || f.intlRelease === f.release;
  const shift = w - previous;
  if (shift > 0) f.delayed = s.week + 1;
  for (const spot of f.spots || []) {
    if (spot.week <= s.week) continue;
    const shifted = spot.week + shift;
    const fixed =
      spot.kind === "Super Bowl" || spot.kind === "Convention appearance";
    if (strict) {
      check(shifted > s.week, "A campaign would move into the past");
      check(
        spot.kind !== "Super Bowl" || shifted % 52 === 5,
        "Use Move booking to keep event dates",
      );
      check(
        spot.kind !== "Convention appearance" ||
          [14, 28, 40].includes(shifted % 52),
        "Use Move booking to keep event dates",
      );
    }
    if (!strict && fixed) {
      if (spot.week <= w) continue;
      news(
        s,
        f.title +
          " · " +
          spot.kind +
          " replaced by opening-week TV advertising",
      );
      spot.kind = "TV advertising";
      spot.week = w;
      spot.reach = clamp(Math.sqrt(spot.cost) * 2.5);
      spot.gain = Math.ceil(spot.reach * 0.35);
    } else spot.week = Math.max(s.week + 1, shifted);
  }
  const r = s.plans.find((x) => x.film === f.id && !x.closed);
  if (r) r.due = w;
  f.announced = w;
  f.release = w;
  f.confirmed = w;
  f.unscheduled = false;
  if (syncedIntl || opts.intlRelease == null) f.intlRelease = opts.intlRelease ?? w;
  else if (opts.intlRelease != null) f.intlRelease = opts.intlRelease;
  f.left = w - s.week;
  f.duration = (f.duration ?? w - shift - s.week) + shift;
  updateBookingReleaseWeek(s, f.id, w, "Booked");
}
export function planDate(s, f, w, announce, theme, opts = {}) {
  check(
    f &&
      !isSoldStudioFilm(f) &&
      !["Cancelled", "Library", "In theaters", "Streaming"].includes(f.stage) &&
      (f.release == null || f.release > s.week),
  );
  const old = target(s, f),
    r = s.plans.find((x) => x.film === f.id && !x.closed);
  if (old.week && w > old.week) f.delayed = s.week + 1;
  if (old.public && w > old.week && !s.rules?.promises) {
    s.trust = clamp(s.trust - 6);
    for (const i of f.brands) {
      const b = s.brands[i];
      b.confidence = clamp((b.confidence ?? 50) - 6);
    }
  }
  if (theme != null) {
    check(["", "Christmas", "Romance", "Family"].includes(theme));
    f.theme = theme;
  }
  if (f.release) moveDate(s, f, w, false, opts);
  else {
    f.targetWeek = w;
    f.unscheduled = false;
    if (opts.intlRelease != null) f.intlRelease = opts.intlRelease;
    else if (f.intlRelease == null) f.intlRelease = w;
  }
  if (r) {
    r.due = w;
    r.public = old.public || announce;
  }
  if (old.public || announce) {
    f.announced = w;
    news(
      s,
      f.title +
        " · " +
        (old.public && w > old.week ? "Delayed to " : "Announced for ") +
        date(s, w),
    );
  }
}
export const future = (s, n) =>
  s.week + num(n, 1, Number.MAX_SAFE_INTEGER - s.week);
export function checkDates(s) {
  let stop = false;
  for (const f of s.films) {
    if (f.release || f.stage === "Cancelled") continue;
    const { week, public: published } = target(s, f);
    if (week === s.week) f.delayed = s.week;
    if (week - s.week === 4 || week === s.week) {
      news(
        s,
        f.title +
          " · " +
          (week === s.week ? "Target missed" : "Four weeks to target") +
          " · " +
          f.stage +
          " · review release date",
      );
      if (
        week === s.week &&
        published &&
        !s.rules?.promises &&
        !s.plans.some((r) => r.film === f.id)
      )
        s.trust = clamp(s.trust - 5);
      stop = true;
    }
  }
  return stop;
}
