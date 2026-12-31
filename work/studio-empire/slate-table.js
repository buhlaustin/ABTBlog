// Production slate order and click-to-sort table for Dashboard / Productions.
// Scheduled week is film.release — the same field the Release Calendar writes
// when a booking is confirmed.

import { filmAudience } from "./audience.js";
import { activeReRelease } from "./novux.js";
import { money } from "./currency.js";

export const SLATE_SORT_COLUMNS = ["title", "stage", "progress", "spent", "receipts", "release"];

const DEV_STAGE_RANK = {
  Development: 1,
  Writing: 2,
  Review: 3,
  Casting: 4,
  Queued: 5,
  Filming: 6,
  Post: 7,
  Finishing: 8,
  Marketing: 9,
};

export function defaultSlateView() {
  return { sort: "default", dir: "asc" };
}

export function isInTheatersFilm(f) {
  return f?.stage === "In theaters";
}

export function scheduledReleaseWeek(f) {
  if (!f || isInTheatersFilm(f)) return null;
  if (f.release == null || f.release === "") return null;
  const week = Number(f.release);
  return Number.isFinite(week) ? week : null;
}

export function isScheduledSlateFilm(f) {
  return scheduledReleaseWeek(f) != null || f?.stage === "Scheduled";
}

export function slateGroup(f) {
  if (isInTheatersFilm(f)) return 0;
  if (isScheduledSlateFilm(f)) return 1;
  return 2;
}

export function releaseWeekNumber(week) {
  return ((((Number(week) % 52) + 52) % 52) + 1);
}

export function releaseWeekLabel(week) {
  return "Wk " + releaseWeekNumber(week);
}

function titleCmp(a, b) {
  return String(a?.title || "").localeCompare(String(b?.title || ""));
}

function stageRank(f) {
  return DEV_STAGE_RANK[f?.stage] || 0;
}

function weeksLeft(f) {
  const left = Number(f?.left);
  return Number.isFinite(left) ? left : 0;
}

function progressValue(f) {
  if (isInTheatersFilm(f)) return f?.weekly?.length || 0;
  if (f?.duration) return (Number(f.duration) - weeksLeft(f)) / Number(f.duration);
  return weeksLeft(f) ? 1 / (weeksLeft(f) + 1) : 0;
}

function releaseSortValue(f) {
  if (f?.release == null || f.release === "") return Number.POSITIVE_INFINITY;
  const week = Number(f.release);
  return Number.isFinite(week) ? week : Number.POSITIVE_INFINITY;
}

function compareTheatersDefault(a, b) {
  return titleCmp(a, b);
}

function compareScheduledDefault(a, b) {
  const aw = scheduledReleaseWeek(a);
  const bw = scheduledReleaseWeek(b);
  const aWeek = aw == null ? Number.POSITIVE_INFINITY : aw;
  const bWeek = bw == null ? Number.POSITIVE_INFINITY : bw;
  if (aWeek !== bWeek) return aWeek - bWeek;
  return titleCmp(a, b);
}

function compareDevelopmentDefault(a, b) {
  const rank = stageRank(b) - stageRank(a);
  if (rank) return rank;
  const left = weeksLeft(a) - weeksLeft(b);
  if (left) return left;
  return titleCmp(a, b);
}

export function compareSlateDefault(a, b) {
  const group = slateGroup(a) - slateGroup(b);
  if (group) return group;
  if (slateGroup(a) === 0) return compareTheatersDefault(a, b);
  if (slateGroup(a) === 1) return compareScheduledDefault(a, b);
  return compareDevelopmentDefault(a, b);
}

export function compareSlateColumn(a, b, key, dir = "asc") {
  const sign = dir === "desc" ? -1 : 1;
  let cmp = 0;
  if (key === "title") cmp = titleCmp(a, b);
  else if (key === "stage") cmp = String(a?.stage || "").localeCompare(String(b?.stage || ""));
  else if (key === "progress") cmp = progressValue(a) - progressValue(b);
  else if (key === "spent") cmp = (Number(a?.cost) || 0) - (Number(b?.cost) || 0);
  else if (key === "receipts") cmp = (Number(a?.revenue) || 0) - (Number(b?.revenue) || 0);
  else if (key === "release") cmp = releaseSortValue(a) - releaseSortValue(b);
  if (cmp) return cmp * sign;
  return titleCmp(a, b);
}

