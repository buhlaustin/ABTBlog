// Phase 4D: Studio Archives, Historical Records & Expanded Backlot Categorization
import { check } from "./world.js";
import { beginRenderCache, endRenderCache, renderMemo } from "./render-cache.js";
import { resolveBuyer } from "./acquisition-buyers.js";
import { publish, sections } from "./editor.js";
import {
  simDate,
  computeStudioMetrics,
  studioDisplayNameAt,
  eligibleHistoricalFilms,
  parentAtDate,
} from "./history.js";
import { computeCareerStats } from "./career.js";
import {
  capTable,
  currentEquityValuation,
  activeBondPrincipal,
} from "./ownership.js";
import {
  computeOpexBreakdown,
  consolidatedFinancialStatements,
  workforceSummary,
} from "./opex.js";
import {
  computeAuthoritativeFinancials,
  computeBalanceSheet,
  ledgerCashAt,
  reconstructClosedYearBalanceSheet,
  snapshotYearEndBalanceSheet,
  studioNameAt,
  isPlayerStudioName,
  closedYearLedgerStamp,
  withClosedYearStampBatch,
  closedYearFinancialsCacheValid,
  CLOSED_YEAR_CACHE_VERSION,
} from "./corporate.js";

export const BACKLOT_TOPICS = [
  "All Topics",
  "Corporate & M&A",
  "Executive Leadership",
  "Funding & Markets",
  "Television & Emmys",
  "Industry Disruptions",
  "Career Milestones",
  "Box Office & Releases",
  "Awards & Festivals",
];

export function initArchives(s) {
  if (!s) return s;
  if (!s.archives) {
    s.archives = {
      years: {},
      eventsLog: [],
      lastCapturedYear: null,
      backlotTopics: {},
    };
  }
  s.archives.years ??= {};
  s.archives.eventsLog ??= [];
  s.archives.backlotTopics ??= {};
  return s;
}

export function recordArchiveEvent(s, opts = {}) {
  initArchives(s);
  const {
    category = "Milestone",
    title = "",
    detail = "",
    year = null,
    week = null,
    studio = null,
    meta = {},
    key = null,
  } = opts;
  const w = week ?? s.week ?? 0;
  const y = year ?? simDate(s, w).year;
  if (key && s.archives.eventsLog.some((e) => e.key === key)) return null;
  const entry = {
    id: "arc-" + (s.archives.eventsLog.length + 1),
    key: key || null,
    year: y,
    week: w,
    category,
    title: String(title || category).slice(0, 180),
    detail: String(detail || "").slice(0, 500),
    studio: studio || s.studio,
    meta: meta || {},
  };
  s.archives.eventsLog.push(entry);
  if (s.archives.eventsLog.length > 2000) {
    s.archives.eventsLog.splice(0, s.archives.eventsLog.length - 2000);
  }
  return entry;
}

export function publishBacklotEvent(s, opts = {}) {
  initArchives(s);
  const {
    source,
    section = "Business",
    topic = "Corporate & M&A",
    angle = "event",
    score = 72,
    breaking = false,
    refs = ["s-1"],
    headline,
    body = [],
    week = null,
  } = opts;
  const validSection = sections.includes(section) ? section : "Business";
  const w = week ?? s.week ?? 0;
  const art = publish(s, {
    source: source || "p4d/" + angle + "/" + w + "/" + (s.press?.items?.length || 0),
    week: w,
    section: validSection,
    angle,
    score,
    breaking,
    refs,
    heads: [headline],
    body: Array.isArray(body) ? body : [String(body || "")],
  });
  if (art && art.id) {
    s.archives.backlotTopics[art.id] = topic;
  }
  return art;
}

