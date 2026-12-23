// Phase 4D UI: Studio Archives, Executive Management Hub & Sandbox Expansion
import {
  BACKLOT_TOPICS,
  listArchiveYears,
  getArchiveYear,
  compareStudiosAcrossYears,
  searchBacklotArticles,
} from "./archives.js";
import {
  buildCorporateStructureTree,
  buildExecutiveOrgChart,
  buildOwnershipSummary,
  buildConsolidatedSummary,
  buildProductionCapacityOverview,
  buildCorporateCommitments,
  buildUnifiedReleaseCalendar,
  queryProductionsTable,
  buildHistoricalAndCareerSummary,
} from "./management.js";
import {
  SANDBOX_CONTROLS,
  initSandboxExpansion,
} from "./sandbox-p4d.js";
import { simDate } from "./history.js";
import { sections } from "./editor.js";
import { slateArchiveSection } from "./slate-presentation-ui.js";
import { initCorporateLife, isCorporateLifeEnabled } from "./corporate-life.js";

export function studioArchivesPanel(s, state, h) {
  const { panel, stats, table, select, btn, form, field, esc, money } = h;
  const years = listArchiveYears(s);
  const selectedYear = state.archiveYear && years.includes(+state.archiveYear) ? +state.archiveYear : (years[0] ?? simDate(s).year);
  const snap = getArchiveYear(s, selectedYear);

  const allStudioNames = snap.annualRankings.map((r) => r.studio);
  const cmpA = state.compareA && allStudioNames.includes(state.compareA) ? state.compareA : (allStudioNames[0] || s.studio);
  const cmpB = state.compareB && allStudioNames.includes(state.compareB) ? state.compareB : (allStudioNames[1] || allStudioNames[0] || s.studio);
  const cmpC = state.compareC && allStudioNames.includes(state.compareC) ? state.compareC : "";
  const cmpList = [cmpA, cmpB, cmpC].filter((x, i, a) => x && a.indexOf(x) === i);
  const comparison = cmpList.length >= 2 ? compareStudiosAcrossYears(s, cmpList) : null;

  const yearControls =
    '<div class="row">' +
    select("Inspect Year", "archiveYear", years.map((y) => [y, String(y)]), selectedYear) +
    btn("Capture Current Year Snapshot", "captureArchiveNow", "", "gold") +
    "</div>";

  const rankingsHtml = table(
    "Rank|Studio|Parent|Year Gross|Annual Share|Lifetime BO|Releases|Awards|Valuation|Subs",
    snap.annualRankings.slice(0, 25).map((r) => [
      "#" + r.rank,
      (r.isPlayer ? "★ " : "") + esc(r.studio),
      esc(r.parent),
      money(r.yearGross),
      (r.marketShare?.annualShare ?? 0).toFixed(2) + "%",
      money(r.lifetimeBoxOffice),
      r.filmsReleased,
      r.awards,
      money(r.valuation),
      r.subsidiaries,
    ]),
  );

  const releasesHtml =
    "<h4>Film Releases (" + snap.releases.films.length + ")</h4>" +
    (snap.releases.films.length
      ? table(
          "Title|Studio|Genre|Worldwide Gross|Critics",
          snap.releases.films.slice(0, 20).map((f) => [
            esc(f.title),
            esc(f.studio),
            esc(f.genre),
            money(f.gross),
            f.critics + "%",
          ]),
        )
      : "<p>No film releases recorded for " + selectedYear + ".</p>") +
    "<h4>Television Seasons (" + snap.releases.television.length + ")</h4>" +
    (snap.releases.television.length
      ? table(
          "Series|Format|Season|Distribution|Status|Revenue",
          snap.releases.television.map((t) => [
            esc(t.title),
            esc(t.format),
            "S" + t.season,
            esc(t.distribution),
            esc(t.status),
            money(t.revenue),
          ]),
        )
      : "<p>No television seasons recorded for " + selectedYear + ".</p>");

  const corpAndEventsHtml =
    stats([
      ["Annual Revenue", money(snap.financials.revenue)],
      ["Annual OpEx", money(snap.financials.opex)],
      ["Net Profit", money(snap.financials.netProfit)],
      ["Year-End Cash", money(snap.financials.cash)],
      ["Valuation", money(snap.financials.valuation)],
      ["Founder Equity", snap.ownershipAndFinancing.founderPct.toFixed(2) + "%"],
      ["Public Status", snap.ownershipAndFinancing.isPublic ? ("Public (" + snap.ownershipAndFinancing.ticker + ")") : "Private"],
      ["Career Credits", snap.career.creditsCount + " (" + snap.career.awardsWon + " awards)"],
      ["Workforce (Employees)", snap.workforce ? snap.workforce.totalEmployees + " (" + snap.workforce.outsourcedContractors + " contractors)" : "—"],
    ]) +
    "<h4>Executive Changes (" + snap.executiveChanges.length + ") & M&A (" + snap.mergersAndAcquisitions.length + ") & Milestones (" + snap.industryMilestones.length + ")</h4>" +
    table(
      "Category|Title|Detail",
      [
        ...snap.executiveChanges.slice(0, 8).map((e) => ["Executive", esc(e.title), esc(e.detail || e.studio || "")]),
        ...snap.mergersAndAcquisitions.slice(0, 8).map((e) => ["M&A", esc(e.title), esc(e.detail || "")]),
        ...snap.industryMilestones.slice(0, 8).map((e) => [esc(e.category || "Milestone"), esc(e.title), esc(e.detail || "")]),
      ],
    );

  const compareForm =
    '<div class="row">' +
    select("Studio A", "archiveCompareA", allStudioNames.map((n) => [n, n]), cmpA) +
    select("Studio B", "archiveCompareB", allStudioNames.map((n) => [n, n]), cmpB) +
    select("Studio C (optional)", "archiveCompareC", [["", "None"], ...allStudioNames.map((n) => [n, n])], cmpC) +
    "</div>" +
    (comparison
      ? table(
          "Studio|Parent|Cumulative BO|Avg Share|Releases|Awards|Valuation|Subsidiaries",
          comparison.studios.map((st) => [
            esc(st.studio),
            esc(st.parent),
            money(st.totalBoxOffice),
            st.avgMarketShare.toFixed(2) + "%",
            st.totalReleases,
            st.totalAwards,
            money(st.valuation),
            st.subsidiaries,
          ]),
        )
      : "<p>Select at least 2 distinct studios to compare.</p>");

  // Expanded Backlot Archive Search
  const backlotMatches = searchBacklotArticles(s, {
    query: state.backlotQuery || "",
    section: state.backlotSection || "All News",
    topic: state.backlotTopic || "All Topics",
    limit: 25,
  });
  const backlotHtml =
    '<div class="row">' +
    '<label>Search Backlot<input type="text" name="archiveBacklotQuery" value="' + esc(state.backlotQuery || "") + '" placeholder="IPO, Emmy, acquisition, executive..."></label>' +
    select("Topic", "archiveBacklotTopic", BACKLOT_TOPICS.map((t) => [t, t]), state.backlotTopic || "All Topics") +
    select("Section", "archiveBacklotSection", ["All News", ...sections].map((sec) => [sec, sec]), state.backlotSection || "All News") +
    "</div>" +
    (backlotMatches.length
      ? table(
          "Year|Topic|Section|Headline",
          backlotMatches.map((a) => [
            a.year,
            esc(a.topic),
            esc(a.section),
            esc(a.headline),
          ]),
        )
      : "<p>No Backlot dispatches match this filter yet.</p>");

  return (
    panel("Studio Archives · Year Inspector (" + selectedYear + ")", yearControls + rankingsHtml) +
    panel("Financials, Ownership, Leadership & Industry Events (" + selectedYear + ")", corpAndEventsHtml) +
    panel("Film & Television Releases (" + selectedYear + ")", releasesHtml) +
    panel("Multi-Studio Side-by-Side Comparison", compareForm) +
    slateArchiveSection(s, { panel, table, btn, esc }, { title: "Comic-Con & Convention Visual Slate Archives" }) +
    panel("The Backlot · Expanded Industry News Archive", backlotHtml)
  );
}

