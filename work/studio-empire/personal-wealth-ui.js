import {
  LIFESTYLE_TIERS,
  PERSONAL_ASSETS,
  PERSONAL_ASSET_CATEGORIES,
  PERSONAL_ASSET_PRICE_BANDS,
  personalAssetPriceBand,
  personalLifeSummary,
  personalMoney,
  personalKpiMoney,
} from "./personal-wealth.js";
import { date } from "./world.js";
import { computeCareerStats } from "./career.js";
import { quoteAssetFinance, collateralLoanFor } from "./personal-credit.js";

const escHtml = (x) =>
  String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const monthly = (tier) => (tier.monthly ? "$" + tier.monthly.toLocaleString("en-US") + "/mo" : "$0");

const catalogMoney = (n) => '<span class="personal-money">' + personalKpiMoney(n) + "</span>";

export function personalLifestylePanel(s, h, uiState = {}) {
  const p = personalLifeSummary(s);
  const cs = computeCareerStats(s);
  const ownedIds = new Set(p.owned.map((o) => o.id));
  const catFilter = uiState.personalWealthCat || "all";
  const priceFilter = uiState.personalWealthPrice || "all";
  const affordableOnly = !!uiState.personalWealthAffordable;
  const query = String(uiState.personalWealthQuery || "");

  const kpis = h.stats([
    ["Personal Cash (Liquid)", personalKpiMoney(p.cash)],
    ["Owned Assets Value", personalKpiMoney(p.assetsValue)],
    ["Studio Equity (" + cs.founderPct + "%)", personalKpiMoney(cs.unrealizedEquityValue)],
    ["Personal Net Worth", personalKpiMoney(cs.estimatedNetWorth)],
    ["Weekly Personal Burn", personalKpiMoney(p.weeklyBurn) + "/wk"],
    ["Current Lifestyle", escHtml(p.tier.label)],
    ["Lifestyle Cost", monthly(p.tier) + (p.tier.weekly ? " · " + personalMoney(p.tier.weekly) + "/wk" : "")],
  ]);

  const notice = p.notice
    ? '<p class="panel-hint" data-personal-lifestyle-notice style="color:#f59e0b">' + escHtml(date(s, p.notice.week) + " · " + p.notice.text) + "</p>"
    : "";

  const tierRows = LIFESTYLE_TIERS.map((t) => [
    (t.id === p.tier.id ? "<strong>" + escHtml(t.label) + "</strong> <span class=\"badge-gold\">Current</span>" : escHtml(t.label)),
    monthly(t),
    t.weekly ? personalMoney(t.weekly) + "/wk" : "$0/wk",
    escHtml(t.blurb),
  ]);

  const lifestyle =
    '<p class="panel-lead">Choose how you live. Lifestyle costs are paid weekly from your <strong>personal cash</strong>, never from studio cash. If your personal cash can\'t cover the chosen lifestyle on a weekly tick, you automatically move down to the best tier you can afford.</p>' +
    notice +
    '<form class="card-form" data-action="setPersonalLifestyle">' +
    '<label>Personal Lifestyle<select name="tier" data-personal-lifestyle-select>' +
    LIFESTYLE_TIERS.map(
      (t) =>
        '<option value="' + t.id + '"' + (t.id === p.tier.id ? " selected" : "") + ">" +
        escHtml(t.label + " (" + monthly(t) + (t.weekly ? " · " + personalMoney(t.weekly) + "/wk" : "") + ")") +
        "</option>",
    ).join("") +
    "</select></label>" +
    '<div class="form-actions"><button>Change Lifestyle</button></div></form>' +
    h.table("Lifestyle|Monthly|Weekly (from personal cash)|Notes", tierRows);

  const catPills =
    '<div class="personal-wealth-pills" data-pw-cats>' +
    '<button type="button" class="personal-wealth-pill' + (catFilter === "all" ? " selected" : "") + '" data-pw-cat="all">All categories</button>' +
    PERSONAL_ASSET_CATEGORIES.map(
      ([id, label]) =>
        '<button type="button" class="personal-wealth-pill' + (catFilter === id ? " selected" : "") + '" data-pw-cat="' + id + '">' +
        escHtml(label) +
        "</button>",
    ).join("") +
    "</div>";

  const pricePills =
    '<div class="personal-wealth-pills" data-pw-prices>' +
    PERSONAL_ASSET_PRICE_BANDS.map(
      ([id, label]) =>
        '<button type="button" class="personal-wealth-pill' + (priceFilter === id ? " selected" : "") + '" data-pw-price="' + id + '">' +
        escHtml(label) +
        "</button>",
    ).join("") +
    '<button type="button" class="personal-wealth-pill' + (affordableOnly ? " selected" : "") + '" data-pw-affordable-toggle="1">Affordable only</button>' +
    "</div>";

  const filters =
    '<div class="personal-wealth-filters" data-personal-wealth-filters>' +
    '<label class="personal-wealth-search">Search<input type="search" name="personalWealthQuery" data-pw-search value="' +
    escHtml(query) +
    '" placeholder="Car, condo, watch, island…"></label>' +
    catPills +
    pricePills +
    '<p class="panel-hint" data-pw-count></p>' +
    "</div>";

  const catalog = PERSONAL_ASSET_CATEGORIES.map(([cat, label]) => {
    const cards = PERSONAL_ASSETS.filter((a) => a.category === cat)
      .slice()
      .sort((a, b) => a.cost - b.cost || a.label.localeCompare(b.label))
      .map((a) => {
        const owned = ownedIds.has(a.id);
        const quote = quoteAssetFinance(s, a);
        const affordCash = p.cash + 1e-9 >= a.cost;
        const affordFinance = !!(quote?.eligible && p.cash + 1e-9 >= quote.downPayment);
        const afford = affordCash || affordFinance;
        const band = personalAssetPriceBand(a.cost);
        const search = (a.label + " " + a.blurb + " " + label).toLowerCase();
        const lien = owned ? collateralLoanFor(s, a.id) : null;
        let action;
        if (owned) {
          action = a.resale > 0
            ? '<button type="button" data-action="sellPersonalAsset" data-id="' + a.id + '">Sell for ' + catalogMoney(a.cost * a.resale) + "</button>"
            : '<span class="badge-muted">Funded</span>';
        } else if (quote) {
          action =
            '<div class="pw-buy-actions">' +
            '<button type="button" data-action="buyPersonalAsset" data-id="' + a.id + '"' + (affordCash ? "" : " disabled") + ">Pay cash · " + catalogMoney(a.cost) + "</button>" +
            '<form class="pw-finance-form" data-action="buyPersonalAsset" data-id="' + a.id + '">' +
            '<input type="hidden" name="item" value="' + a.id + '">' +
            '<input type="hidden" name="finance" value="' + quote.kind + '">' +
            '<label>Term<select name="term">' +
            quote.terms.map((w) => '<option value="' + w + '"' + (w === quote.termWeeks ? " selected" : "") + ">" + (quote.kind === "mortgage" ? Math.round(w / 52) + " years" : Math.round(w / 4) + " months") + "</option>").join("") +
            "</select></label>" +
            '<p class="pw-finance-quote">Down ' + catalogMoney(quote.downPayment) + " · loan " + catalogMoney(quote.principal) + " · APR " + ((quote.apr || 0) * 100).toFixed(2) + "% · " + catalogMoney(quote.payment) + " / 4 wk</p>" +
            '<button type="submit"' + (affordFinance ? "" : " disabled") + ">Finance (" + (quote.kind === "auto" ? "Auto Loan" : "Mortgage") + ")</button>" +
            "</form></div>";
        } else {
          action = '<button type="button" data-action="buyPersonalAsset" data-id="' + a.id + '"' + (affordCash ? "" : " disabled") + ">" +
            (a.resale > 0 ? "Buy" : "Fund") + " · " + catalogMoney(a.cost) + "</button>";
        }
        return (
          '<div class="action-card" data-personal-item="' + a.id + '" data-pw-category="' + cat +
          '" data-pw-band="' + band + '" data-pw-cost="' + a.cost + '" data-pw-affordable="' + (afford ? "1" : "0") +
          '" data-pw-owned="' + (owned ? "1" : "0") + '" data-pw-search="' + escHtml(search) + '">' +
          "<h4>" + escHtml(a.label) + (owned ? ' <span class="badge-gold">Owned</span>' : "") + (lien ? ' <span class="badge-muted">Financed</span>' : "") + "</h4>" +
          '<p class="action-card-desc">' + escHtml(a.blurb) + "</p>" +
          '<p class="personal-wealth-price">' + catalogMoney(a.cost) +
          (a.resale > 0 ? " · resale " + catalogMoney(a.cost * a.resale) : " · gift") +
          (a.upkeep ? " · upkeep " + catalogMoney(a.upkeep) + "/wk" : "") +
          (lien ? " · loan " + catalogMoney(lien.balance) : "") +
          "</p>" +
          action +
          "</div>"
        );
      })
      .join("");
    return '<div class="personal-wealth-category" data-pw-category-block="' + cat + '"><h3>' + escHtml(label) + '</h3><div class="action-grid">' + cards + "</div></div>";
  }).join("");

  const ownedRows = p.owned.map((o) => [
    escHtml(o.spec.label),
    escHtml((PERSONAL_ASSET_CATEGORIES.find(([id]) => id === o.spec.category) || [])[1] || ""),
    date(s, o.week),
    catalogMoney(o.paid ?? o.spec.cost),
    o.spec.resale > 0 ? catalogMoney((o.paid ?? o.spec.cost) * o.spec.resale) : "Gift (no resale)",
    o.spec.upkeep ? catalogMoney(o.spec.upkeep) + "/wk" : "—",
  ]);

  const kindLabel = {
    lifestyle: "Lifestyle",
    downgrade: "Downgrade",
    purchase: "Purchase",
    gift: "Philanthropy",
    sale: "Sale",
    "upkeep-missed": "Upkeep",
  };
  const logRows = p.log.map((e) => [
    date(s, e.week),
    escHtml(kindLabel[e.kind] || e.kind),
    escHtml(e.label),
    e.amount ? (e.amount > 0 ? "+" : "-") + personalMoney(Math.abs(e.amount)) : "—",
    personalMoney(e.balanceAfter),
  ]);

  return (
    h.panel(
      "Personal Wealth &amp; Lifestyle",
      '<p class="panel-lead">Spend your personal wealth on a lifestyle, toys, homes, collections, and legacy gifts. Every cost here comes out of <strong>personal cash</strong>. Studio cash, studio P&amp;L, and weekly studio finances are never touched.</p>' + kpis,
    ) +
    h.panel("Personal Lifestyle", lifestyle) +
    h.panel(
      "Personal Wealth Spending",
      '<p class="panel-hint">Owned asset value uses resale value. Big assets carry weekly upkeep, also paid from personal cash.</p>' +
        filters +
        catalog +
        '<p class="panel-hint" data-pw-empty hidden>No purchases match these filters.</p>',
    ) +
    h.panel(
      "Owned Personal Assets (" + p.owned.length + ")",
      ownedRows.length
        ? h.table("Asset|Category|Acquired|Paid|Current Value|Upkeep", ownedRows)
        : "<p>No personal assets yet. Buy something from the catalog above with your personal cash.</p>",
    ) +
    h.panel(
      "Personal Spend History",
      '<p class="panel-hint">Lifestyle paid to date: ' + personalMoney(p.lifestylePaid) + " · Asset upkeep paid to date: " + personalMoney(p.upkeepPaid) + "</p>" +
        (logRows.length
          ? h.table("Date|Type|Details|Personal Cash Change|Personal Cash After", logRows)
          : "<p>No personal lifestyle changes or purchases yet.</p>"),
    )
  );
}
