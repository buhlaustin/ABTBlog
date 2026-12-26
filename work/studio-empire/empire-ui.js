import { date, genres } from "./world.js";
import { renderIpMarketplace } from "./ip-market-ui.js";
import { presidentTalents, PRESIDENT_TALENTS } from "./career.js";
import { compensationSummary, CREATIVE_FEE_ROLES } from "./president-comp.js";
import { generateFinancialReport, computeBalanceSheet, studioNameAt } from "./corporate.js";
import { free } from "./engine.js";
import { inspectDeal, remaining } from "./agreements.js";

import { types, terms, rightsScopes, defaultScopeFor, quoteIP, roles, skill, chief } from "./empire.js";
import {
  initExecSuite,
  EXEC_ROLES,
  EXEC_ROLE_IDS,
  EXEC_ROLE_MAP,
  DEPARTMENT_TO_EXEC_ROLE,
  EXEC_ROLE_TO_DEPARTMENT,
  computeExecEffectiveness,
  execEfficiencyModifiers,
  subsidiaryLeadershipRows,
  usesPortfolioPresident,
  PORTFOLIO_PRESIDENT_ROLE,
  SUBSIDIARY_PRESIDENT_ROLE,
} from "./executives-p4c.js";
import { subsidiaryLeadershipPanel } from "./phase4c-ui.js";
import {
  library,
  eligibility,
  requirements,
  summary,
  competition,
  availableOn,
  launchReady,
  streamingPnL,
} from "./network.js";
import {
  marketplaceOffers,
  quoteStreamingLicense,
  listStreamingLicenses,
  fullCatalog,
  licensedCatalog,
} from "./streaming-licenses.js";
import { studioValuation } from "./production.js";

