import { releases } from "./calendar.js";
import { date } from "./world.js";
import { studioDisplayNameAt } from "./history.js";
import { reReleaseChartWeek, reReleaseLabel } from "./novux.js";
import { linkedPlayerFilm } from "./indie-auction.js";
import { resolveBuyer } from "./acquisition-buyers.js";

export function chartFilmTitle(s, x, h) {
  const linked = linkedPlayerFilm(s, x);
  if (linked && h.filmLink) return h.filmLink(linked);
  return h.esc(x?.title);
}

export function releaseCalendarHtml(s, n, h) {
  const items = releases(s)
    .filter((x) => x.release > s.week)
    .sort((a, b) => a.release - b.release);
  const rows = (n == null ? items : items.slice(0, n)).map((x) => [
    date(s, x.release),
    chartFilmTitle(s, x, h),
    h.esc(
      x.company != null && resolveBuyer(s, x.company)
        ? studioDisplayNameAt(s, resolveBuyer(s, x.company).label, x.release)
        : s.studio,
    ),
    x.genre,
  ]);
  return h.table("Premiere|Title|Studio|Genre", rows);
}

export function weeklyBoxOfficeHtml(s, n, h) {
  const items = [];
  for (const x of [...(s.competition || []), ...(s.films || [])]) {
    const rr = x.company == null ? reReleaseChartWeek(x, s.week) : null;
    if (rr) {
      items.push({ x, w: rr.entry, week: rr.weekNo, rr });
    } else if (x.weekly?.[s.week - x.release]) {
      items.push({ x, w: x.weekly.at(-1), week: x.weekly.length });
    }
  }
  items.sort((a, b) => b.w.total - a.w.total);
  const sliced = n == null ? items : items.slice(0, n);
  return h.table(
    "#|Film|Week|Domestic|Worldwide|Change",
    sliced.map(({ x, w, week, rr }, i) => [
      i + 1,
      chartFilmTitle(s, x, h) +
        (rr
          ? ' <span class="badge" title="' +
            h.esc(reReleaseLabel(x, rr.rr, rr.index)) +
            '">(Re-Release' +
            (rr.rr.edition && rr.rr.edition !== "Standard" ? " · " + h.esc(rr.rr.edition) : "") +
            ")</span>"
          : ""),
      week,
      h.money(w.dom || 0),
      h.money(w.total),
      w.change + "%",
    ]),
  );
}
