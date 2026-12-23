// Phase 4D: Executive Management Hub Queries, Unified Calendar, Pagination & Bulk Operations
import { check, news, date } from "./world.js";
import { capTable, currentEquityValuation, activeBondPrincipal } from "./ownership.js";
import { activeExecutives, EXEC_ROLES, EXEC_ROLE_TO_DEPARTMENT, initExecSuite } from "./executives-p4c.js";
import {
  DEPARTMENT_SPECS,
  computeOpexBreakdown,
  computeBurnAndRunway,
  consolidatedFinancialStatements,
  updateDepartment,
  workforceSummary,
} from "./opex.js";
import { computeBalanceSheet, consolidatedParentSummary } from "./corporate.js";
import { filmingCapacity, postCapacity, activeFilming, activePost } from "./production.js";
import { computeExcessCapacity, realEstateBookValue, realEstateWeeklyUpkeep } from "./realestate.js";
import { computeCareerStats } from "./career.js";
import { renewTvSeries, cancelTvSeries } from "./tv.js";
import { listArchiveYears, getArchiveYear } from "./archives.js";
import { simDate } from "./history.js";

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
  const studioPresidents = [
    ...(s.corporate?.subsidiaries || []).map((sub) => ({
      studio: sub.name,
      president: sub.president || s.producer + " (Acting)",
      kind: sub.kind || "Subsidiary",
    })),
    ...(s.companies || [])
      .filter((c) => c.acquired)
      .map((c) => ({
        studio: c.label,
        president: s.studioExecutives?.[c.executiveId]?.name || "Division President",
        kind: "Acquired Studio",
      })),
  ];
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
    excessCapacityLeasingEnabled: Boolean(s.realEstate?.leaseExcessCapacity),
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
    .filter((f) => f.coprod && f.stage !== "Cancelled" && f.stage !== "Library")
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
        status: rw > s.week ? "Scheduled" : "Completed",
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
      if (op === "bulkShelve" && !["Released", "In theaters", "Library", "Cancelled", "Shelved"].includes(f.stage)) {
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
      if (!f || f.stage === "Cancelled" || f.stage === "Library") continue;
      if (!s.rules?.freeAds && !s.rules?.unlimited && pay) {
        pay(s, f, "Bulk marketing boost", -boostCost, true);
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