let streamingTab = "overview";
let streamingMarket = { query: "", media: "all", studio: "all", genre: "all", packageType: "all" };
export function setStreamingTab(tab) {
  streamingTab = tab || "overview";
}
export function setStreamingMarket(next) {
  streamingMarket = { ...streamingMarket, ...next };
}
export function office(
  s,
  {
    filters = {},
    btn,
    field,
    form,
    go,
    stats,
    select,
    table,
    panel,
    esc,
    money,
    filmLink,
  },
) {
  const e = s.empire,
    p = e.service;
  const details = (heading, body) =>
    "<details><summary>" + heading + "</summary>" + body + "</details>";
  const cashKeys = new Set([
    "Revenue",
    "Expenses",
    "Profit",
    "Cash",
    "Commitments",
    "Budget cap",
    "Payroll",
    "MRR",
    "ARR",
    "Subscriptions",
    "Original spending",
    "Platform costs",
    "Platform net",
    "Financing cash flow",
    "Investing cash flow",
  ]);
  const measure = (k, v) =>
    esc(
      v == null ? "—" : cashKeys.has(k) && typeof v === "number" ? money(v) : v,
    );
  const rows = (obj) =>
    table(
      "Measure|Value",
      Object.entries(obj).map(([k, v]) => [esc(k), measure(k, v)]),
    );
  const menu = (activePage = 33) =>
    '<div class="sub-tabs company-tabs">' +
    [
      [33, "Executive Overview"],
      [23, "Executives"],
      [37, "Corporate Life"],
      [24, "Annual Reports"],
    ]
      .map(([i, label]) => btn(label, "page", i, i === activePage ? "selected" : ""))
      .join("") +
    "</div>";
  const yn = ["No", "Yes"];
  const directed = (x) => (x?.manual ? " †" : "");
  function editIP(x = {}) {
    return !s.rules
      ? ""
      : details(
          "Direct property †",
          form(
            "directIP",
            field("Title", "title", x.title) +
              field("Character", "hero", x.hero) +
              field("Description", "description", x.description) +
              select("Type", "type", types, x.type) +
              select("Genre", "genre", genres, x.genre) +
              field("Rights holder", "holder", x.holder || "Independent") +
              select(
                "Studio owns",
                "owned",
                yn,
                x.deal === "Purchase" ? "Yes" : "No",
              ) +
              field("Price ($K, thousands)", "price", x.price ?? 500, 1, 1e8) +
              field("License weeks", "weeks", x.weeks ?? 156, 1, 5200) +
              field("Royalty %", "rate", x.rate ?? 6, 0, 30) +
              field("Fans (thousands)", "fans", x.fans ?? 500, 0) +
              ["pop", "potential", "expect", "franchise"]
                .map((k, i) =>
                  field(
                    ["Popularity", "Adaptation", "Expectations", "Franchise"][
                      i
                    ],
                    k,
                    x[k] ?? 60,
                    0,
                    100,
                  ),
                )
                .join(""),
            "Save directed property",
            x.id ?? "new",
          ),
        );
  }
  function marketplace() {
    return renderIpMarketplace(s, { btn, field, form, select, panel, esc, money, types, genres });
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
      field(
        "Weekly marketing ($K, thousands)",
        "marketing",
        x.marketing ?? 80,
        0,
        10000,
      ) +
      field(
        "Weekly content ($K, thousands)",
        "content",
        x.content ?? 60,
        0,
        10000,
      )
    );
  }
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
  function launchPanel() {
    const films = library(s);
    const values = eligibility(s);
    const valuation = studioValuation(s);
    return panel(
      "Launch a streaming service",
      table("Requirement|Current|Needed", [
        ["Cash", money(values.cash), money(requirements.cash)],
        ["Reputation", values.rep, requirements.rep],
        ["Company valuation", money(valuation), "Catalog and capital"],
      ]) +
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
                details(
                  "Select titles",
                  films
                    .filter((f) => availableOn(s, f) <= s.week)
                    .map(
                      (f) =>
                        '<label><input type="checkbox" name="include' +
                        f.id +
                        '">' +
                        esc(f.title) +
                        "</label>",
                    )
                    .join("") || "<p>No owned titles yet. Licensed titles already signed will be ready on launch day.</p>",
                ),
              "Invest $25M",
            )
          : s.rules
            ? go(18)
            : go(7)),
    );
  }
  function ranksPanel() {
    return panel(
      "Subscription rankings",
      table(
        "Service|Paid|Peak|Price|Library|Latest original|Exclusive|Studio partners",
        [...competition(s), ...(p ? [p] : [])]
          .sort((a, b) => b.subs - a.subs)
          .map((x) => [
            esc(x.name) + directed(x),
            x.subs.toLocaleString(),
            x.peak.toLocaleString(),
            "$" + x.price,
            x.library,
            esc(x.latest || "—"),
            esc(x.exclusive || "—"),
            x.player || !x.platformId ? "—" : esc((x.carries || []).join(", ") || "Licenses from independents"),
          ]),
      ),
    );
  }
  function catalogPanel() {
    const rows = fullCatalog(s);
    return panel(
      "My Catalog",
      "<p>Owned titles belong to the studio or its subsidiaries. Licensed titles stay only for the contract term. Originals were commissioned for this service.</p>" +
        table(
          "Title|Badge|Type|Genre|Quality|Franchise|Exclusivity|Expires",
          rows.map((t) => [
            esc(t.title),
            '<span class="catalog-badge catalog-badge-' +
              String(t.badge || "").toLowerCase() +
              '">' +
              esc(t.badge) +
              "</span>",
            t.media === "series" ? "Series" : "Film",
            esc(t.genre || "—"),
            t.quality ?? "—",
            esc(t.franchise || "—"),
            t.exclusive ? "Exclusive" : "Shared",
            t.expires != null ? date(s, t.expires) : "—",
          ]),
        ),
    );
  }
  function marketplacePanel() {
    const offers = marketplaceOffers(s, streamingMarket).slice(0, 40);
    const studios = ["all", ...new Set(marketplaceOffers(s).map((o) => o.studio))];
    return panel(
      "Licensing Marketplace",
      "<p>Licenses grant streaming rights only. They do not transfer franchise ownership, sequels, remakes, or merchandise rights. You can sign deals before launch so the service opens with a catalog.</p>" +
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
            ["all", "All offers"],
            ["title", "Individual titles"],
            ["franchise", "Franchises"],
            ["studio", "Studio libraries"],
          ],
          streamingMarket.packageType,
        ) +
        "</div>" +
        (offers.length
          ? offers
              .map((offer) => {
                let quote;
                try {
                  quote = quoteStreamingLicense(s, {
                    offerId: offer.id,
                    exclusive: "Yes",
                    territory: "worldwide",
                    weeks: 52,
                    payment: "upfront",
                  });
                } catch {
                  quote = { total: 0 };
                }
                return details(
                  esc(offer.title) +
                    " · " +
                    esc(offer.studio) +
                    " · " +
                    offer.titles.length +
                    " title(s) · from " +
                    money(quote.total),
                  form(
                    "signStreamLicense",
                    '<input type="hidden" name="offerId" value="' +
                      esc(offer.id) +
                      '">' +
                      select("Rights", "exclusive", ["Yes", "No"], "Yes") +
                      select("Territory", "territory", ["worldwide", "domestic", "international"], "worldwide") +
                      field("Duration (weeks)", "weeks", 52, 52, 260) +
                      select("Payment", "payment", ["upfront", "recurring", "revshare"], "upfront") +
                      select("Renewal option", "renewalOption", ["Yes", "No"], "Yes"),
                    "Sign license",
                    offer.id,
                  ),
                );
              })
              .join("")
          : "<p>No matching titles are available. Owned and subsidiary films are never offered back as paid licenses.</p>"),
    );
  }
  function originalsPanel() {
    if (!p) return panel("Originals", "<p>Launch the service to commission exclusive films and series.</p>");
    return (
      panel(
        "Originals",
        "<p>Commission a film or series for this service. Production still runs through the studio slate and Television desk.</p>" +
          form(
            "create",
            field("Title", "title", "Untitled Original") +
              field("Premise", "premise", "A streaming original.") +
              select("Genre", "genre", genres, "Drama") +
              field("Budget ($K, thousands)", "budget", 800, 200) +
              '<input type="hidden" name="streamingOriginal" value="1">' +
              select("Format", "streamFormat", ["Film", "Series"], "Film"),
            "Commission streaming film",
          ) +
          form(
            "createTvSeries",
            field("Series title", "title", "Untitled Series") +
              select("Format", "format", ["Streaming Original", "Limited Series", "Ongoing Series"], "Streaming Original") +
              select("Genre", "genre", genres, "Drama") +
              '<input type="hidden" name="distribution" value="Own Streaming">',
            "Commission streaming series",
          ) +
          table(
            "Original|Audience|Attributed signups|Decision",
            s.films
              .filter((f) => f.original)
              .map((f) => [filmLink(f), f.audienceScore ?? "—", f.signups || 0, series(f)]),
          ),
      ) +
      panel(
        "Streaming windows",
        library(s)
          .filter((f) => !f.original)
          .reverse()
          .map((f) =>
            details(
              esc(f.title) +
                " · " +
                (f.onAir != null
                  ? date(s, f.onAir) + (f.exclusiveHome ? " exclusive" : " shared")
                  : "Available " + date(s, availableOn(s, f))),
              form(
                "window",
                field("Weeks until streaming", "wait", availableOn(s, f) - s.week, 0) +
                  select("Exclusive", "exclusive", yn),
                "Set window",
                f.id,
              ) + (f.onAir != null ? btn("Remove window", "removeWindow", f.id) : ""),
            ),
          )
          .join(""),
      )
    );
  }
  function subscriptionsPanel() {
    if (!p) return panel("Subscription Management", "<p>Launch the service to set prices, tiers, and advertising.</p>");
    const tiers = p.tiers || {};
    return panel(
      "Subscription Management",
      stats([
        ["Headline price", "$" + p.price],
        ["Ad-supported", "$" + (tiers.ads?.price ?? "—")],
        ["Standard", "$" + (tiers.standard?.price ?? p.price)],
        ["Premium / 4K", "$" + (tiers.premium?.price ?? "—")],
        ["Ad load", (p.ads?.load ?? 0) + "%"],
      ]) +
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
    return panel(
      "Licensing Agreements",
      rows.length
        ? table(
            "Counterparty|Package|Territory|Rights|Payment|Expires|Renewal",
            rows.map((a) => [
              esc(a.counterparty?.name || "—"),
              esc(a.title) + " · " + (a.streaming?.titles || []).length + " titles",
              esc(a.streaming?.territory || "worldwide"),
              a.streaming?.exclusive ? "Exclusive" : "Non-exclusive",
              esc(a.streaming?.payment || "upfront"),
              date(s, a.endWeek) + " · " + a.status,
              a.status === "Active" || a.status === "Expired"
                ? btn("Renew", "renewStreamLicense", a.id) + btn("Do not renew", "declineStreamRenewal", a.id)
                : "—",
            ]),
          )
        : "<p>No streaming licenses yet. Sign titles in the Licensing Marketplace, including before launch.</p>",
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
            "<p>Licensed titles ready: " +
            licensedCatalog(s).length +
            "</p>",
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
        stats([
          ["Paid", p.subs.toLocaleString()],
          ["New", p.adds],
          ["Cancelled", p.drops],
          ["Growth", p.adds - p.drops],
          ["Weekly churn", (p.churn || 0).toFixed(2) + "%"],
          ["MRR", money(m.MRR)],
          ["ARR", money(m.ARR)],
          ["Monthly ARPU", "$" + p.price],
          ["Ad revenue (week)", money(p.adIncome || 0)],
          ["Share", m["Share %"] + "%"],
          ["Library", p.library],
          ["Reputation", p.reputation],
          ["Satisfaction", p.satisfaction ?? "—"],
        ]) +
          stats([
            ["Trailing subscriptions", money(pnl.subscriptions)],
            ["Trailing ads", money(pnl.ads)],
            ["Licensing spend", money(pnl.licensing)],
            ["Originals spend", money(pnl.originals)],
            ["Operations", money(pnl.operations)],
            ["Operating net", money(pnl.net)],
          ]) +
          details(
            "Subscriber history · four-week samples",
            '<div class="trend">' +
              p.history
                .map(
                  ([w, n]) =>
                    '<i title="' +
                    date(s, w) +
                    " · " +
                    n +
                    '" style="height:' +
                    Math.max(1, (n * 100) / peak) +
                    '%"></i>',
                )
                .join("") +
              "</div>" +
              table(
                "Week|Subscribers|Net",
                p.history
                  .slice()
                  .reverse()
                  .map(([w, n, v]) => [date(s, w), n, money(v)]),
              ),
          ) +
          (s.rules
            ? details(
                "Direct streaming †",
                form(
                  "directStream",
                  field("Subscribers", "subs", p.subs, 0, 1e9) +
                    field("Price", "price", p.price, 1, 100) +
                    field("Base weekly cost per territory ($K, thousands)", "base", p.base, 0, 1e7) +
                    select("Freeze subscribers", "fixed", yn, p.fixed ? "Yes" : "No"),
                  "Apply override",
                ),
              )
            : ""),
      ) + ranks
    );
  }
  function streaming() {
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
  function series(f) {
    return !f.series
      ? "Film"
      : f.ended
        ? "Ended"
        : f.nextSeason
          ? "Renewed"
          : f.stage === "Library"
            ? btn("Renew", "renew", f.id) + btn("End series", "endSeries", f.id)
            : f.stage;
  }
  function project(f) {
    if (f.distributionOnly || f.stage === "Cancelled") return "";
    let body = f.original
      ? "<p>" +
        esc(p.name) +
        " exclusive · " +
        (f.series
          ? "Season " +
            f.season +
            (f.episodes
              ? " · " +
                (f.aired || 0) +
                " of " +
                f.episodes +
                " episodes aired · " +
                f.cadence +
                " · " +
                money(f.perEpisode) +
                " each · Showrunner " +
                esc(f.showrunner === "PLAYER" ? (s.producer || "President") + " (President)" : (s.people[f.showrunner]?.name || "TBA"))
              : " · Writer serves as showrunner")
          : "Film") +
        "</p>" +
        series(f)
      : "";
    if (!f.cast && !f.release) {
      if (p && !f.original)
        body += form(
          "format",
          select("Platform original", "format", ["Film", "Series"]),
          "Order original",
          f.id,
        );
      if (f.brands.some((b) => e.ips.some((x) => x.brand === b)))
        body +=
          "<p>Fidelity above 60 costs 0.1% of the planned budget per point when filming starts.</p>" +
          form(
            "adapt",
            field("Source fidelity %", "fidelity", f.fidelity ?? 60, 0, 100),
            "Set fidelity",
            f.id,
          );
    }
    if (f.stage === "Filming" && !f.event && !f.authority) {
      body += form(
        "cutChoice",
        select("Final cut", "authority", ["Director", "Studio"]) +
          "<p>Director control improves loyalty. A studio cut adds one week and 3% of budget.</p>",
        "Set authority",
        f.id,
      );
      if (!f.replaced)
        body += form(
          "replaceDirector",
          select(
            "Replacement · two extra weeks",
            "director",
            s.people
              .filter(
                (x) =>
                  x.role === "Director" && free(s, x) && x.id !== f.cast[0],
              )
              .map((x) => {
                const info = inspectDeal(s, f, x, 0);
                const m = info.match;
                return [
                  x.id,
                  x.name +
                    " · " +
                    money(m ? m.x.price : x.fee) +
                    (m ? " · Contract (" + remaining(m.a) + " left)" : ""),
                ];
              }),
          ) + '<div class="contract-lock" hidden></div>',
          "Replace director",
          f.id,
        );
    }
    if (f.stage === "Marketing" && !f.recut && f.authority !== "Director")
      body += form(
        "recut",
        field("Runtime in minutes", "runtime", 110, 70, 210),
        "Re-edit · 2 weeks / 4%",
        f.id,
      );
    return body ? panel("Creative decisions", body) : "";
  }
  function editStaff(x = {}) {
    // Seat-backed executives (custom sandbox appointments, C-Suite hires,
    // founder self-appointments) are stored on s.execSuite.seats, not in
    // s.empire.staff. Their seat id is a candidate sequence number, so the
    // form targets the seat by role instead of a staff index.
    const seatBacked = !!x.unifiedSeat && !!x.role;
    const position = seatBacked ? (EXEC_ROLE_TO_DEPARTMENT[x.role] || x.role) : x.role;
    const formId = seatBacked ? "seat:" + x.role : (x.id ?? "new");
    return !s.rules
      ? ""
      : details(
          "Direct executive †",
          form(
            "directExec",
            field("Name", "title", x.name) +
              select("Position", "role", Object.keys(roles), position) +
              field("Age", "age", x.age ?? 44, 18, 99) +
              field("Experience", "experience", x.experience ?? 15, 0, 80) +
              field("Skill", "skill", x.skill ?? 70, 0, 100) +
              field("Reputation", "rep", x.rep ?? 70, 0, 100) +
              field(
                "Annual salary ($K, thousands)",
                "salary",
                x.salary ?? 520,
                0,
                1e7,
              ),
            "Save executive",
            formId,
          ),
        );
  }
  function presidentCompensationPanel() {
    const sum = compensationSummary(s);
    const k = sum.config;
    const sal = sum.salary;
    const sandbox = s.mode === "Sandbox";
    const salCap = sandbox ? 1000000 : 50000;
    const feeCap = sandbox ? 1000000 : 100000;
    const lt = sum.lifetime;
    return panel(
      "President Executive Compensation · " + esc(s.producer || "President"),
      '<p class="panel-lead">Your executive salary is paid weekly through operating expenses. Creative fees and backend participation are paid once, from the project, when a credited film or season finishes. Both are tracked together in your Personal Career compensation tracker.</p>' +
        stats([
          ["Executive Salary", sal.deferred ? "Deferred" : money(sal.annual) + "/yr"],
          ["Annual Executive Bonus", money(k.execBonusAnnual || 0) + "/yr"],
          ["Executive Salary Earned", money(lt.execSalary)],
          ["Executive Bonuses Earned", money(lt.execBonus)],
          ["Creative Compensation Earned", money(lt.writing + lt.directing + lt.acting + lt.producing + lt.showrunning + lt.backend)],
          ["Total Compensation", money(lt.totalCompensation)],
        ]) +
        '<div class="action-grid"><div class="action-card"><h4>Executive Salary &amp; Bonus</h4>' +
        form(
          "setPresidentSalary",
          field("Annual salary ($K)", "baseSalary", sal.annual, 0, salCap) +
            field("Annual executive bonus ($K)", "execBonusAnnual", k.execBonusAnnual || 0, 0, salCap) +
            select("Salary status", "deferredComp", [["false", "Paid weekly"], ["true", "Deferred (no cash paid)"]], sal.deferred ? "true" : "false"),
          "Save Executive Compensation",
        ) +
        '</div><div class="action-card"><h4>Creative Compensation</h4>' +
        form(
          "setPresidentCreativePay",
          CREATIVE_FEE_ROLES.map((r) => field(r + " fee per credit ($K)", "fee" + r.replace(/\s+/g, ""), k.creativeFees[r] || 0, 0, feeCap)).join("") +
            field("Backend participation (% of project profit)", "backendPct", k.backendPct || 0, 0, 25),
          "Save Creative Compensation",
        ) +
        "</div></div>",
    );
  }
  function presidentTalentsPanel() {
    if (s.mode !== "Sandbox") return "";
    const t = presidentTalents(s);
    return panel(
      "Sandbox · Edit President Talents",
      '<p class="panel-lead">Set your President\'s creative and leadership talents. Changes apply immediately to scripts, films, series, and audience draw.</p>' +
        form(
          "setPresidentTalents",
          PRESIDENT_TALENTS.map(([k, label]) => field(label + " (1–99)", k, t[k], 1, 99)).join("") +
            select("Genre specialty", "genre", [["", "— Generalist —"], ...genres.map((g) => [g, g])], t.genre || "") +
            select("Secondary specialty", "secondary", [["", "— None —"], ...genres.map((g) => [g, g])], t.secondary || ""),
          "Save President Talents",
        ),
    );
  }
  function executives() {
    const { department = "Finance", order = "Skill", index = 0 } = filters;
    const ex = initExecSuite(s);
    const eff = execEfficiencyModifiers(s);
    const pres = ex.seats.President;

    // All 11 reporting leadership seats in one unified visual hierarchy
    const ORG_SEATS = [
      { id: "Finance", roleId: "CFO", title: "CFO", fullTitle: "Chief Financial Officer", deptLabel: "Finance", desc: roles.Finance },
      { id: "COO", roleId: "COO", title: "COO", fullTitle: "Chief Operating Officer", deptLabel: "Operations", desc: EXEC_ROLE_MAP.COO.impactArea },
      { id: "Creative", roleId: "CCO", title: "CCO", fullTitle: "Chief Creative Officer", deptLabel: "Creative", desc: roles.Creative },
      { id: "Marketing", roleId: "CMO", title: "CMO", fullTitle: "Chief Marketing Officer", deptLabel: "Marketing", desc: roles.Marketing },
      { id: "CTO", roleId: "CTO", title: "CTO", fullTitle: "Chief Technology Officer", deptLabel: "Technology", desc: EXEC_ROLE_MAP.CTO.impactArea },

      { id: "Production", roleId: "Head of Production", title: "Head of Production", fullTitle: "Head of Production", deptLabel: "Production", desc: roles.Production },
      { id: "Casting", roleId: "Head of Casting", title: "Head of Casting", fullTitle: "Head of Casting", deptLabel: "Casting", desc: roles.Casting },
      { id: "Distribution", roleId: "Head of Distribution", title: "Head of Distribution", fullTitle: "Head of Distribution", deptLabel: "Distribution", desc: roles.Distribution },
      { id: "Acquisitions", roleId: "Head of Acquisitions", title: "Head of Acquisitions", fullTitle: "Head of Acquisitions", deptLabel: "Acquisitions", desc: roles.Acquisitions },
      { id: "Streaming", roleId: "Head of Streaming", title: "Head of Streaming", fullTitle: "Head of Streaming", deptLabel: "Streaming", desc: roles.Streaming },
    ];

    const portfolioMode = usesPortfolioPresident(s);
    const extraSeats = portfolioMode
      ? [{
          id: PORTFOLIO_PRESIDENT_ROLE,
          roleId: PORTFOLIO_PRESIDENT_ROLE,
          poolRole: PORTFOLIO_PRESIDENT_ROLE,
          title: "President, Portfolio Companies",
          fullTitle: "President, Portfolio Companies",
          deptLabel: "Portfolio",
          desc: "Oversees subsidiary studio leadership across the portfolio",
          extra: "portfolio",
        }]
      : subsidiaryLeadershipRows(s).map((row) => ({
          id: row.roleId,
          roleId: row.roleId,
          poolRole: SUBSIDIARY_PRESIDENT_ROLE,
          title: row.label,
          fullTitle: row.label,
          deptLabel: row.kind || "Subsidiary",
          desc: "Leads " + row.name + " and reports to the studio President",
          extra: "subsidiary",
          subsidiaryId: row.subsidiaryId,
        }));
    const ALL_SEATS = [...ORG_SEATS, ...extraSeats];

    const selectedSeat = ALL_SEATS.find((x) => x.id === department || x.roleId === department) || ORG_SEATS[0];
    const isDeptMapped = Object.prototype.hasOwnProperty.call(roles, selectedSeat.id);

    const seatFromRecord = (seat) => {
      if (!seat || seat.status === "Departed") return null;
      return {
        ...seat,
        id: seat.role,
        unifiedSeat: true,
        salary: seat.deferredComp ? 0 : seat.baseSalary || 0,
        rep: seat.rep ?? seat.satisfaction ?? 80,
        started: seat.contractStart ?? 0,
        history: [seat.holderType === "player" ? "Founder self-appointed" : "Executive appointment"],
      };
    };

    const headForSeat = (seatDef) => {
      if (seatDef.extra === "subsidiary") {
        const seat = ex.subsidiarySeats?.[String(seatDef.subsidiaryId)] ?? ex.subsidiarySeats?.[seatDef.subsidiaryId] ?? null;
        return seatFromRecord(seat);
      }
      if (seatDef.extra === "portfolio") {
        return seatFromRecord(ex.seats?.[PORTFOLIO_PRESIDENT_ROLE]);
      }
      if (Object.prototype.hasOwnProperty.call(roles, seatDef.id)) {
        const holder = chief(s, seatDef.id);
        if (!holder) return null;
        if (Array.isArray(holder.history)) return holder;
        return {
          ...holder,
          unifiedSeat: true,
          salary: holder.deferredComp ? 0 : holder.baseSalary || 0,
          rep: holder.rep ?? holder.satisfaction ?? 80,
          started: holder.contractStart ?? 0,
          history: [holder.holderType === "player" ? "Founder self-appointed" : "Executive appointment"],
        };
      }
      const seat = ex.seats?.[seatDef.roleId];
      if (!seat || seat.status !== "Active") return null;
      return seatFromRecord(seat);
    };

    const filledCount = EXEC_ROLE_IDS.filter((id) => ex.seats[id]).length;
    const totalAnnualPayroll = EXEC_ROLE_IDS.reduce((sumPay, id) => {
      const seat = ex.seats[id];
      if (!seat || seat.deferredComp) return sumPay;
      return sumPay + (seat.baseSalary || 0);
    }, 0);

    const current = headForSeat(selectedSeat);
    const locked = selectedSeat.id === "Streaming" && !p;
    const sorts = {
      Skill: (a, b) => b.skill - a.skill,
      Reputation: (a, b) => b.rep - a.rep,
      Experience: (a, b) => b.experience - a.experience,
      "Lowest salary": (a, b) => a.salary - b.salary,
    };

    const seatButton = (seatDef) => {
      const leader = headForSeat(seatDef);
      const isSelected = seatDef.id === selectedSeat.id;
      const statusText = leader
        ? esc(leader.name)
        : seatDef.id === "Streaming" && !p
          ? "Requires service"
          : "Vacant";
      return `<button type="button" data-action="department" data-id="${esc(seatDef.id)}" data-org-seat="${esc(seatDef.extra || "csuite")}" aria-pressed="${isSelected}">
        <span class="exec-seat-top"><strong>${esc(seatDef.title)}</strong><small class="exec-seat-dept">${esc(seatDef.deptLabel)}</small></span>
        <span class="exec-seat-holder"><i class="seat-dot ${leader ? "is-filled" : "is-vacant"}"></i>${statusText}</span>
      </button>`;
    };
    const seatsHtml = ORG_SEATS.map(seatButton).join("");
    const extraSeatsHtml = extraSeats.map(seatButton).join("");

    // Unified candidate pool for the selected seat
    const size = 5;
    let inspectorBody = "";
    if (isDeptMapped) {
      const applicants = e.staff
        .filter((x) => x.role === selectedSeat.id && !x.retired && !x.hired && !x.away)
        .sort(sorts[order]);
      const pagesCount = Math.max(1, Math.ceil(applicants.length / size));
      const pageIdx = Math.min(index, pagesCount - 1);
      const teamPayroll = e.staff.filter((x) => x.hired).reduce((n, x) => n + x.salary, 0);

      function profile(x) {
        const incumbent = x === current;
        const delta = current ? x.skill - current.skill : 0;
        return `<div class="exec-profile ${incumbent ? "incumbent" : ""}" data-executive="${x.id}">
        <div class="exec-grade">${x.skill}<small>Skill</small></div>
        <div><strong>${esc(x.name)}${directed(x)}</strong>
        <span>Rep ${x.rep} · ${x.experience} yrs experience</span>
        ${incumbent ? `<span>In office since ${date(s, x.started)}</span>` : current ? `<span>${delta > 0 ? "+" : ""}${delta} skill · ${money(teamPayroll - current.salary + x.salary)} dept payroll if hired</span>` : ""}</div>
        <div class="exec-pay"><span class="exec-pay-amt">${money(x.salary)} / yr</span>
        ${incumbent ? (x.unifiedSeat ? btn("Vacate / Terminate", "terminateExecutive", DEPARTMENT_TO_EXEC_ROLE[selectedSeat.id] || selectedSeat.roleId) : btn("Dismiss", "dismiss", x.id)) : locked ? "" : btn(current ? "Replace incumbent" : "Hire", "appoint", x.id, "gold")}</div>
        ${details("Career history · " + esc(x.history.at(-1)), `Age ${x.age} · ${esc(x.history.join(" → "))}` + editStaff(x))}
        </div>`;
      }

      const vacantBar = !current && !locked
        ? `<div class="exec-vacant-bar"><span>This seat is currently vacant. Hire from the candidate pool below or step in yourself.</span><button type="button" data-action="appointPlayerExecutive" data-role="${esc(selectedSeat.roleId)}">Appoint Self</button></div>`
        : "";

      inspectorBody =
        `<p class="panel-lead">${esc(selectedSeat.desc)}.</p>` +
        (current ? profile(current) : locked ? "<p>Launch a streaming service to hire for this role.</p>" : vacantBar) +
        `<div class="exec-tools"><strong>${applicants.length} candidates</strong>${select("Sort by", "execSort", Object.keys(sorts), order)}</div>` +
        applicants.slice(pageIdx * size, (pageIdx + 1) * size).map(profile).join("") +
        `<div class="exec-tools">${pageIdx ? btn("Previous", "execPage", pageIdx - 1) : ""}<span>Page ${pageIdx + 1} of ${pagesCount}</span>${pageIdx + 1 < pagesCount ? btn("Next", "execPage", pageIdx + 1) : ""}</div>` +
        editStaff();
    } else {
      const poolRole = selectedSeat.poolRole || selectedSeat.roleId;
      const roleCands = (ex.candidates || []).filter((c) => c.role === poolRole);
      const sortedCands = [...roleCands].sort((a, b) =>
        order === "Experience" ? b.experience - a.experience :
        order === "Lowest salary" ? a.askSalary - b.askSalary :
        b.skill - a.skill
      );
      const pagesCount = Math.max(1, Math.ceil(sortedCands.length / size));
      const pageIdx = Math.min(index, pagesCount - 1);

      const currentHtml = current
        ? `<div class="exec-profile incumbent" data-executive="${esc(selectedSeat.roleId)}">
            <div class="exec-grade">${Math.round(current.skill || 80)}<small>Skill</small></div>
            <div><strong>${esc(current.name)}${current.holderType === "player" ? ' <span class="badge-gold">Founder</span>' : ""}</strong>
            <span>Satisfaction ${current.satisfaction ?? 80}/100 · ${(current.equityPct || 0).toFixed(2)}% equity</span>
            <span>In office since ${date(s, current.started)}</span></div>
            <div class="exec-pay"><span class="exec-pay-amt">${current.deferredComp ? "Deferred ($0)" : money(current.salary) + " / yr"}</span>
            <button type="button" data-action="terminateExecutive" data-role="${esc(selectedSeat.roleId)}">Vacate / Terminate</button></div>
          </div>`
        : `<div class="exec-vacant-bar"><span>This seat is currently vacant. Hire from the executive slate below or step in yourself.</span><button type="button" data-action="appointPlayerExecutive" data-role="${esc(selectedSeat.roleId)}">Appoint Self</button></div>`;

      const candCards = sortedCands.slice(pageIdx * size, (pageIdx + 1) * size).map((c) => `<div class="exec-profile" data-executive="${c.id}">
        <div class="exec-grade">${c.skill}<small>Skill</small></div>
        <div><strong>${esc(c.name)}${c.tier ? ' <span class="badge-muted">' + esc(c.tier) + "</span>" : ""}${c.custom ? ' <span class="badge-gold">Custom</span>' : ""}</strong>
        <span>${c.experience} yrs exp · Age ${c.age} · Ask ${c.askEquityPct.toFixed(2)}% equity${c.formerStudio ? " · " + esc(c.careerHistory || ("Ex-" + c.formerStudio)) : ""}</span>
        ${c.specialty ? "<span>Specialty: " + esc(c.specialty) + "</span>" : ""}</div>
        <div class="exec-pay"><span class="exec-pay-amt">${money(c.askSalary)} / yr</span>
        ${!current ? `<button type="button" class="gold" data-action="hireExecutive" data-candidate-id="${c.id}" data-role="${esc(selectedSeat.roleId)}">Hire at Ask</button>` : '<span class="badge-muted">Seat Filled</span>'}</div>
      </div>`).join("");

      inspectorBody =
        `<p class="panel-lead">${esc(selectedSeat.desc)}.</p>` +
        currentHtml +
        `<div class="exec-tools"><strong>${sortedCands.length} candidates</strong><div class="exec-tools-right">${btn("Refresh " + selectedSeat.title, "refreshExecutiveCandidates", selectedSeat.poolRole || selectedSeat.roleId)}${select("Sort by", "execSort", Object.keys(sorts), order)}</div></div>` +
        (candCards || "<p>No candidates available — refresh to recruit a new slate.</p>") +
        (pagesCount > 1 ? `<div class="exec-tools">${pageIdx ? btn("Previous", "execPage", pageIdx - 1) : ""}<span>Page ${pageIdx + 1} of ${pagesCount}</span>${pageIdx + 1 < pagesCount ? btn("Next", "execPage", pageIdx + 1) : ""}</div>` : "");
    }

    // Compact full leadership roster table (12 seats) for at-a-glance comp/equity/actions
    const rosterRows = EXEC_ROLES.map((r) => {
      const seat = ex.seats[r.id];
      const dept = EXEC_ROLE_TO_DEPARTMENT[r.id];
      if (!seat) {
        return [
          "<strong>" + esc(r.label) + "</strong>",
          dept ? esc(dept) : esc(r.department),
          '<span class="badge-muted">Vacant</span>',
          "—",
          "—",
          "—",
          '<button type="button" data-action="appointPlayerExecutive" data-role="' + esc(r.id) + '">Appoint Self</button>',
        ];
      }
      const effScore = computeExecEffectiveness(s, seat);
      return [
        "<strong>" + esc(r.label) + "</strong>",
        dept ? esc(dept) : esc(r.department),
        esc(seat.name) + (seat.holderType === "player" ? ' <span class="badge-gold">Founder</span>' : ""),
        seat.deferredComp ? "Deferred ($0)" : money(seat.baseSalary || 0) + "/yr",
        (seat.equityPct || 0).toFixed(2) + "%",
        effScore + "/100",
        r.id === "President"
          ? '<span class="badge-muted">Top Seat</span>'
          : '<button type="button" data-action="terminateExecutive" data-role="' + esc(r.id) + '">Vacate / Terminate</button>',
      ];
    });

    const filledRoles = EXEC_ROLE_IDS.filter((id) => id !== "President" && ex.seats[id]).map((id) => [
      id,
      id + " (" + ex.seats[id].name + ")",
    ]);
    const renegForm = filledRoles.length
      ? form(
          "renegotiateExecutive",
          select("Executive Seat", "role", filledRoles) +
            field("Annual Base Salary ($K)", "baseSalary", 800, 0, 50000) +
            field("Performance Bonus (%)", "performanceBonusPct", 10, 0, 50) +
            field("Profit Participation (%)", "profitParticipationPct", 0, 0, 15) +
            field("Additional Equity Grant (%)", "equityGrantPct", 0, 0, 5),
          "Update Compensation Package",
        )
      : '<p class="panel-hint">No C-Suite leadership seats are filled yet. Hire or appoint an executive above to manage their compensation, or configure your own pay under ' +
        btn("Founder → Compensation &amp; Talents", "page", 36, "link") +
        ".</p>";

    const customExecRoles = EXEC_ROLES.filter((r) => r.id !== "President").map((r) => [r.id, r.label]);
    const sandboxCustomExecPanel = s.mode === "Sandbox"
      ? panel(
          "Sandbox · Custom Executive Creator",
          '<p class="panel-lead">Design a custom executive and either add them to the recruiting pool or appoint them directly to a seat.</p>' +
            '<div class="action-grid">' +
            '<div class="action-card"><h4>Add to Recruiting Pool</h4>' +
            form(
              "sbCreateCustomExecutive",
              '<input type="hidden" name="mode" value="pool">' +
                field("Executive Name", "name", "") +
                select("Role", "role", customExecRoles, selectedSeat.roleId) +
                field("Skill (1–99)", "skill", 88, 1, 99) +
                field("Experience (years)", "experience", 14, 0, 45) +
                field("Base Salary ($K/yr)", "baseSalary", 1200, 0, 100000) +
                field("Equity (%)", "equityPct", 0.5, 0, 25) +
                field("Specialty", "specialty", "Franchise Slate Strategy") +
                field("Former Studio", "formerStudio", "Universal Pictures"),
              "Add to Recruiting Pool",
            ) +
            '</div><div class="action-card"><h4>Appoint Directly to Seat</h4>' +
            form(
              "sbCreateCustomExecutive",
              '<input type="hidden" name="mode" value="appoint">' +
                field("Executive Name", "name", "") +
                select("Role", "role", customExecRoles, selectedSeat.roleId) +
                field("Skill (1–99)", "skill", 92, 1, 99) +
                field("Experience (years)", "experience", 16, 0, 45) +
                field("Base Salary ($K/yr)", "baseSalary", 1400, 0, 100000) +
                field("Equity (%)", "equityPct", 0.75, 0, 25) +
                field("Specialty", "specialty", "Global Studio Operations") +
                field("Former Studio", "formerStudio", "Warner Bros. Pictures"),
              "Appoint Directly to Seat",
            ) +
            "</div></div>",
        )
      : "";

    const histRows = (ex.history || [])
      .slice(-10)
      .reverse()
      .map((h) => ["W" + h.week, esc(h.type), esc(h.name), esc(h.role)]);

    return (
      stats([
        ["Filled Seats", filledCount + " / " + EXEC_ROLE_IDS.length],
        ["Annual Payroll", money(totalAnnualPayroll)],
        ["Weekly Payroll", money(totalAnnualPayroll / 52)],
        ["CFO Efficiency", "-" + Math.round(eff.financeOverheadDiscount * 100) + "% Finance & Legal"],
        ["COO Efficiency", "-" + Math.round(eff.adminOverheadDiscount * 100) + "% Admin & Ops"],
        ["CTO Efficiency", "-" + Math.round(eff.techOverheadDiscount * 100) + "% Tech & R&D"],
      ]) +
      panel(
        "Leadership team",
        `<div class="exec-president">
          <strong>${esc(s.producer)}</strong>
          <span>President, ${esc(s.studio)}</span>
          <small class="exec-pres-comp">${pres?.deferredComp ? "Deferred Comp (" + money(pres.deferredAccrued || 0) + ")" : pres?.baseSalary ? money(pres.baseSalary) + "/yr" : "Founder · $0 salary"}</small>
        </div>
        <div class="exec-seats" role="group" aria-label="Leadership seats reporting to the president">${seatsHtml}</div>
        ${extraSeatsHtml ? `<div class="exec-seats exec-sub-seats" role="group" aria-label="${portfolioMode ? "Portfolio companies president" : "Subsidiary presidents reporting to the president"}">${extraSeatsHtml}</div>` : ""}
        <p class="panel-hint">Select any seat in the org chart to inspect the incumbent, step in as founder, or recruit candidates.</p>`,
      ) +
      subsidiaryLeadershipPanel(s, { panel, table, esc, money }, { hideDirectReports: true, portfolioListOnly: true }) +

      panel(
        selectedSeat.fullTitle + " · " + selectedSeat.deptLabel,
        inspectorBody,
      ) +
      panel(
        "Executive Leadership Roster",
        table("Role|Division|Holder|Base Salary|Equity|Effectiveness|Action", rosterRows),
      ) +
      sandboxCustomExecPanel +
      panel(
        "Executive Compensation & Equity",
        '<p class="panel-lead">Adjust base salary, performance bonus, profit participation, or equity grants for any filled C-Suite leadership seat. President compensation is managed under ' +
          btn("Founder → Compensation &amp; Talents", "page", 36, "link") +
          ".</p>" +
          renegForm +
          (histRows.length
            ? details("Executive Lifecycle & Moves (" + histRows.length + ")", table("Week|Event|Executive|Role", histRows))
            : ""),
      )
    );
  }
  function reports() {
    const liveRep = generateFinancialReport(s, "Annual");
    const liveInc = liveRep.incomeStatement;
    const liveBs = computeBalanceSheet(s);
    const liveCf = liveRep.cashFlow;
    const yoyBadge = (cur, prev) => {
      if (prev == null || prev === 0) return '<span class="badge-muted">—</span>';
      const pct = Math.round(((cur - prev) / Math.abs(prev)) * 100);
      const cls = pct >= 0 ? "badge-ok" : "badge-danger";
      return '<span class="' + cls + '">' + (pct >= 0 ? "+" : "") + pct + "% YoY</span>";
    };

    const ytdCard = panel(
      "FY " + ((s.year || 2026) + Math.floor((s.week || 0) / 52)) + " Executive Report · Live YTD",
      '<div class="report-toolbar">' +
        btn("Open Full Annual Statement", "openFinReport", "Annual", "gold") +
        btn("Quarterly Statement", "openFinReport", "Quarterly") +
        btn("Copy / Export Report", "copyFinReport", "Annual") +
        "</div>" +
        stats([
          ["YTD Revenue", money(liveInc.totalRevenue)],
          ["YTD Expenses", money(liveInc.totalExpenses)],
          ["Net Operating Income", money(liveInc.netOperatingIncome)],
          ["Ending Cash", money(liveCf.endingCash)],
          ["Total Assets", money(liveBs.assets.total)],
          ["Total Net Worth", money(liveBs.equity.netWorth)],
        ]) +
        '<div class="grid">' +
        "<div><h4>Income Statement (Trailing 52 Weeks)</h4>" +
        table("Line Item|Amount", [
          ["Theatrical Rentals", money(liveInc.theatricalRevenue)],
          ["Streaming & Licensing", money(liveInc.streamingLicensingRevenue)],
          ["Catalog & Subsidiaries", money(liveInc.catalogSubsidiaryRevenue)],
          ["<strong>Total Revenue</strong>", "<strong>" + money(liveInc.totalRevenue) + "</strong>"],
          ["Production & Talent Costs", money(-liveInc.productionCosts)],
          ["Marketing & Distribution", money(-liveInc.marketingCosts)],
          ["Overhead, Facilities & Exec Comp", money(-(liveInc.overheadInterestCosts + liveInc.execFacilitiesCosts))],
          ["<strong>Net Operating Income</strong>", "<strong>" + money(liveInc.netOperatingIncome) + "</strong>"],
        ]) +
        "</div><div><h4>Balance Sheet &amp; Cash Flow Snapshot</h4>" +
        table("Account|Amount", [
          ["Total Assets", money(liveBs.assets.total)],
          ["Total Liabilities", money(liveBs.liabilities.total)],
          ["Paid-in Investor Capital", money(liveBs.equity.paidInCapital)],
          ["Retained Earnings", money(liveBs.equity.retainedEarnings)],
          ["<strong>Total Net Worth</strong>", "<strong>" + money(liveBs.equity.netWorth) + "</strong>"],
          ["Operating Cash Flow", money(liveCf.operatingCashFlow)],
          ["Investing Cash Flow", money(liveCf.investingCashFlow)],
          ["Financing Cash Flow", money(liveCf.financingCashFlow)],
        ]) +
        "</div></div>" +
        (liveRep.topFilms.length
          ? "<h4>Slate Performance Highlights</h4>" +
            table(
              "Film|WW Box Office|Studio Receipts|Cost|Net",
              liveRep.topFilms.map((f) => [
                "<strong>" + esc(f.title) + "</strong>",
                money(f.worldwideGross),
                money(f.studioReceipts),
                money(f.cost),
                money(f.net),
              ]),
            )
          : '<p class="panel-hint">Release feature films or series to populate Slate Performance Highlights.</p>'),
    );

    const closedCards = e.reports
      .map(({ year, values, goals, advice, manual, studio }, i) => {
        const reportStudio = studio || studioNameAt(s, Math.max(0, (Number(year) - (s.year || 2026) + 1) * 52 - 1));
        const prev = e.reports[i - 1]?.values || {};
        const revDelta = yoyBadge(values.Revenue, prev.Revenue);
        const profDelta = yoyBadge(values.Profit, prev.Profit);
        return panel(
            "FY " +
            year +
            (manual ? " †" : "") +
            " · " +
            esc(reportStudio) +
            " Executive Annual Report",
          '<div class="annual-card-header">' +
            '<span class="badge-gold">Closed Fiscal Year</span> ' +
            revDelta +
            " " +
            profDelta +
            " " +
            btn("Full Financial Statement", "openFinReport", "Annual") +
            "</div>" +
            stats([
              ["Annual Revenue", money(values.Revenue || 0)],
              ["Net Profit", money(values.Profit || 0)],
              ["Releases", values.Releases ?? values.Features ?? 0],
              ["Originals", values.Originals ?? 0],
              ["Awards", values.Awards ?? 0],
              ["Subscribers", values.Subscribers != null ? String(values.Subscribers) : "—"],
            ]) +
            '<div class="grid">' +
            "<div><h4>Financial &amp; Goal Scorecard</h4>" +
            table(
              "Metric|FY " + year + "|Prior Year|YoY|Annual Goal",
              Object.entries(values).map(([k, v]) => [
                "<strong>" + esc(k) + "</strong>",
                measure(k, v),
                measure(k, prev[k]),
                typeof v === "number" && typeof prev[k] === "number" ? yoyBadge(v, prev[k]) : "—",
                goals[k] == null
                  ? "—"
                  : measure(k, goals[k]) +
                    ((k === "Budget cap" ? v <= goals[k] : v >= goals[k])
                      ? ' <span class="badge-ok">Met</span>'
                      : ' <span class="badge-danger">Missed</span>'),
              ]),
            ) +
            "</div><div><h4>Executive Commentary &amp; Milestones</h4>" +
            (advice.length
              ? '<ul class="annual-highlights">' +
                advice.map((line) => "<li>" + esc(line) + "</li>").join("") +
                "</ul>"
              : '<p class="panel-hint">Steady operational execution across the fiscal year.</p>') +
            "</div></div>",
        );
      })
      .reverse()
      .join("");

    return (
      ytdCard +
      (closedCards || "") +
      panel(
        "Optional annual goals",
        rows(e.goals) +
          form(
            "goal",
            select("Measure", "metric", [
              "Revenue",
              "Profit",
              "Releases",
              "Originals",
              "Subscribers",
              "Awards",
              "Budget cap",
            ]) +
              field(
                "Target (money goals in $K, thousands)",
                "target",
                10,
                0,
                1e9,
              ),
            "Set target",
          ),
      )
    );
  }
  function founderSettings() {
    return presidentCompensationPanel() + presidentTalentsPanel();
  }
  return {
    views: [marketplace, streaming, executives, reports],
    founderSettings,
    project,
    menu,
  };
}
