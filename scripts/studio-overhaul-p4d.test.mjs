import { genericActors } from "../work/studio-empire/generic-actors.js";
import { roster } from "../work/studio-empire/roster.js";
import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  initArchives,
  captureAnnualArchive,
  getArchiveYear,
  listArchiveYears,
  compareStudiosAcrossYears,
  publishBacklotEvent,
  searchBacklotArticles,
  BACKLOT_TOPICS,
} from "../work/studio-empire/archives.js";
import {
  buildCorporateStructureTree,
  buildExecutiveOrgChart,
  buildOwnershipSummary,
  buildConsolidatedSummary,
  buildProductionCapacityOverview,
  buildCorporateCommitments,
  buildUnifiedReleaseCalendar,
  queryProductionsTable,
  managementBulkAction,
} from "../work/studio-empire/management.js";
import {
  SANDBOX_CONTROLS,
  CLASSIC_FILM_DISABLED_CONTROLS,
  setSandboxControl,
  toggleClassicFilmMode,
  createCustomCompany,
  assignCustomExecutive,
  establishSubsidiaryLink,
  configureCustomOwnership,
  addFictionalHistoryEntry,
} from "../work/studio-empire/sandbox-p4d.js";
const EXPECTED_TALENT = roster.Writer.length + roster.Director.length + roster.Actor.length + genericActors.length;

const makeGame = (opts = {}) =>
  create(
    {
      studio: "Apex Pictures",
      producer: "Austin Buhl",
      year: 2026,
      cash: 150000,
      level: 1,
      mode: "Sandbox",
      rivals: 20,
      ...opts,
    },
    4242,
  );

test("1. Studio Archives: year-by-year snapshot capture, multi-studio comparison & expanded Backlot", () => {
  let s = makeGame();
  // Create a film and a TV series so both appear in archive snapshots
  s = command(s, "create", { title: "Starfall", genre: "Sci-Fi", premise: "Deep space", budget: 25000 });
  s = command(s, "createTvSeries", {
    title: "Orbit Desk",
    format: "Streaming Original",
    distribution: "Own Streaming",
    cadence: "Weekly",
    episodes: 8,
    budgetPerEpisode: 1200,
  });
  // Advance 52 weeks to trigger automatic year-end snapshot
  for (let i = 0; i < 13; i++) {
    s = command(s, "advance", { weeks: 4 });
  }
  assert.ok(s.archives.years[2026], "Automatic year-end snapshot for 2026 must be recorded");
  const snap = getArchiveYear(s, 2026);
  assert.ok(snap.annualRankings.length >= 21, "Rankings must cover player + all 20 studios");
  assert.ok(snap.marketShare.length > 0, "Market share summary must be populated");
  assert.ok(snap.ownershipAndFinancing.founderPct > 0, "Ownership & financing snapshot present");
  assert.ok(snap.releases.television.some((t) => t.title === "Orbit Desk"), "TV season captured in archive");
  assert.ok(typeof snap.financials.revenue === "number" && typeof snap.financials.opex === "number");
  assert.equal(snap.career.founder, "Austin Buhl");

  // Multi-studio side-by-side comparison
  const studioB = s.companies[0].label;
  const studioC = s.companies[1].label;
  const cmp = compareStudiosAcrossYears(s, [s.studio, studioB, studioC], { fromYear: 2024, toYear: 2026 });
  assert.equal(cmp.studios.length, 3);
  assert.equal(cmp.studios[0].studio, s.studio);
  assert.ok(cmp.years.includes(2026));

  // Expanded Backlot categorization & search
  publishBacklotEvent(s, {
    section: "Business",
    topic: "Funding & Markets",
    angle: "ipo-launch",
    headline: "Apex Pictures files S-1 for landmark IPO",
    body: ["Apex Pictures enters public markets after blockbuster growth."],
  });
  publishBacklotEvent(s, {
    section: "Awards",
    topic: "Television & Emmys",
    angle: "emmy-sweep",
    headline: "Orbit Desk sweeps Television Academy Emmy Awards",
    body: ["Showrunner acclaimed for season finale."],
  });
  assert.ok(BACKLOT_TOPICS.includes("Funding & Markets"));
  const ipoHits = searchBacklotArticles(s, { query: "IPO", topic: "Funding & Markets" });
  assert.ok(ipoHits.length >= 1 && ipoHits[0].headline.includes("IPO"));
  const tvHits = searchBacklotArticles(s, { topic: "Television & Emmys" });
  assert.ok(tvHits.length >= 1 && tvHits[0].headline.includes("Orbit Desk"));
});

