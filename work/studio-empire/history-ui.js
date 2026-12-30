// Phase 3B UI: 20-Studio Directory, Parent/Subsidiary Consolidated View,
// 5-Metric Historical Market Share, Studio Leadership Profiles, and All-Time Producers Leaderboard.
import {
  computeStudioMetrics,
  computeParentRollups,
  studioProfile,
  studioExecutive,
  studioDisplayName,
  studioFranchisesAtYear,
  simDate,
} from "./history.js";
import {
  PRODUCER_SORTS,
  producerLeaderboard,
} from "./production.js";

const FILM_PAGE_SIZE = 18;
const STUDIO_TABS = [
  ["overview", "Overview"],
  ["filmography", "Filmography"],
  ["leadership", "Leadership & Ownership"],
  ["market", "Market & Slate"],
];

const estBadge = (x) => (x?.estimated ? ' <span class="badge-est" title="Estimated historical box office">Est.</span>' : "");

const parentInspectId = (parent) => "parent:" + parent;

function isIndependentParent(parent, studioLabel) {
  if (!parent) return true;
  if (studioLabel && parent === studioLabel) return true;
  return /\(Independent\)\s*$/i.test(parent);
}

function filmsForStudioRow(r) {
  return [
    ...r.simulatedFilms.map((f) => ({
      ...f,
      studio: r.displayName || r.label,
      tag: f.coProduction ? "Simulated · Co-Prod" : "Simulated",
      type: "Sim",
    })),
    ...r.historicalRecords.films.map((f) => ({
      ...f,
      studio: r.displayName || r.label,
      tag: "Historical",
      type: "Historical",
    })),
  ];
}

function sortFilms(films, sortBy) {
  const rows = [...films];
  if (sortBy === "year") rows.sort((a, b) => b.year - a.year || b.gross - a.gross || String(a.title).localeCompare(b.title));
  else if (sortBy === "title") rows.sort((a, b) => String(a.title).localeCompare(b.title) || b.year - a.year);
  else rows.sort((a, b) => b.gross - a.gross || b.year - a.year || String(a.title).localeCompare(b.title));
  return rows;
}

function filterFilms(films, state) {
  const type = state.studioFilmType || "All";
  const q = String(state.studioFilmQuery || "").trim().toLowerCase();
  return films.filter((f) => {
    if (type === "Sim" && f.type !== "Sim") return false;
    if (type === "Historical" && f.type !== "Historical") return false;
    if (q && !String(f.title || "").toLowerCase().includes(q) && !String(f.studio || "").toLowerCase().includes(q)) return false;
    return true;
  });
}

function parentLink(h, parent, studioLabel, parents) {
  const { btn, esc } = h;
  if (isIndependentParent(parent, studioLabel)) {
    return '<span class="studio-parent-pill independent">Independent</span>';
  }
  const known = parents.some((p) => p.parent === parent);
  if (!known) return '<span class="studio-parent-pill">' + esc(parent) + "</span>";
  return btn(esc(parent), "inspectStudio", parentInspectId(parent), "studio-parent-pill");
}

function standingBadges(prestige, reputation, influence) {
  return (
    '<div class="studio-standing">' +
    '<span class="badge-gold">Prestige ' + prestige + "</span>" +
    '<span class="badge-muted">Reputation ' + reputation + "</span>" +
    '<span class="badge-muted">Influence ' + influence + "</span>" +
    "</div>"
  );
}

function tabBar(active) {
  return (
    '<div class="sub-tabs studio-profile-tabs" role="tablist" aria-label="Studio profile views">' +
    STUDIO_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (active === id) +
        '" class="' +
        (active === id ? "selected" : "") +
        '" data-action="studioProfileTab" data-id="' +
        id +
        '">' +
        label.replaceAll("&", "&amp;") +
        "</button>",
    ).join("") +
    "</div>"
  );
}

function kpiGrid(items) {
  return (
    '<div class="studio-kpi-grid">' +
    items
      .map(
        ([label, value]) =>
          '<div class="studio-kpi"><small>' + label + "</small><strong>" + value + "</strong></div>",
      )
      .join("") +
    "</div>"
  );
}

function emptyState(text) {
  return '<p class="studio-empty">' + text + "</p>";
}

