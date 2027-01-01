import { date, sum } from "./world.js";
import { isSoldStudioFilm } from "./sold-film.js";
import { renderAcquisitionDueDiligence } from "./ma-diligence-ui.js";
import {
  initCorporate,
  quoteRivalStudio,
  effectiveIpCatalogPrice,
  consolidatedParentSummary,
  investorOffers,
  computeBalanceSheet,
  generateFinancialReport,
  formatFinancialReportText,
  financialReportPeriodLabel,
  incomeStatementRevenueLines,
  incomeStatementExpenseLines,
  incomeStatementLineOptions,
  cashFlowOperatingLines,
  cashFlowInvestingLines,
  cashFlowFinancingLines,
  subsidiaryChoices,
  subsidiaryNameFor,
  FOUNDED_SUBSIDIARY_KINDS,
  subsidiaryCanBeFilmLabel,
  subsidiaryCanBeTvLabel,
  filmAutoLicenseEnabled,
  canEditFilmReleaseLabel,
  canClaimFilmRelease,
  eligibleFilmLabelSubsidiaries,
  filmCoLabelIds,
  filmLabelIds,
} from "./corporate.js";
import {
  operatingDivisionBenefitSummary,
  operatingDivisionWeeklyOverhead,
  OPERATING_DIVISION_BENEFIT_SPECS,
} from "./operating-division-benefits.js";
import { subsidiaryPageHtml, findActiveSubsidiary } from "./subsidiary-page-ui.js";
import {
  MARKETING_TIERS,
  PRIORITIES,
  productionBottlenecks,
  buildVisualReleaseCalendar,
  getContractExpirationAlerts,
  getFinancialCommitments,
} from "./qol.js";
import {
  calendarFilterOptions,
  inspectReschedule,
  canRescheduleFilm,
} from "./release-schedule.js";
import { acquiredLibraryFilms } from "./acquired-library.js";
import { filmDistributorChipText } from "./distribution.js";
import { DISTRIBUTION_ARM_KIND } from "./operating-division-benefits.js";
import { linkedPlayerFilm } from "./indie-auction.js";
import { studioValuation } from "./production.js";
import {
  loans,
  installment,
  due,
  interest,
  outlook,
  computeCreditProfile,
} from "./finance.js";
import { skill as executiveSkill } from "./empire.js";
import { reserve, available, credit, lineAvailable } from "./engine.js";
import { deals, commitment } from "./agreements.js";
import { ledgerPanel, normalizeLedgerView } from "./ledger-ui.js";

export const FINANCE_OVERVIEW_SUB_TABS = [
  ["balance", "Balance Sheet"],
  ["commitments", "Commitments & Valuation"],
  ["loans", "Loans & Credit"],
  ["ledger", "Ledger"],
];

export function normalizeFinanceOverviewSubTab(id) {
  return FINANCE_OVERVIEW_SUB_TABS.some(([tabId]) => tabId === id) ? id : "balance";
}

function calendarFilmTitle(s, item, h, text) {
  const source =
    (s.films || []).find((f) => f.id === item.id) ||
    (s.competition || []).find((f) => f.id === item.id) ||
    item;
  const linked = linkedPlayerFilm(s, source);
  if (linked?.indieSale && h.filmLink) return h.filmLink(linked);
  return h.esc(text);
}

const SUB_BADGE_STYLE =
  "display:inline-block;padding:1px 7px;border-radius:999px;border:1px solid #c9a227;font-size:11px;line-height:1.5;margin-left:4px;white-space:nowrap;max-width:100%;";
const DIST_BADGE_STYLE =
  "display:inline-block;padding:1px 7px;border-radius:999px;border:1px solid #6aa0b8;font-size:11px;line-height:1.5;margin-left:4px;white-space:nowrap;max-width:100%;";

export function studioIdentityPanel(s, { panel, form, esc, table }) {
  const history = Array.isArray(s.studioNameHistory) ? s.studioNameHistory : [];
  const prior = history.length
    ? table(
        "Previous name|New name|When",
        history
          .slice()
          .reverse()
          .map((row) => [esc(row.from), esc(row.to), "Year " + (row.year || "") + " · Week " + (((row.week || 0) % 52) + 1)]),
      )
    : '<p class="panel-hint">No previous names yet.</p>';
  return panel(
    "Studio Identity",
    '<p class="panel-lead">Current studio name: <strong>' +
      esc(s.studio) +
      "</strong></p>" +
      '<form data-action="renameStudio" data-id="" class="studio-identity-form">' +
      '<label>New studio name<input required name="newName" maxlength="60" value="" placeholder="e.g. Novux Entertainment"></label>' +
      '<button class="gold">Rename Studio</button></form>' +
      "<h4>Previous names</h4>" +
      prior,
  );
}

// Badge naming the subsidiary / label a film or TV series belongs to (empty for Main Studio).
export function subsidiaryBadge(s, subsidiaryId, esc) {
  const name = subsidiaryNameFor(s, subsidiaryId);
  if (!name) return "";
  return (
    '<span class="sub-label-badge" data-subsidiary-badge="' +
    esc(String(subsidiaryId)) +
    '" style="' +
    SUB_BADGE_STYLE +
    '">◆ ' +
    esc(name) +
    "</span>"
  );
}

export function filmDistributorBadge(s, f, esc) {
  const text = filmDistributorChipText(s, f);
  if (!text) return "";
  return (
    '<span class="film-distributor-badge" data-film-distributor="' +
    esc(String(f?.id ?? "")) +
    '" style="' +
    DIST_BADGE_STYLE +
    '">' +
    esc(text) +
    "</span>"
  );
}

export function filmLabelSelectOptions(s) {
  return subsidiarySelectOptions(s, null, { filmLabel: true });
}

function subsidiarySelectOptions(s, current, { filmLabel = false, tvLabel = false } = {}) {
  const subs = subsidiaryChoices(s, { includeInactive: true }).filter((x) => {
    const currentMatch = String(x.id) === String(current ?? "");
    if (!(x.active !== false || currentMatch)) return false;
    if ((filmLabel || tvLabel) && x.kind === DISTRIBUTION_ARM_KIND) return false;
    if (filmLabel && !subsidiaryCanBeFilmLabel(x) && !currentMatch) return false;
    if (tvLabel && !subsidiaryCanBeTvLabel(x) && !currentMatch) return false;
    return true;
  });
  return [["", s.studio + " (Main Studio)"], ...subs.map((sub) => [String(sub.id), sub.name + (sub.active === false ? " (divested)" : "")])];
}

function eligibleLabelChoices(s, { filmLabel = false, tvLabel = false } = {}) {
  return subsidiaryChoices(s).filter((sub) => {
    if (filmLabel) return subsidiaryCanBeFilmLabel(sub);
    if (tvLabel) return subsidiaryCanBeTvLabel(sub);
    return true;
  });
}

// Optional "Subsidiary / Label" picker for creation forms (only rendered when eligible labels exist).
export function subsidiaryPickerField(s, select, label = "Subsidiary / Label", opts = { filmLabel: true }) {
  if (!eligibleLabelChoices(s, opts).length) return "";
  return select(label, "subsidiaryId", subsidiarySelectOptions(s, null, opts), "");
}

