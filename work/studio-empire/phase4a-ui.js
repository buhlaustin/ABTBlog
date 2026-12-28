import { facilityCountLabel } from "./production.js";
import { money as formatMoney } from "./currency.js";
import {
  CREATIVE_ROLES,
  initCareer,
  filmFounderRoles,
  computeCareerStats,
  founderFilmography,
  careerLeaderboard,
  presidentTalents,
} from "./career.js";
import { compensationSummary, COMP_BUCKETS } from "./president-comp.js";
import { personalLifestylePanel } from "./personal-wealth-ui.js";
import { personalLifeJournalPanel } from "./personal-life-ui.js";
import { personalCreditPanel } from "./personal-credit-ui.js";
import { personalKpiMoney } from "./personal-wealth.js";
import { retrospectivePanel } from "./retrospective-ui.js";
import { date, genres } from "./world.js";
import { isSoldStudioFilm } from "./sold-film.js";
import {
  BIRTH_MONTHS,
  canEditFounderBirth,
  defaultBirthMonth,
  defaultBirthYear,
  readFounderBirth,
} from "./founder-age.js";
import { initIndustryEvents, evaluateMitigation, eventModifiers } from "./events.js";
import {
  REAL_ESTATE_CATALOG,
  REAL_ESTATE_TYPES,
  MAX_ASSET_TIER,
  FACILITY_MODIFIER_CAPS,
  REAL_ESTATE_QTY_PRESETS,
  REAL_ESTATE_QTY_MAX,
  normalizeRealEstateQty,
  initRealEstate,
  assetBookValue,
  assetFilmingSlots,
  assetPostSlots,
  assetWeeklyUpkeep,
  earlyTerminationFee,
  realEstateBookValue,
  realEstateWeeklyUpkeep,
  realEstateBonuses,
  computeExcessCapacity,
  reservedRivalFilmingSlots,
  reservedRivalPostSlots,
} from "./realestate.js";

export const REAL_ESTATE_SUB_TABS = [
  ["portfolio", "Portfolio"],
  ["acquire", "Acquire & Build"],
  ["leasing", "Rival Leasing"],
  ["crews", "Crews & Overview"],
];
import {
  NOVUX_TECHS,
  THIRD_PARTY_FORMATS,
  NOVUX_FORMATS,
  FORMAT_CATALOG,
  FORMAT_FIELD_NAMES,
  RERELEASE_EDITIONS,
  initNovux,
  isTechUnlocked,
  formatAvailability,
  canLicenseTechToRivals,
  quoteReRelease,
  reReleaseLabel,
} from "./novux.js";
import {
  initFacilities,
  facilityUpgradeCost,
  facilityWeeklyUpkeep,
  filmingCapacity,
  activeFilming,
  postCapacity,
  activePost,
  maxProductionCrews,
  totalPhysicalFilmingSlots,
  totalPhysicalPostSlots,
  inHouseFilmingCapacity,
  contractedCrewSlots,
  RENTAL_FEES,
  eraConditions,
} from "./production.js";


const BUCKET_LABEL = Object.fromEntries([...COMP_BUCKETS, ["dividend", "Shareholder dividends"]]);

export function compensationTrackerPanel(s, h) {
  const cs = compensationSummary(s);
  const { esc, money, table } = h;
  const rows = COMP_BUCKETS.map(([b, label]) => [
    esc(label),
    money(cs.annual[b]),
    money(cs.lifetime[b]),
  ]);
  rows.push([
    "<strong>Total compensation</strong>",
    "<strong>" + money(cs.annual.totalCompensation) + "</strong>",
    "<strong>" + money(cs.lifetime.totalCompensation) + "</strong>",
  ]);
  const yearRows = cs.byYear.map((y) => [
    "FY " + y.year + (y.year === cs.currentYear ? " (current)" : ""),
    money(y.execSalary),
    money(y.execBonus),
    money(y.writing + y.directing + y.acting + y.producing + y.showrunning),
    money(y.backend),
    "<strong>" + money(y.totalCompensation) + "</strong>",
    money(y.dividend),
    money(y.totalCashReceived),
  ]);
  const credits = cs.credits.length
    ? cs.credits
        .map(
          (p) =>
            '<details class="comp-credit"><summary><strong>' +
            esc(p.title) +
            "</strong> · " +
            esc(p.kind) +
            " · " +
            p.year +
            " · Total payout " +
            money(p.total) +
            "</summary>" +
            table("Title / Project|Role / Source|Type|Amount", [
              ...p.items.map((it) => [
                esc(it.projectTitle || p.title || "—"),
                esc(it.source),
                it.bucket === "backend" ? "Backend participation" : esc(it.role || "Creative") + " fee",
                money(it.amount),
              ]),
              ["<strong>Upfront creative pay</strong>", "", "", "<strong>" + money(p.upfront) + "</strong>"],
              ["<strong>Backend participation</strong>", "", "", "<strong>" + money(p.backend) + "</strong>"],
              ["<strong>Total project payout</strong>", esc(p.roles.join(", ")), "", "<strong>" + money(p.total) + "</strong>"],
            ]) +
            "</details>",
        )
        .join("")
    : "<p>No credited projects have paid you yet. Set your creative fees under Founder → Compensation & Talents.</p>";
  const history = cs.rows.length
    ? table(
        "Date|Title / Project|Category|Role / Source|Amount",
        cs.rows.slice(0, 200).map((r) => [
          date(s, r.week),
          esc(r.projectTitle || "—"),
          esc(BUCKET_LABEL[r.bucket] || r.bucket),
          esc(r.source || r.role || "—"),
          money(r.amount),
        ]),
      )
    : "<p>No compensation recorded yet.</p>";
  return h.panel(
    "Compensation &amp; Wealth Tracker",
    h.stats([
      ["Executive Salary (Lifetime)", money(cs.lifetime.execSalary)],
      ["Executive Bonuses (Lifetime)", money(cs.lifetime.execBonus)],
      ["Creative Compensation (Lifetime)", money(cs.lifetime.writing + cs.lifetime.directing + cs.lifetime.acting + cs.lifetime.producing + cs.lifetime.showrunning)],
      ["Creative Backend (Lifetime)", money(cs.lifetime.backend)],
      ["Total Compensation (Lifetime)", money(cs.lifetime.totalCompensation)],
    ]) +
      "<h4>Earned Compensation</h4>" +
      table("Category|FY " + cs.currentYear + " (Annual)|Lifetime", rows) +
      "<h4>Year by Year</h4>" +
      table("Year|Exec Salary|Exec Bonuses|Creative Fees|Backend|Total Compensation|Dividends|Total Cash Received", yearRows) +
      "<h4>Ownership &amp; Personal Wealth</h4>" +
      '<p class="panel-hint">Dividends are cash you received as a shareholder, not pay for work. Equity value is unrealized paper value and is not cash.</p>' +
      h.stats([
        ["Shareholder Dividends (Lifetime)", money(cs.lifetime.dividend)],
        ["Total Cash Received (Lifetime)", money(cs.lifetime.totalCashReceived)],
        ["Company Valuation (Market)", money(cs.valuation)],
        ["Equity Value · " + cs.founderPct + "% stake (Unrealized)", money(cs.equityValue)],
      ]) +
      "<h4>Credited Films &amp; Series</h4>" +
      credits +
      '<details class="comp-history"><summary>Itemized compensation history</summary>' +
      history +
      "</details>",
  );
}

export const PERSONAL_CAREER_TABS = [
  ["overview", "Overview"],
  ["creative", "Creative Career"],
  ["filmography", "Filmography"],
  ["wealth", "Wealth & Compensation"],
  ["lifestyle", "Lifestyle & Spending"],
  ["personal-life", "Personal Life"],
  ["retrospective", "Retrospective"],
  ["awards", "Awards & Legacy"],
  ["rankings", "Industry Rankings"],
];

export const PERSONAL_FILMOGRAPHY_PAGE_SIZE = 10;

