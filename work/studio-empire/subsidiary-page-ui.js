// Standalone subsidiary detail page for Finances > IP & Acquisitions.
// Replaces the Owned IP & Subsidiaries list, following the Talent profile pattern.
import { date } from "./world.js";
import { eligibleHistoricalFilms } from "./history.js";
import { filmDbIdForSim, filmDbIdForHistorical, inferHistoricalGenre, detectHistoricalFranchise } from "./film-database.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { franchiseListedFilms } from "./universes.js";
import { franchiseKey, normalizeFranchiseName } from "./franchise-names.js";
import {
  subsidiarySummary,
  subsidiaryFor,
  filmCoLabelIds,
  filmLabelShare,
  operatingDivisionMechanics,
  SUBSIDIARY_NAME_MAX,
  mergeTargetsFor,
  mergedIntoSubsidiaries,
} from "./corporate.js";
import {
  operatingDivisionBenefitSummary,
  operatingDivisionWeeklyOverhead,
  OPERATING_DIVISION_BENEFIT_SPECS,
  POST_HOUSE_KIND,
  MARKETING_AGENCY_KIND,
  MUSIC_LABEL_KIND,
  postHouseWeeklyQuote,
  marketingAgencyWeeklyQuote,
  soundtrackRoyaltyTotal,
} from "./operating-division-benefits.js";
import { filmDistributorChipText } from "./distribution.js";

export const SUBSIDIARY_FILM_PAGE_SIZE = 20;

export const LABEL_PAGE_TABS = [
  ["overview", "Overview"],
  ["films", "Films"],
  ["tv", "TV"],
  ["ip", "IP & Franchises"],
  ["operations", "Operations"],
  ["financials", "Financials"],
];

export const DIVISION_PAGE_TABS = [
  ["overview", "Overview"],
  ["operations", "Operations"],
  ["financials", "Financials"],
];

const sameId = (a, b) => a != null && b != null && String(a) === String(b);

export function isFilmOrTvLabel(sum) {
  return Boolean(sum?.canBeFilmLabel || sum?.canBeTvLabel);
}

export function hasDivisionBenefit(kind) {
  return Boolean(OPERATING_DIVISION_BENEFIT_SPECS[kind]);
}

export function subsidiaryOriginKind(sub) {
  if (!sub) return "founded";
  if (sub.companyIndex != null) return "acquired";
  if (sub.kind === "IP Publisher" || sub.kind === "Rival Studio") return "acquired";
  if (sub.origin === "acquired") return "acquired";
  if ((sub.libraryFilmIds || []).length) return "acquired";
  return "founded";
}

export function subsidiaryMonthYear(s, week) {
  return String(date(s, week) || "").split(" · ")[0];
}

export function subsidiaryDateLine(s, sub) {
  const week = sub?.acquiredWeek;
  const verb = subsidiaryOriginKind(sub) === "acquired" ? "Acquired" : "Founded";
  if (week == null || week === "") return verb;
  return verb + " " + subsidiaryMonthYear(s, week);
}

export function subsidiaryLeader(s, sub) {
  const seats = s?.execSuite?.subsidiarySeats;
  const seat = seats?.[String(sub?.id)] ?? seats?.[sub?.id] ?? null;
  if (!seat || !seat.name) return { name: "", seat: null, vacant: true };
  let name = seat.name;
  if (seat.holderType === "player") name += " (Founder)";
  else if (seat.retained) name += " (Retained)";
  else if (seat.producerPresident) name += " (Producer)";
  return { name, seat, vacant: false };
}

export function subsidiaryLeadershipLine(leader) {
  return leader?.vacant || !leader?.name ? "Leadership vacant" : "Led by " + leader.name;
}

function playerFilmsFor(s, sub) {
  return (s.films || []).filter((f) => f && (sameId(f.subsidiaryId, sub.id) || filmCoLabelIds(f).some((id) => sameId(id, sub.id))));
}

function playerShowsFor(s, sub) {
  return (s.television?.series || []).filter((sh) => sh && sameId(sh.subsidiaryId, sub.id));
}

function catalogKey(title, year) {
  return String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim() + "::" + (year || "");
}

function competitionReleased(s, x) {
  if (!x) return false;
  if (x.release != null) return x.release <= (s.week || 0);
  return Boolean(x.done);
}

function historicalDbId(s, title, year) {
  if (!title || s?.timeline === "fictional") return "";
  if (year != null && year >= (s.year || 0)) return "";
  return filmDbIdForHistorical(title, year);
}

function historicalFilmVisible(s, year) {
  return s?.timeline !== "fictional" && (year == null || year < (s.year || 0));
}