function ownershipTimeline(prof, simYear, simMonth, esc, fallbackParent) {
  if (!prof?.ownership?.length) {
    return "<p>" + esc(fallbackParent || "Independent") + "</p>";
  }
  const segs = prof.ownership.filter((o) => o.fromYear <= simYear);
  if (!segs.length) return "<p>" + esc(fallbackParent || "Independent") + "</p>";
  return (
    '<ol class="studio-ownership-timeline">' +
    segs
      .map((o) => {
        const ended = o.toYear != null && (o.toYear < simYear || (o.toYear === simYear && (o.toMonth || 12) < simMonth));
        const range =
          o.fromYear +
          (o.fromMonth ? "/" + String(o.fromMonth).padStart(2, "0") : "") +
          "–" +
          (ended ? o.toYear + (o.toMonth ? "/" + String(o.toMonth).padStart(2, "0") : "") : "Present");
        return (
          "<li" +
          (ended ? "" : ' class="current"') +
          "><strong>" +
          esc(o.parent) +
          "</strong><span>" +
          range +
          "</span></li>"
        );
      })
      .join("") +
    "</ol>"
  );
}

function currentOwnershipLabel(prof, simYear, simMonth, fallbackParent) {
  if (!prof?.ownership?.length) return fallbackParent || "Independent";
  const segs = prof.ownership.filter((o) => o.fromYear <= simYear);
  const current = [...segs].reverse().find((o) => {
    const ended = o.toYear != null && (o.toYear < simYear || (o.toYear === simYear && (o.toMonth || 12) < simMonth));
    return !ended;
  });
  return current?.parent || fallbackParent || "Independent";
}

function execCard(h, ex, playerName) {
  const { esc } = h;
  if (ex) {
    return (
      '<article class="studio-exec-card">' +
      "<h4>" +
      esc(ex.name) +
      "</h4>" +
      "<p>" +
      esc(ex.title || "Studio Executive") +
      "</p>" +
      '<div class="studio-exec-meta">' +
      "<span>Age " +
      (ex.age ?? "—") +
      "</span>" +
      "<span>Skill " +
      (ex.skill ?? "—") +
      "</span>" +
      "<span>Reputation " +
      (ex.reputation ?? "—") +
      "</span>" +
      "</div>" +
      (ex.dualProducer
        ? '<p><span class="badge-dual">Studio Executive · Also Credited Producer</span></p>'
        : '<p><span class="badge-exec">Studio Executive</span></p>') +
      "<p><small>Career History: " +
      ((ex.tenures || []).length
        ? (ex.tenures || [])
            .map((t) => esc(t.studio) + " (" + t.startYear + "–" + (t.endYear ?? "Present") + ")")
            .join(" · ")
        : "No prior studio tenures recorded.") +
      "</small></p>" +
      "</article>"
    );
  }
  if (playerName) {
    return (
      '<article class="studio-exec-card">' +
      "<h4>" +
      esc(playerName) +
      "</h4>" +
      "<p>President &amp; Producer</p>" +
      '<p><span class="badge-exec">Studio Head</span></p>' +
      "</article>"
    );
  }
  return emptyState("No studio head is listed for this label.");
}

function execSummary(h, ex, playerName) {
  const { esc } = h;
  if (ex) {
    return (
      '<article class="studio-exec-card compact">' +
      "<h4>Studio Head</h4>" +
      "<p><strong>" +
      esc(ex.name) +
      "</strong> · " +
      esc(ex.title || "Studio Executive") +
      "</p>" +
      "<p>Age " +
      (ex.age ?? "—") +
      " · Skill " +
      (ex.skill ?? "—") +
      " · Reputation " +
      (ex.reputation ?? "—") +
      (ex.dualProducer ? ' · <span class="badge-dual">Also Credited Producer</span>' : "") +
      "</p>" +
      "</article>"
    );
  }
  if (playerName) {
    return (
      '<article class="studio-exec-card compact">' +
      "<h4>Studio Head</h4>" +
      "<p><strong>" +
      esc(playerName) +
      "</strong> · President &amp; Producer</p>" +
      "</article>"
    );
  }
  return emptyState("No studio head is listed for this label.");
}