export function inferBacklotTopic(s, article) {
  initArchives(s);
  if (!article) return "Box Office & Releases";
  if (s.archives.backlotTopics[article.id]) {
    return s.archives.backlotTopics[article.id];
  }
  const text = (
    (article.headline || "") + " " +
    (article.body || []).join(" ") + " " +
    (article.angle || "") + " " +
    (article.source || "")
  ).toLowerCase();
  if (/acquir|merger|subsidiary|divest|buyout|parent company|m&a/.test(text)) return "Corporate & M&A";
  if (/executive|president|cfo|coo|cmo|poach|appointed|steps down|retires from|succession/.test(text)) return "Executive Leadership";
  if (/ipo|funding|seed|series|bond|buyback|dividend|y combinator|techstars|investor|valuation|share price/.test(text)) return "Funding & Markets";
  if (/television|tv series|showrunner|emmy|season|syndicat|binge|episodic|limited series/.test(text)) return "Television & Emmys";
  if (/strike|recession|shock|disruption|bankrupt|pandemic|boycott|tariff|industry event/.test(text)) return "Industry Disruptions";
  if (/hall of fame|lifetime achievement|career milestone|founder career/.test(text)) return "Career Milestones";
  if (article.section === "Awards" || /award|oscar|golden globe|festival/.test(text)) return "Awards & Festivals";
  return "Box Office & Releases";
}

export function searchBacklotArticles(s, opts = {}) {
  initArchives(s);
  const {
    query = "",
    section = "All News",
    topic = "All Topics",
    fromYear = null,
    toYear = null,
    limit = 60,
  } = opts;
  const items = s.press?.items || [];
  const q = String(query || "").trim().toLowerCase();
  const out = [];
  for (let i = items.length - 1; i >= 0; i--) {
    const a = items[i];
    if (!a) continue;
    const yr = simDate(s, a.week ?? 0).year;
    if (fromYear != null && yr < +fromYear) continue;
    if (toYear != null && yr > +toYear) continue;
    if (section && section !== "All News" && a.section !== section) continue;
    const inferredTopic = inferBacklotTopic(s, a);
    if (topic && topic !== "All Topics" && inferredTopic !== topic) continue;
    if (q) {
      const hay = ((a.headline || "") + " " + (a.body || []).join(" ") + " " + (a.section || "") + " " + inferredTopic).toLowerCase();
      if (!hay.includes(q)) continue;
    }
    out.push({ ...a, topic: inferredTopic, year: yr });
    if (out.length >= limit) break;
  }
  return out;
}

function filmYear(s, week) {
  return s.year + Math.floor((week ?? 0) / 52);
}

function playerStudioForYear(s, year) {
  const currentYear = simDate(s).year;
  if (Number(year) === Number(currentYear)) return s.studio;
  const yearEndWeek = Math.max(0, (Number(year) - (s.year || 2026) + 1) * 52 - 1);
  return studioNameAt(s, Math.min(s.week || 0, yearEndWeek));
}

