import { configure } from "./sandbox.js";
import { migrate } from "./calendar.js";
export const genres = [
  "Drama",
  "Horror",
  "Comedy",
  "Thriller",
  "Action",
  "Fantasy",
];
export const rivals = [
  "Juniper",
  "Silver City",
  "Orbit",
  "Vesper",
  "Beacon",
  "Night Ferry",
];
export const clamp = (x) => Math.min(100, Math.max(0, Math.round(x)));
export const sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
export const random = (s) =>
  (s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0) / 4294967296;
export const roll = (s, n) => Math.floor(random(s) * n);
const pick = (s, a) => a[roll(s, a.length)];
export const date = (s, w = s.week) =>
  s.year + Math.floor(w / 52) + " · W" + String((w % 52) + 1).padStart(2, "0");
export function check(ok, message = "Unavailable at this stage") {
  if (!ok) throw Error(message);
}
export function num(x, min = 0, max = 100000) {
  x = Number(x);
  check(
    Number.isInteger(x) && x >= min && x <= max,
    "Enter a whole number from " + min + " to " + max,
  );
  return x;
}
export function name(x) {
  check(
    typeof x === "string" && x.trim() && x.length <= 300,
    "Please complete the text fields",
  );
  return x.trim();
}
export function news(s, text) {
  // Preserve pre-publication archives. New private notices stay on the rolling wire.
  s.news.unshift({ week: s.week, text });
  s.news.length = Math.min(s.news.length, 150);
}
export function refresh(s) {
  const writers = s.people.filter((p) => p.role === "Writer" && !p.retired);
  s.market = Array.from({ length: writers.length ? 7 : 0 }, () => {
    const writer = writers[roll(s, writers.length)].id,
      genre = pick(s, genres),
      budget = 500 + roll(s, 8) * 500 + genres.indexOf(genre) ** 2 * 200;
    const script = clamp(s.people[writer].skill * 0.6 + roll(s, 48));
    return {
      id: ++s.seq,
      title: title(s),
      writer,
      genre,
      budget,
      script,
      price: 40 + script * 2 + roll(s, 95),
      potential: clamp(script + roll(s, 41) - 20),
      premise:
        pick(s, [
          "A runaway juror",
          "A double agent",
          "A widowed pilot",
          "A washed-up musician",
          "A small-town mayor",
        ]) +
        " " +
        pick(s, [
          "finds a letter from tomorrow.",
          "must vanish before sunrise.",
          "inherits a haunted hotel.",
          "tries to stop a wedding.",
          "wakes up on a missing ship.",
        ]),
    };
  });
}
export const title = (s) =>
  pick(s, [
    "Quiet",
    "Last",
    "Crimson",
    "Midnight",
    "Hidden",
    "Neon",
    "Paper",
    "Glass",
    "Cold",
    "Wild",
    "Little",
    "Dead",
    "Broken",
    "Saint",
  ]) +
  " " +
  pick(s, [
    "Harbor",
    "Summer",
    "Ghosts",
    "Signal",
    "Valley",
    "Ashes",
    "Rain",
    "County",
    "Water",
    "Run",
    "Echo",
    "Hearts",
    "Ridge",
    "Mercy",
  ]);
export function create(o, seed = Date.now() >>> 0) {
  const level = num(o.level, 0, 2),
    cash =
      o.mode === "Sandbox"
        ? num(o.cash, 0, 100000000)
        : Math.round(num(o.cash, 1000, 200000) * [1.25, 1, 0.75][level]);
  const s = {
    version: 1,
    seed,
    studio: name(o.studio),
    producer: name(o.producer),
    timeline: ["historical", "fictional"].includes(o.timeline)
      ? o.timeline
      : "foundation",
    year: num(o.year, 1900, 2200),
    cash,
    level,
    week: 0,
    seq: 0,
    rep: 0,
    debt: 0,
    films: [],
    brands: [],
    news: [],
    ledger: [[0, "Capital", cash, 0]],
    people: [],
    competition: [],
    demand: genres.map((_, i) => 80 + ((seed >>> (i * 4)) % 41)),
    companies: rivals
      .slice(0, 4 + level)
      .map((label) => ({ label, gross: 0, brands: [] })),
  };
  for (let id = 0; id < 80; id++) {
    const skill = 30 + roll(s, 70),
      pop = roll(s, 90);
    s.people.push({
      id,
      role: id < 16 ? "Writer" : id < 32 ? "Director" : "Actor",
      name:
        "Mira Theo Jules Ari Sam Rina Ellis Devon Lena Sol Remy Noor Cass Cleo Finn Kit".split(
          " ",
        )[id % 16] +
        " " +
        "Park Bell Vega Ives Khan Mori Nash West Lane Reed Soto Fox Shah Snow Day Cole".split(
          " ",
        )[(Math.floor(id / 16) * 3 + id) % 16],
      age: 22 + roll(s, 40),
      skill,
      pop,
      rep: roll(s, 60),
      reliable: 50 + roll(s, 51),
      genre: pick(s, genres),
      fee: 20 + Math.round((skill + pop * 2) ** 2 / (id < 16 ? 220 : 65)),
      until: 0,
      credits: [],
      awards: [],
      gross: 0,
      options: 0,
    });
  }
  refresh(s);
  news(s, "Rights market open. New scripts every eight weeks.");
  s.mode = "Career";
  migrate(s);
  return o.mode === "Sandbox" ? configure(s, o) : s;
}