export function personalFilmographyQuery(uiState = {}) {
  return {
    role: uiState.careerRole || "All",
    status: uiState.careerFilmStatus || "All",
    kind: uiState.careerFilmKind || "All",
    genre: uiState.careerFilmGenre || "All",
    year: uiState.careerFilmYear || "All",
    query: uiState.careerFilmQuery || "",
    sortBy: uiState.careerFilmSort || "newest",
    includeUnreleased: true,
  };
}

export function filteredPersonalFilmography(s, uiState = {}) {
  return founderFilmography(s, personalFilmographyQuery(uiState));
}

function filmographyGrossText(x, moneyFn) {
  return x.status === "Released" ? moneyFn(x.totalGross) : "—";
}

function filmographyCriticsText(x) {
  if (x.status !== "Released") return "—";
  return (x.critics != null ? x.critics : "—") + " / " + (x.audience != null ? x.audience : "—");
}

function filmographyAwardsText(x) {
  return x.wins || x.nominations ? x.wins + "W / " + x.nominations + "N" : "—";
}

export function formatPersonalFilmographyText(entries, { founderName = "Studio Founder", money: moneyFn = formatMoney } = {}) {
  const list = Array.isArray(entries) ? entries : [];
  const name = founderName || "Studio Founder";
  const lines = [
    "Personal Filmography — " + name,
    list.length + (list.length === 1 ? " title" : " titles"),
    "",
  ];
  if (!list.length) {
    lines.push("No credited productions match the current filters.");
    return lines.join("\n") + "\n";
  }
  list.forEach((x, i) => {
    lines.push(
      i + 1 + ". " + (x.title || "Untitled"),
      "   Type: " + (x.kind || "Film"),
      "   Year: " + (x.year ?? "—"),
      "   Status: " + (x.status || "—"),
      "   Roles: " + ((x.roles || []).join(", ") || "—"),
      "   Festival: " +
        (x.festival
          ? x.festival +
            (x.festivalReview != null ? " · " + x.festivalReview + "/100" : "") +
            (x.honors ? " · Jury prize" : "")
          : "—"),
      ...(x.playerCredit || x.filmmaker
        ? ["   Credit: " + (x.indieEntry ? "Independent filmmaker" : "Filmmaker") + (x.filmmaker ? " · " + x.filmmaker : "")]
        : []),
      ...(x.soldTo ? ["   Rights: Sold to " + x.soldTo] : []),
      "   WW Gross: " + filmographyGrossText(x, moneyFn),
      "   Critics / Audience: " + filmographyCriticsText(x),
      "   Awards: " + filmographyAwardsText(x),
      "   Personal Comp: " + moneyFn(x.earnings || 0),
      "",
    );
  });
  return lines.join("\n").replace(/\n+$/, "\n");
}

function renderWealthChartSvg(byYear, money) {
  const ordered = [...byYear].sort((a, b) => a.year - b.year);
  if (!ordered.length) return "";
  const W = 560;
  const H = 165;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(100, ...ordered.map((y) => Math.max(y.totalCompensation, y.totalCashReceived)));
  const barGap = plotW / Math.max(1, ordered.length);
  const barW = Math.max(14, Math.min(42, barGap * 0.56));

  const bars = ordered
    .map((y, i) => {
      const cx = padL + barGap * i + barGap / 2;
      const compH = Math.round((y.totalCompensation / maxVal) * plotH);
      const divH = Math.round(((y.dividend || 0) / maxVal) * plotH);
      const compY = padT + plotH - compH;
      const divY = Math.max(padT, compY - divH);
      return (
        '<rect x="' +
        (cx - barW / 2).toFixed(1) +
        '" y="' +
        compY.toFixed(1) +
        '" width="' +
        barW.toFixed(1) +
        '" height="' +
        Math.max(2, compH).toFixed(1) +
        '" rx="3" fill="#d4af37" opacity="0.9"><title>FY ' +
        y.year +
        " Compensation: " +
        money(y.totalCompensation) +
        "</title></rect>" +
        (divH > 0
          ? '<rect x="' +
            (cx - barW / 2).toFixed(1) +
            '" y="' +
            divY.toFixed(1) +
            '" width="' +
            barW.toFixed(1) +
            '" height="' +
            divH.toFixed(1) +
            '" rx="3" fill="#38bdf8" opacity="0.85"><title>FY ' +
            y.year +
            " Dividends: " +
            money(y.dividend) +
            "</title></rect>"
          : "") +
        '<text x="' +
        cx.toFixed(1) +
        '" y="' +
        (H - 8) +
        '" text-anchor="middle" fill="#94a3b8" font-size="11">' +
        y.year +
        "</text>"
      );
    })
    .join("");

  return (
    '<div style="margin:10px 0 14px;overflow-x:auto">' +
    '<svg viewBox="0 0 ' +
    W +
    " " +
    H +
    '" style="width:100%;max-width:' +
    W +
    'px;height:auto;background:#0f172a;border:1px solid #1e293b;border-radius:8px" role="img" aria-label="Annual personal compensation and dividends chart">' +
    '<line x1="' +
    padL +
    '" y1="' +
    (padT + plotH) +
    '" x2="' +
    (W - padR) +
    '" y2="' +
    (padT + plotH) +
    '" stroke="#334155" stroke-width="1"/>' +
    '<text x="' +
    (padL - 6) +
    '" y="' +
    (padT + 10) +
    '" text-anchor="end" fill="#94a3b8" font-size="10">' +
    money(maxVal) +
    "</text>" +
    '<text x="' +
    (padL - 6) +
    '" y="' +
    (padT + plotH) +
    '" text-anchor="end" fill="#94a3b8" font-size="10">$0</text>' +
    bars +
    "</svg>" +
    '<p class="panel-hint" style="margin-top:4px"><span style="color:#d4af37">■</span> Earned Compensation (Salary, Bonus, Creative Pay) · <span style="color:#38bdf8">■</span> Shareholder Dividends</p>' +
    "</div>"
  );
}

function founderBirthEditor(s, h) {
  if (!canEditFounderBirth(s) || !h.form || !h.field || !h.select) return "";
  const birth = readFounderBirth(s);
  const month = birth?.birthMonth ?? defaultBirthMonth();
  const year = birth?.birthYear ?? defaultBirthYear(s.year);
  const unset = !birth;
  const body =
    "<p>" +
    (unset
      ? "Add your birth month and year so your age stays current as the calendar moves."
      : "Update the founder birth month and year. Age on this page follows the in-game calendar.") +
    "</p>" +
    h.form(
      "setFounderBirth",
      h.select("Birth month", "birthMonth", BIRTH_MONTHS, month) +
        h.field("Birth year", "birthYear", year, 1800, (s.year || 2026) - 1),
      "Save birth date",
    );
  if (unset) return h.panel("Birth Date", body);
  return (
    '<details class="sandbox-birth-editor"><summary>Birth Date · Sandbox</summary>' +
    body +
    "</details>"
  );
}