// Inline assign / reassign control for a TV series card row.
export function tvSubsidiaryControl(s, show, { form, select, esc }) {
  const badge = subsidiaryBadge(s, show.subsidiaryId, esc);
  if (!subsidiaryChoices(s, { includeInactive: true }).length) return badge;
  if (!eligibleLabelChoices(s, { tvLabel: true }).length && show.subsidiaryId == null) return badge;
  return (
    badge +
    '<form data-action="assignTvSubsidiary" data-id="' +
    esc(String(show.id)) +
    '" class="tv-sub-assign" style="display:flex;gap:4px;align-items:center;margin-top:4px;">' +
    '<input type="hidden" name="seriesId" value="' +
    esc(String(show.id)) +
    '">' +
    select("Subsidiary / Label", "subsidiaryId", subsidiarySelectOptions(s, show.subsidiaryId, { tvLabel: true }), show.subsidiaryId != null ? String(show.subsidiaryId) : "") +
    '<button type="submit">Assign</button></form>'
  );
}

// Compact multi-select of the other eligible internal labels that co-produce the film.
// The lead label is left out; operating divisions and Distribution Arms are never offered.
export function filmCoLabelPickerHtml(s, f, esc) {
  const choices = eligibleLabelChoices(s, { filmLabel: true }).filter(
    (sub) => f.subsidiaryId == null || String(sub.id) !== String(f.subsidiaryId),
  );
  const selected = filmCoLabelIds(f);
  if (!choices.length && !selected.length) return "";
  const boxes = choices
    .map(
      (sub) =>
        '<label class="film-colabel-option"><input type="checkbox" name="coLabel_' +
        esc(String(sub.id)) +
        '"' +
        (selected.some((id) => String(id) === String(sub.id)) ? " checked" : "") +
        "> " +
        esc(sub.name) +
        "</label>",
    )
    .join("");
  return (
    '<input type="hidden" name="coLabelsPresent" value="1">' +
    '<details class="film-colabels"' +
    (selected.length ? " open" : "") +
    '><summary>Co-labels' +
    (selected.length ? " (" + selected.length + ")" : "") +
    "</summary><div class=\"film-colabel-options\">" +
    (boxes || '<span class="film-colabel-empty">No other eligible labels</span>') +
    "</div></details>"
  );
}

// Badges for every label on a film: the lead badge, then one per co-label.
export function filmLabelBadges(s, f, esc) {
  return filmLabelIds(f)
    .map((id) => subsidiaryBadge(s, id, esc))
    .join("");
}

// Compact film-page control: edit the label until release, then Claim Release
// when a released film still carries a former main-studio name.
export function filmLabelControlsHtml(s, f, { form, select, esc, btn }, opts = {}) {
  if (!f) return "";
  const claimOpen = Boolean(opts.claimOpen);
  if (canEditFilmReleaseLabel(s, f)) {
    if (!eligibleLabelChoices(s, { filmLabel: true }).length && f.subsidiaryId == null) return "";
    return (
      '<div class="film-label-edit">' +
      form(
        "assignFilmSubsidiary",
        '<input type="hidden" name="id" value="' +
          f.id +
          '">' +
          select(
            "Release label",
            "subsidiaryId",
            subsidiarySelectOptions(s, f.subsidiaryId, { filmLabel: true }),
            f.subsidiaryId != null ? String(f.subsidiaryId) : "",
          ) +
          filmCoLabelPickerHtml(s, f, esc),
        "Save label",
        f.id,
      ) +
      "</div>"
    );
  }
  if (!canClaimFilmRelease(s, f)) return "";
  const labels = eligibleFilmLabelSubsidiaries(s);
  if (!labels.length) {
    return (
      '<div class="film-label-claim">' +
      form(
        "claimFilmRelease",
        '<input type="hidden" name="id" value="' +
          esc(String(f.id)) +
          '">' +
          '<input type="hidden" name="subsidiaryId" value="">',
        "Claim Release",
        f.id,
      ) +
      "</div>"
    );
  }
  if (!claimOpen) {
    return (
      '<div class="film-label-claim">' +
      btn("Claim Release", "openClaimRelease", f.id, "gold") +
      "</div>"
    );
  }
  return (
    '<div class="film-label-claim is-open">' +
    form(
      "claimFilmRelease",
      '<input type="hidden" name="id" value="' +
        f.id +
        '">' +
        select("Release label", "subsidiaryId", filmLabelSelectOptions(s), ""),
      "Apply label",
      f.id,
    ) +
    btn("Cancel", "cancelClaimRelease", f.id) +
    "</div>"
  );
}

// Kept for existing callers; film detail now uses the compact header control.
export function filmSubsidiaryPanel(s, f, helpers) {
  return filmLabelControlsHtml(s, f, helpers);
}

export function balanceSheetPanel(s, { panel, stats, table, money, btn }) {
  const bs = computeBalanceSheet(s);
  const a = bs.assets;
  const l = bs.liabilities;
  const eq = bs.equity;
  return panel(
    "Balance Sheet · " + (bs.reconciles ? "Balanced ✓" : "Check"),
    '<div class="report-toolbar">' +
      btn("Quarterly Financial Report", "openFinReport", "Quarterly", "gold") +
      btn("Annual Financial Report", "openFinReport", "Annual") +
      btn("All-Time Executive Report", "openFinReport", "All-Time") +
      "</div>" +
      stats([
        ["Total Assets", money(a.total)],
        ["Total Liabilities", money(l.total)],
        ["Total Equity (Net Worth)", money(eq.netWorth)],
        ["Founder Book Equity (" + eq.founderPct + "%)", money(eq.founderEquity)],
        ["Investor Book Equity (" + eq.externalPct + "%)", money(eq.externalInvestorEquity)],
        ["Company Valuation (Market)", money(bs.valuationWithSubsidiaries)],
      ]) +
      '<div class="grid">' +
      "<div><h4>Assets</h4>" +
      table("Asset Class|Value", [
        ["Cash & Equivalents", money(a.cash)],
        ["Work-in-Progress (Active Films)", money(a.wip)],
        ["Film Library", money(a.library)],
        ["Owned IP & Brands", money(a.ip)],
        ["Studio Infrastructure & Facilities", money(a.infrastructure)],
        ["Subsidiaries & Acquired Catalogs", money(a.subsidiaries)],
        ["Reputation Goodwill", money(a.goodwill)],
        ["<strong>Total Assets</strong>", "<strong>" + money(a.total) + "</strong>"],
      ]) +
      "</div><div><h4>Liabilities &amp; Equity</h4>" +
      table("Liability / Equity Account|Value", [
        ["Term Loans", money(l.termLoans)],
        ["Credit Line Drawn", money(l.creditLineDrawn)],
        ["Corporate Bonds & Acquisition Debt", money(l.bondsPayable)],
        ...(l.ownerLoansPayable ? [["Owner Loans", money(l.ownerLoansPayable)]] : []),
        ["Production Reserves", money(l.productionReserves)],
        ["Talent Guarantees", money(l.talentGuarantees)],
        ["Deferred & Accrued Obligations", money(l.deferredObligations)],
        ["Deferred Revenue (Unearned Advances)", money(l.deferredRevenue)],
        ["<strong>Total Liabilities</strong>", "<strong>" + money(l.total) + "</strong>"],
        ["Founder Contributed Capital", money(eq.founderContributedCapital || 0)],
        ["Paid-in Investor Capital", money(eq.paidInCapital)],
        ["Retained Earnings", money(eq.retainedEarnings)],
        ["Asset Valuation Surplus", money(eq.assetValuationSurplus || 0)],
        ...(eq.cashAdjustments ? [["Cash Adjustments", money(eq.cashAdjustments)]] : []),
        ...(eq.treasuryAdjustments ? [["Capital Adjustments", money(eq.treasuryAdjustments)]] : []),
        ["<strong>Total Net Worth</strong>", "<strong>" + money(eq.netWorth) + "</strong>"],
      ]) +
      "</div></div>",
  );
}