function filmographyTable(h, films, state, includeStudio) {
  const { table, select, btn, esc, money } = h;
  const filtered = sortFilms(filterFilms(films, state), state.studioFilmSort || "gross");
  const pageCount = Math.max(1, Math.ceil(filtered.length / FILM_PAGE_SIZE));
  const page = Math.min(Math.max(1, Number(state.studioFilmPage) || 1), pageCount);
  const start = (page - 1) * FILM_PAGE_SIZE;
  const pageItems = filtered.slice(start, start + FILM_PAGE_SIZE);
  const cols = includeStudio ? "Title|Studio|Year|Type|Worldwide Gross" : "Title|Year|Type|Worldwide Gross";

  const toolbar =
    '<div class="studio-film-tools">' +
    '<label>Search<input type="search" name="studioFilmQuery" value="' +
    esc(state.studioFilmQuery || "") +
    '" placeholder="Title"></label>' +
    select("Type", "studioFilmType", ["All", "Sim", "Historical"], state.studioFilmType || "All") +
    select(
      "Sort",
      "studioFilmSort",
      [
        ["gross", "Worldwide Gross"],
        ["year", "Year"],
        ["title", "Title"],
      ],
      state.studioFilmSort || "gross",
    ) +
    "</div>";

  const pager =
    filtered.length > FILM_PAGE_SIZE
      ? '<div class="ledger-pager"><span>Showing ' +
        (start + 1) +
        "–" +
        Math.min(filtered.length, start + FILM_PAGE_SIZE) +
        " of " +
        filtered.length +
        "</span><div>" +
        (page > 1 ? btn("Previous", "studioFilmPage", String(page - 1)) : "") +
        (page < pageCount ? btn("Next", "studioFilmPage", String(page + 1)) : "") +
        "</div></div>"
      : filtered.length
        ? '<p class="studio-film-count">' + filtered.length + " title" + (filtered.length === 1 ? "" : "s") + "</p>"
        : "";

  return (
    toolbar +
    pager +
    (pageItems.length
      ? table(
          cols,
          pageItems.map((f) => {
            const cells = [esc(f.title) + estBadge(f)];
            if (includeStudio) cells.push(esc(f.studio || "—"));
            cells.push(f.year, esc(f.tag), money(f.gross));
            return cells;
          }),
        )
      : emptyState(films.length ? "No titles match these filters." : "No filmography records for this studio yet."))
  );
}

function collectLiveSlate(s, labels, companyIndexes, isPlayer) {
  const { year } = simDate(s);
  const rows = [];
  if (isPlayer) {
    for (const f of s.films || []) {
      if (!f || f.stage === "Cancelled") continue;
      const released = f.release != null && f.release <= s.week;
      const upcoming = f.release != null && f.release > s.week;
      const active = !released && f.stage && f.stage !== "Library";
      if (!released && !upcoming && !active) continue;
      if (released && f.release < s.week - 12) continue;
      rows.push({
        title: f.title,
        studio: s.studio,
        year: f.release != null ? s.year + Math.floor(f.release / 52) : year,
        status: released ? "In theaters" : upcoming ? "Dated" : f.stage || "In development",
        franchise: Array.isArray(f.brands) && f.brands.length ? (s.brands?.[f.brands[0]]?.title || "") : "",
        gross: released ? (f.dom || 0) + (f.int || 0) : null,
      });
    }
  }
  const indexSet = new Set(companyIndexes.filter((n) => n != null));
  for (const x of s.competition || []) {
    if (!indexSet.has(x.company)) continue;
    const released = x.release != null && x.release <= s.week;
    const upcoming = x.release != null && x.release > s.week;
    if (!released && !upcoming) continue;
    if (released && x.release < s.week - 12) continue;
    const company = s.companies?.[x.company];
    rows.push({
      title: x.title,
      studio: company ? studioDisplayName(company.label, year) : labels[0] || "Studio",
      year: x.release != null ? s.year + Math.floor(x.release / 52) : year,
      status: released ? "In theaters" : "Dated",
      franchise: x.rivalBrand || "",
      gross: released ? (x.dom || 0) + (x.int || 0) : null,
    });
  }
  rows.sort((a, b) => String(a.status).localeCompare(b.status) || a.year - b.year || String(a.title).localeCompare(b.title));
  return rows;
}