export function personalCareerPanel(s, uiState, h) {
  const c = initCareer(s);
  const stats = computeCareerStats(s);
  const cs = compensationSummary(s);
  const talents = presidentTalents(s);
  const activeSub = PERSONAL_CAREER_TABS.some(([id]) => id === uiState.careerSubTab)
    ? uiState.careerSubTab
    : "overview";

  const tabBar =
    '<div class="sub-tabs" role="tablist" aria-label="Personal Career views">' +
    PERSONAL_CAREER_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (activeSub === id) +
        '" class="' +
        (activeSub === id ? "selected" : "") +
        '" data-action="careerSubTab" data-id="' +
        id +
        '">' +
        label +
        "</button>",
    ).join("") +
    "</div>";

  const headerPanel = h.panel(
    "Personal Career · " + h.esc(stats.name) + " (President, " + h.esc(stats.studio) + ")",
    '<div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">' +
      '<div><span class="badge-gold">' +
      h.esc(stats.careerStage.label) +
      "</span> " +
      (stats.hallOfFame ? '<span class="badge-gold">★ Hall of Fame</span> ' : "") +
      (stats.lifetimeAchievement ? '<span class="badge-gold">🏆 Lifetime Achievement</span> ' : "") +
      '<span style="color:var(--muted);margin-left:6px">Career Started ' +
      stats.startYear +
      (stats.ageLabel ? " · Age " + h.esc(stats.ageLabel) : "") +
      " · " +
      stats.founderPct +
      "% Studio Equity</span></div>" +
      h.btn("Compensation & Talents →", "page", 36) +
      "</div>" +
      tabBar,
  );

  if (activeSub === "overview") {
    const activeRows = stats.activeCommitments.length
      ? h.table(
          "Production|Type|Status|Your Roles|Genre",
          stats.activeCommitments.map((x) => [
            h.esc(x.title),
            x.kind,
            '<span class="badge-muted">' + h.esc(x.status + " (" + x.stage + ")") + "</span>",
            h.esc(x.roles.join(", ")),
            h.esc(x.genre),
          ]),
        )
      : "<p>No active productions with personal creative credits right now. Assign yourself on any project in Development or Production.</p>";

    const timelineRows = stats.timeline.length
      ? h.table(
          "Date|Category|Milestone|Details",
          [...stats.timeline]
            .reverse()
            .map((e) => [
              date(s, e.week),
              '<span class="badge-muted">' + h.esc(e.category) + "</span>",
              "<strong>" + h.esc(e.title) + "</strong>",
              h.esc(e.detail),
            ]),
        )
      : "<p>Complete milestones across founding, financing, releases, and awards to build your chronological career timeline.</p>";

    return (
      headerPanel +
      h.panel(
        "Executive &amp; Career Overview",
        "<p>" +
          h.esc(stats.careerStage.detail) +
          "</p>" +
          h.stats([
            ["Personal Cash (Liquid)", personalKpiMoney(stats.personalCash)],
            ["Est. Personal Net Worth", personalKpiMoney(stats.estimatedNetWorth)],
            ["Age", stats.age != null ? String(stats.age) : "Not set"],
            ["Industry Reputation", stats.reputation + "/100"],
            ["Public Popularity", stats.popularity + "/100"],
            ["Career Box Office", h.money(stats.totalGross)],
            ["Released Productions", stats.totalCredits],
            ["Awards (Wins / Nods)", stats.totalWins + " / " + stats.totalNominations],
            ["Studio Ownership", stats.founderPct + "%"],
          ]) +
          founderBirthEditor(s, h) +
          '<p class="panel-hint">Active Creative Disciplines: ' +
          (stats.distinctRoles.length ? h.esc(stats.distinctRoles.join(", ")) : "None credited yet — debut release pending") +
          "</p>",
      ) +
      h.panel("Active Project Commitments (" + stats.activeCommitments.length + ")", activeRows) +
      h.panel("Dynamic Career Timeline (" + stats.timeline.length + " events)", timelineRows)
    );
  }

  if (activeSub === "creative") {
    const skillMap = {
      Writer: talents.writing,
      Director: talents.directing,
      Actor: talents.acting,
      Cameo: talents.acting,
      Producer: talents.producing,
      "Executive Producer": talents.producing,
      Showrunner: talents.showrunning,
    };
    const roleRows = CREATIVE_ROLES.map((role) => {
      const r = stats.byRole[role];
      return [
        "<strong>" + h.esc(role) + "</strong>",
        (skillMap[role] ?? 60) + "/100",
        r.credits,
        h.money(r.totalGross),
        h.money(r.avgGross),
        r.credits ? r.avgQuality + "/100" : "—",
        h.money(r.earnings),
        r.wins + "W / " + r.nominations + "N",
      ];
    });
    return (
      headerPanel +
      h.panel(
        "Creative Disciplines &amp; Capabilities",
        h.stats([
          ["Writing Skill", talents.writing + "/100"],
          ["Directing Skill", talents.directing + "/100"],
          ["Acting Skill", talents.acting + "/100"],
          ["Producing Skill", talents.producing + "/100"],
          ["Showrunning Skill", talents.showrunning + "/100"],
          ["Genre Specialties", talents.genre ? h.esc(talents.genre + (talents.secondary ? " / " + talents.secondary : "")) : "Generalist"],
        ]) +
          h.table(
            "Discipline|Skill|Credits|Cumulative WW Gross|Avg Gross|Avg Reception|Personal Comp|Awards",
            roleRows,
          ) +
          (s.mode === "Sandbox"
            ? '<p class="panel-hint">Customize your President&#39;s skills and genre specialties in ' +
              h.btn("Founder → Compensation & Talents", "page", 36, "link") +
              ".</p>"
            : ""),
      )
    );
  }

  if (activeSub === "filmography") {
    const roleFilter = uiState.careerRole || "All";
    const statusFilter = uiState.careerFilmStatus || "All";
    const kindFilter = uiState.careerFilmKind || "All";
    const genreFilter = uiState.careerFilmGenre || "All";
    const yearFilter = uiState.careerFilmYear || "All";
    const sortBy = uiState.careerFilmSort || "newest";
    const query = uiState.careerFilmQuery || "";
    const pageOffset = Math.max(0, Number(uiState.careerFilmOffset) || 0);
    const pageSize = PERSONAL_FILMOGRAPHY_PAGE_SIZE;
    const viewAll = !!uiState.careerFilmViewAll;
    const copied = !!uiState.careerFilmCopied;

    const allWithActive = founderFilmography(s, { role: "All", includeUnreleased: true });
    const years = [...new Set(allWithActive.map((x) => String(x.year)))].sort((a, b) => Number(b) - Number(a));
    const filtered = filteredPersonalFilmography(s, uiState);
    const safeOffset = filtered.length ? Math.min(pageOffset, Math.floor((filtered.length - 1) / pageSize) * pageSize) : 0;
    const pageItems = viewAll ? filtered : filtered.slice(safeOffset, safeOffset + pageSize);
    const showPager = filtered.length > pageSize;
    const showingLabel = !filtered.length
      ? ""
      : viewAll || !showPager
        ? viewAll
          ? "Showing all " + filtered.length
          : "Showing 1–" + filtered.length + " of " + filtered.length
        : "Showing " +
          (safeOffset + 1) +
          "–" +
          Math.min(filtered.length, safeOffset + pageSize) +
          " of " +
          filtered.length;
    const toolbar =
      filtered.length
        ? '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;justify-content:flex-start;margin-bottom:8px">' +
          (!viewAll && showPager && safeOffset > 0 ? h.btn("Previous", "careerFilmPage", safeOffset - pageSize) : "") +
          "<span>" +
          showingLabel +
          "</span>" +
          (!viewAll && showPager && safeOffset + pageSize < filtered.length ? h.btn("Next", "careerFilmPage", safeOffset + pageSize) : "") +
          (showPager ? h.btn(viewAll ? "Paginate (10)" : "View all", "careerFilmViewAll", viewAll ? "0" : "1") : "") +
          h.btn(copied ? "Copied!" : "Copy as text", "copyCareerFilmography", "filmography", copied ? "gold" : "") +
          "</div>"
        : "";

    return (
      headerPanel +
      h.panel(
        "Personal Filmography (" + filtered.length + ")",
        '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
          '<label>Search<input type="search" name="careerFilmQuery" value="' +
          h.esc(query) +
          '" placeholder="Title"></label>' +
          h.select("Role", "careerRole", ["All", ...CREATIVE_ROLES], roleFilter) +
          h.select("Status", "careerFilmStatus", ["All", "Released", "Upcoming", "In Development"], statusFilter) +
          h.select("Type", "careerFilmKind", ["All", "Film", "Series"], kindFilter) +
          h.select("Genre", "careerFilmGenre", ["All", ...genres], genreFilter) +
          h.select("Year", "careerFilmYear", ["All", ...years], yearFilter) +
          h.select(
            "Sort",
            "careerFilmSort",
            [
              ["newest", "Newest"],
              ["gross", "Highest WW Gross"],
              ["quality", "Highest Rated"],
              ["awards", "Most Awarded"],
              ["earnings", "Personal Comp"],
            ],
            sortBy,
          ) +
          "</div>" +
          toolbar +
          (pageItems.length
            ? h.table(
                "Title|Type|Year|Status|Roles|Festival|WW Gross|Critics / Audience|Awards|Personal Comp",
                pageItems.map((x) => [
                  (typeof x.id === "number" && x.soldTo && h.filmLink ? h.filmLink(s.films.find((f) => f.id === x.id) || x) : typeof x.id === "number" && x.status === "Released" ? h.btn(h.esc(x.title), "openFilmDb", "sim:" + x.id, "link") : typeof x.id === "number" && h.filmLink ? h.filmLink(s.films.find((f) => f.id === x.id) || x) : h.esc(x.title)) +
                    (x.playerCredit || x.filmmaker
                      ? "<br><small>" +
                        (x.indieEntry ? "Independent filmmaker" : "Filmmaker") +
                        (x.filmmaker ? " · " + h.esc(x.filmmaker) : "") +
                        "</small>"
                      : "") +
                    (x.soldTo ? "<br><small>Sold to " + h.esc(x.soldTo) + "</small>" : ""),
                  x.kind,
                  x.year,
                  x.status === "Released"
                    ? '<span class="badge-ok">Released</span>'
                    : '<span class="badge-muted">' + h.esc(x.status) + "</span>",
                  h.esc(x.roles.join(", ")),
                  x.festival
                    ? h.esc(x.festival) +
                      (x.festivalReview != null ? " · " + x.festivalReview + "/100" : "") +
                      (x.honors ? " · Jury prize" : "")
                    : "—",
                  x.status === "Released" ? h.money(x.totalGross) : "—",
                  x.status === "Released"
                    ? (x.critics != null ? x.critics : "—") + " / " + (x.audience != null ? x.audience : "—")
                    : "—",
                  x.wins || x.nominations ? x.wins + "W / " + x.nominations + "N" : "—",
                  h.money(x.earnings),
                ]),
              )
            : "<p>No credited productions match your current filters.</p>"),
      )
    );
  }

  if (activeSub === "wealth") {
    const shareSales = (s.ownership?.history || []).filter((e) => /secondary|sale|buyback/i.test(e.type || ""));
    const realizedShareProceeds = shareSales.reduce((n, e) => n + (e.founderProceeds || 0), 0);
    return (
      headerPanel +
      h.panel(
        "Personal Balance Sheet &amp; Accounting Separation",
        '<p class="panel-lead">Personal Cash is your realized liquid wealth (salary, bonuses, creative pay, dividends, and realized share sales). Unrealized Equity reflects your ownership stake at current corporate valuation and is not spendable cash. Studio Treasury is a corporate asset, separate from personal wealth.</p>' +
          h.stats([
            ["Personal Cash (Liquid)", personalKpiMoney(stats.personalCash)],
            ["Personal Debt", personalKpiMoney(stats.personalDebt || 0)],
            ["Unrealized Equity (" + stats.founderPct + "%)", h.money(stats.unrealizedEquityValue)],
            ["Estimated Personal Net Worth", personalKpiMoney(stats.estimatedNetWorth)],
            ["Realized Share-Sale Proceeds", h.money(realizedShareProceeds)],
            ["Studio Valuation (100%)", h.money(stats.studioValuation)],
            ["Studio Treasury (Corporate Asset)", h.money(stats.companyCash)],
          ]) +
          renderWealthChartSvg(cs.byYear, h.money),
      ) +
      h.panel("Personal Credit &amp; Loans", personalCreditPanel(s)) +
      compensationTrackerPanel(s, h)
    );
  }

  if (activeSub === "lifestyle") {
    return headerPanel + personalLifestylePanel(s, h, uiState);
  }

  if (activeSub === "personal-life") {
    return headerPanel + personalLifeJournalPanel(s, h);
  }

  if (activeSub === "retrospective") {
    return headerPanel + retrospectivePanel(s, uiState, h);
  }

  if (activeSub === "awards") {
    const released = founderFilmography(s, "All");
    const topGross = released.slice().sort((a, b) => b.totalGross - a.totalGross)[0];
    const topRated = released.slice().sort((a, b) => (b.quality || 0) - (a.quality || 0))[0];
    const topAwarded = released.slice().sort((a, b) => b.wins - a.wins || b.nominations - a.nominations)[0];
    const topDiscipline = CREATIVE_ROLES.map((r) => stats.byRole[r]).sort((a, b) => b.credits - a.credits)[0];

    const honorsHtml =
      (stats.hallOfFame
        ? '<p><strong>★ Cinema Hall of Fame Inductee</strong> (Inducted ' +
          stats.hallOfFame.year +
          ") — " +
          h.esc(stats.hallOfFame.citation) +
          "</p>"
        : '<p><strong>Cinema Hall of Fame:</strong> Not yet inducted (' +
          stats.totalCredits +
          "/20 credits; requires $4B+ gross, 5+ wins, or Lifetime Achievement with 88+ reputation).</p>") +
      (stats.lifetimeAchievement
        ? '<p><strong>🏆 Academy Lifetime Achievement Award</strong> (' +
          stats.lifetimeAchievement.year +
          ") — " +
          h.esc(stats.lifetimeAchievement.citation) +
          "</p>"
        : '<p><strong>Lifetime Achievement Award:</strong> Not yet conferred (' +
          stats.totalCredits +
          "/16 credits; requires 3+ wins, $2.5B+ gross, or 85+ reputation).</p>");

    return (
      headerPanel +
      h.panel(
        "Honors &amp; Personal Career Records",
        honorsHtml +
          h.stats([
            ["Career Award Wins", stats.totalWins],
            ["Career Nominations", stats.totalNominations],
            ["Highest-Grossing Film", topGross ? h.esc(topGross.title) + " (" + h.money(topGross.totalGross) + ")" : "None yet"],
            ["Highest-Rated Film", topRated ? h.esc(topRated.title) + " (" + topRated.quality + "/100)" : "None yet"],
            ["Most-Awarded Film", topAwarded && (topAwarded.wins || topAwarded.nominations) ? h.esc(topAwarded.title) + " (" + topAwarded.wins + "W/" + topAwarded.nominations + "N)" : "None yet"],
            ["Most Prolific Role", topDiscipline && topDiscipline.credits ? h.esc(topDiscipline.role) + " (" + topDiscipline.credits + ")" : "None yet"],
          ]),
      ) +
      h.panel(
        "Individual Awards &amp; Nominations (" + c.awards.length + ")",
        c.awards.length
          ? h.table(
              "Year|Production|Ceremony|Category|Role|Outcome",
              [...c.awards]
                .reverse()
                .map((a) => [
                  a.year,
                  h.esc(a.filmTitle),
                  h.esc(a.show),
                  h.esc(a.category),
                  h.esc(a.role),
                  a.won ? '<span class="badge-gold">Winner</span>' : '<span class="badge-muted">Nominee</span>',
                ]),
            )
          : "<p>No individual award wins or nominations yet. Release acclaimed productions with personal creative credits to compete in awards season.</p>",
      )
    );
  }

  // activeSub === "rankings"
  const lbRole = uiState.careerLbRole || "All";
  const lbSort = uiState.careerLbSort || "totalGross";
  const lbQuery = String(uiState.careerLbQuery || "");
  const lbPageSize = CAREER_LB_PAGE_SIZE;
  // Rank, "of N" and Next Rank Ahead always come from the full role leaderboard,
  // so searching by name never changes where the player stands.
  const lb = careerLeaderboard(s, lbRole, lbSort);
  const playerEntry = lb.find((r) => r.isPlayer);
  const aboveEntry = playerEntry && playerEntry.rank > 1 ? lb[playerEntry.rank - 2] : null;
  const q = lbQuery.trim().toLowerCase();
  const visible = q ? lb.filter((r) => String(r.name).toLowerCase().includes(q)) : lb;
  const pageCount = Math.max(1, Math.ceil(visible.length / lbPageSize));
  const reqPage = Math.max(1, Math.floor(Number(uiState.careerLbPage) || 1));
  const page = Math.min(reqPage, pageCount);
  const start = (page - 1) * lbPageSize;
  const pageItems = visible.slice(start, start + lbPageSize);
  const cutoffNote =
    s.timeline === "fictional"
      ? "Fictional timeline: every career is built entirely from releases in this simulation."
      : "Career totals combine pre-" +
        s.year +
        " historical credits with simulated releases since " +
        s.year +
        ". Every working member of the industry is ranked, including those still awaiting their first credit.";

  const pager =
    '<div class="row career-lb-pager" style="gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0">' +
    (page > 1 ? h.btn("Previous", "careerLbPage", page - 1) : "") +
    "<span>" +
    (visible.length
      ? "Showing " + (start + 1) + "–" + Math.min(visible.length, start + lbPageSize) + " of " + visible.length
      : "No matches") +
    (q ? " matching “" + h.esc(lbQuery.trim()) + "”" : "") +
    " · Page " +
    page +
    " of " +
    pageCount +
    "</span>" +
    (page < pageCount ? h.btn("Next", "careerLbPage", page + 1) : "") +
    (playerEntry ? h.btn("Jump to My Rank", "careerLbJump", "") : "") +
    "</div>";

  return (
    headerPanel +
    h.panel(
      "Industry Career Rankings (" + lb.length + ")",
      '<p class="panel-lead">' +
        h.esc(cutoffNote) +
        "</p>" +
        h.stats([
          ["Your Current Rank", playerEntry ? "#" + playerEntry.rank + " of " + lb.length : "—"],
          ["Next Rank Ahead", aboveEntry ? "#" + aboveEntry.rank + " " + h.esc(aboveEntry.name) + " (" + h.money(aboveEntry.totalGross) + ")" : "Top of leaderboard"],
          ["Discipline Filter", lbRole],
        ]) +
        '<div class="row" style="gap:10px;flex-wrap:wrap;margin-bottom:8px">' +
        h.select("Discipline", "careerLbRole", ["All", ...CREATIVE_ROLES], lbRole) +
        h.select(
          "Sort By",
          "careerLbSort",
          [
            ["totalGross", "Cumulative WW Gross"],
            ["wins", "Award Wins"],
            ["credits", "Credits"],
            ["avgQuality", "Average Reception"],
            ["reputation", "Industry Reputation"],
          ],
          lbSort,
        ) +
        '<label>Search by name<input type="search" name="careerLbQuery" value="' +
        h.esc(lbQuery) +
        '" placeholder="Talent name"></label>' +
        "</div>" +
        pager +
        (pageItems.length
          ? h.table(
              "Rank|Name|Roles|Credits|WW Gross|Avg Reception|Wins / Nods|Reputation|Honors",
              pageItems.map((r) => [
                r.rank,
                r.isPlayer
                  ? "<strong>" + h.esc(r.name) + "</strong>"
                  : r.personId != null
                    ? h.btn(h.esc(r.name), "openPerson", r.personId, "link")
                    : h.esc(r.name),
                h.esc(r.roles.join(", ")),
                r.credits,
                h.money(r.totalGross) + (r.estimated ? ' <span class="badge-est">Est.</span>' : ""),
                r.avgQuality ? r.avgQuality + "/100" : "—",
                r.wins + " / " + r.nominations,
                r.reputation + "/100",
                ((r.hallOfFame ? "★ HoF " : "") + (r.lifetimeAchievement ? "🏆 LA" : "")).trim() || "—",
              ]),
            )
          : "<p>No talent matches that name.</p>") +
        (pageCount > 1 ? pager : ""),
    )
  );
}

