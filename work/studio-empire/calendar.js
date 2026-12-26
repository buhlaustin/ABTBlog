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
import { initCorporate, sanitizeSubsidiaryTags } from "./corporate.js";
import { migrateAcquiredFranchises } from "./franchise-names.js";
import { initCareer } from "./career.js";
import { repairFounderCast } from "./casting.js";
import { initIndustryEvents } from "./events.js";
import { initRealEstate } from "./realestate.js";
import { initNovux } from "./novux.js";
import { initIpPortfolio } from "./ip.js";
import { initTelevision } from "./tv.js";
import { initOwnership } from "./ownership.js";
import { initExecSuite } from "./executives-p4c.js";
import { initStartupFinance } from "./startup-finance.js";
import { initOpex } from "./opex.js";
import { initCorporateLife } from "./corporate-life.js";
import { initArchives } from "./archives.js";
import { initSandboxExpansion } from "./sandbox-p4d.js";
import { initSlatePresentations } from "./slate-presentation.js";
import { migrateDistribution } from "./distribution.js";
export const festivals = [
  ["Sundance Film Festival", 3, 75, "Drama", 5000],
  ["SXSW Film Festival", 10, 58, "Horror", 12000],
  ["Cannes Film Festival", 19, 98, "Drama", Infinity],
  ["Venice International Film Festival", 34, 91, "Thriller", Infinity],
  ["Toronto International Film Festival", 36, 83, "Comedy", Infinity],
];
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
export function annual(year) {
  const rows = [];
  function add(type, label, w) {
    rows.push({ type, label, week: year * 52 + w });
  }
  for (const [label, w] of festivals) {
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
    rows = [...annual(y), ...annual(y + 1)];
  function add(type, label, week) {
    if (week >= s.week) rows.push({ type, label, week });
  }
  for (const f of releases(s)) {
    add("Release", f.title, f.release);
    if (
      !f.release &&
      f.stage !== "Cancelled" &&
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
    repairFounderCast(s);
    initIndustryEvents(s);
    initRealEstate(s);
    initNovux(s);
    initIpPortfolio(s);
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
  repairFounderCast(s);
  initIndustryEvents(s);
  initRealEstate(s);
  initNovux(s);
  initIpPortfolio(s);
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
  return s;
}