export function managementHubPanel(s, state, h) {
  const { panel, stats, table, select, btn, esc, money } = h;
  const tree = buildCorporateStructureTree(s);
  const org = buildExecutiveOrgChart(s);
  const own = buildOwnershipSummary(s);
  const cons = buildConsolidatedSummary(s);
  const cap = buildProductionCapacityOverview(s);
  const comm = buildCorporateCommitments(s);
  const histCareer = buildHistoricalAndCareerSummary(s);

  const cal = buildUnifiedReleaseCalendar(s, {
    query: state.calQuery || "",
    type: state.calType || "All",
    sortBy: state.calSort || "week",
    sortDir: state.calDir || "asc",
    page: state.calPage || 1,
    pageSize: 20,
  });

  const prods = queryProductionsTable(s, {
    query: state.prodQuery || "",
    kind: state.prodKind || "All",
    status: state.prodStatus || "All",
    sortBy: state.prodSort || "title",
    sortDir: state.prodDir || "asc",
    page: state.prodPage || 1,
    pageSize: 20,
  });

  const corpTreeHtml =
    stats([
      ["Parent Studio", esc(tree.parentName)],
      ["President", esc(tree.president)],
      ["Subsidiaries", tree.subsidiaryCount],
      ["Equity Valuation", money(tree.valuation)],
      ["Cash on Hand", money(tree.cash)],
      ["Founder Equity", own.founderPct.toFixed(2) + "%"],
      ["Consolidated Revenue (52w)", money(cons.statements.consolidated.revenue)],
      ["Consolidated Net Income", money(cons.statements.consolidated.netIncome)],
    ]) +
    (tree.children.length
      ? table(
          "Entity|Type|Ownership|Revenue|Costs|Net",
          tree.children.map((c) => [
            esc(c.name),
            esc(c.type),
            c.ownershipPct + "%",
            money(c.revenue),
            money(c.costs),
            money(c.net),
          ]),
        )
      : "<p>No subsidiaries or acquired studios yet — operating as a standalone parent studio.</p>");

  const wf = org.workforce;
  const orgHtml =
    stats([
      ["Total Employees", String(wf.totalEmployees)],
      ["Department Staff", String(wf.departmentStaff)],
      ["Automatic Department Heads (VPs)", String(wf.departmentHeads)],
      ["C-Suite Executives", String(wf.executives)],
      ["President", String(wf.president)],
      ["Outsourced Contractors (Separate)", String(wf.outsourcedContractors)],
    ]) +
    "<p><strong>President (Founder):</strong> " + esc(org.president.name) + "</p>" +
    table(
      "Seat|Department|Executive|Skill|Base Salary/yr|Equity|Satisfaction|Source",
      org.cSuite.map((e) => [
        esc(e.role),
        esc(e.department || "—"),
        esc(e.holder) + (e.isPlayer ? " (Founder)" : ""),
        e.skill,
        money(e.baseSalary),
        e.equityPct.toFixed(2) + "%",
        e.satisfaction == null ? "—" : e.satisfaction + "/100",
        esc(e.source || "—"),
      ]),
    ) +
    "<h4>Department Leadership (" + wf.departmentHeads + " Active Auto VPs across " + org.departmentHeads.length + " Departments)</h4>" +
    table(
      "Department|Leadership|Reports To|Staff (In-House / Contractors)|Model|Arrangement",
      org.departmentHeads.map((d) => [
        esc(d.name),
        esc(d.headTitle),
        esc(d.reportsTo),
        d.inHouseStaff + (d.hasVp ? " + 1 VP" : "") + (d.contractors ? " / " + d.contractors + " ext" : ""),
        esc(d.mode),
        esc(d.workArrangement),
      ]),
    );

  const capAndCommHtml =
    stats([
      ["Owned Real Estate", cap.ownedAssets],
      ["Leased Real Estate", cap.leasedAssets],
      ["Soundstages", cap.soundstages],
      ["Virtual Stages", cap.virtualStages],
      ["VFX/Animation Slots", cap.vfxAnimationSlots],
      ["Filming Utilization", cap.activeFilming + "/" + cap.filmingCapacity + " (" + cap.filmingUtilizationPct + "%)"],
      ["Post Utilization", cap.activePost + "/" + cap.postCapacity + " (" + cap.postUtilizationPct + "%)"],
      ["Excess Capacity Income/wk", money(cap.excessCapacityWeeklyIncome)],
    ]) +
    stats([
      ["Active Talent Deals", comm.talentContracts.length],
      ["Active IP Licenses", comm.ipLicenses.length],
      ["Active Corporate Bonds", comm.bonds.length],
      ["Active Loans", comm.loans.length],
      ["Active Co-Productions", comm.coProductions.length],
      ["Career Lifetime Gross", money(histCareer.career.totalGross)],
      ["Career Awards Won", histCareer.career.awardsWon],
      ["Archived Years", histCareer.archivedYearCount],
    ]);

  const calControls =
    '<div class="row">' +
    '<label>Search Calendar<input type="text" name="mgmtCalQuery" value="' + esc(state.calQuery || "") + '" placeholder="Title, genre, IP..."></label>' +
    select("Type", "mgmtCalType", [["All", "All"], ["Film", "Film"], ["TV Season", "TV Season"], ["Re-Release", "Re-Release"], ["IP Drop", "IP Drop"]], state.calType || "All") +
    select("Sort", "mgmtCalSort", [["week", "Date"], ["title", "Title"], ["type", "Type"], ["value", "Budget/Value"]], state.calSort || "week") +
    "</div>";
  const calPager =
    '<div class="row"><span>Page ' + cal.page + " of " + cal.totalPages + " (" + cal.total + " items)</span>" +
    (cal.page > 1 ? btn("← Prev", "mgmtCalPage", cal.page - 1) : "") +
    (cal.page < cal.totalPages ? btn("Next →", "mgmtCalPage", cal.page + 1) : "") +
    "</div>";
  const calHtml =
    calControls +
    (cal.items.length
      ? table(
          "Type|Title|Details|Date|Status|Budget / Value",
          cal.items.map((r) => [esc(r.type), esc(r.title), esc(r.detail), esc(r.dateLabel), esc(r.status), money(r.budgetOrValue)]),
        )
      : "<p>No scheduled releases or IP drops match this filter.</p>") +
    calPager;

  const prodControls =
    '<div class="row">' +
    '<label>Search Productions<input type="text" name="mgmtProdQuery" value="' + esc(state.prodQuery || "") + '" placeholder="Film or TV title..."></label>' +
    select("Kind", "mgmtProdKind", [["All", "All"], ["Film", "Film"], ["TV", "TV"]], state.prodKind || "All") +
    select("Sort", "mgmtProdSort", [["title", "Title"], ["budget", "Budget"], ["gross", "Gross/Revenue"], ["status", "Status"]], state.prodSort || "title") +
    "</div>";
  const activeFilmIds = (s.films || []).filter((f) => !["Cancelled", "Library"].includes(f.stage)).map((f) => f.id).join(",");
  const shelvedFilmIds = (s.films || []).filter((f) => f.stage === "Shelved").map((f) => f.id).join(",");
  const bulkBar =
    '<div class="row">' +
    (activeFilmIds ? '<button type="button" data-action="mgmtBulk" data-op="bulkMarketingBoost" data-film-ids="' + activeFilmIds + '">Bulk Marketing Boost (Active Films)</button>' : "") +
    (shelvedFilmIds ? '<button type="button" data-action="mgmtBulk" data-op="bulkUnshelve" data-film-ids="' + shelvedFilmIds + '">Bulk Unshelve Vault</button>' : "") +
    '<button type="button" data-action="mgmtBulk" data-op="bulkDepartmentMode" data-department-ids="marketing,distribution,rd" data-mode="outsource">Bulk Outsource (Mktg/Dist/Analytics)</button>' +
    "</div>";
  const prodPager =
    '<div class="row"><span>Page ' + prods.page + " of " + prods.totalPages + " (" + prods.total + " productions)</span>" +
    (prods.page > 1 ? btn("← Prev", "mgmtProdPage", prods.page - 1) : "") +
    (prods.page < prods.totalPages ? btn("Next →", "mgmtProdPage", prods.page + 1) : "") +
    "</div>";
  const prodsHtml =
    prodControls +
    bulkBar +
    (prods.items.length
      ? table(
          "Kind|Title|Genre/Format|Status|Budget|Gross/Revenue",
          prods.items.map((r) => [esc(r.kind), esc(r.title), esc(r.genre), esc(r.status), money(r.budget), money(r.gross)]),
        )
      : "<p>No active films or TV series yet.</p>") +
    prodPager;

  return (
    panel("Executive Management Hub · Corporate Structure & Consolidated Rollup", corpTreeHtml) +
    panel("Executive Org Chart (President → C-Suite → Department Heads)", orgHtml) +
    panel("Production Capacity, Corporate Commitments & Career Summary", capAndCommHtml) +
    panel("Studio-Wide Unified Release Calendar (Films + TV + Re-Releases + IP Drops)", calHtml) +
    panel("Active Slate & Bulk Operations (20/page)", prodsHtml)
  );
}