function buildSnapshotForYear(s, year) {
  initArchives(s);
  const playerStudio = playerStudioForYear(s, year);
  const metrics = renderMemo("archives:studioMetrics", () => computeStudioMetrics(s).rows || []);
  const filmById = renderMemo("archives:filmById", () => {
    const map = new Map();
    for (const f of s.competition || []) if (f && f.id != null) map.set(f.id, f);
    for (const f of s.films || []) if (f && f.id != null) map.set(f.id, f);
    return map;
  });
  const customHistory = (s.sandboxWorld?.customHistory || []).filter((h) => Number(h.year) === Number(year));
  const customSubs = s.sandboxWorld?.subsidiaryLinks || [];

  const filmAwardCounts = new Map();
  const filmAwardRecords = [];
  for (const c of s.ceremonies || []) {
    if (filmYear(s, c.week) !== year) continue;
    const winners = [];
    for (const [cat, win] of Object.entries(c.winners || {})) {
      const filmId = win?.film ?? win?.id;
      const film = filmId != null ? filmById.get(filmId) || null : null;
      const studioLabel = film
        ? film.company != null ? (s.companies?.[film.company]?.label || playerStudio) : playerStudio
        : playerStudio;
      filmAwardCounts.set(studioLabel, (filmAwardCounts.get(studioLabel) || 0) + 1);
      winners.push({ category: cat, title: film?.title || win?.title || "Winner", studio: studioLabel });
    }
    filmAwardRecords.push({ ceremony: c.show || c.name || "Film Awards", week: c.week, winners });
  }

  const tvAwardRecords = (s.television?.awards || []).filter((a) => a.year === year);
  for (const ta of tvAwardRecords) {
    for (const w of ta.winners || []) {
      const raw = w.studio || playerStudio;
      const st = isPlayerStudioName(s, raw) ? playerStudio : raw;
      filmAwardCounts.set(st, (filmAwardCounts.get(st) || 0) + 1);
    }
  }

  const filmReleases = [];
  const studioYearGross = new Map();
  const studioYearCount = new Map();

  for (const f of s.films || []) {
    if (f.release == null || f.release > s.week) continue;
    if (filmYear(s, f.release) !== year) continue;
    const gross = (f.dom || 0) + (f.int || 0);
    studioYearGross.set(playerStudio, (studioYearGross.get(playerStudio) || 0) + gross);
    studioYearCount.set(playerStudio, (studioYearCount.get(playerStudio) || 0) + 1);
    filmReleases.push({
      title: f.title,
      studio: playerStudio,
      genre: f.genre,
      gross,
      critics: f.critics || 0,
      audience: f.audienceScore || 0,
      isPlayer: true,
      reRelease: Boolean(f.reReleases?.length),
    });
  }
  for (const x of s.competition || []) {
    if (x.release == null || x.release > s.week) continue;
    if (filmYear(s, x.release) !== year) continue;
    const st = resolveBuyer(s, x.company)?.label ? studioDisplayNameAt(s, resolveBuyer(s, x.company).label, x.release) : "Rival Studio";
    const gross = (x.dom || 0) + (x.int || 0);
    studioYearGross.set(st, (studioYearGross.get(st) || 0) + gross);
    studioYearCount.set(st, (studioYearCount.get(st) || 0) + 1);
    filmReleases.push({
      title: x.title,
      studio: st,
      genre: x.genre || "Drama",
      gross,
      critics: x.critics || 55,
      audience: x.audienceScore || 55,
      isPlayer: false,
      reRelease: false,
    });
  }
  for (const h of renderMemo("archives:eligibleHistoricalFilms", () => eligibleHistoricalFilms(s))) {
    if (h.year !== year) continue;
    studioYearGross.set(h.studio, (studioYearGross.get(h.studio) || 0) + (h.gross || 0));
    studioYearCount.set(h.studio, (studioYearCount.get(h.studio) || 0) + 1);
    filmReleases.push({
      title: h.title,
      studio: h.studio,
      genre: h.genre || "Historical",
      gross: h.gross || 0,
      critics: h.critics || 75,
      audience: h.audience || 75,
      isPlayer: false,
      historical: true,
    });
  }
  for (const ch of customHistory) {
    if (ch.category === "Film") {
      const st = ch.studio || playerStudio;
      const gross = Number(ch.boxOffice) || 0;
      studioYearGross.set(st, (studioYearGross.get(st) || 0) + gross);
      studioYearCount.set(st, (studioYearCount.get(st) || 0) + 1);
      filmReleases.push({
        title: ch.title,
        studio: st,
        genre: ch.genre || "Custom",
        gross,
        critics: 80,
        audience: 80,
        isPlayer: st === playerStudio || st === s.studio,
        custom: true,
      });
    }
  }
  filmReleases.sort((a, b) => b.gross - a.gross);

  const tvReleases = [];
  for (const show of s.television?.series || []) {
    const startYear = filmYear(s, show.createdWeek ?? 0);
    const airedSeasons = (show.seasons || []).filter((sn) => {
      const sy = sn.releaseWeek != null ? filmYear(s, sn.releaseWeek) : startYear;
      return sy === year || (sn.status === "Airing" && year === simDate(s).year);
    });
    if (airedSeasons.length || startYear === year) {
      tvReleases.push({
        id: show.id,
        title: show.title,
        studio: playerStudio,
        format: show.format,
        distribution: show.distribution,
        season: show.currentSeason || airedSeasons.length || 1,
        status: show.status,
        rating: show.criticsScore || show.quality || 0,
        revenue: show.totalRevenue || 0,
      });
    }
  }

  const totalYearGross = [...studioYearGross.values()].reduce((a, b) => a + b, 0);

  const rankings = metrics
    .map((m) => {
      const yGross = studioYearGross.get(m.isPlayer ? playerStudio : m.label) ?? (year === simDate(s).year ? m.annualGross : 0);
      const yShare = totalYearGross > 0 ? Number(((100 * yGross) / totalYearGross).toFixed(2)) : (m.annualMarketShare || 0);
      const subCount = m.isPlayer
        ? (s.corporate?.subsidiaries?.length || 0) + (s.companies || []).filter((c) => c.acquired).length + customSubs.filter((l) => l.parentName === s.studio || l.parentName === playerStudio).length
        : customSubs.filter((l) => l.parentName === m.label).length;
      const valuation = m.isPlayer
        ? renderMemo("archives:equityValuation", () => currentEquityValuation(s))
        : Math.round((m.lifetimeBoxOffice || 0) * 0.35 + (m.prestige || 30) * 400);
      return {
        studio: m.isPlayer ? playerStudio : m.label,
        isPlayer: m.isPlayer,
        parent: m.isPlayer ? playerStudio : m.acquired ? playerStudio : parentAtDate(m.label, year, 6),
        executive: m.executive?.name || (m.isPlayer ? s.producer : "Studio President"),
        yearGross: yGross,
        lifetimeBoxOffice: m.lifetimeBoxOffice || 0,
        rolling52WeekGross: m.rolling52WeekGross || 0,
        studioRevenue: m.studioRevenue || 0,
        marketShare: {
          annualShare: yShare,
          rolling52WeekShare: m.rolling52WeekShare ?? m.rollingShare ?? 0,
          lifetimeBoxOffice: m.lifetimeBoxOffice || 0,
          studioRevenue: m.studioRevenue || 0,
          historicalCount: m.historicalRecords?.count || 0,
        },
        filmsReleased: studioYearCount.get(m.isPlayer ? playerStudio : m.label) || 0,
        awards: filmAwardCounts.get(m.isPlayer ? playerStudio : m.label) || (m.isPlayer ? filmAwardCounts.get(s.studio) || 0 : 0),
        valuation,
        subsidiaries: subCount,
      };
    })
    .sort((a, b) => b.yearGross - a.yearGross || b.lifetimeBoxOffice - a.lifetimeBoxOffice)
    .map((row, idx) => ({ rank: idx + 1, ...row }));

  const executiveChanges = [];
  for (const e of s.archives.eventsLog) {
    if (e.year === year && e.category === "Executive") executiveChanges.push(e);
  }
  for (const ex of s.execSuite?.history || []) {
    if (filmYear(s, ex.week ?? 0) === year) {
      executiveChanges.push({
        year,
        week: ex.week ?? s.week,
        studio: playerStudio,
        title: ex.summary || ex.event || "Executive change",
        detail: ex.detail || "",
      });
    }
  }
  for (const ex of s.studioExecutives || []) {
    for (const stint of ex.history || []) {
      if (stint.startYear === year || stint.endYear === year) {
        executiveChanges.push({
          year,
          week: s.week,
          studio: stint.studio || "Industry",
          title: stint.startYear === year
            ? ex.name + " appointed " + (stint.title || "President")
            : ex.name + " departs " + (stint.studio || "studio"),
          detail: stint.title || "",
        });
      }
    }
  }

  const mergersAndAcquisitions = [
    ...s.archives.eventsLog.filter((e) => e.year === year && e.category === "M&A"),
    ...(s.corporate?.subsidiaries || [])
      .filter((sub) => filmYear(s, sub.foundedWeek ?? 0) === year)
      .map((sub) => ({
        year,
        studio: playerStudio,
        title: "Subsidiary formed: " + sub.name,
        detail: sub.kind || "Subsidiary",
      })),
    ...(s.opex?.divestitures || [])
      .filter((d) => filmYear(s, d.week ?? 0) === year)
      .map((d) => ({
        year,
        studio: playerStudio,
        title: "Divested " + d.name,
        detail: "Proceeds $" + (d.proceeds || 0) + "K",
      })),
    ...customHistory
      .filter((h) => h.category === "Acquisition")
      .map((h) => ({
        year,
        studio: h.studio || playerStudio,
        title: h.title,
        detail: h.detail || "",
        custom: true,
      })),
  ];

  const ct = renderMemo("archives:capTable", () => capTable(s));
  const ownershipAndFinancing = {
    founderPct: ct.founderPct,
    investorPct: ct.investorPct,
    publicFloatPct: ct.publicFloatPct,
    isPublic: Boolean(s.ownership?.isPublic),
    ticker: s.ownership?.ticker || null,
    sharePrice: s.ownership?.sharePrice || 0,
    valuation: renderMemo("archives:equityValuation", () => currentEquityValuation(s)),
    bondPrincipal: renderMemo("archives:bondPrincipal", () => activeBondPrincipal(s)),
    roundsInYear: (s.ownership?.rounds || []).filter((r) => filmYear(s, r.week ?? 0) === year),
    lifecycleStage: s.startup?.lifecycle?.stageLabel || "Bootstrapped / Pre-Seed",
    lifecycleStageId: s.startup?.lifecycle?.stage || "pre_seed",
    graduatedFromStartup: Boolean(s.startup?.lifecycle?.graduatedFromStartup),
    lifecycleMilestonesInYear: (s.startup?.lifecycle?.milestones || []).filter((m) => filmYear(s, m.week ?? 0) === year),
    fundingHistoryInYear: (s.startup?.fundingHistory || []).filter((h) => filmYear(s, h.week ?? 0) === year),
    startupFundingInYear: (s.startup?.applications || s.startupFinance?.applications || []).filter((a) => a.approved && filmYear(s, a.week ?? 0) === year),
  };

  const industryMilestones = [
    ...(s.industryEvents?.history || [])
      .filter((ev) => filmYear(s, ev.startWeek ?? ev.week ?? 0) === year)
      .map((ev) => ({
        year,
        title: ev.name || ev.type,
        category: "Industry Event",
        detail: ev.mitigated ? "Mitigated" : (ev.description || "Active shock"),
      })),
    ...(s.startup?.lifecycle?.milestones || [])
      .filter((m) => filmYear(s, m.week ?? 0) === year)
      .map((m) => ({
        year,
        title: m.label || "Corporate Maturity Milestone",
        category: "Lifecycle",
        detail: m.summary || "",
      })),
    ...(s.milestones || [])
      .filter((m) => filmYear(s, m.week ?? 0) === year)
      .map((m) => ({
        year,
        title: m.title || m.label || String(m),
        category: "Studio Milestone",
        detail: "",
      })),
    ...s.archives.eventsLog
      .filter((e) => e.year === year && e.category === "Milestone")
      .map((e) => ({ year, title: e.title, category: e.category, detail: e.detail })),
    ...customHistory
      .filter((h) => h.category === "Milestone" || h.category === "Award")
      .map((h) => ({ year, title: h.title, category: h.category, detail: h.detail || "", custom: true })),
  ];

  const franchisesAndUniverses = {
    franchises: (s.brands || []).filter((b) => !b.deleted).map((b) => ({
      title: b.title,
      entries: (b.films || []).length,
      fatigue: b.fatigue || 0,
      strength: b.strength || 50,
    })),
    universes: (s.universes || []).map((u) => ({
      name: u.name,
      phaseCount: (u.phases || []).length,
      filmCount: (u.films || []).length,
      cohesion: u.cohesion || 0,
    })),
  };

  const isCurrentYear = year === simDate(s).year;
  const startYear = s.year || 2026;
  const yearOffset = year - startYear;
  const afterWeek = yearOffset * 52;
  const endWeek = isCurrentYear ? s.week || 0 : Math.min(s.week || 0, (yearOffset + 1) * 52);
  const auth = isCurrentYear
    ? computeAuthoritativeFinancials(s, { period: "ytd", scope: "consolidated" })
    : computeAuthoritativeFinancials(s, { afterWeek, endWeek, scope: "consolidated" });
  const opex = renderMemo("archives:opexBreakdown", () => computeOpexBreakdown(s));
  const wf = renderMemo("archives:workforceSummary", () => workforceSummary(s));
  const storedReport = (s.empire?.reports || []).find((r) => Number(r.year) === Number(year));
  const bs = isCurrentYear
    ? snapshotYearEndBalanceSheet(s, s.week || 0)
    : reconstructClosedYearBalanceSheet(s, endWeek, storedReport?.financials?.balanceSheet);
  const financials = {
    revenue: auth.incomeStatement.totalRevenue,
    expenses: auth.incomeStatement.totalExpenses,
    opex: opex.annualizedOpex,
    netProfit: auth.incomeStatement.netOperatingIncome,
    financingCashFlow: auth.cashFlow.financingCashFlow,
    investingCashFlow: auth.cashFlow.investingCashFlow,
    cash: auth.cashFlow.closingCash ?? auth.cashFlow.endingCash ?? (s.cash || 0),
    valuation: renderMemo("archives:equityValuation", () => currentEquityValuation(s)),
    assets: bs.assets.total,
    liabilities: bs.liabilities.total,
    equity: bs.equity.netWorth,
    balanceSheet: bs,
  };

  const careerStats = renderMemo("archives:careerStats", () => computeCareerStats(s));
  const career = {
    founder: s.producer,
    totalGross: careerStats.totalGross || 0,
    creditsCount: careerStats.creditsCount || 0,
    awardsWon: careerStats.awardsWon || 0,
    milestones: (s.career?.milestones || []).slice(),
    lifetimeAchievement: Boolean(s.career?.lifetimeAchievement),
    hallOfFame: Boolean(s.career?.hallOfFame),
  };

  return {
    year,
    studio: playerStudio,
    capturedAtWeek: s.week,
    annualRankings: rankings,
    marketShare: rankings.slice(0, 10).map((r) => ({
      studio: r.studio,
      isPlayer: r.isPlayer,
      ...r.marketShare,
    })),
    executiveChanges,
    mergersAndAcquisitions,
    ownershipAndFinancing,
    releases: { films: filmReleases, television: tvReleases },
    awards: { filmAwards: filmAwardRecords, tvAwards: tvAwardRecords },
    industryMilestones,
    franchisesAndUniverses,
    financials,
    workforce: {
      totalEmployees: wf.totalEmployees,
      departmentStaff: wf.departmentStaff,
      departmentHeads: wf.departmentHeads,
      executives: wf.executives,
      president: wf.president,
      outsourcedContractors: wf.outsourcedContractors,
      totalWorkforce: wf.totalWorkforce,
    },
    career,
  };
}

