// IP Marketplace: deal-card grid with featured franchises, category pills,
// filters, sorting, pagination and a rights portfolio.
import { date, genres as gameGenres } from "./world.js";
import { quoteIP, rightsScopes, defaultScopeFor, withCachedQuoteSkill, franchiseSaleValue, franchiseSaleHint, indexFranchiseSaleLedger } from "./empire.js";
import { isPublicDomainRight, rosterFor, franchisePotentialLabel } from "./ip-market.js";

export const IP_MARKET_PAGE_SIZE = 24;

// Latest catalog model produced by renderIpMarketplace.
let currentCatalog = null;
export const getIpMarketCatalog = () => currentCatalog;
// Full catalog card markup (every entry, in catalog order). The browser mounts
// only the current page; this is for tests and tooling that inspect all cards.
export const renderIpMarketCatalogHtml = () =>
  currentCatalog ? currentCatalog.entries.map((entry) => currentCatalog.renderCard(entry)).join("") : "";

export const IP_CATEGORY_PILLS = [
  ["", "All"],
  ["Comics & graphic novels", "Comics & Superheroes"],
  ["Video games", "Video Games"],
  ["Novels & series", "Literature"],
  ["Anime & manga", "Anime & Manga"],
  ["Classic franchises", "Classic Franchises"],
  ["Television", "Television"],
  ["Tabletop & toys", "Tabletop & Toys"],
  ["Stage", "Stage Plays"],
  ["Biography & non-fiction", "Biographies"],
  ["Simulated", "Studio Originals"],
  ["pd", "Free Public Domain"],
];

const FEATURED = [
  "The Avengers", "Spider-Man", "X-Men", "Batman", "Superman", "Star Wars", "Harry Potter",
  "Pokémon", "Grand Theft Auto", "Justice League", "The Lord of the Rings", "Super Mario",
  "Fantastic Four", "Jurassic Park", "James Bond", "The Legend of Zelda",
];

const CATEGORY_LABEL = Object.fromEntries(IP_CATEGORY_PILLS.map(([k, v]) => [k, v]));

const priceBand = (p) =>
  p <= 0 ? "free" : p < 1000 ? "u1" : p < 25000 ? "1to25" : p < 150000 ? "25to150" : p < 1000000 ? "150to1b" : "1bplus";

const yearLabel = (y) => (y == null ? "" : y < 0 ? Math.abs(y) + " BCE" : String(y));

export function renderIpMarketplace(s, h) {
  return withCachedQuoteSkill(s, () => renderIpMarketplaceUncached(s, h));
}

