import { releases } from "./calendar.js";
import { target, windowInfo } from "./windows.js";
import { date } from "./world.js";
import { studioDisplayNameAt } from "./history.js";
import { hasCompletedDraft, filmFounderRoles } from "./career.js";
import { castEntries } from "./casting.js";
import { initProducers, VIRTUAL_STAGES } from "./production.js";
import { profit, gross, forecast } from "./engine.js";
import { filmAudience } from "./audience.js";
import {
  attachedAgreement,
  filmTheatricalFootprint,
  selfDistributionReach,
} from "./distribution.js";

export const FILM_DETAIL_TABS = [
  ["overview", "Overview"],
  ["creative", "Creative Team"],
  ["production", "Production"],
  ["marketing", "Marketing"],
  ["distribution", "Distribution"],
  ["financial", "Financial Performance"],
];

export function normalizeFilmDetailTab(tab) {
  return FILM_DETAIL_TABS.some(([id]) => id === tab) ? tab : "overview";
}

function pill(text, cls = "") {
  return text
    ? '<span class="film-pill' + (cls ? " " + cls : "") + '">' + text + "</span>"
    : "";
}

function stageBadgeClass(stage) {
  if (["In theaters", "Streaming", "Library"].includes(stage)) return "badge-ok";
  if (["Cancelled", "Shelved"].includes(stage)) return "badge-muted";
  if (stage === "Marketing" || stage === "Scheduled") return "badge-gold";
  return "badge-muted";
}

export function filmDetailTabsHtml(active, h) {
  const { btn } = h;
  const current = normalizeFilmDetailTab(active);
  return (
    '<div class="sub-tabs film-detail-tabs" role="tablist" aria-label="Film detail views">' +
    FILM_DETAIL_TABS.map(([id, label]) =>
      btn(label, "filmDetailTab", id, id === current ? "selected" : ""),
    ).join("") +
    "</div>"
  );
}

export function filmDetailHeaderHtml(s, f, h) {
  const { esc } = h;
  const brands = (f.brands || [])
    .map((id) => s.brands?.[id]?.title)
    .filter(Boolean);
  const pills = [
    pill(esc(f.genre || ""), "film-pill-genre"),
    f.secondary ? pill(esc(f.secondary)) : "",
    f.rating ? pill(esc(f.rating), "film-pill-rating") : "",
    pill(esc(filmAudience(f)), "film-pill-audience"),
    f.kind ? pill(esc(f.kind)) : "",
    f.original ? pill("Platform original") : "",
    ...brands.map((title) => pill(esc(title), "film-pill-franchise")),
  ]
    .filter(Boolean)
    .join("");
  return (
    '<div class="film-detail-header">' +
    '<div class="film-detail-title-row">' +
    "<h2>" +
    esc(f.title) +
    (f.manual ? " †" : "") +
    "</h2>" +
    '<span class="badge ' +
    stageBadgeClass(f.stage) +
    '">' +
    esc(f.stage || "Unknown") +
    "</span>" +
    (f.hold ? '<span class="badge badge-warn">On hold</span>' : "") +
    (f.unscheduled ? '<span class="badge badge-warn">Unscheduled</span>' : "") +
    "</div>" +
    (pills ? '<div class="film-pill-row">' + pills + "</div>" : "") +
    (f.premise
      ? '<p class="film-detail-logline">' + esc(f.premise) + "</p>"
      : "") +
    (f.release != null && f.release <= s.week
      ? '<p class="film-detail-released">Released · ' +
        date(s, f.actualRelease ?? f.release) +
        "</p>"
      : "") +
    "</div>"
  );
}

export function filmFinanceKpisHtml(f, h) {
  const { money } = h;
  const items = [
    ["Cost", money(f.cost || 0)],
    ["Studio receipts", money(f.revenue || 0)],
    ["Profit", money(profit(f))],
    ["Budget", money(f.budget || 0)],
  ];
  return (
    '<div class="film-kpi-grid" aria-label="Financial snapshot">' +
    items
      .map(
        ([label, value]) =>
          '<div class="film-kpi"><small>' +
          label +
          "</small><strong>" +
          value +
          "</strong></div>",
      )
      .join("") +
    "</div>"
  );
}

export function filmReleaseMetricsHtml(s, f, h) {
  const { money } = h;
  const items = [
    ["Projected", f.estimate != null ? money(f.estimate) : "—"],
    ["Critics", f.critics ?? "—"],
    ["Audience", f.audienceScore ?? "—"],
    ["Opening", money(f.weekly?.[0]?.total || 0)],
    ["Domestic", money(f.dom || 0)],
    ["International", money(f.int || 0)],
    ["Worldwide", money(gross(f))],
    ["Trailer views", f.trailerViews ? f.trailerViews + "M" : "—"],
    ["Social engagement", f.socialEngagement ? f.socialEngagement + "/100" : "—"],
    ["Advance tickets", f.advanceTickets ? money(f.advanceTickets) : "—"],
  ];
  return (
    '<div class="film-kpi-grid film-metric-grid" aria-label="Release and marketing metrics">' +
    items
      .map(
        ([label, value]) =>
          '<div class="film-kpi"><small>' +
          label +
          "</small><strong>" +
          value +
          "</strong></div>",
      )
      .join("") +
    "</div>"
  );
}