function collectFranchises(s, labels, companies) {
  const { year } = simDate(s);
  const names = new Set();
  for (const label of labels) {
    for (const fn of studioFranchisesAtYear(label, year, s.timeline)) names.add(fn);
  }
  for (const c of companies) {
    for (const b of c?.brands || []) if (b?.title) names.add(b.title);
  }
  if (labels.includes(s.studio)) {
    for (const b of s.brands || []) if (b?.title && !b.archived) names.add(b.title);
  }
  const indexSet = new Set(companies.map((c) => s.companies.indexOf(c)).filter((n) => n >= 0));
  for (const x of s.competition || []) {
    if (indexSet.has(x.company) && x.rivalBrand) names.add(x.rivalBrand);
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

function marketSplit(rowOrRows) {
  const rows = Array.isArray(rowOrRows) ? rowOrRows : [rowOrRows];
  const histCount = rows.reduce((n, r) => n + (r.historicalRecords?.count || 0), 0);
  const histGross = rows.reduce((n, r) => n + (r.historicalRecords?.lifetimeGross || 0), 0);
  const simFilms = rows.flatMap((r) => r.simulatedFilms || []);
  const simGross = simFilms.reduce((n, f) => n + (f.gross || 0), 0);
  const simRevenue = rows.reduce((n, r) => n + (r.studioRevenue || 0), 0);
  return { histCount, histGross, simCount: simFilms.length, simGross, simRevenue };
}

function renderStudioProfile(s, h, state, ctx) {
  const { btn, esc, money, table } = h;
  const { simYear, simMonth, trackedRows, parents } = ctx;
  const selected = state.selectedStudio;
  const activeTab = STUDIO_TABS.some(([id]) => id === state.studioTab) ? state.studioTab : "overview";

  const parentName = selected.startsWith("parent:") ? selected.slice(7) : null;
  const parent = parentName ? parents.find((p) => p.parent === parentName) : null;
  const studio = parentName ? null : trackedRows.find((x) => x.label === selected);
  if (!parent && !studio) return null;

  const isParent = Boolean(parent);
  const memberRows = isParent ? trackedRows.filter((r) => parent.subsidiaries.includes(r.label)) : [studio];
  const title = isParent ? parent.parent : studio.displayName || studio.label;
  const films = isParent
    ? memberRows.flatMap((r) => filmsForStudioRow(r))
    : filmsForStudioRow(studio);
  const uniqueFilms = [];
  const seen = new Set();
  for (const f of films) {
    const key = f.key || f.title + ":" + f.year + ":" + f.studio;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueFilms.push(f);
  }

  const prestige = isParent
    ? Math.round(memberRows.reduce((n, r) => n + (r.prestige || 0), 0) / Math.max(1, memberRows.length))
    : studio.prestige;
  const reputation = isParent
    ? Math.round(memberRows.reduce((n, r) => n + (r.reputation || 0), 0) / Math.max(1, memberRows.length))
    : studio.reputation;
  const influence = isParent
    ? Math.round(memberRows.reduce((n, r) => n + (r.industryInfluence || 0), 0) / Math.max(1, memberRows.length))
    : studio.industryInfluence;

  const headerParent = isParent
    ? '<span class="studio-parent-pill">' + parent.subsidiaryCount + " studios</span>"
    : parentLink(h, studio.parent, studio.label, parents);

  const header =
    '<section class="studio-profile">' +
    '<div class="studio-profile-header">' +
    btn("← Back to Studio Directory", "inspectStudio", "", "studio-back") +
    '<div class="studio-profile-title">' +
    "<h3>" +
    esc(title) +
    "</h3>" +
    headerParent +
    standingBadges(prestige, reputation, influence) +
    "</div></div>" +
    tabBar(activeTab);

  let body = "";
  if (activeTab === "overview") {
    const split = marketSplit(memberRows);
    const top = sortFilms(uniqueFilms, "gross").slice(0, 5);
    const recent = sortFilms(uniqueFilms, "year").slice(0, 5);
    const owner = isParent
      ? parent.parent
      : currentOwnershipLabel(studioProfile(studio.label), simYear, simMonth, studio.parent);
    const exec = !isParent && studio.companyIndex != null ? studioExecutive(s, s.companies[studio.companyIndex]) : null;

    body =
      kpiGrid([
        ["Parent Company", isParent ? esc(parent.parent) : isIndependentParent(studio.parent, studio.label) ? "Independent" : esc(studio.parent)],
        ["Rolling 52-Wk Share", (isParent ? parent.rolling52WeekMarketShare : studio.rolling52WeekMarketShare).toFixed(1) + "%"],
        ["Annual Market Share", (isParent ? parent.annualMarketShare : studio.annualMarketShare).toFixed(1) + "%"],
        ["Lifetime Box Office", money(isParent ? parent.lifetimeBoxOffice : studio.lifetimeBoxOffice)],
        ["Studio Revenue (Sim)", money(isParent ? parent.studioRevenue : studio.studioRevenue)],
        [
          "Film Count / Historical Records",
          uniqueFilms.length +
            " titles · " +
            split.histCount +
            " historical · " +
            money(split.histGross),
        ],
      ]) +
      '<div class="studio-overview-grid">' +
      (isParent
        ? '<article class="studio-exec-card compact"><h4>Member Studios</h4><p>' +
          parent.subsidiaries
            .map((sub) => {
              const row = trackedRows.find((r) => r.label === sub);
              const name = row?.displayName || studioDisplayName(sub, simYear, simMonth);
              return btn(esc(name), "inspectStudio", sub, "link");
            })
            .join(" · ") +
          "</p></article>"
        : execSummary(h, exec, studio.isPlayer ? s.producer : null)) +
      '<article class="studio-exec-card compact"><h4>Current Ownership</h4><p>' +
      esc(owner) +
      "</p></article>" +
      "</div>" +
      "<h4>Top titles</h4>" +
      (top.length
        ? table(
            "Title|Year|Type|Worldwide Gross",
            top.map((f) => [esc(f.title) + estBadge(f), f.year, esc(f.tag), money(f.gross)]),
          )
        : emptyState("No released titles yet.")) +
      "<h4>Recent titles</h4>" +
      (recent.length
        ? table(
            "Title|Year|Type|Worldwide Gross",
            recent.map((f) => [esc(f.title) + estBadge(f), f.year, esc(f.tag), money(f.gross)]),
          )
        : emptyState("No released titles yet."));
  } else if (activeTab === "filmography") {
    body = "<h4>Filmography (" + uniqueFilms.length + ")</h4>" + filmographyTable(h, uniqueFilms, state, isParent);
  } else if (activeTab === "leadership") {
    if (isParent) {
      body =
        "<h4>Studio Leadership</h4>" +
        '<div class="studio-exec-list">' +
        memberRows
          .map((r) => {
            const ex = r.companyIndex != null ? studioExecutive(s, s.companies[r.companyIndex]) : null;
            return (
              '<div class="studio-exec-block">' +
              "<p>" +
              btn(esc(r.displayName || r.label), "inspectStudio", r.label, "link") +
              "</p>" +
              execCard(h, ex, r.isPlayer ? s.producer : null) +
              "</div>"
            );
          })
          .join("") +
        "</div>" +
        "<h4>Ownership</h4>" +
        "<p>" +
        esc(parent.parent) +
        " currently consolidates " +
        parent.subsidiaryCount +
        " studio" +
        (parent.subsidiaryCount === 1 ? "" : "s") +
        ".</p>" +
        "<h4>Subsidiaries</h4><p>" +
        parent.subsidiaries
          .map((sub) => {
            const row = trackedRows.find((r) => r.label === sub);
            return btn(esc(row?.displayName || studioDisplayName(sub, simYear, simMonth)), "inspectStudio", sub, "link");
          })
          .join(" · ") +
        "</p>";
    } else {
      const prof = studioProfile(studio.label);
      const exec = studio.companyIndex != null ? studioExecutive(s, s.companies[studio.companyIndex]) : null;
      const siblings = trackedRows.filter((r) => r.parent === studio.parent && r.label !== studio.label);
      body =
        execCard(h, exec, studio.isPlayer ? s.producer : null) +
        "<h4>Ownership History</h4>" +
        ownershipTimeline(prof, simYear, simMonth, esc, studio.parent) +
        "<h4>Parent / Subsidiaries</h4>" +
        "<p>Parent: " +
        parentLink(h, studio.parent, studio.label, parents) +
        "</p>" +
        (siblings.length
          ? "<p>Sister studios: " +
            siblings
              .map((r) => btn(esc(r.displayName || r.label), "inspectStudio", r.label, "link"))
              .join(" · ") +
            "</p>"
          : "<p>No sister studios under this parent in the current directory.</p>");
    }
  } else {
    const split = marketSplit(memberRows);
    const labels = isParent ? parent.subsidiaries : [studio.label];
    const companies = memberRows
      .map((r) => (r.companyIndex != null ? s.companies[r.companyIndex] : null))
      .filter(Boolean);
    const slate = collectLiveSlate(
      s,
      labels,
      memberRows.map((r) => r.companyIndex),
      memberRows.some((r) => r.isPlayer),
    );
    const franchises = collectFranchises(s, labels, companies);
    body =
      kpiGrid([
        ["Rolling 52-Wk Share", (isParent ? parent.rolling52WeekMarketShare : studio.rolling52WeekMarketShare).toFixed(1) + "%"],
        ["Annual Share", (isParent ? parent.annualMarketShare : studio.annualMarketShare).toFixed(1) + "%"],
        ["Lifetime WW Gross", money(isParent ? parent.lifetimeBoxOffice : studio.lifetimeBoxOffice)],
        ["Sim Studio Revenue", money(split.simRevenue)],
        ["Historical Gross", split.histCount + " films · " + money(split.histGross)],
        ["Simulated Gross", split.simCount ? split.simCount + " films · " + money(split.simGross) : "No simulated releases yet"],
      ]) +
      (split.simCount
        ? ""
        : emptyState("No simulated releases yet. Historical catalog figures stay separate from live studio revenue.")) +
      "<h4>Active &amp; upcoming slate</h4>" +
      (slate.length
        ? table(
            "Title|Studio|Year|Status|Franchise|Worldwide Gross",
            slate.map((f) => [
              esc(f.title),
              esc(f.studio),
              f.year,
              esc(f.status),
              f.franchise ? esc(f.franchise) : "—",
              f.gross == null ? "—" : money(f.gross),
            ]),
          )
        : emptyState("No active or upcoming simulated titles on this slate.")) +
      "<h4>Franchises</h4>" +
      (franchises.length
        ? '<p class="studio-franchise-list">' + franchises.map((fn) => '<span class="badge-muted">' + esc(fn) + "</span>").join(" ") + "</p>"
        : emptyState("No franchises are tied to this studio in the current game."));
  }

  return header + '<div class="studio-profile-body">' + body + "</div></section>";
}

export function studioDirectoryPanel(s, h, state = {}) {
  const { panel, table, btn, esc, money } = h;
  const viewMode = state.studioView === "parents" ? "parents" : "studios";
  const selectedLabel = state.selectedStudio || null;

  const { simYear, simMonth, rows } = computeStudioMetrics(s);
  const { parents } = computeParentRollups(s);
  const trackedRows = rows.filter((r) => r.isPlayer || r.companyIndex != null || studioProfile(r.label));

  if (selectedLabel) {
    const profile = renderStudioProfile(s, h, state, { simYear, simMonth, trackedRows, parents });
    if (profile) return profile;
  }

  const toolbar =
    '<div class="report-toolbar">' +
    btn("20 Studios (Subsidiaries)", "studioView", "studios", viewMode === "studios" ? "gold" : "") +
    btn("Parent Companies (Consolidated)", "studioView", "parents", viewMode === "parents" ? "gold" : "") +
    "</div>" +
    '<p class="panel-lead">Industry standings as of ' +
    simYear +
    "-" +
    String(simMonth).padStart(2, "0") +
    " — tracking rolling 52-week market share, annual box office, lifetime theatrical grosses, and studio revenue across major labels and parent groups.</p>";

  const mainTable =
    viewMode === "parents"
      ? table(
          "Parent Company|Subsidiaries|Rolling 52-Wk Share|Annual Share|Lifetime WW Gross|Studio Revenue (Sim)|Historical Records",
          parents.map((p) => [
            btn("<strong>" + esc(p.parent) + "</strong>", "inspectStudio", parentInspectId(p.parent), "link"),
            p.subsidiaries
              .map((sub) => btn(esc(studioDisplayName(sub, simYear, simMonth)), "inspectStudio", sub, "link"))
              .join(", "),
            p.rolling52WeekMarketShare.toFixed(1) + "%",
            p.annualMarketShare.toFixed(1) + "%",
            money(p.lifetimeBoxOffice),
            money(p.studioRevenue),
            p.historicalRecords.count + " (" + money(p.historicalRecords.lifetimeGross) + ")",
          ]),
        )
      : table(
          "Studio|Parent Company|Studio Executive|Rolling 52-Wk Share|Annual Share|Lifetime WW Gross|Studio Revenue (Sim)|Historical Records",
          trackedRows.map((r) => [
            btn(esc(r.displayName || r.label) + (r.isPlayer ? " ★" : ""), "inspectStudio", r.label, "link"),
            isIndependentParent(r.parent, r.label)
              ? "Independent"
              : parents.some((p) => p.parent === r.parent)
                ? btn(esc(r.parent), "inspectStudio", parentInspectId(r.parent), "link")
                : esc(r.parent),
            r.executive
              ? esc(r.executive.name) + (r.executive.dualProducer ? " <small>(Dual-Hat)</small>" : "")
              : r.isPlayer
                ? esc(s.producer)
                : "—",
            r.rolling52WeekMarketShare.toFixed(1) + "%",
            r.annualMarketShare.toFixed(1) + "%",
            money(r.lifetimeBoxOffice),
            money(r.studioRevenue),
            r.historicalRecords.count + " (" + money(r.historicalRecords.lifetimeGross) + ")",
          ]),
        );

  return panel(
    viewMode === "parents"
      ? "Parent Companies · Consolidated Market Share (" + parents.length + ")"
      : "Industry Market Share & Studio Directory (" + trackedRows.length + " studios)",
    toolbar + '<div class="studio-dir">' + mainTable + "</div>",
  );
}

export function producersLeaderboardPanel(s, h, state = {}) {
  const { panel, table, stats, select, btn, esc, money } = h;
  const sortBy = state.producerSort || "lifetimeGross";
  const selectedId = state.selectedProducer ?? null;
  const board = producerLeaderboard(s, sortBy);

  let detailHtml = "";
  if (selectedId !== null && selectedId !== "" && !state.omitDetail) {
    const p = board.find((x) => String(x.id) === String(selectedId));
    if (p) {
      detailHtml = panel(
        "Producer Career Profile · " + esc(p.name),
        btn("✕ Close producer", "inspectProducer", "") +
          stats([
            ["Studio Affiliation", esc(p.studioAffiliation)],
            ["Lifetime WW Box Office", money(p.lifetimeGross)],
            ["Average Film Gross", money(p.averageGross)],
            ["Credited Films", p.creditsCount],
            ["Best Picture Wins / Nods", p.bestPictureWins + " / " + p.bestPictureNods],
            ["Producer Awards", p.producerAwardWins + " wins · " + p.producerAwardNods + " nods"],
          ]) +
          (p.dualExecutive && p.executiveRole
            ? '<p><span class="badge-dual">Dual-Hat: ' + esc(p.executiveRole) + "</span></p>"
            : "") +
          (p.bio ? "<p>" + esc(p.bio) + "</p>" : "") +
          (p.highestGrossingFilm
            ? "<p><strong>Highest-Grossing Film:</strong> " +
              esc(p.highestGrossingFilm.title) +
              " (" +
              p.highestGrossingFilm.year +
              ") · " +
              money(p.highestGrossingFilm.gross) +
              "</p>"
            : "") +
          (p.milestones.length
            ? "<p><strong>Career Milestones:</strong> " + p.milestones.map(esc).join(" · ") + "</p>"
            : "") +
          "<h4>Credited Filmography (" +
          p.filmography.length +
          ")</h4>" +
          (p.filmography.length
            ? table(
                "Title|Year|Studio|Origin|Worldwide Gross",
                p.filmography.slice(0, 20).map((f) => [
                  esc(f.title) + estBadge(f),
                  f.year,
                  esc(f.studio),
                  f.historical ? "Historical" : f.coProduction ? "Co-Production" : "Simulated",
                  money(f.gross),
                ]),
              )
            : "<p>No released credits yet.</p>"),
      );
    }
  }

  if (state.profileOnly) return detailHtml;

  return (
    detailHtml +
    panel(
      "All-Time Producers Leaderboard (" + board.length + ")",
      "<p>Credited film producers ranked by box office and awards (Best Picture &amp; Producer of the Year). Studio executives are tracked separately unless holding dual producer credits.</p>" +
        select("Sort producers by", "producerSort", PRODUCER_SORTS, sortBy) +
        '<div class="producer-board">' +
        table(
          "Rank|Producer|Affiliation|Credits|Lifetime WW Gross|Avg Gross|Best Picture|Nods",
          board.map((p, idx) => [
            idx + 1,
            btn(esc(p.name), "inspectProducer", String(p.id), "link") +
              (p.dualExecutive ? ' <small title="Also holds Studio Executive role">(Exec+Prod)</small>' : ""),
            esc(p.studioAffiliation),
            p.creditsCount,
            money(p.lifetimeGross),
            money(p.averageGross),
            p.bestPictureWins + "W / " + p.bestPictureNods + "N",
            p.totalNods + p.totalWins,
          ]),
        ) +
        "</div>",
    )
  );
}
