import { syncStreamingPlatforms } from "./streamers.js";
import { syncAcquiredLibrary } from "./acquired-library.js";
import { repairAgreements } from "./agreements.js";
import { rivals, populate, genres } from "./world.js";
import { initHistoricalStudios, historicalValuationScale, simDate } from "./history.js";
import { initRivalCapital } from "./live-historical.js";
import { ensureAllPersonRoles } from "./talent.js";
import { initEmpire } from "./empire.js";
import { initPress } from "./editor.js";
import { initFacilities, initProducers, calibrateHistoricalRoster } from "./production.js";
import { initUniverses } from "./universes.js";
import { initCorporate, sanitizeSubsidiaryTags, ensureStudioIdentity, backfillFilmReleaseLabels } from "./corporate.js";
import { migrateAcquiredFranchises } from "./franchise-names.js";
import { initCareer, reconcileFounderAwardWins } from "./career.js";
import { initPersonalCredit } from "./personal-credit.js";
import { repairFounderCast } from "./casting.js";
import { initIndustryEvents } from "./events.js";
import { initRealEstate } from "./realestate.js";
import { initNovux } from "./novux.js";
import { initMoonshots } from "./moonshots.js";
import { initIpPortfolio, syncIpPortfolio } from "./ip.js";
import { initTelevision } from "./tv.js";
import { initOwnership } from "./ownership.js";
import { initExecSuite } from "./executives-p4c.js";
import { initStartupFinance } from "./startup-finance.js";
import { initOpex } from "./opex.js";
import { initCorporateLife } from "./corporate-life.js";
import { initArchives, repairClosedAnnualReports } from "./archives.js";
import { initSandboxExpansion } from "./sandbox-p4d.js";
import { initSlatePresentations } from "./slate-presentation.js";
import { migrateDistribution } from "./distribution.js";
import { migrateFestival } from "./festival.js";
import { migrateStreamingLicenses } from "./streaming-licenses.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { migrateAudiences } from "./audience.js";
import { migrateStaffProducers } from "./staff-producers.js";
// Existing five festivals stay in their original index order so saved submissions keep working.
export const festivalCatalog = [
  { label: "Sundance Film Festival", week: 3, prestige: 75, genre: "Drama", max: 5000, tier: "major", founded: 1978, region: "United States" },
  { label: "SXSW Film Festival", week: 10, prestige: 58, genre: "Horror", max: 12000, tier: "mid", founded: 1994, region: "United States" },
  { label: "Cannes Film Festival", week: 19, prestige: 98, genre: "Drama", max: Infinity, tier: "major", founded: 1946, region: "France" },
  { label: "Venice International Film Festival", week: 34, prestige: 91, genre: "Thriller", max: Infinity, tier: "major", founded: 1932, region: "Italy" },
  { label: "Toronto International Film Festival", week: 36, prestige: 83, genre: "Comedy", max: Infinity, tier: "major", founded: 1976, region: "Canada" },
  { label: "Berlin International Film Festival", week: 6, prestige: 90, genre: "Drama", max: Infinity, tier: "major", founded: 1951, region: "Germany" },
  { label: "Tribeca Festival", week: 16, prestige: 62, genre: "Drama", max: 15000, tier: "mid", founded: 2002, region: "United States" },
  { label: "Telluride Film Festival", week: 35, prestige: 88, genre: "Drama", max: Infinity, tier: "mid", founded: 1974, region: "United States" },
  { label: "International Film Festival Rotterdam", week: 4, prestige: 64, genre: "Drama", max: 8000, tier: "small", founded: 1972, region: "Netherlands" },
  { label: "Locarno Film Festival", week: 31, prestige: 70, genre: "Drama", max: 10000, tier: "small", founded: 1946, region: "Switzerland" },
  { label: "Busan International Film Festival", week: 39, prestige: 72, genre: "Drama", max: 12000, tier: "small", founded: 1996, region: "South Korea" },
  { label: "Fantastic Fest", week: 38, prestige: 55, genre: "Horror", max: 8000, tier: "small", founded: 2005, region: "United States" },
  { label: "AFI Fest", week: 44, prestige: 68, genre: "Drama", max: Infinity, tier: "small", founded: 1987, region: "United States" },
];
export const festivals = festivalCatalog.map((f) => [f.label, f.week, f.prestige, f.genre, f.max]);
export const festivalByLabel = (label) => festivalCatalog.find((f) => f.label === label) || null;
export function festivalsOpenInYear(year) {
  return festivals.filter((f) => {
    const meta = festivalByLabel(f[0]);
    return !meta?.founded || year >= meta.founded;
  });
}
export function festivalOpenInYear(label, year) {
  const meta = festivalByLabel(label);
  return Boolean(meta && year >= (meta.founded || 0));
}
export const conventions = [
  ["CinemaCon", 14, 90],
  ["San Diego Comic-Con", 28, 160],
  ["New York Comic Con", 40, 110],
];
export const shows = [
  ["Golden Globe Awards", 1],
  ["Critics Choice Awards", 4],
  ["People's Choice Awards", 6],
  ["Screen Actors Guild Awards", 7],
  ["Golden Raspberry Awards", 8],
  ["Academy Awards", 10],
];
export const showWeek = (year, index) =>
  shows[index][1] + (index === 5 ? year % 2 : 0);