function creditName(id, h) {
  if (id == null || id === "") return "TBA";
  return h.person(id);
}

export function filmCreditsHtml(s, f, h) {
  const { esc, person } = h;
  const writerBlock = (() => {
    if (f.writer == null) return '<p class="film-credit-empty">No writer assigned yet.</p>';
    const names =
      creditName(f.writer, h) +
      (f.coWriter != null ? " &amp; " + creditName(f.coWriter, h) : "");
    const note = hasCompletedDraft(f)
      ? "Draft " + (f.script ?? "—") + "/100"
      : f.stage === "Writing"
        ? "Screenplay in progress"
        : "No draft yet";
    return (
      '<div class="film-credit-person">' +
      names +
      '</div><div class="film-credit-note">' +
      esc(note) +
      "</div>"
    );
  })();
  const directorId = f.cast?.[0];
  const producerName =
    f.producer != null
      ? initProducers(s).find((pr) => pr.id === f.producer)?.name || "Producer"
      : "";
  const cast = castEntries(f);
  const castHtml = cast.length
    ? '<ul class="film-cast-list">' +
      cast
        .map((e) => {
          const name =
            e.id === "PLAYER" || e.founder
              ? person("PLAYER")
              : person(e.id);
          return (
            "<li>" +
            '<span class="film-cast-name">' +
            name +
            "</span>" +
            '<span class="film-role-badge">' +
            esc(e.role || "Cast") +
            "</span>" +
            (e.character
              ? '<span class="film-cast-character">' + esc(e.character) + "</span>"
              : "") +
            "</li>"
          );
        })
        .join("") +
      "</ul>"
    : '<p class="film-credit-empty">Cast not locked yet.</p>';
  const founderRoles = filmFounderRoles(f);
  const presidentBits = [];
  if (f.founderCastEntry) {
    presidentBits.push(
      esc(f.founderCastEntry.name || s.producer || "President") +
        " · " +
        esc(f.founderCastEntry.role || "Cast"),
    );
  }
  if (founderRoles.length) presidentBits.push(esc(founderRoles.join(", ")));

  return (
    '<div class="film-credits">' +
    '<div class="film-credit-card"><small>Writer</small>' +
    writerBlock +
    "</div>" +
    '<div class="film-credit-card"><small>Director</small>' +
    (directorId != null
      ? '<div class="film-credit-person">' + person(directorId) + "</div>"
      : '<p class="film-credit-empty">Director not assigned yet.</p>') +
    "</div>" +
    '<div class="film-credit-card"><small>Producer</small>' +
    (producerName
      ? '<div class="film-credit-person">' + esc(producerName) + "</div>"
      : '<p class="film-credit-empty">Studio producer.</p>') +
    (f.virtualTier
      ? '<div class="film-credit-note">Shot on ' +
        esc(VIRTUAL_STAGES[f.virtualTier]?.name || "") +
        "</div>"
      : "") +
    "</div>" +
    '<div class="film-credit-card film-credit-cast"><small>Cast (' +
    cast.length +
    ")</small>" +
    castHtml +
    "</div>" +
    (presidentBits.length
      ? '<div class="film-credit-card film-credit-president"><small>President credits</small><div class="film-credit-person">' +
        presidentBits.join(" · ") +
        "</div></div>"
      : "") +
    "</div>"
  );
}

function openingWeek(s, x) {
  if (x.release != null) return x.release;
  if (x.company != null) return null;
  return target(s, x).week ?? null;
}

function studioLabel(s, x, week) {
  if (x.company == null) return s.studio;
  const company = s.companies?.[x.company];
  return company?.label
    ? studioDisplayNameAt(s, company.label, week)
    : "Rival studio";
}

export function listNearbyReleases(s, f, week, radius = 2) {
  const rows = [];
  for (const x of releases(s)) {
    if (x.id === f.id && x.company == null) continue;
    if (x.stage === "Cancelled") continue;
    if (x.strategy === "Streaming") continue;
    const opening = openingWeek(s, x);
    if (opening == null) continue;
    const delta = opening - week;
    if (Math.abs(delta) > radius) continue;
    rows.push({
      id: x.id,
      title: x.title,
      week: opening,
      delta,
      genre: x.genre || "",
      studio: studioLabel(s, x, opening),
      own: x.company == null,
      film: x.company == null ? x : null,
    });
  }
  return rows.sort((a, b) => a.week - b.week || String(a.title).localeCompare(b.title));
}

const OFFSET_LABELS = {
  [-2]: "Two weeks earlier",
  [-1]: "Previous week",
  0: "Same week",
  1: "Following week",
  2: "Two weeks later",
};