export const CAREER_LB_PAGE_SIZE = 50;

export function founderRolesFilmPanel(s, f, h) {
  if (!f || f.company != null || isSoldStudioFilm(f) || ["Library", "Cancelled"].includes(f.stage)) return "";
  const current = filmFounderRoles(f);
  const isTv = Boolean(f.series);
  const boxes = CREATIVE_ROLES.map((role, i) => {
    const tvOnly = role === "Showrunner" && !isTv;
    return (
      '<label style="display:inline-flex;align-items:center;gap:6px;margin-right:12px' +
      (tvOnly ? ";opacity:0.45;cursor:not-allowed" : "") +
      '"' +
      (tvOnly ? ' title="TV only"' : "") +
      '><input type="checkbox" name="role_' +
      i +
      '" value="1"' +
      (tvOnly ? ' disabled title="TV only"' : current.includes(role) ? " checked" : "") +
      "> " +
      h.esc(role) +
      (tvOnly ? " <small>(TV only)</small>" : "") +
      "</label>"
    );
  }).join("");
  return h.panel(
    "President Creative Participation · " + h.esc(s.producer || "Founder"),
    "<p>Assign yourself to any creative role on this production. Each role tracks independent credits, box office, earnings, and award eligibility.</p>" +
      h.form(
        "setFounderRoles",
        '<input type="hidden" name="id" value="' + f.id + '">' + boxes,
        "Update personal credits",
        f.id,
      ),
  );
}

