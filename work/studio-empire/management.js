// Phase 4D: Executive Management Hub Queries, Unified Calendar, Pagination & Bulk Operations
import { check, news, date } from "./world.js";
import { capTable, currentEquityValuation, activeBondPrincipal } from "./ownership.js";
import { activeExecutives, EXEC_ROLES, EXEC_ROLE_TO_DEPARTMENT, initExecSuite, subsidiaryLeadershipRows, usesPortfolioPresident, PORTFOLIO_PRESIDENT_ROLE } from "./executives-p4c.js";
import {
  DEPARTMENT_SPECS,
  computeOpexBreakdown,
  computeBurnAndRunway,
  consolidatedFinancialStatements,
  updateDepartment,
  workforceSummary,
} from "./opex.js";
import { computeBalanceSheet, consolidatedParentSummary, tvSubsidiaryIdForLedgerType, isPlayerStudioName, subsidiaryForName, filmHasLabel, filmLabelShare, filmCoLabelIds, ledgerFilmIndex, filmLedgerAttribution } from "./corporate.js";
import { filmingCapacity, postCapacity, activeFilming, activePost } from "./production.js";
import { computeExcessCapacity, realEstateBookValue, realEstateWeeklyUpkeep } from "./realestate.js";
import { computeCareerStats } from "./career.js";
import { renewTvSeries, cancelTvSeries } from "./tv.js";
import { listArchiveYears, getArchiveYear } from "./archives.js";
import { simDate } from "./history.js";
import { computeAuthoritativeFinancials, REPORTING_PERIODS, normalizeReportingPeriod, classifyLedgerEntry } from "./corporate.js";
import { computeCorporateLifeSummary } from "./corporate-life.js";
import { getAllDatabaseFilms, filmDbIdForSim } from "./film-database.js";
import { computeStudioMetrics, studioDisplayNameAt } from "./history.js";
import { computeLifecycleProfile, eligibleFinancingPaths } from "./startup-finance.js";
import { loans, due, borrowingLimit, interest } from "./finance.js";
import { discountedMarketingSpend } from "./operating-division-benefits.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { money } from "./currency.js";
import { initRealEstate } from "./realestate.js";


export function buildCorporateStructureTree(s) {
  const parent = consolidatedParentSummary(s);
  const subs = (s.corporate?.subsidiaries || []).map((sub) => ({
    id: sub.id,
    name: sub.name,
    type: sub.kind || "Subsidiary",
    ownershipPct: sub.ownershipPct ?? 100,
    revenue: sub.revenue || 0,
    costs: sub.costs || 0,
    net: (sub.revenue || 0) - (sub.costs || 0),
  }));
  const acquired = (s.companies || [])
    .filter((c) => c.acquired)
    .map((c) => ({
      id: "acq-" + c.label,
      name: c.label,
      type: "Acquired Studio (" + (c.focus || "General") + ")",
      ownershipPct: 100,
      revenue: c.revenue || 0,
      costs: 0,
      net: c.revenue || 0,
    }));
  const customLinks = (s.sandboxWorld?.subsidiaryLinks || [])
    .filter((l) => l.parentName.toLowerCase() === s.studio.toLowerCase())
    .filter((l) => !subs.some((x) => x.name.toLowerCase() === l.childName.toLowerCase()) && !acquired.some((x) => x.name.toLowerCase() === l.childName.toLowerCase()))
    .map((l) => ({
      id: l.id,
      name: l.childName,
      type: "Custom Subsidiary",
      ownershipPct: l.ownershipPct ?? 100,
      revenue: 0,
      costs: 0,
      net: 0,
    }));
  const children = [...subs, ...acquired, ...customLinks];
  return {
    parentName: s.studio,
    president: s.producer,
    valuation: currentEquityValuation(s),
    cash: s.cash || 0,
    subsidiaryCount: children.length,
    consolidatedRevenue: parent?.consolidatedRevenue ?? 0,
    children,
  };
}

export function buildExecutiveOrgChart(s) {
  initExecSuite(s);
  const execs = activeExecutives(s);
  const cSuite = EXEC_ROLES.filter((r) => r.id !== "President").map((spec) => {
    const current = execs.find((e) => e.role === spec.id);
    return {
      role: spec.id,
      label: (spec.name || spec.label) || spec.id,
      holder: current ? current.name : "Vacant",
      isPlayer: current?.holderType === "player",
      holderType: current?.holderType || null,
      satisfaction: current?.satisfaction ?? null,
      source: current ? (current.holderType === "player" ? "Founder" : current.source === "department" ? "Department head" : "C-Suite") : null,
      department: EXEC_ROLE_TO_DEPARTMENT[spec.id] || null,
      skill: current?.skill || 0,
      baseSalary: current?.baseSalary || 0,
      equityPct: current?.equityPct || 0,
    };
  });
  const studioPresidents = subsidiaryLeadershipRows(s).map((row) => ({
    studio: row.name,
    president: row.seat?.name || "Vacant",
    kind: row.kind,
    roleId: row.roleId,
    salary: row.seat?.baseSalary || 0,
    vacant: !row.seat,
  }));
  const portfolioPresident = usesPortfolioPresident(s)
    ? {
        role: PORTFOLIO_PRESIDENT_ROLE,
        holder: s.execSuite?.seats?.[PORTFOLIO_PRESIDENT_ROLE]?.name || "Vacant",
        seat: s.execSuite?.seats?.[PORTFOLIO_PRESIDENT_ROLE] || null,
      }
    : null;
  const workforce = workforceSummary(s);
  const departmentHeads = workforce.byDepartment.map((d) => ({
    id: d.id,
    name: d.name,
    headcount: d.headcount,
    inHouseStaff: d.inHouseStaff,
    contractors: d.contractors,
    hasVp: d.hasVp,
    deptEmployees: d.deptEmployees,
    reportsTo: d.reportsTo,
    mode: d.suspended ? "Suspended" : d.headcount === 0 ? "Lean / Unstaffed" : d.staffingModelLabel,
    workArrangement: d.workArrangementLabel,
    headTitle: d.leadershipLabel,
    vpTitle: d.vpTitle,
  }));
  return {
    president: { role: "President", name: s.producer, isPlayer: true },
    cSuite,
    studioPresidents,
    portfolioPresident,
    reportingMode: usesPortfolioPresident(s) ? "portfolio" : "direct",
    departmentHeads,
    workforce,
  };
}

