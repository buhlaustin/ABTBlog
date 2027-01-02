import {
  initOwnership,
  capTable,
  FUNDING_ROUND_TYPES,
  canGoPublic,
  activeBondPrincipal,
  FUNDING_ROUND_AMOUNT_MAX,
  CORPORATE_BOND_PRINCIPAL_MAX,
  CORPORATE_BOND_TERM_YEARS_MAX,
  SHARE_BUYBACK_AMOUNT_MAX,
  fundingRoundDropdownLabel,
  fundingRoundInvestor,
  fundingRoundLabel,
  previewIPO,
  previewStockSplit,
  publicCompanySnapshot,
  formatShareCount,
  formatSplitRatioLabel,
  FORWARD_SPLIT_RATIOS,
  REVERSE_SPLIT_RATIOS,
  SUGGESTED_IPO_TARGET_LOW,
  SUGGESTED_IPO_TARGET_HIGH,
  PUBLIC_EQUITY_BLOCK_REASON,
  previewFounderSale,
} from "./ownership.js";
import {
  investorDashboard,
  previewPrivatePlacement,
  initPublicMarkets,
} from "./public-markets.js";
import { date } from "./world.js";
import {
  initExecSuite,
  EXEC_ROLES,
  EXEC_ROLE_IDS,
  computeExecEffectiveness,
  execEfficiencyModifiers,
  subsidiaryLeadershipRows,
  usesPortfolioPresident,
  PORTFOLIO_PRESIDENT_ROLE,
  SUBSIDIARY_PRESIDENT_ROLE,
  managedExecutiveSeat,
} from "./executives-p4c.js";
import {
  initStartupFinance,
  eligibleFinancingPaths,
  eligibleCrowdfundingProjects,
  isPreFundingProtected,
  financingRaisedDisplay,
  eligibleCommercialPartners,
} from "./startup-finance.js";
import {
  initOpex,
  OFFICE_TIERS,
  OFFICE_TIER_ORDER,
  STAFFING_MODELS,
  WORK_ARRANGEMENTS,
  MAX_DEPT_HEADCOUNT,
  computeOpexBreakdown,
  computeBurnAndRunway,
  consolidatedFinancialStatements,
  OPEX_SUB_TABS,
  resolveOpexSubTab,
  visibleConsolidatedSubsidiaries,
} from "./opex.js";
import { initCorporate } from "./corporate.js";
import { computeCreditProfile } from "./finance.js";

function demandBreakdownHtml(d, esc) {
  const sources = (d.demandSources || []).filter((row) => (row.amount || 0) > 0);
  const items = sources.length
    ? sources
        .map((row) => "<li><span>" + esc(row.label) + "</span><span>+" + Number(row.amount).toFixed(1) + "</span></li>")
        .join("")
    : "<li><span>No current sources</span><span>+0.0</span></li>";
  const current = Number(d.currentUnits ?? d.workloadUnits ?? 0).toFixed(1);
  const smoothed = Number(d.smoothedUnits ?? d.workloadUnits ?? 0).toFixed(1);
  return (
    '<div class="dept-demand-pop" role="dialog" aria-label="Demand sources for ' + esc(d.name) + '">' +
    "<ul>" + items + "</ul>" +
    '<div class="dept-demand-pop-foot">Now ' + current + " · smoothed " + smoothed + "</div>" +
    "</div>"
  );
}

function cardForm(action, html, label, btnClass = "", id = "") {
  return (
    '<form class="card-form" data-action="' +
    action +
    '" data-id="' +
    id +
    '">' +
    html +
    '<div class="form-actions"><button class="' +
    btnClass +
    '">' +
    label +
    "</button></div></form>"
  );
}

export const CAP_TABLE_SUB_TABS = [
  ["cap", "Cap Table"],
  ["financing", "Financing Hub"],
  ["credit", "Credit & Liquidity"],
  ["capital", "Capital Structure"],
  ["ipo", "IPO"],
  ["history", "History"],
];

/** UI-only: hide financing outcome banners after more than 10 in-game weeks. */
export const CAP_TABLE_ALERT_MAX_AGE_WEEKS = 10;

export function capTableAlertKey(kind, week, name) {
  return String(kind || "") + ":" + Number(week || 0) + ":" + String(name || "");
}

export function isCapTableAlertStale(week, currentWeek, maxAge = CAP_TABLE_ALERT_MAX_AGE_WEEKS) {
  return Number(currentWeek || 0) - Number(week || 0) > maxAge;
}

function wrapCapScroll(html, extraClass) {
  return String(html || "").replace(
    '<div class="scroll">',
    '<div class="scroll ' + extraClass + '">',
  );
}

function formatEps(eps) {
  const value = Number(eps) || 0;
  if (value === 0) return "$0.00";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs < 0.01) return sign + "<$0.01";
  return sign + "$" + abs.toFixed(2);
}

