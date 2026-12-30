// Standalone subsidiary detail page for Finances > IP & Acquisitions.
// Replaces the Owned IP & Subsidiaries list, following the Talent profile pattern.
import { date } from "./world.js";
import { eligibleHistoricalFilms } from "./history.js";
import { filmDbIdForSim, filmDbIdForHistorical } from "./film-database.js";
import {
  subsidiarySummary,
  subsidiaryFor,
  operatingDivisionMechanics,
} from "./corporate.js";
import {
  operatingDivisionBenefitSummary,
  operatingDivisionWeeklyOverhead,
  OPERATING_DIVISION_BENEFIT_SPECS,
  POST_HOUSE_KIND,
  postHouseWeeklyQuote,
} from "./operating-division-benefits.js";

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

export function subsidiaryDateLine(s, sub) {
  const week = sub?.acquiredWeek;
  const verb = subsidiaryOriginKind(sub) === "acquired" ? "Acquired" : "Founded";
  if (week == null || week === "") return verb;
  return verb + " " + date(s, week);
}

export function subsidiaryLeader(s, sub) {
  const seats = s?.execSuite?.subsidiarySeats;
  const seat = seats?.[String(sub?.id)] ?? seats?.[sub?.id] ?? null;
  if (!seat || !seat.name) return { name: "Vacant", seat: null };
  let name = seat.name;
  if (seat.holderType === "player") name += " (Founder)";
  else if (seat.retained) name += " (Retained)";
  return { name, seat };
}

function playerFilmsFor(s, sub) {
  return (s.films || []).filter((f) => f && sameId(f.subsidiaryId, sub.id));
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
    push({
      title: rec.title,
      year,
      genre: rec.genre || "",
      stage: rec.stage || "Library",
      gross: (rec.dom || 0) + (rec.int || 0) || rec.historicalGross || 0,
      source: rec.source || "acquired",
      dbId:
        rec.source === "historical" || rec.historicalYear
          ? filmDbIdForHistorical(rec.title, rec.historicalYear || year)
          : rec.competitionId != null
            ? filmDbIdForSim(rec.competitionId)
            : rec.id != null
              ? filmDbIdForSim(rec.id)
              : "",
    });
  }

  for (const x of s.competition || []) {
    const belongs =
      sameId(x.subsidiaryId, sub.id) ||
      (sub.companyIndex != null && x.company === sub.companyIndex);
    if (!belongs) continue;
    const year = x.release != null ? (s.year || 0) + Math.floor(x.release / 52) : s.year;
    push({
      title: x.title,
      year,
      genre: x.genre || "",
      stage: x.done || (x.release != null && x.release <= (s.week || 0)) ? "Library" : x.stage || "Upcoming",
      gross: (x.dom || 0) + (x.int || 0),
      source: "competition",
      dbId: x.id != null ? filmDbIdForSim(x.id) : "",
    });
  }

  if (sub.companyIndex != null && s.timeline !== "fictional") {
    const company = s.companies?.[sub.companyIndex];
    const label = company?.label || sub.name;
    for (const h of eligibleHistoricalFilms(s)) {
      if (h.studio !== label && h.studio !== sub.name) continue;
      push({
        title: h.title,
        year: h.year,
        genre: h.genre || "",
        stage: "Library",
        gross: h.gross || 0,
        source: "historical",
        dbId: filmDbIdForHistorical(h.title, h.year),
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
      revenue: f.revenue || 0,
      playerId: f.id,
      source: "Studio",
    })),
    ...data.catalog.map((f) => ({
      ...f,
      revenue: null,
      playerId: null,
      source: "Catalog",
    })),
  ];
  const size = SUBSIDIARY_FILM_PAGE_SIZE;
  const offset = Math.min(state.subsidiaryFilmOffset || 0, Math.max(0, Math.floor((rows.length - 1) / size) * size));
  const pageRows = rows.slice(offset, offset + size);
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
    h.table(
      "Title|Year|Genre|Stage|Worldwide|Source",
      pageRows.map((row) => [
        filmTitleBtn(row, h),
        row.year || "—",
        h.esc(row.genre || "—"),
        h.esc(row.stage || "—"),
        row.gross ? h.money(row.gross) : "—",
        h.esc(row.source),
      ]),
    ) +
    filmPager(offset, rows.length, h)
  );
}

