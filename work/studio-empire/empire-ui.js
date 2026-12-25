import { date, genres } from "./world.js";
import { marketCategories } from "./ip-market.js";
import { presidentTalents, PRESIDENT_TALENTS } from "./career.js";
import { compensationSummary, CREATIVE_FEE_ROLES } from "./president-comp.js";
import { generateFinancialReport, computeBalanceSheet } from "./corporate.js";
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
} from "./executives-p4c.js";
import {
  library,
  eligibility,
  requirements,
  summary,
  competition,
  availableOn,
} from "./network.js";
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
    return (
      panel(
        "Adaptation rights",
        "<p>Purchase permanently or license for the listed term. An option requires filming within a year. Sharing covers only the named character in a roadmap crossover. Existing shoots keep their rights.</p>" +
          (s.timeline === "fictional"
            ? ""
            : "<p><small>Real-world adaptation rights are listed once the property has been published in the current year. Public-domain rights cost about $50K–$200K and indie literary rights $250K–$2.5M; bestselling novels and mid-tier games run $3M–$15M, major series and AAA franchises $20M–$75M, and global mega-franchises $100M–$500M. Rival studios do not bid on marketplace rights; they can still acquire films at festivals.</small></p>") +
          '<div class="ip-market-tools" style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:end;margin:.4rem 0 .8rem">' +
          '<label>Search<input type="search" data-ip-market-search placeholder="Title, character, rights holder" aria-label="Search adaptation rights"></label>' +
          '<label>Category<select data-ip-market-category aria-label="Filter adaptation rights by category"><option value="">All categories</option>' +
          marketCategories.map((c) => '<option value="' + esc(c) + '">' + esc(c) + "</option>").join("") +
          '<option value="Simulated">Simulated properties</option></select></label>' +
          '<label>Price<select data-ip-market-price aria-label="Filter adaptation rights by price"><option value="">Any price</option><option value="u1">Under $1M</option><option value="1to10">$1M–$10M</option><option value="10to50">$10M–$50M</option><option value="50to150">$50M–$150M</option><option value="150plus">$150M+</option></select></label>' +
          "</div>" +
          '<p data-ip-market-empty hidden>No adaptation rights match these filters.</p>' +
          editIP() +
          e.ips
            .filter((x) => !x.retired)
            .slice()
            .sort(
              (a, b) =>
                Number(!!b.deal) - Number(!!a.deal) ||
                Number(!!b.realWorld) - Number(!!a.realWorld),
            )
            .map((x) => {
              const owner = x.deal === "Purchase" ? s.studio : x.holder;
              const category = x.realWorld ? x.category || "Novels & series" : "Simulated";
              const band =
                x.price < 1000 ? "u1" : x.price < 10000 ? "1to10" : x.price < 50000 ? "10to50" : x.price < 150000 ? "50to150" : "150plus";
              const search = [x.title, x.hero, x.holder, x.type, x.genre, category]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();
              return (
                '<div class="ip-market-item" data-ip-market-item data-category="' +
                esc(category) +
                '" data-price="' +
                band +
                '" data-search="' +
                esc(search) +
                '">' +
                details(
                esc(x.title) +
                  directed(x) +
                  " · " +
                  esc(x.deal || (x.rival ? "Reserved" : x.type)) +
                  " · " +
                  money(x.price),
                "<p>" +
                  esc(
                    [
                      x.type,
                      x.genre,
                      x.realWorld ? x.category : "",
                      x.realWorld && x.published != null
                        ? "Published " + (x.published < 0 ? Math.abs(x.published) + " BCE" : x.published)
                        : "",
                      x.description,
                      "Character · " + x.hero,
                      "Owner · " + owner,
                      x.deal ? "Scope · " + (x.rightsScope || defaultScopeFor(x, x.deal)) : "",
                    ].filter(Boolean).join(" · "),
                  ) +
                  "</p>" +
                  stats([
                    ["Fans", x.fans + "k"],
                    ["Popularity", x.pop],
                    ["Adaptation", x.potential],
                    ["Expectations", x.expect],
                    ["Franchise", x.franchise],
                  ]) +
                  (x.rival
                    ? "Licensed to " +
                      esc(s.companies[x.bidder]?.label) +
                      " until " +
                      date(s, x.rival)
                    : x.deal
                      ? "<p>" +
                        esc(x.deal) +
                        (x.paid ? " · Paid " + money(x.paid) : "") +
                        (x.end
                          ? " through " + date(s, x.end)
                          : " in perpetuity") +
                        (x.deadline
                          ? " · Shoot by " + date(s, x.deadline - 1)
                          : "") +
                        (x.deal === "Royalty"
                          ? " · " + x.rate + "% of receipts"
                          : "") +
                        "</p>" +
                        (x.deal === "Sharing"
                          ? go(16)
                          : btn("Develop adaptation", "original", x.brand)) +
                        details(
                          "Upgrade rights scope",
                          form(
                            "upgradeRights",
                            select(
                              "Rights scope",
                              "rightsScope",
                              rightsScopes.map((sc) => [sc, sc]),
                              x.rightsScope || defaultScopeFor(x, x.deal),
                            ),
                            "Upgrade rights",
                            x.id,
                          ),
                        )
                      : form(
                          "secure",
                          select(
                            "Terms",
                            "term",
                            Object.keys(terms).map((t) => [
                              t,
                              t +
                                " · " +
                                money(quoteIP(s, x, t)) +
                                (t === "Purchase"
                                  ? ""
                                  : " / " + x.weeks + " weeks") +
                                (t === "Royalty" ? " + " + x.rate + "%" : ""),
                            ]),
                          ) +
                            select(
                              "Rights scope",
                              "rightsScope",
                              [
                                ["", "Default for term"],
                                ...rightsScopes.map((sc) => [sc, sc]),
                              ],
                            ),
                          "Secure rights",
                          x.id,
                        )) +
                  (!x.deal && !x.rival
                    ? x.nextOffer > s.week
                      ? (x.discount < 1 ? "Reduced fee" : "Counteroffer +5%") +
                        " until " +
                        date(s, x.nextOffer)
                      : btn(
                          "Negotiate · risk a 5% increase for 15% off",
                          "bargain",
                          x.id,
                        )
                    : "") +
                  editIP(x),
                ) +
                "</div>"
              );
            })
            .join(""),
      ) +
      panel(
        "Sell a franchise",
        s.brands
          .filter(
            (b) =>
              (e.ips.some((x) => x.brand === b.id && x.deal === "Purchase") ||
                s.films.some(
                  (f) => f.stage === "Library" && f.brands.includes(b.id),
                )) &&
              !e.ips.some((x) => x.brand === b.id && x.deal !== "Purchase"),
          )
          .map((b) =>
            btn(
              "Sell " +
                esc(b.title) +
                " · " +
                money(
                  Math.floor(
                    Math.min(
                      e.ips.find((x) => x.brand === b.id)?.price ?? Infinity,
                      500 + b.recognition * 50,
                    ) * 0.7,
                  ),
                ),
              "sellBrand",
              b.id,
            ),
          )
          .join("") || "No owned franchises.",
      )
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
  function streaming() {
    const films = library(s),
      ranks = panel(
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
    if (!p) {
      const values = eligibility(s);
      return (
        panel(
          "Launch a streaming service",
          table(
            "Requirement|Current|Needed",
            Object.entries(values).map(([k, v], i) => [
              [
                "Released features",
                "Clear streaming rights",
                "Cash",
                "Reputation",
              ][i],
              k === "cash" ? money(v) : v,
              k === "cash" ? money(requirements[k]) : requirements[k],
            ]),
          ) +
            "<p>Optional · $25M launch plus $220K per territory each week, delivery and investment. Exclusive licenses can earn cash now but keep titles off your service.</p>" +
            (s.rules?.openStreaming ||
            Object.entries(values).every(([k, v]) => v >= requirements[k])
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
                        .join(""),
                    ),
                  "Invest $25M",
                )
              : s.rules
                ? go(18)
                : go(7)),
        ) + ranks
      );
    }
    const m = summary(s);
    const peak = Math.max(1, ...p.history.map((x) => x[1]));
    return (
      panel(
        esc(p.name) + directed(p) + " · " + date(s, p.launch),
        stats([
          ["Paid", p.subs.toLocaleString()],
          ["New", p.adds],
          ["Cancelled", p.drops],
          ["Growth", p.adds - p.drops],
          ["Weekly churn", p.churn.toFixed(2) + "%"],
          ["MRR", money(m.MRR)],
          ["ARR", money(m.ARR)],
          ["Monthly ARPU", "$" + p.price],
          ["Share", m["Share %"] + "%"],
          ["Weekly expenses", money(p.expense)],
          ["Content", money(p.content)],
          ["Weekly net", money(p.income - p.expense)],
          ["Library", p.library],
          ["Reputation", p.reputation],
          ["Satisfaction", p.satisfaction ?? "—"],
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
          details(
            "Manage subscription",
            form("configureService", settings(p), "Update service"),
          ) +
          (s.rules
            ? details(
                "Direct streaming †",
                form(
                  "directStream",
                  field("Subscribers", "subs", p.subs, 0, 1e9) +
                    field("Price", "price", p.price, 1, 100) +
                    field(
                      "Base weekly cost per territory ($K, thousands)",
                      "base",
                      p.base,
                      0,
                      1e7,
                    ) +
                    select(
                      "Freeze subscribers",
                      "fixed",
                      yn,
                      p.fixed ? "Yes" : "No",
                    ),
                  "Apply override",
                ),
              )
            : ""),
      ) +
      panel(
        "Originals",
        "<p>Open a production before filming to make a film or series for your service. Reserve returning talent through Contracts.</p>" +
          go(1) +
          table(
            "Original|Audience|Attributed signups|Decision",
            s.films
              .filter((f) => f.original)
              .map((f) => [
                filmLink(f),
                f.audienceScore ?? "—",
                f.signups || 0,
                series(f),
              ]),
          ),
      ) +
      panel(
        "Streaming windows",
        go(17, "Third-party offers") +
          films
            .filter((f) => !f.original)
            .reverse()
            .map((f) =>
              details(
                esc(f.title) +
                  " · " +
                  (f.onAir != null
                    ? date(s, f.onAir) +
                      (f.exclusiveHome ? " exclusive" : " shared")
                    : "Available " + date(s, availableOn(s, f))),
                form(
                  "window",
                  field(
                    "Weeks until streaming",
                    "wait",
                    availableOn(s, f) - s.week,
                    0,
                  ) + select("Exclusive", "exclusive", yn),
                  "Set window",
                  f.id,
                ) +
                  (f.onAir != null
                    ? btn("Remove window", "removeWindow", f.id)
                    : ""),
              ),
            )
            .join(""),
      ) +
      panel(
        "License a film for 52 weeks",
        p.leases
          .map((x) => esc(x.title) + " until " + date(s, x.end))
          .join(" · ") +
          s.competition
            .filter((f) => f.done && (f.rightsEnd || 0) <= s.week)
            .slice(-12)
            .map((f) =>
              btn(
                esc(f.title) +
                  " · " +
                  money(
                    Math.ceil(
                      f.power * 0.08 * (1 - 0.1 * skill(s, "Acquisitions")),
                    ),
                  ),
                "lease",
                f.id,
              ),
            )
            .join(""),
      ) +
      ranks
    );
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
    return !s.rules
      ? ""
      : details(
          "Direct executive †",
          form(
            "directExec",
            field("Name", "title", x.name) +
              select("Position", "role", Object.keys(roles), x.role) +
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
            x.id ?? "new",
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

    const selectedSeat = ORG_SEATS.find((x) => x.id === department || x.roleId === department) || ORG_SEATS[0];
    const isDeptMapped = Object.prototype.hasOwnProperty.call(roles, selectedSeat.id);

    const headForSeat = (seatDef) => {
      if (Object.prototype.hasOwnProperty.call(roles, seatDef.id)) {
        const holder = chief(s, seatDef.id);
        if (!holder) return null;
        if (Array.isArray(holder.history)) return holder;
        return {
          ...holder,
          unifiedSeat: true,
          salary: holder.deferredComp ? 0 : holder.baseSalary || 0,
          rep: holder.satisfaction ?? 80,
          started: holder.contractStart ?? 0,
          history: [holder.holderType === "player" ? "Founder self-appointed" : "Executive appointment"],
        };
      }
      const seat = ex.seats?.[seatDef.roleId];
      if (!seat || seat.status !== "Active") return null;
      return {
        ...seat,
        id: seat.role,
        unifiedSeat: true,
        salary: seat.deferredComp ? 0 : seat.baseSalary || 0,
        rep: seat.satisfaction ?? 80,
        started: seat.contractStart ?? 0,
        history: [seat.holderType === "player" ? "Founder self-appointed" : "Executive appointment"],
      };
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

    const seatsHtml = ORG_SEATS.map((seatDef) => {
      const leader = headForSeat(seatDef);
      const isSelected = seatDef.id === selectedSeat.id;
      const statusText = leader
        ? esc(leader.name)
        : seatDef.id === "Streaming" && !p
          ? "Requires service"
          : "Vacant";
      return `<button type="button" data-action="department" data-id="${esc(seatDef.id)}" aria-pressed="${isSelected}">
        <span class="exec-seat-top"><strong>${esc(seatDef.title)}</strong><small class="exec-seat-dept">${esc(seatDef.deptLabel)}</small></span>
        <span class="exec-seat-holder"><i class="seat-dot ${leader ? "is-filled" : "is-vacant"}"></i>${statusText}</span>
      </button>`;
    }).join("");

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
      const roleCands = (ex.candidates || []).filter((c) => c.role === selectedSeat.roleId);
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
        ${!current ? `<button type="button" class="gold" data-action="hireExecutive" data-candidate-id="${c.id}" data-role="${esc(c.role)}">Hire at Ask</button>` : '<span class="badge-muted">Seat Filled</span>'}</div>
      </div>`).join("");

      inspectorBody =
        `<p class="panel-lead">${esc(selectedSeat.desc)}.</p>` +
        currentHtml +
        `<div class="exec-tools"><strong>${sortedCands.length} candidates</strong><div class="exec-tools-right">${btn("Refresh " + selectedSeat.title, "refreshExecutiveCandidates", selectedSeat.roleId)}${select("Sort by", "execSort", Object.keys(sorts), order)}</div></div>` +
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
        <p class="panel-hint">Select any seat in the org chart to inspect the incumbent, step in as founder, or recruit candidates.</p>`,
      ) +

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
      .map(({ year, values, goals, advice, manual }, i) => {
        const prev = e.reports[i - 1]?.values || {};
        const revDelta = yoyBadge(values.Revenue, prev.Revenue);
        const profDelta = yoyBadge(values.Profit, prev.Profit);
        return panel(
          "FY " +
            year +
            (manual ? " †" : "") +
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