export function buildOwnershipSummary(s) {
  const ct = capTable(s);
  return {
    ...ct,
    valuation: currentEquityValuation(s),
    isPublic: Boolean(s.ownership?.isPublic),
    ticker: s.ownership?.ticker || null,
    sharePrice: s.ownership?.sharePrice || 0,
    bondPrincipal: activeBondPrincipal(s),
    roundCount: (s.ownership?.rounds || []).length,
  };
}

export function buildConsolidatedSummary(s) {
  const statements = consolidatedFinancialStatements(s, 52);
  const balanceSheet = computeBalanceSheet(s);
  const opex = computeOpexBreakdown(s);
  const burn = computeBurnAndRunway(s);
  return { statements, balanceSheet, opex, burn };
}

export function buildProductionCapacityOverview(s) {
  const assets = s.realEstate?.assets || [];
  const ownedCount = assets.filter((a) => a.tenure === "owned").length;
  const leasedCount = assets.filter((a) => a.tenure === "leased").length;
  const soundstages = assets.filter((a) => a.type === "soundstage" || a.type === "megastage").length;
  const virtualStages = assets.filter((a) => a.type === "virtual_stage").length + (s.facilities?.virtualStage || 0);
  const vfxAnimationSlots = assets.filter((a) => a.type === "vfx_hub" || a.type === "animation_studio").length + (s.facilities?.vfx || 0) + (s.facilities?.animation || 0);
  const filmCap = filmingCapacity(s);
  const postCap = postCapacity(s);
  const filmActive = activeFilming(s);
  const postActive = activePost(s);
  const excess = computeExcessCapacity(s);
  return {
    ownedAssets: ownedCount,
    leasedAssets: leasedCount,
    soundstages,
    virtualStages,
    vfxAnimationSlots,
    filmingCapacity: filmCap,
    activeFilming: filmActive,
    filmingUtilizationPct: filmCap > 0 ? Math.min(100, Math.round((100 * filmActive) / filmCap)) : 0,
    postCapacity: postCap,
    activePost: postActive,
    postUtilizationPct: postCap > 0 ? Math.min(100, Math.round((100 * postActive) / postCap)) : 0,
    excessCapacityLeasingEnabled: Boolean(s.realEstate?.leaseExcessEnabled),
    excessCapacityWeeklyIncome: excess.weeklyIncome || 0,
    realEstateBookValue: realEstateBookValue(s),
    realEstateWeeklyUpkeep: realEstateWeeklyUpkeep(s),
  };
}

export function buildCorporateCommitments(s) {
  const talentContracts = (s.agreements || [])
    .filter((a) => a.status === "Active")
    .map((a) => ({
      id: a.id,
      person: s.people?.[a.person]?.name || "Talent #" + a.person,
      remainingFilms: Math.max(0, (a.count || 0) - (a.used || 0)),
      endWeek: a.end,
    }));
  const ipLicenses = [];
  for (const ip of s.ipPortfolio?.entries || []) {
    for (const lic of ip.licenses || []) {
      if ((lic.endWeek ?? Infinity) >= s.week) {
        ipLicenses.push({
          id: lic.id,
          ipTitle: ip.title,
          category: lic.category,
          territory: lic.territory,
          exclusive: Boolean(lic.exclusive),
          endWeek: lic.endWeek,
        });
      }
    }
  }
  const bonds = (s.ownership?.bonds || [])
    .filter((b) => !b.repaid)
    .map((b) => ({
      id: b.id,
      principal: b.principal,
      couponRate: b.couponRate,
      maturityWeek: b.maturityWeek,
    }));
  const loans = (s.loans || [])
    .filter((l) => (l.balance ?? l.principal ?? 0) > 0)
    .map((l, i) => ({
      id: l.id || "loan-" + i,
      balance: l.balance ?? l.principal ?? 0,
      rate: l.rate || 0,
    }));
  const coProductions = (s.films || [])
    .filter((f) => f.coprod && !isSoldStudioFilm(f) && f.stage !== "Cancelled" && f.stage !== "Library")
    .map((f) => ({
      filmId: f.id,
      title: f.title,
      partner: s.companies?.[f.coprod.partner]?.label || f.coprod.partnerName || "Partner",
      stage: f.stage,
    }));
  return { talentContracts, ipLicenses, bonds, loans, coProductions };
}