export function catalogFilmGenre(s, film) {
  if (!film) return "";
  const historical = film.source === "historical" || film.historical;
  if (historical && historicalFilmVisible(s, film.year)) return inferHistoricalGenre(film.title);
  return film.genre || "";
}

function franchiseTitleKey(title) {
  return franchiseKey(normalizeFranchiseName(title || ""));
}

export function franchiseDisplayGenre(s, brand, catalog) {
  const key = franchiseTitleKey(brand?.title);
  if (!key) return "";
  for (const film of catalog || []) {
    const detected = detectHistoricalFranchise(film.title);
    const filmKey = franchiseTitleKey(film.title);
    const related =
      (detected && franchiseTitleKey(detected) === key) ||
      filmKey === key ||
      filmKey.startsWith(key + " ");
    if (!related) continue;
    const genre = catalogFilmGenre(s, film);
    if (genre) return genre;
  }
  return "";
}

export function franchiseNewFilmCount(s, brand) {
  return franchiseListedFilms(s, brand?.id).length;
}

export function subsidiaryCatalogFilms(s, sub) {
  const rows = [];
  const seen = new Set();
  const push = (row) => {
    const key = catalogKey(row.title, row.year);
    if (!row.title || seen.has(key)) return;
    seen.add(key);
    rows.push(row);
  };

  for (const rec of s.corporate?.acquiredLibrary || []) {
    if (!rec || !sameId(rec.subsidiaryId, sub.id)) continue;
    const year = rec.historicalYear || (rec.release != null ? (s.year || 0) + Math.floor(rec.release / 52) : null);
    const historical = rec.source === "historical" || rec.historicalYear;
    push({
      title: rec.title,
      year,
      genre: catalogFilmGenre(s, {
        title: rec.title,
        year,
        genre: historical ? "" : rec.genre || "",
        source: historical ? "historical" : rec.source,
        historical,
      }),
      stage: rec.stage || "Library",
      gross: (rec.dom || 0) + (rec.int || 0) || rec.historicalGross || 0,
      source: rec.source || "acquired",
      historical,
      dbId: historical
        ? historicalDbId(s, rec.title, rec.historicalYear || year)
        : rec.competitionId != null
          ? filmDbIdForSim(rec.competitionId)
          : "",
    });
  }

  for (const x of s.competition || []) {
    const belongs =
      sameId(x.subsidiaryId, sub.id) ||
      (sub.companyIndex != null && x.company === sub.companyIndex);
    if (!belongs) continue;
    const year = x.release != null ? (s.year || 0) + Math.floor(x.release / 52) : s.year;
    const released = competitionReleased(s, x);
    push({
      title: x.title,
      year,
      genre: x.genre || "",
      stage: released ? "Library" : x.stage || "Upcoming",
      gross: (x.dom || 0) + (x.int || 0),
      source: "competition",
      historical: false,
      dbId: released && x.id != null ? filmDbIdForSim(x.id) : "",
    });
  }

  if (sub.companyIndex != null && s.timeline !== "fictional") {
    const company = s.companies?.[sub.companyIndex];
    const label = company?.label || sub.name;
    const knownNames = new Set(
      [label, sub.name, ...((sub.nameHistory || []).flatMap((row) => [row?.from, row?.to]))].filter(Boolean),
    );
    for (const h of eligibleHistoricalFilms(s)) {
      if (!knownNames.has(h.studio)) continue;
      push({
        title: h.title,
        year: h.year,
        genre: catalogFilmGenre(s, { title: h.title, year: h.year, source: "historical", historical: true }),
        stage: "Library",
        gross: h.gross || 0,
        source: "historical",
        historical: true,
        dbId: historicalDbId(s, h.title, h.year),
      });
    }
  }

  rows.sort((a, b) => (b.year || 0) - (a.year || 0) || String(a.title).localeCompare(String(b.title)));
  return rows;
}

export function subsidiaryIpRows(s, sub) {
  const ips = [];
  const seenIp = new Set();
  const ipIds = new Set((sub.ipIds || []).map(String));
  for (const ip of s.empire?.ips || []) {
    if (!ip) continue;
    if (!ipIds.has(String(ip.id)) && !sameId(ip.subsidiaryId, sub.id)) continue;
    if (seenIp.has(String(ip.id))) continue;
    seenIp.add(String(ip.id));
    ips.push(ip);
  }
  const brands = [];
  const seenBrand = new Set();
  const brandIds = new Set((sub.brandIds || []).map(String));
  for (const brand of s.brands || []) {
    if (!brand || brand.deleted) continue;
    if (!brandIds.has(String(brand.id)) && !sameId(brand.subsidiaryId, sub.id)) continue;
    if (seenBrand.has(String(brand.id))) continue;
    seenBrand.add(String(brand.id));
    brands.push(brand);
  }
  return { ips, brands };
}

