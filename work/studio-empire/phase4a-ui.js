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
import { personalLedgerPanel, personalLedgerViewFromState } from "./personal-ledger-ui.js";
import { personalKpiMoney } from "./personal-wealth.js";
import { retrospectivePanel } from "./retrospective-ui.js";
import {
  careerInnerTabBar,
  resolveCareerInnerTab,
  splitTopLevelSections,
} from "./personal-career-tabs.js";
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
  MARKET_REAL_ESTATE_TYPES,
  MAX_ASSET_TIER,
  FACILITY_MODIFIER_CAPS,
  REAL_ESTATE_QTY_PRESETS,
  REAL_ESTATE_QTY_MAX,
  normalizeRealEstateQty,
  initRealEstate,
  assetBookValue,
  assetAppreciationPct,
  realEstateAppreciationPct,
  assetFilmingSlots,
  assetPostSlots,
  assetWeeklyUpkeep,
  earlyTerminationFee,
  realEstateBookValue,
  realEstateWeeklyUpkeep,
  contractedWeeklyLeaseIncome,
  moonshotLeaseOccupancyPct,
} from "./realestate.js";
import {
  boostedExhibitorLicenseIncome,
  boostedTechLicenseIncome,
  discountedFacilityUpkeep,
  researchSpeedMultiplier,
} from "./operating-division-benefits.js";
import {
  realEstateBonuses,
  computeExcessCapacity,
  reservedRivalFilmingSlots,
  reservedRivalPostSlots,
  hasGenericRealEstateNames,
  organizePortfolioAssets,
  portfolioUpgradeQuote,
  normalizePortfolioFilters,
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
  isFilmLicenseTech,
  partnerStudioFilms,
  quoteFilmLicense,
  quoteEnterpriseLicense,
  quoteExhibitorLicense,
  exhibitorScreenLimits,
  activeEnterpriseContracts,
  enterpriseAnnualRunRate,
  activeExhibitorContracts,
  exhibitorAnnualRunRate,
  studioAutoLicensingEnabled,
  ENTERPRISE_TERM_YEARS,
  canLicenseTechToExhibitors,
  STUDIO_LICENSE_TECHS,
  NOVUX_TECH_MAP,
  isStudioLicensableTech,
} from "./novux.js";
import {
  MOONSHOTS,
  MOONSHOT_MAP,
  initMoonshots,
  moonshotCatalogRows,
  trancheAmount,
  moonshotBuildQuote,
  moonshotLeasedShare,
  MOONSHOT_LEASE_CAP,
  isMoonshotUnlocked,
  moonshotProvenCount,
  moonshotCompletedCount,
  moonshotCatalogSize,
  moonshotFacilitySpec,
} from "./moonshots.js";
import { availableExhibitors } from "./distribution.js";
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


export const WEALTH_SUB_TABS = [
  ["summary", "Summary"],
  ["compensation", "Compensation"],
  ["credit", "Credit & Loans"],
  ["ledger", "Personal Ledger"],
  ["credited", "Credited Work"],
];

function creditedWorkHtml(cs, h) {
  const { esc, money, table } = h;
  if (!cs.credits.length) {
    return "<p>No credited projects have paid you yet. Set your creative fees under Founder → Compensation & Talents.</p>";
  }
  return cs.credits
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
    .join("");
}

export function creditedWorkPanel(s, h) {
  const cs = compensationSummary(s);
  return h.panel("Credited Films &amp; Series", creditedWorkHtml(cs, h));
}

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
    money(y.shareSale),
    money(y.totalCashReceived),
  ]);
  return h.panel(
    "Compensation",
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
      '<div class="wealth-year-scroll">' +
      table("Year|Salary|Bonus|Creative|Backend|Comp|Div|Sales|Cash", yearRows) +
      "</div>",
  );
}

function wealthSubTabBar(uiState) {
  const active = WEALTH_SUB_TABS.some(([id]) => id === uiState.wealthSubTab) ? uiState.wealthSubTab : "summary";
  return (
    '<div class="sub-tabs wealth-sub-tabs" role="tablist" aria-label="Wealth and compensation views">' +
    WEALTH_SUB_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (active === id) +
        '" class="' +
        (active === id ? "selected" : "") +
        '" data-action="wealthSubTab" data-id="' +
        id +
        '">' +
        label +
        "</button>",
    ).join("") +
    "</div>"
  );
}

