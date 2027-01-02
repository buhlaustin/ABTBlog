// Streaming Management hub: Overview, Catalog, Marketplace, Originals,
// Subscriptions, and Licensing Agreements. Copy is written for players.

import { date, genres } from "./world.js";
import {
  library,
  eligibility,
  requirements,
  summary,
  competition,
  availableOn,
  launchReady,
  streamingPnL,
  filterStreamingWindows,
  previewBulkWindows,
} from "./network.js";
import {
  marketplaceListing,
  quoteStreamingLicense,
  listStreamingLicenses,
  fullCatalog,
  licensedCatalog,
  catalogMetrics,
  titleCountLabel,
  packageTypeLabel,
  paymentLabel,
  territoryLabel,
  MARKET_PAGE_SIZE,
  blendedArpu,
  STREAMING_LICENSE_MIN_WEEKS,
  STREAMING_LICENSE_MAX_WEEKS,
  STREAMING_LICENSE_DEFAULT_WEEKS,
} from "./streaming-licenses.js";
import { studioValuation } from "./production.js";

let streamingTab = "overview";
let streamingMarket = {
  query: "",
  media: "all",
  studio: "all",
  genre: "all",
  packageType: "packages",
  sort: "recommended",
  affordable: false,
  page: 1,
};
let catalogView = { query: "", badge: "all", media: "all", page: 1 };
let windowsQuery = "";
let windowsStatus = "all";
let windowsPage = 1;
let windowsResult = "";
export const WINDOWS_PAGE_SIZE = 24;
let agreementsPage = 1;

export function setStreamingTab(tab) {
  streamingTab = tab || "overview";
}
export function setStreamingMarket(next) {
  const resetPage = next && (next.page == null) && Object.keys(next).some((k) => k !== "page");
  streamingMarket = { ...streamingMarket, ...next };
  if (resetPage) streamingMarket.page = 1;
}
export function setCatalogView(next) {
  const resetPage = next && next.page == null && Object.keys(next).some((k) => k !== "page");
  catalogView = { ...catalogView, ...next };
  if (resetPage) catalogView.page = 1;
}
export function setAgreementsPage(page) {
  agreementsPage = Math.max(1, Number(page) || 1);
}
export function setWindowsQuery(query) {
  windowsQuery = String(query ?? "");
  windowsPage = 1;
}
export function setWindowsStatus(status) {
  windowsStatus = ["all", "exclusive", "shared", "none"].includes(status) ? status : "all";
  windowsPage = 1;
}
export function setWindowsPage(page) {
  windowsPage = Math.max(1, Math.floor(Number(page)) || 1);
}
export function getWindowsView() {
  return { query: windowsQuery, status: windowsStatus, page: windowsPage };
}
export function setWindowsResult(message = "") {
  windowsResult = message;
}
export function getStreamingMarket() {
  return streamingMarket;
}
export function getCatalogView() {
  return catalogView;
}
export function getWindowsQuery() {
  return windowsQuery;
}

function windowEligible(s) {
  return library(s)
    .filter((f) => !f.original)
    .slice()
    .sort((a, b) => (b.release ?? 0) - (a.release ?? 0) || String(a.title || "").localeCompare(String(b.title || "")));
}

const PACKAGE_PILLS = [
  ["packages", "Packages & Bundles"],
  ["all", "All"],
  ["studio", "Studio Libraries"],
  ["pack", "Genre Packs"],
  ["franchise", "Franchise Bundles"],
  ["title", "Individual Titles"],
];

function pager(kind, page, pages, total) {
  if (pages <= 1) {
    return (
      '<p class="stream-pageinfo">' +
      total +
      (kind === "catalog" || kind === "windows" ? (total === 1 ? " title" : " titles") : kind === "agreements" ? (total === 1 ? " agreement" : " agreements") : total === 1 ? " offer" : " offers") +
      "</p>"
    );
  }
  return (
    '<div class="stream-pager">' +
    '<button type="button" data-stream-page="' +
    kind +
    ':prev"' +
    (page <= 1 ? " disabled" : "") +
    ">Previous</button>" +
    '<span class="stream-pageinfo">Page ' +
    page +
    " of " +
    pages +
    " · " +
    total +
    "</span>" +
    '<button type="button" data-stream-page="' +
    kind +
    ':next"' +
    (page >= pages ? " disabled" : "") +
    ">Next</button>" +
    "</div>"
  );
}