export function industryEventsPanel(s, h) {
  const store = initIndustryEvents(s);
  const playerFx = eventModifiers(s, { subject: "player" });
  const rivalFx = eventModifiers(s, { subject: "rival" });

  const warningRows = store.warnings.map((w) => {
    const mit = evaluateMitigation(s, w.type, w);
    const weeksLeft = Math.max(1, w.expectedWeek - s.week);
    return [
      h.esc(w.title),
      w.category,
      w.severity,
      weeksLeft + " wks",
      Math.round(mit.mitigationPct * 100) + "% ready",
      h.esc(w.signal + " Advice: " + w.mitigationAdvice),
    ];
  });

  const activeRows = store.active
    .filter((ev) => ev.endWeek > s.week)
    .map((ev) => {
      const mit = evaluateMitigation(s, ev.type, ev);
      return [
        h.esc(ev.title),
        ev.category,
        Math.max(1, ev.endWeek - s.week) + " wks left",
        Math.round(mit.mitigationPct * 100) + "% mitigated",
        h.esc(ev.detail || ev.affectedStudios),
      ];
    });

  return (
    h.panel(
      "Dynamic Industry Conditions & Advance Warnings",
      h.stats([
        ["Active Industry Events", activeRows.length],
        ["Advance Warnings", warningRows.length],
        ["Your Theatrical Multiplier", playerFx.theatricalMult.toFixed(2) + "x"],
        ["Rival Avg Multiplier", rivalFx.theatricalMult.toFixed(2) + "x"],
        ["Your Filming Speed", playerFx.filmingSpeedMult.toFixed(2) + "x"],
        ["Strategic Mitigation", Math.round(playerFx.avgMitigationPct * 100) + "%"],
      ]) +
        "<h4>Advance Warning Indicators</h4>" +
        (warningRows.length
          ? h.table(
              "Forecast Event|Category|Severity|ETA|Preparedness|Signal & Recommended Action",
              warningRows,
            )
          : "<p>No imminent industry disruptions detected. Monitor this radar for advance warnings.</p>") +
        "<h4>Active Industry-Wide Events (Player + Rivals)</h4>" +
        (activeRows.length
          ? h.table("Event|Category|Remaining|Your Mitigation|Scope / Notes", activeRows)
          : "<p>Industry conditions are currently stable across all studios.</p>"),
    )
  );
}

