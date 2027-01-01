// Acquisition Due Diligence Profile UI (7 structured sections, desktop + mobile responsive)

import { buildAcquisitionDueDiligence } from "./ma-diligence.js";

export function renderAcquisitionDueDiligence(s, target, h) {
  const { panel, stats, table, btn, esc, money } = h;
  const dd = buildAcquisitionDueDiligence(s, target);

  if (!dd) {
    return panel(
      "Acquisition Due Diligence",
      '<p>Acquisition target could not be found in the current timeline.</p>' +
        btn("← Back to IP & Acquisitions", "closeMaDiligence", "", "gold"),
    );
  }

  const fp = dd.financialPerformance;
  const vb = fp.valuationBreakdown;
  const lib = dd.ipAndLibrary;
  const lic = dd.licensingAndStreaming;
  const emp = dd.employeesAndFacilities;
  const debt = dd.debtAndLiabilities;
  const pw = dd.parentWillingness;
  const fin = dd.financing;

  const statusBadge = dd.acquired
    ? '<span class="badge-ok">Owned Subsidiary</span>'
    : dd.eligible
      ? '<span class="badge-gold">Eligible for Acquisition</span>'
      : '<span class="badge-warn">' + esc(dd.eligibilityReason) + "</span>";

  const willingnessBadgeClass =
    pw.tone === "ok" ? "badge-ok" : pw.tone === "warn" ? "badge-warn" : "badge-gold";

  const headerHtml =
    '<div class="ma-dd-toolbar">' +
    btn("← Back to IP & Acquisitions", "closeMaDiligence", "", "") +
    '<div class="ma-dd-badges">' +
    '<span class="badge-muted">' + esc(dd.category) + "</span>" +
    (fp.valuationBadge ? '<span class="badge-gold ma-tier-badge">' + esc(fp.valuationBadge) + "</span>" : "") +
    statusBadge +
    "</div>" +
    "</div>" +
    '<div class="ma-dd-hero">' +
    "<h3>" + esc(dd.name) + "</h3>" +
    '<p class="panel-lead">' +
    esc(dd.subtitle) +
    (dd.description ? " — " + esc(dd.description) : "") +
    "</p>" +
    stats([
      ["Asking Equity Price", money(fp.askingPrice)],
      ["Enterprise Value", money(fp.enterpriseValue)],
      ["Annual Catalog Rev", money(fp.annualCatalogRevenue) + "/yr"],
      ["Est. Annual EBITDA", money(fp.estimatedAnnualEbitda) + "/yr"],
      ["IP / Franchises", lib.franchiseCount],
      ["Library Films", lib.totalFilmCount],
    ]) +
    "</div>";

  // Section 1: Financial Performance & Valuation Breakdown
  const dv = fp.dynamicValuation;
  const bridgeRows = dv
    ? [
        [
          "Operating Value (Revenue/EBITDA)<br><small>" +
            money(dv.annualRevenue) +
            "/yr revenue × " +
            Math.round(dv.ebitdaMargin * 100) +
            "% margin = " +
            money(dv.ebitda) +
            " EBITDA × " +
            dv.multiple +
            "× multiple</small>",
          money(vb.operatingValue),
        ],
        [
          "Library & IP Portfolio<br><small>Released catalog " +
            money(dv.catalogValue) +
            " · franchises " +
            money(dv.franchiseValue) +
            (dv.ownedIpValue ? " · owned IP " + money(dv.ownedIpValue) : "") +
            (dv.conglomerateValue ? " · " + esc(dv.conglomerateLabel || "conglomerate assets") + " " + money(dv.conglomerateValue) : "") +
            "</small>",
          money(vb.libraryAndIpPortfolio),
        ],
        ...(dv.ownedIpValue
          ? [[
              "Owned IP<br><small>Current IP Marketplace buyout of rights this studio holds</small>",
              money(dv.ownedIpValue),
            ]]
          : []),
        [
          "Streaming Platform" +
            (dv.streaming
              ? "<br><small>" +
                esc(dv.streaming.name) +
                " · " +
                (dv.streaming.subscribers / 1e6).toFixed(1) +
                "M subscribers" +
                (dv.streaming.attribution < 1 ? " · " + Math.round(dv.streaming.attribution * 100) + "% studio-attributable" : "") +
                "</small>"
              : "<br><small>No owned streaming platform</small>"),
          money(vb.streamingPlatform),
        ],
        ["Cash Reserves", "+ " + money(vb.cashReserves)],
        ["Less: Assumed Debt<br><small>" + Math.round(dv.leverage * 100) + "% leverage on operating, library & streaming assets</small>", vb.lessAssumedDebt ? "− " + money(vb.lessAssumedDebt) : money(0)],
        ["<strong>Standalone Equity Value</strong>", "<strong>" + money(vb.standaloneEquityValue) + "</strong>"],
        ["Control Premium (" + Math.round(vb.controlPremiumRate * 100) + "%)", "+ " + money(vb.controlPremium)],
        ...(vb.equityFloorAdjustment ? [["Minimum Equity Floor Adjustment", "+ " + money(vb.equityFloorAdjustment)]] : []),
        ["<strong>Equity Buyout Price</strong>", "<strong>" + money(fp.askingPrice) + "</strong>"],
      ]
    : [
        ["IP & Franchise Rights", money(vb.ipAndFranchises)],
        ...(vb.ownedIpValue
          ? [["Owned IP", money(vb.ownedIpValue)]]
          : []),
        ["Film / Backlist Library", money(vb.filmLibrary)],
        ["Facilities & Real Estate", money(vb.facilitiesAndRealEstate)],
        ["Working Capital & Cash", money(vb.workingCapital)],
        ["Studio Brand & Goodwill", money(vb.studioBrandAndGoodwill)],
        ["Less: Assumed Corporate Debt", vb.lessAssumedDebt ? "−" + money(vb.lessAssumedDebt) : money(0)],
        ["<strong>Net Equity Purchase Price</strong>", "<strong>" + money(vb.netEquityPurchasePrice) + "</strong>"],
      ];
  const dynNote = dv
    ? " · Tier: <strong>" +
      esc(dv.badge) +
      "</strong> · Momentum (trailing 3-yr vs prior 3-yr box office): <strong>" +
      (dv.momentum > 0 ? "+" : "") +
      Math.round(dv.momentum * 100) +
      "%</strong>" +
      (dv.distressed ? ' · <span class="badge-warn">Distressed: compressed multiple, higher leverage, lower premium</span>' : "")
    : "";
  const sec1 = panel(
    "1. Financial Performance & Valuation Breakdown",
    '<p class="panel-lead">Historical valuation scale (' +
      dd.simYear +
      "): <strong>" +
      fp.historicalValuationScale.toFixed(2) +
      "×</strong> · Implied EV/EBITDA: <strong>" +
      (fp.impliedEbitdaMultiple ? fp.impliedEbitdaMultiple + "×" : "N/A") +
      "</strong>" +
      dynNote +
      "</p>" +
      (dv
        ? '<p class="panel-hint">Equity Buyout Price = Operating Value + Library &amp; IP Portfolio + Streaming Platform + Cash Reserves − Assumed Debt + Control Premium. Every figure is computed from this studio live fundamentals.</p>'
        : "") +
      '<div class="grid">' +
      "<div><h4>Valuation Bridge</h4>" +
      table("Component|Amount", bridgeRows) +
      "</div><div><h4>Operating & Box Office Performance</h4>" +
      table("Metric|Value", [
        ["Lifetime Worldwide Box Office", money(fp.lifetimeWorldwideGross)],
        ["Recent Annualized Box Office", money(fp.recentAnnualizedBoxOffice) + "/yr"],
        ["Annual Catalog / Licensing Revenue", money(fp.annualCatalogRevenue) + "/yr"],
        ["Est. Total Annual Revenue", money(fp.estimatedAnnualRevenue) + "/yr"],
        ["Est. Annual EBITDA Contribution", money(fp.estimatedAnnualEbitda) + "/yr"],
        ["Enterprise Value (EV)", money(fp.enterpriseValue)],
      ]) +
      "</div></div>",
  );

  // Section 2: Complete IP & Film Library
  const franchiseTable = lib.franchises.length
    ? dd.kind === "publisher"
      ? table(
          "Property|Protagonist|Medium|Genre|Popularity|Est. Value",
          lib.franchises.map((f) => [
            "<strong>" + esc(f.title) + "</strong>",
            esc(f.hero || "—"),
            esc(f.type || "IP"),
            esc(f.genre || "Action"),
            (f.recognition || 0) + "/100",
            money(f.standaloneValueK || 0),
          ]),
        )
      : table(
          "Franchise / IP (Date-Gated to " + dd.simYear + ")|Genre|Recognition|Origin",
          lib.franchises.map((f) => [
            "<strong>" + esc(f.title) + "</strong>",
            esc(f.genre || "Action"),
            (f.recognition || 0) + "/100",
            esc(f.source || "Studio IP"),
          ]),
        )
    : '<p class="panel-lead">No date-eligible major franchises currently listed as of ' + dd.simYear + ".</p>";

  const displayedFilms = lib.films.slice(0, 25);
  const filmTable = displayedFilms.length
    ? "<h4>Date-Filtered Film Library (" +
      lib.totalFilmCount +
      " films · " +
      money(lib.totalLibraryGross) +
      " WW Gross" +
      (lib.totalFilmCount > displayedFilms.length ? " · showing top " + displayedFilms.length : "") +
      ")</h4>" +
      table(
        "Title|Year|Genre|WW Gross|Critics|Source",
        displayedFilms.map((f) => [
          f.clickable
            ? '<button type="button" class="link-btn" data-action="openFilmDb" data-id="' +
              esc(f.dbId) +
              '">' +
              esc(f.title) +
              "</button>"
            : "<strong>" + esc(f.title) + "</strong>",
          f.year,
          esc(f.genre),
          money(f.worldwideGross),
          (f.critics || 0) + "%",
          '<span class="badge-muted">' + esc(f.source) + "</span>",
        ]),
      )
    : '<p class="panel-lead">Unadapted IP catalog — no theatrical releases yet; all properties are ready for development and greenlighting.</p>';

  const sec2 = panel(
    "2. Complete IP & Film Library",
    "<h4>Included IP & Franchises (" + lib.franchiseCount + ")</h4>" +
      franchiseTable +
      filmTable,
  );

  // Section 3: Existing Licensing & Streaming Obligations
  const contractsHtml = lic.activeContracts.length
    ? table(
        "Title / Agreement|Platform|Exclusivity|Expiry|Est. Annual Value|Terms",
        lic.activeContracts.map((c) => [
          "<strong>" + esc(c.title) + "</strong>",
          esc(c.platform),
          c.exclusive
            ? '<span class="badge-warn">Exclusive</span>'
            : '<span class="badge-muted">Non-Exclusive</span>',
          esc(c.expiryLabel),
          money(c.annualValueK) + "/yr",
          "<small>" + esc(c.constraint) + "</small>",
        ]),
      )
    : '<p class="panel-lead">No binding third-party exclusive streaming contracts currently on file.</p>';

  const sec3 = panel(
    "3. Existing Licensing & Streaming Obligations",
    stats([
      ["Current Parent Streamer", lic.currentParentPlatform || "Independent / None"],
      ["Active Contracts", lic.activeContractCount],
      ["Annual Licensing Rev", money(lic.annualLicensingRevenueK) + "/yr"],
    ]) +
      '<p class="panel-lead">' + esc(lic.summaryNote) + "</p>" +
      contractsHtml,
  );

  // Section 4: Employees, Executives & Facilities
  const execRow = emp.executive
    ? table("Studio Leadership|Title|Skill|Reputation|Tenure", [
        [
          "<strong>" +
            esc(emp.executive.name) +
            "</strong>" +
            (emp.executive.dualProducer ? '<span class="badge-dual">Dual Producer</span>' : ""),
          esc(emp.executive.title),
          emp.executive.skill + "/100",
          emp.executive.reputation + "/100",
          "Since " + emp.executive.sinceYear + (emp.executive.age ? " (Age " + emp.executive.age + ")" : ""),
        ],
      ])
    : '<p class="panel-lead">No named studio executive currently assigned.</p>';

  const sec4 = panel(
    "4. Employees, Executives & Facilities",
    execRow +
      stats([
        ["Estimated Headcount", emp.headcount + " staff"],
        ["Annual Payroll Obligation", money(emp.estimatedAnnualPayrollK) + "/yr"],
        ["Owned Soundstages", emp.soundstages],
        ["Facilities Value", money(emp.facilitiesValueK)],
        ["Annual Facility Upkeep", money(emp.estimatedAnnualFacilityUpkeepK) + "/yr"],
      ]) +
      '<p class="panel-lead"><strong>Facilities:</strong> ' +
      esc(emp.lotDescription) +
      " · <strong>Department Split:</strong> Creative " +
      emp.departments.creative +
      ", Production " +
      emp.departments.production +
      ", Marketing " +
      emp.departments.marketing +
      ", Admin/Legal " +
      emp.departments.admin +
      ".</p>",
  );

  // Section 5: Debt & Liabilities
  const sec5 = panel(
    "5. Debt & Liabilities",
    stats([
      ["Assumed Corporate Debt", money(debt.assumedCorporateDebtK)],
      ["Est. Annual Debt Service", money(debt.annualDebtServiceK) + "/yr"],
      ["Contingent Participations", money(debt.contingentParticipationsK)],
      ["Total Assumed Liabilities", money(debt.totalAssumedLiabilitiesK)],
    ]) +
      '<p class="panel-lead">' + esc(debt.netEquityImpactSummary) + "</p>",
  );

  // Section 6: Parent Company Willingness to Sell
  const sec6 = panel(
    "6. Parent Company Willingness to Sell",
    stats([
      ["Current Parent", pw.parentCompany],
      ["Willingness Score", pw.score + " / 100"],
      ["Board Posture", '<span class="' + willingnessBadgeClass + '">' + esc(pw.label) + "</span>"],
      ["Approval Status", esc(pw.eligibilityReason)],
    ]) +
      '<p class="panel-lead">' + esc(pw.rationale) + "</p>",
  );

  // Section 7: Available Acquisition Financing Options (with direct close actions)
  const actionName = dd.kind === "studio" ? "acquireRivalStudio" : "acquireIpCatalog";
  const targetToken = dd.kind === "studio" ? String(dd.companyIndex) : dd.catalogId;

  const financingCards = fin.options
    .map((opt) => {
      const payloadId =
        targetToken + "|" + opt.cashPct + "|" + opt.debtPct + "|" + opt.equityPct;
      const actionBtn = dd.acquired
        ? '<span class="badge-ok">Already Acquired</span>'
        : opt.feasible
          ? btn(
              "Execute · " + opt.label,
              actionName,
              payloadId,
              opt.id === "all-cash" ? "gold" : "",
            )
          : '<span class="badge-warn">' + esc(opt.reason) + "</span>";

      return (
        '<div class="ma-fin-card' + (opt.feasible ? " is-feasible" : " is-blocked") + '">' +
        '<div class="ma-fin-head">' +
        "<strong>" + esc(opt.label) + "</strong>" +
        '<span class="badge-muted">' + opt.cashPct + "% Cash / " + opt.debtPct + "% Debt / " + opt.equityPct + "% Equity</span>" +
        "</div>" +
        '<p><small>' + esc(opt.subtitle) + "</small></p>" +
        '<div class="ma-fin-metrics">' +
        "<div><span>Cash Required</span><strong>" + money(opt.cashRequired) + "</strong></div>" +
        "<div><span>Acquisition Debt</span><strong>" + money(opt.debtIssued) + (opt.annualDebtService ? " (" + money(opt.annualDebtService) + "/yr)" : "") + "</strong></div>" +
        "<div><span>Seller Equity</span><strong>" + money(opt.equityIssued) + (opt.equityDilutionPct ? " (" + opt.equityDilutionPct + "%)" : "") + "</strong></div>" +
        "<div><span>Post-Deal Founder %</span><strong>" + opt.founderPctBefore + "% → " + opt.founderPctAfter + "%</strong></div>" +
        "</div>" +
        '<div class="ma-fin-action">' + actionBtn + "</div>" +
        "</div>"
      );
    })
    .join("");

  const sec7 = panel(
    "7. Available Acquisition Financing Options",
    stats([
      ["Your Cash on Hand", fin.unlimited ? "Unlimited (Sandbox)" : money(fin.cashOnHand)],
      ["Credit Line Headroom", money(fin.creditHeadroom)],
      ["Acquisition Bond Capacity", money(fin.acquisitionBondCapacity)],
      ["Your Equity Valuation", money(fin.currentEquityValuation)],
      ["Current Founder Stake", fin.founderPctBefore + "%"],
    ]) +
      '<div class="ma-fin-grid">' +
      financingCards +
      "</div>",
  );

  return (
    '<div class="ma-diligence-view">' +
    headerHtml +
    sec1 +
    sec2 +
    sec3 +
    sec4 +
    sec5 +
    sec6 +
    sec7 +
    "</div>"
  );
}