function kpi(label, value, hint) {
  return (
    '<div class="stream-kpi"><small>' +
    label +
    "</small><strong>" +
    value +
    "</strong>" +
    (hint ? "<span>" + hint + "</span>" : "") +
    "</div>"
  );
}

function badge(kind) {
  return (
    '<span class="catalog-badge catalog-badge-' +
    String(kind || "").toLowerCase() +
    '">' +
    kind +
    "</span>"
  );
}

export function renderStreamingHub(s, h) {
  const { btn, field, form, select, panel, esc, money, filmLink, go, stats } = h;
  const e = s.empire;
  const p = e.service;
  const yn = ["No", "Yes"];
  const directed = (x) => (x?.manual ? " †" : "");

  function streamingTabs() {
    const tabs = [
      ["overview", "Overview"],
      ["catalog", "My Catalog"],
      ["marketplace", "Licensing Marketplace"],
      ["originals", "Originals"],
      ["subscriptions", "Subscription Management"],
      ["agreements", "Licensing Agreements"],
    ];
    return (
      '<div class="sub-tabs streaming-tabs">' +
      tabs
        .map(([id, label]) => btn(label, "streamingTab", id, streamingTab === id ? "selected" : ""))
        .join("") +
      "</div>"
    );
  }

  function settings(x) {
    return (
      field("Monthly price ($)", "price", x.price ?? 11, 1, 100) +
      select(
        "Territories",
        "territories",
        [
          [1, "Domestic"],
          [2, "Domestic + Europe"],
          [3, "Worldwide"],
        ],
        x.territories,
      ) +
      field("Weekly marketing ($K, thousands)", "marketing", x.marketing ?? 80, 0, 10000) +
      field("Weekly content ($K, thousands)", "content", x.content ?? 60, 0, 10000)
    );
  }

  function launchPanel() {
    const films = library(s);
    const values = eligibility(s);
    const valuation = studioValuation(s);
    return panel(
      "Launch a streaming service",
      '<div class="stream-kpis">' +
        kpi("Cash", money(values.cash), "Need " + money(requirements.cash)) +
        kpi("Reputation", String(values.rep), "Need " + requirements.rep) +
        kpi("Valuation", money(valuation), "Catalog and capital") +
        kpi("Licensed titles ready", String(licensedCatalog(s).length), "Available on launch day") +
        "</div>" +
        "<p>Launch investment " +
        money(requirements.investment) +
        ". You can start with an empty library and license films or series first. Subscribers follow catalog size, quality, exclusivity, genre mix, and recognizable franchises.</p>" +
        (launchReady(s)
          ? form(
              "launch",
              field("Name", "title", s.studio + " Play") +
                field("Weeks to launch", "wait", 1, 0) +
                settings({}) +
                select("Initial library", "initial", ["All", "Selected"]) +
                "<details><summary>Select titles</summary>" +
                (films
                  .filter((f) => availableOn(s, f) <= s.week)
                  .map(
                    (f) =>
                      '<label><input type="checkbox" name="include' +
                      f.id +
                      '">' +
                      esc(f.title) +
                      "</label>",
                  )
                  .join("") || "<p>No owned titles yet. Licensed titles already signed will be ready on launch day.</p>") +
                "</details>",
              "Invest $25M",
            )
          : s.rules
            ? go(18)
            : go(7)),
    );
  }

  function ranksPanel() {
    const rows = [...competition(s), ...(p ? [p] : [])].sort((a, b) => b.subs - a.subs);
    return panel(
      "Subscription rankings",
      '<div class="stream-rank-grid">' +
        rows
          .map(
            (x) =>
              '<article class="stream-rank-card' +
              (x.player || x === p ? " is-player" : "") +
              '"><header><strong>' +
              esc(x.name) +
              directed(x) +
              "</strong><span>" +
              x.subs.toLocaleString() +
              " subscribers</span></header><dl><div><dt>Price</dt><dd>$" +
              x.price +
              "</dd></div><div><dt>Library</dt><dd>" +
              x.library +
              "</dd></div><div><dt>Latest original</dt><dd>" +
              esc(x.latest || "—") +
              "</dd></div><div><dt>Exclusive</dt><dd>" +
              esc(x.exclusive || "—") +
              "</dd></div></dl></article>",
          )
          .join("") +
        "</div>",
    );
  }

  function catalogStrength() {
    const m = catalogMetrics(s);
    return (
      '<div class="stream-kpis">' +
      kpi("Catalog titles", String(m.count), m.licensed + " licensed") +
      kpi("Average quality", m.count ? m.quality.toFixed(0) : "—", m.genres + " genres") +
      kpi("Exclusive titles", String(m.exclusives), m.franchises + " franchises") +
      kpi("Originals", String(m.originals), m.originals ? "Avg " + m.originalQuality.toFixed(0) : "None yet") +
      "</div>"
    );
  }

  function overviewPanel() {
    const ranks = ranksPanel();
    if (!p) {
      return (
        launchPanel() +
        panel(
          "Overview",
          "<p>Sign licenses in the marketplace before launch if you want a catalog on day one. An empty service attracts almost no subscribers.</p>" +
            catalogStrength(),
        ) +
        ranks
      );
    }
    const m = summary(s);
    const pnl = streamingPnL(s);
    const peak = Math.max(1, ...p.history.map((x) => x[1]));
    return (
      panel(
        esc(p.name) + directed(p) + " · " + date(s, p.launch),
        '<div class="stream-kpis">' +
          kpi("Subscribers", p.subs.toLocaleString(), "Peak " + p.peak.toLocaleString()) +
          kpi("MRR", money(m.MRR), "ARR " + money(m.ARR)) +
          kpi("Weekly churn", (p.churn || 0).toFixed(2) + "%", "Net " + (p.adds - p.drops)) +
          kpi("Operating net", money(pnl.net), "Trailing 52 weeks") +
          "</div>" +
          '<div class="stream-split">' +
          '<section class="stream-ledger"><h4>Revenue</h4>' +
          kpi("Subscriptions", money(pnl.subscriptions)) +
          kpi("Advertising", money(pnl.ads)) +
          kpi("Total revenue", money(pnl.revenue)) +
          "</section>" +
          '<section class="stream-ledger"><h4>Costs</h4>' +
          kpi("Licensing", money(pnl.licensing)) +
          kpi("Originals", money(pnl.originals)) +
          kpi("Operations", money(pnl.operations)) +
          "</section></div>" +
          catalogStrength() +
          stats([
            ["New", p.adds],
            ["Cancelled", p.drops],
            ["Share", m["Share %"] + "%"],
            ["Library", p.library],
            ["Reputation", p.reputation],
            ["Satisfaction", p.satisfaction ?? "—"],
            ["Ad revenue (week)", money(p.adIncome || 0)],
            ["Monthly ARPU", "$" + blendedArpu(p).toFixed(2)],
          ]) +
          "<details><summary>Subscriber history · four-week samples</summary>" +
          '<div class="bars">' +
          p.history
            .map(
              ([, n]) =>
                '<i style="height:' + Math.max(4, Math.round((n / peak) * 100)) + '%"></i>',
            )
            .join("") +
          "</div>" +
          (p.history.length
            ? '<div class="scroll"><table><thead><tr><th>Week</th><th>Subscribers</th><th>Net</th></tr></thead><tbody>' +
              p.history
                .slice()
                .reverse()
                .map(([w, n, v]) => "<tr><td>" + date(s, w) + "</td><td>" + n + "</td><td>" + money(v) + "</td></tr>")
                .join("") +
              "</tbody></table></div>"
            : "<p>History appears after the first weeks on air.</p>") +
          "</details>" +
          (s.rules
            ? "<details><summary>Direct streaming †</summary>" +
              form(
                "directStream",
                field("Subscribers", "subs", p.subs, 0, 1e9) +
                  field("Price", "price", p.price, 1, 100) +
                  field("Base weekly cost per territory ($K, thousands)", "base", p.base, 0, 1e7) +
                  select("Freeze subscribers", "fixed", yn, p.fixed ? "Yes" : "No"),
                "Apply override",
              ) +
              "</details>"
            : ""),
      ) + ranks
    );
  }

  function catalogPanel() {
    const q = String(catalogView.query || "")
      .trim()
      .toLowerCase();
    const rows = fullCatalog(s).filter((t) => {
      if (catalogView.badge !== "all" && t.badge !== catalogView.badge) return false;
      if (catalogView.media !== "all" && t.media !== catalogView.media) return false;
      if (q && !(t.title + " " + (t.studio || "") + " " + (t.genre || "")).toLowerCase().includes(q)) return false;
      return true;
    });
    const counts = {
      owned: fullCatalog(s).filter((t) => t.badge === "Owned").length,
      licensed: fullCatalog(s).filter((t) => t.badge === "Licensed").length,
      original: fullCatalog(s).filter((t) => t.badge === "Original").length,
    };
    const pageSize = 12;
    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    const page = Math.max(1, Math.min(pages, catalogView.page || 1));
    const slice = rows.slice((page - 1) * pageSize, page * pageSize);
    return panel(
      "My Catalog",
      "<p>Owned titles belong to the studio or its subsidiaries. Licensed titles stay only for the contract term. Originals were commissioned for this service.</p>" +
        '<div class="stream-kpis">' +
        kpi("Owned", String(counts.owned)) +
        kpi("Licensed", String(counts.licensed)) +
        kpi("Original", String(counts.original)) +
        kpi("Showing", String(rows.length), "of " + fullCatalog(s).length) +
        "</div>" +
        '<div class="lib-tools streaming-catalog-tools">' +
        '<label>Search<input name="catalogQuery" value="' +
        esc(catalogView.query) +
        '"></label>' +
        select(
          "Badge",
          "catalogBadge",
          [
            ["all", "All badges"],
            ["Owned", "Owned"],
            ["Licensed", "Licensed"],
            ["Original", "Original"],
          ],
          catalogView.badge,
        ) +
        select(
          "Media",
          "catalogMedia",
          [
            ["all", "All"],
            ["film", "Films"],
            ["series", "Series"],
          ],
          catalogView.media,
        ) +
        "</div>" +
        (slice.length
          ? '<div class="stream-card-grid">' +
            slice
              .map(
                (t) =>
                  '<article class="stream-card"><header><strong>' +
                  esc(t.title) +
                  "</strong>" +
                  badge(t.badge) +
                  "</header><p>" +
                  (t.media === "series" ? "Series" : "Film") +
                  " · " +
                  esc(t.genre || "—") +
                  " · Quality " +
                  (t.quality ?? "—") +
                  "</p><p>" +
                  esc(t.franchise || "No franchise") +
                  " · " +
                  (t.exclusive ? "Exclusive" : "Shared") +
                  "</p><p>" +
                  (t.expires != null ? "Expires " + date(s, t.expires) : "No expiration") +
                  "</p></article>",
              )
              .join("") +
            "</div>"
          : "<p>No titles match these filters.</p>") +
        pager("catalog", page, pages, rows.length),
    );
  }

  function quoteFor(offer) {
    try {
      return quoteStreamingLicense(s, {
        offerId: offer.id,
        exclusive: "Yes",
        territory: "worldwide",
        weeks: STREAMING_LICENSE_DEFAULT_WEEKS,
        payment: "upfront",
      });
    } catch {
      return { total: offer.annualFee || 0 };
    }
  }

  function marketplacePanel() {
    const listing = marketplaceListing(s, { ...streamingMarket, pageSize: MARKET_PAGE_SIZE });
    const studios = ["all", ...new Set(marketplaceListing(s, { packageType: "all", pageSize: 9999 }).all.map((o) => o.studio))];
    return panel(
      "Licensing Marketplace",
      "<p>Licenses grant streaming rights only. They do not transfer franchise ownership, sequels, remakes, or merchandise rights. You can sign deals before launch so the service opens with a catalog.</p>" +
        '<div class="stream-pills">' +
        PACKAGE_PILLS.map(
          ([id, label]) =>
            '<button type="button" class="stream-pill' +
            (streamingMarket.packageType === id ? " selected" : "") +
            '" data-stream-pack="' +
            id +
            '">' +
            label +
            "</button>",
        ).join("") +
        "</div>" +
        '<div class="lib-tools streaming-market-tools">' +
        '<label>Search<input name="streamQuery" value="' +
        esc(streamingMarket.query) +
        '"></label>' +
        select("Media", "streamMedia", [["all", "All"], ["film", "Films"], ["series", "Series"]], streamingMarket.media) +
        select("Studio", "streamStudio", studios.map((x) => [x, x === "all" ? "All studios" : x]), streamingMarket.studio) +
        select("Genre", "streamGenre", [["all", "All genres"], ...genres.map((g) => [g, g])], streamingMarket.genre) +
        select(
          "Package",
          "streamPackage",
          [
            ["packages", "Packages & Bundles"],
            ["all", "All offers"],
            ["title", "Individual titles"],
            ["franchise", "Franchise bundles"],
            ["studio", "Studio libraries"],
            ["pack", "Genre packs"],
          ],
          streamingMarket.packageType,
        ) +
        select(
          "Sort by",
          "streamSort",
          [
            ["recommended", "Recommended"],
            ["priceAsc", "Price: Low to High"],
            ["priceDesc", "Price: High to Low"],
            ["titles", "Most Titles"],
            ["quality", "Highest Quality"],
            ["newest", "Newest"],
          ],
          streamingMarket.sort,
        ) +
        '<label class="stream-afford">Affordable Only<input type="checkbox" name="streamAffordable"' +
        (streamingMarket.affordable ? " checked" : "") +
        "></label>" +
        "</div>" +
        (listing.offers.length
          ? '<div class="stream-card-grid">' +
            listing.offers
              .map((offer) => {
                const quote = quoteFor(offer);
                const preview = offer.titles
                  .slice(0, 4)
                  .map((t) => esc(t.title))
                  .join(", ");
                return (
                  '<article class="stream-card stream-offer"><header><strong>' +
                  esc(offer.title) +
                  '</strong><span class="stream-type">' +
                  esc(packageTypeLabel(offer.packageType)) +
                  "</span></header><p>" +
                  esc(offer.studio) +
                  " · " +
                  esc(offer.countLabel || titleCountLabel(offer.titles)) +
                  " · Quality " +
                  offer.quality +
                  "</p><p class=\"stream-price\">From " +
                  money(quote.total) +
                  " / year exclusive worldwide</p><p class=\"stream-preview\">" +
                  preview +
                  (offer.titles.length > 4 ? " +" + (offer.titles.length - 4) + " more" : "") +
                  "</p><details><summary>Sign this license</summary>" +
                  form(
                    "signStreamLicense",
                    '<input type="hidden" name="offerId" value="' +
                      esc(offer.id) +
                      '">' +
                      select("Rights", "exclusive", ["Yes", "No"], "Yes") +
                      select(
                        "Territory",
                        "territory",
                        [
                          ["worldwide", "Worldwide"],
                          ["domestic", "Domestic"],
                          ["international", "International"],
                        ],
                        "worldwide",
                      ) +
                      field(
                        "Duration (weeks)",
                        "weeks",
                        STREAMING_LICENSE_DEFAULT_WEEKS,
                        STREAMING_LICENSE_MIN_WEEKS,
                        STREAMING_LICENSE_MAX_WEEKS,
                      ) +
                      select(
                        "Payment",
                        "payment",
                        [
                          ["upfront", "Pay upfront"],
                          ["recurring", "Weekly payments"],
                          ["revshare", "Revenue share"],
                        ],
                        "upfront",
                      ) +
                      select("Renewal option", "renewalOption", ["Yes", "No"], "Yes"),
                    "Sign license",
                    offer.id,
                  ) +
                  "</details></article>"
                );
              })
              .join("") +
            "</div>"
          : "<p>No matching titles are available. Owned and subsidiary films are never offered back as paid licenses.</p>") +
        pager("market", listing.page, listing.pages, listing.total),
    );
  }

  function originalsPanel() {
    if (!p) {
      return panel(
        "Originals",
        "<p>Launch the service to commission exclusive films and series. You can still license a catalog before launch.</p>",
      );
    }
    const originals = s.films.filter((f) => f.original);
    const eligible = windowEligible(s);
    const shown = filterStreamingWindows(eligible, windowsQuery, windowsStatus);
    const windowPages = Math.max(1, Math.ceil(shown.length / WINDOWS_PAGE_SIZE));
    windowsPage = Math.max(1, Math.min(windowPages, windowsPage));
    const visibleWindows = shown.slice((windowsPage - 1) * WINDOWS_PAGE_SIZE, windowsPage * WINDOWS_PAGE_SIZE);
    const exclusivePreview = previewBulkWindows(s, shown, "Yes");
    const sharedPreview = previewBulkWindows(s, shown, "No");
    const bulkButton = (label, mode, preview) =>
      '<button type="button" class="' + (mode === "Yes" ? "gold" : "") +
      '" data-action="windowBulk" data-exclusive="' + mode + '"' +
      (preview.changed ? "" : " disabled") + ">" +
      label + " (" + preview.changed + ")</button>";
    return (
      panel(
        "Originals",
        "<p>Commission a film or series for this service. Production still runs through the studio slate and Television desk.</p>" +
          '<div class="stream-split">' +
          '<section class="stream-form-card"><h4>Streaming film</h4>' +
          form(
            "create",
            field("Title", "title", "Untitled Original") +
              field("Premise", "premise", "A streaming original.", undefined, undefined, undefined, 1000) +
              select("Genre", "genre", genres, "Drama") +
              select("Audience", "audience", ["Adults", "Teens", "Families"], "Adults") +
              select("Rating", "rating", ["G", "PG", "PG-13", "R"], "PG-13") +
              field("Budget ($K, thousands)", "budget", 800, 200) +
              '<input type="hidden" name="streamingOriginal" value="1">' +
              '<input type="hidden" name="streamFormat" value="Film">',
            "Commission streaming film",
          ) +
          "</section>" +
          '<section class="stream-form-card"><h4>Streaming series</h4>' +
          form(
            "createTvSeries",
            field("Series title", "title", "Untitled Series") +
              select("Format", "format", ["Streaming Original", "Limited Series", "Ongoing Series"], "Streaming Original") +
              select("Genre", "genre", genres, "Drama") +
              field("Episodes", "episodes", 8, 1) +
              '<input type="hidden" name="distribution" value="Own Streaming">',
            "Commission streaming series",
          ) +
          "</section></div>" +
          (originals.length
            ? '<div class="stream-card-grid">' +
              originals
                .map(
                  (f) =>
                    '<article class="stream-card"><header><strong>' +
                    filmLink(f) +
                    "</strong>" +
                    badge("Original") +
                    "</header><p>Audience " +
                    (f.audienceScore ?? "—") +
                    " · Attributed signups " +
                    (f.signups || 0) +
                    "</p><p>" +
                    (!f.series ? "Film" : f.ended ? "Ended" : f.nextSeason ? "Renewed" : "Series") +
                    "</p></article>",
                )
                .join("") +
              "</div>"
            : "<p>No streaming originals yet.</p>"),
      ) +
      panel(
        "Streaming windows (" + eligible.length + ")",
        eligible.length
          ? '<div class="lib-tools streaming-windows-tools">' +
            '<label>Search titles<input name="windowsQuery" value="' +
            esc(windowsQuery) +
            '" placeholder="Title" autocomplete="off"></label>' +
            '<label class="streaming-windows-filter">Status<select name="windowsStatus">' +
            [["all", "All"], ["exclusive", "Exclusive"], ["shared", "Shared"], ["none", "No window"]]
              .map(([value, label]) => '<option value="' + value + '"' + (windowsStatus === value ? " selected" : "") + ">" + label + "</option>")
              .join("") +
            "</select></label>" +
            "</div>" +
            '<div class="streaming-windows-bulk">' +
            bulkButton("Make all exclusive", "Yes", exclusivePreview) +
            bulkButton("Make all shared", "No", sharedPreview) +
            '<span>' + shown.length +
            (shown.length === 1 ? " matching title" : " matching titles") +
            (windowPages > 1 ? " across all pages" : "") +
            "</span>" +
            (windowsResult ? '<p class="streaming-windows-result" role="status">' + esc(windowsResult) + "</p>" : "") +
            "</div>" +
            (shown.length
              ? '<div class="stream-card-grid streaming-windows-grid">' +
                visibleWindows
                  .map(
                    (f) =>
                      '<article class="stream-card"><header><strong>' +
                      esc(f.title) +
                      "</strong></header><p>" +
                      (f.onAir != null
                        ? date(s, f.onAir) + (f.exclusiveHome ? " · exclusive" : " · shared")
                        : "Available " + date(s, availableOn(s, f))) +
                      "</p><details><summary>Set window</summary>" +
                      form(
                        "window",
                        field("Weeks until streaming", "wait", availableOn(s, f) - s.week, 0) +
                          select("Exclusive", "exclusive", yn),
                        "Set window",
                        f.id,
                      ) +
                      (f.onAir != null ? btn("Remove window", "removeWindow", f.id) : "") +
                      "</details></article>",
                  )
                  .join("") +
                "</div>" +
                pager("windows", windowsPage, windowPages, shown.length)
              : "<p>No titles match that search.</p>")
          : "<p>Owned library titles appear here after release.</p>",
      )
    );
  }

  function subscriptionsPanel() {
    if (!p) return panel("Subscription Management", "<p>Launch the service to set prices, tiers, and advertising.</p>");
    const tiers = p.tiers || {};
    const arpu = blendedArpu(p);
    return panel(
      "Subscription Management",
      '<div class="stream-kpis">' +
        kpi("Headline price", "$" + p.price) +
        kpi("Blended ARPU", "$" + arpu.toFixed(2)) +
        kpi("Weekly churn", (p.churn || 0).toFixed(2) + "%") +
        kpi("Ad revenue (week)", money(p.adIncome || 0), (p.ads?.load ?? 0) + "% ad load") +
        "</div>" +
        '<div class="stream-tier-grid">' +
        [
          ["ads", "Ad-supported", tiers.ads],
          ["standard", "Standard", tiers.standard],
          ["premium", "Premium / 4K", tiers.premium],
        ]
          .map(
            ([id, label, tier]) =>
              '<article class="stream-card stream-tier"><header><strong>' +
              label +
              "</strong><span>" +
              (tier?.enabled === false ? "Off" : "On") +
              "</span></header><p class=\"stream-price\">$" +
              (tier?.price ?? (id === "standard" ? p.price : "—")) +
              " / month</p><p>Mix " +
              Math.round((tier?.mix ?? 0) * 100) +
              "%</p></article>",
          )
          .join("") +
        "</div>" +
        form(
          "configureSubscriptions",
          field("Ad-supported price ($)", "adsPrice", tiers.ads?.price ?? 7, 1, 100) +
            field("Standard price ($)", "standardPrice", tiers.standard?.price ?? p.price, 1, 100) +
            field("Premium price ($)", "premiumPrice", tiers.premium?.price ?? 18, 1, 100) +
            select("Ad-supported tier", "adsEnabled", yn, tiers.ads?.enabled === false ? "No" : "Yes") +
            select("Standard tier", "standardEnabled", yn, "Yes") +
            select("Premium tier", "premiumEnabled", yn, "Yes") +
            field("Ad-supported mix %", "adsMix", Math.round((tiers.ads?.mix ?? 0.35) * 100), 0, 100) +
            field("Standard mix %", "standardMix", Math.round((tiers.standard?.mix ?? 0.5) * 100), 0, 100) +
            field("Premium mix %", "premiumMix", Math.round((tiers.premium?.mix ?? 0.15) * 100), 0, 100) +
            select("Advertising", "adsOn", yn, p.ads?.enabled === false ? "No" : "Yes") +
            field("Ad load", "adLoad", p.ads?.load ?? 40, 0, 100) +
            field("Weekly marketing ($K, thousands)", "marketing", p.marketing ?? 80, 0, 10000) +
            field("Weekly content ($K, thousands)", "content", p.content ?? 60, 0, 10000) +
            select(
              "Territories",
              "territories",
              [
                [1, "Domestic"],
                [2, "Domestic + Europe"],
                [3, "Worldwide"],
              ],
              p.territories,
            ),
          "Update subscriptions",
        ),
    );
  }

  function agreementsPanel() {
    const rows = listStreamingLicenses(s);
    const pageSize = 8;
    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    const page = Math.max(1, Math.min(pages, agreementsPage || 1));
    const slice = rows.slice((page - 1) * pageSize, page * pageSize);
    return panel(
      "Licensing Agreements",
      rows.length
        ? '<div class="stream-card-grid">' +
          slice
            .map((a) => {
              const st = a.streaming || {};
              const titles = st.titles || [];
              return (
                '<article class="stream-card"><header><strong>' +
                esc(a.counterparty?.name || "Studio") +
                "</strong><span>" +
                esc(a.status) +
                "</span></header><p>" +
                esc(packageTypeLabel(st.packageType)) +
                " · " +
                esc(titleCountLabel(titles)) +
                "</p><p>" +
                esc(titles[0]?.title || a.title) +
                (titles.length > 1 ? " +" + (titles.length - 1) + " more" : "") +
                "</p><p>" +
                (st.exclusive ? "Exclusive" : "Non-exclusive") +
                " · " +
                esc(territoryLabel(st.territory)) +
                " · " +
                esc(paymentLabel(st.payment)) +
                "</p><p>Cost " +
                money(st.total || 0) +
                (st.payment === "recurring" ? " · " + money(st.weekly || 0) + " / week" : "") +
                (st.payment === "revshare" ? " · " + Math.round((st.revShare || 0) * 100) + "% of subscription revenue" : "") +
                "</p><p>" +
                Math.max(0, (a.endWeek || 0) - (a.startWeek || 0)) +
                " weeks · Expires " +
                date(s, a.endWeek) +
                "</p>" +
                (a.status === "Active" || a.status === "Expired"
                  ? '<div class="stream-actions">' +
                    btn("Renew", "renewStreamLicense", a.id) +
                    btn("Do not renew", "declineStreamRenewal", a.id) +
                    "</div>"
                  : "") +
                "</article>"
              );
            })
            .join("") +
          "</div>" +
          pager("agreements", page, pages, rows.length)
        : "<p>No streaming licenses yet. Sign titles in the Licensing Marketplace, including before launch.</p>",
    );
  }

  const body =
    streamingTab === "catalog"
      ? catalogPanel()
      : streamingTab === "marketplace"
        ? marketplacePanel()
        : streamingTab === "originals"
          ? originalsPanel()
          : streamingTab === "subscriptions"
            ? subscriptionsPanel()
            : streamingTab === "agreements"
              ? agreementsPanel()
              : overviewPanel();
  return streamingTabs() + body;
}