export function buildUnifiedReleaseCalendar(s, opts = {}) {
  const {
    query = "",
    type = "All",
    sortBy = "week",
    sortDir = "asc",
    page = 1,
    pageSize = 20,
  } = opts;
  const rows = [];

  // 1. Films & Re-Releases
  for (const f of s.films || []) {
    if (f.stage === "Cancelled") continue;
    const wk = f.release ?? f.targetWeek ?? s.week;
    rows.push({
      id: "film-" + f.id,
      type: "Film",
      title: f.title,
      detail: f.genre + " · " + f.stage,
      week: wk,
      dateLabel: date(s, wk),
      status: f.stage,
      budgetOrValue: f.budget || 0,
    });
    for (const rr of f.reReleases || []) {
      const rw = rr.week ?? s.week;
      rows.push({
        id: "rerelease-" + f.id + "-" + rw,
        type: "Re-Release",
        title: f.title + " (" + (rr.format || rr.label || "Re-Release") + ")",
        detail: "Theatrical / Premium Re-Release",
        week: rw,
        dateLabel: date(s, rw),
        status: rw > s.week ? "Scheduled" : rr.status === "active" || rr.active ? "In theaters" : "Completed",
        budgetOrValue: rr.gross || 0,
      });
    }
  }

  // 2. TV Seasons
  for (const show of s.television?.series || []) {
    const wk = show.nextReleaseWeek ?? show.createdWeek ?? s.week;
    rows.push({
      id: "tv-" + show.id,
      type: "TV Season",
      title: show.title + " · S" + (show.currentSeason || 1),
      detail: show.format + " · " + show.distribution,
      week: wk,
      dateLabel: date(s, wk),
      status: show.status,
      budgetOrValue: show.seasonBudget || 0,
    });
  }

  // 3. Licensed IP Product Drops
  for (const ip of s.ipPortfolio?.entries || []) {
    for (const lic of ip.licenses || []) {
      const wk = lic.launchWeek ?? lic.startWeek ?? s.week;
      rows.push({
        id: "ip-" + ip.id + "-" + lic.id,
        type: "IP Drop",
        title: ip.title + " — " + lic.category,
        detail: lic.territory + (lic.exclusive ? " · Exclusive" : " · Non-Exclusive"),
        week: wk,
        dateLabel: date(s, wk),
        status: (lic.endWeek ?? Infinity) >= s.week ? "Active" : "Expired",
        budgetOrValue: lic.upfrontFee || 0,
      });
    }
  }

  const q = String(query || "").trim().toLowerCase();
  let filtered = rows.filter((r) => {
    if (type && type !== "All" && r.type !== type) return false;
    if (q) {
      const hay = (r.title + " " + r.detail + " " + r.type + " " + r.status).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const dir = sortDir === "desc" ? -1 : 1;
  filtered.sort((a, b) => {
    if (sortBy === "title") return a.title.localeCompare(b.title) * dir;
    if (sortBy === "type") return a.type.localeCompare(b.type) * dir;
    if (sortBy === "value") return (a.budgetOrValue - b.budgetOrValue) * dir;
    return (a.week - b.week) * dir;
  });

  const size = Math.max(5, Math.min(50, Number(pageSize) || 20));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / size));
  const curPage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const items = filtered.slice((curPage - 1) * size, curPage * size);

  return { items, total, page: curPage, pageSize: size, totalPages };
}

export function queryProductionsTable(s, opts = {}) {
  const {
    query = "",
    kind = "All",
    status = "All",
    sortBy = "title",
    sortDir = "asc",
    page = 1,
    pageSize = 20,
  } = opts;
  const rows = [];
  for (const f of s.films || []) {
    rows.push({
      id: f.id,
      kind: "Film",
      title: f.title,
      genre: f.genre,
      status: f.stage,
      budget: f.budget || 0,
      gross: (f.dom || 0) + (f.int || 0),
      buzz: f.buzz || 0,
    });
  }
  for (const show of s.television?.series || []) {
    rows.push({
      id: show.id,
      kind: "TV",
      title: show.title,
      genre: show.format,
      status: show.status,
      budget: show.seasonBudget || 0,
      gross: show.totalRevenue || 0,
      buzz: show.criticsScore || 0,
    });
  }
  const q = String(query || "").trim().toLowerCase();
  const filtered = rows.filter((r) => {
    if (kind !== "All" && r.kind !== kind) return false;
    if (status !== "All" && r.status !== status) return false;
    if (q && !(r.title + " " + r.genre + " " + r.status).toLowerCase().includes(q)) return false;
    return true;
  });
  const dir = sortDir === "desc" ? -1 : 1;
  filtered.sort((a, b) => {
    if (sortBy === "budget") return (a.budget - b.budget) * dir;
    if (sortBy === "gross") return (a.gross - b.gross) * dir;
    if (sortBy === "status") return a.status.localeCompare(b.status) * dir;
    return a.title.localeCompare(b.title) * dir;
  });
  const size = Math.max(5, Math.min(50, Number(pageSize) || 20));
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / size));
  const curPage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  return {
    items: filtered.slice((curPage - 1) * size, curPage * size),
    total,
    page: curPage,
    pageSize: size,
    totalPages,
  };
}

export function buildHistoricalAndCareerSummary(s) {
  const years = listArchiveYears(s);
  const recentSnaps = years.slice(0, 5).map((y) => getArchiveYear(s, y));
  const career = computeCareerStats(s);
  return {
    currentYear: simDate(s).year,
    archivedYearCount: Object.keys(s.archives?.years || {}).length,
    recentYears: recentSnaps.map((sn) => ({
      year: sn.year,
      playerRank: sn.annualRankings.find((r) => r.isPlayer)?.rank ?? null,
      revenue: sn.financials.revenue,
      netProfit: sn.financials.netProfit,
      valuation: sn.financials.valuation,
    })),
    career: {
      founder: s.producer,
      totalGross: career.totalGross || 0,
      creditsCount: career.creditsCount || 0,
      awardsWon: career.awardsWon || 0,
      milestones: (s.career?.milestones || []).length,
      hallOfFame: Boolean(s.career?.hallOfFame),
      lifetimeAchievement: Boolean(s.career?.lifetimeAchievement),
    },
  };
}