export function captureAnnualArchive(s, targetYear = null) {
  initArchives(s);
  const y = targetYear ?? simDate(s).year;
  const snapshot = buildSnapshotForYear(s, y);
  s.archives.years[y] = snapshot;
  s.archives.lastCapturedYear = y;
  return snapshot;
}

export function fiscalYearBoundsForYear(s, year) {
  const startYear = s.year || 2026;
  const offset = Number(year) - startYear;
  return { afterWeek: offset * 52, endWeek: (offset + 1) * 52, year: Number(year) };
}

function closedYearReportNeedsRepair(s, report, auth, endWeek) {
  const values = report.values || {};
  const snap = report.financials || {};
  const bs = snap.balanceSheet;
  if (values.Revenue !== auth.incomeStatement.totalRevenue) return true;
  if (values.Expenses !== auth.incomeStatement.totalExpenses) return true;
  if (values.Profit !== auth.incomeStatement.netOperatingIncome) return true;
  if (values.Cash !== (auth.cashFlow.closingCash ?? auth.cashFlow.endingCash)) return true;
  if (values["Financing cash flow"] !== auth.cashFlow.financingCashFlow) return true;
  if (values["Investing cash flow"] !== auth.cashFlow.investingCashFlow) return true;
  if (snap.incomeStatement?.totalRevenue !== auth.incomeStatement.totalRevenue) return true;
  if (snap.incomeStatement?.totalExpenses !== auth.incomeStatement.totalExpenses) return true;
  if (snap.cashFlow?.closingCash !== auth.cashFlow.closingCash) return true;
  if (snap.cashFlow?.openingCash !== auth.cashFlow.openingCash) return true;
  if (!bs?.assets) return true;
  if (bs.assets.cash !== (auth.cashFlow.closingCash ?? auth.cashFlow.endingCash) && bs.assets.cash !== ledgerCashAt(s, endWeek)) {
    return true;
  }
  const live = renderMemo("archives:liveBalanceSheet", () => computeBalanceSheet(s));
  const yearEndCash = ledgerCashAt(s, endWeek);
  const looksLive =
    bs.assets.total != null &&
    bs.assets.total === live.assets.total &&
    bs.equity?.netWorth === live.equity.netWorth &&
    yearEndCash !== (s.cash || 0);
  if (looksLive) return true;
  return false;
}

