// Life & Career Retrospective view (Personal Career -> Retrospective).
import {
  RETRO_CATEGORIES,
  RETRO_FILTERS,
  buildRetrospective,
  careerNumbers,
  filterRetrospectiveEvents,
  groupByYear,
} from "./retrospective.js";
import { careerInnerTabBar, resolveCareerInnerTab } from "./personal-career-tabs.js";

export function retrospectivePanel(s, uiState, h) {
  const { esc } = h;
  const r = buildRetrospective(s);
  const hd = r.header;
  const filter = RETRO_FILTERS.some(([id]) => id === uiState.retroFilter) ? uiState.retroFilter : "all";
  const order = uiState.retroOrder === "newest" ? "newest" : "oldest";
  const groups = groupByYear(filterRetrospectiveEvents(r.events, filter), order);
  const counts = Object.fromEntries(RETRO_CATEGORIES.map(([id]) => [id, r.events.filter((e) => e.category === id).length]));

  const numbers = careerNumbers(hd)
    .map(([k, v]) => '<div class="retro-number"><span>' + esc(k) + "</span><strong>" + esc(v) + "</strong></div>")
    .join("");

  const pills = RETRO_FILTERS.map(
    ([id, label]) =>
      '<button type="button" class="retro-pill' + (filter === id ? " selected" : "") + '" aria-pressed="' + (filter === id) +
      '" data-action="retroFilter" data-id="' + id + '">' + esc(label) +
      (id === "all" ? " (" + r.events.length + ")" : " (" + (counts[id] || 0) + ")") + "</button>",
  ).join("");

  const timeline = groups.length
    ? groups
        .map(
          (g) =>
            '<section class="retro-year" data-year="' + g.year + '"><h4>' + g.year + "</h4><ol>" +
            g.events
              .map(
                (e) =>
                  '<li class="retro-event retro-' + e.category + '"><span class="retro-badge retro-badge-' + e.category + '">' +
                  esc(e.categoryLabel) + '</span><div><strong>' + esc(e.title) + "</strong>" +
                  (e.detail ? '<div class="retro-detail">' + esc(e.detail) + "</div>" : "") +
                  '<div class="retro-date">' + esc(e.date) + "</div></div></li>",
              )
              .join("") +
            "</ol></section>",
        )
        .join("")
    : '<p class="panel-hint">No ' + esc((RETRO_FILTERS.find(([id]) => id === filter) || [])[1] || "") + " entries yet.</p>";

  const exportActions =
    h.btn("Copy Biography", "retroCopy", "") +
    h.btn("Download .txt", "retroTxt", "") +
    h.btn("Export PDF Biography", "retroPdf", "", "gold");
  const summaryBody =
    '<div class="retro-header" data-retro-header>' +
      '<div class="retro-title"><h3>' + esc(hd.founder) + "</h3><span>" + esc(hd.studio) + " · " + hd.startYear + "–" + hd.currentYear + "</span></div>" +
      "<h4>Career in Numbers</h4>" +
      '<div class="retro-numbers">' + numbers + "</div>" +
      '<p class="retro-narrative" data-retro-narrative>' + esc(hd.narrative) + "</p>" +
      '<p class="panel-hint">Readable anytime during your playthrough. Built from your existing history; nothing here is required to run your studio.</p>' +
      "</div>" +
      '<div class="retro-toolbar"><div class="retro-actions">' + exportActions + "</div></div>";
  const timelineBody =
    '<div class="retro-toolbar">' +
      '<div class="retro-pills" role="group" aria-label="Filter retrospective by category">' + pills + "</div>" +
      '<div class="retro-actions">' +
      h.btn(order === "oldest" ? "Newest First" : "Oldest First", "retroOrder", order === "oldest" ? "newest" : "oldest") +
      exportActions +
      "</div></div>" +
      '<div class="retro-timeline" data-retro-order="' + order + '">' + timeline + "</div>";

  if (!uiState || !uiState.careerInnerTabs) {
    const headerOnly =
      '<div class="retro-header" data-retro-header>' +
      '<div class="retro-title"><h3>' + esc(hd.founder) + "</h3><span>" + esc(hd.studio) + " · " + hd.startYear + "–" + hd.currentYear + "</span></div>" +
      "<h4>Career in Numbers</h4>" +
      '<div class="retro-numbers">' + numbers + "</div>" +
      '<p class="retro-narrative" data-retro-narrative>' + esc(hd.narrative) + "</p>" +
      '<p class="panel-hint">Readable anytime during your playthrough. Built from your existing history; nothing here is required to run your studio.</p>' +
      "</div>";
    return h.panel("Life &amp; Career Retrospective", headerOnly + timelineBody);
  }

  const inner = resolveCareerInnerTab("retrospective", uiState);
  const bar = careerInnerTabBar("retrospective", inner);
  if (inner === "timeline") {
    return bar + h.panel("Life &amp; Career Retrospective", timelineBody);
  }
  return bar + h.panel("Life &amp; Career Retrospective", summaryBody);
}
