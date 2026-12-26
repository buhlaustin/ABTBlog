import {
  LIFESTYLE_TIERS,
  PERSONAL_ASSETS,
  PERSONAL_ASSET_CATEGORIES,
  personalLifeSummary,
  personalMoney,
  personalKpiMoney,
} from "./personal-wealth.js";
import { date } from "./world.js";
import { computeCareerStats } from "./career.js";

const escHtml = (x) =>
  String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const monthly = (tier) => (tier.monthly ? "$" + tier.monthly.toLocaleString("en-US") + "/mo" : "$0");

export function personalLifestylePanel(s, h) {
  const p = personalLifeSummary(s);
  const cs = computeCareerStats(s);
  const ownedIds = new Set(p.owned.map((o) => o.id));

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

  const catalog = PERSONAL_ASSET_CATEGORIES.map(([cat, label]) => {
    const cards = PERSONAL_ASSETS.filter((a) => a.category === cat)
      .map((a) => {
        const owned = ownedIds.has(a.id);
        const afford = p.cash + 1e-9 >= a.cost;
        const action = owned
          ? a.resale > 0
            ? '<button type="button" data-action="sellPersonalAsset" data-id="' + a.id + '">Sell for ' + personalMoney(a.cost * a.resale) + "</button>"
            : '<span class="badge-muted">Funded</span>'
          : '<button type="button" data-action="buyPersonalAsset" data-id="' + a.id + '"' + (afford ? "" : " disabled") + ">" +
            (a.resale > 0 ? "Buy" : "Fund") + " · " + personalMoney(a.cost) + "</button>";
        return (
          '<div class="action-card" data-personal-item="' + a.id + '">' +
          "<h4>" + escHtml(a.label) + (owned ? ' <span class="badge-gold">Owned</span>' : "") + "</h4>" +
          '<p class="action-card-desc">' + escHtml(a.blurb) + "</p>" +
          "<p>" + personalMoney(a.cost) +
          (a.resale > 0 ? " · resale " + personalMoney(a.cost * a.resale) : " · gift") +
          (a.upkeep ? " · upkeep " + personalMoney(a.upkeep) + "/wk" : "") +
          "</p>" +
          action +
          "</div>"
        );
      })
      .join("");
    return "<h3>" + escHtml(label) + '</h3><div class="action-grid">' + cards + "</div>";
  }).join("");

  const ownedRows = p.owned.map((o) => [
    escHtml(o.spec.label),
    escHtml((PERSONAL_ASSET_CATEGORIES.find(([id]) => id === o.spec.category) || [])[1] || ""),
    date(s, o.week),
    personalMoney(o.paid ?? o.spec.cost),
    o.spec.resale > 0 ? personalMoney((o.paid ?? o.spec.cost) * o.spec.resale) : "Gift (no resale)",
    o.spec.upkeep ? personalMoney(o.spec.upkeep) + "/wk" : "—",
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
    h.panel("Personal Wealth Spending", '<p class="panel-hint">Owned asset value uses resale value. Big assets carry weekly upkeep, also paid from personal cash.</p>' + catalog) +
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