export function acquisitionsPanel(s, stateOrHelpers, maybeHelpers) {
  const hasState = maybeHelpers !== undefined;
  const state = hasState ? (stateOrHelpers || {}) : {};
  const h = hasState ? maybeHelpers : stateOrHelpers;
  const { panel, stats, table, form, field, select, btn, esc, money } = h;

  if (state.maDiligenceTarget) {
    return renderAcquisitionDueDiligence(s, state.maDiligenceTarget, h);
  }

  if (state.subsidiaryDetailId != null && state.subsidiaryDetailId !== "" && findActiveSubsidiary(s, state.subsidiaryDetailId)) {
    return subsidiaryPageHtml(s, state, h);
  }

  const c = initCorporate(s);
  const cons = consolidatedParentSummary(s);
  const rivalQuotes = (s.companies || []).map((_, i) => quoteRivalStudio(s, i));
  const subTab = state.acquisitionsSubTab || "publishers";

  const tabBtn = (id, label) =>
    '<button type="button" class="' +
    (subTab === id ? "selected" : "") +
    '" data-action="acquisitionsTab" data-id="' +
    id +
    '">' +
    label +
    "</button>";

  const subNav =
    '<div class="sub-tabs acquisitions-sub-tabs" role="tablist">' +
    tabBtn("publishers", "External IP & Publishers (" + c.ipCatalogs.length + ")") +
    tabBtn("studios", "Rival Studio Acquisitions (" + rivalQuotes.length + ")") +
    tabBtn("owned", "Owned IP & Subsidiaries (" + cons.subsidiaryCount + ")") +
    "</div>";

  const kpiBar = panel(
    "Acquisitions & Subsidiaries · Consolidated Roll-Up",
    stats([
      ["Subsidiaries", cons.subsidiaryCount],
      ["Consolidated New WW Gross", money(cons.consolidatedWorldwideGross)],
      ["Acquired Catalog Films", cons.acquiredCatalogFilmCount],
      ["Subsidiary Catalog Revenue", money(cons.subsidiaryCatalogRevenue)],
      ["Subsidiary Valuation", money(cons.totalSubsidiaryValuation)],
    ]) +
      "<p><small>Zero double-counting: every film's worldwide box office is counted once across parent and subsidiaries; acquired rival catalog films generate ongoing licensing revenue without re-booking historical box office as cash.</small></p>",
  );

  let bodyHtml = "";

  if (subTab === "publishers") {
    bodyHtml = panel(
      "External IP Publishers & Catalogs",
      "<p><small>Buy whole publishers and libraries, from indie comics, pulp and tabletop catalogs to major comics, manga and video game vaults. Click any publisher to open its full 7-section Acquisition Due Diligence Profile.</small></p>" +
        table(
          "Publisher|Category|Properties|Annual Catalog Rev|Ask Price|Action",
          c.ipCatalogs.map((cat) => [
            '<button type="button" class="link-btn" data-action="openMaDiligence" data-id="publisher:' +
              esc(cat.id) +
              '">' +
              esc(cat.name) +
              "</button>",
            esc(cat.category),
            esc(cat.properties.map((p) => p.title).join(", ")),
            money(cat.annualCatalogRevenue) + "/yr",
            money(effectiveIpCatalogPrice(s, cat)),
            '<div class="ma-row-actions">' +
              btn("Inspect / Due Diligence", "openMaDiligence", "publisher:" + cat.id, "") +
              (cat.acquired
                ? '<span class="badge-ok">Owned Subsidiary</span>'
                : btn("Acquire Catalog", "acquireIpCatalog", cat.id, "gold")) +
              "</div>",
          ]),
        ),
    );
  } else if (subTab === "studios") {
    bodyHtml = panel(
      "Rival Studio Acquisitions",
      "<p><small>Evaluate competing studios across era-accurate corporate parents, date-gated franchises, film libraries, streaming obligations, and parent willingness to sell. Click any studio for full M&amp;A Due Diligence.</small></p>" +
        table(
          "Studio|Parent|Focus|Library Films|Franchises|Catalog Rev|Acquisition Price|Status / Action",
          rivalQuotes.map((q) => [
            '<button type="button" class="link-btn" data-action="openMaDiligence" data-id="studio:' +
              q.companyIndex +
              '">' +
              esc(q.displayName || q.label) +
              "</button>",
            esc(q.parentCompany || "Independent"),
            esc(q.focus),
            q.filmCount +
              (q.historicalFilmCount ? " <small>(" + q.historicalFilmCount + " hist)</small>" : ""),
            '<span title="' +
              esc((q.franchises || []).join(", ")) +
              '">' +
              q.brandCount +
              (q.franchises?.length
                ? " <small>(" +
                  esc(q.franchises.slice(0, 2).join(", ")) +
                  (q.franchises.length > 2 ? "…" : "") +
                  ")</small>"
                : "") +
              "</span>",
            money(q.annualCatalogRevenue) + "/yr",
            "<strong>" + money(q.price) + "</strong>",
            '<div class="ma-row-actions">' +
              btn("Inspect / Due Diligence", "openMaDiligence", "studio:" + q.companyIndex, "") +
              (q.acquired
                ? '<span class="badge-ok">Subsidiary</span>'
                : q.eligible
                  ? btn("Acquire Studio", "acquireRivalStudio", q.companyIndex, "gold") +
                    (q.requiresParentApproval
                      ? '<small class="badge-muted">Parent divestiture</small>'
                      : "")
                  : '<span class="badge-muted" title="' +
                    esc(q.eligibilityReason) +
                    '">' +
                    esc(q.eligibilityReason) +
                    "</span>") +
              "</div>",
          ]),
        ).replace('<div class="scroll">', '<div class="scroll rival-studio-acq-table">'),
    );
  } else {
    const labels = cons.subsidiaries.filter((sub) => sub.canBeFilmLabel || sub.canBeTvLabel);
    const divisions = cons.subsidiaries.filter((sub) => !sub.canBeFilmLabel && !sub.canBeTvLabel);
    const filmStat = (sub, value) => (sub.canBeFilmLabel ? value : "—");
    const nameBtn = (sub) => btn(esc(sub.name), "openSubsidiary", sub.id, "link");
    const divisionMeta = (kind) => {
      const benefit = operatingDivisionBenefitSummary(kind);
      const overhead = operatingDivisionWeeklyOverhead(kind);
      if (!benefit && !overhead) return "";
      return (
        '<small class="division-benefit">' +
        esc(benefit) +
        (overhead ? " · " + money(overhead) + "/wk" : "") +
        "</small>"
      );
    };
    const labelTable = labels.length
      ? '<div class="owned-ip-table owned-ip-labels"><h4>Film &amp; TV Labels</h4>' +
        table(
          "Label|Type|Catalog|Films|TV|Slate|Catalog Rev|Valuation",
          labels.map((sub) => [
            nameBtn(sub) + (divisionMeta(sub.kind) ? "<br>" + divisionMeta(sub.kind) : ""),
            esc(sub.kind),
            filmStat(sub, sub.catalogFilmCount),
            filmStat(sub, sub.newFilmCount),
            (sub.tvSeriesCount || 0) + (sub.tvRevenue ? " · " + money(sub.tvRevenue) : ""),
            filmStat(sub, sub.activeSlateCount),
            money(sub.catalogRevenueEarned),
            money(sub.displayValuation ?? sub.valuation),
          ]),
        ) +
        "</div>"
      : "";
    const divisionTable = divisions.length
      ? '<div class="owned-ip-table owned-ip-divisions"><h4>Operating Divisions</h4>' +
        table(
          "Division|Type|Benefit|Overhead|Valuation",
          divisions.map((sub) => [
            nameBtn(sub),
            esc(sub.kind),
            esc(operatingDivisionBenefitSummary(sub.kind) || "—"),
            operatingDivisionWeeklyOverhead(sub.kind) ? money(operatingDivisionWeeklyOverhead(sub.kind)) + "/wk" : "—",
            money(sub.displayValuation ?? sub.valuation) +
              (sub.valuationDriver
                ? '<br><small class="division-driver">' + esc(sub.valuationDriver) + "</small>"
                : ""),
          ]),
        ) +
        "</div>"
      : "";
    bodyHtml = panel(
      "Owned IP & Subsidiaries",
      (cons.subsidiaries.length
        ? labelTable + divisionTable
        : '<p class="panel-lead">No acquired publishers, rival studios, or subsidiary labels yet. Explore External IP &amp; Publishers or Rival Studio Acquisitions, or launch a new imprint below.</p>') +
        (cons.subsidiaries.length
          ? '<p class="panel-hint">Open a subsidiary to review its slate, finances, and leadership. Folding is available on that page.</p>'
          : "") +
        "<details open><summary>Launch New Subsidiary Imprint ($250K)</summary>" +
        form(
          "createSubsidiary",
          field("Subsidiary name", "name") +
            select("Division type", "kind", FOUNDED_SUBSIDIARY_KINDS),
          "Create Subsidiary",
        ) +
        '<div class="owned-ip-table division-setup-benefits"><h4>Division benefits &amp; weekly cost</h4>' +
        table(
          "Division|Benefit|Overhead",
          Object.keys(OPERATING_DIVISION_BENEFIT_SPECS).map((kind) => [
            esc(kind),
            esc(operatingDivisionBenefitSummary(kind)),
            money(operatingDivisionWeeklyOverhead(kind)) + "/wk",
          ]),
        ) +
        "</div></details>",
    );
  }

  return kpiBar + subNav + bodyHtml;
}