function realizedShareProceedsOf(s) {
  const shareSales = (s.ownership?.secondarySales || s.ownership?.history || []).filter((e) => /secondary|sale|buyback/i.test(e.type || "secondary-sale"));
  return shareSales.reduce((n, e) => n + (e.founderProceeds || 0), 0);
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
  const maxVal = Math.max(100, ...ordered.map((y) => Math.max(y.totalCompensation, y.totalCashReceived, y.shareSale || 0)));
  const barGap = plotW / Math.max(1, ordered.length);
  const barW = Math.max(14, Math.min(42, barGap * 0.56));

  const bars = ordered
    .map((y, i) => {
      const cx = padL + barGap * i + barGap / 2;
      const compH = Math.round((y.totalCompensation / maxVal) * plotH);
      const divH = Math.round(((y.dividend || 0) / maxVal) * plotH);
      const saleH = Math.round(((y.shareSale || 0) / maxVal) * plotH);
      const compY = padT + plotH - compH;
      const divY = Math.max(padT, compY - divH);
      const saleY = Math.max(padT, divY - saleH);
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
        (saleH > 0
          ? '<rect x="' +
            (cx - barW / 2).toFixed(1) +
            '" y="' +
            saleY.toFixed(1) +
            '" width="' +
            barW.toFixed(1) +
            '" height="' +
            saleH.toFixed(1) +
            '" rx="3" fill="#34d399" opacity="0.85"><title>FY ' +
            y.year +
            " Share-sale proceeds: " +
            money(y.shareSale) +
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
    'px;height:auto;background:#0f172a;border:1px solid #1e293b;border-radius:8px" role="img" aria-label="Annual personal compensation, dividends, and share-sale proceeds chart">' +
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
    '<p class="panel-hint" style="margin-top:4px"><span style="color:#d4af37">■</span> Earned Compensation (Salary, Bonus, Creative Pay) · <span style="color:#38bdf8">■</span> Shareholder Dividends · <span style="color:#34d399">■</span> Share-sale proceeds</p>' +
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
    '<div class="sub-tabs career-top-tabs" role="tablist" aria-label="Personal Career views">' +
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

    const inner = resolveCareerInnerTab("overview", uiState);
    const snapshotPanel = h.panel(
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
    );
    const commitmentsPanel = h.panel("Active Project Commitments (" + stats.activeCommitments.length + ")", activeRows);
    const timelinePanel = h.panel("Dynamic Career Timeline (" + stats.timeline.length + " events)", timelineRows);
    const body = inner === "commitments" ? commitmentsPanel : inner === "timeline" ? timelinePanel : snapshotPanel;
    return headerPanel + careerInnerTabBar("overview", inner) + body;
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
            ? '<div class="career-filmography-table">' +
              h.table(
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
              ) +
              "</div>"
            : "<p>No credited productions match your current filters.</p>"),
      )
    );
  }

  if (activeSub === "wealth") {
    const wealthTab = WEALTH_SUB_TABS.some(([id]) => id === uiState.wealthSubTab) ? uiState.wealthSubTab : "summary";
    const realizedShareProceeds = realizedShareProceedsOf(s);
    let wealthBody = "";
    if (wealthTab === "compensation") {
      wealthBody = compensationTrackerPanel(s, h);
    } else if (wealthTab === "credit") {
      wealthBody = h.panel("Personal Credit &amp; Loans", personalCreditPanel(s, uiState));
    } else if (wealthTab === "ledger") {
      wealthBody = personalLedgerPanel(s, personalLedgerViewFromState(uiState), h);
    } else if (wealthTab === "credited") {
      wealthBody = creditedWorkPanel(s, h);
    } else {
      wealthBody =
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
        h.panel(
          "Ownership &amp; Personal Wealth",
          '<p class="panel-hint">Dividends and share-sale proceeds are cash you received as a shareholder, not pay for work. Equity value is unrealized paper value and is not cash.</p>' +
            h.stats([
              ["Shareholder Dividends (Lifetime)", h.money(cs.lifetime.dividend)],
              ["Realized Share-Sale Proceeds", h.money(cs.lifetime.shareSale || realizedShareProceeds)],
              ["Total Cash Received (Lifetime)", h.money(cs.lifetime.totalCashReceived)],
              ["Company Valuation (Market)", h.money(cs.valuation)],
              ["Equity Value · " + cs.founderPct + "% stake (Unrealized)", h.money(cs.equityValue)],
            ]),
        );
    }
    return headerPanel + wealthSubTabBar(uiState) + wealthBody;
  }

  if (activeSub === "lifestyle") {
    const inner = resolveCareerInnerTab("lifestyle", uiState);
    const sections = splitTopLevelSections(personalLifestylePanel(s, h, uiState));
    const byTab = {
      snapshot: sections[0] || "",
      lifestyle: sections[1] || "",
      spending: sections[2] || "",
      owned: sections[3] || "",
      history: sections[4] || "",
    };
    return headerPanel + careerInnerTabBar("lifestyle", inner) + (byTab[inner] || sections.join(""));
  }

  if (activeSub === "personal-life") {
    return headerPanel + personalLifeJournalPanel(s, h, uiState || {});
  }

  if (activeSub === "retrospective") {
    return headerPanel + retrospectivePanel(s, { ...uiState, careerInnerTabs: uiState.careerInnerTabs || {} }, h);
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

    const honorsPanel = h.panel(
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
    );
    const awardsPanel = h.panel(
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
    );
    const inner = resolveCareerInnerTab("awards", uiState);
    return headerPanel + careerInnerTabBar("awards", inner) + (inner === "awards" ? awardsPanel : honorsPanel);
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
          ? '<div class="career-rankings-table">' +
            h.table(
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
            ) +
            "</div>"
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

function realEstateQtyControls(type, spec, h, qtyByType = {}, s = null) {
  if (spec.moonshot) {
    const quote = s ? moonshotBuildQuote(s, type) : { cost: spec.buildCost, weeks: spec.buildWeeks, repeat: false };
    return (
      '<div class="re-qty-ctrl re-moonshot-build" data-re-type="' +
      type +
      '">' +
      (quote.repeat ? '<div class="re-qty-totals"><span>Repeat build</span></div>' : "") +
      '<div class="re-acquire-actions re-moonshot-actions">' +
      h.btn("Build", "constructRealEstate", type + "|1", "gold") +
      "</div></div>"
    );
  }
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

function realEstateAvailableCash(s) {
  const reserved = (s.films || []).reduce((n, f) => n + (f.remaining || 0), 0);
  return (s.cash || 0) - reserved;
}

function portfolioToolbarButton(label, action, id, cls, disabled) {
  return (
    '<button type="button" class="' +
    cls +
    '" data-action="' +
    action +
    '" data-id="' +
    id +
    '"' +
    (disabled ? " disabled" : "") +
    ">" +
    label +
    "</button>"
  );
}

function portfolioFilterSelect(name, value, options) {
  return (
    '<label class="re-tool-field"><select name="' +
    name +
    '" aria-label="' +
    name +
    '">' +
    options
      .map(
        ([id, label]) =>
          '<option value="' +
          id +
          '"' +
          (id === value ? " selected" : "") +
          ">" +
          label +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}

function portfolioToolbar(s, uiState, h, filters) {
  const re = initRealEstate(s);
  const cash = realEstateAvailableCash(s);
  const unlimited = Boolean(s.rules?.unlimited);
  const stepQuote = portfolioUpgradeQuote(s, "step");
  const maxQuote = portfolioUpgradeQuote(s, "max");
  const stepAffordable = unlimited || stepQuote.cost <= cash;
  const maxAffordable = unlimited || maxQuote.cost <= cash;
  const stepDisabled = stepQuote.count === 0 || !stepAffordable;
  const maxDisabled = maxQuote.count === 0 || !maxAffordable;
  const stepLabel =
    stepQuote.count === 0
      ? "Upgrade all +1 · none ready"
      : !stepAffordable
        ? "Upgrade all +1 · need " + h.money(stepQuote.cost)
        : "Upgrade all +1 · " + stepQuote.count + " · " + h.money(stepQuote.cost);
  const maxLabel =
    maxQuote.count === 0
      ? "Max out all T5 · none ready"
      : !maxAffordable
        ? "Max out all T5 · need " + h.money(maxQuote.cost)
        : "Max out all T5 · " + maxQuote.count + " · " + h.money(maxQuote.cost);
  const typeOptions = [
    ["all", "All Types"],
    ["filming", "Filming"],
    ["post", "Post"],
    ["virtual", "Virtual"],
    ["international", "International"],
    ...Object.keys(REAL_ESTATE_CATALOG).map((type) => [type, REAL_ESTATE_CATALOG[type].name]),
  ];
  return (
    '<div class="re-portfolio-toolbar">' +
    '<div class="re-toolbar-row">' +
    '<label class="re-tool-field re-tool-search"><input type="search" name="realEstatePortfolioQuery" value="' +
    h.esc(filters.query) +
    '" placeholder="Search facilities" aria-label="Search facilities"></label>' +
    portfolioFilterSelect("realEstateOwnership", filters.ownership, [
      ["all", "All"],
      ["owned", "Owned"],
      ["leased", "Leased"],
    ]) +
    portfolioFilterSelect("realEstateCategory", filters.category, typeOptions) +
    portfolioFilterSelect("realEstateStatus", filters.status, [
      ["all", "All Status"],
      ["ready", "Ready"],
      ["constructing", "Constructing"],
      ["upgradable", "Upgradable"],
      ["max", "Max Tier"],
    ]) +
    portfolioFilterSelect("realEstateSort", filters.sort, [
      ["default", "Default"],
      ["name", "Name (A–Z)"],
      ["tier", "Tier (High → Low)"],
      ["book", "Book Value (High → Low)"],
      ["upkeep", "Upkeep (High → Low)"],
      ["slots", "Slots (High → Low)"],
      ["type", "Type"],
    ]) +
    '<div class="re-view-toggle" role="group" aria-label="Portfolio view">' +
    portfolioToolbarButton("List", "setRealEstateView", "list", filters.view === "list" ? "selected" : "", false) +
    portfolioToolbarButton(
      "Group by Type",
      "setRealEstateView",
      "group",
      filters.view === "group" ? "selected" : "",
      false,
    ) +
    "</div></div>" +
    '<div class="re-toolbar-row re-toolbar-actions">' +
    portfolioToolbarButton(stepLabel, "upgradeAllRealEstate", "step", "gold", stepDisabled) +
    portfolioToolbarButton(maxLabel, "upgradeAllRealEstate", "max", "", maxDisabled) +
    portfolioToolbarButton(
      re.autoUpgradeEnabled ? "Auto-upgrade: On" : "Auto-upgrade: Off",
      "toggleAutoUpgradeRealEstate",
      re.autoUpgradeEnabled ? "0" : "1",
      re.autoUpgradeEnabled ? "selected" : "",
      false,
    ) +
    (hasGenericRealEstateNames(s)
      ? portfolioToolbarButton("Rebrand generic names", "rebrandGenericRealEstate", "", "", false)
      : "") +
    "</div></div>"
  );
}

function portfolioNameCell(a, h, renameId) {
  const spec = REAL_ESTATE_CATALOG[a.type];
  const ownClass = a.ownership === "Owned" ? "re-own-owned" : "re-own-leased";
  const renaming = String(renameId) === String(a.id);
  const nameBlock = renaming
    ? '<form class="re-rename-form" data-action="renameRealEstate" data-id="' +
      a.id +
      '"><input name="name" maxlength="48" value="' +
      h.esc(a.name) +
      '" aria-label="Facility name"><button class="gold" type="submit">Save</button>' +
      h.btn("Cancel", "cancelRenameRealEstate", a.id, "re-cancel-rename") +
      "</form>"
    : "<strong>" +
      h.esc(a.name) +
      "</strong>" +
      '<div class="re-type-row"><span class="re-type-meta">' +
      h.esc(spec?.name || a.type) +
      '</span><span class="re-own-pill ' +
      ownClass +
      '">' +
      h.esc(a.ownership) +
      "</span>" +
      h.btn("Rename", "promptRenameRealEstate", a.id, "re-rename-btn") +
      "</div>";
  return '<div class="re-prop-cell">' + nameBlock + "</div>";
}

function portfolioBookCell(a, h) {
  if (a.ownership !== "Owned") return "—";
  const val = assetBookValue(a);
  const pct = assetAppreciationPct(a);
  if (pct <= 0) return h.money(val);
  return (
    '<div class="re-book-cell">' +
    "<span>" +
    h.money(val) +
    "</span>" +
    '<small class="re-appreciate" title="Value gained while the studio has held this property">+' +
    pct +
    "%</small></div>"
  );
}

function portfolioAssetRow(s, a, h, pendingSellId, renameId) {
  const fSlots = assetFilmingSlots(a);
  const pSlots = assetPostSlots(a);
  const upk = discountedFacilityUpkeep(s, assetWeeklyUpkeep(a));
  return [
    portfolioNameCell(a, h, renameId),
    a.status === "Constructing" ? "Building (" + a.buildLeft + " wks)" : "Ready",
    "+" + fSlots + "f / +" + pSlots + "p",
    "T" + (a.tier || 1) + "/" + MAX_ASSET_TIER,
    portfolioBookCell(a, h),
    h.money(upk) + "/wk",
    portfolioAssetActions(a, h, pendingSellId),
  ];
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
  const renameId = uiState.realEstateRenameId ?? null;
  const qtyByType = uiState.realEstateQty || {};
  const portfolioFilters = normalizePortfolioFilters(uiState);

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
      [
        realEstateAppreciationPct(s) > 0
          ? "Book value · +" + realEstateAppreciationPct(s) + "%"
          : "Book value",
        h.money(bookVal),
      ],
      ["Weekly upkeep", h.money(totalInfraUpkeep)],
      ["Rival demand", d.marketLabel + " · " + d.demandIndex + "/100"],
      [
        "Lease revenue",
        h.money(contractedWeeklyLeaseIncome(s)) +
          "/wk · " +
          (moonshotLeaseOccupancyPct(s) != null && (re.moonshotLeases || []).some((l) => (l.weeksRemaining ?? 1) > 0)
            ? moonshotLeaseOccupancyPct(s) + "% moonshot"
            : excess.occupancyPct + "% occ"),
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
    const organized = organizePortfolioAssets(s, portfolioFilters);
    const cols = "Facility|Status|Slots|Tier|Book|Upkeep|Actions";
    let tableHtml = "";
    if (!re.assets.length) {
      tableHtml =
        "<p>No studio real estate yet. Open <strong>Acquire &amp; Build</strong> to buy, construct, or lease facilities.</p>";
    } else if (!organized.assets.length) {
      tableHtml = "<p>No facilities match these filters.</p>";
    } else if (portfolioFilters.view === "group") {
      tableHtml = organized.groups
        .map((group) => {
          const rows = group.assets.map((a) => portfolioAssetRow(s, a, h, pendingSellId, renameId));
          return (
            '<div class="re-group">' +
            '<div class="re-group-head"><strong>' +
            h.esc(group.name) +
            "</strong><span>" +
            group.count +
            " facilit" +
            (group.count === 1 ? "y" : "ies") +
            " · +" +
            group.filmingSlots +
            "f / +" +
            group.postSlots +
            "p · " +
            h.money(group.bookValue) +
            " book · " +
            h.money(discountedFacilityUpkeep(s, group.weeklyUpkeep)) +
            "/wk</span></div>" +
            '<div class="re-portfolio-table">' +
            h.table(cols, rows) +
            "</div></div>"
          );
        })
        .join("");
    } else {
      const ownedRows = organized.assets.map((a) => portfolioAssetRow(s, a, h, pendingSellId, renameId));
      tableHtml =
        '<div class="re-portfolio-table">' + h.table(cols, ownedRows) + "</div>";
    }
    body =
      "<h4>Owned &amp; leased facilities</h4>" +
      (re.assets.length ? portfolioToolbar(s, uiState, h, portfolioFilters) : "") +
      tableHtml;
  } else if (activeSub === "acquire") {
    const scopeLabel = (spec) => {
      if (spec.intlBoost > 0) return "Intl BO +" + Math.round(spec.intlBoost * 100) + "%";
      if (Array.isArray(spec.genres) && spec.genres.length) {
        return "+" + spec.qualityBonus + " craft (" + spec.genres.join(", ") + ")";
      }
      if (spec.category === "post") return "+" + spec.qualityBonus + " post craft";
      return "+" + spec.qualityBonus + " shoot craft";
    };
    const moonshotReady = MOONSHOTS.filter((m) => m.kind === "facility" && initMoonshots(s).projects[m.id]?.unlocked).map(
      (m) => m.facilityType,
    );
    const catalogTypes = [...MARKET_REAL_ESTATE_TYPES, ...moonshotReady];
    const catalogRows = catalogTypes.map((type) => {
      const spec = REAL_ESTATE_CATALOG[type];
      const quote = spec.moonshot ? moonshotBuildQuote(s, type) : null;
      return [
        '<div class="re-asset-cell"><strong>' +
          h.esc(spec.name) +
          '</strong><div class="re-cat-meta">+' +
          spec.filmingSlots +
          "f / +" +
          spec.postSlots +
          "p · " +
          h.esc(scopeLabel(spec)) +
          (spec.moonshot ? " · Build only · rival lease after it opens" : "") +
          "</div></div>",
        spec.moonshot ? "—" : h.money(spec.buyCost),
        '<div class="re-build-cell"><span>' +
          h.money(quote ? quote.cost : spec.buildCost) +
          "</span><span>" +
          spec.buildWeeks +
          "w</span></div>",
        spec.moonshot ? "—" : h.money(spec.leaseWeekly) + "/wk",
        realEstateQtyControls(type, spec, h, qtyByType, s),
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
        : '<p class="re-hint">No active rival leases. When leasing is on, rivals with productions can sign 4–12 week contracts that reserve your capacity until expiry or buyout. Quiet rival demand leaves excess space vacant.</p>') +
      moonshotLeaseSection(s, h);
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

function novuxLicenseScopeLabel(tech) {
  if (!tech?.licensable && !tech?.exhibitorLicensable) return "Internal only";
  if (tech.licenseScope === "exhibitor") return "Cinema chains";
  if (tech.licenseScope === "film" && tech.exhibitorLicensable) return "Film / format + theaters";
  if (tech.licenseScope === "enterprise" && tech.exhibitorLicensable) return "Studio-wide + theaters";
  if (tech.licenseScope === "film") return tech.isFormat ? "Film / format" : "Per film";
  return "Studio-wide";
}

function novuxTable(h, cols, rows, extraClass = "") {
  return '<div class="novux-table' + (extraClass ? " " + extraClass : "") + '">' + h.table(cols, rows) + "</div>";
}

function novuxTermRemaining(s, contract) {
  const left = Math.max(0, (contract.endWeek || 0) - (s.week || 0));
  const years = Math.floor(left / 52);
  const weeks = left % 52;
  if (years && weeks) return years + "y " + weeks + "w";
  if (years) return years + "y";
  return weeks + "w";
}

export function exhibitorLicenseQuoteHtml(s, h, { techId, exhibitorId, termYears, licensedScreens } = {}) {
  try {
    const limits = exhibitorScreenLimits(s, exhibitorId, techId);
    const raw = licensedScreens == null || licensedScreens === "" ? String(limits.prefillScreens) : String(licensedScreens).trim();
    const screens = Number(raw);
    if (!Number.isInteger(screens) || screens < limits.minScreens || screens > limits.maxScreens) {
      return (
        '<div class="novux-quote"><strong>Quote preview</strong><p>Enter a whole number of screens from ' +
        limits.minScreens.toLocaleString("en-US") +
        " to " +
        limits.maxScreens.toLocaleString("en-US") +
        ".</p></div>"
      );
    }
    const quote = quoteExhibitorLicense(s, {
      techId,
      exhibitorId,
      termYears,
      licensedScreens: screens,
    });
    return (
      '<div class="novux-quote"><strong>Quote preview</strong><p>' +
      h.esc(quote.partnerName) +
      " · Cinema Chain · " +
      quote.termYears +
      "-year theater license</p><p>Annual fee " +
      h.money(quote.annualFee) +
      " · " +
      h.money(quote.annualFeePerScreen) +
      " per screen · Upfront " +
      h.money(quote.upfrontFee) +
      " · Installed screens " +
      quote.licensedScreens.toLocaleString("en-US") +
      " of " +
      quote.chainScreens.toLocaleString("en-US") +
      "</p></div>"
    );
  } catch {
    return '<div class="novux-quote"><small>Choose a partner and technology to preview fees.</small></div>';
  }
}

function novuxCustomDealBuilder(s, h, ui, licensableTechs, exhibitorTechs, blockedMoonshots = [], blockedExhibitorMoonshots = []) {
  if (!licensableTechs.length && !exhibitorTechs.length && !blockedMoonshots.length && !blockedExhibitorMoonshots.length) {
    return "<p>Prove Novux Sphere on at least 1 released film, or unlock another Novux technology, before partners will sign licensing deals.</p>";
  }
  const exhibitorDealTechs = [
    ...exhibitorTechs,
    ...blockedExhibitorMoonshots.filter((t) => !exhibitorTechs.some((ready) => ready.id === t.id)),
  ];
  const partnerType =
    ui.novuxDealPartnerType === "exhibitor" && exhibitorDealTechs.length ? "exhibitor" : "studio";
  const companyOpts = (s.companies || []).map((c, i) => [String(i), c.label]);
  const chainOpts = availableExhibitors(s).map((c) => [c.id, c.name]);
  const dealTechs = [
    ...licensableTechs,
    ...blockedMoonshots.filter((t) => !licensableTechs.some((ready) => ready.id === t.id)),
  ];
  const studioTech = dealTechs.some((t) => t.id === ui.novuxDealTech) ? ui.novuxDealTech : dealTechs[0]?.id;
  const blockedSelected = blockedMoonshots.some((t) => t.id === studioTech);
  const exhibitorTech = exhibitorDealTechs.some((t) => t.id === ui.novuxDealExhibitorTech)
    ? ui.novuxDealExhibitorTech
    : exhibitorDealTechs[0]?.id;
  const blockedExhibitorSelected = blockedExhibitorMoonshots.some((t) => t.id === exhibitorTech);
  const defaultCompany = companyOpts.some(([id]) => id === String(ui.novuxDealCompany))
    ? String(ui.novuxDealCompany)
    : companyOpts[0]?.[0] || "0";
  const defaultChain = chainOpts.some(([id]) => id === String(ui.novuxDealExhibitor))
    ? String(ui.novuxDealExhibitor)
    : chainOpts[0]?.[0] || "";
  const filmTech = partnerType === "studio" && isFilmLicenseTech(studioTech);
  const films = partnerStudioFilms(s, defaultCompany);
  const filmOpts = [
    ...films.map((f) => {
      const when = (f.release || 0) >= (s.week || 0) ? "upcoming" : "released";
      return [String(f.id), f.title + " · " + when];
    }),
    ["slate", "Studio slate (multiple films)"],
    ["custom", "Custom title"],
  ];
  const defaultFilm = filmOpts.some(([id]) => id === String(ui.novuxDealFilm))
    ? String(ui.novuxDealFilm)
    : filmOpts[0]?.[0] || "slate";
  const defaultYears = ENTERPRISE_TERM_YEARS.includes(+ui.novuxDealYears) ? String(ui.novuxDealYears) : "3";
  const partnerTypeField = h.select(
    "Partner Type",
    "partnerType",
    [
      ...(dealTechs.length ? [["studio", "Studio"]] : []),
      ...(exhibitorDealTechs.length ? [["exhibitor", "Cinema Chain / Exhibitor"]] : []),
    ],
    partnerType,
  );

  let quoteHtml = "";
  let fields = partnerTypeField;
  try {
    if (partnerType === "exhibitor" && blockedExhibitorSelected) {
      const blocked = blockedExhibitorMoonshots.find((t) => t.id === exhibitorTech);
      quoteHtml =
        '<div class="novux-quote"><strong>Not ready to license</strong><p>Use ' +
        h.esc(blocked?.name || "this moonshot") +
        " on at least one of your own films before cinema chains will license it.</p></div>";
      fields += h.select(
        "Technology",
        "techId",
        exhibitorDealTechs.map((t) => [
          t.id,
          t.name + (blockedExhibitorMoonshots.some((b) => b.id === t.id) ? " · use on one of your films first" : ""),
        ]),
        exhibitorTech,
      );
    } else if (partnerType === "exhibitor") {
      const limits = exhibitorScreenLimits(s, defaultChain, exhibitorTech);
      const storedScreens = ui.novuxDealScreens;
      const screenValue =
        storedScreens != null && storedScreens !== "" ? String(storedScreens) : String(limits.prefillScreens);
      quoteHtml = exhibitorLicenseQuoteHtml(s, h, {
        techId: exhibitorTech,
        exhibitorId: defaultChain,
        termYears: defaultYears,
        licensedScreens: screenValue,
      });
      fields +=
        h.select(
          "Technology",
          "techId",
          exhibitorDealTechs.map((t) => [t.id, t.name]),
          exhibitorTech,
        ) +
        h.select("Cinema Chain", "exhibitorId", chainOpts, defaultChain) +
        h.select(
          "Contract Term",
          "termYears",
          ENTERPRISE_TERM_YEARS.map((y) => [String(y), y + (y === 1 ? " year" : " years")]),
          defaultYears,
        ) +
        "<div class=\"novux-screens-field\">" +
        h.field("Screens", "licensedScreens", screenValue, limits.minScreens, limits.maxScreens, 1) +
        "<small class=\"novux-screen-range\">Allowed range: " +
        limits.minScreens.toLocaleString("en-US") +
        "–" +
        limits.maxScreens.toLocaleString("en-US") +
        " screens</small></div>";
    } else if (blockedSelected) {
      const blocked = blockedMoonshots.find((t) => t.id === studioTech);
      quoteHtml =
        '<div class="novux-quote"><strong>Not ready to license</strong><p>Use ' +
        h.esc(blocked?.name || "this moonshot") +
        " on at least one of your own films before rival studios will license it.</p></div>";
      fields += h.select(
        "Technology / Format",
        "techId",
        dealTechs.map((t) => [
          t.id,
          t.name +
            (blockedMoonshots.some((b) => b.id === t.id)
              ? " · use on one of your films first"
              : isFilmLicenseTech(t.id)
                ? t.isFormat
                  ? " · Film / format"
                  : " · Per film"
                : " · Studio-wide"),
        ]),
        studioTech,
      );
    } else if (filmTech) {
      const quote = quoteFilmLicense(s, {
        techId: studioTech,
        companyIndex: defaultCompany,
        filmId: defaultFilm,
        filmTitle: defaultFilm === "custom" ? ui.novuxDealCustomTitle || "" : "",
        slate: defaultFilm === "slate",
      });
      quoteHtml =
        '<div class="novux-quote"><strong>Quote preview</strong><p>' +
        h.esc(quote.partnerName) +
        " · Studio · " +
        h.esc(quote.filmTitle) +
        " · projected worldwide " +
        h.money(quote.expectedGross) +
        "</p><p>Upfront " +
        h.money(quote.upfrontFee) +
        " · PLF royalty " +
        h.money(quote.royaltyFee) +
        " · Total " +
        h.money(quote.totalFee) +
        "</p></div>";
      fields +=
        h.select(
          "Technology / Format",
          "techId",
          dealTechs.map((t) => [
            t.id,
            t.name +
              (blockedMoonshots.some((b) => b.id === t.id)
                ? " · use on one of your films first"
                : isFilmLicenseTech(t.id)
                  ? t.isFormat
                    ? " · Film / format"
                    : " · Per film"
                  : " · Studio-wide"),
          ]),
          studioTech,
        ) +
        h.select("Partner Studio", "companyIndex", companyOpts, defaultCompany) +
        h.select("Partner Film", "filmId", filmOpts, defaultFilm) +
        (defaultFilm === "custom"
          ? '<label>Custom film title<input name="customTitle" value="' +
            h.esc(ui.novuxDealCustomTitle || "") +
            '" maxlength="150" placeholder="Film title"></label>'
          : "");
    } else {
      const quote = quoteEnterpriseLicense(s, {
        techId: studioTech,
        companyIndex: defaultCompany,
        termYears: defaultYears,
      });
      quoteHtml =
        '<div class="novux-quote"><strong>Quote preview</strong><p>' +
        h.esc(quote.partnerName) +
        " · Studio · " +
        quote.termYears +
        "-year studio license</p><p>Upfront " +
        h.money(quote.upfrontFee) +
        " · " +
        h.money(quote.annualFee) +
        "/year (" +
        h.money(quote.quarterlyFee) +
        " quarterly) · Contract value " +
        h.money(quote.contractValue) +
        "</p></div>";
      fields +=
        h.select(
          "Technology / Format",
          "techId",
          dealTechs.map((t) => [
            t.id,
            t.name +
              (blockedMoonshots.some((b) => b.id === t.id)
                ? " · use on one of your films first"
                : isFilmLicenseTech(t.id)
                  ? t.isFormat
                    ? " · Film / format"
                    : " · Per film"
                  : " · Studio-wide"),
          ]),
          studioTech,
        ) +
        h.select("Partner Studio", "companyIndex", companyOpts, defaultCompany) +
        h.select(
          "Contract Term",
          "termYears",
          ENTERPRISE_TERM_YEARS.map((y) => [String(y), y + (y === 1 ? " year" : " years")]),
          defaultYears,
        );
    }
  } catch {
    quoteHtml = '<div class="novux-quote"><small>Choose a partner and technology to preview fees.</small></div>';
  }

  return (
    '<details class="novux-custom-deal"><summary>Make Custom Licensing Deal</summary>' +
    "<p><small>Use this to sign a specific partner, film, cinema chain, or contract term. Day-to-day licensing stays manual unless auto-licensing is on.</small></p>" +
    ((partnerType === "studio" && blockedSelected) || (partnerType === "exhibitor" && blockedExhibitorSelected)
      ? '<form data-action="licenseNovuxToRival" data-id="">' +
        fields +
        quoteHtml +
        '<button class="gold" type="submit" disabled>Execute licensing deal</button></form>'
      : h.form("licenseNovuxToRival", fields + quoteHtml, "Execute licensing deal")) +
    "</details>"
  );
}

export function novuxPanel(s, h, ui = {}) {
  const n = initNovux(s);
  const tab = ["rd", "moonshots", "licensing", "history"].includes(ui.novuxTab) ? ui.novuxTab : "rd";
  const unlockedCount = NOVUX_TECHS.filter((t) => n.techs[t.id]?.unlocked).length;
  const researchingCount = NOVUX_TECHS.filter((t) => n.techs[t.id]?.researching).length;
  const enterpriseActive = activeEnterpriseContracts(s);
  const exhibitorActive = activeExhibitorContracts(s);
  const runRate = enterpriseAnnualRunRate(s);
  const exhibitorRunRate = exhibitorAnnualRunRate(s);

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
      novuxLicenseScopeLabel(t),
      h.money(t.cost),
      Math.max(1, Math.round(t.duration / researchSpeedMultiplier(s))) + " wks",
      status,
      h.esc(t.capability),
      action,
    ];
  });

  const tabBar =
    '<div class="sub-tabs novux-tabs" role="tablist" aria-label="Novux views">' +
    [
      ["rd", "R&D Portfolio"],
      ["moonshots", "Moonshots"],
      ["licensing", "Enterprise & Format Licensing"],
      ["history", "Licensing History"],
    ]
      .map(([id, label]) => h.btn(label, "novuxTab", id, tab === id ? "selected" : ""))
      .join("") +
    "</div>";

  const kpi = h.panel(
    "Novux Technology Portfolio",
    '<div class="novux-kpis">' +
      h.stats([
        ["Unlocked Technologies", unlockedCount + " / " + NOVUX_TECHS.length],
        ["Moonshots completed", moonshotCompletedCount(s) + " / " + moonshotCatalogSize()],
        ["Active R&D Tracks", researchingCount],
        ["Novux Sphere Proven Films", n.sphereProvenFilms],
        ["Novux Sphere Credibility", n.sphereCredibility + "/100"],
        ["Active Enterprise Contracts", enterpriseActive.length],
        ["Annual Enterprise Run-Rate", h.money(runRate)],
        ["Active Exhibitor Contracts", exhibitorActive.length],
        ["Annual Exhibitor Run-Rate", h.money(exhibitorRunRate)],
        ["Film / Format Deals", n.licenses.length],
        ["Total Licensing Revenue", h.money(n.totalLicensingRevenue)],
      ]) +
      "</div>",
  );

  if (tab === "rd") {
    return kpi + tabBar + h.panel("R&D Portfolio", novuxTable(h, "Technology|License Scope|R&D Cost|Duration|Status|Capability|Action", techRows, "novux-rd-table"));
  }

  if (tab === "moonshots") {
    return kpi + tabBar + moonshotPanel(s, h, ui);
  }

  const licensableTechs = STUDIO_LICENSE_TECHS.filter((t) => canLicenseTechToRivals(s, t.id));
  const blockedMoonshots = MOONSHOTS.filter(
    (t) => isStudioLicensableTech(t.id) && isMoonshotUnlocked(s, t.id) && moonshotProvenCount(s, t.id) < 1,
  );
  const exhibitorTechs = [...NOVUX_TECHS, ...MOONSHOTS].filter((t) => canLicenseTechToExhibitors(s, t.id));
  const blockedExhibitorMoonshots = MOONSHOTS.filter(
    (t) => t.exhibitorLicensable && isMoonshotUnlocked(s, t.id) && moonshotProvenCount(s, t.id) < 1,
  );
  const filmDeals = [...n.licenses].reverse();
  const historyRows = [
    ...enterpriseActive.map((c) => ({
      week: c.startWeek || 0,
      row: [
        date(s, c.startWeek),
        "Studio license",
        h.esc(c.techName),
        h.esc(c.partnerName),
        c.termYears + "-year term",
        h.money(c.collected || c.upfrontFee),
      ],
    })),
    ...exhibitorActive.map((c) => ({
      week: c.startWeek || 0,
      row: [
        date(s, c.startWeek),
        "Cinema chain",
        h.esc(c.techName),
        h.esc(c.partnerName),
        c.termYears + "-year · " + (c.licensedScreens || 0) + " screens",
        h.money(c.collected || c.upfrontFee),
      ],
    })),
    ...(n.enterpriseContracts || [])
      .filter((c) => c.status !== "active")
      .map((c) => ({
        week: c.startWeek || 0,
        row: [
          date(s, c.startWeek),
          "Expired studio license",
          h.esc(c.techName),
          h.esc(c.partnerName),
          c.termYears + "-year term",
          h.money(c.collected || c.upfrontFee),
        ],
      })),
    ...(n.exhibitorContracts || [])
      .filter((c) => c.status !== "active")
      .map((c) => ({
        week: c.startWeek || 0,
        row: [
          date(s, c.startWeek),
          "Expired cinema chain",
          h.esc(c.techName),
          h.esc(c.partnerName),
          c.termYears + "-year · " + (c.licensedScreens || 0) + " screens",
          h.money(c.collected || c.upfrontFee),
        ],
      })),
    ...n.licenses.map((d) => ({
      week: d.week || 0,
      row: [
        date(s, d.week),
        "Film / format",
        h.esc(d.techName),
        h.esc(d.partnerName),
        h.esc(d.filmTitle || "—"),
        h.money(d.totalFee),
      ],
    })),
  ]
    .sort((a, b) => b.week - a.week)
    .map((item) => item.row);

  if (tab === "history") {
    return (
      kpi +
      tabBar +
      h.panel(
        "Licensing History",
        historyRows.length
          ? novuxTable(h, "When|Type|Technology|Partner|Project / Term|Collected", historyRows, "novux-history-table")
          : "<p>No licensing deals yet. Sign film, studio, and cinema-chain contracts from Enterprise & Format Licensing, or turn on auto-licensing.</p>",
      )
    );
  }

  const studioToggleRows = (s.companies || []).map((c, i) => {
    const on = studioAutoLicensingEnabled(s, i);
    return [
      h.esc(c.label),
      on ? "On" : "Paused",
      h.btn(on ? "Pause" : "Resume", "setNovuxStudioAutoLicensing", i + ":" + (on ? "0" : "1"), on ? "" : "gold"),
    ];
  });

  const enterpriseRows = enterpriseActive.map((c) => [
    h.esc(c.partnerName),
    h.esc(c.techName),
    novuxTermRemaining(s, c),
    h.money(boostedTechLicenseIncome(s, c.quarterlyFee)) + " / quarter",
    h.money(boostedTechLicenseIncome(s, c.annualFee)) + " / year",
    c.autoRenew !== false && studioAutoLicensingEnabled(s, c.partnerCompany) ? "Auto-renews" : "Ends at term",
  ]);

  const recentFilmRows = filmDeals.slice(0, 12).map((d) => [
    date(s, d.week),
    h.esc(d.techName),
    h.esc(d.partnerName),
    h.esc(d.filmTitle || "—"),
    h.money(d.upfrontFee),
    h.money(d.royaltyFee),
    h.money(d.totalFee),
  ]);

  const exhibitorRows = exhibitorActive.map((c) => [
    "Cinema Chain",
    h.esc(c.partnerName),
    h.esc(c.techName),
    h.money(boostedExhibitorLicenseIncome(s, c.annualFee)) + " / year",
    novuxTermRemaining(s, c),
    (c.licensedScreens || 0).toLocaleString("en-US") + " screens",
  ]);

  return (
    kpi +
    tabBar +
    h.panel(
      "Enterprise & Format Licensing",
      "<p>Rival studios license film formats and studio tools. Cinema chains license theater and release technologies such as Novux Immersion, NovuxVision, Novux Audio, Novux VR, Forensic Watermarking, and Accessibility Suite. Day-to-day licensing stays manual unless you turn auto-licensing on.</p>" +
        '<div class="novux-auto-banner' +
        (n.autoLicensing === true ? " is-on" : " is-off") +
        '">' +
        "<strong>" +
        (n.autoLicensing === true ? "AUTO-LICENSING IS ON" : "AUTO-LICENSING IS OFF") +
        "</strong> " +
        (n.autoLicensing === true
          ? "Rival film deals, studio contracts, and cinema-chain theater licenses sign automatically."
          : "Film, studio, and cinema-chain deals need manual signing. Recurring fees still collect on active contracts.") +
        "</div>" +
        '<div class="novux-auto-row">' +
        h.btn(
          n.autoLicensing === true ? "Pause Auto-Licensing" : "Enable Auto-Licensing",
          "setNovuxAutoLicensing",
          n.autoLicensing === true ? "0" : "1",
          n.autoLicensing === true ? "" : "gold",
        ) +
        "</div>" +
        '<details class="novux-partner-auto"><summary>Partner auto-licensing</summary>' +
        (studioToggleRows.length
          ? novuxTable(h, "Partner Studio|Auto-Licensing|Action", studioToggleRows, "novux-partner-table")
          : "<p>No rival studios are available.</p>") +
        "</details>" +
        "<h4>Active Studio-Wide Enterprise Contracts</h4>" +
        (enterpriseRows.length
          ? novuxTable(h, "Partner Studio|Technology|Term Remaining|Recurring Fee|Annual Fee|Renewal", enterpriseRows, "novux-enterprise-table")
          : "<p>No active studio-wide contracts yet. Sign unlocked production tools with rival studios, or turn on auto-licensing.</p>") +
        "<h4>Active Cinema Chain / Exhibitor Contracts</h4>" +
        (exhibitorRows.length
          ? novuxTable(h, "Partner Type|Cinema Chain|Technology|Annual Fee|Term|Installed Screens", exhibitorRows, "novux-exhibitor-table")
          : "<p>No cinema-chain theater licenses yet. Unlock Novux Immersion or another theater technology to sign exhibitors.</p>") +
        "<h4>Recent Film / Format Licensing Deals</h4>" +
        (recentFilmRows.length
          ? novuxTable(h, "Week|Technology|Partner Studio|Film|Upfront|Royalty|Total Fee", recentFilmRows, "novux-film-table")
          : "<p>No film or format deals yet. Sign premium formats when rival tentpoles approach release, or turn on auto-licensing.</p>") +
        novuxCustomDealBuilder(s, h, ui, licensableTechs, exhibitorTechs, blockedMoonshots, blockedExhibitorMoonshots),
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

function moonshotPrereqLabel(spec) {
  const bits = [];
  for (const id of spec.requiresTechs || []) bits.push(NOVUX_TECH_MAP[id]?.name || MOONSHOT_MAP[id]?.name || id);
  for (const id of spec.requiresMoonshots || []) bits.push(MOONSHOT_MAP[id]?.name || id);
  for (const type of spec.requiresBuilt || []) bits.push("a built " + (moonshotFacilitySpec(type)?.name || type));
  if (spec.requiresStreaming) bits.push("your own streaming service");
  return bits.length ? bits.join(" + ") : "None";
}

function moonshotScopeLabel(spec) {
  if (spec.kind === "facility") return "Building";
  if (!spec.licensable) return "Internal";
  if (spec.licenseScope === "exhibitor") return "Licensable · theaters";
  if (spec.licenseScope === "film" && spec.exhibitorLicensable) return "Licensable · film + theaters";
  if (spec.licenseScope === "enterprise" && spec.exhibitorLicensable) return "Licensable · studio + theaters";
  if (spec.licenseScope === "film") return "Licensable · film";
  return "Licensable · studio";
}

function moonshotRowStatus(project, spec, prereq) {
  if (project.unlocked) return "complete";
  if (project.researching) return "progress";
  if (!prereq.ok) return "locked";
  return "available";
}

function moonshotStatusLabel(project, spec) {
  if (project.unlocked) return spec.kind === "facility" ? "Researched · build in Real Estate" : "Researched";
  if (project.researching && project.awaitingTranche) return "Waiting on tranche " + (project.tranchesPaid + 1);
  if (project.researching && project.paused) return "Paused";
  if (project.researching) return "Researching · " + project.weeksLeft + " wks left";
  return "Not started";
}

function moonshotActions(s, spec, project, prereq, h) {
  if (project.unlocked) {
    if (spec.kind === "facility") return h.btn("Open Real Estate", "page", 26);
    if (spec.licensable) return "License after a studio film uses it";
    return "Active";
  }
  if (!project.researching) {
    if (!prereq.ok) return "Needs " + moonshotPrereqLabel(spec);
    return h.btn("Start · " + h.money(trancheAmount(spec)), "startMoonshotResearch", spec.id, "gold");
  }
  const bits = [];
  if (project.awaitingTranche) {
    bits.push(h.btn("Fund tranche " + (project.tranchesPaid + 1) + " · " + h.money(trancheAmount(spec)), "fundMoonshotTranche", spec.id, "gold"));
  } else if (project.paused) {
    bits.push(h.btn("Resume", "resumeMoonshotResearch", spec.id, "gold"));
  } else {
    bits.push(h.btn("Pause funding", "pauseMoonshotResearch", spec.id));
  }
  bits.push(h.btn("Details", "moonshotFocus", spec.id));
  return bits.join(" ");
}

export function moonshotPanel(s, h, ui = {}) {
  const rows = moonshotCatalogRows(s);
  const focusId = MOONSHOT_MAP[ui.moonshotFocus] ? ui.moonshotFocus : "";
  const group = ["all", "research", "buildings"].includes(ui.moonshotGroup) ? ui.moonshotGroup : "all";
  const status = ["all", "available", "progress", "locked", "complete"].includes(ui.moonshotStatus)
    ? ui.moonshotStatus
    : "all";
  const filtered = rows.filter(({ spec, project, prereq }) => {
    if (group === "research" && spec.kind !== "research") return false;
    if (group === "buildings" && spec.kind !== "facility") return false;
    if (status !== "all" && moonshotRowStatus(project, spec, prereq) !== status) return false;
    return true;
  });
  const groupBar =
    '<div class="sub-tabs moonshot-filters" role="tablist" aria-label="Moonshot groups">' +
    [
      ["all", "All"],
      ["research", "Research"],
      ["buildings", "Buildings"],
    ]
      .map(([id, label]) => h.btn(label, "moonshotGroup", id, group === id ? "selected" : ""))
      .join("") +
    "</div>";
  const statusBar =
    '<div class="sub-tabs moonshot-filters" role="tablist" aria-label="Moonshot status">' +
    [
      ["all", "Any status"],
      ["available", "Available"],
      ["progress", "In progress"],
      ["locked", "Locked"],
      ["complete", "Complete"],
    ]
      .map(([id, label]) => h.btn(label, "moonshotStatus", id, status === id ? "selected" : ""))
      .join("") +
    "</div>";
  const listRows = filtered.map(({ spec, project, prereq }) => [
    "<strong>" + h.esc(spec.name) + "</strong>",
    moonshotScopeLabel(spec),
    h.money(spec.cost) + " · " + Math.round(spec.duration / 52) + " yr",
    moonshotStatusLabel(project, spec) + (!project.researching && !project.unlocked && !prereq.ok ? " · Needs " + moonshotPrereqLabel(spec) : ""),
    moonshotActions(s, spec, project, prereq, h),
  ]);

  let detail = "";
  if (focusId) {
    const spec = MOONSHOT_MAP[focusId];
    const project = initMoonshots(s).projects[focusId];
    const trancheRows = [];
    for (let i = 1; i <= spec.trancheCount; i++) {
      let state = "Upcoming";
      if (project.tranchesPaid >= i) state = "Funded";
      else if (project.awaitingTranche && project.tranchesPaid + 1 === i) state = "Due now";
      trancheRows.push([
        "Tranche " + i,
        h.money(trancheAmount(spec)),
        state,
      ]);
    }
    const warn =
      project.researching && (project.paused || project.awaitingTranche)
        ? '<p class="moonshot-warn">Funding is stopped. Rival studios may poach the lead researchers, which sets the work back.</p>'
        : project.researching
          ? '<p class="re-hint">If you pause funding, rival studios may poach the lead researchers.</p>'
          : "";
    detail = h.panel(
      spec.name,
      "<p>" +
        h.esc(spec.capability) +
        "</p>" +
        h.stats([
          ["Research", h.money(spec.cost) + " · " + spec.duration + " wks"],
          ["Tranches", project.tranchesPaid + " / " + spec.trancheCount],
          ["Progress", project.unlocked ? "Complete" : project.weeksDone + " / " + project.totalWeeks + " wks"],
          ["Last result", project.lastEvent || "—"],
          ["Prerequisites", moonshotPrereqLabel(spec)],
          ["Licensing", spec.licensable ? "After one of your films uses it" : spec.kind === "facility" ? "Building lease only" : "Internal only"],
        ]) +
        warn +
        novuxTable(h, "Tranche|Amount|Status", trancheRows, "moonshot-tranche-table") +
        "<p>" +
        moonshotActions(s, spec, project, moonshotCatalogRows(s).find((r) => r.spec.id === focusId).prereq, h) +
        " " +
        h.btn("Back to list", "moonshotFocus", "") +
        "</p>",
    );
  }

  return (
    h.panel(
      "Moonshot R&D",
      "<p>Long-horizon programs funded in tranches. Building moonshots unlock construction in Real Estate; they are not bought or leased from the market. Research itself cannot be bought or licensed.</p>" +
        groupBar +
        statusBar +
        (listRows.length
          ? novuxTable(h, "Moonshot|Scope|Cost / time|Status|Action", listRows, "moonshot-table")
          : "<p>No moonshots match this filter.</p>") +
        (focusId ? "" : '<p class="re-hint">Open Details on a program to see its funding tranches.</p>'),
    ) + detail
  );
}

function moonshotLeaseSection(s, h) {
  const re = initRealEstate(s);
  const built = (re.assets || []).filter((a) => isMoonshotFacilityAsset(a) && a.status === "Operational" && a.ownership === "Owned");
  const leases = re.moonshotLeases || [];
  const leaseRows = leases.map((l) => [
    h.esc(l.tenant),
    h.esc((re.assets.find((a) => a.id === l.assetId) || {}).name || "Facility"),
    Math.round((l.share || 0) * 100) + "%",
    h.money(l.weeklyRent) + "/wk",
    (l.weeksRemaining || 0) + " wks left",
    h.btn("End lease", "terminateMoonshotLease", l.id),
  ]);
  const companyOpts = (s.companies || []).map((c, i) => [String(i), c.label]);
  const assetOpts = built.map((a) => [String(a.id), a.name + " · " + Math.round(moonshotLeasedShare(s, a.id) * 100) + "% leased"]);
  const form =
    built.length && companyOpts.length
      ? h.form(
          "leaseMoonshotCapacity",
          h.select("Facility", "assetId", assetOpts, assetOpts[0][0]) +
            h.select("Rival studio", "companyIndex", companyOpts, "0") +
            h.select("Share", "share", [["0.25", "25%"], ["0.5", "50% cap"]], "0.5") +
            h.select("Term", "termWeeks", [["8", "8 weeks"], ["12", "12 weeks"], ["26", "26 weeks"]], "12"),
          "Lease capacity",
        )
      : "<p class=\"re-hint\">Build a moonshot facility before leasing spare capacity to rival studios. Each facility can lease at most 50% of its capacity.</p>";
  return (
    "<h4>Moonshot facility capacity</h4>" +
    "<p class=\"re-hint\">Lease up to " +
    Math.round(MOONSHOT_LEASE_CAP * 100) +
    "% of each built moonshot facility. The leased share reduces the studio's own benefit from that facility.</p>" +
    (leaseRows.length ? h.table("Tenant|Facility|Share|Rent|Term|Action", leaseRows) : "") +
    form
  );
}

function isMoonshotFacilityAsset(asset) {
  return Boolean(REAL_ESTATE_CATALOG[asset?.type]?.moonshot);
}