function realEstateQtyControls(type, spec, h, qtyByType = {}) {
  const qty = normalizeRealEstateQty(qtyByType[type] ?? 1);
  const buyTotal = spec.buyCost * qty;
  const buildTotal = spec.buildCost * qty;
  const leaseDeposit = spec.leaseWeekly * 4 * qty;
  const presets =
    REAL_ESTATE_QTY_PRESETS.map(
      (n) =>
        '<button type="button" class="re-qty-btn' +
        (n === qty ? " selected" : "") +
        '" data-action="setRealEstateQty" data-id="' +
        type +
        '" data-qty="' +
        n +
        '">' +
        n +
        "</button>",
    ).join("") +
    '<input type="number" class="re-qty-input" name="reQty_' +
    type +
    '" min="1" max="' +
    REAL_ESTATE_QTY_MAX +
    '" value="' +
    qty +
    '" data-re-qty-type="' +
    type +
    '" aria-label="Quantity for ' +
    h.esc(spec.name) +
    '">';
  const qtyLabel = qty > 1 ? qty + "× " : "";
  return (
    '<div class="re-qty-ctrl" data-re-type="' +
    type +
    '">' +
    '<div class="re-qty-presets" role="group" aria-label="Quantity">' +
    presets +
    "</div>" +
    '<div class="re-qty-totals">' +
    "<span>Buy " +
    qtyLabel +
    h.money(buyTotal) +
    "</span>" +
    "<span>Build " +
    qtyLabel +
    h.money(buildTotal) +
    "</span>" +
    "<span>Lease dep. " +
    qtyLabel +
    h.money(leaseDeposit) +
    "</span>" +
    "</div>" +
    '<div class="re-acquire-actions">' +
    h.btn(qty > 1 ? "Buy " + qty : "Buy", "buyRealEstate", type + "|" + qty, "gold") +
    h.btn(qty > 1 ? "Build " + qty : "Build", "constructRealEstate", type + "|" + qty) +
    h.btn(qty > 1 ? "Lease " + qty : "Lease", "leaseRealEstate", type + "|" + qty) +
    "</div></div>"
  );
}

function portfolioAssetActions(a, h, pendingSellId) {
  const val = assetBookValue(a);
  const tier = a.tier || 1;
  const canUpgrade =
    a.ownership === "Owned" && a.status === "Operational" && tier < MAX_ASSET_TIER;
  const upgradeSlot = canUpgrade
    ? h.btn("Upgrade · T" + (tier + 1), "upgradeRealEstate", a.id)
    : a.ownership === "Owned"
      ? '<span class="re-max-tier" title="Already at maximum tier">Max Tier</span>'
      : '<span class="re-max-tier re-max-tier-muted" title="Leased facilities cannot be upgraded">—</span>';

  const pending = String(pendingSellId) === String(a.id);
  let sellSlot;
  if (pending) {
    sellSlot =
      h.btn(
        a.ownership === "Owned" ? "Confirm sell?" : "Confirm end?",
        "confirmSellRealEstate",
        a.id,
        "danger re-confirm-sell",
      ) +
      h.btn("Cancel", "cancelSellRealEstate", a.id, "re-cancel-sell");
  } else if (a.ownership === "Owned") {
    sellSlot = h.btn("Sell · " + h.money(val), "promptSellRealEstate", a.id, "danger re-sell-btn");
  } else {
    sellSlot = h.btn("End lease", "promptSellRealEstate", a.id, "re-sell-btn");
  }

  return (
    '<div class="re-row-actions">' +
    '<div class="re-upgrade-slot">' +
    upgradeSlot +
    "</div>" +
    '<div class="re-sell-slot">' +
    sellSlot +
    "</div></div>"
  );
}