export function nearbyCompetitionHtml(s, f, week, h, opts = {}) {
  const { esc, filmLink, btn } = h;
  const radius = opts.radius ?? 2;
  const cap = opts.cap ?? 6;
  const rows = listNearbyReleases(s, f, week, radius);
  const info = windowInfo(s, f, week);
  const groups = [];
  for (let delta = -radius; delta <= radius; delta++) {
    const items = rows.filter((row) => row.delta === delta);
    groups.push({ delta, items, label: OFFSET_LABELS[delta] || "Nearby" });
  }
  const body = groups
    .map((group) => {
      const shown = group.items.slice(0, cap);
      const extra = group.items.length - shown.length;
      const list = shown.length
        ? "<ul>" +
          shown
            .map((row) => {
              const title = row.own && row.film && filmLink ? filmLink(row.film) : esc(row.title);
              return (
                "<li>" +
                title +
                " · " +
                esc(row.studio) +
                (row.genre ? " · " + esc(row.genre) : "") +
                "</li>"
              );
            })
            .join("") +
          (extra > 0 ? "<li>+" + extra + " more</li>" : "") +
          "</ul>"
        : '<p class="film-nearby-empty">No theatrical openings</p>';
      return (
        '<div class="film-nearby-col' +
        (group.delta === 0 ? " is-selected" : "") +
        '"><small>' +
        esc(group.label) +
        "</small><strong>" +
        date(s, week + group.delta) +
        "</strong>" +
        list +
        "</div>"
      );
    })
    .join("");
  return (
    '<div class="film-nearby" data-film-nearby data-film-id="' +
    f.id +
    '">' +
    '<div class="film-nearby-head">' +
    "<div><small>Nearby competition</small><strong>" +
    date(s, week) +
    "</strong></div>" +
    '<div class="film-nearby-summary">' +
    Math.round(info.season * 100) +
    "% seasonal demand · " +
    info.direct +
    " overlapping titles · " +
    (info.score >= 1 ? "Favorable window" : info.penalty > 1.2 ? "Crowded window" : "Soft window") +
    "</div></div>" +
    '<div class="film-nearby-grid">' +
    body +
    "</div>" +
    '<div class="film-nearby-actions">' +
    (btn ? btn("Open Release Calendar", "page", 5) : "") +
    "</div></div>"
  );
}

export function firstRunScreenLabel(footprint) {
  if (!footprint) return "";
  return (
    Number(footprint.domesticScreens || 0).toLocaleString() +
    " domestic / " +
    Number(footprint.worldwideScreens || 0).toLocaleString() +
    " worldwide screens"
  );
}

export function firstRunAssignmentLines(s, f, agreementId, extra = {}) {
  const attached = attachedAgreement(s, f);
  const reach = selfDistributionReach(s);
  const current = attached
    ? attached.title + " · " + (attached.counterparty?.name || "Partner")
    : "Default Self-Distribution · up to " +
      reach.domesticScreens.toLocaleString() +
      " domestic / " +
      reach.worldwideScreens.toLocaleString() +
      " worldwide screens";
  const selectedId = agreementId == null ? (attached ? String(attached.id) : "") : String(agreementId);
  const selected = filmTheatricalFootprint(s, { ...f, ...extra }, selectedId);
  const selectedName = selected.agreement
    ? selected.title + " · " + (selected.partner || "Partner")
    : "Default Self-Distribution";
  const changed = attached
    ? String(attached.id) !== selectedId
    : selectedId !== "";
  return {
    current,
    selected: selectedName + " · " + firstRunScreenLabel(selected),
    selectedFootprint: selected,
    changed,
  };
}

export function firstRunBookingPreview(s, f, d, helpers = {}) {
  const money = helpers.money || ((n) => String(n));
  const dateFn = helpers.date || ((state, week) => String(week));
  const x = forecast(s, f, d);
  const screens = x.footprint ? firstRunScreenLabel(x.footprint) : "";
  let marketing = "Marketing " + money(x.adsPaid ?? x.ads);
  if (x.footprint?.marketing === "distributor") {
    marketing = "Marketing covered by " + (x.footprint.partner || "the distributor");
  } else if (x.footprint?.marketing === "shared") {
    marketing = "Marketing " + money(x.adsPaid ?? 0) + " studio share";
  }
  if (x.footprint?.marketingMinimum && (x.ads || 0) < x.footprint.marketingMinimum && x.footprint.marketing !== "distributor") {
    marketing += " · partner minimum " + money(x.footprint.marketingMinimum);
  }
  const text = [
    dateFn(s, x.release),
    screens,
    "Distribution " + money(x.distribution),
    marketing,
    "Awareness " + x.awareness + "%",
    "Est. " +
      (f.original ? "platform sale " : x.strategy === "Streaming" ? "sale " : "opening ") +
      money(x.estimate),
  ]
    .filter(Boolean)
    .join(" · ");
  return { ...x, text, screens };
}