export function annual(year, startYear = null) {
  const rows = [];
  function add(type, label, w) {
    rows.push({ type, label, week: year * 52 + w });
  }
  const calendarYear = startYear == null ? null : startYear + year;
  for (const [label, w] of festivals) {
    if (calendarYear != null && !festivalOpenInYear(label, calendarYear)) continue;
    add("Deadline", label, w - 1);
    add("Festival", label, w);
  }
  for (const [label, w] of conventions) add("Convention", label, w);
  if (year)
    for (const [i, [label]] of shows.entries()) {
      const w = showWeek(year, i);
      add("Nominations", label, w - 1);
      add("Ceremony", label, w);
    }
  for (const [label, w] of [
    ["Super Bowl", 5],
    ["Summer openings", 20],
    ["Halloween", 42],
    ["Thanksgiving", 46],
    ["Holiday releases", 49],
    ["Awards eligibility closes", 51],
  ])
    add("Season", label, w);
  return rows.sort((a, b) => a.week - b.week);
}
export function releases(s) {
  return s.rules?.noReleases || s.rules?.noStudios
    ? s.films
    : [...s.films, ...s.competition];
}
export function agenda(s) {
  const y = Math.floor(s.week / 52),
    rows = [...annual(y, s.year), ...annual(y + 1, s.year)];
  function add(type, label, week) {
    if (week >= s.week) rows.push({ type, label, week });
  }
  for (const f of releases(s)) {
    add("Release", f.title, f.release);
    if (
      !f.release &&
      f.stage !== "Cancelled" &&
      !isSoldStudioFilm(f) &&
      !s.plans.some((r) => r.film === f.id)
    )
      add(f.announced ? "Announced" : "Tentative", f.title, f.targetWeek);
    if (f.left && f.stage !== "Scheduled")
      add("Production", f.title + " · " + f.stage, f.left + s.week);
    for (const a of f.spots || [])
      add("Marketing", f.title + " · " + a.kind, a.week);
    for (const a of f.deals || [])
      add("Expiration", f.title + " · " + a.channel, a.end);
  }
  for (const a of s.agreements || [])
    if (a.status === "Active") {
      const person = s.people[a.person].name;
      add("Agreement", person + " · starts", a.start);
      add("Expiration", person + " · talent agreement", a.end);
    }
  for (const r of s.plans) if (!r.closed) add("Roadmap", r.title, r.due);
  return rows.filter((x) => x.week >= s.week).sort((a, b) => a.week - b.week);
}
export function migrate(s) {
  if (s) sanitizeSubsidiaryTags(s);
  if (s) s.agreements ??= [];
  if (s?.people) ensureAllPersonRoles(s);
  if (s) s.mode ??= "Career";
  if (s) ensureStudioIdentity(s);
  if (!s) return s;
  const defaults = [
    "Juniper",
    "Silver City",
    "Orbit",
    "Vesper",
    "Beacon",
    "Night Ferry",
  ];
  s.companies?.forEach((company, i) => {
    const old = defaults[i] ?? "Lot " + (i + 1);
    if (!rivals[i] || company.label !== old || company.manual) return;
    company.label = rivals[i];
    const network = s.empire?.networks[i];
    if (network?.name.startsWith(old + " "))
      network.name = rivals[i] + network.name.slice(old.length);
    for (const ip of s.empire?.ips || [])
      if (ip.holder === old) ip.holder = rivals[i];
  });
  if (Array.isArray(s.demand) && s.demand.length < genres.length) {
    while (s.demand.length < genres.length) {
      const idx = s.demand.length;
      s.demand.push(80 + (((s.seed + idx * 2654435761) >>> ((idx % 7) * 4)) % 41));
    }
  }
  if (s.version === 2) {
    if (s.people.length) populate(s);
    initPress(s);
    initEmpire(s);
    initFacilities(s);
    initProducers(s);
    calibrateHistoricalRoster(s);
    initUniverses(s);
    initCorporate(s);
    syncAcquiredLibrary(s);
    initHistoricalStudios(s);
    initRivalCapital(s, historicalValuationScale(simDate(s).year));
  syncStreamingPlatforms(s);
    initCareer(s);
    initPersonalCredit(s);
    repairFounderCast(s);
    initIndustryEvents(s);
    initRealEstate(s);
    initNovux(s);
    initMoonshots(s);
    initIpPortfolio(s);
    syncIpPortfolio(s);
    initTelevision(s);
    initOwnership(s);
    initExecSuite(s);
    initStartupFinance(s);
    initOpex(s);
    initCorporateLife(s);
    initArchives(s);
    initSandboxExpansion(s);
    initSlatePresentations(s);
    repairAgreements(s);
    migrateAcquiredFranchises(s);
    migrateDistribution(s);
    migrateFestival(s);
    migrateStreamingLicenses(s);
    migrateAudiences(s);
    migrateStaffProducers(s);
    reconcileFounderAwardWins(s);
    repairClosedAnnualReports(s);
    backfillFilmReleaseLabels(s);
    return s;
  }
  if (s.version !== 1) throw Error("Incompatible save");
  Object.assign(s, {
    version: 2,
    trust: 50,
    exhibitors: 0,
    plans: [],
    characters: [],
    canon: [],
    ceremonies: [],
    markets: [],
    presentations: [],
    records: {},
    milestones: [],
    archive: s.news.slice().reverse(),
    ties: {},
  });
  for (const p of s.people)
    if (p.role === "Actor") p.category ??= p.id % 2 ? "Actress" : "Actor";
  s.companies.forEach((c) => {
    c.prestige = c.prestige || 30;
  });
  for (const [i, x] of s.competition.entries()) {
    x.id = -1 - i;
    x.budget = Math.round(x.power * 0.8);
    x.cost = x.budget;
    x.revenue = Math.round((x.dom + x.int) * 0.45);
    x.quality = x.critics = x.audienceScore = 55;
  }
  for (const f of s.films)
    if (f.stage === "Library" && f.license > s.week) f.legacyUntil = f.license;
  if (s.people.length) populate(s);
  initPress(s);
  initEmpire(s);
  initFacilities(s);
  initProducers(s);
  calibrateHistoricalRoster(s);
  initUniverses(s);
  initCorporate(s);
  syncAcquiredLibrary(s);
  initHistoricalStudios(s);
  initRivalCapital(s, historicalValuationScale(simDate(s).year));
  syncStreamingPlatforms(s);
  initCareer(s);
  initPersonalCredit(s);
  repairFounderCast(s);
  initIndustryEvents(s);
  initRealEstate(s);
  initNovux(s);
  initMoonshots(s);
  initIpPortfolio(s);
  syncIpPortfolio(s);
  initTelevision(s);
  initOwnership(s);
  initExecSuite(s);
  initStartupFinance(s);
  initOpex(s);
  initCorporateLife(s);
  initArchives(s);
  initSandboxExpansion(s);
  initSlatePresentations(s);
  repairAgreements(s);
    migrateAcquiredFranchises(s);
  migrateDistribution(s);
  migrateFestival(s);
  migrateStreamingLicenses(s);
  migrateAudiences(s);
  migrateStaffProducers(s);
  reconcileFounderAwardWins(s);
  repairClosedAnnualReports(s);
  backfillFilmReleaseLabels(s);
  return s;
}