export function realEstatePanel(s, uiState = {}, h) {
  // Backward-compatible: older callers passed (s, h) with helpers as the 2nd arg.
  if (h == null && uiState && typeof uiState.panel === "function") {
    h = uiState;
    uiState = {};
  }
  const fac = initFacilities(s);
  const re = initRealEstate(s);
  const bonuses = realEstateBonuses(s);
  const excess = computeExcessCapacity(s);
  const bookVal = realEstateBookValue(s);
  const weeklyCost = realEstateWeeklyUpkeep(s);
  const crewCap = maxProductionCrews(s);
  const crewCost = facilityUpgradeCost(s, "crews");
  const totalFilm = totalPhysicalFilmingSlots(s);
  const totalPost = totalPhysicalPostSlots(s);
  const rivalFilm = reservedRivalFilmingSlots(s);
  const rivalPost = reservedRivalPostSlots(s);
  const era = eraConditions(s);
  const totalInfraUpkeep = weeklyCost + facilityWeeklyUpkeep(s);
  const d = excess.demand;
  const activeSub = REAL_ESTATE_SUB_TABS.some(([id]) => id === uiState.realEstateSubTab)
    ? uiState.realEstateSubTab
    : "portfolio";
  const pendingSellId = uiState.realEstatePendingSell ?? null;
  const qtyByType = uiState.realEstateQty || {};

  const tabBar =
    '<div class="sub-tabs re-sub-tabs" role="tablist" aria-label="Real Estate views">' +
    REAL_ESTATE_SUB_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (activeSub === id) +
        '" class="' +
        (activeSub === id ? "selected" : "") +
        '" data-action="realEstateSubTab" data-id="' +
        id +
        '">' +
        label +
        "</button>",
    ).join("") +
    "</div>";

  const kpiStrip =
    '<div class="stats re-kpi" role="group" aria-label="Infrastructure summary">' +
    [
      [
        "Filming capacity",
        activeFilming(s) +
          " / " +
          filmingCapacity(s) +
          (rivalFilm > 0 ? " · " + rivalFilm + " leased out" : ""),
      ],
      ["Production crews", fac.crews + " / " + crewCap + " in-house"],
      [
        "Post capacity",
        activePost(s) +
          " / " +
          postCapacity(s) +
          (rivalPost > 0 ? " · " + rivalPost + " leased out" : ""),
      ],
      ["Facilities", bonuses.ownedCount + " owned · " + bonuses.leasedCount + " leased"],
      ["Book value", h.money(bookVal)],
      ["Weekly upkeep", h.money(totalInfraUpkeep)],
      ["Rival demand", d.marketLabel + " · " + d.demandIndex + "/100"],
      [
        "Lease revenue",
        h.money(re.weeklyRentalLast) + "/wk · " + excess.occupancyPct + "% occ",
      ],
    ]
      .map(
        ([label, value]) =>
          "<div><small>" + h.esc(label) + "</small><b>" + value + "</b></div>",
      )
      .join("") +
    "</div>";

  let body = "";
  if (activeSub === "portfolio") {
    const ownedRows = re.assets.map((a) => {
      const spec = REAL_ESTATE_CATALOG[a.type];
      const val = assetBookValue(a);
      const fSlots = assetFilmingSlots(a);
      const pSlots = assetPostSlots(a);
      const upk = assetWeeklyUpkeep(a);
      const ownClass = a.ownership === "Owned" ? "re-own-owned" : "re-own-leased";
      return [
        '<div class="re-prop-cell">' +
          "<strong>" +
          h.esc(a.name) +
          "</strong>" +
          '<span class="re-own-pill ' +
          ownClass +
          '">' +
          h.esc(a.ownership) +
          "</span></div>",
        a.status === "Constructing" ? "Building (" + a.buildLeft + " wks)" : "Ready",
        "+" + fSlots + "f / +" + pSlots + "p",
        "T" + (a.tier || 1) + "/" + MAX_ASSET_TIER,
        a.ownership === "Owned" ? h.money(val) : "—",
        h.money(upk) + "/wk",
        portfolioAssetActions(a, h, pendingSellId),
      ];
    });
    body =
      "<h4>Owned &amp; leased facilities</h4>" +
      (ownedRows.length
        ? '<div class="re-portfolio-table">' +
          h.table("Property|Status|Slots|Tier|Book|Upkeep|Actions", ownedRows) +
          "</div>"
        : "<p>No studio real estate yet. Open <strong>Acquire &amp; Build</strong> to buy, construct, or lease facilities.</p>");
  } else if (activeSub === "acquire") {
    const scopeLabel = (spec) => {
      if (spec.intlBoost > 0) return "Intl BO +" + Math.round(spec.intlBoost * 100) + "%";
      if (Array.isArray(spec.genres) && spec.genres.length) {
        return "+" + spec.qualityBonus + " craft (" + spec.genres.join(", ") + ")";
      }
      if (spec.category === "post") return "+" + spec.qualityBonus + " post craft";
      return "+" + spec.qualityBonus + " shoot craft";
    };
    const catalogRows = REAL_ESTATE_TYPES.map((type) => {
      const spec = REAL_ESTATE_CATALOG[type];
      return [
        '<div class="re-asset-cell"><strong>' +
          h.esc(spec.name) +
          '</strong><div class="re-cat-meta">+' +
          spec.filmingSlots +
          "f / +" +
          spec.postSlots +
          "p · " +
          h.esc(scopeLabel(spec)) +
          "</div></div>",
        h.money(spec.buyCost),
        '<div class="re-build-cell"><span>' +
          h.money(spec.buildCost) +
          "</span><span>" +
          spec.buildWeeks +
          "w</span></div>",
        h.money(spec.leaseWeekly) + "/wk",
        realEstateQtyControls(type, spec, h, qtyByType),
      ];
    });
    body =
      "<h4>Available real estate &amp; construction</h4>" +
      '<p class="re-hint">Pick a quantity, then Buy, Build, or Lease. Totals update with the quantity. Facility bonuses apply to matching genres and phases (caps: +' +
      FACILITY_MODIFIER_CAPS.qualityBonus +
      " craft, −" +
      Math.round(FACILITY_MODIFIER_CAPS.speedBonus * 100) +
      "% schedule, −" +
      Math.round(FACILITY_MODIFIER_CAPS.costDiscount * 100) +
      "% shoot cost, +" +
      Math.round(FACILITY_MODIFIER_CAPS.intlBoost * 100) +
      "% international BO).</p>" +
      '<div class="re-acquire-table">' +
      h.table("Asset class|Buy|Build|Lease/wk|Quantity &amp; actions", catalogRows) +
      "</div>";
  } else if (activeSub === "leasing") {
    const leaseRows = re.activeRivalLeases.map((l) => {
      const buyout = earlyTerminationFee(l);
      return [
        h.esc(l.tenant),
        l.slots +
          " " +
          (l.slotType === "post" ? "post" : "filming") +
          " slot" +
          (l.slots === 1 ? "" : "s"),
        h.money(l.weeklyRent) + "/wk",
        l.weeksRemaining +
          " wk" +
          (l.weeksRemaining === 1 ? "" : "s") +
          " left (exp. W" +
          l.expiryWeek +
          ")",
        h.btn("Buy out · " + h.money(buyout), "terminateRivalLease", l.id),
      ];
    });
    body =
      "<h4>Excess capacity &amp; rival leasing</h4>" +
      '<div class="re-lease-toggle">' +
      h.btn(
        re.leaseExcessEnabled
          ? "Pause rival capacity leasing"
          : "Lease excess capacity to rivals",
        "toggleLeaseExcess",
        re.leaseExcessEnabled ? "0" : "1",
        re.leaseExcessEnabled ? "" : "gold",
      ) +
      '<p class="re-hint">Rival demand: <strong>' +
      h.esc(d.marketLabel) +
      "</strong> (" +
      d.rivalFilmingCount +
      " filming, " +
      d.rivalPostCount +
      " in post) · Open owned slots: " +
      excess.excessFilming +
      " filming / " +
      excess.excessPost +
      " post · Occupancy: " +
      excess.occupancyPct +
      "%.</p></div>" +
      (leaseRows.length
        ? h.table("Tenant|Reserved|Rent|Term|Early exit", leaseRows)
        : '<p class="re-hint">No active rival leases. When leasing is on, rivals with productions can sign 4–12 week contracts that reserve your capacity until expiry or buyout. Quiet rival demand leaves excess space vacant.</p>');
  } else {
    const crewRows = [
      [
        "In-house production crews",
        fac.crews + " / " + crewCap + " (scales with filming lots)",
        inHouseFilmingCapacity(s) + " in-house · " + contractedCrewSlots(s) + " contracted",
        crewCost != null
          ? h.form(
              "upgradeFacility",
              '<input type="hidden" name="kind" value="crews">',
              "Hire crew · " + h.money(crewCost),
            )
          : "At facility cap (" + crewCap + ") — add filming lots to expand",
      ],
    ];
    body =
      "<h4>Production crews &amp; slot coverage</h4>" +
      h.table("Staffing|Active / cap|Slot coverage|Action", crewRows) +
      '<div class="re-guidance">' +
      "<p>Day-one indie studios with no owned lots can still shoot one film at a time on rented locations and contracted crews (" +
      h.money(RENTAL_FEES.stage + RENTAL_FEES.crew) +
      "/shoot) and finish via outside post houses (" +
      h.money(RENTAL_FEES.post) +
      "/title).</p>" +
      "<p>Once you own or lease physical filming lots, shoots covered by in-house crews pay $0 crew rental. Extra simultaneous shoots hire contracted crews (" +
      h.money(RENTAL_FEES.crew) +
      "/shoot). Crew capacity scales with filming facilities (" +
      totalFilm +
      " filming / " +
      totalPost +
      " post slots) with no hard 10-crew ceiling.</p>" +
      "<p>" +
      h.esc(era.eraLabel) +
      " · average ticket $" +
      era.ticketPrice.toFixed(2) +
      ".</p></div>";
  }

  return h.panel(
    "Studio Infrastructure & Real Estate",
    '<div class="re-panel">' + kpiStrip + tabBar + '<div class="re-tab-body">' + body + "</div></div>",
  );
}

export function novuxPanel(s, h) {
  const n = initNovux(s);
  const unlockedCount = NOVUX_TECHS.filter((t) => n.techs[t.id]?.unlocked).length;
  const researchingCount = NOVUX_TECHS.filter((t) => n.techs[t.id]?.researching).length;

  const techRows = NOVUX_TECHS.map((t) => {
    const st = n.techs[t.id];
    let status = "Locked";
    let action = h.btn("Research (" + h.money(t.cost) + ")", "startNovuxResearch", t.id, "gold");
    if (st.researching) {
      status = "Researching (" + st.weeksLeft + "/" + st.totalWeeks + " wks)";
      action = "In progress";
    } else if (st.unlocked) {
      if (t.id === "novux_sphere" && st.level < 2) {
        status = "Owned Day 1 (Gen 1)";
        action = h.btn("Next-Gen R&D (" + h.money(t.cost) + ")", "startNovuxResearch", t.id);
      } else {
        status = t.id === "novux_sphere" ? "Unlocked (Next-Gen)" : "Unlocked";
        action = "Active";
      }
    }
    return [
      "<strong>" + h.esc(t.name) + "</strong>",
      h.money(t.cost),
      t.duration + " wks",
      status,
      h.esc(t.capability),
      action,
    ];
  });

  const licensableTechs = NOVUX_TECHS.filter((t) => canLicenseTechToRivals(s, t.id));
  const companyOpts = (s.companies || []).map((c, i) => [String(i), c.label]);

  const licenseForm = licensableTechs.length
    ? h.form(
        "licenseNovuxToRival",
        h.select(
          "Technology / Format",
          "techId",
          licensableTechs.map((t) => [t.id, t.name + (t.isFormat ? " (Format + PLF Royalty)" : "")]),
        ) +
          h.select("Partner Studio", "companyIndex", companyOpts) +
          h.field("Partner Film / Slate Title", "filmTitle", "Avengers: Secret Wars", undefined, undefined, "text"),
        "Execute rival licensing deal",
      )
    : "<p>Prove Novux Sphere on at least 1 released film (or unlock NovuxVision / Novux VR / other Novux tech) to execute external rival licensing deals.</p>";

  return (
    h.panel(
      "Novux Technology Portfolio",
      h.stats([
        ["Unlocked Technologies", unlockedCount + " / 17"],
        ["Active R&D Tracks", researchingCount],
        ["Novux Sphere Proven Films", n.sphereProvenFilms],
        ["Novux Sphere Credibility", n.sphereCredibility + "/100"],
        ["External Licensing Deals", n.licenses.length],
        ["Total Licensing Revenue", h.money(n.totalLicensingRevenue)],
      ]) +
        h.table("Technology|R&D Cost|Duration|Status|Capability|Action", techRows),
    ) +
    h.panel(
      "External Technology & Format Licensing (Rival Studios)",
      "<p>License unlocked Novux technologies and premium formats (such as NovuxVision &amp; Novux VR) to competing studios for high-margin fees and PLF royalties without financing their productions.</p>" +
        licenseForm +
        (n.licenses.length
          ? h.table(
              "Week|Technology|Partner Studio|Project|Upfront|Royalty|Total Fee",
              [...n.licenses]
                .reverse()
                .slice(0, 20)
                .map((d) => [
                  date(s, d.week),
                  h.esc(d.techName),
                  h.esc(d.partnerName),
                  h.esc(d.filmTitle),
                  h.money(d.upfrontFee),
                  h.money(d.royaltyFee),
                  h.money(d.totalFee),
                ]),
            )
          : ""),
    )
  );
}

