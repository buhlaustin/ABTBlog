// Unified Industry Hub UI: Film Database, Top 250 & Franchise Rankings,
// Studio Archives, and Studio Legacy (4 clean sub-tabs) + Complete Film Profile.

import {
  getAllDatabaseFilms,
  findDatabaseFilm,
  getTop250,
  getFranchiseRankings,
  TOP_250_MIN_VOTES,
} from "./film-database.js";
import { studioArchivesPanel } from "./phase4d-ui.js";
import { formatRuntimeHoursMinutes } from "./runtime.js";
import { filmDistributorChipText } from "./distribution.js";

function scoreBadge(score, kind = "critics") {
  if (score == null) return '<span class="badge-muted">—</span>';
  const cls =
    score >= 75 ? "badge-ok" : score >= 55 ? "badge-gold" : "badge-warn";
  const tag =
    kind === "critics"
      ? score >= 60
        ? "Fresh"
        : "Rotten"
      : score >= 60
        ? "Liked"
        : "Mixed";
  return `<span class="${cls}" title="${tag}">${score}%</span>`;
}

function renderHistogram(dist) {
  let rows = "";
  let total = 0;
  for (let star = 10; star >= 1; star--) {
    const pct = Number(dist?.[star] || 0);
    total += pct;
    rows +=
      '<div class="fdb-hist-row">' +
      '<span class="fdb-hist-star">' + star + '★</span>' +
      '<div class="fdb-hist-track"><div class="fdb-hist-bar" style="width:' + Math.min(100, pct) + '%"></div></div>' +
      '<span class="fdb-hist-pct">' + pct + '%</span>' +
      '</div>';
  }
  return (
    '<div class="fdb-hist" aria-label="Audience Rating Distribution">' +
    rows +
    '<div class="fdb-hist-foot">Distribution total: ' + total + '%</div>' +
    '</div>'
  );
}