test("2. Management Hub: corporate tree, org chart, unified Film+TV+IP calendar, capacity, pagination & bulk ops", () => {
  let s = makeGame({ cash: 500000 });
  // Seed 24 films to verify 20-row pagination
  for (let i = 1; i <= 24; i++) {
    s = command(s, "create", { title: "Slate Film " + String(i).padStart(2, "0"), genre: "Action", premise: "Action " + i, budget: 5000 });
  }
  s = command(s, "createTvSeries", {
    title: "Metro Nights",
    format: "Ongoing Series",
    distribution: "Broadcast/Cable",
    cadence: "Weekly",
    episodes: 10,
    budgetPerEpisode: 600,
  });
  s = command(s, "commissionOriginalIp", { title: "Neon Ronin", genre: "Sci-Fi", medium: "Graphic Novel" });
  const ipId = s.ipPortfolio.entries[s.ipPortfolio.entries.length - 1].id;
  s = command(s, "licenseIpDeal", { ipId, category: "video_game", territory: "Worldwide", exclusive: true, termWeeks: 104 });

  const tree = buildCorporateStructureTree(s);
  assert.equal(tree.parentName, "Apex Pictures");
  assert.equal(tree.president, "Austin Buhl");

  const org = buildExecutiveOrgChart(s);
  assert.equal(org.president.name, "Austin Buhl");
  assert.ok(org.cSuite.length >= 6);
  assert.equal(org.departmentHeads.length, 10);

  const own = buildOwnershipSummary(s);
  assert.ok(own.founderPct > 0);
  const cons = buildConsolidatedSummary(s);
  assert.ok(cons.statements.consolidated);
  const cap = buildProductionCapacityOverview(s);
  assert.ok(typeof cap.filmingCapacity === "number");
  const comm = buildCorporateCommitments(s);
  assert.ok(comm.ipLicenses.length >= 1, "Active IP license tracked in commitments");

  // Unified calendar with pagination (20/page)
  const calP1 = buildUnifiedReleaseCalendar(s, { page: 1, pageSize: 20 });
  const calP2 = buildUnifiedReleaseCalendar(s, { page: 2, pageSize: 20 });
  assert.equal(calP1.items.length, 20);
  assert.ok(calP2.items.length >= 6, "24 films + 1 TV + 1 IP drop = 26 items -> 6 on page 2");
  assert.equal(calP1.totalPages, 2);
  const tvOnly = buildUnifiedReleaseCalendar(s, { type: "TV Season" });
  assert.equal(tvOnly.total, 1);
  const ipOnly = buildUnifiedReleaseCalendar(s, { type: "IP Drop" });
  assert.equal(ipOnly.total, 1);

  // Paginated productions table & search
  const prodSearch = queryProductionsTable(s, { query: "Metro Nights", kind: "TV" });
  assert.equal(prodSearch.total, 1);

  // Bulk operations: shelve, unshelve, marketing boost, department outsource
  const filmIds = s.films.slice(0, 3).map((f) => f.id);
  const shRes = managementBulkAction(s, { op: "bulkShelve", filmIds });
  assert.equal(shRes.count, 3);
  assert.ok(s.films.slice(0, 3).every((f) => f.stage === "Shelved"));
  const unRes = managementBulkAction(s, { op: "bulkUnshelve", filmIds });
  assert.equal(unRes.count, 3);
  assert.ok(s.films.slice(0, 3).every((f) => f.stage !== "Shelved"));
  const mktRes = managementBulkAction(s, { op: "bulkMarketingBoost", filmIds, boostCost: 300 });
  assert.equal(mktRes.count, 3);
  const deptRes = managementBulkAction(s, { op: "bulkDepartmentMode", departmentIds: ["marketing", "finance_accounting"], mode: "outsource" });
  assert.equal(deptRes.count, 2);
  assert.equal(s.opex.departments.marketing.outsourced, true);
});

test("3. Sandbox Expansion: all 10 independent controls & Classic Film-Focused Mode toggle", () => {
  let s = makeGame();
  assert.equal(SANDBOX_CONTROLS.length, 10, "Must expose exactly 10 independent sandbox controls");
  for (const ctrl of SANDBOX_CONTROLS) {
    setSandboxControl(s, ctrl.id, false);
    assert.equal(s.sandboxConfig.controls[ctrl.id], false);
    assert.equal(s.rules[ctrl.ruleOff], true);
    setSandboxControl(s, ctrl.id, true);
    assert.equal(s.sandboxConfig.controls[ctrl.id], true);
    assert.equal(s.rules[ctrl.ruleOff], false);
  }

  // Classic Film-Focused Mode toggle on & off
  toggleClassicFilmMode(s, true);
  assert.equal(s.sandboxConfig.classicFilmMode, true);
  assert.equal(s.rules.noOpex, true);
  for (const cid of CLASSIC_FILM_DISABLED_CONTROLS) {
    assert.equal(s.sandboxConfig.controls[cid], false);
  }
  toggleClassicFilmMode(s, false);
  assert.equal(s.sandboxConfig.classicFilmMode, false);
  assert.equal(s.rules.noOpex, false);
  for (const cid of CLASSIC_FILM_DISABLED_CONTROLS) {
    assert.equal(s.sandboxConfig.controls[cid], true);
  }
});