export function multiFormatSelectorHtml(s, f) {
  if (f?.original) return "";
  const thirdParty = THIRD_PARTY_FORMATS.map((fmt) => {
    const avail = formatAvailability(s, fmt);
    if (!avail.available) {
      return (
        '<label style="display:inline-flex;align-items:center;gap:6px;margin-right:12px;opacity:.65"><input type="checkbox" disabled> ' +
        fmt +
        " · from " +
        FORMAT_CATALOG[fmt].fromYear +
        "</label>"
      );
    }
    return (
      '<label style="display:inline-flex;align-items:center;gap:6px;margin-right:12px"><input type="checkbox" name="' +
      FORMAT_FIELD_NAMES[fmt] +
      '" value="1"> ' +
      fmt +
      "</label>"
    );
  }).join("");
  const novuxBoxes = NOVUX_FORMATS.map((fmt) => {
    const avail = formatAvailability(s, fmt);
    if (!avail.available) {
      return (
        '<label style="display:inline-flex;align-items:center;gap:6px;margin-right:12px;opacity:.65"><input type="checkbox" disabled> ' +
        fmt +
        " · unlock in Research &amp; Development</label>"
      );
    }
    return (
      '<label style="display:inline-flex;align-items:center;gap:6px;margin-right:12px"><input type="checkbox" name="' +
      FORMAT_FIELD_NAMES[fmt] +
      '" value="1"> ' +
      fmt +
      "</label>"
    );
  }).join("");
  return (
    '<div style="margin:8px 0"><strong>Premium formats</strong><br>' +
    "<small>IMAX, Dolby Cinema, 3D, and 4DX are available without Novux R&amp;D. NovuxVision, Novux VR, and Novux Immersion unlock in Research &amp; Development and keep more of the premium ticket.</small><br>" +
    "<div style=\"margin-top:6px\"><strong>Theater formats</strong><br>" +
    thirdParty +
    "</div>" +
    "<div style=\"margin-top:6px\"><strong>Novux formats</strong><br>" +
    novuxBoxes +
    "</div></div>"
  );
}

const rrStart = (r) => r.startWeek ?? r.week ?? 0;
const rrStatus = (r) => (r.status === "active" || r.active ? "In theaters" : "Completed");

// Lineage: original theatrical run vs every re-release run, plus the live re-release banner.
export function reReleaseRunPanel(s, f, h) {
  if (!f || f.company != null || f.writtenOff) return "";
  const runs = Array.isArray(f.reReleases) ? f.reReleases : [];
  const activeIdx = f.activeReRelease != null && runs[f.activeReRelease] ? f.activeReRelease : -1;
  if (!runs.length && activeIdx < 0) return "";
  const lifetime = (f.dom || 0) + (f.int || 0);
  const rrDom = runs.reduce((n, r) => n + (r.dom || 0), 0);
  const rrInt = runs.reduce((n, r) => n + (r.int || 0), 0);
  const orig = f.originalRun || {
    actualRelease: f.actualRelease ?? f.release,
    release: f.release,
    opening: f.weekly?.[0]?.total || 0,
    weeks: (f.weekly || []).length,
    dom: Math.max(0, (f.dom || 0) - rrDom),
    int: Math.max(0, (f.int || 0) - rrInt),
  };
  const origGross = orig.gross ?? (orig.dom || 0) + (orig.int || 0);
  const origDate = date(s, orig.actualRelease ?? orig.release ?? 0);

  let banner = "";
  if (activeIdx >= 0) {
    const rr = runs[activeIdx];
    banner =
      "<p><b>" +
      h.esc(reReleaseLabel(f, rr, activeIdx)) +
      " · Week " +
      (rr.weekly?.length || 1) +
      (rr.plannedWeeks ? " of ~" + rr.plannedWeeks : "") +
      "</b> · In theaters</p>" +
      h.stats([
        ["Original release", origDate],
        ["Original WW gross", h.money(origGross)],
        ["Re-release run gross", h.money(rr.total || 0)],
        ["Re-release opening", h.money(rr.opening || 0)],
        ["Lifetime WW gross", h.money(lifetime)],
      ]);
  }

  const rows = [
    [
      "Original run",
      origDate,
      (orig.weeks || 0) + " wk",
      h.money(orig.opening || 0),
      h.money(origGross),
      "—",
      "Completed",
    ],
    ...runs.map((r, i) => {
      const start = rrStart(r);
      const legacy = !Array.isArray(r.weekly);
      const end = r.endWeek ?? (legacy ? start : null);
      const weeks = r.weeks ?? (legacy ? 1 : r.weekly.length);
      return [
        h.esc(reReleaseLabel(f, r, i)),
        date(s, start) + (end != null && end !== start ? " – " + date(s, end) : ""),
        weeks + " wk" + (legacy ? " (legacy)" : ""),
        h.money(r.opening ?? r.total ?? 0),
        h.money(r.total || 0),
        h.money(r.rental || 0),
        rrStatus(r),
      ];
    }),
    ["<b>Lifetime total</b>", "", "", "", "<b>" + h.money(lifetime) + "</b>", "", ""],
  ];
  return h.panel(
    "Release lineage · original run & re-releases",
    banner + h.table("Run|Dates|Duration|Opening|WW Gross|Net Rental|Status", rows),
  );
}

export function reReleasePanel(s, f, h) {
  if (!f || f.stage !== "Library" || f.writtenOff || f.company != null) return "";
  const availableEditions = RERELEASE_EDITIONS.filter(
    (e) => !e.requiresTech || isTechUnlocked(s, e.requiresTech),
  );
  const sampleQuote = quoteReRelease(s, f, { edition: "Standard", marketing: 400 });
  const hasRestore = isTechUnlocked(s, "novux_restore");

  const historyHtml =
    Array.isArray(f.reReleases) && f.reReleases.length
      ? h.table(
          "Date|Edition|Formats|Weeks|Marketing|Re-Release Gross|Net Rental",
          f.reReleases.map((r) => [
            date(s, r.startWeek ?? r.week),
            h.esc(r.edition),
            h.esc(r.edition),
            r.formats?.length ? h.esc(r.formats.join(", ")) : "Standard",
            h.money(r.marketing),
            h.money(r.total),
            h.money(r.rental),
          ]),
        )
      : "";

  return h.panel(
    "Theatrical Re-Release" + (hasRestore ? " · Novux Restore Active (+25% BO, -40% Remaster Cost)" : ""),
    "<p>Bring " +
      h.esc(f.title) +
      " back to theaters as an Anniversary, Director's Cut, or NovuxVision/VR event for a multi-week theatrical run on the weekly box office charts. Re-releases add to cumulative worldwide box office, attribute to current-year market share, and refresh franchise momentum.</p>" +
      "<p>Standard baseline projection: ~" +
      h.money(sampleQuote.projectedTotal) +
      " WW gross (mastering " +
      h.money(sampleQuote.masteringCost) +
      ").</p>" +
      h.form(
        "reReleaseFilm",
        '<input type="hidden" name="id" value="' +
          f.id +
          '">' +
          h.select(
            "Edition",
            "edition",
            availableEditions.map((e) => [e.id, e.label]),
          ) +
          h.field("Re-Release Marketing ($K)", "marketing", 400, 0) +
          multiFormatSelectorHtml(s, f),
        "Launch Theatrical Re-Release",
      ) +
      historyHtml,
  );
}