export function sortSlate(films, view = defaultSlateView()) {
  const list = Array.isArray(films) ? [...films] : [];
  const theaters = list.filter(isInTheatersFilm);
  const rest = list.filter((f) => !isInTheatersFilm(f));
  const sort = SLATE_SORT_COLUMNS.includes(view?.sort) ? view.sort : "default";
  if (sort === "default") {
    theaters.sort(compareTheatersDefault);
    rest.sort((a, b) => {
      const group = slateGroup(a) - slateGroup(b);
      if (group) return group;
      if (slateGroup(a) === 1) return compareScheduledDefault(a, b);
      return compareDevelopmentDefault(a, b);
    });
  } else {
    const dir = view?.dir === "desc" ? "desc" : "asc";
    const cmp = (a, b) => compareSlateColumn(a, b, sort, dir);
    theaters.sort(cmp);
    rest.sort(cmp);
  }
  return [...theaters, ...rest];
}

export function nextSlateSort(view, clicked) {
  if (clicked === "default") return defaultSlateView();
  const key = SLATE_SORT_COLUMNS.includes(clicked) ? clicked : "title";
  const current = view?.sort || "default";
  const dir = view?.dir === "desc" ? "desc" : "asc";
  if (current === key) {
    if (dir === "asc") return { sort: key, dir: "desc" };
    return defaultSlateView();
  }
  return { sort: key, dir: "asc" };
}

function stageCell(f) {
  return f.event ? "⚠ Decision" : f.hold ? "On hold" : f.stage;
}

function progressCell(f) {
  if (f.left) {
    return (
      '<progress max="' +
      f.duration +
      '" value="' +
      (f.duration - f.left) +
      '"></progress> ' +
      f.left +
      " wk"
    );
  }
  if (f.stage === "In theaters") {
    return activeReRelease(f)
      ? "Re-release · wk " + (activeReRelease(f).weekly?.length || 1)
      : (f.weekly?.length || 0) + " wk";
  }
  const week = scheduledReleaseWeek(f);
  if (week != null) return "Releases " + releaseWeekLabel(week);
  return "—";
}

function sortHeader(label, column, view, btn) {
  const active = view?.sort === column;
  const dir = active ? (view.dir === "desc" ? "desc" : "asc") : "";
  const arrow = !active ? "" : dir === "desc" ? " ▼" : " ▲";
  const aria = !active ? "none" : dir === "desc" ? "descending" : "ascending";
  return (
    '<th scope="col" aria-sort="' +
    aria +
    '">' +
    btn(label + arrow, "slateSort", column, "slate-sort" + (active ? " selected" : "")) +
    "</th>"
  );
}

export function slateTableHtml(films, view, h) {
  const { btn, filmLink, esc } = h;
  const rows = sortSlate(films, view);
  if (!rows.length) return "<p>No entries yet.</p>";
  const current = view || defaultSlateView();
  const toolbar =
    current.sort && current.sort !== "default"
      ? '<div class="slate-sort-bar">' + btn("Default sort", "slateSort", "default", "slate-sort-default") + "</div>"
      : "";
  return (
    toolbar +
    '<div class="scroll slate-table"><table data-slate-table><thead><tr>' +
    sortHeader("Production", "title", current, btn) +
    "<th>Audience</th>" +
    sortHeader("Stage", "stage", current, btn) +
    sortHeader("Progress", "progress", current, btn) +
    sortHeader("Spent", "spent", current, btn) +
    sortHeader("Receipts", "receipts", current, btn) +
    sortHeader("Release", "release", current, btn) +
    "</tr></thead><tbody>" +
    rows
      .map(
        (f) =>
          "<tr><td>" +
          filmLink(f) +
          "</td><td>" +
          esc(filmAudience(f)) +
          "</td><td>" +
          stageCell(f) +
          "</td><td>" +
          progressCell(f) +
          "</td><td>" +
          money(f.cost) +
          "</td><td>" +
          money(f.revenue) +
          "</td><td>" +
          (f.release != null ? releaseWeekLabel(f.release) : "—") +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