test("4. Custom Sandbox World Builder: company, executive, subsidiary link, cap table & fictional history", () => {
  let s = makeGame();
  const co = createCustomCompany(s, {
    companyName: "Nova Reel Studios",
    foundingYear: 1998,
    cash: 80000,
    specialty: "Animation",
    parentCompany: s.studio,
  });
  assert.equal(co.name, "Nova Reel Studios");
  assert.ok(s.companies.some((c) => c.label === "Nova Reel Studios" && c.acquired));

  const ex = assignCustomExecutive(s, {
    studioName: "Nova Reel Studios",
    execName: "Elena Vance",
    role: "COO",
    skill: 94,
    salary: 1200,
  });
  assert.equal(ex.execName, "Elena Vance");

  const secondRival = s.companies[0].label;
  const link = establishSubsidiaryLink(s, {
    parentName: s.studio,
    childName: secondRival,
    ownershipPct: 80,
  });
  assert.equal(link.ownershipPct, 80);
  assert.ok(s.corporate.subsidiaries.some((sub) => sub.name === secondRival));

  const holders = configureCustomOwnership(s, {
    holders: [
      { name: "Austin Buhl", category: "Founder", pct: 70 },
      { name: "Apex Ventures", category: "Venture Capital", pct: 20 },
      { name: "Public Float", category: "Public Float", pct: 10 },
    ],
  });
  assert.equal(holders.length, 3);
  assert.equal(buildOwnershipSummary(s).founderPct, 70);

  const hist = addFictionalHistoryEntry(s, {
    year: 1999,
    category: "Film",
    title: "Solaris Dawn",
    studio: "Nova Reel Studios",
    detail: "Breakout animated blockbuster",
    boxOffice: 650000,
  });
  assert.equal(hist.year, 1999);
  assert.ok(listArchiveYears(s).includes(1999));
  const snap1999 = getArchiveYear(s, 1999);
  assert.ok(snap1999.releases.films.some((f) => f.title === "Solaris Dawn" && f.gross === 650000));
});

test("5. Idempotent pre-Phase-4D save migration preserves talent IDs (0..1649), Phase 4A-4C state & RNG", () => {
  const s = makeGame({ mode: "Career" });
  const peopleBefore = s.people.map((p) => p.id);
  const seedBefore = s.seed;
  const opexBefore = JSON.stringify(s.opex);
  const ownershipBefore = JSON.stringify(s.ownership);
  const tvBefore = JSON.stringify(s.television);
  const careerBefore = JSON.stringify(s.career);

  // Strip Phase 4D fields to simulate a pre-Phase-4D save
  delete s.archives;
  delete s.sandboxConfig;
  delete s.sandboxWorld;

  migrate(s);
  assert.ok(s.archives && typeof s.archives.years === "object");
  assert.ok(s.sandboxConfig && Object.keys(s.sandboxConfig.controls).length === 10);
  assert.ok(s.sandboxWorld && Array.isArray(s.sandboxWorld.customHistory));
  assert.equal(s.seed, seedBefore, "RNG seed must not be mutated by migration");
  assert.equal(s.people.length, EXPECTED_TALENT);
  assert.deepEqual(s.people.map((p) => p.id), peopleBefore, "Talent IDs 0..1649 preserved");
  assert.equal(JSON.stringify(s.opex), opexBefore);
  assert.equal(JSON.stringify(s.ownership), ownershipBefore);
  assert.equal(JSON.stringify(s.television), tvBefore);
  assert.equal(JSON.stringify(s.career), careerBefore);

  // Second migration pass must be completely idempotent
  const afterFirst = JSON.stringify({ archives: s.archives, sandboxConfig: s.sandboxConfig, sandboxWorld: s.sandboxWorld });
  migrate(s);
  const afterSecond = JSON.stringify({ archives: s.archives, sandboxConfig: s.sandboxConfig, sandboxWorld: s.sandboxWorld });
  assert.equal(afterSecond, afterFirst);
  assert.equal(s.seed, seedBefore);
});