const closedYearViewSheets = new WeakMap();

function stampClosedYearFinancials(s, report, afterWeek, endWeek, extras = {}) {
  report.financials ??= {};
  report.financials.afterWeek = afterWeek;
  report.financials.endWeek = endWeek;
  report.financials.stamp = closedYearLedgerStamp(s, endWeek);
  report.financials.cacheVersion = CLOSED_YEAR_CACHE_VERSION;
  if (extras.incomeStatement) report.financials.incomeStatement = extras.incomeStatement;
  if (extras.cashFlow) report.financials.cashFlow = extras.cashFlow;
  if (extras.balanceSheet) report.financials.balanceSheet = extras.balanceSheet;
}

function rememberClosedYearView(report, viewBalanceSheet) {
  if (report && viewBalanceSheet) closedYearViewSheets.set(report, viewBalanceSheet);
  return viewBalanceSheet;
}

export function closedYearViewBalanceSheet(report) {
  return report ? closedYearViewSheets.get(report) || null : null;
}

export function ensureClosedYearFinancials(s, report, { allowOpenYear = false } = {}) {
  if (!s?.empire || !report) return report?.financials || null;
  const { afterWeek, endWeek } = fiscalYearBoundsForYear(s, report.year);
  if (!(endWeek <= (s.week || 0)) && !allowOpenYear) return report.financials || null;
  if (closedYearFinancialsCacheValid(s, report, afterWeek, endWeek)) {
    if (!closedYearViewSheets.has(report)) {
      rememberClosedYearView(
        report,
        reconstructClosedYearBalanceSheet(s, endWeek, report.financials.balanceSheet),
      );
    }
    return report.financials;
  }

  const auth = computeAuthoritativeFinancials(s, { afterWeek, endWeek, scope: "consolidated" });
  const needsRepair = closedYearReportNeedsRepair(s, report, auth, endWeek);
  if (needsRepair) {
    report.values ??= {};
    report.values.Revenue = auth.incomeStatement.totalRevenue;
    report.values.Expenses = auth.incomeStatement.totalExpenses;
    report.values.Profit = auth.incomeStatement.netOperatingIncome;
    report.values["Financing cash flow"] = auth.cashFlow.financingCashFlow;
    report.values["Investing cash flow"] = auth.cashFlow.investingCashFlow;
    report.values.Cash = auth.cashFlow.closingCash ?? auth.cashFlow.endingCash;
  }
  const balanceSheet = reconstructClosedYearBalanceSheet(
    s,
    endWeek,
    report.financials?.balanceSheet,
  );
  stampClosedYearFinancials(s, report, afterWeek, endWeek, {
    incomeStatement: auth.incomeStatement,
    cashFlow: auth.cashFlow,
    balanceSheet: needsRepair ? balanceSheet : report.financials?.balanceSheet || balanceSheet,
  });
  rememberClosedYearView(report, balanceSheet);
  if (needsRepair && s.archives?.years?.[report.year]) {
    s.archives.years[report.year] = buildSnapshotForYear(s, Number(report.year));
  }
  return report.financials;
}