export function managementBulkAction(s, d, pay, availableCash) {
  const op = d.op;
  check(Boolean(op), "Select a bulk management operation");
  const parseIds = (raw) =>
    Array.isArray(raw)
      ? raw.map(String)
      : typeof raw === "string"
        ? raw.split(",").map((x) => x.trim()).filter(Boolean)
        : [];

  if (op === "bulkShelve" || op === "bulkUnshelve") {
    const ids = parseIds(d.filmIds).map(Number).filter((x) => Number.isFinite(x));
    check(ids.length > 0, "Select at least one film");
    let count = 0;
    for (const id of ids) {
      const f = s.films.find((x) => x.id === id);
      if (!f) continue;
      if (op === "bulkShelve" && !isSoldStudioFilm(f) && !["Released", "In theaters", "Library", "Cancelled", "Shelved"].includes(f.stage)) {
        f.prevStage = f.stage;
        f.stage = "Shelved";
        count++;
      } else if (op === "bulkUnshelve" && f.stage === "Shelved") {
        f.stage = f.prevStage || "Development";
        delete f.prevStage;
        count++;
      }
    }
    news(s, "Management Hub: " + op + " applied to " + count + " film(s)");
    return { op, count };
  }

  if (op === "bulkMarketingBoost") {
    const ids = parseIds(d.filmIds).map(Number).filter((x) => Number.isFinite(x));
    check(ids.length > 0, "Select at least one film");
    const boostCost = Math.max(50, Number(d.boostCost) || 250);
    let count = 0;
    for (const id of ids) {
      const f = s.films.find((x) => x.id === id);
      if (!f || isSoldStudioFilm(f) || f.stage === "Cancelled" || f.stage === "Library") continue;
      if (!s.rules?.freeAds && !s.rules?.unlimited && pay) {
        pay(s, f, "Bulk marketing boost", -discountedMarketingSpend(s, boostCost), true);
      }
      f.buzz = Math.min(100, (f.buzz || 0) + 8);
      f.marketing = (f.marketing || 0) + boostCost;
      count++;
    }
    news(s, "Management Hub: Boosted marketing on " + count + " film(s)");
    return { op, count };
  }

  if (op === "bulkTvRenew" || op === "bulkTvCancel") {
    const ids = parseIds(d.seriesIds);
    check(ids.length > 0, "Select at least one TV series");
    let count = 0;
    for (const sid of ids) {
      try {
        if (op === "bulkTvRenew") renewTvSeries(s, { seriesId: sid }, pay, availableCash);
        else cancelTvSeries(s, { seriesId: sid });
        count++;
      } catch {
        // Skip ineligible series in bulk pass
      }
    }
    news(s, "Management Hub: " + op + " applied to " + count + " TV series");
    return { op, count };
  }

  if (op === "bulkDepartmentMode") {
    const ids = parseIds(d.departmentIds);
    const mode = d.mode || "inhouse";
    check(ids.length > 0, "Select at least one department");
    let count = 0;
    for (const did of ids) {
      try {
        updateDepartment(s, { departmentId: did, mode }, pay);
        count++;
      } catch {
        // Skip departments already in target mode
      }
    }
    news(s, "Management Hub: Updated " + count + " department(s) to " + mode);
    return { op, count };
  }

  check(false, "Unknown bulk operation: " + op);
}

export function managementAction(s, action, d, pay, availableCash) {
  if (action === "mgmtBulk") {
    managementBulkAction(s, d, pay, availableCash);
    return true;
  }
  return false;
}


// ---- Executive Overview (Reworked Corporate Hub) ----

export const EXECUTIVE_SUBVIEWS = [
  { id: "overview", label: "Overview" },
  { id: "financials", label: "Financial Performance" },
  { id: "workforce", label: "Workforce" },
  { id: "operations", label: "Operations" },
  { id: "market", label: "Market Position" },
  { id: "assets", label: "Assets & Ownership" },
];

export function buildScopeOptions(s) {
  const subs = (s.corporate?.subsidiaries || []).filter((sub) => sub && sub.active !== false);
  const opts = [{ id: "consolidated", label: "Consolidated" }];
  if (subs.length > 0) {
    opts.push({ id: "parent", label: "Parent Only (" + s.studio + ")" });
    for (const sub of subs) {
      opts.push({ id: "subsidiary:" + sub.id, label: sub.name + " (" + (sub.kind || "Subsidiary") + ")" });
    }
  }
  return opts;
}

export function buildExecutiveHeader(s, { period = "trailing_52w", scope = "consolidated" } = {}) {
  const normPeriod = normalizeReportingPeriod(period);
  const scopeOptions = buildScopeOptions(s);
  const validScope = scopeOptions.some((o) => o.id === scope) ? scope : "consolidated";
  const auth = computeAuthoritativeFinancials(s, { period: normPeriod, scope: validScope });
  const ct = capTable(s);
  const lifecycle = computeLifecycleProfile(s);
  const startYear = s.year || 2026;
  const weeks = s.week || 0;
  const yearsOperating = Math.floor(weeks / 52);
  const remWeeks = weeks % 52;
  const isPublic = Boolean(s.ownership?.isPublic);
  const subs = (s.corporate?.subsidiaries || []).filter((sub) => sub && sub.active !== false);

  return {
    studio: s.studio,
    president: s.producer,
    foundingDate: "Jan " + startYear,
    currentDate: date(s),
    operatingHistory: yearsOperating > 0 ? yearsOperating + " yr " + remWeeks + " wk" : weeks + " wk",
    weeksOperating: weeks,
    lifecycleStage: lifecycle.stageLabel || "Bootstrapped / Pre-Seed",
    lifecycleStageId: lifecycle.stage || "pre_seed",
    publicStatus: isPublic ? "Public" : "Private",
    isPublic,
    ticker: isPublic ? (s.ownership?.ticker || "STUD") : null,
    sharePrice: isPublic ? (s.ownership?.sharePrice || 0) : 0,
    marketValuation: auth.balanceSheet.marketValuation,
    founderOwnershipPct: ct.founderPct,
    subsidiaryCount: subs.length,
    period: normPeriod,
    periodLabel: REPORTING_PERIODS.find((p) => p.id === normPeriod)?.label || "Trailing 52W",
    periods: REPORTING_PERIODS,
    scope: validScope,
    scopeLabel: scopeOptions.find((o) => o.id === validScope)?.label || "Consolidated",
    scopeOptions,
    deltas: {
      revenueDelta: auth.priorPeriod?.revenueDelta ?? null,
      revenueDeltaPct: auth.priorPeriod?.revenueDeltaPct ?? null,
      netIncomeDelta: auth.priorPeriod?.netIncomeDelta ?? null,
    },
  };
}