export function equityAndCompPanel(
  s,
  { panel, stats, table, form, field, btn, esc, money },
) {
  const c = initCorporate(s);
  const offers = investorOffers(s);
  const totalRaised = c.investors.reduce((n, x) => n + (x.investedAmount || 0), 0);
  const totalDivs = c.dividends.reduce((n, x) => n + (x.totalAmount || 0), 0);

  return panel(
    "Equity Ownership, External Investors, Dividends & Executive Comp",
    stats([
      ["Founder Ownership", c.founderEquityPct + "%"],
      ["External Ownership", Math.round((100 - c.founderEquityPct) * 100) / 100 + "%"],
      ["Capital Raised", money(totalRaised)],
      ["Dividends Distributed", money(totalDivs)],
      ["CEO Annual Salary", money(c.execComp.ceoSalary || 0)],
      ["Exec Comp Paid", money(c.execComp.totalPaid || 0)],
    ]) +
      (s.ownership?.publicCompany?.isPublic
        ? '<p class="panel-hint">This studio now raises equity through public markets.</p>'
        : "<h4>Raise External Equity Round</h4>" +
          table(
            "Round|Investor|Equity Offered|Capital Raised|Expectation|Action",
            offers.map((o) => [
              esc(o.round),
              esc(o.name),
              o.equityPct + "%",
              money(o.amount),
              esc(o.expectation),
              o.available
                ? btn("Raise " + o.round, "raiseInvestment", o.id, "gold")
                : '<span class="badge-muted">Equity limit</span>',
            ]),
          )) +
      (c.investors.length
        ? "<h4>Cap Table · External Investors</h4>" +
          table(
            "Investor|Round|Equity %|Invested|Dividends Paid|Expectation",
            c.investors.map((inv) => [
              esc(inv.name),
              esc(inv.round || inv.roundName || "Equity Round"),
              inv.equityPct + "%",
              money(inv.investedAmount),
              money(inv.dividendsPaid || 0),
              esc(inv.expectation),
            ]),
          )
        : "") +
      '<div class="action-grid">' +
      '<div class="action-card"><h4>Declare Cash Dividend</h4>' +
      '<p class="action-card-desc">Distribute cash dividends proportionally between founder and external shareholders.</p>' +
      form(
        "declareDividend",
        field("Dividend total ($K, thousands)", "amount", 500, 50, 1000000),
        "Distribute Dividend",
      ) +
      (c.dividends.length
        ? table(
            "Date|Total|Founder Share|Investor Share",
            c.dividends
              .slice(-5)
              .reverse()
              .map((dv) => [
                date(s, dv.week),
                money(dv.totalAmount),
                money(dv.founderPayout),
                money(dv.investorPayout),
              ]),
          )
        : "") +
      '</div><div class="action-card"><h4>Executive Compensation</h4>' +
      '<p class="action-card-desc">Set base compensation parameters and issue discretionary executive bonuses.</p>' +
      form(
        "configureExecComp",
        field("President annual salary ($K)", "ceoSalary", c.execComp.ceoSalary || 0, 0, 50000) +
          field("Bonus pool (%)", "bonusPoolPct", c.execComp.bonusPoolPct ?? 5, 0, 30),
        "Save Comp Settings",
      ) +
      '<hr class="card-divider">' +
      form(
        "payExecBonus",
        field("Executive bonus payout ($K)", "amount", 250, 25, 100000),
        "Pay Executive Bonus",
      ) +
      "</div></div>",
  );
}

export function commitmentsPanel(s, { panel, stats, table, esc, money }) {
  const sched = getFinancialCommitments(s, 26);
  return panel(
    "Upcoming Financial Commitments Calendar (Next 26 Weeks)",
    stats([
      ["Next 4 Weeks", money(sched.byPeriod.next4Weeks)],
      ["Next 13 Weeks (Quarter)", money(sched.byPeriod.next13Weeks)],
      ["Next 26 Weeks (Half-Year)", money(sched.byPeriod.next26Weeks)],
    ]) +
      table(
        "Window|Operating & Payroll|Debt Service|Production|Marketing|Talent|Total Outflow",
        sched.buckets.map((b) => [
          esc(b.label),
          money(b.byCategory["Operating & Payroll"] || 0),
          money(b.byCategory["Debt Service"] || 0),
          money(b.byCategory["Production Tranche"] || 0),
          money(b.byCategory["Marketing"] || 0),
          money(b.byCategory["Talent Guarantee"] || 0),
          "<strong>" + money(b.total) + "</strong>",
        ]),
      ),
  );
}