export function repairClosedAnnualReports(s) {
  if (!s?.empire) return s;
  initArchives(s);
  s.empire.reports ??= [];
  beginRenderCache();
  try {
    const endWeeks = s.empire.reports.map((r) => fiscalYearBoundsForYear(s, r.year).endWeek);
    withClosedYearStampBatch(s, endWeeks, () => {
      for (const report of s.empire.reports) {
        ensureClosedYearFinancials(s, report);
      }
    });
  } finally {
    endRenderCache();
  }
  return s;
}

export function getArchiveYear(s, year) {
  initArchives(s);
  const y = Number(year);
  check(Number.isFinite(y) && y >= 1900 && y <= 2500, "Invalid archive year");
  if (s.archives.years[y]) return s.archives.years[y];
  return buildSnapshotForYear(s, y);
}

export function listArchiveYears(s) {
  initArchives(s);
  const set = new Set();
  for (const k of Object.keys(s.archives.years)) set.add(Number(k));
  set.add(simDate(s).year);
  if (s.year) set.add(s.year);
  for (const h of s.sandboxWorld?.customHistory || []) {
    if (Number.isFinite(Number(h.year))) set.add(Number(h.year));
  }
  for (const h of eligibleHistoricalFilms(s)) {
    if (Number.isFinite(Number(h.year))) set.add(Number(h.year));
  }
  return [...set].sort((a, b) => b - a);
}