function renderIpMarketplaceUncached(s, h) {
  const { btn, field, form, select, panel, esc, money } = h;
  const e = s.empire;
  const ips = e.ips.filter((x) => !x.retired);
  const pd = (x) => isPublicDomainRight(x);
  const held = (x) => !!x.deal;

  const quotes = (x) => ({
    buy: quoteIP(s, x, "Purchase"),
    license: quoteIP(s, x, "Exclusive"),
    option: quoteIP(s, x, "Option"),
  });
  const affordable = (x) => !held(x) && !x.rival && (pd(x) || Math.min(...Object.values(quotes(x))) <= s.cash);

  const statusOf = (x) => {
    if (!x.deal) return x.rival ? "Reserved" : "";
    if (pd(x)) return "Non-exclusive adaptation";
    return x.deal === "Purchase" ? "Owned" : x.deal === "Option" ? "Optioned" : "Licensed";
  };

  const secureForm = (x, term, label, cls) =>
    '<form class="ipm-buy" data-action="secure" data-id="' + x.id + '"><input type="hidden" name="term" value="' + term + '"><button class="' + cls + '">' + label + "</button></form>";

  const rosterPills = (x) => {
    const roster = rosterFor(x).filter((n) => n !== x.hero || rosterFor(x).length > 1);
    if (roster.length < 2) return "";
    const shown = roster.slice(0, 4);
    const more = roster.length - shown.length;
    return (
      '<div class="ipm-roster" title="' + esc(roster.join(", ")) + '">' +
      shown.map((n) => '<span class="ipm-char">' + esc(n) + "</span>").join("") +
      (more > 0 ? '<span class="ipm-char ipm-more">+' + more + " more</span>" : "") +
      "</div>"
    );
  };

  const audienceOf = (x) =>
    x.audience || (x.genre === "Animation" ? "Family" : x.genre === "Superhero" ? "Four-quadrant" : "Adults");

  function card(x, featured = false) {
    const category = x.realWorld ? x.category || "Novels & series" : "Simulated";
    const q = quotes(x);
    const status = statusOf(x);
    const isPd = pd(x);
    const roster = rosterFor(x);
    const search = [x.title, x.hero, x.holder, x.type, x.genre, category, x.description, ...roster]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    const cardGenres = [x.genre, x.secondaryGenre, ...(Array.isArray(x.genres) ? x.genres : [])]
      .filter(Boolean)
      .map((g) => String(g).toLowerCase());
    const genresAttr = cardGenres.length ? "|" + cardGenres.join("|") + "|" : "";
    const owner = x.deal === "Purchase" && !isPd ? s.studio : x.holder;
    const priceText = (n) => (isPd ? "$0" : money(n));
    let actions = "";
    if (x.rival && !x.deal) {
      actions = '<p class="ipm-note">Licensed to ' + esc(s.companies[x.bidder]?.label || "a rival studio") + " until " + date(s, x.rival) + "</p>";
    } else if (x.deal) {
      actions =
        '<div class="ipm-actions">' +
        (x.deal === "Sharing" ? "" : btn("Develop adaptation", "original", x.brand, "gold")) +
        "</div>" +
        '<details class="ipm-manage"><summary>Manage rights</summary>' +
        "<p>" +
        esc(status) +
        (x.paid ? " · Paid " + money(x.paid) : isPd ? " · Claimed for $0" : "") +
        (x.end ? " · through " + date(s, x.end) : x.deal === "Purchase" ? (isPd ? "" : " · in perpetuity") : "") +
        (x.deadline ? " · Shoot by " + date(s, x.deadline - 1) : "") +
        (x.deal === "Royalty" ? " · " + x.rate + "% of receipts" : "") +
        "</p>" +
        (isPd ? "<p><small>The underlying public-domain work remains free and non-exclusive; other studios may adapt it too.</small></p>" : "") +
        "<p><small>Scope · " + esc(x.rightsScope || defaultScopeFor(x, x.deal)) + "</small></p>" +
        form(
          "upgradeRights",
          select("Rights scope", "rightsScope", rightsScopes.map((sc) => [sc, sc]), x.rightsScope || defaultScopeFor(x, x.deal)),
          "Upgrade rights",
          x.id,
        ) +
        "</details>";
    } else if (isPd) {
      actions =
        '<div class="ipm-actions">' +
        secureForm(x, "Purchase", "Adapt ($0)", "gold") +
        "</div>" +
        '<p class="ipm-note">Public-domain works are free to adapt and can never be reserved exclusively.</p>';
    } else {
      const can = (n) => (n <= s.cash ? "" : " disabled");
      actions =
        '<div class="ipm-actions">' +
        secureForm(x, "Purchase", "Buy · " + money(q.buy), "gold").replace("<button", "<button" + can(q.buy)) +
        secureForm(x, "Exclusive", "License · " + money(q.license), "").replace("<button", "<button" + can(q.license)) +
        secureForm(x, "Option", "Option · " + money(q.option), "").replace("<button", "<button" + can(q.option)) +
        "</div>" +
        '<details class="ipm-manage"><summary>Negotiate & terms</summary>' +
        form(
          "secure",
          select("Terms", "term", ["Purchase", "Exclusive", "Option", "Royalty", "Sharing"].map((t) => [
            t,
            t + " · " + money(quoteIP(s, x, t)) + (t === "Purchase" ? "" : " / " + x.weeks + " weeks") + (t === "Royalty" ? " + " + x.rate + "%" : ""),
          ])) +
            select("Rights scope", "rightsScope", [["", "Default for term"], ...rightsScopes.map((sc) => [sc, sc])]),
          "Secure rights",
          x.id,
        ) +
        (x.nextOffer > s.week
          ? "<p>" + (x.discount < 1 ? "Reduced fee" : "Counteroffer +5%") + " until " + date(s, x.nextOffer) + "</p>"
          : btn("Negotiate · risk a 5% increase for 15% off", "bargain", x.id)) +
        "</details>";
    }
    return (
      '<article class="ipm-card' + (featured ? " ipm-featured-card" : "") + (x.deal ? " ipm-held" : "") + (isPd ? " ipm-pd" : "") + '"' +
      ' data-ip-market-item data-id="' + x.id + '"' +
      ' data-category="' + esc(category) + '"' +
      ' data-pd="' + (isPd ? 1 : 0) + '"' +
      ' data-price="' + priceBand(isPd ? 0 : x.price) + '"' +
      ' data-priceval="' + (isPd ? 0 : x.price) + '"' +
      ' data-genres="' + esc(genresAttr) + '"' +
      ' data-pop="' + (x.pop || 0) + '"' +
      ' data-year="' + (x.realWorld && x.published != null ? x.published : -99999) + '"' +
      ' data-title="' + esc(String(x.title).toLowerCase()) + '"' +
      ' data-held="' + (held(x) ? 1 : 0) + '"' +
      ' data-affordable="' + (affordable(x) ? 1 : 0) + '"' +
      ' data-featured="' + (FEATURED.includes(x.title) ? 1 : 0) + '"' +
      ' data-search="' + esc(search) + '">' +
      '<div class="ipm-card-head"><div><h4>' + esc(x.title) + (x.manual ? " †" : "") + "</h4>" +
      '<small class="ipm-meta">' +
      esc([x.realWorld && x.published != null ? yearLabel(x.published) : "", x.type].filter(Boolean).join(" · ")) +
      "</small></div>" +
      (status ? '<span class="ipm-status' + (isPd ? " ipm-status-pd" : "") + '">' + esc(status) + "</span>" : "") +
      "</div>" +
      '<div class="ipm-pills"><span class="ipm-pill">' + esc(CATEGORY_LABEL[category] || category) + "</span>" +
      (isPd ? '<span class="ipm-pill ipm-pill-free">Non-exclusive · Public Domain ($0)</span>' : "") +
      '<span class="ipm-pill ipm-pill-soft">' + esc(x.genre || "") + "</span></div>" +
      '<p class="ipm-holder">Rights holder · <strong>' + esc(owner || "Independent") + "</strong></p>" +
      '<p class="ipm-logline">' + esc(x.description || "") + "</p>" +
      rosterPills(x) +
      '<div class="ipm-facts"><span>Audience · <strong>' + esc(audienceOf(x)) + "</strong></span>" +
      '<span>Franchise potential · <strong>' + esc(franchisePotentialLabel(x)) + "</strong></span>" +
      '<span>Popularity · <strong>' + esc(x.pop ?? "—") + "</strong></span></div>" +
      (x.deal
        ? ""
        : '<div class="ipm-pricing"><div><small>Buyout</small><strong>' + priceText(q.buy) + "</strong></div>" +
          '<div><small>License</small><strong>' + priceText(q.license) + "</strong></div>" +
          '<div><small>Option</small><strong>' + priceText(q.option) + "</strong></div></div>") +
      actions +
      "</article>"
    );
  }

  const available = ips.filter((x) => !x.deal);
  const ownedCount = ips.filter((x) => x.deal).length;
  const affordableCount = ips.filter(affordable).length;

  const kpi = (label, value, key) =>
    '<div class="ipm-kpi"><small>' + label + "</small><strong" + (key ? ' data-ipm-kpi="' + key + '"' : "") + ">" + value + "</strong></div>";

  const tab = (id, label) =>
    '<button type="button" class="ipm-tab" data-ipm-tab="' + id + '">' + label + "</button>";

  const featuredCards = FEATURED.map((t) => ips.find((x) => x.title === t)).filter(Boolean);
  const ipGenres = [
    ...new Set([
      ...ips.flatMap((x) => [x.genre, x.secondaryGenre, ...(Array.isArray(x.genres) ? x.genres : [])]).filter(Boolean),
      ...gameGenres,
    ]),
  ].sort((a, b) => String(a).localeCompare(String(b)));

  const editDirected = (x = {}) =>
    !s.rules
      ? ""
      : form(
          "directIP",
          field("Title", "title", x.title) +
            field("Character", "hero", x.hero) +
            field("Description", "description", x.description) +
            select("Type", "type", h.types, x.type) +
            select("Genre", "genre", h.genres, x.genre) +
            field("Rights holder", "holder", x.holder || "Independent") +
            select("Studio owns", "owned", ["No", "Yes"], x.deal === "Purchase" ? "Yes" : "No") +
            field("Price ($K, thousands)", "price", x.price ?? 500, 1, 1e8) +
            field("License weeks", "weeks", x.weeks ?? 156, 1, 5200) +
            field("Royalty %", "rate", x.rate ?? 6, 0, 30) +
            field("Fans (thousands)", "fans", x.fans ?? 500, 0) +
            ["pop", "potential", "expect", "franchise"]
              .map((k, i) => field(["Popularity", "Adaptation", "Expectations", "Franchise"][i], k, x[k] ?? 60, 0, 100))
              .join(""),
          "Save directed property",
          x.id ?? "new",
        );

  const directedList = ips.filter((x) => x.manual);

  // Catalog model for the grid. Only the current page of cards is put in the
  // DOM (by applyIpMarketFilters in ui.js); building all 1,000+ cards on every
  // render made purchases and navigation stall for seconds.
  const catalog = ips
    .slice()
    .sort((a, b) => Number(!!b.realWorld) - Number(!!a.realWorld))
    .map((x) => {
      const category = x.realWorld ? x.category || "Novels & series" : "Simulated";
      const isPd = pd(x);
      const roster = rosterFor(x);
      const cardGenres = [x.genre, x.secondaryGenre, ...(Array.isArray(x.genres) ? x.genres : [])]
        .filter(Boolean)
        .map((g) => String(g).toLowerCase());
      return {
        x,
        html: null,
        dataset: {
        realWorld: !!x.realWorld,
        category,
        pd: isPd ? "1" : "0",
        price: priceBand(isPd ? 0 : x.price),
        priceval: isPd ? 0 : x.price,
        genres: cardGenres.length ? "|" + cardGenres.join("|") + "|" : "",
        pop: x.pop || 0,
        year: x.realWorld && x.published != null ? x.published : -99999,
        title: String(x.title).toLowerCase(),
        held: held(x) ? "1" : "0",
        affordable: affordable(x) ? "1" : "0",
        search: [x.title, x.hero, x.holder, x.type, x.genre, category, x.description, ...roster]
          .filter(Boolean)
          .join(" ")
          .toLowerCase(),
        },
      };
    });
  currentCatalog = {
    entries: catalog,
    renderCard: (entry) => entry.html ?? (entry.html = card(entry.x)),
  };

  const body =
    '<div class="ipm" data-ipm>' +
    '<div class="ipm-kpis">' +
    kpi("Available Rights", available.length) +
    kpi("Owned & Active Deals", ownedCount) +
    kpi("Affordable Now", affordableCount) +
    kpi("Showing", '<span data-ipm-showing>' + ips.length + "</span> of " + ips.length, "showing") +
    "</div>" +
    '<div class="ipm-head-row"><div class="ipm-tabs" role="tablist">' +
    tab("featured", "Featured Franchises") +
    tab("browse", "Browse by Category") +
    tab("affordable", "Affordable Opportunities") +
    tab("portfolio", "My Rights Portfolio") +
    "</div>" +
    (s.rules
      ? '<details class="ipm-custom"><summary>Direct / Custom IP +</summary>' +
        editDirected() +
        directedList.map((x) => "<details><summary>" + esc(x.title) + " †</summary>" + editDirected(x) + "</details>").join("") +
        "</details>"
      : "") +
    "</div>" +
    '<p class="ipm-intro">' +
    (s.timeline === "fictional"
      ? "Simulated adaptation rights. Purchase permanently, license for a term, or option for a year."
      : "Shop for your next billion-dollar franchise. Real-world rights appear once published in the current year; values move with the market and peak from 2022. Buyouts are permanent, licenses run for the listed term, and options must be filmed within a year. Public-domain classics are free and non-exclusive. Rival studios do not bid on marketplace rights; they can still acquire films at festivals.") +
    "</p>" +
    '<section class="ipm-section" data-ipm-section="featured">' +
    "<h3>Featured Franchises</h3>" +
    (featuredCards.length
      ? '<div class="ipm-featured">' + featuredCards.map((x) => card(x, true)).join("") + "</div>"
      : '<p class="ipm-note">Flagship franchises appear here once they have been published in the current year. Browse the full catalog meanwhile.</p>') +
    "</section>" +
    '<section class="ipm-section" data-ipm-section="catalog">' +
    '<div class="ipm-cats" data-ipm-cats>' +
    IP_CATEGORY_PILLS.filter(([k]) => k !== "Simulated" || ips.some((x) => !x.realWorld))
      .filter(([k]) => k !== "pd" || ips.some(pd))
      .filter(([k]) => !k || k === "Simulated" || k === "pd" || ips.some((x) => x.realWorld && x.category === k))
      .map(([k, label]) => '<button type="button" class="ipm-cat" data-ipm-cat="' + esc(k) + '">' + esc(label) + "</button>")
      .join("") +
    "</div>" +
    '<div class="ipm-tools">' +
    '<label class="ipm-search">Search<input type="search" data-ip-market-search placeholder="Title, character, licensor, genre" aria-label="Search adaptation rights"></label>' +
    '<label>Genre<select data-ipm-genre aria-label="Filter adaptation rights by genre"><option value="">All genres</option>' +
    ipGenres.map((g) => '<option value="' + esc(g) + '">' + esc(g) + "</option>").join("") +
    "</select></label>" +
    '<label>Price<select data-ip-market-price aria-label="Filter adaptation rights by price"><option value="">Any price</option><option value="free">Free (Public Domain)</option><option value="u1">Under $1M</option><option value="1to25">$1M–$25M</option><option value="25to150">$25M–$150M</option><option value="150to1b">$150M–$1B</option><option value="1bplus">$1B+</option></select></label>' +
    '<label>Sort<select data-ipm-sort aria-label="Sort adaptation rights"><option value="prestige">Prestige / Popularity</option><option value="priceAsc">Price: Low to High</option><option value="priceDesc">Price: High to Low</option><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="az">A–Z</option></select></label>' +
    '<label>Status<select data-ipm-status aria-label="Filter adaptation rights by status"><option value="all">All</option><option value="affordable">Affordable now</option><option value="owned">Owned / Active</option></select></label>' +
    '<select data-ip-market-category hidden aria-hidden="true"><option value="">All categories</option>' +
    IP_CATEGORY_PILLS.filter(([k]) => k).map(([k]) => '<option value="' + esc(k) + '">' + esc(k) + "</option>").join("") +
    "</select>" +
    "</div>" +
    '<p data-ip-market-empty hidden>No adaptation rights match these filters.</p>' +
    '<div class="ipm-grid" data-ipm-grid>' +
    "</div>" +
    '<div class="ipm-pager"><button type="button" data-ipm-page="prev">‹ Prev</button><span data-ipm-pageinfo>Page 1</span><button type="button" data-ipm-page="next">Next ›</button></div>' +
    "</section>" +
    "</div>";

  const sellable = s.brands.filter(
    (b) =>
      !b.deleted &&
      (e.ips.some((x) => x.brand === b.id && x.deal === "Purchase" && !pd(x)) ||
        s.films.some((f) => f.stage === "Library" && f.brands.includes(b.id))) &&
      !e.ips.some((x) => x.brand === b.id && x.deal !== "Purchase"),
  );
  const saleIndex = sellable.length ? indexFranchiseSaleLedger(s) : null;
  return (
    panel("IP Marketplace", body) +
    panel(
      "Sell a franchise",
      (sellable
        .map((b) => {
          const sale = franchiseSaleValue(s, b.id, saleIndex);
          return btn(
            "Sell " + esc(b.title) + " · " + money(sale.proceeds),
            "sellBrand",
            b.id,
          ).replace("<button ", '<button title="' + esc(franchiseSaleHint(sale, money)) + '" ');
        })
        .join("") || "No owned franchises.") +
        (sellable.length
          ? '<p class="panel-hint">Sale prices follow recent earnings, catalog value, and purchased rights. Hover a franchise for the breakdown.</p>'
          : ""),
    )
  );
}