export function sandboxExpansionPanel(s, h) {
  initSandboxExpansion(s);
  const { panel, table, form, field, select, esc } = h;
  const classicOn = Boolean(s.sandboxConfig.classicFilmMode);

  const classicBanner =
    "<p><strong>Classic Film-Focused Mode:</strong> " +
    (classicOn ? "ENABLED (streamlined film-only gameplay — investor pressure, public markets, OpEx, TV & real-estate overhead paused)" : "Disabled (all corporate, TV, real-estate & market systems active)") +
    "</p>" +
    '<button type="button" class="gold" data-action="toggleClassicFilmMode" data-enabled="' + (classicOn ? "false" : "true") + '">' +
    (classicOn ? "Disable Classic Film-Focused Mode" : "Enable Classic Film-Focused Mode") +
    "</button>";

  const controlsTable = table(
    "System Control|Status|Description|Toggle",
    SANDBOX_CONTROLS.map((ctrl) => {
      const on = s.sandboxConfig.controls[ctrl.id] !== false;
      return [
        esc(ctrl.label),
        on ? "Enabled" : "Disabled",
        esc(ctrl.description),
        '<button type="button" data-action="toggleSandboxControl" data-control-id="' + ctrl.id + '" data-enabled="' + (on ? "false" : "true") + '">' + (on ? "Disable" : "Enable") + "</button>",
      ];
    }),
  );

  const cl = initCorporateLife(s);
  const clOn = isCorporateLifeEnabled(s);
  const corpLifeCard =
    '<div class="action-card"><h4>Corporate Life Experience</h4>' +
    '<p class="action-card-desc">Enable or disable employee benefits upkeep, corporate events, and culture evolution, or set morale and culture metrics directly.</p>' +
    '<div class="action-bar">' +
    '<button type="button" class="' + (clOn ? "" : "gold") + '" data-action="configureSandboxCorporateLife" data-id="' + (clOn ? "0" : "1") + '">' +
    (clOn ? "Disable Corporate Life" : "Enable Corporate Life") +
    "</button></div>" +
    form(
      "configureSandboxCorporateLife",
      field("Employee Morale (20–100)", "morale", Math.round(s.opex?.morale ?? 85), 20, 100) +
      field("Employer Reputation (10–100)", "employerReputation", Math.round(cl.employerReputation ?? 60), 10, 100) +
      field("Leadership Confidence (10–100)", "leadershipConfidence", Math.round(cl.leadershipConfidence ?? 68), 10, 100),
      "Apply Corporate Life Overrides",
    ) +
    "</div>";

  const studioOptions = [s.studio, ...(s.companies || []).map((c) => c.label)].map((n) => [n, n]);
  const worldForms =
    '<div class="action-grid">' +
    corpLifeCard +
    '<div class="action-card"><h4>Create Custom Company</h4>' +
    form(
      "sbCreateCompany",
      field("Company Name", "companyName", "") +
      field("Founding Year", "foundingYear", s.year || 2026, 1900, 2200) +
      field("Starting Cash ($K)", "cash", 25000, 0, 100000000) +
      select("Specialty", "specialty", [["Prestige", "Prestige"], ["Blockbusters", "Blockbusters"], ["Horror", "Horror"], ["Franchises", "Franchises"], ["Animation", "Animation"], ["Action", "Action"]], "Prestige") +
      select("Parent Company (optional)", "parentCompany", [["", "Independent"], ...studioOptions], ""),
      "Create Company",
    ) + '</div>' +
    '<div class="action-card"><h4>Custom Executive Creator</h4>' +
    form(
      "sbCreateCustomExecutive",
      field("Executive Name", "name", "") +
      select("Role", "role", [["CFO", "CFO"], ["COO", "COO"], ["CCO", "CCO"], ["CMO", "CMO"], ["CTO", "CTO"], ["Head of Production", "Head of Production"], ["Head of Acquisitions", "Head of Acquisitions"], ["Head of Distribution", "Head of Distribution"], ["Head of Casting", "Head of Casting"], ["Head of Streaming", "Head of Streaming"]], "CFO") +
      field("Skill (1–99)", "skill", 88, 1, 99) +
      field("Experience (years)", "experience", 12, 0, 45) +
      field("Base Salary ($K/yr)", "baseSalary", 1200, 0, 100000) +
      field("Equity (%)", "equityPct", 0.5, 0, 25) +
      field("Specialty", "specialty", "Debt & M&A Structuring") +
      field("Former Studio", "formerStudio", "Universal Pictures") +
      select("Placement", "mode", [["pool", "Add to Recruiting Pool"], ["appoint", "Appoint Directly to Seat"]], "appoint"),
      "Create Executive",
    ) + '</div>' +
    '<div class="action-card"><h4>Establish Subsidiary Link</h4>' +
    form(
      "sbLinkSubsidiary",
      select("Parent Company", "parentName", studioOptions, s.studio) +
      select("Child Studio", "childName", studioOptions, studioOptions[1]?.[0] || s.studio) +
      field("Ownership %", "ownershipPct", 100, 1, 100),
      "Link Subsidiary",
    ) + '</div>' +
    '<div class="action-card"><h4>Configure Custom Ownership Split</h4>' +
    form(
      "sbCustomOwnership",
      field("Founder %", "founderPct", 60, 0, 100) +
      field("Investor %", "investorPct", 30, 0, 100) +
      field("Lead Investor Name", "investorName", "Horizon Media Ventures"),
      "Apply Cap Table Split",
    ) + '</div>' +
    '<div class="action-card"><h4>Define Fictional Industry History</h4>' +
    form(
      "sbAddHistory",
      field("Year", "year", s.year || 2026, 1900, 2200) +
      select("Category", "category", [["Film", "Film"], ["Milestone", "Milestone"], ["Acquisition", "Acquisition"], ["Award", "Award"]], "Milestone") +
      field("Title / Event", "title", "") +
      select("Studio", "studio", studioOptions, s.studio) +
      field("Box Office ($K, optional)", "boxOffice", 0, 0, 10000000) +
      field("Detail", "detail", "Historical landmark in custom sandbox universe"),
      "Add History Entry",
    ) + '</div>' +
    '</div>';

  const customSummary =
    (s.sandboxWorld.customCompanies.length || s.sandboxWorld.customHistory.length
      ? table(
          "Custom World Type|Name / Title|Detail",
          [
            ...s.sandboxWorld.customCompanies.map((c) => ["Company", esc(c.name), esc(c.specialty) + " · Founded " + c.foundingYear + (c.parentCompany ? " · Parent: " + esc(c.parentCompany) : "")]),
            ...s.sandboxWorld.customExecutives.map((e) => ["Executive", esc(e.execName), esc(e.role) + " at " + esc(e.studioName)]),
            ...s.sandboxWorld.subsidiaryLinks.map((l) => ["Subsidiary Link", esc(l.childName), l.ownershipPct + "% owned by " + esc(l.parentName)]),
            ...s.sandboxWorld.customHistory.map((h) => ["History (" + h.year + ")", esc(h.title), esc(h.category) + " · " + esc(h.studio)]),
          ],
        )
      : "<p>No custom companies, executives, links, or fictional history entries added yet.</p>");

  return (
    panel("Classic Film-Focused Mode & 10 Independent Sandbox Controls", classicBanner + controlsTable) +
    panel("Custom Sandbox World Builder", worldForms + customSummary)
  );
}