function companyValuationPanel(s, { panel, stats, esc, money }) {
  const val = studioValuation(s);
  return panel(
    "Company valuation (market) · " + money(val.total),
    (val.pricedPostMoney
      ? '<p class="panel-hint">Anchored by the ' +
        esc(val.pricedRoundName || "latest priced round") +
        " post-money valuation of " +
        money(val.pricedPostMoney) +
        ", adjusted for performance since the round. Market valuation is not book equity.</p>"
      : '<p class="panel-hint">Based on studio book value until a priced equity round sets a market valuation.</p>') +
      stats([
        ...(val.pricedPostMoney ? [["Latest priced round (post-money)", money(val.pricedPostMoney)]] : []),
        ["Book value (net assets)", money(val.book)],
        ["Cash", money(val.cash)],
        ["Work in progress", money(val.wip)],
        ["Library value", money(val.library)],
        ["Facilities", money(val.facilities)],
        ["IP & brands", money(val.ip)],
        ["Reputation goodwill", money(val.goodwill)],
        ["Liabilities", money(-val.liabilities)],
      ]),
  );
}

function financeOverviewKpiStrip(s, { money }) {
  const talentGuarantees = s.rules?.freeCast ? 0 : sum(deals(s), commitment);
  return (
    '<div class="stats fin-overview-kpi" role="group" aria-label="Finances overview summary">' +
    [
      ["Talent guarantees", money(talentGuarantees)],
      ["Reserved", money(reserve(s))],
      ["Free cash", money(available(s))],
      ["Debt", money(s.debt)],
      ["Loan capacity", money(credit(s))],
      ["Line available", money(lineAvailable(s))],
    ]
      .map(
        ([label, value]) =>
          "<div><small>" + label + "</small><b>" + value + "</b></div>",
      )
      .join("") +
    "</div>"
  );
}

function financeOverviewLoansBody(s, h) {
  const { panel, stats, table, form, field, esc, money } = h;
  const { income, expenses, principal } = outlook(s);
  const balance = s.debt - (s.drawn || 0);
  const base = 10 + s.level * 5 - Math.round(2 * executiveSkill(s, "Finance"));
  const cp = computeCreditProfile(s);
  return (
    panel(
      "Financing · " +
        money(base) +
        " overhead and " +
        [0.2, 0.3, 0.4][s.level] +
        "% interest weekly",
      stats([
        ["Receipts · last 4 wk", money(income)],
        ["Outflows · last 4 wk", money(expenses)],
        ["Net before financing", money(income - expenses)],
        ["Weekly interest", money(interest(s))],
        ["Principal due · next 4 wk", money(principal)],
        [
          "Cash after 4 wk fixed costs¹",
          money(available(s) - principal - 4 * (base + interest(s))),
        ],
      ]) +
        "<p>¹ Estimate includes overhead, current interest and scheduled principal only. Term loans and the revolving line have independent limits.</p>",
    ) +
    panel(
      "Term loans · " + money(balance),
      "<p>Principal is collected every four weeks over 72 installments, rounded to thousands. Interest is charged weekly. Extra payments shorten the oldest loans first.</p>" +
        table(
          "Opened|Balance|Next payment|Due|Paid periods",
          loans(s).map((x) => [
            date(s, x.start),
            money(x.balance),
            money(installment(x)),
            date(s, due(x)),
            x.paid + " / 72",
          ]),
        ) +
        (credit(s)
          ? form(
              "borrow",
              field("Loan ($K, thousands)", "amount", credit(s), 1, credit(s)),
              "Borrow",
            )
          : "") +
        (balance
          ? form(
              "repay",
              field("Payment ($K, thousands)", "amount", balance, 1, balance),
              "Repay",
            )
          : ""),
    ) +
    panel(
      "Corporate Credit Card · " +
        money(cp.cardBalance) +
        " / " +
        money(cp.cardLimit) +
        " (" +
        esc(cp.tier.label) +
        " tier)",
      "<p>Non-dilutive revolving card (" +
        (cp.cardApr * 100).toFixed(1) +
        "% APR · " +
        money(cp.cardAvailable) +
        " available). Credit is not cash until drawn and auto-replenishes as repaid." +
        (cp.personalGuarantee.active ? " Personal Guarantee active." : " Standalone corporate credit.") +
        "</p>" +
        (cp.cardAvailable > 0
          ? form(
              "drawCorporateCard",
              field(
                "Draw card ($K, thousands)",
                "amount",
                Math.min(cp.cardAvailable, Math.max(5, Math.round(cp.cardAvailable / 2))),
                1,
                cp.cardAvailable,
              ),
              "Draw card",
            )
          : "") +
        (cp.cardBalance > 0
          ? form(
              "payCorporateCard",
              field("Pay card ($K, thousands)", "amount", cp.cardBalance, 1, cp.cardBalance),
              "Pay card",
            )
          : ""),
    ) +
    panel(
      "Revolving line · " +
        money(s.drawn || 0) +
        " drawn (" +
        esc(cp.tier.label) +
        " tier)",
      "<p>Draw, repay and reuse up to " +
        money(lineAvailable(s)) +
        " available now (limit " +
        money(cp.revolverLimit) +
        "). No scheduled principal. Drawn funds cost " +
        [0.3, 0.4, 0.5][s.level] +
        "% weekly.</p>" +
        (lineAvailable(s)
          ? form(
              "drawCredit",
              field(
                "Draw ($K, thousands)",
                "amount",
                lineAvailable(s),
                1,
                lineAvailable(s),
              ),
              "Draw credit",
            )
          : "") +
        (s.drawn
          ? form(
              "payCredit",
              field("Pay line ($K, thousands)", "amount", s.drawn, 1, s.drawn),
              "Pay line",
            )
          : ""),
    )
  );
}

function financeOverviewLedgerBody(s, uiState, h) {
  const view = normalizeLedgerView({
    ...(uiState.ledgerView || {}),
    page: uiState.ledgerView?.page || uiState.ledgerPage || 1,
  });
  return ledgerPanel(s, view, h);
}

/** Finances → Overview: KPI strip + 4 sub-tabs (UI layout only; no finance math changes). */
export function financeOverviewPanel(s, uiState = {}, h) {
  if (h == null && uiState && typeof uiState.panel === "function") {
    h = uiState;
    uiState = {};
  }
  const activeSub = normalizeFinanceOverviewSubTab(uiState.financeOverviewSubTab);
  const tabBar =
    '<div class="sub-tabs finance-overview-tabs" role="tablist" aria-label="Finances overview views" data-finance-overview-tabs>' +
    FINANCE_OVERVIEW_SUB_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (activeSub === id) +
        '" class="' +
        (activeSub === id ? "selected" : "") +
        '" data-action="financeOverviewTab" data-id="' +
        id +
        '">' +
        label +
        "</button>",
    ).join("") +
    "</div>";

  let body = "";
  if (activeSub === "balance") {
    body = balanceSheetPanel(s, h);
  } else if (activeSub === "commitments") {
    body = commitmentsPanel(s, h) + companyValuationPanel(s, h);
  } else if (activeSub === "loans") {
    body = financeOverviewLoansBody(s, h);
  } else {
    body = financeOverviewLedgerBody(s, uiState, h);
  }

  return (
    '<div class="fin-overview" data-finance-overview-sub="' +
    activeSub +
    '">' +
    financeOverviewKpiStrip(s, h) +
    tabBar +
    '<div class="fin-overview-body" data-finance-overview-body="' +
    activeSub +
    '">' +
    body +
    "</div></div>"
  );
}