function tvTabHtml(s, data, h) {
  return h.table(
    "Series|Format|Status|Seasons|Revenue",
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

function ipTabHtml(data, h) {
  const ipTable = data.ips.length
    ? "<h4>Owned IP</h4>" +
      h.table(
        "Title|Type|Genre|Popularity",
        data.ips.map((ip) => [
          h.esc(ip.title),
          h.esc(ip.type || ip.rightsScope || "IP"),
          h.esc(ip.genre || "—"),
          ip.pop != null ? String(ip.pop) : "—",
        ]),
      )
    : "";
  const brandTable = data.brands.length
    ? "<h4>Franchises</h4>" +
      h.table(
        "Franchise|Genre|Recognition|Films",
        data.brands.map((brand) => [
          h.esc(brand.title),
          h.esc(brand.genre || "—"),
          brand.recognition != null ? String(brand.recognition) : "—",
          brand.entries != null ? String(brand.entries) : "—",
        ]),
      )
    : "";
  return ipTable + brandTable;
}

function operationsTabHtml(s, data, h) {
  const rows = [];
  if (data.benefit) rows.push(["Benefit", h.esc(data.benefit)]);
  if (data.overhead) rows.push(["Weekly overhead", h.money(data.overhead) + "/wk"]);
  if (data.sum.valuationDriver) rows.push(["Valuation driver", h.esc(data.sum.valuationDriver)]);
  else if (data.mechanics?.driver) rows.push(["Valuation driver", h.esc(data.mechanics.driver)]);
  if (data.mechanics?.attributed) rows.push(["Division contribution", h.money(data.mechanics.attributed)]);
  if (data.sub.kind === POST_HOUSE_KIND) {
    const quote = postHouseWeeklyQuote(s);
    rows.push(["Outside client work", h.money(quote.net) + "/wk"]);
    rows.push(["Films finished in-house", String(quote.films)]);
    rows.push(["Owned post facilities", String(quote.facilities)]);
  }
  if (!rows.length) return "<p>No operating figures recorded for this subsidiary.</p>";
  return h.table("Item|Value", rows);
}

function financialsTabHtml(data, h) {
  const sub = data.sub;
  const sum = data.sum;
  const rows = [
    ["Valuation", h.money(sum.displayValuation ?? sum.valuation)],
    ["Carrying valuation", h.money(sum.valuation)],
  ];
  if (sub.purchasePrice) rows.push(["Purchase / founding cost", h.money(sub.purchasePrice)]);
  if (sum.catalogRevenueEarned) rows.push(["Catalog revenue earned", h.money(sum.catalogRevenueEarned)]);
  if (sum.annualCatalogRevenue) rows.push(["Annual catalog revenue", h.money(sum.annualCatalogRevenue) + "/yr"]);
  if (sum.newFilmsGross) rows.push(["New films worldwide gross", h.money(sum.newFilmsGross)]);
  if (sum.historicalCatalogGross) rows.push(["Catalog worldwide gross", h.money(sum.historicalCatalogGross)]);
  if (sum.tvRevenue) rows.push(["TV revenue", h.money(sum.tvRevenue)]);
  const filmRevenue = data.films.reduce((n, f) => n + (f.revenue || 0), 0);
  if (filmRevenue) rows.push(["Studio film revenue", h.money(filmRevenue)]);
  if (data.overhead) rows.push(["Weekly overhead", h.money(data.overhead) + "/wk"]);
  if (sub.totalCosts) rows.push(["Recorded costs", h.money(sub.totalCosts)]);
  return h.table("Item|Value", rows);
}

function overviewTabHtml(s, data, h) {
  const sum = data.sum;
  const bits = [];
  if (data.isLabel) {
    if (sum.canBeFilmLabel) {
      bits.push(["Catalog films", String(sum.catalogFilmCount)]);
      bits.push(["Studio films", String(sum.newFilmCount)]);
      bits.push(["Active slate", String(sum.activeSlateCount)]);
    }
    if (sum.canBeTvLabel) bits.push(["TV series", String(sum.tvSeriesCount || 0)]);
    if (sum.ipCount) bits.push(["IP titles", String(sum.ipCount)]);
    if (sum.brandCount) bits.push(["Franchises", String(sum.brandCount)]);
  }
  if (data.benefit) bits.push(["Division benefit", h.esc(data.benefit)]);
  if (data.overhead) bits.push(["Weekly overhead", h.money(data.overhead) + "/wk"]);
  const slate = data.films.filter((f) => !["Library", "Cancelled", "Shelved"].includes(f.stage));
  const slateHtml =
    data.isLabel && slate.length
      ? "<h4>Current slate</h4>" +
        h.table(
          "Title|Stage|Genre",
          slate.slice(0, 8).map((f) => [h.btn(h.esc(f.title), "film", f.id, "link"), h.esc(f.stage || "—"), h.esc(f.genre || "—")]),
        )
      : "";
  return (bits.length ? h.stats(bits) : "") + slateHtml;
}

function headerHtml(data, h) {
  const sum = data.sum;
  const revenue = sum.catalogRevenueEarned || sum.tvRevenue || 0;
  const kpis = [
    ["Valuation", h.money(sum.displayValuation ?? sum.valuation)],
    ["Revenue", h.money(revenue)],
  ];
  if (sum.canBeFilmLabel) kpis.push(["Studio films", String(sum.newFilmCount)]);
  if (sum.canBeTvLabel) kpis.push(["TV series", String(sum.tvSeriesCount || 0)]);
  if (data.overhead) kpis.push(["Overhead", h.money(data.overhead) + "/wk"]);
  return (
    '<div class="subsidiary-page-header">' +
    "<h3>" +
    h.esc(sum.name) +
    "</h3>" +
    '<p class="subsidiary-page-meta">' +
    h.esc(sum.kind) +
    " · " +
    h.esc(data.dateLine) +
    " · Led by " +
    h.esc(data.leader.name) +
    "</p>" +
    h.stats(kpis) +
    "</div>"
  );
}

function foldBlock(data, state, h) {
  if (state.subsidiaryFoldConfirm) {
    return (
      '<div class="subsidiary-fold-confirm">' +
      "<h4>Fold " +
      h.esc(data.sum.name) +
      "?</h4>" +
      "<p>Folding closes this subsidiary. Its films, series, and catalog titles return to the main studio.</p>" +
      '<div class="subsidiary-fold-actions">' +
      h.btn("Confirm fold", "confirmFoldSubsidiary", data.sub.id, "gold") +
      h.btn("Cancel", "cancelFoldSubsidiary", data.sub.id) +
      "</div></div>"
    );
  }
  return (
    '<div class="subsidiary-fold-bar">' +
    h.btn("Fold subsidiary", "requestFoldSubsidiary", data.sub.id) +
    "</div>"
  );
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
  if (latest?.partner) rows.push(["Network / partner", h.esc(latest.partner)]);
  if (sr) rows.push(["Showrunner", h.esc(sr)]);
  if (latest?.quality != null) rows.push(["Latest quality", "Q" + latest.quality]);
  if (latest?.viewership) rows.push(["Latest viewership", latest.viewership + "M"]);
  return (
    '<div class="subsidiary-page subsidiary-show-page">' +
    '<div class="talent-profile-back">' +
    h.btn("← Back to " + h.esc(data.sum.name), "closeSubsidiaryShow", 0, "talent-back") +
    "</div>" +
    h.panel(h.esc(show.title), h.table("Item|Value", rows)) +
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
  else if (tab === "tv") body = tvTabHtml(s, data, h);
  else if (tab === "ip") body = ipTabHtml(data, h);
  else if (tab === "operations") body = operationsTabHtml(s, data, h);
  else if (tab === "financials") body = financialsTabHtml(data, h);
  else body = overviewTabHtml(s, data, h);

  return (
    '<div class="subsidiary-page talent-profile-only">' +
    '<div class="talent-profile-back">' +
    h.btn("← Back to Owned IP & Subsidiaries", "closeSubsidiary", 0, "talent-back") +
    "</div>" +
    headerHtml(data, h) +
    tabBar(tabs, tab) +
    h.panel(tabs.find(([id]) => id === tab)?.[1] || "Overview", body) +
    foldBlock(data, state, h) +
    "</div>"
  );
}

export function findActiveSubsidiary(s, id) {
  const sub = subsidiaryFor(s, id);
  return sub && sub.active !== false ? sub : null;
}