export function buildStrategicAlerts(s) {
  const alerts = [];
  const burn = computeBurnAndRunway(s);
  const wf = workforceSummary(s);
  const cl = computeCorporateLifeSummary(s);
  const excess = computeExcessCapacity(s);
  const activeLoans = loans(s);
  const week = s.week || 0;

  // 1. Low cash runway
  if ((s.cash || 0) < 0 || (burn.weeklyOpex > 0 && burn.runwayWeeks != null && burn.runwayWeeks < 12)) {
    alerts.push({
      id: "low-runway",
      severity: (s.cash || 0) < 0 || (burn.runwayWeeks ?? 99) < 6 ? "critical" : "warning",
      category: "Liquidity",
      title: (s.cash || 0) < 0 ? "Cash shortfall requires immediate funding" : "Cash runway below 12 weeks (" + Math.max(0, Math.round(burn.runwayWeeks || 0)) + " wk)",
      detail: "Cash on hand " + money(s.cash || 0) + " vs. weekly structural OpEx " + money(burn.weeklyOpex || 0) + ".",
      actionLabel: "Open Finances",
      targetPage: 8,
    });
  }

  // 2. Upcoming debt maturities / bonds
  const soonLoan = activeLoans.find((l) => due(l) - week <= 4);
  const bonds = (s.ownership?.bonds || []).filter((b) => !b.redeemed && (b.remainingPrincipal || 0) > 0);
  const soonBond = bonds.find((b) => (b.maturityWeek || 0) - week <= 13);
  if (soonBond) {
    alerts.push({
      id: "bond-maturity",
      severity: "critical",
      category: "Debt",
      title: "Corporate bond maturing within 13 weeks (" + (soonBond.label || "Bond") + ")",
      detail: "Principal due " + money(soonBond.remainingPrincipal || 0) + " at " + date(s, soonBond.maturityWeek) + ".",
      actionLabel: "Manage Debt",
      targetPage: 8,
    });
  } else if (soonLoan && (s.debt || 0) > 0) {
    alerts.push({
      id: "loan-payment",
      severity: "info",
      category: "Debt",
      title: "Scheduled term loan installment approaching",
      detail: "Total studio debt " + money(s.debt || 0) + "; weekly interest " + money(interest(s)) + ".",
      actionLabel: "Review Debt",
      targetPage: 8,
    });
  }

  // 3. Morale / Corporate Life
  if (cl.enabled && (cl.morale < 55 || cl.leadershipConfidence < 50)) {
    alerts.push({
      id: "morale-drop",
      severity: cl.morale < 40 ? "critical" : "warning",
      category: "Culture",
      title: "Employee morale or leadership confidence is under pressure",
      detail: "Morale " + cl.morale + "/100 · Leadership confidence " + cl.leadershipConfidence + "/100 · Retention risk " + cl.retentionRisk + ".",
      actionLabel: "Open Corporate Life",
      targetPage: 37,
    });
  }

  // 4. Understaffed departments (when studio has active productions)
  const activeFilmsCount = (s.films || []).filter((f) => !isSoldStudioFilm(f) && !["Library", "Cancelled", "Shelved"].includes(f.stage)).length;
  const zeroDepts = wf.byDepartment.filter((d) => !d.suspended && d.headcount === 0);
  if (activeFilmsCount > 0 && zeroDepts.length >= 4) {
    alerts.push({
      id: "understaffed-depts",
      severity: "warning",
      category: "Workforce",
      title: zeroDepts.length + " departments currently unstaffed during active production",
      detail: "Expanding core departments unlocks operational efficiency and reduces external rental overhead.",
      actionLabel: "Manage Staffing",
      targetPage: 31,
    });
  }

  // 5. Expiring talent contracts or rival leases
  const expiringDeals = (s.agreements || []).filter((a) => a.status === "Active" && a.end != null && a.end - week <= 8 && a.end >= week);
  if (expiringDeals.length > 0) {
    alerts.push({
      id: "expiring-contracts",
      severity: "warning",
      category: "Contracts",
      title: expiringDeals.length + " talent agreement" + (expiringDeals.length === 1 ? "" : "s") + " expiring within 8 weeks",
      detail: "Review renewals before locked talent returns to the open market.",
      actionLabel: "Open Contracts",
      targetPage: 20,
    });
  }
  const expiringLeases = (excess.activeLeases || []).filter((l) => (l.endWeek || 0) - week <= 4);
  if (expiringLeases.length > 0) {
    alerts.push({
      id: "expiring-leases",
      severity: "info",
      category: "Facilities",
      title: expiringLeases.length + " rival facility lease" + (expiringLeases.length === 1 ? "" : "s") + " wrapping within 4 weeks",
      detail: "Stages will return to studio availability or re-enter the rival leasing pool.",
      actionLabel: "Open Real Estate",
      targetPage: 26,
    });
  }

  // 6. Facility bottlenecks
  const filmCap = filmingCapacity(s);
  const actFilm = activeFilming(s);
  const postCap = postCapacity(s);
  const actPost = activePost(s);
  if (actFilm >= filmCap && filmCap > 0) {
    alerts.push({
      id: "facility-bottleneck",
      severity: "warning",
      category: "Facilities",
      title: "Production stages at full capacity (" + actFilm + "/" + filmCap + " filming · " + actPost + "/" + postCap + " post)",
      detail: "Additional shoots will incur external stage rental fees until new facilities are acquired or leased.",
      actionLabel: "Expand Facilities",
      targetPage: 26,
    });
  }

  // 7. Upcoming major releases
  const upcomingReleases = (s.films || []).filter(
    (f) => !isSoldStudioFilm(f) && f.release != null && f.release > week && f.release <= week + 6 && !["Cancelled", "Library", "Shelved"].includes(f.stage),
  );
  if (upcomingReleases.length > 0) {
    alerts.push({
      id: "upcoming-releases",
      severity: "opportunity",
      category: "Slate",
      title: upcomingReleases.length + " release" + (upcomingReleases.length === 1 ? "" : "s") + " opening within 6 weeks",
      detail: upcomingReleases.slice(0, 3).map((f) => f.title + " (" + date(s, f.release) + ")").join(" · "),
      actionLabel: "Release Calendar",
      targetPage: 5,
    });
  }

  // 8. Lifecycle financing eligibility
  const eligRaw = eligibleFinancingPaths(s);
  const eligPaths = Array.isArray(eligRaw) ? eligRaw.filter((p) => p.eligible) : (eligRaw?.eligible || []);
  if (eligPaths.length > 0 && !s.ownership?.isPublic) {
    alerts.push({
      id: "financing-eligible",
      severity: "opportunity",
      category: "Capital",
      title: eligPaths.length + " financing path" + (eligPaths.length === 1 ? "" : "s") + " currently open for your stage",
      detail: "Eligible: " + eligPaths.slice(0, 3).map((p) => p.label || p.name || p.id).join(", ") + ".",
      actionLabel: "Cap Table & Startup",
      targetPage: 29,
    });
  }

  const order = { critical: 0, warning: 1, opportunity: 2, info: 3 };
  alerts.sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9));
  return alerts;
}

