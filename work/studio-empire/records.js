import { all, participants, studio } from "./season.js";
import { news, clamp } from "./world.js";
import { money } from "./currency.js";
export function rankings(s, year) {
  const groups = new Map();
  const rows = {};
  function add(category, id, label, value) {
    (rows[category] ??= []).push({ id, label, value });
  }
  function tally(type, id, label, f, awards) {
    const k = type + id;
    if (!groups.has(k))
      groups.set(k, { type, id, label, gross: 0, net: 0, wins: 0 });
    const g = groups.get(k);
    if (f.manual && !g.label.endsWith(" †")) g.label += " †";
    g.gross += f.dom + f.int;
    g.net += f.revenue - f.cost;
    g.wins += awards;
  }
  for (const f of all(s)) {
    if (
      !(f.release <= s.week) ||
      (year != null && Math.floor(f.release / 52) !== year)
    )
      continue;
    const gross = f.dom + f.int,
      net = f.revenue - f.cost,
      st = studio(s, f),
      label = f.title + (f.manual ? " †" : "") + " · " + st;
    if (gross) add("Worldwide", f.id, label, gross);
    if (f.dom) add("Domestic", f.id, label, f.dom);
    if (f.int) add("International", f.id, label, f.int);
    const opening = f.weekly[0]?.total || 0;
    if (opening) add("Opening", f.id, label, opening);
    if (f.budget) add("Budget", f.id, label, f.budget);
    if (f.weekly.length) add("Weeks in theaters", f.id, label, f.weekly.length);
    if (f.honors) add("Film awards", f.id, label, f.honors);
    if (f.done || f.stage === "Library")
      add(net < 0 ? "Largest loss" : "Profit", f.id, label, Math.abs(net));
    tally("Studio", f.company ?? -1, st, f, f.honors || 0);
    for (const i of f.brands || [])
      if (s.brands[i]) tally("Franchise", i, s.brands[i].title, f, 0);
    if (f.company != null && s.companies[f.company]) {
      const b = (s.companies[f.company].brands || []).find(
        (x) => f.title === x.title || f.title.startsWith(x.title + " "),
      );
      if (b) tally("Franchise", studio(s, f) + b.title, b.title, f, 0);
    }
    for (const i of participants(f)) {
      const p = s.people[i];
      if (!p) continue;
      tally(
        p.role,
        i,
        p.name,
        f,
        p.awards.filter(
          (a) => a.win && a.film === f.id && !a.show.includes("Raspberry"),
        ).length,
      );
    }
  }
  for (const g of groups.values()) {
    add(g.type + " gross", g.id, g.label, g.gross);
    if (g.type === "Studio") add("Studio profit", g.id, g.label, g.net);
    else if (g.wins) add(g.type + " awards", g.id, g.label, g.wins);
  }
  for (const list of Object.values(rows))
    list.sort((a, b) => b.value - a.value);
  return rows;
}
export const recordValue = (key, value) =>
  /awards|Weeks in theaters/.test(key) ? value.toLocaleString() : money(value);
export function milestones(s) {
  for (const [key, [top]] of Object.entries(rankings(s))) {
    const old = s.records[key];
    if (old && old.value >= top.value) continue;
    s.records[key] = top;
    if (old?.id === top.id) {
      s.milestones[old.index].value = top.value;
      top.index = old.index;
      continue;
    }
    top.index = s.milestones.length;
    s.milestones.push({ week: s.week, key, ...top });
    news(
      s,
      "Simulated industry record · " +
        key +
        " · " +
        top.label +
        " · " +
        recordValue(key, top.value),
    );
    if (key === "Worldwide" && top.id > 0) s.rep = clamp(s.rep + 2);
  }
}