export function compareStudiosAcrossYears(s, studioNames, opts = {}) {
  initArchives(s);
  const { fromYear = null, toYear = null } = opts;
  const names = (Array.isArray(studioNames) ? studioNames : [studioNames])
    .map((x) => String(x || "").trim())
    .filter(Boolean);
  check(names.length >= 2, "Select at least 2 studios to compare");

  let years = listArchiveYears(s).sort((a, b) => a - b);
  if (fromYear != null) years = years.filter((y) => y >= Number(fromYear));
  if (toYear != null) years = years.filter((y) => y <= Number(toYear));
  if (!years.length) years = [simDate(s).year];

  const snapshots = years.map((y) => getArchiveYear(s, y));
  const studiosOut = names.map((studioLabel) => {
    let totalBoxOffice = 0;
    let totalReleases = 0;
    let totalAwards = 0;
    let latestValuation = 0;
    let latestSubsidiaries = 0;
    let latestParent = studioLabel;
    const shareSamples = [];
    const series = [];

    for (const snap of snapshots) {
      const row = snap.annualRankings.find((r) => r.studio.toLowerCase() === studioLabel.toLowerCase());
      if (row) {
        totalBoxOffice += row.yearGross || 0;
        totalReleases += row.filmsReleased || 0;
        totalAwards += row.awards || 0;
        latestValuation = row.valuation || latestValuation;
        latestSubsidiaries = row.subsidiaries || 0;
        latestParent = row.parent || latestParent;
        shareSamples.push(row.marketShare?.annualShare || 0);
        series.push({
          year: snap.year,
          rank: row.rank,
          boxOffice: row.yearGross || 0,
          marketShare: row.marketShare?.annualShare || 0,
          releases: row.filmsReleased || 0,
          awards: row.awards || 0,
          valuation: row.valuation || 0,
          subsidiaries: row.subsidiaries || 0,
        });
      } else {
        series.push({
          year: snap.year,
          rank: null,
          boxOffice: 0,
          marketShare: 0,
          releases: 0,
          awards: 0,
          valuation: 0,
          subsidiaries: 0,
        });
      }
    }
    const avgMarketShare = shareSamples.length
      ? Number((shareSamples.reduce((a, b) => a + b, 0) / shareSamples.length).toFixed(2))
      : 0;
    return {
      studio: studioLabel,
      parent: latestParent,
      totalBoxOffice,
      avgMarketShare,
      totalReleases,
      totalAwards,
      valuation: latestValuation,
      subsidiaries: latestSubsidiaries,
      series,
    };
  });

  return { years, studios: studiosOut };
}

export function archiveWeek(s) {
  initArchives(s);
  if (s.week > 0 && s.week % 52 === 0) {
    const completedYear = s.year + Math.floor((s.week - 1) / 52);
    captureAnnualArchive(s, completedYear);
  }
}