export function expirationAlertsPanel(s, { panel, table, btn, esc }) {
  const alerts = getContractExpirationAlerts(s, 26);
  if (!alerts.length) {
    return panel(
      "Contract & Rights Expiration Alerts",
      "<p>No talent agreements, exclusive locks, IP rights, or licensing deals expiring within the next 26 weeks.</p>",
    );
  }
  return panel(
    "Contract & Rights Expiration Alerts (" + alerts.length + ")",
    table(
      "Type|Item|Status|Weeks Left|Action",
      alerts.slice(0, 12).map((al) => [
        '<span class="badge-' + (al.severity === "urgent" ? "warn" : "muted") + '">' + esc(al.kind) + "</span>",
        "<strong>" + esc(al.title) + "</strong>",
        esc(al.detail),
        al.weeksLeft + " wk",
        btn("Review →", "page", al.targetPage),
      ]),
    ),
  );
}

export function bulkProductionPanel(
  s,
  slateFilms,
  { panel, table, select, btn, esc },
) {
  const bottlenecks = productionBottlenecks(s);
  if (!slateFilms.length) return "";
  return panel(
    "Bulk Production Management & Bottlenecks",
    (bottlenecks.length
      ? '<div class="bottleneck-bar"><strong>Bottlenecks (' +
        bottlenecks.length +
        "):</strong> " +
        bottlenecks
          .slice(0, 5)
          .map((b) => esc(b.title + " — " + b.reason))
          .join(" · ") +
        "</div>"
      : "<p><small>No active production bottlenecks detected.</small></p>") +
      '<form data-action="bulkProduction" class="bulk-form">' +
      '<div class="bulk-select-list">' +
      slateFilms
        .map(
          (f) =>
            '<label class="bulk-item"><input type="checkbox" name="bulkFilm" value="' +
            f.id +
            '" checked> ' +
            esc(f.title) +
            " <small>(" +
            esc(f.stage) +
            (f.priority ? " · " + esc(f.priority) : "") +
            (f.marketingTier ? " · " + esc(f.marketingTier) : "") +
            (f.autoLicense ? " · Auto-License" : "") +
            (f.coProduction ? " · Co-Prod" : "") +
            ")</small></label>",
        )
        .join("") +
      "</div>" +
      select("Bulk operation", "op", [
        ["setPriority", "Set Priority"],
        ["setMarketingTier", "Set Marketing Tier"],
        ["toggleAutoLicense", "Set Auto-Licensing"],
        ["toggleHold", "Toggle Hold"],
      ]) +
      select("Priority", "priority", PRIORITIES) +
      select("Marketing tier", "tier", MARKETING_TIERS) +
      select("Auto-license / Hold value", "enabled", [
        ["true", "Enable / On"],
        ["false", "Disable / Off"],
      ]) +
      '<button type="submit" class="gold">Apply Bulk Action</button>' +
      "</form>",
  );
}

export function coProductionPanel(
  s,
  f,
  { panel, stats, form, field, select, btn, esc },
) {
  if (!f) return "";
  const rivals = (s.companies || [])
    .map((c, i) => ({ i, c }))
    .filter(({ c }) => !c.acquired);
  const cp = f.coProduction;
  const canEdit = !isSoldStudioFilm(f) && !["In theaters", "Library", "Cancelled"].includes(f.stage);
  const c = initCorporate(s);

  return panel(
    "Studio Co-Production & Corporate Attribution",
    (cp
      ? '<p><span class="badge-gold">Co-Production</span> Partner: <strong>' +
        esc(cp.partnerName) +
        "</strong> · IP Owner: " +
        esc(cp.ipOwner) +
        "</p>" +
        stats([
          ["Your Budget Split", cp.budgetSplitPct + "%"],
          ["Your Marketing Split", cp.marketingSplitPct + "%"],
          ["Your Receipts Split", cp.revenueSplitPct + "%"],
          [
            "Eligible Producers (Best Picture)",
            cp.eligibleProducers.map((p) => p.name + " (" + p.studio + ")").join(", "),
          ],
        ])
      : "<p>Solo studio production (100% cost &amp; receipts). Configure a rival studio co-production partner to split budget, marketing, and theatrical receipts with dual-studio Best Picture producer attribution and zero WW gross double-counting.</p>") +
      (canEdit && rivals.length
        ? "<details><summary>" +
          (cp ? "Edit Co-Production Terms" : "Configure Studio Co-Production") +
          "</summary>" +
          form(
            "configureCoProduction",
            '<input type="hidden" name="id" value="' +
              f.id +
              '">' +
              select(
                "Partner studio",
                "partnerCompany",
                [["", "None (Solo Production)"], ...rivals.map(({ i, c: co }) => [String(i), co.label])],
                cp ? String(cp.partnerCompany) : "",
              ) +
              field("Your budget split (%)", "budgetSplitPct", cp?.budgetSplitPct ?? 50, 20, 80) +
              field("Your marketing split (%)", "marketingSplitPct", cp?.marketingSplitPct ?? 50, 20, 80) +
              field("Your receipts split (%)", "revenueSplitPct", cp?.revenueSplitPct ?? 50, 20, 80) +
              select("IP ownership", "ipOwner", ["Shared", "Player", "Partner"], cp?.ipOwner || "Shared"),
            "Save Co-Production",
            f.id,
          ) +
          "</details>"
        : "") +
      '<div class="auto-lic-row"><span>Automatic licensing renewal for this film: <strong>' +
      (filmAutoLicenseEnabled(s, f) ? "Enabled" : "Disabled") +
      "</strong></span> " +
      btn(
        filmAutoLicenseEnabled(s, f)
          ? "Disable Auto-License"
          : "Enable Auto-License",
        "setFilmAutoLicense",
        f.id + ":" + (!filmAutoLicenseEnabled(s, f) ? "1" : "0"),
      ) +
      "</div>",
  );
}