export function buildFinancialTrendSeries(s, { period = "trailing_52w", scope = "consolidated" } = {}) {
  const auth = computeAuthoritativeFinancials(s, { period, scope });
  const endW = auth.window.endWeek;
  const startW = Number.isFinite(auth.window.afterWeek) ? Math.max(0, auth.window.afterWeek) : 0;
  const span = Math.max(1, endW - startW);
  const bucketCount = span <= 13 ? Math.min(Math.max(4, span), 8) : Math.min(8, Math.max(4, Math.ceil(span / 13)));
  const bucketSize = Math.max(1, Math.ceil(span / bucketCount));

  const filmIndex = ledgerFilmIndex(s);
  const targetSubId = scope.startsWith("subsidiary:") ? scope.slice("subsidiary:".length) : null;

  const buckets = [];
  for (let i = 0; i < bucketCount; i++) {
    const bStart = startW + i * bucketSize;
    const bEnd = i === bucketCount - 1 ? endW : Math.min(endW, bStart + bucketSize);
    buckets.push({
      label: "W" + bEnd,
      startWeek: bStart,
      endWeek: bEnd,
      revenue: 0,
      expenses: 0,
      netIncome: 0,
      cashDelta: 0,
      cashEnd: 0,
      valuationEst: 0,
    });
  }

  // Compute running cash from week 0 through endW
  let runningCash = 0;
  const sortedLedger = [...(s.ledger || [])].sort((a, b) => (a[0] || 0) - (b[0] || 0));
  let bi = 0;

  for (const [w, typeRaw, amtRaw, filmId] of sortedLedger) {
    const amt = Number(amtRaw) || 0;
    if (w <= endW) runningCash += amt;
    if (w <= startW || w > endW) continue;

    while (bi < buckets.length - 1 && w > buckets[bi].endWeek) {
      buckets[bi].cashEnd = runningCash - amt;
      bi++;
    }
    const b = buckets[bi];
    const t = String(typeRaw || "");
    const cls = classifyLedgerEntry(t, amt);

    let attribution;
    const film = filmId ? filmIndex.get(String(filmId)) : null;
    if (/^Subsidiary catalog · /i.test(t)) {
      const matched = subsidiaryForName(s, t.replace(/^Subsidiary catalog · /i, "").trim());
      attribution = [{ id: matched ? matched.id : null, share: 1 }];
    } else if (film && (film.subsidiaryId || filmCoLabelIds(film).length)) {
      attribution = filmLedgerAttribution(film);
    } else if (filmId) {
      attribution = [{ id: null, share: 1 }];
    } else {
      attribution = [{ id: tvSubsidiaryIdForLedgerType(s, t), share: 1 }];
    }

    let scopeFactor = 1;
    if (scope !== "consolidated") {
      scopeFactor = 0;
      for (const part of attribution) {
        if (scope === "parent" && !part.id) scopeFactor += part.share;
        if (targetSubId && part.id != null && String(part.id) === String(targetSubId)) scopeFactor += part.share;
      }
      if (scopeFactor <= 0) continue;
    }
    const scopedAmt = scopeFactor === 1 ? amt : amt * scopeFactor;

    b.cashDelta += scopedAmt;
    if (cls.section === "operatingRevenue") b.revenue += scopeFactor === 1 ? cls.amount : cls.amount * scopeFactor;
    else if (cls.section === "operatingExpense") b.expenses += scopeFactor === 1 ? cls.amount : cls.amount * scopeFactor;
    b.netIncome = b.revenue - b.expenses;
  }

  const nonCashVal = Math.max(0, (auth.balanceSheet.marketValuation || 0) - (s.cash || 0));
  let lastCash = (s.cash || 0) - buckets.reduce((a, b) => a + b.cashDelta, 0);
  for (let i = 0; i < buckets.length; i++) {
    lastCash += buckets[i].cashDelta;
    buckets[i].cashEnd = i === buckets.length - 1 ? (s.cash || 0) : lastCash;
    const progress = buckets.length > 1 ? (i + 1) / buckets.length : 1;
    buckets[i].valuationEst = Math.max(0, buckets[i].cashEnd + Math.round(nonCashVal * (0.65 + 0.35 * progress)));
  }

  const inc = auth.incomeStatement;
  const opexMix = [
    { label: "Production", value: inc.productionCosts, color: "#c9a84c" },
    { label: "Streaming Platform", value: inc.streamingPlatformCosts || 0, color: "#7bdff2" },
    { label: "Marketing", value: inc.marketingCosts, color: "#5b8fd9" },
    { label: "Payroll & Execs", value: inc.payrollAndExecCosts, color: "#52b788" },
    { label: "Corporate Life", value: inc.corporateLifeCosts, color: "#9b7ede" },
    { label: "Facilities", value: inc.facilitiesUpkeepCosts, color: "#e09f3e" },
    { label: "R&D", value: inc.rdCosts, color: "#4cc9f0" },
    { label: "Overhead & Interest", value: inc.overheadInterestCosts, color: "#e07a5f" },
    { label: "Other Operating", value: inc.otherOperatingCosts, color: "#bc6c25" },
  ].filter((x) => x.value > 0);

  return { buckets, opexMix };
}

