import { credits } from "./studios.js";
import { benchmarks } from "./benchmarks.js";
import { all, studio } from "./season.js";
import { news } from "./world.js";
import { money as dollars } from "./currency.js";

export const timelines = [
  ["historical", "Historical · live historical releases"],
  ["foundation", "Foundation · pre-start history, procedural post-start"],
  ["fictional", "Fictional · simulated films only"],
];
export const metrics = [
  "Worldwide",
  "Domestic",
  "International",
  "Adjusted worldwide",
  "Estimated admissions",
];
const archive = benchmarks
  .map(([title, year, gross, dom, reported, estimated], i) => ({
    id: "history" + i,
    title,
    year,
    gross,
    dom,
    origin: "Historical",
    studio: credits[i],
    reported,
    estimated: Boolean(estimated),
  }))
  .sort((a, b) => b.gross - a.gross);
// Both foundation and historical keep static archive strictly pre-start (< s.year);
// in historical mode, post-start releases enter live via s.competition with zero duplicates.
const cutoff = (s) => (s.timeline === "fictional" ? 0 : (s.year || 2026) - 1);
function score(x, metric, year) {
  switch (metric) {
    case "Domestic":
      return x.dom;
    case "International":
      return x.gross - x.dom;
    case "Adjusted worldwide":
      return Math.round(x.gross * 1.025 ** (year - x.year));
    case "Estimated admissions":
      return Math.round((x.gross * 100) / 1.025 ** (x.year - 2023));
    default:
      return x.gross;
  }
}
export function board(s, metric = "Worldwide", limit = Infinity) {
  const year = s.year + Math.floor(s.week / 52),
    end = cutoff(s, s.week);
  const rows = [...(s.customRecords ?? [])];
  for (const x of archive) {
    if (x.year <= end) rows.push(x);
    if (
      metric === "Worldwide" &&
      rows.length >= (s.customRecords?.length ?? 0) + limit
    )
      break;
  }
  for (const f of all(s)) {
    if (!(f.release <= s.week && f.dom + f.int > 0)) continue;
    rows.push({
      id: f.id,
      title: f.title + (f.manual ? " †" : ""),
      year: s.year + Math.floor(f.release / 52),
      origin: f.company == null ? "Your studio" : "Rivals",
      studio: studio(s, f),
      gross: f.dom + f.int,
      dom: f.dom,
    });
  }
  if (metric === "Worldwide")
    return rows.sort((a, b) => b.gross - a.gross).slice(0, limit);
  return rows
    .map((x) => ({ ...x, value: score(x, metric, year) }))
    .sort((a, b) => b.value - a.value);
}

export function track(s) {
  const l = (s.legacy ??= { wins: {}, history: [] });
  const rows = board(s, "Worldwide", 100),
    top = rows[0];
  if (l.week !== s.week) {
    l.previous = l.current ?? [];
    l.week = s.week;
  }
  l.current = rows.slice(0, 10).map((x) => x.id);
  const player = (x) => x.origin === "Your studio";
  const old = l.history.at(-1);
  if (top && old?.id !== top.id) {
    l.history.push({
      week: s.week,
      id: top.id,
      title: top.title,
      origin: top.origin,
      gross: top.gross,
    });
    if (old || player(top))
      news(
        s,
        "All-time worldwide #1 · " +
          top.title +
          " · " +
          dollars(top.gross) +
          (old ? " overtakes " + old.title : ""),
      );
  } else if (top) old.gross = top.gross;
  function win(key, ok) {
    if (!ok || Object.hasOwn(l.wins, key)) return;
    l.wins[key] = s.week;
    news(s, "Studio legacy · " + key);
  }
  const best = rows.find(player);
  const films = s.films.filter((f) => f.release <= s.week && f.weekly?.length);
  win("First theatrical release", films.length);
  win(
    "First profitable feature",
    s.films.some((f) => f.stage === "Library" && f.revenue > f.cost),
  );
  for (const [k, n] of [
    ["$100M", 100000],
    ["$500M", 500000],
    ["$1B", 1e6],
    ["$2B", 2e6],
    ["$3B", 3e6],
  ])
    win(
      k + " worldwide",
      films.some((f) => f.dom + f.int >= n),
    );
  win("Top 100", best);
  const count = rows.slice(0, 10).filter(player).length;
  for (const n of [1, 3, 5, 10]) win(n + " in the top 10", count >= n);
  win("World record", top && player(top));
  win("Entire top five", rows.length >= 5 && rows.slice(0, 5).every(player));
  for (const n of [50, 100]) win(n + " years in business", s.week >= 52 * n);
  const brands = new Map();
  for (const f of films)
    for (const id of f.brands || [])
      brands.set(id, (brands.get(id) || 0) + f.dom + f.int);
  win(
    "$10B franchise",
    [...brands.values()].some((n) => n >= 1e7),
  );
}