export function visualReleaseCalendarPanel(
  s,
  { panel, stats, btn, esc, form, field, select, table, filmLink },
  selectedYear,
  filters = {},
) {
  const cal = buildVisualReleaseCalendar(s, { year: selectedYear, filters });
  const options = calendarFilterOptions(s);
  const genres = [["all", "All genres"], ...options.genres.map((g) => [g, g])];
  const franchises = [["all", "All franchises"], ...options.franchises];
  const movable = (s.films || []).filter((f) => canRescheduleFilm(s, f));
  const selectedFilm = movable[0];
  const previewWeek = selectedFilm
    ? (selectedFilm.release ?? selectedFilm.targetWeek ?? s.week + 8)
    : s.week + 8;
  const preview = selectedFilm ? inspectReschedule(s, selectedFilm, { week: previewWeek }) : null;

  const filterBar =
    '<div class="cal-filters">' +
    select("Studio", "calStudio", [
      ["all", "All studios"],
      ["player", "Your studio"],
      ["rivals", "Rival studios"],
    ], filters.studio || "all") +
    select("Subsidiary", "calSubsidiary", options.subsidiaries, filters.subsidiary || "all") +
    select("Genre", "calGenre", genres, filters.genre || "all") +
    select("Franchise", "calFranchise", franchises, filters.franchise || "all") +
    select("Distribution partner", "calPartner", options.partners, filters.partner || "all") +
    select("Release status", "calStatus", [
      ["all", "All statuses"],
      ["scheduled", "Scheduled"],
      ["unscheduled", "Unscheduled"],
      ["marketing", "In marketing"],
      ["released", "Released"],
      ["commitment", "Contractual commitment"],
    ], filters.status || "all") +
    "</div>";

  const unscheduled = cal.unscheduled.length
    ? table(
        "Film|Stage|Label|Action",
        cal.unscheduled.map((f) => [
          esc(f.title) + (f.premiere ? " · Festival pickup" : ""),
          esc(f.stage),
          esc(f.subsidiaryId != null ? subsidiaryNameFor(s, f.subsidiaryId) || "Subsidiary" : s.studio) +
            filmDistributorBadge(s, f, esc),
          "Place on calendar below",
        ]),
      )
    : "<p>No completed films are waiting for a date.</p>";

  const conflictRows = cal.months
    .flatMap((m) => m.conflicts.map((text) => [m.label, esc(text)]))
    .slice(0, 12);
  const conflictPanel = conflictRows.length
    ? table("Month|Scheduling note", conflictRows)
    : "<p>No overlapping windows or contract issues on this year's grid.</p>";

  const rescheduleForm = movable.length && form
    ? form(
        "rescheduleRelease",
        select(
          "Film",
          "id",
          movable.map((f) => [f.id, f.title + " · " + f.stage]),
        ) +
          field("Domestic opening in weeks", "wait", 8, 1, 520) +
          field("International opening in weeks", "intlWait", 8, 1, 520) +
          select("If a contract conflicts", "resolution", [
            ["review", "Show the conflict first"],
            ["accept", "Accept the contractual consequences"],
            ["resolve", "Use another eligible agreement"],
            ["renegotiate", "Ask to renegotiate the deal"],
          ]) +
          (preview && !preview.ok
            ? "<p class=\"cal-warn\">" + esc(preview.reasons.join(" · ")) + "</p>"
            : "<p>Move a booked film, set a first date, or split domestic and international openings.</p>"),
        "Update release date",
      ) +
      form(
        "delayRelease",
        select(
          "Film",
          "id",
          movable.map((f) => [f.id, f.title + " · " + f.stage]),
        ) +
          select("If a contract conflicts", "resolution", [
            ["review", "Show the conflict first"],
            ["accept", "Accept the contractual consequences"],
            ["resolve", "Use another eligible agreement"],
            ["renegotiate", "Ask to renegotiate the deal"],
          ]),
        "Hold without a date",
      ) +
      (cal.unscheduled.length
        ? form(
            "restoreRelease",
            select(
              "Unscheduled film",
              "id",
              cal.unscheduled.map((f) => [f.id, f.title]),
            ) +
              field("Return in weeks", "wait", 8, 1, 520) +
              select("If a contract conflicts", "resolution", [
                ["review", "Show the conflict first"],
                ["accept", "Accept the contractual consequences"],
                ["resolve", "Use another eligible agreement"],
                ["renegotiate", "Ask to renegotiate the deal"],
              ]),
            "Place on calendar",
          )
        : "")
    : "<p>Finish a film or acquire a festival title to schedule it here.</p>";

  return (
    panel(
      "Visual Release Calendar · " + cal.year,
      "<p>Centralized Release Calendar for your slate, subsidiaries, rival studios, franchise plans, festival pickups, and distribution windows.</p>" +
        filterBar +
        '<div class="cal-toolbar">' +
        btn("◀ " + (cal.year - 1), "calYear", cal.year - 1) +
        "<strong>" +
        cal.year +
        " Theatrical &amp; Streaming Grid</strong>" +
        btn(cal.year + 1 + " ▶", "calYear", cal.year + 1) +
        "</div>" +
        stats([
          ["Your Releases (" + cal.year + ")", cal.totalPlayerReleases],
          ["Rival Releases", cal.totalRivalReleases],
          ["Conflict Months", cal.totalConflicts],
          ["Waiting for a date", cal.unscheduled.length],
        ]) +
        '<div class="cal-grid">' +
        cal.months
          .map(
            (m) =>
              '<div class="cal-cell' +
              (m.hasConflict ? " cal-conflict" : "") +
              '">' +
              '<div class="cal-cell-head"><strong>' +
              m.label +
              " Q" +
              m.quarter +
              '</strong><span class="cal-density cal-d-' +
              m.density.toLowerCase().replace(/\s+/g, "-") +
              '">' +
              esc(m.density) +
              " (" +
              m.totalCount +
              ")</span></div>" +
              (m.playerReleases.length
                ? m.playerReleases
                    .map(
                      (pf) =>
                        '<div class="cal-item cal-player">★ ' +
                        calendarFilmTitle(s, pf, { esc, filmLink }, pf.title) +
                        (pf.formats?.length ? " · " + esc(pf.formats.filter((fmt) => fmt !== "Standard 2D").join(" + ")) : "") +
                        (pf.window && pf.window !== "Domestic" ? " · " + esc(pf.window) : "") +
                        (pf.studio && pf.subsidiaryId != null ? " · " + esc(pf.studio) : "") +
                        filmDistributorBadge(s, (s.films || []).find((film) => film.id === pf.id) || pf, esc) +
                        (pf.franchise ? " · " + esc(pf.franchise) : "") +
                        (pf.festival ? " · Festival" : "") +
                        (pf.coProd ? " <small>[Co-Prod]</small>" : "") +
                        "</div>",
                    )
                    .join("")
                : "") +
              (m.commitments.length
                ? m.commitments
                    .map(
                      (c) =>
                        '<div class="cal-item cal-commit">' +
                        esc(c.partner || c.title) +
                        " window" +
                        (c.formatSummary ? " · " + esc(c.formatSummary) : "") +
                        "</div>",
                    )
                    .join("")
                : "") +
              (m.rivalReleases.length
                ? (() => {
                    const soldIndie = m.rivalReleases.filter((rf) => {
                      const source = (s.competition || []).find((x) => x.id === rf.id);
                      return source?.indieAuctionFilmId != null;
                    });
                    const otherRivals = m.rivalReleases.filter((rf) => !soldIndie.includes(rf));
                    const shown = [...soldIndie, ...otherRivals.slice(0, 3)];
                    const extra = Math.max(0, otherRivals.length - 3);
                    return (
                      shown
                        .map(
                          (rf) =>
                            '<div class="cal-item cal-rival">' +
                            esc(rf.studio) +
                            ": " +
                            calendarFilmTitle(s, rf, { esc, filmLink }, rf.title) +
                            "</div>",
                        )
                        .join("") +
                      (extra > 0 ? '<div class="cal-more">+' + extra + " more rival(s)</div>" : "")
                    );
                  })()
                : '<div class="cal-empty">Open window</div>') +
              (m.conflicts.length
                ? '<div class="cal-warn">⚠ ' + esc(m.conflicts[0]) + "</div>"
                : "") +
              "</div>",
          )
          .join("") +
        "</div>",
    ) +
    panel("Unscheduled completed films", unscheduled) +
    panel("Scheduling conflicts", conflictPanel) +
    panel("Reschedule a release", rescheduleForm)
  );
}