export function buildExecutiveOverviewData(s, { period = "trailing_52w", scope = "consolidated" } = {}) {
  const header = buildExecutiveHeader(s, { period, scope });
  const auth = computeAuthoritativeFinancials(s, { period: header.period, scope: header.scope });
  const alerts = buildStrategicAlerts(s);
  const trends = buildFinancialTrendSeries(s, { period: header.period, scope: header.scope });
  const org = buildExecutiveOrgChart(s);
  const wf = org.workforce;
  const corpLife = computeCorporateLifeSummary(s);
  const opexBreakdown = computeOpexBreakdown(s);
  const burn = computeBurnAndRunway(s);
  const cap = buildProductionCapacityOverview(s);
  const excess = computeExcessCapacity(s);
  const own = buildOwnershipSummary(s);
  const tree = buildCorporateStructureTree(s);
  const reState = initRealEstate(s);

  // Operations: scope-filtered films (zero double-counting!)
  const targetSubId = header.scope.startsWith("subsidiary:") ? header.scope.slice("subsidiary:".length) : null;
  const scopedFilms = (s.films || []).filter((f) => {
    if (f.stage === "Cancelled") return false;
    if (header.scope === "parent") return !f.subsidiaryId;
    if (targetSubId) return filmHasLabel(f, targetSubId);
    return true;
  });
  const releasedFilms = scopedFilms.filter((f) => f.release != null && f.release <= (s.week || 0));
  const activePipeline = scopedFilms.filter((f) => !isSoldStudioFilm(f) && !["Library", "Shelved", "Cancelled"].includes(f.stage));
  // Per-label scopes split a film co-produced by several internal labels evenly across them.
  const scopeShare = (f) =>
    header.scope === "parent" ? filmLabelShare(f, null) : targetSubId ? filmLabelShare(f, targetSubId) : 1;
  const totalWwGross = releasedFilms.reduce((a, f) => a + ((f.dom || 0) + (f.int || 0)) * scopeShare(f), 0);
  const totalStudioReceipts = releasedFilms.reduce((a, f) => a + (f.revenue || 0) * scopeShare(f), 0);
  const totalFilmCost = releasedFilms.reduce((a, f) => a + (f.cost || 0) * scopeShare(f), 0);
  const roiPct = totalFilmCost > 0 ? Number((((totalStudioReceipts - totalFilmCost) / totalFilmCost) * 100).toFixed(1)) : 0;

  // Film Database ratings for player films
  const dbPlayerFilms = getAllDatabaseFilms(s, { origin: "Player" });
  const avgCritics = dbPlayerFilms.length
    ? Math.round(dbPlayerFilms.reduce((a, x) => a + (x.critics || 0), 0) / dbPlayerFilms.length)
    : 0;
  const avgAudience = dbPlayerFilms.length
    ? Math.round(dbPlayerFilms.reduce((a, x) => a + (x.audience || 0), 0) / dbPlayerFilms.length)
    : 0;
  const avgCommunity = dbPlayerFilms.length
    ? Number((dbPlayerFilms.reduce((a, x) => a + (x.communityRating || 0), 0) / dbPlayerFilms.length).toFixed(1))
    : 0;

  // Awards count
  let awardsWon = 0;
  for (const c of s.ceremonies || []) {
    for (const cat of c.categories || []) {
      if (cat.winner && isPlayerStudioName(s, cat.winner.studio)) awardsWon++;
    }
  }
  const tvShows = s.television?.series || [];

  // Market Position: era-accurate competitors.
  // computeStudioMetrics returns { rows, ... } (not an array / .studios), so read .rows.
  // Active studios = player + every rival company in s.companies. Historical-only
  // distributor labels (not simulated rivals) are excluded.
  const studioMetricsRaw = computeStudioMetrics(s);
  const studioMetrics = Array.isArray(studioMetricsRaw)
    ? studioMetricsRaw
    : studioMetricsRaw?.rows || studioMetricsRaw?.studios || [];
  const activeMetrics = studioMetrics.filter(
    (m) =>
      m.isPlayer || m.companyIndex != null,
  );
  if (!activeMetrics.some((m) => m.isPlayer)) {
    activeMetrics.push({ label: s.studio, isPlayer: true });
  }
  const rankedStudios = [...activeMetrics]
    .sort(
      (a, b) =>
        (b.annualGross || 0) - (a.annualGross || 0) ||
        (b.rolling52WeekGross || 0) - (a.rolling52WeekGross || 0) ||
        (b.lifetimeBoxOffice || 0) - (a.lifetimeBoxOffice || 0),
    )
    .map((m, idx) => ({
      rank: idx + 1,
      studio: m.isPlayer ? s.studio : m.displayName || studioDisplayNameAt(s, m.label, s.week || 0),
      isPlayer: Boolean(m.isPlayer),
      acquired: Boolean(m.acquired),
      annualGross: m.annualGross || 0,
      rolling52WeekGross: m.rolling52WeekGross || 0,
      lifetimeBoxOffice: m.lifetimeBoxOffice || 0,
      // Simulated studio operating receipts ONLY — never box-office gross.
      studioRevenue: m.isPlayer ? auth.incomeStatement.totalRevenue : m.studioRevenue || 0,
      annualMarketShare: m.annualMarketShare || 0,
      rollingShare: m.rolling52WeekMarketShare ?? m.rolling52WeekShare ?? m.rollingShare ?? 0,
    }));
  const playerRankRow = rankedStudios.find((r) => r.isPlayer);

  // Assets & Ownership
  const ownedAssets = (reState.assets || []).filter((a) => a.ownership === "Owned");
  const leasedAssets = (reState.assets || []).filter((a) => a.ownership === "Leased");
  const creditLimit = borrowingLimit(s);
  const creditHeadroom = Math.max(0, creditLimit - (s.debt || 0));
  const novuxUnlocked = Object.values(s.novux?.techs || {}).filter((t) => t?.unlocked).length;
  const activeFranchises = (s.brands || []).filter((b) => (b.entries || 0) > 0 || (b.gross || 0) > 0).length;

  return {
    header,
    financials: auth,
    alerts,
    trends,
    tree,
    workforce: {
      summary: wf,
      org,
      corporateLife: corpLife,
      opexBreakdown,
      burn,
    },
    operations: {
      scopedFilms,
      releasedFilms,
      activePipeline,
      tvShows,
      totalWwGross,
      totalStudioReceipts,
      totalFilmCost,
      roiPct,
      avgCritics,
      avgAudience,
      avgCommunity,
      awardsWon,
      topFilms: [...releasedFilms]
        .sort((a, b) => (b.dom || 0) + (b.int || 0) - ((a.dom || 0) + (a.int || 0)))
        .slice(0, 10)
        .map((f) => ({
          id: f.id,
          dbId: filmDbIdForSim(f.id),
          title: f.title,
          genre: f.genre,
          stage: f.stage,
          wwGross: (f.dom || 0) + (f.int || 0),
          studioRevenue: f.revenue || 0,
          cost: f.cost || 0,
          net: (f.revenue || 0) - (f.cost || 0),
          critics: f.critics || 0,
          audience: f.audienceScore || 0,
        })),
    },
    market: {
      playerRank: playerRankRow.rank,
      totalStudios: rankedStudios.length,
      annualMarketShare: playerRankRow.annualMarketShare,
      rollingShare: playerRankRow.rollingShare,
      playerWwGross: totalWwGross,
      playerStudioRevenue: auth.incomeStatement.totalRevenue,
      competitors: rankedStudios,
    },
    assets: {
      ownedFacilities: ownedAssets.length,
      leasedFacilities: leasedAssets.length,
      facilitiesBookValue: realEstateBookValue(s),
      facilitiesWeeklyUpkeep: realEstateWeeklyUpkeep(s),
      filmingCapacity: cap.filmingCapacity,
      activeFilming: cap.activeFilming,
      postCapacity: cap.postCapacity,
      activePost: cap.activePost,
      excessCapacity: excess,
      novuxUnlocked,
      activeFranchises,
      ownedIps: (s.empire?.ips || []).filter((x) => x.deal).length,
      ownership: own,
      debtTotal: auth.balanceSheet.liabilities.debt,
      creditLimit,
      creditHeadroom,
      dividendsPaid: auth.cashFlow.dividendsPaid,
      shareBuybacks: auth.cashFlow.shareBuybacks,
    },
  };
}