function earningsResultLabel(result) {
  const text = String(result || "");
  if (text === "in line") return "In line";
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function pctLabel(n) {
  const v = Number(n) || 0;
  return (v >= 0 ? "+" : "") + v.toFixed(2) + "%";
}

function sharePriceChart(s, history, esc) {
  const pts = (history || []).filter((p) => p && Number(p.price) > 0);
  if (!pts.length) return '<p class="panel-empty">Share price history will appear after the first trading week.</p>';
  const w = 960;
  const h = 220;
  const padL = 64;
  const padR = 18;
  const padT = 22;
  const padB = 42;
  const prices = pts.map((p) => Number(p.price) || 0);
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const range = Math.max(0.01, maxP - minP);
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const xOf = (i) => (pts.length === 1 ? padL + innerW / 2 : padL + (i * innerW) / (pts.length - 1));
  const yOf = (v) => padT + innerH - ((v - minP) / range) * innerH;
  const line = pts.map((p, i) => xOf(i).toFixed(1) + "," + yOf(p.price).toFixed(1)).join(" ");
  const labelIdx = pts.length === 1 ? [0] : pts.length === 2 ? [0, pts.length - 1] : [0, Math.floor((pts.length - 1) / 2), pts.length - 1];
  const axis = labelIdx
    .map((i, n) => {
      const anchor = n === 0 ? "start" : n === labelIdx.length - 1 ? "end" : "middle";
      return (
        '<text x="' +
        xOf(i).toFixed(1) +
        '" y="' +
        (h - 12) +
        '" text-anchor="' +
        anchor +
        '" fill="#d1d5db" font-size="13">' +
        esc(date(s, pts[i].week ?? 0)) +
        "</text>"
      );
    })
    .join("");
  return (
    '<svg class="ipo-price-chart" viewBox="0 0 ' +
    w +
    " " +
    h +
    '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Share price history">' +
    '<text x="6" y="' +
    (padT + 4) +
    '" fill="#d1d5db" font-size="14">$' +
    maxP.toFixed(2) +
    "</text>" +
    '<text x="6" y="' +
    (padT + innerH) +
    '" fill="#d1d5db" font-size="14">$' +
    minP.toFixed(2) +
    "</text>" +
    '<polyline fill="none" stroke="#e8b84a" stroke-width="2.6" points="' +
    line +
    '" />' +
    axis +
    "</svg>"
  );
}

function optionalPriceField(label, name, value) {
  return (
    '<label>' +
    label +
    '<input name="' +
    name +
    '" value="' +
    (value == null ? "" : String(value)) +
    '" type="number" min="1" max="10000" step="0.01"></label>'
  );
}

function ipoPlannerHtml(s, { field, esc, money, stats }, state) {
  const ipoCheck = canGoPublic(s);
  if (!ipoCheck.eligible) {
    return (
      '<p class="panel-hint">IPO eligibility: ' +
      esc(ipoCheck.reason || "Build studio valuation to $50M+") +
      "</p>"
    );
  }
  const ticker = state.ipoTicker || initOwnership(s).publicCompany.ticker;
  const floatPct = state.ipoFloatPct ?? 20;
  const targetLow = state.ipoTargetLow == null ? "" : String(state.ipoTargetLow);
  const targetHigh = state.ipoTargetHigh == null ? "" : String(state.ipoTargetHigh);
  let preview;
  try {
    preview = previewIPO(s, {
      ticker,
      floatPct,
      targetPriceLow: targetLow,
      targetPriceHigh: targetHigh,
    });
  } catch (err) {
    preview = previewIPO(s, { ticker, floatPct });
  }
  const confirm = Boolean(state.ipoConfirm);
  return (
    '<form class="card-form ipo-planner-form" data-action="launchIPO">' +
    '<div class="ipo-planner-fields">' +
    field("Ticker", "ticker", ticker) +
    field("Float %", "floatPct", floatPct, 10, 45) +
    optionalPriceField("Target Low ($)", "targetPriceLow", targetLow) +
    optionalPriceField("Target High ($)", "targetPriceHigh", targetHigh) +
    "</div>" +
    '<p class="panel-hint">Leave the target range blank to list at the current price with no split.</p>' +
    '<div class="form-actions"><button type="button" data-action="ipoSuggestRange">Use suggested $' +
    SUGGESTED_IPO_TARGET_LOW +
    "–$" +
    SUGGESTED_IPO_TARGET_HIGH +
    " range</button></div>" +
    stats([
      ["Offer Price", "$" + preview.offerPrice.toFixed(2)],
      ["Shares Sold", formatShareCount(preview.sharesSold)],
      ["Gross Proceeds", money(preview.grossProceeds)],
      ["Underwriting Fee", money(preview.underwritingFee)],
      ["Net Proceeds", money(preview.netProceeds)],
      ["Post-IPO Market Cap", money(preview.postCap)],
      ["Float", preview.floatPct.toFixed(0) + "%"],
      ["Founder After IPO", preview.founderPctAfter.toFixed(2) + "%"],
    ]).replace('class="stats"', 'class="stats ipo-preview-stats"') +
    '<div class="ipo-split-preview">' +
    "<h4>" +
    esc(preview.splitLabel) +
    "</h4>" +
    (Math.abs((preview.splitRatio ?? 1) - 1) > 1e-9
      ? '<p class="panel-hint">The offer price is set by splitting existing shares before new shares are issued. Company value, proceeds, and ownership percentages stay the same.</p>'
      : "") +
    stats([
      ["Founder Shares Before", formatShareCount(preview.founderSharesBefore)],
      ["Founder Shares After", formatShareCount(preview.founderSharesAfterSplit)],
      ["Founder Stake Before", money(preview.founderStakeBefore)],
      ["Founder Stake After", money(preview.founderStakeAfterSplit)],
      ["Pre-IPO Valuation", money(preview.preMoney)],
      ["Founder Stake After IPO", money(preview.founderStakeAfterIpo)],
    ]).replace('class="stats"', 'class="stats ipo-preview-stats"') +
    "</div>" +
    (confirm
      ? '<p class="panel-hint">Confirm the listing at $' +
        preview.offerPrice.toFixed(2) +
        " with " +
        preview.floatPct +
        "% sold to the public.</p>" +
        '<div class="form-actions"><button class="gold" type="submit">Confirm IPO →</button>' +
        '<button type="button" data-action="ipoCancelConfirm">Back</button></div>'
      : '<div class="form-actions"><button class="gold" type="button" data-action="ipoReview">Review IPO →</button></div>') +
    "</form>"
  );
}

function founderSaleCard(s, helpers, state) {
  const { field, esc, money, stats } = helpers;
  const mode = state.saleMode === "shares" ? "shares" : "pct";
  const pct = state.salePct ?? 5;
  const shares = state.saleShares ?? "";
  let preview = null;
  let err = "";
  try {
    preview = previewFounderSale(s, mode === "shares" ? { shares } : { pct });
  } catch (e) {
    err = e?.message || "Unable to preview this sale";
  }
  const confirming = Boolean(state.saleConfirm) && preview;
  return (
    '<div class="action-card founder-sale-card"><h4>Founder Share Sale</h4>' +
    '<p class="action-card-desc">Sell your own shares to the public. Proceeds go to personal cash. Larger blocks sell at a bigger discount and can lower the share price. The studio does not receive this money and no new shares are issued.</p>' +
    '<div class="ipo-planner-fields">' +
    '<label>Sell By<select name="saleMode" data-sale-live="saleMode">' +
    '<option value="pct"' +
    (mode === "pct" ? " selected" : "") +
    ">Percent of holding</option>" +
    '<option value="shares"' +
    (mode === "shares" ? " selected" : "") +
    ">Number of shares</option></select></label>" +
    (mode === "shares"
      ? field("Shares", "saleShares", shares || 1000, 1, 1000000000, "1")
      : field("Percent of Holding", "salePct", pct, 0.1, 100, "0.1")) +
    "</div>" +
    (err
      ? '<p class="panel-hint">' + esc(err) + "</p>"
      : stats([
          ["Shares Sold", formatShareCount(preview.shares)],
          ["Discount", preview.discountPct.toFixed(1) + "%"],
          ["Price Per Share", "$" + preview.effectivePrice.toFixed(2)],
          ["Personal Proceeds", money(preview.proceeds)],
          ["Expected Price Drop", preview.priceDropPct.toFixed(1) + "%"],
          ["Share Price After", "$" + preview.sharePriceAfter.toFixed(2)],
          ["Founder Ownership Before", preview.founderPctBefore.toFixed(2) + "%"],
          ["Founder Ownership After", preview.founderPctAfter.toFixed(2) + "%"],
          ["Founder Stake Before", money(preview.founderStakeBefore)],
          ["Founder Stake After", money(preview.founderStakeAfter)],
        ]).replace('class="stats"', 'class="stats ipo-preview-stats"') +
        (confirming
          ? '<form class="card-form" data-action="executeFounderSale">' +
            (mode === "shares"
              ? '<input type="hidden" name="shares" value="' + esc(String(preview.shares)) + '">'
              : '<input type="hidden" name="pct" value="' + esc(String(pct)) + '">') +
            '<p class="panel-hint">Confirm the personal sale of ' +
            formatShareCount(preview.shares) +
            " shares at $" +
            preview.effectivePrice.toFixed(2) +
            " each. The share price is expected to fall " +
            preview.priceDropPct.toFixed(1) +
            "%.</p>" +
            '<div class="form-actions"><button class="gold">Confirm Personal Sale</button>' +
            '<button type="button" data-action="saleCancelConfirm">Back</button></div></form>'
          : '<div class="form-actions"><button type="button" class="gold" data-action="saleReview">Review Personal Sale</button></div>')) +
    "</div>"
  );
}

function placementCard(s, helpers, state) {
  const { field, select, esc, money, stats } = helpers;
  const pct = state.placementPct ?? 5;
  const partners = eligibleCommercialPartners(s);
  const chosen =
    state.placementPartner && partners.includes(String(state.placementPartner))
      ? String(state.placementPartner)
      : "";
  let preview = null;
  let err = "";
  try {
    preview = previewPrivatePlacement(s, chosen ? { pct, partner: chosen } : { pct });
  } catch (e) {
    err = e?.message || "Unable to preview this placement";
  }
  const selectedPartner = preview?.partner || chosen || partners[0] || "";
  const confirming = Boolean(state.placementConfirm) && preview;
  const partnerField =
    typeof select === "function"
      ? select(
          "Partner",
          "placementPartner",
          partners.map((name) => [name, name]),
          selectedPartner,
        )
      : '<label>Partner<select name="placementPartner">' +
        partners
          .map(
            (name) =>
              '<option value="' +
              esc(name) +
              '"' +
              (name === selectedPartner ? " selected" : "") +
              ">" +
              esc(name) +
              "</option>",
          )
          .join("") +
        "</select></label>";
  return (
    '<div class="action-card placement-card"><h4>Private Placement</h4>' +
    '<p class="action-card-desc">Sell new shares to a strategic partner. The studio receives the proceeds and existing holders are diluted.</p>' +
    '<div class="ipo-planner-fields placement-fields">' +
    partnerField +
    field("New Shares (%)", "placementPct", pct, 0.5, 19.9, "0.1") +
    "</div>" +
    (err
      ? '<p class="panel-hint">' + esc(err) + "</p>"
      : stats([
          ["Partner", esc(preview.partner)],
          ["Deal Price", "$" + preview.dealPrice.toFixed(2)],
          ["Discount", preview.discountPct.toFixed(1) + "%"],
          ["Gross Proceeds", money(preview.proceeds)],
          ["Founder After", preview.founderPctAfter.toFixed(2) + "%"],
          ["Shares Issued", formatShareCount(preview.shares)],
        ]).replace('class="stats"', 'class="stats ipo-preview-stats"') +
        (preview.cooldownLeft
          ? '<p class="panel-hint">Next placement available in ' + preview.cooldownLeft + " weeks.</p>"
          : confirming
            ? '<form class="card-form" data-action="executePrivatePlacement">' +
              '<input type="hidden" name="pct" value="' +
              esc(String(pct)) +
              '">' +
              '<input type="hidden" name="partner" value="' +
              esc(String(preview.partner)) +
              '">' +
              '<div class="form-actions"><button class="gold">Confirm Placement</button>' +
              '<button type="button" data-action="placementCancelConfirm">Back</button></div></form>'
            : '<div class="form-actions"><button type="button" class="gold" data-action="placementReview">Review Placement</button></div>')) +
    "</div>"
  );
}

function publicCompanyHtml(s, helpers, state) {
  const { stats, table, field, select, esc, money } = helpers;
  const snap = publicCompanySnapshot(s);
  const own = initOwnership(s);
  initPublicMarkets(s);
  const sub = ["overview", "investors", "earnings", "reactions", "split", "actions"].includes(state.ipoSubTab)
    ? state.ipoSubTab
    : "overview";
  const subNav =
    '<div class="sub-tabs ipo-sub-tabs" role="tablist" aria-label="Public company views">' +
    [
      ["overview", "Overview"],
      ["investors", "Investors"],
      ["earnings", "Earnings"],
      ["reactions", "Reactions"],
      ["split", "Stock Split"],
      ["actions", "Capital Actions"],
    ]
      .map(
        ([id, label]) =>
          '<button type="button" role="tab" aria-selected="' +
          (sub === id) +
          '" class="' +
          (sub === id ? "selected" : "") +
          '" data-action="ipoSubTab" data-id="' +
          id +
          '">' +
          label +
          "</button>",
      )
      .join("") +
    "</div>";

  if (sub === "investors") {
    const dash = investorDashboard(s);
    return (
      subNav +
      stats([
        ["Market Cap", money(dash.marketCap)],
        ["Fundamental Value", money(dash.fundamentalValue)],
        ["Premium / Discount", (dash.premiumPct > 0 ? "+" : "") + dash.premiumPct.toFixed(1) + "%"],
        ["Enterprise Value", money(dash.enterpriseValue)],
        ["EPS", formatEps(dash.eps)],
        ["P/E", dash.peLabel],
        ["Public Float", dash.floatPct.toFixed(2) + "%"],
        ["Insider Ownership", dash.insiderPct.toFixed(2) + "%"],
        ["Dividend Yield", dash.dividendYield.toFixed(2) + "%"],
        ["Earnings Period", dash.periodLabel],
      ]).replace('class="stats"', 'class="stats ipo-preview-stats"')
    );
  }

  if (sub === "earnings") {
    const pub = own.publicCompany;
    const rows = (pub.earningsHistory || [])
      .slice()
      .reverse()
      .map((e) => [
        esc(date(s, e.week || 0)),
        money(e.expected),
        money(e.actual),
        esc(earningsResultLabel(e.result)),
        (e.movePct > 0 ? "+" : "") + Number(e.movePct || 0).toFixed(1) + "%",
      ]);
    return (
      subNav +
      stats([
        ["Current Expectation", money(pub.marketExpectation || 0)],
        ["Next Report", date(s, (pub.lastEarningsWeek ?? pub.ipoWeek ?? 0) + 13)],
      ]).replace('class="stats"', 'class="stats ipo-preview-stats"') +
      (rows.length
        ? wrapCapScroll(table("Date|Expected|Actual|Result|Move", rows), "cap-history-table")
        : '<p class="panel-empty">Quarterly results will appear after the first reporting period.</p>')
    );
  }

  if (sub === "reactions") {
    const rows = (own.publicCompany.reactions || []).map((r) => [
      esc(date(s, r.week || 0)),
      esc(r.cause),
      (r.effectPct > 0 ? "+" : "") + Number(r.effectPct || 0).toFixed(1) + "%",
    ]);
    return (
      subNav +
      (rows.length
        ? wrapCapScroll(table("Date|Cause|Effect", rows), "cap-history-table")
        : '<p class="panel-empty">No investor reactions yet.</p>')
    );
  }

  if (sub === "split") {
    const kind = state.splitKind === "reverse" ? "reverse" : "forward";
    const factor = Number(state.splitFactor) || (kind === "reverse" ? 2 : 2);
    let preview = null;
    let previewError = "";
    try {
      preview = previewStockSplit(s, { kind, factor });
    } catch (err) {
      previewError = err?.message || "Unable to preview this split";
    }
    const confirming = Boolean(state.splitConfirm) && preview;
    const historyRows = (own.splits || [])
      .slice()
      .reverse()
      .map((sp) => [
        esc(date(s, sp.week || 0)),
        esc(sp.label || formatSplitRatioLabel(sp.ratio)),
        "$" + Number(sp.priceBefore || 0).toFixed(2),
        "$" + Number(sp.priceAfter || 0).toFixed(2),
        formatShareCount(sp.sharesBefore || 0) + " → " + formatShareCount(sp.sharesAfter || 0),
      ]);
    return (
      subNav +
      '<div class="ipo-split-panel">' +
      '<div class="ipo-planner-fields">' +
      '<label>Split Type<select name="splitKind" data-ipo-live="splitKind">' +
      '<option value="forward"' +
      (kind === "forward" ? " selected" : "") +
      ">Forward split</option>" +
      '<option value="reverse"' +
      (kind === "reverse" ? " selected" : "") +
      ">Reverse split</option></select></label>" +
      '<label>Ratio<select name="splitFactor" data-ipo-live="splitFactor">' +
      (kind === "reverse" ? REVERSE_SPLIT_RATIOS : FORWARD_SPLIT_RATIOS)
        .map(
          (n) =>
            '<option value="' +
            n +
            '"' +
            (Number(factor) === n ? " selected" : "") +
            ">" +
            (kind === "reverse" ? "1:" + n : n + ":1") +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      "</div>" +
      (previewError
        ? '<p class="panel-hint">' + esc(previewError) + "</p>"
        : stats([
            ["Price Before", "$" + preview.before.price.toFixed(2)],
            ["Price After", "$" + preview.after.price.toFixed(2)],
            ["Shares Before", formatShareCount(preview.before.totalShares)],
            ["Shares After", formatShareCount(preview.after.totalShares)],
            ["Founder Shares Before", formatShareCount(preview.before.founderShares)],
            ["Founder Shares After", formatShareCount(preview.after.founderShares)],
            ["Market Cap", money(preview.marketCap)],
            ["Founder Ownership", preview.before.founderPct.toFixed(2) + "%"],
          ]).replace('class="stats"', 'class="stats ipo-preview-stats"') +
          (preview.cooldownLeft
            ? '<p class="panel-hint">Next split available in ' + preview.cooldownLeft + " weeks.</p>"
            : confirming
              ? '<form class="card-form" data-action="executeStockSplit">' +
                '<input type="hidden" name="kind" value="' +
                esc(kind) +
                '">' +
                '<input type="hidden" name="factor" value="' +
                esc(String(factor)) +
                '">' +
                '<p class="panel-hint">Confirm ' +
                esc(preview.label) +
                ". Market cap and ownership stay the same.</p>" +
                '<div class="form-actions"><button class="gold">Confirm Split</button>' +
                '<button type="button" data-action="splitCancelConfirm">Back</button></div></form>'
              : '<div class="form-actions"><button type="button" class="gold" data-action="splitReview">Review Split</button></div>')) +
      (historyRows.length
        ? '<h4 class="sub-heading">Split History</h4>' +
          wrapCapScroll(table("Week|Split|Price Before|Price After|Shares", historyRows), "cap-history-table")
        : '<p class="panel-empty">No stock splits yet.</p>') +
      "</div>"
    );
  }

  if (sub === "actions") {
    const ct = capTable(s);
    const outsideHolders = ct.rows.filter((r) => r.category !== "Founder");
    const buybackCardBody = outsideHolders.length
      ? cardForm(
          "buybackShares",
          select(
            "Shareholder",
            "holderId",
            outsideHolders.map((h) => [h.id, h.name + " (" + h.pct.toFixed(2) + "%)"]),
          ) + field("Repurchase Spend ($K)", "amount", 500, 50, SHARE_BUYBACK_AMOUNT_MAX),
          "Repurchase & Retire Shares",
        )
      : '<p class="panel-empty">No outside shares available to repurchase.</p>';
    return (
      subNav +
      '<div class="action-grid cap-structure-grid">' +
      '<div class="action-card"><h4>Follow-On Offering</h4>' +
      '<p class="action-card-desc">Raise equity by selling additional shares to public investors.</p>' +
      '<button type="button" class="gold" data-action="capTableTab" data-id="financing">Open Financing Hub</button></div>' +
      '<div class="action-card"><h4>Share Buybacks</h4>' +
      '<p class="action-card-desc">Repurchase and retire outside shares.</p>' +
      buybackCardBody +
      "</div>" +
      '<div class="action-card"><h4>Shareholder Dividends</h4>' +
      '<p class="action-card-desc">Distribute cash proportionally to all shareholders.</p>' +
      cardForm(
        "payOwnershipDividend",
        field("Total Dividend Payout ($K)", "amount", 500, 50, 100000000),
        "Pay Proportional Dividend",
      ) +
      "</div>" +
      '<div class="action-card"><h4>Stock Split</h4>' +
      '<p class="action-card-desc">Change the share count and price without changing company value.</p>' +
      '<button type="button" data-action="ipoSubTab" data-id="split">Open Split Preview</button></div>' +
      founderSaleCard(s, helpers, state) +
      placementCard(s, helpers, state) +
      "</div>"
    );
  }

  return (
    subNav +
    stats([
      ["Ticker", "$" + snap.ticker],
      ["Live Share Price", "$" + snap.sharePrice.toFixed(2)],
      ["IPO Price", "$" + snap.ipoPrice.toFixed(2)],
      ["Return Since IPO", pctLabel(snap.returnSinceIpo)],
      ["Weekly Change", pctLabel(snap.weeklyChange)],
      ["52-Week High", "$" + snap.high52.toFixed(2)],
      ["52-Week Low", "$" + snap.low52.toFixed(2)],
      ["Market Cap", money(snap.marketCap)],
      ["Public Float", snap.floatPct.toFixed(2) + "%"],
      ["Founder Stake", money(snap.founderStake)],
    ]).replace('class="stats"', 'class="stats ipo-preview-stats"') +
    sharePriceChart(s, snap.history, esc)
  );
}

export function capTableAndStartupPanel(s, { panel, stats, table, btn, form, field, select, esc, money }, state = {}) {
  const own = initOwnership(s);
  const ct = capTable(s);
  const st = initStartupFinance(s);
  const pub = own.publicCompany;
  const bondDebt = activeBondPrincipal(s);
  const activeTab = CAP_TABLE_SUB_TABS.some(([id]) => id === state.capTableTab)
    ? state.capTableTab
    : "cap";
  const dismissedAlert = String(state.capTableDismissedAlert || "");

  // Unmistakable confirmation banner for YC / accelerator / startup financing & closed funding rounds.
  // Auto-expires after CAP_TABLE_ALERT_MAX_AGE_WEEKS; manual dismiss is UI-only (does not alter save data).
  let outcomeBanner = "";
  const lastApp = st.lastOutcome;
  const lastRnd = own.lastRoundOutcome;
  const showRoundFirst = lastRnd && (!lastApp || lastRnd.week >= lastApp.week);
  const currentWeek = s.week || 0;

  const bannerShell = (kindClass, key, headHtml, bodyHtml) =>
    '<div class="notice-banner ' +
    kindClass +
    '" role="status" data-alert-key="' +
    esc(key) +
    '">' +
    '<button type="button" class="notice-banner-dismiss" data-action="dismissCapTableAlert" data-id="' +
    esc(key) +
    '" aria-label="Dismiss alert">×</button>' +
    '<div class="notice-banner-head">' +
    headHtml +
    "</div>" +
    "<p>" +
    bodyHtml +
    "</p>" +
    "</div>";

  if (showRoundFirst && lastRnd) {
    const roundLabel = fundingRoundLabel(lastRnd);
    const roundInvestor = fundingRoundInvestor(lastRnd, lastRnd.investorName || "investor");
    const key = capTableAlertKey("round", lastRnd.week, roundLabel);
    if (!isCapTableAlertStale(lastRnd.week, currentWeek) && dismissedAlert !== key) {
      outcomeBanner = bannerShell(
        "is-success",
        key,
        '<span class="badge-ok">Funding Closed</span><strong>' +
          esc(roundLabel) +
          " closed with " +
          esc(roundInvestor) +
          "</strong>",
        "<strong>+" +
          money(lastRnd.amount) +
          "</strong> wired to studio cash for <strong>" +
          Number(lastRnd.equityPct).toFixed(2) +
          "% equity</strong> at a " +
          money(lastRnd.postMoney) +
          " post-money valuation. Covered in Industry News.",
      );
    }
  } else if (lastApp) {
    const key = capTableAlertKey("app", lastApp.week, lastApp.name);
    if (!isCapTableAlertStale(lastApp.week, currentWeek) && dismissedAlert !== key) {
      if (lastApp.approved) {
        const terms = lastApp.dilutive
          ? Number(lastApp.equityPct).toFixed(2) + "% equity"
          : "non-dilutive backing";
        outcomeBanner = bannerShell(
          "is-success",
          key,
          '<span class="badge-ok">Accepted &amp; Funded</span><strong>' +
            esc(lastApp.name) +
            " backed " +
            esc(s.studio) +
            "</strong>",
          "<strong>+" +
            money(lastApp.amount) +
            "</strong> added to studio cash (" +
            terms +
            "). Your studio's milestone has been published in Industry News.",
        );
      } else {
        outcomeBanner = bannerShell(
          "is-declined",
          key,
          '<span class="badge-warn">Application Declined</span><strong>' +
            esc(lastApp.name) +
            " passed this cycle</strong>",
          esc(lastApp.reason),
        );
      }
    }
  }

  const summary = stats([
    ["Founder Ownership", ct.founderPct.toFixed(2) + "%"],
    ["Total Shares", formatShareCount(ct.totalShares)],
    ["Implied Valuation", money(ct.valuation)],
    ["Share Price", "$" + ct.sharePrice.toFixed(2)],
    ["Status", pub.isPublic ? "Public ($" + pub.ticker + ")" : "Private"],
    ["Corporate Bonds", money(bondDebt)],
  ]);

  const capRows = ct.rows.map((r) => [
    esc(r.name),
    esc(r.category),
    formatShareCount(r.shares),
    r.pct.toFixed(2) + "%",
    money(r.investedAmount || 0),
    money(r.impliedValue),
    money(r.dividendsPaid || 0),
  ]);

  const roundOptions = Object.values(FUNDING_ROUND_TYPES).map((r) => [
    r.id,
    fundingRoundDropdownLabel(s, r),
  ]);

  const outsideHolders = ct.rows.filter((r) => r.category !== "Founder");
  const buybackCardBody = outsideHolders.length
    ? cardForm(
        "buybackShares",
        select(
          "Shareholder",
          "holderId",
          outsideHolders.map((h) => [h.id, h.name + " (" + h.pct.toFixed(2) + "%)"]),
        ) + field("Repurchase Spend ($K)", "amount", 500, 50, SHARE_BUYBACK_AMOUNT_MAX),
        "Repurchase & Retire Shares",
      )
    : '<p class="panel-empty">100% founder-owned — no outside shares available to repurchase.</p>';

  const bondPrincipalMax = CORPORATE_BOND_PRINCIPAL_MAX;
  const bondPrincipalDefault = Math.min(5000, bondPrincipalMax);

  const bondRows = own.bonds.map((b) => [
    esc(b.label),
    money(b.remainingPrincipal),
    (b.couponRate * 100).toFixed(1) + "%",
    "W" + b.maturityWeek,
    esc(b.status),
    b.status === "Active"
      ? '<button type="button" data-action="repayCorporateBond" data-bond-id="' + b.id + '">Redeem</button>'
      : "—",
  ]);

  const ipoHtml = pub.isPublic
    ? publicCompanyHtml(s, { stats, table, field, select, esc, money }, state)
    : ipoPlannerHtml(s, { field, esc, money, stats }, state);

  const fin = eligibleFinancingPaths(s);
  const lc = fin.profile;
  const crowdProjects = eligibleCrowdfundingProjects(s);

  // One 12-card KPI strip → forced 4×3 desktop grid so labels like "Bootstrapped" never mid-word wrap.
  const raised = financingRaisedDisplay(s);
  const financingKpis = String(
    stats([
      ["Maturity Stage", esc(lc.stageLabel)],
      ["Startup Status", lc.graduatedFromStartup ? "Graduated · " + date(s, st.lifecycle?.graduatedWeek ?? 0) : "Active Startup"],
      ["Maturity Index", lc.maturityScore + "/100"],
      ["Trailing 52w Revenue", money(lc.factors.annualRevenue.value)],
      ["Operating History", lc.factors.operatingHistory.years.toFixed(1) + " yrs · " + lc.factors.operatingHistory.releasedCredits + " credits"],
      ["Total Capital Raised", money(raised.total)],
      ["Starting Preset", esc(st.preset)],
      ["Early-Stage Runway", isPreFundingProtected(s) ? "Protected ($0 safe)" : "Standard"],
      ["Pitch Readiness", st.pitchScore + "/100"],
      ["Concept Readiness", st.conceptReadiness + "/100"],
      ["Non-Dilutive Raised", money(raised.nonDilutive)],
      ["Dilutive Raised", money(raised.dilutive)],
    ]),
  ).replace('class="stats"', 'class="stats cap-financing-kpis"');

  const freePrepBtns =
    '<div class="action-bar">' +
    '<button type="button" class="gold" data-action="preparePitch">Prepare Investor Pitch ($0)</button>' +
    '<button type="button" data-action="conceptualPlan">Conceptual Slate &amp; Tech Planning ($0)</button>' +
    (s.rules?.bypassFinancingEligibility
      ? '<span class="badge-warn">Sandbox Override Active: Eligibility Locks Bypassed</span>'
      : "") +
    "</div>";

  const formatEquityPct = (pct) => {
    const n = Math.round((Number(pct) || 0) * 100) / 100;
    return (Number.isInteger(n) ? String(n) : n.toFixed(2)) + "% equity";
  };

  const formatTerms = (ev) => {
    if (ev.path.financingKind === "debt") {
      return "Debt · " + (ev.path.termYears || 5) + "y · 0% equity";
    }
    if (ev.dilutive) return formatEquityPct(ev.equityPct);
    if (ev.path.financingKind === "grant") return "Grant · 0% equity";
    if (ev.path.financingKind === "crowdfunding") return "Crowdfunding · 0% equity";
    if (ev.path.financingKind === "advance" || ev.path.financingKind === "prelicense") return "Advance · 0% equity";
    return "Non-dilutive";
  };

  const toAvailableRow = (ev) => {
    const p = ev.path;
    let actionCell;
    if (ev.status === "cooldown" && !ev.sandboxOverride) {
      actionCell = '<span class="badge-muted">' + esc(ev.lockReason || ("Cooldown · W" + ev.cooldownUntil)) + "</span>";
    } else if (p.id === "crowdfunding" && crowdProjects.length > 0) {
      const opts = crowdProjects
        .map((film) => '<option value="' + film.id + '">' + esc(film.title) + " (" + money(film.budget || 0) + ")</option>")
        .join("");
      actionCell =
        '<form class="inline-form" data-action="applyForFinancing">' +
        '<input type="hidden" name="pathId" value="crowdfunding">' +
        '<select name="filmId">' + opts + "</select> " +
        '<button type="submit">Launch Campaign ($0)</button></form>';
    } else {
      actionCell =
        '<button type="button" data-action="applyForFinancing" data-path-id="' +
        p.id +
        '">Apply ($0)</button>';
    }
    return [
      esc(p.pathGroup),
      "<strong>" + esc(p.name) + "</strong><div class=\"panel-hint\">" + esc(p.description) + "</div>",
      money(ev.amount),
      formatTerms(ev),
      Math.round(ev.odds * 100) + "%",
      actionCell,
    ];
  };

  const dilutiveAvailableRows = fin.available.filter((ev) => ev.dilutive).map(toAvailableRow);
  const nonDilutiveAvailableRows = fin.available.filter((ev) => !ev.dilutive).map(toAvailableRow);

  const upcomingRows = fin.upcoming.map((ev) => [
    ev.dilutive ? '<span class="badge-warn">Dilutive</span>' : '<span class="badge-ok">Non-Dilutive</span>',
    esc(ev.path.pathGroup),
    "<strong>" + esc(ev.path.name) + "</strong>",
    money(ev.amount),
    formatTerms(ev),
    esc(ev.lockReason),
  ]);

  const cp = computeCreditProfile(s);
  const creditSummary = stats([
    ["Cash on Hand", money(s.cash || 0)],
    ["Corporate Card", money(cp.cardAvailable) + " / " + money(cp.cardLimit)],
    ["Revolving Facility", money(cp.revolverAvailable) + " / " + money(cp.revolverLimit)],
    ["Credit Tier · Score", esc(cp.tier.label) + " · " + cp.creditScore + "/100"],
    ["Personal Guarantee", cp.personalGuarantee.active ? "Active (Founder)" : "Released"],
    ["Utilization · Next Review", cp.utilizationPct + "% · W" + cp.nextAutoReviewWeek],
  ]);

  const creditStackGrid =
    '<div class="action-grid">' +
    '<div class="action-card">' +
    '<h4>Corporate Credit Card <span class="badge-ok">Non-Dilutive</span></h4>' +
    '<p class="action-card-desc">Revolving starter &amp; purchasing card (' +
    (cp.cardApr * 100).toFixed(1) +
    '% APR · ' +
    esc(cp.tier.label) +
    ' tier). Drawn: <strong>' +
    money(cp.cardBalance) +
    '</strong> / ' +
    money(cp.cardLimit) +
    '. Available credit is not cash until drawn and replenishes as you repay.</p>' +
    (cp.cardAvailable > 0
      ? cardForm(
          "drawCorporateCard",
          field("Draw to Cash ($K)", "amount", Math.min(cp.cardAvailable, Math.max(5, Math.round(cp.cardAvailable / 2))), 1, cp.cardAvailable),
          "Draw Corporate Card",
        )
      : '<p class="panel-hint">Card limit fully drawn — repay balance to replenish.</p>') +
    (cp.cardBalance > 0
      ? cardForm(
          "payCorporateCard",
          field("Repay Card ($K)", "amount", cp.cardBalance, 1, cp.cardBalance),
          "Pay Corporate Card",
          "gold",
        )
      : "") +
    "</div>" +
    '<div class="action-card">' +
    '<h4>Revolving Credit Facility <span class="badge-ok">Non-Dilutive</span></h4>' +
    '<p class="action-card-desc">Valuation-tiered revolving bank facility (' +
    (cp.revolverApr * 100).toFixed(1) +
    '% est. APR · ' +
    esc(cp.tier.label) +
    ' tier). Drawn: <strong>' +
    money(cp.revolverDrawn) +
    '</strong> / ' +
    money(cp.revolverLimit) +
    '. Auto-replenishes as repaid; creates liability only when drawn.</p>' +
    (cp.revolverAvailable > 0
      ? cardForm(
          "drawCredit",
          field("Draw Revolver ($K)", "amount", Math.min(cp.revolverAvailable, Math.max(25, Math.round(cp.revolverAvailable / 4))), 1, cp.revolverAvailable),
          "Draw Revolving Line",
        )
      : '<p class="panel-hint">Revolving credit line fully drawn — repay to restore capacity.</p>') +
    (cp.revolverDrawn > 0
      ? cardForm(
          "payCredit",
          field("Repay Revolver ($K)", "amount", cp.revolverDrawn, 1, cp.revolverDrawn),
          "Pay Revolving Line",
          "gold",
        )
      : "") +
    "</div>" +
    '<div class="action-card">' +
    "<h4>Credit Reviews &amp; Personal Guarantees</h4>" +
    '<p class="action-card-desc">Underwriting: Valuation ' +
    money(cp.factors.valuation) +
    ", Library &amp; IP " +
    money(cp.factors.libraryAndIpValue) +
    ", 52w Op. Cash Flow " +
    money(cp.factors.operatingCashFlow) +
    ", On-Time Repayments: " +
    cp.factors.onTimeRepayments +
    ".</p>" +
    '<div class="action-bar">' +
    (cp.creditIncrease.eligible
      ? '<button type="button" class="gold" data-action="requestCreditIncrease">Request Credit Increase</button>'
      : '<span class="badge-muted">' + esc(cp.creditIncrease.reason) + "</span>") +
    (cp.personalGuarantee.active
      ? cp.personalGuarantee.eligibleForRelease
        ? ' <button type="button" class="gold" data-action="releasePersonalGuarantee">Release Personal Guarantee</button>'
        : ' <span class="badge-muted">PG Release: ' + esc(cp.personalGuarantee.reason) + "</span>"
      : ' <span class="badge-ok">Personal Guarantee Released</span>') +
    "</div>" +
    "</div>" +
    "</div>" +
    (cp.reviewHistory.length
      ? '<details class="sub-details"><summary>Credit Review History (' +
        cp.reviewHistory.length +
        ")</summary>" +
        table(
          "Week|Trigger|Tier|Card Limit|Revolver Limit|Notes",
          cp.reviewHistory
            .slice()
            .reverse()
            .slice(0, 8)
            .map((r) => [
              "W" + r.week,
              esc(r.trigger),
              esc(r.tierLabel),
              money(r.newCardLimit),
              money(r.newRevolverLimit),
              esc(r.note),
            ]),
        ) +
        "</details>"
      : "");
  const retiredCompletedRows = [...fin.completed, ...fin.retired].map((ev) => [
    esc(ev.path.pathGroup),
    esc(ev.path.name),
    ev.status === "completed"
      ? '<span class="badge-ok">Completed' + (ev.completedCount > 1 ? " (" + ev.completedCount + "x)" : "") + "</span>"
      : '<span class="badge-muted">Retired</span>',
    esc(ev.lockReason),
  ]);

  const historyEvents = [];
  const seenHistory = new Set();
  const historyKey = (week, investor, amount) =>
    String(week || 0) + "|" + String(investor || "").trim().toLowerCase() + "|" + String(amount || 0);
  for (const h of st.fundingHistory || []) {
    historyEvents.push(h);
    seenHistory.add(historyKey(h.week, h.investor || h.investorName || h.name, h.amount));
    if (h.roundId != null) seenHistory.add("round:" + h.roundId);
  }
  for (const r of own.rounds || []) {
    const key = historyKey(r.week, r.investorName || r.investor, r.amount);
    if (seenHistory.has(key) || seenHistory.has("round:" + r.id)) continue;
    historyEvents.push({
      week: r.week || 0,
      year: (s.year || 2026) + Math.floor((r.week || 0) / 52),
      pathGroup: fundingRoundLabel(r),
      roundName: fundingRoundLabel(r),
      name: fundingRoundLabel(r),
      investor: fundingRoundInvestor(r, r.investorName || "Investor"),
      amount: r.amount,
      equityPct: r.equityPct,
      dilutive: true,
      financingKind: "equity",
      notes: fundingRoundLabel(r) + (r.equityPct != null ? " · " + r.equityPct + "% equity" : ""),
    });
  }
  const fundingHistRows = historyEvents
    .slice()
    .reverse()
    .map((h) => [
      "W" + h.week + " (" + (h.year || s.year) + ")",
      esc(h.pathGroup || h.roundName || h.name || "Funding"),
      "<strong>" + esc(h.investor || h.investorName || h.name || "Investor") + "</strong>" + (h.projectTitle ? " · " + esc(h.projectTitle) : ""),
      money(h.amount),
      h.financingKind === "debt"
        ? "Debt"
        : h.dilutive
          ? formatEquityPct(h.equityPct)
          : "Non-dilutive",
      esc(h.notes || ""),
    ]);

  const milestoneRows = (st.lifecycle?.milestones || [])
    .slice()
    .reverse()
    .map((m) => ["W" + m.week + " (" + (m.year || s.year) + ")", "<strong>" + esc(m.label) + "</strong>", esc(m.summary)]);

  const appHistoryRows = st.applications
    .slice(-10)
    .reverse()
    .map((a) => [
      "W" + a.week,
      esc(a.name),
      a.approved ? '<span class="badge-ok">Approved</span>' : '<span class="badge-warn">Declined</span>',
      Math.round(a.odds * 100) + "%",
      esc(a.reason),
    ]);

  const capitalGrid =
    '<div class="action-grid cap-structure-grid">' +
    '<div class="action-card">' +
    "<h4>Funding Rounds</h4>" +
    (pub.isPublic
      ? '<p class="action-card-desc">' + esc(PUBLIC_EQUITY_BLOCK_REASON) + "</p>"
      : '<p class="action-card-desc">Raise primary growth capital from outside investors in exchange for newly issued shares.</p>' +
        cardForm(
          "raiseFundingRound",
          select("Round Type", "roundType", roundOptions) +
            field("Investor Name", "investorName", "Horizon Ventures") +
            field("Equity Sold (%)", "equityPct", 12, 0.5, 49, "0.01") +
            '<label>Amount ($K, optional)<input name="amount" value="" type="number" min="50" max="' +
            FUNDING_ROUND_AMOUNT_MAX +
            '" placeholder="Auto from valuation"></label>',
          "Close Funding Round",
          "gold",
        )) +
    "</div>" +
    '<div class="action-card">' +
    "<h4>Shareholder Dividends</h4>" +
    '<p class="action-card-desc">Distribute surplus studio cash proportionally to all shareholders on the cap table.</p>' +
    cardForm(
      "payOwnershipDividend",
      field("Total Dividend Payout ($K)", "amount", 500, 50, 100000000),
      "Pay Proportional Dividend",
    ) +
    "</div>" +
    '<div class="action-card">' +
    "<h4>Share Buybacks</h4>" +
    '<p class="action-card-desc">Repurchase and retire outside investor shares to consolidate founder ownership.</p>' +
    buybackCardBody +
    "</div>" +
    '<div class="action-card">' +
    "<h4>Corporate Bonds</h4>" +
    '<p class="action-card-desc">Issue fixed-term corporate notes to raise debt capital without diluting equity.</p>' +
    cardForm(
      "issueCorporateBond",
      field("Bond Label", "label", "Senior Notes " + (own.bonds.length + 1)) +
        field("Principal ($K)", "principal", bondPrincipalDefault, 500, bondPrincipalMax) +
        field("Term (Years)", "termYears", 3, 1, CORPORATE_BOND_TERM_YEARS_MAX),
      "Issue Corporate Bond",
    ) +
    "</div>" +
    "</div>" +
    (bondRows.length
      ? '<h4 class="sub-heading">Active Corporate Bonds</h4>' +
        wrapCapScroll(table("Bond|Principal|Coupon|Maturity|Status|Action", bondRows), "cap-bonds-table")
      : "");

  const subNav =
    '<div class="sub-tabs cap-startup-tabs" role="tablist" aria-label="Cap Table & Startup views">' +
    CAP_TABLE_SUB_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (activeTab === id) +
        '" class="' +
        (activeTab === id ? "selected" : "") +
        '" data-action="capTableTab" data-id="' +
        id +
        '">' +
        label +
        "</button>",
    ).join("") +
    "</div>";

  let bodyHtml = "";
  if (activeTab === "cap") {
    bodyHtml = panel(
      "Capitalization Table & Ownership",
      wrapCapScroll(
        table(
          "Shareholder|Category|Shares|Ownership %|Invested|Implied Value|Dividends",
          capRows,
        ),
        "cap-ownership-table",
      ),
    );
  } else if (activeTab === "financing") {
    bodyHtml = panel(
      "Corporate Lifecycle & Financing Hub",
      '<p class="panel-lead">' +
        esc(lc.stageSummary) +
        " " +
        esc(lc.nextStageHint) +
        "</p>" +
        financingKpis +
        freePrepBtns +
        (pub.isPublic
          ? '<p class="panel-hint">' + esc(PUBLIC_EQUITY_BLOCK_REASON) + "</p>"
          : "") +
        '<h4 class="sub-heading">Dilutive Capital — Equity &amp; Venture (' +
        dilutiveAvailableRows.length +
        " open · " +
        esc(lc.stageLabel) +
        ")</h4>" +
        (dilutiveAvailableRows.length
          ? wrapCapScroll(
              table("Path|Program / Investor|Est. Amount|Dilution|Est. Odds|Action", dilutiveAvailableRows),
              "cap-financing-table",
            )
          : '<p class="panel-empty">No dilutive programs currently open in this stage — see Upcoming Opportunities or Capital Structure.</p>') +
        '<h4 class="sub-heading">Non-Dilutive Capital — Grants, Advances &amp; Production/Slate Debt (' +
        nonDilutiveAvailableRows.length +
        " open · " +
        esc(lc.stageLabel) +
        ")</h4>" +
        (nonDilutiveAvailableRows.length
          ? wrapCapScroll(
              table("Path|Program / Facility|Est. Amount|Terms|Est. Odds|Action", nonDilutiveAvailableRows),
              "cap-financing-table",
            )
          : '<p class="panel-empty">No non-dilutive programs currently open in this stage — use Credit &amp; Liquidity or check Upcoming Opportunities.</p>') +
        (upcomingRows.length
          ? '<details class="sub-details"><summary>Upcoming &amp; Stage-Locked Opportunities (' +
            upcomingRows.length +
            ")</summary>" +
            wrapCapScroll(
              table("Type|Path|Program|Est. Amount|Terms|Eligibility Requirement", upcomingRows),
              "cap-financing-table",
            ) +
            "</details>"
          : "") +
        (retiredCompletedRows.length
          ? '<details class="sub-details"><summary>Completed &amp; Retired Programs (' +
            retiredCompletedRows.length +
            ")</summary>" +
            wrapCapScroll(table("Path|Program|Status|Notes", retiredCompletedRows), "cap-financing-table") +
            "</details>"
          : ""),
    );
  } else if (activeTab === "credit") {
    bodyHtml = panel("Studio Credit & Revolving Liquidity Stack", creditSummary + creditStackGrid);
  } else if (activeTab === "capital") {
    bodyHtml = panel("Capital Structure", capitalGrid);
  } else if (activeTab === "ipo") {
    bodyHtml = panel(pub.isPublic ? "Public Company & IPO" : "Public Company & IPO", ipoHtml);
  } else {
    bodyHtml =
      panel(
        "Permanent Funding History",
        fundingHistRows.length
          ? wrapCapScroll(
              table("Date|Path|Investor / Program|Amount|Terms|Notes", fundingHistRows),
              "cap-history-table",
            )
          : '<p class="panel-empty">No permanent funding events recorded yet.</p>',
      ) +
      panel(
        "Corporate Lifecycle Milestones",
        milestoneRows.length
          ? wrapCapScroll(table("Date|Milestone|Summary", milestoneRows), "cap-history-table")
          : '<p class="panel-empty">No corporate lifecycle milestones yet.</p>',
      ) +
      panel(
        "Recent Applications",
        appHistoryRows.length
          ? wrapCapScroll(table("Week|Program|Outcome|Odds|Notes", appHistoryRows), "cap-history-table")
          : '<p class="panel-empty">No financing applications yet.</p>',
      );
  }

  return (
    '<div class="cap-startup-shell">' +
    outcomeBanner +
    (activeTab === "ipo"
      ? ""
      : '<div class="cap-startup-summary">' + summary + "</div>") +
    subNav +
    '<div class="cap-startup-body" data-cap-tab="' +
    esc(activeTab) +
    '">' +
    bodyHtml +
    "</div>" +
    "</div>"
  );
}

function seatActionHtml(roleId, seat, cand, esc) {
  if (seat) {
    return '<div class="seat-actions"><button type="button" data-action="terminateExecutive" data-role="' + esc(roleId) + '">Vacate / Terminate</button></div>';
  }
  const hire = cand
    ? '<button type="button" class="gold" data-action="hireExecutive" data-candidate-id="' + cand.id + '" data-role="' + esc(roleId) + '">Hire at Ask</button>'
    : "";
  return '<div class="seat-actions">' + hire + '<button type="button" data-action="appointPlayerExecutive" data-role="' + esc(roleId) + '">Appoint Self</button></div>';
}

function subsidiarySeatActionHtml(roleId, seat, esc, selected) {
  const inspectLabel = seat ? "Inspect" : "Select Candidate";
  const inspect =
    '<button type="button" data-action="department" data-id="' +
    esc(roleId) +
    '" aria-pressed="' +
    (selected ? "true" : "false") +
    '">' +
    inspectLabel +
    "</button>";
  if (seat) {
    return '<div class="seat-actions">' + inspect + '<button type="button" data-action="terminateExecutive" data-role="' + esc(roleId) + '">Vacate / Terminate</button></div>';
  }
  return '<div class="seat-actions">' + inspect + '<button type="button" data-action="appointPlayerExecutive" data-role="' + esc(roleId) + '">Appoint Self</button></div>';
}

function subsidiarySeatTable(table, rows) {
  return String(table("Seat|Subsidiary|Holder|Base Salary|Skill|Satisfaction|Action", rows) || "").replace(
    '<div class="scroll">',
    '<div class="scroll subsidiary-seat-table">',
  );
}

function subsidiarySeatRows(s, esc, money, selectedRoleId) {
  return subsidiaryLeadershipRows(s).map((row) => {
    const seat = row.seat;
    const selected = String(selectedRoleId || "") === String(row.roleId);
    const seatBtn =
      '<button type="button" class="linklike subsidiary-seat-select" data-action="department" data-id="' +
      esc(row.roleId) +
      '" aria-pressed="' +
      (selected ? "true" : "false") +
      '"><strong>' +
      esc(row.label) +
      "</strong></button>";
    return [
      (selected ? '<span class="subsidiary-seat-selected">' : "") + seatBtn + (selected ? "</span>" : ""),
      esc(row.kind),
      seat ? esc(seat.name) + (seat.holderType === "player" ? ' <span class="badge-gold">Founder</span>' : seat.retained ? ' <span class="badge-muted">Retained</span>' : seat.producerPresident ? ' <span class="badge-gold producer-president-badge">Producer</span>' : "") : '<span class="badge-muted">Vacant · hire required</span>',
      seat ? (seat.deferredComp ? "Deferred ($0)" : money(seat.baseSalary || 0) + "/yr") : "—",
      seat ? String(seat.skill ?? "—") : "—",
      seat ? (seat.satisfaction ?? "—") + "/100" : "—",
      subsidiarySeatActionHtml(row.roleId, seat, esc, selected),
    ];
  });
}

export function subsidiaryLeadershipPanel(s, { panel, table, esc, money }, opts = {}) {
  const rows = subsidiaryLeadershipRows(s);
  if (!rows.length) return "";
  const portfolio = usesPortfolioPresident(s);
  const ex = initExecSuite(s);
  const portSeat = ex.seats[PORTFOLIO_PRESIDENT_ROLE];
  const portCand = (ex.candidates || []).find((c) => c.role === PORTFOLIO_PRESIDENT_ROLE);
  const selectedRoleId = opts.selectedRoleId || "";
  const selectedSub = rows.some((row) => String(row.roleId) === String(selectedRoleId));
  const tableHtml = subsidiarySeatTable(table, subsidiarySeatRows(s, esc, money, selectedRoleId));
  const portfolioList =
    '<details class="subsidiary-leadership"' + (selectedSub ? " open" : "") + '><summary>Subsidiary Leadership (' + rows.length + ")</summary>" +
    "<p>Open this portfolio list to inspect, hire, or replace any subsidiary president. Select a studio to review candidates for that seat.</p>" +
    tableHtml +
    "</details>";
  if (!portfolio) {
    if (opts.hideDirectReports) return "";
    return panel(
      "Subsidiary Leadership",
      "<p>Each subsidiary president reports directly to the studio President. Acquired studios keep their incumbent by default; new labels start vacant until you hire. Select a studio to review candidates for that seat.</p>" + tableHtml,
    );
  }
  if (opts.portfolioListOnly) {
    return panel(
      "Subsidiary Leadership",
      "<p>Each subsidiary president reports to the President, Portfolio Companies. Expand the list to inspect, hire, or replace any studio executive. Select a studio to review candidates for that seat.</p>" +
        portfolioList,
    );
  }
  const portHolder = portSeat
    ? esc(portSeat.name) + (portSeat.holderType === "player" ? " (Founder)" : "") + " · " + (portSeat.deferredComp ? "Deferred" : money(portSeat.baseSalary || 0) + "/yr")
    : "Vacant · hire required";
  return panel(
    "President, Portfolio Companies",
    "<p>With more than four subsidiaries, this seat reports to the studio President and oversees subsidiary leadership. Individual subsidiary presidents stay in place with their pay and records.</p>" +
      table(
        "Seat|Holder|Action",
        [[
          "<strong>President, Portfolio Companies</strong>",
          portHolder,
          seatActionHtml(PORTFOLIO_PRESIDENT_ROLE, portSeat, portCand, esc),
        ]],
      ) +
      portfolioList,
  );
}

function filledRenegotiationRoles(s, { includePresident = false } = {}) {
  const ex = initExecSuite(s);
  const roleIds = includePresident ? EXEC_ROLE_IDS : EXEC_ROLE_IDS.filter((id) => id !== "President");
  return [
    ...roleIds.filter((id) => ex.seats[id]).map((id) => [id, id + " (" + ex.seats[id].name + ")"]),
    ...(ex.seats[PORTFOLIO_PRESIDENT_ROLE]
      ? [[PORTFOLIO_PRESIDENT_ROLE, PORTFOLIO_PRESIDENT_ROLE + " (" + ex.seats[PORTFOLIO_PRESIDENT_ROLE].name + ")"]]
      : []),
    ...subsidiaryLeadershipRows(s)
      .filter((row) => row.seat)
      .map((row) => [row.roleId, row.label + " (" + row.seat.name + ")"]),
  ];
}

function defaultRenegotiationRole(filledRoles, preferred) {
  if (preferred && filledRoles.some(([id]) => String(id) === String(preferred))) return preferred;
  return filledRoles[0]?.[0];
}

function renegotiationNumberField(label, key, value, min, max, step, esc) {
  return (
    "<label>" +
    label +
    '<input required name="' +
    key +
    '" type="number" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    esc(value) +
    '"></label>'
  );
}

export function executiveCompensationForm(s, { form, select, esc }, opts = {}) {
  const filledRoles = filledRenegotiationRoles(s, { includePresident: Boolean(opts.includePresident) });
  if (!filledRoles.length) return "";
  const roleId = defaultRenegotiationRole(filledRoles, opts.roleId);
  const seat = managedExecutiveSeat(s, roleId) || {};
  const equityNow = Number(seat.equityPct || 0).toFixed(2);
  return form(
    "renegotiateExecutive",
    select("Executive Seat", "role", filledRoles, roleId) +
      renegotiationNumberField("Annual Base Salary ($K)", "baseSalary", seat.baseSalary ?? 0, 0, 50000, 1, esc) +
      renegotiationNumberField("Performance Bonus (%)", "performanceBonusPct", seat.performanceBonusPct ?? 0, 0, 50, 1, esc) +
      renegotiationNumberField("Profit Participation (%)", "profitParticipationPct", seat.profitParticipationPct ?? 0, 0, 15, "0.01", esc) +
      renegotiationNumberField(
        "Additional Equity Grant (%) · currently " + equityNow + "%",
        "equityGrantPct",
        0,
        0,
        5,
        "0.01",
        esc,
      ) +
      '<p class="panel-hint" data-reneg-equity-hint>Current equity: ' +
      equityNow +
      "%. Additional grant is added on top of that stake.</p>",
    "Update Compensation Package",
  );
}

export function cSuiteExecutivesPanel(s, { panel, stats, table, btn, form, field, select, esc, money, filters = {} }) {
  const ex = initExecSuite(s);
  const eff = execEfficiencyModifiers(s);
  const pres = ex.seats.President;

  const summary = stats([
    ["President", esc(pres?.name || s.producer)],
    ["Filled Seats", EXEC_ROLE_IDS.filter((id) => ex.seats[id]).length + " / " + EXEC_ROLE_IDS.length],
    ["CFO Efficiency", "-" + Math.round(eff.financeOverheadDiscount * 100) + "% Finance & Legal"],
    ["COO Efficiency", "-" + Math.round(eff.adminOverheadDiscount * 100) + "% Admin & Ops"],
    ["CTO Efficiency", "-" + Math.round(eff.techOverheadDiscount * 100) + "% Tech & R&D"],
    ["President Comp", pres?.deferredComp ? "Deferred (" + money(pres.deferredAccrued || 0) + ")" : money(pres?.baseSalary || 0) + "/yr"],
  ]);

  const seatRows = EXEC_ROLES.map((r) => {
    const seat = ex.seats[r.id];
    if (!seat) {
      return [
        esc(r.label),
        '<span class="badge-muted">Vacant</span>',
        "—",
        "—",
        "—",
        "—",
        '<button type="button" data-action="appointPlayerExecutive" data-role="' + esc(r.id) + '">Appoint Self</button>',
      ];
    }
    const effScore = computeExecEffectiveness(s, seat);
    return [
      "<strong>" + esc(r.label) + "</strong>",
      esc(seat.name) + (seat.holderType === "player" ? ' <span class="badge-gold">Founder</span>' : ""),
      seat.deferredComp ? "Deferred ($0)" : money(seat.baseSalary || 0) + "/yr",
      (seat.equityPct || 0).toFixed(2) + "%",
      effScore + "/100",
      seat.satisfaction + "/100",
      r.id === "President"
        ? '<span class="badge-muted">Top Seat</span>'
        : '<button type="button" data-action="terminateExecutive" data-role="' + esc(r.id) + '">Vacate / Terminate</button>',
    ];
  });

  const vacantSubs = subsidiaryLeadershipRows(s).filter((row) => !row.seat);
  const openRoles = [
    ...EXEC_ROLE_IDS.filter((id) => id !== "President" && !ex.seats[id]),
    ...vacantSubs.map((row) => row.roleId),
    ...(usesPortfolioPresident(s) && !ex.seats[PORTFOLIO_PRESIDENT_ROLE] ? [PORTFOLIO_PRESIDENT_ROLE] : []),
  ];
  const visibleCandidates = ex.candidates.filter((c) => c.role !== PORTFOLIO_PRESIDENT_ROLE || usesPortfolioPresident(s));
  const candRows = visibleCandidates.map((c) => {
    let hireRole = c.role;
    let isOpen = !ex.seats[c.role];
    let actionHtml = "";
    if (c.role === SUBSIDIARY_PRESIDENT_ROLE) {
      isOpen = vacantSubs.length > 0;
      if (vacantSubs.length === 1) {
        hireRole = vacantSubs[0].roleId;
        actionHtml =
          '<button type="button" data-action="hireExecutive" data-candidate-id="' +
          c.id +
          '" data-role="' +
          esc(hireRole) +
          '">Hire at Ask</button>';
      } else if (vacantSubs.length > 1) {
        actionHtml =
          '<form class="subsidiary-hire-form" data-action="hireExecutive" data-id="">' +
          '<input type="hidden" name="candidateId" value="' +
          esc(c.id) +
          '">' +
          '<label>Studio<select name="role">' +
          vacantSubs
            .map((row) => '<option value="' + esc(row.roleId) + '">' + esc(row.label) + "</option>")
            .join("") +
          "</select></label>" +
          '<button type="submit">Hire at Ask</button>' +
          "</form>";
      }
    } else if (c.role === PORTFOLIO_PRESIDENT_ROLE) {
      isOpen = usesPortfolioPresident(s) && !ex.seats[PORTFOLIO_PRESIDENT_ROLE];
    }
    if (!actionHtml) {
      actionHtml = isOpen
        ? '<button type="button" data-action="hireExecutive" data-candidate-id="' + c.id + '" data-role="' + esc(hireRole) + '">Hire at Ask</button>'
        : '<span class="badge-muted">Seat Filled</span>';
    }
    return [
      esc(c.name),
      esc(c.role),
      String(c.skill),
      c.experience + " yrs",
      money(c.askSalary) + "/yr",
      c.askEquityPct.toFixed(2) + "%",
      actionHtml,
    ];
  });

  const renegForm = executiveCompensationForm(s, { form, select, esc }, { includePresident: true, roleId: filters.renegRole });

  const histRows = ex.history
    .slice(-10)
    .reverse()
    .map((h) => ["W" + h.week, esc(h.type), esc(h.name), esc(h.role)]);

  return (
    panel(
      "Executive Leadership Roster",
      summary +
        table("Role|Holder|Base Salary|Equity|Effectiveness|Satisfaction|Action", seatRows),
    ) +
    subsidiaryLeadershipPanel(s, { panel, table, esc, money }) +
    panel("Renegotiate Executive Compensation", renegForm) +
    panel(
      "Executive Candidate Pool" + (openRoles.length ? " (" + openRoles.length + " open seats)" : ""),
      "<p>" + visibleCandidates.length + " executive candidates across leadership roles. Refresh recruiting to see a new slate.</p>" +
        '<div class="exec-refresh">' +
        btn("Refresh all candidates", "refreshExecutiveCandidates", "All") +
        EXEC_ROLE_IDS.filter((id) => id !== "President").map((id) => btn("Refresh " + id, "refreshExecutiveCandidates", id)).join("") +
        btn("Refresh Subsidiary President", "refreshExecutiveCandidates", SUBSIDIARY_PRESIDENT_ROLE) +
        (usesPortfolioPresident(s) ? btn("Refresh President, Portfolio Companies", "refreshExecutiveCandidates", PORTFOLIO_PRESIDENT_ROLE) : "") +
        "</div>" +
        table("Candidate|Target Role|Skill|Exp|Ask Salary|Ask Equity|Action", candRows),
    ) +
    (histRows.length ? panel("Executive Lifecycle & Moves", table("Week|Event|Executive|Role", histRows)) : "")
  );
}

export function opexAndRestructuringPanel(s, { panel, stats, table, btn, form, field, select, esc, money }, uiState = {}) {
  const op = initOpex(s);
  const b = computeOpexBreakdown(s);
  const wf = b.workforce;
  const burn = computeBurnAndRunway(s);
  const stmt = consolidatedFinancialStatements(s, 52);
  const corp = initCorporate(s);
  const activeTab = resolveOpexSubTab(uiState.opexSubTab);
  const fmtCount = (n) => Number(n || 0).toLocaleString("en-US");

  const kpi = (value, detail) => value + '<span class="opex-kpi-detail">' + detail + "</span>";
  const summary =
    '<div class="opex-kpi-strip">' +
    stats([
      ["Weekly OpEx", money(b.totalStructuralWeekly) + "/wk"],
      ["Annualized OpEx", money(b.annualizedOpex) + "/yr"],
      ["Net Weekly Burn", burn.netWeeklyBurn === 0 ? kpi("$0", "Self-sustaining") : money(burn.netWeeklyBurn) + "/wk"],
      ["Cash Runway", Number.isFinite(burn.runwayWeeks) ? burn.runwayWeeks + " wks" : "∞"],
      [
        "Total Employees",
        kpi(fmtCount(wf.totalEmployees), fmtCount(wf.departmentStaff) + " staff · " + wf.departmentHeads + " VPs · " + wf.executives + " execs · 1 Pres."),
      ],
      ["Outsourced Contractors", kpi(String(wf.outsourcedContractors), "Separate from staff")],
      [
        "Office Capacity",
        kpi(fmtCount(wf.onSiteHeadcount) + "/" + fmtCount(wf.officeCapacity) + " on-site", esc(b.officeLabel) + (wf.overcrowded ? " · Overcrowded" : "")),
      ],
      ["Morale · Automation", kpi(op.morale + "/100", "Automation L" + b.automationLevel + " (-" + b.automationDiscountPct + "%)")],
    ]) +
    "</div>";

  const subNav =
    '<div class="sub-tabs opex-sub-tabs" role="tablist" aria-label="OpEx &amp; Restructuring views">' +
    OPEX_SUB_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (activeTab === id) +
        '" class="' +
        (activeTab === id ? "selected" : "") +
        '" data-action="opexSubTab" data-id="' +
        id +
        '">' +
        esc(label) +
        "</button>",
    ).join("") +
    "</div>";

  const catRows = [
    ["Department Staff Payroll (" + wf.departmentStaff + " staff, " + wf.outsourcedContractors + " contractors)", money(b.categories.departmentStaff), "Operating Expenses"],
    ["Department Heads · Automatic VPs (" + wf.departmentHeads + " active at 5+ staff)", money(b.categories.departmentVps), "Operating Expenses"],
    ["C-Suite Executive Salaries", money(b.categories.execSuite), "Operating Expenses"],
    ["Employee Benefits (Direct Staff)", money(b.categories.employeeBenefits || 0), "Operating Expenses"],
    ["Culture Initiatives", money(b.categories.cultureInitiatives || 0), "Operating Expenses"],
    ["Legacy Studio Payroll", money(b.categories.legacyStaff), "Studio Payroll"],
    ["Office Footprint (" + b.officeLabel + ")", money(b.categories.offices), "Operating Expenses"],
    ["Owned & Leased Facilities", money(b.categories.facilities), "Real Estate & Facilities"],
    ["Tech Infrastructure & Support", money(b.categories.techInfra), "Operating Expenses"],
    ["Legal, Accounting & Compliance", money(b.categories.legalCompliance), "Operating Expenses"],
    ["Production & Facility Insurance", money(b.categories.insurance), "Operating Expenses"],
    ["Subsidiaries Admin Overhead", money(b.categories.subsidiaries), "Operating Expenses"],
    ["Streaming Ops & CDN", money(b.categories.streamingOps), "Operating Expenses"],
    ["Distribution & Exhibition Ops", money(b.categories.distributionOps), "Operating Expenses"],
    ["Public Company Compliance", money(b.categories.publicCompliance), "Public Companies"],
  ];
  // Visible rows must reconcile exactly to Weekly OpEx (b.totalStructuralWeekly).
  const legacyFinanceDiscount = b.categories.legacyFinanceDiscount || 0;
  if (legacyFinanceDiscount > 0) {
    catRows.splice(2, 0, ["Legacy Finance Executive Savings", money(-legacyFinanceDiscount), "Operating Expenses"]);
  }
  if (s.rules?.noOpex) {
    const c = b.categories;
    const grossWeekly =
      (c.departmentStaff || 0) +
      (c.departmentVps || 0) +
      (c.execSuite || 0) +
      (c.employeeBenefits || 0) +
      (c.cultureInitiatives || 0) +
      (c.legacyStaff || 0) +
      (c.offices || 0) +
      (c.facilities || 0) +
      (c.techInfra || 0) +
      (c.legalCompliance || 0) +
      (c.insurance || 0) +
      (c.subsidiaries || 0) +
      (c.streamingOps || 0) +
      (c.distributionOps || 0) +
      (c.publicCompliance || 0) -
      legacyFinanceDiscount;
    if (grossWeekly !== 0) catRows.push(["Sandbox · Structural OpEx Disabled", money(-grossWeekly), "Sandbox"]);
  }

  const modelOpts = Object.values(STAFFING_MODELS);
  const arrOpts = Object.values(WORK_ARRANGEMENTS);

  const deptTableHtml =
    '<div class="table-wrap opex-dept-wrap"><table class="dept-staffing-table"><thead><tr>' +
    "<th>Department</th><th>Headcount (0–" + MAX_DEPT_HEADCOUNT + ")</th><th>Staffing Model</th><th>Workload</th><th>Operational Effectiveness</th><th>Weekly Cost</th><th>Status</th>" +
    "</tr></thead><tbody>" +
    b.departmentRows
      .map((d) => {
        const vpBadge = d.hasVp
          ? '<span class="badge-gold">Auto VP Active</span>'
          : d.inHouseStaff > 0
            ? '<span class="badge-muted">Founder/Exec Oversight (VP at 5+)</span>'
            : "";
        const essBadge = d.essential ? "" : ' <span class="badge-muted">Optional</span>';
        const modelSelect =
          '<select class="dept-select" aria-label="Staffing model for ' + esc(d.name) + '" data-dept-model="' + d.id + '">' +
          modelOpts
            .map((m) => '<option value="' + m.id + '"' + (m.id === d.staffingModel ? " selected" : "") + ">" + esc(m.label) + "</option>")
            .join("") +
          "</select>";
        const arrSelect =
          '<select class="dept-select" aria-label="Work arrangement for ' + esc(d.name) + '" data-dept-arrangement="' + d.id + '">' +
          arrOpts
            .map((a) => '<option value="' + a.id + '"' + (a.id === d.workArrangement ? " selected" : "") + ">" + esc(a.label) + "</option>")
            .join("") +
          "</select>";
        const statusBadge =
          d.status === "Suspended"
            ? '<span class="badge-warn">Suspended</span>'
            : d.status === "Lean"
              ? '<span class="badge-muted">Lean (0)</span>'
              : '<span class="badge-ok">Active</span>';
        const suspendBtn = !d.essential
          ? '<div class="dept-suspend-wrap"><button type="button" class="dept-suspend-btn" data-action="updateDepartment" data-department-id="' + d.id + '" data-mode="suspend">' + (d.suspended ? "Resume" : "Suspend") + "</button></div>"
          : "";
        const effClass = d.effectivenessPct >= 65 ? "badge-ok" : d.effectivenessPct > 0 ? "badge-gold" : "badge-muted";
        const staffDetail =
          d.headcount === 0
            ? "0 staff"
            : d.staffingModel === "outsourced"
              ? fmtCount(d.contractors) + " contractors"
              : d.staffingModel === "hybrid"
                ? fmtCount(d.inHouseStaff) + " emp" + (d.hasVp ? " + 1 VP" : "") + " · " + fmtCount(d.contractors) + " ext"
                : fmtCount(d.inHouseStaff) + " emp" + (d.hasVp ? " + 1 VP (" + fmtCount(d.deptEmployees) + " total)" : "");
        return (
          '<tr data-dept-row="' + d.id + '" data-cur-headcount="' + d.headcount + '" data-cur-model="' + d.staffingModel + '" data-cur-arrangement="' + d.workArrangement + '">' +
          "<td><strong>" + esc(d.name) + "</strong>" + essBadge + (vpBadge ? " " + vpBadge : "") +
          '<div class="dept-sub">' + esc(d.summary) + "</div>" +
          '<div class="dept-hint">' + esc(d.hiringHint) + " Reports to " + esc(d.reportsTo) + ".</div>" +
          '<div class="dept-preview" data-dept-preview="' + d.id + '" hidden></div></td>' +
          '<td><div class="dept-stepper">' +
          '<button type="button" class="dept-step-btn" data-dept-step="-1" data-department-id="' + d.id + '" aria-label="Decrease ' + esc(d.name) + ' headcount">−</button>' +
          '<input type="number" class="dept-hc-input" min="0" max="' + MAX_DEPT_HEADCOUNT + '" step="1" value="' + d.headcount + '" data-dept-headcount="' + d.id + '" aria-label="' + esc(d.name) + ' headcount">' +
          '<button type="button" class="dept-step-btn" data-dept-step="1" data-department-id="' + d.id + '" aria-label="Increase ' + esc(d.name) + ' headcount">+</button>' +
          "</div>" +
          '<div class="dept-sub">' + esc(staffDetail) + "</div>" +
          "</td>" +
          '<td><div class="dept-selects">' + modelSelect + arrSelect + "</div></td>" +
          '<td class="dept-demand-cell"><div class="dept-demand-label"><span class="dept-demand-text" title="' + esc(d.workloadLabel) + '">' + esc(d.workloadLabel) +
          '</span><button type="button" class="dept-why-btn" data-dept-why="' + d.id + '" aria-label="Why this demand for ' + esc(d.name) + '" aria-expanded="' + (uiState.deptDemandOpen === d.id ? "true" : "false") + '" title="Why this demand?">?</button></div>' +
          '<div class="dept-sub">' + (d.recommendedStaff > 0 ? "Target ~" + d.recommendedStaff + " staff" : "Solo / no staff required") + "</div>" +
          (uiState.deptDemandOpen === d.id ? demandBreakdownHtml(d, esc) : "") +
          "</td>" +
          '<td><span class="' + effClass + '">' + d.effectivenessPct + '%</span><div class="dept-sub">' + esc(d.bonusSummary) + "</div></td>" +
          "<td><strong class=\"dept-cost\">" + money(d.weeklyCost) + "/wk</strong>" +
          '<div class="dept-sub">' + money(d.annualizedCost) + "/yr" + (d.hasVp ? " (incl. " + money(d.weeklyVpCost) + "/wk VP)" : "") + "</div></td>" +
          '<td class="dept-status-cell">' + statusBadge + suspendBtn + "</td>" +
          "</tr>"
        );
      })
      .join("") +
    "</tbody></table></div>";

  const officeCard =
    '<div class="action-card opex-office-card">' +
    "<h4>Office Footprint</h4>" +
    '<p class="action-card-desc">Upgrade headquarters seating capacity as on-site headcount grows, use Hybrid/Remote arrangements to save seats, or downsize to cut weekly lease overhead.</p>' +
    cardForm(
      "setOfficeTier",
      select(
        "Office Tier",
        "targetTier",
        OFFICE_TIER_ORDER.map((id) => [
          id,
          OFFICE_TIERS[id].label +
            " (" +
            money(OFFICE_TIERS[id].weeklyCost) +
            "/wk · " +
            OFFICE_TIERS[id].maxHeadcount.toLocaleString("en-US") +
            " seats)",
        ]),
        op.officeTier,
      ),
      "Consolidate / Change Office",
    ) +
    "</div>";

  const activeSubs = (corp.subsidiaries || []).filter((x) => x.active);
  const divestCard = activeSubs.length
    ? '<div class="action-card">' +
      "<h4>Subsidiary Divestiture</h4>" +
      '<p class="action-card-desc">Spin off or sell an operating subsidiary to streamline overhead and focus capital.</p>' +
      cardForm(
        "divestSubsidiary",
        select("Subsidiary", "subsidiaryId", activeSubs.map((x) => [x.id, x.name])),
        "Divest Subsidiary",
      ) +
      "</div>"
    : "";

  const atMaxAutomation = op.automationLevel >= 3;
  const automationControl = atMaxAutomation
    ? '<button type="button" class="opex-max-level-pill" disabled aria-disabled="true">Max Level (L3)</button>'
    : '<button type="button" class="gold" data-action="deployAutomation">Deploy Automation (L' +
      op.automationLevel +
      " → L" +
      (op.automationLevel + 1) +
      ")</button>";

  const restructuringControls =
    '<div class="action-grid opex-restructure-grid">' +
    '<div class="action-card">' +
    "<h4>Automation &amp; Operations</h4>" +
    '<p class="action-card-desc">Invest in studio workflow automation or pause nonessential departments during cash crunches.</p>' +
    '<div class="action-bar">' +
    automationControl +
    '<button type="button" data-action="toggleSuspendNonessential">' +
    (op.nonessentialSuspended ? "Resume Nonessential Ops" : "Suspend Nonessential Ops") +
    "</button>" +
    "</div>" +
    "</div>" +
    officeCard +
    divestCard +
    "</div>";

  const visibleSubs = visibleConsolidatedSubsidiaries(stmt.subsidiaries);
  const stmtRows = [
    ["Parent Standalone", money(stmt.parent.revenue), money(stmt.parent.operatingExpenses), money(stmt.parent.debtService), money(stmt.parent.netOperatingIncome)],
    ...visibleSubs.map((sub) => [
      "Subsidiary · " + esc(sub.name),
      money(sub.revenue),
      money(sub.expenses),
      "$0",
      money(sub.netIncome),
    ]),
    ["Intercompany Eliminations", "-" + money(stmt.intercompanyEliminations), "-" + money(stmt.intercompanyEliminations), "$0", "$0"],
    [
      "<strong>Consolidated Total</strong>",
      "<strong>" + money(stmt.consolidated.revenue) + "</strong>",
      "<strong>" + money(stmt.consolidated.operatingExpenses) + "</strong>",
      "<strong>" + money(stmt.consolidated.debtService) + "</strong>",
      "<strong>" + money(stmt.consolidated.netOperatingIncome) + "</strong>",
    ],
  ];

  let bodyHtml = "";
  if (activeTab === "overhead") {
    bodyHtml = panel(
      "Operating Expenses & Overhead",
      '<p class="panel-lead">Weekly overhead reflects your studio\'s actual footprint — department staff, automatic VPs (added automatically above 4 in-house staff), C-Suite executives, office space, facilities, and operations.</p>' +
        table("Category|Weekly Cost|Cost Center", catRows),
    );
  } else if (activeTab === "departments") {
    bodyHtml = panel(
      "Studio Departments · Flexible Headcount & Operational Effectiveness",
      '<p class="panel-lead">Adjust headcount individually with −/+ or enter any number from 0 to ' +
        MAX_DEPT_HEADCOUNT +
        ". Departments with 1–4 in-house staff stay under founder/executive oversight; crossing 5+ automatically appoints a paid VP (and downsizing to ≤4 removes the VP with VP-tier severance). Preview projected payroll and severance before confirming.</p>" +
        deptTableHtml,
    );
  } else if (activeTab === "restructuring") {
    bodyHtml = panel("Restructuring & Cost Reduction", restructuringControls);
  } else {
    bodyHtml = panel(
      "Consolidated Financial Statements (52-Week)",
      '<div class="table-wrap opex-stmt-wrap">' +
        table("Entity|Revenue|Operating Expenses|Debt Service|Net Operating Income", stmtRows) +
        "</div>" +
        '<p class="panel-hint opex-stmt-note">Non-label operating division cash flows roll directly into Parent Standalone.</p>' +
        '<p class="panel-hint">52-Week Spend Breakdown: Production ' +
        money(stmt.expenseCategories.productionSpend) +
        " · Marketing " +
        money(stmt.expenseCategories.marketingSpend) +
        " · Executive Salaries " +
        money(stmt.expenseCategories.execSalaries) +
        " · Facilities " +
        money(stmt.expenseCategories.facilityCosts) +
        " · R&amp;D " +
        money(stmt.expenseCategories.rdSpend) +
        " · Other operating " +
        money(stmt.expenseCategories.otherOpex) +
        " · Debt Service " +
        money(stmt.expenseCategories.debtService) +
        "</p>",
    );
  }

  return '<div class="opex-panel">' + summary + subNav + bodyHtml + "</div>";
}