export function subsidiaryFilmRevenue(films, sub = null) {
  return (films || []).reduce((n, f) => n + (f.revenue || 0) * (sub ? filmLabelShare(f, sub.id) : 1), 0);
}

export function subsidiaryRevenueTotal(data) {
  return (data.sum.catalogRevenueEarned || 0) + subsidiaryFilmRevenue(data.films, data.sub) + (data.sum.tvRevenue || 0);
}

export function subsidiaryCatalogGross(catalog) {
  return (catalog || []).reduce((n, f) => n + (f.gross || 0), 0);
}

export function subsidiaryActiveSlate(films) {
  return (films || []).filter(
    (f) => f && !isSoldStudioFilm(f) && !["Library", "Cancelled", "Shelved"].includes(f.stage),
  );
}

export function subsidiaryPageData(s, sub) {
  const sum = subsidiarySummary(s, sub);
  const films = playerFilmsFor(s, sub);
  const catalog = subsidiaryCatalogFilms(s, sub);
  const shows = playerShowsFor(s, sub);
  const { ips, brands } = subsidiaryIpRows(s, sub);
  const benefit = operatingDivisionBenefitSummary(sub.kind);
  const overhead = operatingDivisionWeeklyOverhead(sub.kind);
  const mechanics = hasDivisionBenefit(sub.kind) ? operatingDivisionMechanics(s, sub.kind) : { attributed: 0, driver: "" };
  return {
    sub,
    sum,
    films,
    catalog,
    shows,
    ips,
    brands,
    benefit,
    overhead,
    mechanics,
    leader: subsidiaryLeader(s, sub),
    dateLine: subsidiaryDateLine(s, sub),
    isLabel: isFilmOrTvLabel(sum),
    catalogGross: subsidiaryCatalogGross(catalog),
    filmRevenue: subsidiaryFilmRevenue(films, sub),
    filmCount: films.length + catalog.length,
  };
}

export function visibleSubsidiaryTabs(data) {
  const tabs = data.isLabel ? LABEL_PAGE_TABS : DIVISION_PAGE_TABS;
  return tabs.filter(([id]) => {
    if (id === "overview" || id === "financials") return true;
    if (id === "films") return data.films.length + data.catalog.length > 0;
    if (id === "tv") return data.shows.length > 0;
    if (id === "ip") return data.ips.length + data.brands.length > 0;
    if (id === "operations") return Boolean(data.benefit || data.overhead || data.sum.valuationDriver || data.mechanics?.driver);
    return true;
  });
}

export function normalizeSubsidiaryPageTab(tab, data) {
  const visible = visibleSubsidiaryTabs(data);
  return visible.some(([id]) => id === tab) ? tab : visible[0]?.[0] || "overview";
}

function filmPager(offset, total, h) {
  const size = SUBSIDIARY_FILM_PAGE_SIZE;
  const pages = Math.max(1, Math.ceil(total / size) || 1);
  const page = Math.min(pages, Math.floor((offset || 0) / size) + 1);
  const prevOff = Math.max(0, (page - 2) * size);
  const nextOff = page * size;
  const prevBtn =
    page <= 1
      ? '<button type="button" class="talent-page-btn" disabled>Previous</button>'
      : h.btn("Previous", "subsidiaryFilmPage", prevOff, "talent-page-btn");
  const nextBtn =
    page >= pages
      ? '<button type="button" class="talent-page-btn" disabled>Next</button>'
      : h.btn("Next", "subsidiaryFilmPage", nextOff, "talent-page-btn");
  if (total <= size) return "";
  return (
    '<div class="talent-pager">' +
    prevBtn +
    '<span class="talent-page-label">Page ' +
    page +
    " of " +
    pages +
    "</span>" +
    nextBtn +
    "</div>"
  );
}