export function formatExecutiveSummaryText(s, { period = "trailing_52w", scope = "consolidated" } = {}) {
  const data = buildExecutiveOverviewData(s, { period, scope });
  const h = data.header;
  const inc = data.financials.incomeStatement;
  const cf = data.financials.cashFlow;
  const bs = data.financials.balanceSheet;
  const wf = data.workforce.summary;
  const lines = [
    "============================================================",
    h.studio.toUpperCase() + " — EXECUTIVE OVERVIEW (" + h.periodLabel.toUpperCase() + " · " + h.scopeLabel.toUpperCase() + ")",
    "As of " + h.currentDate + " | President: " + h.president + " | Stage: " + h.lifecycleStage,
    "Status: " + h.publicStatus + (h.ticker ? " ($" + h.ticker + " @ " + money(h.sharePrice) + ")" : "") +
      " | Market Valuation: " + money(h.marketValuation) + " | Founder Ownership: " + h.founderOwnershipPct.toFixed(2) + "%",
    "============================================================",
    "",
    "OPERATING PERFORMANCE (Excludes Debt & Equity Financing)",
    "  Operating Revenue:        " + money(inc.totalRevenue),
    "  Operating Expenses:       " + money(inc.totalExpenses),
    "  Net Operating Income:     " + money(inc.netOperatingIncome) + " (" + inc.operatingMarginPct + "% margin)",
    "",
    "CASH FLOW SUMMARY",
    "  Opening Cash:             " + money(cf.openingCash),
    "  Operating Cash Flow:      " + money(cf.operatingCashFlow),
    "  Investing Cash Flow:      " + money(cf.investingCashFlow),
    "  Financing Cash Flow:      " + money(cf.financingCashFlow) + " (Debt Inflows: " + money(cf.debtInflows) + " | Equity Inflows: " + money(cf.equityInflows) + " | Other Financing: " + money(cf.otherFinancing || 0) + ")",
    ...(cf.cashReconciliation ? ["  Cash reconciliation:      " + money(cf.cashReconciliation)] : []),
    "  Closing Cash:             " + money(cf.closingCash ?? cf.endingCash),
    "",
    "BALANCE SHEET & WORKFORCE",
    "  Total Assets:             " + money(bs.assets.total),
    "  Total Liabilities:        " + money(bs.liabilities.total),
    "  Net Worth (Equity):       " + money(bs.equity.netWorth),
    "  Total Employees:          " + wf.totalEmployees + " (" + wf.departmentStaff + " Dept Staff + " + wf.departmentHeads + " VPs + " + wf.executives + " C-Suite + " + wf.president + " President)",
    "  Contractors (Separate):   " + wf.outsourcedContractors,
    "",
    "OPERATIONS & MARKET POSITION",
    "  Studio Rank:              #" + data.market.playerRank + " of " + data.market.totalStudios + " (" + data.market.annualMarketShare + "% annual share)",
    "  Released Films:           " + data.operations.releasedFilms.length + " | Worldwide Gross: " + money(data.operations.totalWwGross) + " | Studio Receipts: " + money(data.operations.totalStudioReceipts),
    "  Strategic Alerts:         " + data.alerts.length,
    "============================================================",
  ];
  return lines.join("\n");
}