export function autoLicensingPanel(s, { panel, table, btn, esc, money }) {
  const c = initCorporate(s);
  const libFilms = [
    ...(s.films || []).filter((f) => f.stage === "Library"),
    ...acquiredLibraryFilms(s),
  ];
  return panel(
    "Automatic Licensing Renewals",
    '<div class="auto-lic-row"><span>Studio-wide default: <strong>' +
      (c.autoLicenseDefault ? "Enabled" : "Disabled") +
      "</strong></span> " +
      btn(
        c.autoLicenseDefault ? "Disable Studio Auto-Licensing" : "Enable Studio Auto-Licensing",
        "setAutoLicenseDefault",
        c.autoLicenseDefault ? "0" : "1",
        "gold",
      ) +
      "</div>" +
      "<p><small>When enabled, expired licensing deals on Library titles automatically renew on every open channel, using the highest-value available buyer for each. Exclusive windows stay exclusive.</small></p>" +
      (libFilms.length
        ? table(
            "Library Film|Auto-Renew|Active Deals|Action",
            libFilms.slice(0, 15).map((f) => {
              const on = filmAutoLicenseEnabled(s, f);
              return [
                esc(f.title) + (f.acquiredCatalog ? " · Catalog" : ""),
                on ? '<span class="badge-ok">Auto</span>' : '<span class="badge-muted">Manual</span>',
                (f.deals || []).filter((d) => d.end > s.week).length,
                btn(
                  on ? "Set Manual" : "Set Auto",
                  "setFilmAutoLicense",
                  f.id + ":" + (on ? "0" : "1"),
                ),
              ];
            }),
          )
        : "") +
      (c.autoLicenseLog.length
        ? "<h4>Recent Automatic Renewals</h4>" +
          table(
            "Date|Film|Channel|Buyer|Upfront",
            c.autoLicenseLog
              .slice(-8)
              .reverse()
              .map((l) => [
                date(s, l.week),
                esc(l.title),
                esc(l.channel),
                esc(l.buyer),
                money(l.upfront),
              ]),
          )
        : ""),
  );
}

export function financialReportModal(
  s,
  period,
  { stats, table, btn, esc, money },
  copied = false,
) {
  if (!period) return "";
  const rep = generateFinancialReport(s, period);
  const b = rep.branding;
  const inc = rep.incomeStatement;
  const bs = rep.balanceSheet;
  const cf = rep.cashFlow;
  const plainText = formatFinancialReportText(rep);
  const periodLabel = b.periodLabel || financialReportPeriodLabel(b.period);
  const lineOpts = incomeStatementLineOptions(
    s,
    rep.window?.afterWeek,
    rep.window?.endWeek,
    inc,
  );
  const showStreaming = Boolean(rep.streaming?.inPeriod || inc.streamingSubscriptionsRevenue || inc.streamingPlatformCosts);

  return (
    '<div class="fin-modal-backdrop" role="dialog" aria-modal="true" aria-label="Studio Financial Report">' +
    '<div class="fin-modal">' +
    '<div class="fin-modal-header">' +
    "<div><small>OFFICIAL STUDIO FINANCIAL STATEMENT · " +
    esc(periodLabel.toUpperCase()) +
    "</small><h3>" +
    esc(b.studio) +
    "</h3><p>As of " +
    esc(b.date) +
    " (Q" +
    b.quarter +
    " " +
    b.year +
    ") · Head of Studio: " +
    esc(b.producer) +
    " · Founder Equity: " +
    b.founderEquityPct +
    "%</p></div>" +
    '<div class="fin-modal-actions">' +
    btn(copied ? "Copied ✓" : "Copy Report", "copyFinReport", period, "gold") +
    btn("Print", "printFinReport", period) +
    btn("Close", "closeFinReport", 0) +
    "</div></div>" +
    '<div class="fin-modal-tabs">' +
    ["Quarterly", "Annual", "All-Time"]
      .map((p) => btn(p, "openFinReport", p, p === period ? "selected" : ""))
      .join("") +
    "</div>" +
    stats([
      ["Period Revenue", money(inc.totalRevenue)],
      ["Period Expenses", money(inc.totalExpenses)],
      ["Net Operating Income", money(inc.netOperatingIncome)],
      ["Closing Cash", money(cf.closingCash ?? cf.endingCash)],
      ["Total Assets", money(bs.assets.total)],
      ["Total Net Worth", money(bs.equity.netWorth)],
    ]) +
    '<div class="grid">' +
    "<div><h4>Income Statement (" +
    esc(periodLabel) +
    ")</h4>" +
    table("Line Item|Amount", [
      ...incomeStatementRevenueLines(inc, lineOpts).map((row) => [row.label, money(row.amount)]),
      ["<strong>Total Revenue</strong>", "<strong>" + money(inc.totalRevenue) + "</strong>"],
      ...incomeStatementExpenseLines(inc, lineOpts).map((row) => [row.label, money(-row.amount)]),
      ["<strong>Total Expenses</strong>", "<strong>" + money(-inc.totalExpenses) + "</strong>"],
      ["<strong>Net Operating Income</strong>", "<strong>" + money(inc.netOperatingIncome) + "</strong>"],
    ]) +
    "</div><div><h4>Cash Flow Summary (" +
    esc(periodLabel) +
    ")</h4>" +
    table("Cash Flow Activity|Amount", [
      ["Opening Cash", money(cf.openingCash)],
      ["Operating Cash Flow", money(cf.operatingCashFlow)],
      ...cashFlowOperatingLines(cf, inc).map((row) => [row.label, money(row.amount)]),
      ["Investing Cash Flow", money(cf.investingCashFlow)],
      ...cashFlowInvestingLines(cf).map((row) => [row.label, money(row.amount)]),
      ["Financing Cash Flow", money(cf.financingCashFlow)],
      ...cashFlowFinancingLines(cf).map((row) => [row.label, money(row.amount)]),
      ...(cf.scopeCashAdjustment ? [["Cash movements outside this view", money(cf.scopeCashAdjustment)]] : []),
      ...(cf.cashReconciliation ? [["Cash reconciliation", money(cf.cashReconciliation)]] : []),
      ["<strong>Net Cash Change</strong>", "<strong>" + money(cf.netCashChange) + "</strong>"],
      ["<strong>Closing Cash</strong>", "<strong>" + money(cf.closingCash ?? cf.endingCash) + "</strong>"],
    ]) +
    "<h4>Balance Sheet Snapshot</h4>" +
    table("Summary|Amount", [
      ["Total Assets", money(bs.assets.total)],
      ["Total Liabilities", money(bs.liabilities.total)],
      ["Founder Equity (" + bs.equity.founderPct + "%)", money(bs.equity.founderEquity)],
      ["Investor Equity (" + bs.equity.externalPct + "%)", money(bs.equity.externalInvestorEquity)],
    ]) +
    "</div></div>" +
    (rep.topFilms.length
      ? "<h4>Top Performing Films</h4>" +
        table(
          showStreaming
            ? "Title|WW Gross|Theatrical Net|Post-Theatrical|Lifetime Net|Signups (memo)"
            : "Title|WW Gross|Theatrical Net|Post-Theatrical|Lifetime Net",
          rep.topFilms.map((f) => {
            const row = [
              esc(f.title) + (f.coProduction ? ' <span class="badge-gold">Co-Prod</span>' : ""),
              money(f.worldwideGross),
              f.theatricalNet == null ? "—" : money(f.theatricalNet),
              f.postTheatricalReceipts == null ? "—" : money(f.postTheatricalReceipts),
              money(f.lifetimeNet ?? f.net),
            ];
            if (showStreaming) {
              row.push(f.streaming ? Number(f.signups || 0).toLocaleString("en-US") : "—");
            }
            return row;
          }),
        )
      : "") +
    '<details class="fin-export-details"><summary>Plain-Text Export / Copy Source</summary>' +
    '<textarea class="fin-report-raw" readonly rows="6" aria-label="Plain text financial report">' +
    esc(plainText) +
    "</textarea></details>" +
    "</div></div>"
  );
}