function tabBar(tabs, active) {
  return (
    '<div class="sub-tabs subsidiary-page-tabs" role="tablist" aria-label="Subsidiary views">' +
    tabs
      .map(
        ([id, label]) =>
          '<button type="button" role="tab" aria-selected="' +
          (active === id) +
          '" class="' +
          (active === id ? "selected" : "") +
          '" data-action="subsidiaryPageTab" data-id="' +
          id +
          '">' +
          label +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}

function pageTable(columns, rows, extraClass = "") {
  if (!rows.length) return "";
  return (
    '<div class="scroll subsidiary-table-wrap"><table class="subsidiary-table' +
    (extraClass ? " " + extraClass : "") +
    '"><colgroup>' +
    columns.map((col) => '<col class="' + (col.cls || "") + '">').join("") +
    "</colgroup><thead><tr>" +
    columns.map((col) => '<th class="' + (col.cls || "") + '">' + col.label + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (row) =>
          "<tr>" +
          row.map((cell, i) => '<td class="' + (columns[i]?.cls || "") + '">' + cell + "</td>").join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}

function filmTitleBtn(row, h) {
  if (row.playerId != null) return h.btn(h.esc(row.title), "film", row.playerId, "link");
  if (row.dbId) return h.btn(h.esc(row.title), "openFilmDb", row.dbId, "link");
  return h.esc(row.title);
}

function filmsTabHtml(s, data, state, h) {
  const rows = [
    ...data.films.map((f) => ({
      title: f.title,
      year: f.release != null ? (s.year || 0) + Math.floor(f.release / 52) : null,
      genre: f.genre || "",
      stage: f.stage || "",
      gross: (f.dom || 0) + (f.int || 0),
      playerId: f.id,
      source: "Studio",
      distributor: filmDistributorChipText(s, f),
    })),
    ...data.catalog.map((f) => ({
      ...f,
      playerId: null,
      source: "Catalog",
    })),
  ];
  const size = SUBSIDIARY_FILM_PAGE_SIZE;
  const offset = Math.min(state.subsidiaryFilmOffset || 0, Math.max(0, Math.floor((rows.length - 1) / size) * size));
  const pageRows = rows.slice(offset, offset + size);
  const showGenre = rows.some((row) => row.genre);
  const showSource = rows.some((row) => row.source === "Studio") && rows.some((row) => row.source === "Catalog");
  const showDistributor = rows.some((row) => row.distributor);
  const columns = [
    { label: "Title", cls: "sub-col-title" },
    { label: "Year", cls: "sub-col-year sub-hide-sm" },
    ...(showGenre ? [{ label: "Genre", cls: "sub-col-genre sub-hide-sm" }] : []),
    { label: "Stage", cls: "sub-col-stage" },
    ...(showDistributor ? [{ label: "Distributor", cls: "sub-col-distributor" }] : []),
    { label: "Worldwide", cls: "sub-col-gross" },
    ...(showSource ? [{ label: "Source", cls: "sub-col-source sub-hide-sm" }] : []),
  ];
  return (
    filmPager(offset, rows.length, h) +
    (rows.length > size
      ? '<p class="talent-range">' +
        (offset + 1) +
        "–" +
        Math.min(rows.length, offset + size) +
        " of " +
        rows.length +
        "</p>"
      : "") +
    pageTable(
      columns,
      pageRows.map((row) => {
        const cells = [filmTitleBtn(row, h), row.year || "—"];
        if (showGenre) cells.push(h.esc(row.genre || ""));
        cells.push(h.esc(row.stage || "—"));
        if (showDistributor) cells.push(h.esc(row.distributor || "—"));
        cells.push(row.gross ? h.money(row.gross) : "—");
        if (showSource) cells.push(h.esc(row.source));
        return cells;
      }),
      "subsidiary-films-table",
    ) +
    filmPager(offset, rows.length, h)
  );
}

function tvTabHtml(data, h) {
  return pageTable(
    [
      { label: "Series", cls: "sub-col-title" },
      { label: "Format", cls: "sub-col-genre sub-hide-sm" },
      { label: "Status", cls: "sub-col-stage" },
      { label: "Seasons", cls: "sub-col-year sub-hide-sm" },
      { label: "Revenue", cls: "sub-col-gross" },
    ],
    data.shows.map((show) => {
      const seasons = (show.seasons || []).filter((x) => x.stage !== "Cancelled").length;
      return [
        h.btn(h.esc(show.title), "openSubsidiaryShow", show.id, "link"),
        h.esc(show.format || "—"),
        h.esc(show.status || show.seasons?.[show.seasons.length - 1]?.stage || "—"),
        String(seasons),
        h.money(show.totalRevenue || 0),
      ];
    }),
  );
}

function ipTabHtml(s, data, h) {
  const ipTable = data.ips.length
    ? "<h4>Owned IP</h4>" +
      pageTable(
        [
          { label: "Title", cls: "sub-col-title" },
          { label: "Type", cls: "sub-col-genre sub-hide-sm" },
          { label: "Genre", cls: "sub-col-stage sub-hide-sm" },
          { label: "Popularity", cls: "sub-col-gross" },
        ],
        data.ips.map((ip) => [
          h.esc(ip.title),
          h.esc(ip.type || ip.rightsScope || "IP"),
          h.esc(ip.genre || "—"),
          ip.pop != null ? String(ip.pop) : "—",
        ]),
      )
    : "";
  const brandRows = data.brands.map((brand) => ({
    brand,
    genre: franchiseDisplayGenre(s, brand, data.catalog),
    newFilms: franchiseNewFilmCount(s, brand),
  }));
  const showBrandGenre = brandRows.some((row) => row.genre);
  const brandTable = data.brands.length
    ? "<h4>Franchises</h4>" +
      pageTable(
        [
          { label: "Franchise", cls: "sub-col-title" },
          ...(showBrandGenre ? [{ label: "Genre", cls: "sub-col-genre sub-hide-sm" }] : []),
          { label: "Recognition", cls: "sub-col-stage" },
          { label: "New films", cls: "sub-col-gross" },
        ],
        brandRows.map((row) => {
          const cells = [h.esc(row.brand.title)];
          if (showBrandGenre) cells.push(h.esc(row.genre || ""));
          cells.push(
            row.brand.recognition != null ? String(row.brand.recognition) : "—",
            String(row.newFilms),
          );
          return cells;
        }),
      )
    : "";
  return ipTable + brandTable;
}

function operationsTabHtml(s, data, h) {
  const rows = [];
  if (data.benefit) rows.push(["Benefit", h.esc(data.benefit)]);
  if (data.isLabel && data.overhead) rows.push(["Weekly overhead", h.money(data.overhead) + "/wk"]);
  if (data.sum.valuationDriver) rows.push(["Valuation driver", h.esc(data.sum.valuationDriver)]);
  else if (data.mechanics?.driver) rows.push(["Valuation driver", h.esc(data.mechanics.driver)]);
  if (data.mechanics?.attributed) rows.push(["Division contribution", h.money(data.mechanics.attributed)]);
  if (data.sub.kind === POST_HOUSE_KIND) {
    const quote = postHouseWeeklyQuote(s);
    rows.push(["Outside client work", h.money(quote.net) + "/wk"]);
    rows.push(["Films finished in-house", String(quote.films)]);
    rows.push(["Owned post facilities", String(quote.facilities)]);
  }
  if (data.sub.kind === MARKETING_AGENCY_KIND) {
    const quote = marketingAgencyWeeklyQuote(s);
    rows.push(["Outside client fees", h.money(quote.net) + "/wk"]);
    rows.push(["Released films", String(quote.films)]);
  }
  if (data.sub.kind === MUSIC_LABEL_KIND) {
    rows.push(["Soundtrack royalties", h.money(soundtrackRoyaltyTotal(s)) + "/wk"]);
  }
  if (!rows.length) return "<p>No operating figures recorded for this subsidiary.</p>";
  return pageTable(
    [
      { label: "Item", cls: "sub-col-title" },
      { label: "Value", cls: "sub-col-value" },
    ],
    rows,
  );
}

function financialsTabHtml(data, h) {
  const sub = data.sub;
  const sum = data.sum;
  const display = sum.displayValuation ?? sum.valuation;
  const rows = [["Valuation", h.money(display)]];
  if (sum.valuation !== display) rows.push(["Carrying valuation", h.money(sum.valuation)]);
  if (sub.purchasePrice) {
    rows.push([
      subsidiaryOriginKind(sub) === "acquired" ? "Purchase price" : "Founding cost",
      h.money(sub.purchasePrice),
    ]);
  }
  if (sum.catalogRevenueEarned) rows.push(["Catalog revenue earned", h.money(sum.catalogRevenueEarned)]);
  if (sum.annualCatalogRevenue) rows.push(["Annual catalog revenue", h.money(sum.annualCatalogRevenue) + "/yr"]);
  if (sum.newFilmsGross) rows.push(["New films worldwide gross", h.money(sum.newFilmsGross)]);
  if (data.catalogGross) rows.push(["Catalog worldwide gross", h.money(data.catalogGross)]);
  if (sum.tvRevenue) rows.push(["TV revenue", h.money(sum.tvRevenue)]);
  if (data.filmRevenue) rows.push(["Studio film revenue", h.money(data.filmRevenue)]);
  if (sub.totalCosts && sub.totalCosts !== sub.purchasePrice) rows.push(["Recorded costs", h.money(sub.totalCosts)]);
  return pageTable(
    [
      { label: "Item", cls: "sub-col-title" },
      { label: "Value", cls: "sub-col-value" },
    ],
    rows,
  );
}

function recentReleaseRows(s, data) {
  const player = data.films
    .filter((f) => ["Library", "In theaters", "Streaming"].includes(f.stage) || (f.dom || 0) + (f.int || 0) > 0)
    .map((f) => ({
      title: f.title,
      year: f.release != null ? (s.year || 0) + Math.floor(f.release / 52) : null,
      gross: (f.dom || 0) + (f.int || 0),
      playerId: f.id,
      dbId: "",
    }));
  const catalog = data.catalog
    .filter((f) => f.gross > 0)
    .map((f) => ({
      title: f.title,
      year: f.year,
      gross: f.gross,
      playerId: null,
      dbId: f.dbId,
    }));
  return [...player, ...catalog]
    .sort((a, b) => (b.gross || 0) - (a.gross || 0) || (b.year || 0) - (a.year || 0))
    .slice(0, 5);
}

function overviewTabHtml(s, data, h) {
  if (!data.isLabel) {
    const rows = [];
    if (data.benefit) rows.push(["Benefit", h.esc(data.benefit)]);
    if (data.sum.valuationDriver) rows.push(["Valuation driver", h.esc(data.sum.valuationDriver)]);
    else if (data.mechanics?.driver) rows.push(["Valuation driver", h.esc(data.mechanics.driver)]);
    if (!rows.length) return "<p>This division is open.</p>";
    return pageTable(
      [
        { label: "Item", cls: "sub-col-title" },
        { label: "Value", cls: "sub-col-value" },
      ],
      rows,
    );
  }

  const slate = subsidiaryActiveSlate(data.films);
  const recent = recentReleaseRows(s, data);
  const empty =
    !slate.length &&
    !recent.length &&
    !data.shows.length &&
    !data.catalog.length &&
    !data.ips.length &&
    !data.brands.length;
  if (empty) {
    return "<p>No films, series, or catalog titles yet. Assign a project to this label to start its slate.</p>";
  }

  const slateHtml = slate.length
    ? "<h4>Current slate</h4>" +
      pageTable(
        [
          { label: "Title", cls: "sub-col-title" },
          { label: "Stage", cls: "sub-col-stage" },
          { label: "Genre", cls: "sub-col-genre sub-hide-sm" },
        ],
        slate.slice(0, 8).map((f) => [
          h.btn(h.esc(f.title), "film", f.id, "link"),
          h.esc(f.stage || "—"),
          h.esc(f.genre || ""),
        ]),
      )
    : "";
  const recentHtml = recent.length
    ? "<h4>Top releases</h4>" +
      pageTable(
        [
          { label: "Title", cls: "sub-col-title" },
          { label: "Year", cls: "sub-col-year sub-hide-sm" },
          { label: "Worldwide", cls: "sub-col-gross" },
        ],
        recent.map((row) => [filmTitleBtn(row, h), row.year || "—", row.gross ? h.money(row.gross) : "—"]),
      )
    : "";
  const seriesHtml =
    !slate.length && !recent.length && data.shows.length
      ? "<h4>Series</h4>" + tvTabHtml(data, h)
      : "";
  const ipHtml =
    !slate.length && !recent.length && (data.ips.length || data.brands.length)
      ? ipTabHtml(s, data, h)
      : "";
  return slateHtml + recentHtml + seriesHtml + ipHtml;
}

function headerHtml(data, state, h, s) {
  const sum = data.sum;
  const kpis = [["Valuation", h.money(sum.displayValuation ?? sum.valuation)]];
  if (data.isLabel) kpis.push(["Revenue earned", h.money(subsidiaryRevenueTotal(data))]);
  else if (data.overhead) kpis.push(["Overhead", h.money(data.overhead) + "/wk"]);
  if (data.filmCount) kpis.push(["Films", String(data.filmCount)]);
  if (data.shows.length) kpis.push(["TV series", String(data.shows.length)]);
  const ipCount = data.ips.length + data.brands.length;
  if (ipCount) kpis.push(["IP & franchises", String(ipCount)]);
  const renaming = String(state?.subsidiaryRenameId ?? "") === String(data.sub.id);
  const draft = renaming && state?.subsidiaryRenameDraft != null && state.subsidiaryRenameDraft !== ""
    ? state.subsidiaryRenameDraft
    : sum.name;
  const titleRow = renaming
    ? '<form class="sub-rename-form" data-action="renameSubsidiary" data-id="' +
      h.esc(String(data.sub.id)) +
      '"><input name="name" maxlength="' +
      SUBSIDIARY_NAME_MAX +
      '" value="' +
      h.esc(draft) +
      '" aria-label="Subsidiary name"><button class="gold" type="submit">Save</button>' +
      h.btn("Cancel", "cancelRenameSubsidiary", data.sub.id, "sub-cancel-rename") +
      "</form>"
    : "<h3>" +
      h.esc(sum.name) +
      "</h3>" +
      h.btn("Rename", "promptRenameSubsidiary", data.sub.id, "sub-rename-btn");
  const error = renaming && state?.subsidiaryRenameError
    ? '<p class="subsidiary-rename-error" role="alert">' + h.esc(state.subsidiaryRenameError) + "</p>"
    : "";
  return (
    '<div class="subsidiary-page-header">' +
    '<div class="subsidiary-page-title-row">' +
    titleRow +
    "</div>" +
    error +
    '<p class="subsidiary-page-meta">' +
    h.esc(sum.kind) +
    " · " +
    h.esc(data.dateLine) +
    " · " +
    h.esc(subsidiaryLeadershipLine(data.leader)) +
    "</p>" +
    h.stats(kpis) +
    mergedHistoryHtml(s, data, h) +
    "</div>"
  );
}

function seatName(s, sub) {
  const seats = s?.execSuite?.subsidiarySeats;
  const seat = seats?.[String(sub?.id)] ?? seats?.[sub?.id] ?? null;
  if (!seat || !seat.name) return "";
  return seat.name + (seat.holderType === "player" ? " (Founder)" : "");
}

function mergeBlock(s, data, state, h) {
  const targets = mergeTargetsFor(s, data.sub.id);
  if (!targets.length) return "";
  const draft = state.subsidiaryMergeDraft || {};
  const chosen = targets.find((t) => String(t.id) === String(draft.targetId ?? "")) || targets[0];
  const options = targets
    .map(
      (t) =>
        '<option value="' + h.esc(String(t.id)) + '"' + (t === chosen ? " selected" : "") + ">" + h.esc(t.name) + "</option>",
    )
    .join("");
  const sourceLeader = seatName(s, data.sub);
  const targetLeader = seatName(s, chosen);
  // Always offer the choice of which president leads the merged company. Seat holders are
  // shown generically (executive, producer, or the founder), and a vacant seat is listed too.
  const bothVacant = !sourceLeader && !targetLeader;
  const draftKeep = String(draft.keepPresident ?? "");
  const keep = draftKeep === "none" && bothVacant
    ? "none"
    : draftKeep === String(data.sub.id)
      ? "source"
      : draftKeep === String(chosen.id)
        ? "target"
        : targetLeader || !sourceLeader
          ? "target"
          : "source";
  const radio = (value, label, checked) =>
    '<label class="subsidiary-merge-choice"><input type="radio" name="keepPresident" value="' +
    h.esc(String(value)) +
    '"' +
    (checked ? " checked" : "") +
    "> " +
    h.esc(label) +
    "</label>";
  const leaders =
    '<fieldset class="subsidiary-merge-leaders"><legend>President who leads the merged company</legend>' +
    radio(String(chosen.id), (targetLeader || "Vacant seat") + " · from " + chosen.name, keep === "target") +
    radio(String(data.sub.id), (sourceLeader || "Vacant seat") + " · from " + data.sub.name, keep === "source") +
    (bothVacant ? radio("none", "Leave vacant", keep === "none") : "") +
    "</fieldset>";
  const error = state.subsidiaryMergeError
    ? '<p class="subsidiary-rename-error" role="alert">' + h.esc(state.subsidiaryMergeError) + "</p>"
    : "";
  return (
    '<form class="subsidiary-fold-confirm subsidiary-merge-form" data-action="mergeSubsidiary" data-id="' +
    h.esc(String(data.sub.id)) +
    '">' +
    "<h4>Merge " + h.esc(data.sum.name) + " into another subsidiary</h4>" +
    '<p class="subsidiary-merge-note">Its films, series, IP, library titles, and agreements move to the subsidiary you keep.</p>' +
    error +
    '<div class="subsidiary-merge-fields">' +
    '<label>Merge into<select name="targetId" aria-label="Surviving subsidiary">' + options + "</select></label>" +
    '<label>New name (optional)<input name="name" maxlength="' + SUBSIDIARY_NAME_MAX + '" value="' + h.esc(draft.name ?? "") + '" placeholder="' + h.esc(chosen.name) + '"></label>' +
    "</div>" +
    leaders +
    '<div class="subsidiary-fold-actions">' +
    '<button class="gold" type="submit">Merge</button>' +
    h.btn("Cancel", "cancelMergeSubsidiary", data.sub.id) +
    "</div></form>"
  );
}

function mergedHistoryHtml(s, data, h) {
  const merged = mergedIntoSubsidiaries(s, data.sub);
  if (!merged.length) return "";
  return (
    '<p class="subsidiary-merged-history">Merged in: ' +
    merged
      .map((m) => h.esc(m.name) + (m.mergedWeek != null ? " (" + h.esc(subsidiaryMonthYear(s, m.mergedWeek)) + ")" : ""))
      .join(", ") +
    "</p>"
  );
}

function foldBlock(data, state, h, s) {
  if (state.subsidiaryMergeOpen) return "";
  if (state.subsidiaryFoldConfirm) {
    const detail = data.isLabel
      ? "Folding closes this subsidiary. Its films, series, and catalog titles return to the main studio."
      : "Folding closes this division. The studio loses its benefit and weekly overhead.";
    return (
      '<div class="subsidiary-fold-confirm">' +
      "<h4>Fold " +
      h.esc(data.sum.name) +
      "?</h4>" +
      "<p>" +
      detail +
      "</p>" +
      '<div class="subsidiary-fold-actions">' +
      h.btn("Confirm fold", "confirmFoldSubsidiary", data.sub.id, "gold") +
      h.btn("Cancel", "cancelFoldSubsidiary", data.sub.id) +
      "</div></div>"
    );
  }
  return (
    '<div class="subsidiary-fold-bar">' +
    h.btn("Fold subsidiary", "requestFoldSubsidiary", data.sub.id) +
    (mergeTargetsFor(s, data.sub.id).length ? h.btn("Merge into…", "requestMergeSubsidiary", data.sub.id) : "") +
    "</div>"
  );
}

function partnerLabel(partner) {
  if (partner == null || partner === "") return "";
  return String(partner);
}

function showDetailHtml(s, data, show, h) {
  const latest = (show.seasons || [])[show.seasons.length - 1];
  const seasons = (show.seasons || []).filter((x) => x.stage !== "Cancelled").length;
  const sr =
    latest?.showrunnerId === "PLAYER"
      ? s.producer || "President"
      : latest?.showrunnerId != null && s.people?.[latest.showrunnerId]
        ? s.people[latest.showrunnerId].name
        : "";
  const rows = [
    ["Format", h.esc(show.format || "—")],
    ["Genre", h.esc(show.genre || "—")],
    ["Status", h.esc(show.status || latest?.stage || "—")],
    ["Seasons", String(seasons)],
    ["Revenue", h.money(show.totalRevenue || 0)],
    ["Cost", h.money(show.totalCost || 0)],
  ];
  const partner = partnerLabel(latest?.partner);
  if (partner) rows.push(["Network / partner", h.esc(partner)]);
  if (sr) rows.push(["Showrunner", h.esc(sr)]);
  if (latest?.quality != null) rows.push(["Latest quality", "Q" + latest.quality]);
  if (latest?.viewership) rows.push(["Latest viewership", latest.viewership + "M"]);
  return (
    '<div class="subsidiary-page subsidiary-show-page">' +
    '<div class="talent-profile-back">' +
    h.btn("← Back to " + h.esc(data.sum.name), "closeSubsidiaryShow", 0, "talent-back") +
    "</div>" +
    h.panel(h.esc(show.title), pageTable(
      [
        { label: "Item", cls: "sub-col-title" },
        { label: "Value", cls: "sub-col-value" },
      ],
      rows,
    )) +
    "</div>"
  );
}

export function subsidiaryPageHtml(s, state, h) {
  const id = state?.subsidiaryDetailId;
  const sub = subsidiaryFor(s, id);
  if (!sub || sub.active === false) return "";
  const data = subsidiaryPageData(s, sub);
  if (state.subsidiaryShowId != null && state.subsidiaryShowId !== "") {
    const show = data.shows.find((sh) => sameId(sh.id, state.subsidiaryShowId));
    if (show) return showDetailHtml(s, data, show, h);
  }
  const tabs = visibleSubsidiaryTabs(data);
  const tab = normalizeSubsidiaryPageTab(state.subsidiaryDetailTab, data);
  let body = "";
  if (tab === "films") body = filmsTabHtml(s, data, state, h);
  else if (tab === "tv") body = tvTabHtml(data, h);
  else if (tab === "ip") body = ipTabHtml(s, data, h);
  else if (tab === "operations") body = operationsTabHtml(s, data, h);
  else if (tab === "financials") body = financialsTabHtml(data, h);
  else body = overviewTabHtml(s, data, h);

  return (
    '<div class="subsidiary-page talent-profile-only">' +
    '<div class="talent-profile-back">' +
    h.btn("← Back to Owned IP & Subsidiaries", "closeSubsidiary", 0, "talent-back") +
    "</div>" +
    headerHtml(data, state, h, s) +
    tabBar(tabs, tab) +
    h.panel(tabs.find(([tabId]) => tabId === tab)?.[1] || "Overview", body) +
    (state.subsidiaryMergeOpen ? mergeBlock(s, data, state, h) : foldBlock(data, state, h, s)) +
    "</div>"
  );
}

export function findActiveSubsidiary(s, id) {
  const sub = subsidiaryFor(s, id);
  return sub && sub.active !== false ? sub : null;
}