export function renderFilmProfile(s, filmDbId, h) {
  const film = findDatabaseFilm(s, filmDbId);
  if (!film) {
    return h.panel(
      "Film Profile",
      '<p>Film record not found in the current timeline.</p>' +
        h.btn("← Back", "closeFilmDb", "", "gold"),
    );
  }

  const r = film.rating;
  const top250 = getTop250(s, { limit: 250 });
  const topEntry = top250.find((x) => x.id === film.id);
  const rankBadge = topEntry
    ? '<span class="badge-gold">Top 250 #' + topEntry.top250Rank + "</span>"
    : "";

  const originBadge =
    film.origin === "Your Studio"
      ? '<span class="badge-ok">Your Studio</span>'
      : film.origin === "Rival"
        ? '<span class="badge-gold">Rival Studio</span>'
        : '<span class="badge-muted">' + h.esc(film.origin) + "</span>";

  const topActions =
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
    h.btn("← Back", "closeFilmDb", "", "") +
    (film.isPlayer && film.simId != null
      ? h.btn("Open Production Report", "film", film.simId, "gold")
      : "") +
    "</div>";

  const metaLine = [
    film.year,
    h.esc(film.genre),
    h.esc(film.mpaa || "PG-13"),
    film.runtime ? formatRuntimeHoursMinutes(film.runtime) : null,
    h.esc(film.format || "Theatrical"),
    h.esc(film.studio),
    film.isPlayer && film.simId != null
      ? h.esc(filmDistributorChipText(s, (s.films || []).find((f) => f.id === film.simId) || {}))
      : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const franchiseLine =
    film.universe || film.franchise
      ? '<p style="margin:4px 0 10px"><strong>Franchise / Universe:</strong> ' +
        h.esc([film.universe, film.franchise].filter((v, i, a) => v && a.indexOf(v) === i).join(" · ")) +
        "</p>"
      : "";

  const divergenceNote =
    r.audienceScore - r.criticsScore >= 16
      ? '<p class="panel-lead"><strong>Audience Crowd-Pleaser:</strong> Viewers rated this release significantly higher than critics (+' +
        (r.audienceScore - r.criticsScore) +
        " pts).</p>"
      : r.criticsScore - r.audienceScore >= 16
        ? '<p class="panel-lead"><strong>Critical Darling:</strong> Critics praised the filmmaking notably higher than general audiences (+' +
          (r.criticsScore - r.audienceScore) +
          " pts).</p>"
        : "";

  const headerPanel = h.panel(
    h.esc(film.title) + " (" + film.year + ") " + originBadge + " " + rankBadge,
    topActions +
      '<p class="panel-lead">' + metaLine + "</p>" +
      franchiseLine +
      divergenceNote +
      h.stats([
        [
          "Critics Score",
          scoreBadge(r.criticsScore, "critics") +
            " <small>" + r.criticsCount.toLocaleString() + " reviews</small>",
        ],
        [
          "Audience Score",
          scoreBadge(r.audienceScore, "audience") +
            " <small>" + r.audienceCount.toLocaleString() + " ratings</small>",
        ],
        [
          "Community Rating",
          "<strong>" + r.communityRating.toFixed(1) + "</strong> / 10" +
            (topEntry ? " · #" + topEntry.top250Rank : ""),
        ],
        [
          "Worldwide Gross",
          h.money(film.gross) + (film.estimated ? ' <span class="badge-est">Est.</span>' : ""),
        ],
        [
          "Production Budget",
          film.budget > 0 ? h.money(film.budget) : "—",
        ],
        [
          "ROI / Profitability",
          film.roi != null ? (film.roi >= 0 ? "+" : "") + film.roi + "%" : "—",
        ],
        [
          "Awards & Nods",
          (film.wins || 0) + "W / " + (film.nominations || 0) + "N",
        ],
        [
          "Distribution",
          h.esc(film.format) + (film.onStreaming ? " · Streaming/Library" : " · Theatrical"),
        ],
      ]),
  );

  const boxSplitHtml =
    '<div class="action-grid">' +
    '<div class="action-card">' +
    "<h4>Audience Rating Distribution (10★ → 1★)</h4>" +
    renderHistogram(r.distribution) +
    "</div>" +
    '<div class="action-card">' +
    "<h4>Box Office &amp; Release Details</h4>" +
    h.stats([
      ["Domestic Gross", h.money(film.dom || 0)],
      ["International Gross", h.money(film.int || 0)],
      ["Worldwide Gross", h.money(film.gross || 0)],
      ["Runtime", formatRuntimeHoursMinutes(film.runtime)],
      ["Release Strategy", h.esc(film.strategy || film.format || "Wide")],
      ["Status", h.esc(film.stage || "Released")],
      ["Studio", h.esc(film.studio)],
    ]) +
    (film.reported ? "<p><small>Source: " + h.esc(film.reported) + "</small></p>" : "") +
    "</div>" +
    "</div>";

  // Clickable Talent Credits -> 5-Tab Talent Profile (openPerson) or Founder Career
  const creditRows = (film.credits || []).map((c) => {
    const link =
      c.personId === "PLAYER"
        ? h.btn("<strong>" + h.esc(c.name) + "</strong> (President)", "page", 25, "link")
        : c.personId != null && s.people?.[c.personId]
          ? h.btn(h.esc(c.name), "openPerson", c.personId, "link")
          : h.esc(c.name);
    return [link, h.esc((c.roles || []).join(", "))];
  });

  const creditsPanel = h.panel(
    "Cast &amp; Creative Credits",
    creditRows.length
      ? h.table("Talent|Credited Role(s)", creditRows)
      : "<p>No individual talent credits archived for this release.</p>",
  );

  // Persistent Critical & Audience Reviews
  const criticCards = (r.reviews?.critics || [])
    .map(
      (rv) =>
        '<div class="fdb-review-card">' +
        '<div class="fdb-review-head"><strong>' + h.esc(rv.outlet) + "</strong> " +
        scoreBadge(rv.score, "critics") +
        ' <span class="badge-muted">' + h.esc(rv.era || "Theatrical") + "</span></div>" +
        "<p>“" + h.esc(rv.excerpt) + "”</p>" +
        "</div>",
    )
    .join("");

  const audienceCards = (r.reviews?.audience || [])
    .map(
      (rv) =>
        '<div class="fdb-review-card">' +
        '<div class="fdb-review-head"><strong>' + h.esc(rv.handle) + "</strong> " +
        '<span class="badge-gold">' + rv.rating + "/10</span>" +
        ' <span class="badge-muted">' + h.esc(rv.era || "Theatrical") + "</span></div>" +
        "<p>“" + h.esc(rv.excerpt) + "”</p>" +
        "</div>",
    )
    .join("");

  const reviewsPanel = h.panel(
    "Critical &amp; Audience Reviews",
    '<div class="action-grid">' +
      '<div class="action-card"><h4>Critical Reviews (' + r.criticsCount.toLocaleString() + " total)</h4>" + criticCards + "</div>" +
      '<div class="action-card"><h4>Audience Reviews (' + r.audienceCount.toLocaleString() + " ratings)</h4>" + audienceCards + "</div>" +
      "</div>",
  );

  return headerPanel + h.panel("Reception &amp; Distribution", boxSplitHtml) + creditsPanel + reviewsPanel;
}

// ── Main Unified 4-Sub-Tab Industry Hub ──────────────────────────────────────
export function industryArchivesHubPanel(s, state, h, renderLegacy) {
  // If a Film Profile is open, show it cleanly with a Back button
  if (state.selectedFilmId) {
    return renderFilmProfile(s, state.selectedFilmId, h);
  }

  const activeTab = state.industryHubTab || "filmDb";
  const subTabs = [
    ["filmDb", "Film Database"],
    ["rankings", "Top 250 & Rankings"],
    ["archives", "Studio Archives"],
    ["legacy", "Studio Legacy"],
  ];

  const tabBar =
    '<div class="sub-tabs" style="margin-bottom:12px">' +
    subTabs
      .map(([id, label]) =>
        h.btn(label, "industryHubTab", id, id === activeTab ? "selected" : ""),
      )
      .join("") +
    "</div>";

  if (activeTab === "archives") {
    return tabBar + studioArchivesPanel(s, state, h);
  }

  if (activeTab === "legacy") {
    return tabBar + renderLegacy();
  }

  if (activeTab === "rankings") {
    const rankSub = state.rankingsSub || "top250";
    const subToggle =
      '<div class="row" style="gap:8px;margin-bottom:12px">' +
      h.btn("All-Time Top 250", "rankingsSub", "top250", rankSub === "top250" ? "gold" : "") +
      h.btn("Franchise & Universe Rankings", "rankingsSub", "franchises", rankSub === "franchises" ? "gold" : "") +
      "</div>";

    if (rankSub === "franchises") {
      const franchises = getFranchiseRankings(s);
      const rows = franchises.map((fr, idx) => [
        idx + 1,
        "<strong>" + h.esc(fr.name) + "</strong>",
        fr.isPlayer
          ? '<span class="badge-ok">' + h.esc(fr.kind) + "</span>"
          : '<span class="badge-muted">' + h.esc(fr.kind) + "</span>",
        fr.count,
        scoreBadge(fr.avgCritics, "critics"),
        scoreBadge(fr.avgAudience, "audience"),
        "<strong>" + fr.avgCommunity.toFixed(1) + "</strong>/10",
        h.money(fr.totalGross),
        fr.highestRated
          ? h.btn(h.esc(fr.highestRated.title), "openFilmDb", fr.highestRated.id, "link") +
            " (" + fr.highestRated.rating.communityRating.toFixed(1) + ")"
          : "—",
        fr.highestGrossing
          ? h.btn(h.esc(fr.highestGrossing.title), "openFilmDb", fr.highestGrossing.id, "link")
          : "—",
      ]);

      const detailsHtml = franchises
        .slice(0, 15)
        .map(
          (fr) =>
            "<details><summary><strong>" +
            h.esc(fr.name) +
            "</strong> · " +
            fr.count +
            " films · " +
            h.money(fr.totalGross) +
            " · Avg " +
            fr.avgCommunity.toFixed(1) +
            "/10</summary>" +
            h.table(
              "Year|Film|Critics|Audience|Community|Worldwide Gross",
              fr.installments.map((f) => [
                f.year,
                h.btn(h.esc(f.title), "openFilmDb", f.id, "link"),
                scoreBadge(f.rating.criticsScore, "critics"),
                scoreBadge(f.rating.audienceScore, "audience"),
                f.rating.communityRating.toFixed(1) + "/10",
                h.money(f.gross),
              ]),
            ) +
            "</details>",
        )
        .join("");

      return (
        tabBar +
        h.panel(
          "Franchise &amp; Cinematic Universe Rankings",
          subToggle +
            '<p class="panel-lead">Compare franchises, trilogies, and shared universes by cumulative worldwide gross, critical acclaim, and community ratings.</p>' +
            (rows.length
              ? h.table(
                  "#|Franchise / Universe|Type|Films|Avg Critics|Avg Audience|Avg /10|Total Gross|Highest Rated|Top Grosser",
                  rows,
                )
              : "<p>No multi-film franchises recorded yet in this timeline.</p>") +
            (detailsHtml ? '<div style="margin-top:12px">' + detailsHtml + "</div>" : ""),
        )
      );
    }

    // All-Time Top 250 (Bayesian Volume-Weighted)
    const top250 = getTop250(s, { limit: 250 });
    const pageSize = 50;
    const offset = Math.min(Math.max(0, Number(state.top250Offset || 0)), Math.max(0, top250.length - 1));
    const pageSlice = top250.slice(offset, offset + pageSize);
    const pageOpts = Array.from({ length: Math.max(1, Math.ceil(top250.length / pageSize)) }, (_, i) => [
      String(i * pageSize),
      i * pageSize + 1 + "–" + Math.min((i + 1) * pageSize, top250.length),
    ]);

    return (
      tabBar +
      h.panel(
        "All-Time Top 250 Films · Volume-Weighted Community Ranking",
        subToggle +
          '<p class="panel-lead">Ranked using Bayesian weighted rating <code>WR = (v/(v+m))·R + (m/(v+m))·C</code> (minimum threshold <code>m = ' +
          TOP_250_MIN_VOTES.toLocaleString() +
          "</code> ratings) so low-vote titles cannot outrank widely rated classics.</p>" +
          (top250.length > pageSize
            ? '<div class="row" style="margin-bottom:8px">' +
              h.select("Range", "top250Offset", pageOpts, String(offset)) +
              "</div>"
            : "") +
          (pageSlice.length
            ? h.table(
                "Rank|Film|Year|Studio|Weighted|Critics|Audience|Ratings|Worldwide",
                pageSlice.map((f) => [
                  "#" + f.top250Rank,
                  h.btn(h.esc(f.title), "openFilmDb", f.id, "link"),
                  f.year,
                  h.esc(f.studio),
                  "<strong>" + f.weightedRating.toFixed(2) + "</strong> / 10",
                  scoreBadge(f.rating.criticsScore, "critics"),
                  scoreBadge(f.rating.audienceScore, "audience"),
                  f.rating.audienceCount.toLocaleString(),
                  h.money(f.gross),
                ]),
              )
            : "<p>No released films indexed yet.</p>"),
      )
    );
  }

  // Default Sub-Tab: Film Database (Searchable, Filterable Industry Directory)
  const allFilms = getAllDatabaseFilms(s, { persist: false });
  const q = (state.filmDbQuery || "").trim().toLowerCase();
  const originFilter = state.filmDbOrigin || "All";
  const genreFilter = state.filmDbGenre || "All";
  const decadeFilter = state.filmDbDecade || "All";
  const sortBy = state.filmDbSort || "community";

  const genresList = ["All", ...new Set(allFilms.map((f) => f.genre).filter(Boolean)).values()].sort((a, b) =>
    a === "All" ? -1 : b === "All" ? 1 : a.localeCompare(b),
  );
  const decadesList = [
    "All",
    ...[...new Set(allFilms.map((f) => Math.floor(f.year / 10) * 10 + "s"))].sort().reverse(),
  ];

  let filtered = allFilms.filter((f) => {
    if (originFilter !== "All" && f.origin !== originFilter) return false;
    if (genreFilter !== "All" && f.genre !== genreFilter) return false;
    if (decadeFilter !== "All" && Math.floor(f.year / 10) * 10 + "s" !== decadeFilter) return false;
    if (q) {
      const hay = (f.title + " " + f.studio + " " + f.genre + " " + (f.franchise || "")).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    switch (sortBy) {
      case "critics":
        return (b.rating.criticsScore - a.rating.criticsScore) || (b.gross - a.gross);
      case "audience":
        return (b.rating.audienceScore - a.rating.audienceScore) || (b.gross - a.gross);
      case "gross":
        return b.gross - a.gross;
      case "newest":
        return b.year - a.year || b.gross - a.gross;
      case "title":
        return a.title.localeCompare(b.title);
      default:
        return (b.rating.communityRating - a.rating.communityRating) || (b.rating.audienceCount - a.rating.audienceCount);
    }
  });

  const avgCritics = allFilms.length
    ? Math.round(allFilms.reduce((n, f) => n + f.rating.criticsScore, 0) / allFilms.length)
    : 0;
  const avgAudience = allFilms.length
    ? Math.round(allFilms.reduce((n, f) => n + f.rating.audienceScore, 0) / allFilms.length)
    : 0;
  const topRated = [...allFilms].sort((a, b) => b.rating.communityRating - a.rating.communityRating)[0];

  const pageSize = 40;
  const offset = Math.min(Math.max(0, Number(state.filmDbOffset || 0)), Math.max(0, filtered.length - 1));
  const slice = filtered.slice(offset, offset + pageSize);
  const pageOpts = Array.from({ length: Math.max(1, Math.ceil(filtered.length / pageSize)) }, (_, i) => [
    String(i * pageSize),
    i * pageSize + 1 + "–" + Math.min((i + 1) * pageSize, filtered.length),
  ]);

  const filterBar =
    '<div class="row" style="gap:10px;flex-wrap:wrap;margin-bottom:10px">' +
    '<label>Search<input type="search" name="filmDbQuery" value="' + h.esc(state.filmDbQuery || "") + '" placeholder="Title, studio, franchise..."></label>' +
    h.select("Origin", "filmDbOrigin", ["All", "Your Studio", "Rival", "Historical", "Custom"], originFilter) +
    h.select("Genre", "filmDbGenre", genresList, genreFilter) +
    h.select("Decade", "filmDbDecade", decadesList, decadeFilter) +
    h.select(
      "Sort By",
      "filmDbSort",
      [
        ["community", "Community Rating (/10)"],
        ["critics", "Critics Score (%)"],
        ["audience", "Audience Score (%)"],
        ["gross", "Worldwide Gross"],
        ["newest", "Release Year (Newest)"],
        ["title", "Title (A–Z)"],
      ],
      sortBy,
    ) +
    (filtered.length > pageSize ? h.select("Results", "filmDbOffset", pageOpts, String(offset)) : "") +
    "</div>";

  return (
    tabBar +
    h.panel(
      "Industry Film Database",
      '<p class="panel-lead">Authoritative critics scores, audience scores, community ratings, and persistent review archives across your studio, rival studios, and era-accurate film history.</p>' +
        h.stats([
          ["Indexed Releases", allFilms.length.toLocaleString()],
          ["Matching Filter", filtered.length.toLocaleString()],
          ["Avg Critics Score", avgCritics + "%"],
          ["Avg Audience Score", avgAudience + "%"],
          [
            "Highest Rated",
            topRated
              ? h.btn(h.esc(topRated.title), "openFilmDb", topRated.id, "link") +
                " (" + topRated.rating.communityRating.toFixed(1) + "/10)"
              : "—",
          ],
        ]) +
        filterBar +
        (slice.length
          ? h.table(
              "Film|Year|Studio|Genre|Critics|Audience|Community|Worldwide|Awards",
              slice.map((f) => [
                h.btn(h.esc(f.title), "openFilmDb", f.id, "link") +
                  (f.estimated ? ' <span class="badge-est">Est.</span>' : ""),
                f.year,
                h.esc(f.studio),
                h.esc(f.genre),
                scoreBadge(f.rating.criticsScore, "critics") +
                  ' <small class="muted">' + f.rating.criticsCount + "</small>",
                scoreBadge(f.rating.audienceScore, "audience") +
                  ' <small class="muted">' + f.rating.audienceCount.toLocaleString() + "</small>",
                "<strong>" + f.rating.communityRating.toFixed(1) + "</strong>/10",
                h.money(f.gross),
                f.wins || f.nominations ? f.wins + "W / " + f.nominations + "N" : "—",
              ]),
            )
          : "<p>No films match your current filters.</p>"),
    )
  );
}
