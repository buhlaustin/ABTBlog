// Personal Credit & Loans dashboard for Personal Career → Wealth & Compensation.
import {
  computePersonalCreditProfile,
  amortizedPayment,
  cardMinimumPayment,
  lineMinimumPayment,
} from "./personal-credit.js";
import { exact, money } from "./currency.js";
import { date } from "./world.js";

const escHtml = (x) =>
  String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const pct = (apr) => ((Number(apr) || 0) * 100).toFixed(2) + "%";

export const CREDIT_SUB_TABS = [
  ["overview", "Overview"],
  ["borrow", "Borrow"],
  ["loans", "Active Loans"],
  ["fund", "Fund Studio"],
];

export const PERSONAL_CREDIT_DOLLAR_ACTIONS = [
  "takeStudentLoan",
  "drawPersonalLine",
  "repayPersonalLine",
  "chargePersonalCard",
  "repayPersonalCard",
  "takeTermLoan",
  "repayPersonalLoan",
  "contributeFounderCapital",
  "makeOwnerLoan",
  "repayOwnerLoan",
];

export function kToWholeDollars(n) {
  return Math.round((Number(n) || 0) * 1000);
}

export function wholeDollarsToK(n) {
  return Math.round(Number(n) || 0) / 1000;
}

function creditMoney(n) {
  return exact(n);
}

function creditKpiMoney(n) {
  const v = Number(n) || 0;
  if (Math.abs(v) * 1000 < 1e6) return exact(v);
  return '<span class="stat-money" title="' + exact(v) + '">' + money(v) + "</span>";
}

function dollarsFromK(n) {
  return Math.max(0, kToWholeDollars(n));
}

function clampDollars(value, min, max) {
  const n = Math.round(Number(value) || 0);
  return Math.max(min, Math.min(max, n));
}

function scoreMeter(score, tier) {
  const clamped = Math.max(300, Math.min(850, Number(score) || 300));
  const t = (clamped - 300) / 550;
  const angle = -120 + t * 240;
  const rad = (angle * Math.PI) / 180;
  const cx = 90;
  const cy = 86;
  const r = 62;
  const x = cx + r * Math.cos(rad);
  const y = cy + r * Math.sin(rad);
  const large = t > 0.5 ? 1 : 0;
  return (
    '<div class="pc-score" data-pc-score="' + clamped + '">' +
    '<svg viewBox="0 0 180 118" class="pc-score-svg" role="img" aria-label="Credit score ' + clamped + ", " + escHtml(tier) + '">' +
    '<path d="M28 86 A62 62 0 1 1 152 86" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="10" stroke-linecap="round"/>' +
    '<path d="M28 86 A62 62 0 ' + large + " 1 " + x.toFixed(1) + " " + y.toFixed(1) + '" fill="none" stroke="url(#pcScoreGrad)" stroke-width="10" stroke-linecap="round"/>' +
    '<defs><linearGradient id="pcScoreGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#f59e0b"/><stop offset="55%" stop-color="#34d399"/><stop offset="100%" stop-color="#6ee7b7"/></linearGradient></defs>' +
    '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="5.5" fill="#f6f2e8"/>' +
    "</svg>" +
    '<div class="pc-score-readout"><strong>' + clamped + '</strong><span class="pc-tier pc-tier-' + tier.toLowerCase().replace(/\s+/g, "-") + '">' + escHtml(tier) + "</span></div>" +
    "</div>"
  );
}

function utilBar(pctUsed) {
  const n = Math.max(0, Math.min(100, Number(pctUsed) || 0));
  const tone = n >= 90 ? "is-high" : n >= 70 ? "is-mid" : "is-low";
  return (
    '<div class="pc-util" data-pc-util="' + n + '">' +
    '<div class="pc-util-head"><span>Credit utilization</span><strong>' + n + "%</strong></div>" +
    '<div class="pc-util-track"><i class="' + tone + '" style="width:' + n + '%"></i></div>' +
    "</div>"
  );
}

function moneyField(name, valueDollars, minDollars, maxDollars, attrs = "") {
  const min = Math.max(0, Math.round(minDollars));
  const max = Math.max(min, Math.round(maxDollars));
  const value = clampDollars(valueDollars, min || 0, max || 0);
  return (
    '<label class="pc-field">Amount' +
    '<input type="number" name="' + name + '" min="' + min + '" max="' + max + '" step="1" value="' + value + '" data-pc-dollars="1" ' + attrs + ">" +
    "</label>"
  );
}

function previewLine(html) {
  return '<p class="pc-preview" data-pc-preview>' + html + "</p>";
}

function offerCard(kind, title, blurb, meta, formHtml, disabledReason) {
  return (
    '<article class="pc-offer" data-pc-offer="' + kind + '">' +
    '<header><h4>' + escHtml(title) + "</h4><p>" + escHtml(blurb) + "</p></header>" +
    '<dl class="pc-offer-meta">' + meta + "</dl>" +
    (disabledReason
      ? '<p class="pc-offer-lock">' + escHtml(disabledReason) + "</p>"
      : formHtml) +
    "</article>"
  );
}

function metaItem(label, value) {
  return "<div><dt>" + escHtml(label) + "</dt><dd>" + value + "</dd></div>";
}

function creditTabBar(active) {
  return (
    '<div class="sub-tabs credit-sub-tabs" role="tablist" aria-label="Personal credit views">' +
    CREDIT_SUB_TABS.map(
      ([id, label]) =>
        '<button type="button" role="tab" aria-selected="' +
        (active === id) +
        '" class="' +
        (active === id ? "selected" : "") +
        '" data-action="creditSubTab" data-id="' +
        id +
        '">' +
        label +
        "</button>",
    ).join("") +
    "</div>"
  );
}

function loanActions({ payAction, payOffAction, payOffId, loanId, balanceK, minK, extraButtons = "" }) {
  const balance = dollarsFromK(balanceK);
  const minPay = Math.max(1, Math.min(balance, dollarsFromK(minK) || 1));
  const hiddenLoan = loanId != null ? '<input type="hidden" name="loan" value="' + escHtml(loanId) + '">' : "";
  const payFormId = "pc-pay-" + String(loanId || payAction).replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    '<div class="pc-loan-actions">' +
    '<form id="' + payFormId + '" class="pc-inline-form pc-loan-amount-form" data-action="' + payAction + '" data-pc-dollars="1">' +
    hiddenLoan +
    moneyField("amount", minPay, 1, Math.max(1, balance)) +
    "</form>" +
    '<button type="button" data-pc-fill="' + minPay + '">Minimum</button>' +
    '<button type="submit" form="' + payFormId + '">Pay</button>' +
    extraButtons +
    (payOffAction === "payOffPersonalLoan"
      ? '<button type="button" class="gold pc-payoff-btn" data-action="payOffPersonalLoan" data-id="' + escHtml(payOffId) + '">Pay off</button>'
      : '<form class="pc-inline-form pc-payoff-form" data-action="' + payOffAction + '" data-pc-dollars="1">' +
        hiddenLoan +
        '<input type="hidden" name="amount" value="' + balance + '">' +
        '<button type="submit" class="gold">Pay off</button></form>') +
    "</div>"
  );
}

export function personalCreditPanel(s, uiState = {}) {
  const p = computePersonalCreditProfile(s);
  const active = CREDIT_SUB_TABS.some(([id]) => id === uiState.creditSubTab) ? uiState.creditSubTab : "overview";
  const netWorthHint = creditKpiMoney(p.cash + p.receivables - p.debt);

  const summary =
    '<div class="pc-dash" data-personal-credit>' +
    '<div class="pc-hero">' +
    '<div class="pc-hero-copy">' +
    "<h3>Personal Credit &amp; Loans</h3>" +
    "<p>Borrow personally to cover school, living costs, or a founder cash injection. Studio cash stays separate. Payments come out of personal cash on the weekly calendar.</p>" +
    "</div>" +
    scoreMeter(p.score, p.tier) +
    "</div>" +
    '<div class="pc-kpis">' +
    "<div><small>Personal cash</small><b>" + creditKpiMoney(p.cash) + "</b></div>" +
    "<div><small>Total debt</small><b>" + creditKpiMoney(p.debt) + "</b></div>" +
    "<div><small>Credit score</small><b>" + p.score + " · " + escHtml(p.tier) + "</b></div>" +
    "<div><small>Line available</small><b>" + creditKpiMoney(p.lineAvailable) + "</b></div>" +
    "<div><small>Card available</small><b>" + creditKpiMoney(p.cardAvailable) + "</b></div>" +
    "<div><small>Owner loans out</small><b>" + creditKpiMoney(p.receivables) + "</b></div>" +
    "</div>" +
    utilBar(p.utilizationPct) +
    '<p class="pc-footnote">Liquid snapshot after debt: ' + netWorthHint + ". Personal net worth also counts owned assets and studio equity, then subtracts personal debt.</p>" +
    "</div>";

  const studentMaxK = Math.max(0, p.studentCapacity);
  const studentMax = dollarsFromK(studentMaxK);
  const tuitionDollars = p.enrolled && p.college?.annualTuition ? dollarsFromK(p.college.annualTuition) : Math.min(28000, studentMax || 28000);
  const studentDefault = Math.min(studentMax, tuitionDollars || studentMax);
  const studentForm = studentMax > 0
    ? '<form class="pc-form" data-action="takeStudentLoan" data-pc-student-form data-pc-dollars="1">' +
      moneyField("amount", studentDefault || 1, 1, studentMax, 'data-pc-student-amount') +
      previewLine("APR " + pct(p.studentApr) + " · deferred while enrolled · then a 10-year repayment") +
      '<button class="gold" type="submit">Take student loan</button></form>'
    : "";

  const cardAvail = dollarsFromK(p.cardAvailable);
  const cardDefault = Math.min(cardAvail, Math.max(1, Math.round(cardAvail / 2) || 1));
  const cardForm = p.cardAvailable > 0
    ? '<form class="pc-form" data-action="chargePersonalCard" data-pc-card-form data-pc-dollars="1">' +
      moneyField("amount", cardDefault, 1, Math.max(1, cardAvail), 'data-pc-card-amount') +
      previewLine("APR " + pct(p.cardApr) + " · available " + creditMoney(p.cardAvailable) + " of " + creditMoney(p.cardLimit)) +
      '<button class="gold" type="submit">Charge card</button></form>'
    : "";

  const lineAvail = dollarsFromK(p.lineAvailable);
  const lineDefault = Math.min(lineAvail, Math.max(1, Math.round(lineAvail / 2) || 1));
  const lineForm = p.lineAvailable > 0
    ? '<form class="pc-form" data-action="drawPersonalLine" data-pc-line-form data-pc-dollars="1">' +
      moneyField("amount", lineDefault, 1, Math.max(1, lineAvail), 'data-pc-line-amount') +
      previewLine("APR " + pct(p.lineApr) + " · available " + creditMoney(p.lineAvailable) + " of " + creditMoney(p.lineLimit)) +
      '<button class="gold" type="submit">Draw credit line</button></form>'
    : "";

  const termCards = p.termOffers.map((offer) => {
    const minAmt = Math.max(1, dollarsFromK(offer.minAmount));
    const maxAmt = Math.max(minAmt, dollarsFromK(offer.maxAmount));
    const defaultAmt = Math.min(maxAmt, Math.max(minAmt, offer.id === "starter" ? 10000 : minAmt));
    const termOpts = offer.terms.map((w) => '<option value="' + w + '"' + (w === offer.defaultTerm ? " selected" : "") + ">" + Math.round(w / 4) + " months</option>").join("");
    const payment = amortizedPayment(wholeDollarsToK(defaultAmt), offer.apr, offer.defaultTerm);
    const form = offer.eligible
      ? '<form class="pc-form" data-action="takeTermLoan" data-pc-term-form data-pc-dollars="1" data-apr="' + offer.apr + '">' +
        '<input type="hidden" name="product" value="' + offer.id + '">' +
        moneyField("amount", defaultAmt, minAmt, maxAmt, 'data-pc-term-amount') +
        '<label class="pc-field">Term<select name="term" data-pc-term-length>' + termOpts + "</select></label>" +
        previewLine("Est. payment " + creditMoney(payment) + " every 4 weeks · APR " + pct(offer.apr)) +
        '<button class="gold" type="submit">Open loan</button></form>'
      : "";
    return offerCard(
      offer.id,
      offer.label,
      offer.blurb,
      metaItem("APR", pct(offer.apr)) +
        metaItem("Eligible up to", creditMoney(offer.maxAmount)) +
        metaItem("From", creditMoney(offer.minAmount)),
      form,
      offer.eligible ? "" : offer.reason,
    );
  }).join("");

  const offers =
    '<div class="pc-offers">' +
    offerCard(
      "student",
      "Student Loans",
      "Finance college, graduate, or professional tuition. Payments pause while you are enrolled, then a short grace period, then scheduled repayment.",
      metaItem("APR", pct(p.studentApr)) +
        metaItem("Eligible now", creditMoney(studentMaxK)) +
        metaItem("Outstanding", creditMoney(p.studentOutstanding)),
      studentForm,
      studentMax > 0 ? "" : "Student loan eligibility is fully used.",
    ) +
    offerCard(
      "card",
      "Personal Credit Card",
      "A revolving card with a starter limit even at $0 cash. Charge, pay the minimum, pay extra, or pay it off. Utilization feeds your credit score.",
      metaItem("APR", pct(p.cardApr)) +
        metaItem("Limit", creditMoney(p.cardLimit)) +
        metaItem("Available", creditMoney(p.cardAvailable)),
      cardForm,
      p.cardAvailable > 0 ? "" : "The card is fully used. Repay to free up credit.",
    ) +
    offerCard(
      "line",
      "Personal Line of Credit",
      "A revolving line you can draw and repay as needed. A starter limit is available even with $0 personal cash.",
      metaItem("APR", pct(p.lineApr)) +
        metaItem("Limit", creditMoney(p.lineLimit)) +
        metaItem("Available", creditMoney(p.lineAvailable)),
      lineForm,
      p.lineAvailable > 0 ? "" : "The line is fully drawn. Repay to free up credit.",
    ) +
    termCards +
    "</div>";

  const activeLoans = [];
  if (p.cardBalance > 0) {
    const usedPct = p.cardLimit > 0 ? Math.round((p.cardBalance / p.cardLimit) * 100) : 0;
    const cardMin = cardMinimumPayment(p.cardBalance, p.cardApr);
    activeLoans.push(
      '<article class="pc-loan" data-pc-loan="card">' +
        '<header><h4>Personal Credit Card</h4><span class="pc-chip">Revolving</span></header>' +
        '<div class="pc-loan-grid">' +
        "<div><small>Balance</small><b>" + creditMoney(p.cardBalance) + "</b></div>" +
        "<div><small>APR</small><b>" + pct(p.cardApr) + "</b></div>" +
        "<div><small>Minimum</small><b>" + creditMoney(cardMin) + "</b></div>" +
        "<div><small>Next payment</small><b>" + (p.nextCardDueWeek ? date(s, p.nextCardDueWeek) : "—") + "</b></div>" +
        "</div>" +
        '<div class="pc-progress"><i style="width:' + Math.max(4, usedPct) + '%"></i></div>' +
        loanActions({
          payAction: "repayPersonalCard",
          payOffAction: "repayPersonalCard",
          balanceK: p.cardBalance,
          minK: cardMin,
        }) +
        "</article>",
    );
  }
  if (p.lineDrawn > 0) {
    const paidPct = p.lineLimit > 0 ? Math.round((1 - p.lineDrawn / p.lineLimit) * 100) : 0;
    const lineMin = lineMinimumPayment(p.lineDrawn, p.lineApr);
    activeLoans.push(
      '<article class="pc-loan" data-pc-loan="line">' +
        '<header><h4>Personal Line of Credit</h4><span class="pc-chip">Revolving</span></header>' +
        '<div class="pc-loan-grid">' +
        "<div><small>Balance</small><b>" + creditMoney(p.lineDrawn) + "</b></div>" +
        "<div><small>APR</small><b>" + pct(p.lineApr) + "</b></div>" +
        "<div><small>Minimum</small><b>" + creditMoney(lineMin) + "</b></div>" +
        "<div><small>Next payment</small><b>" + (p.nextLineDueWeek ? date(s, p.nextLineDueWeek) : "—") + "</b></div>" +
        "</div>" +
        '<div class="pc-progress"><i style="width:' + Math.max(4, 100 - paidPct) + '%"></i></div>' +
        loanActions({
          payAction: "repayPersonalLine",
          payOffAction: "repayPersonalLine",
          balanceK: p.lineDrawn,
          minK: lineMin,
        }) +
        "</article>",
    );
  }
  for (const loan of p.loans) {
    const progress = loan.principal > 0 ? Math.max(0, Math.min(100, Math.round((1 - loan.balance / loan.principal) * 100))) : 0;
    const status = loan.status === "deferred" ? "Deferred while enrolled" : loan.status === "grace" ? "Grace period" : "In repayment";
    const next = loan.status === "deferred" ? "Paused" : loan.nextDueWeek ? date(s, loan.nextDueWeek) : "—";
    const scheduled = loan.status === "deferred" || loan.status === "grace" ? 0 : loan.scheduledPayment || loan.balance;
    activeLoans.push(
      '<article class="pc-loan" data-pc-loan="' + escHtml(loan.id) + '">' +
        "<header><h4>" + escHtml(loan.label) + '</h4><span class="pc-chip">' + escHtml(status) + "</span></header>" +
        '<div class="pc-loan-grid">' +
        "<div><small>Remaining</small><b>" + creditMoney(loan.balance) + "</b></div>" +
        "<div><small>APR</small><b>" + pct(loan.apr) + "</b></div>" +
        "<div><small>Payment</small><b>" + (loan.status === "deferred" || loan.status === "grace" ? "Deferred" : creditMoney(loan.scheduledPayment) + " / 4 wk") + "</b></div>" +
        "<div><small>Next payment</small><b>" + escHtml(String(next)) + "</b></div>" +
        "</div>" +
        '<div class="pc-progress" title="' + progress + '% repaid"><i style="width:' + Math.max(4, progress) + '%"></i></div>' +
        loanActions({
          payAction: "repayPersonalLoan",
          payOffAction: "payOffPersonalLoan",
          payOffId: loan.id,
          loanId: loan.id,
          balanceK: loan.balance,
          minK: scheduled || loan.balance,
        }) +
        "</article>",
    );
  }

  const activeHtml =
    '<div class="pc-active" data-pc-active>' +
    (activeLoans.length
      ? activeLoans.join("")
      : '<div class="pc-empty" data-pc-empty><strong>Debt-free</strong><p>No personal loans, card balance, or drawn credit. You can still open a starter card, line, or student loan whenever you need cash.</p></div>') +
    "</div>";

  const cashDollars = dollarsFromK(p.cash);
  const injectDefault = cashDollars > 0 ? cashDollars : 1;
  const founder =
    '<div class="pc-founder" data-pc-founder>' +
    "<h4>Fund the studio from personal cash</h4>" +
    "<p>Move personal cash into the company. A capital contribution stays in the studio. An owner loan can be repaid to you later and counts as a personal asset while outstanding.</p>" +
    '<div class="pc-founder-grid">' +
    '<form class="pc-form" data-action="contributeFounderCapital" data-pc-dollars="1">' +
    moneyField("amount", injectDefault, 1, Math.max(cashDollars, 1), p.cash > 0 ? "" : "disabled") +
    '<button class="gold" type="submit"' + (p.cash > 0 ? "" : " disabled") + ">Contribute capital</button></form>" +
    '<form class="pc-form" data-action="makeOwnerLoan" data-pc-dollars="1">' +
    moneyField("amount", injectDefault, 1, Math.max(cashDollars, 1), p.cash > 0 ? "" : "disabled") +
    '<button type="submit"' + (p.cash > 0 ? "" : " disabled") + ">Make owner loan</button></form>" +
    (p.receivables > 0
      ? '<form class="pc-form" data-action="repayOwnerLoan" data-pc-dollars="1">' +
        moneyField("amount", dollarsFromK(p.receivables), 1, Math.max(1, dollarsFromK(p.receivables))) +
        '<button type="submit">Studio repays owner loan</button></form>'
      : "") +
    "</div></div>";

  let body = "";
  if (active === "overview") body = summary;
  else if (active === "borrow") body = '<div class="pc-section"><h3>Available credit</h3>' + offers + "</div>";
  else if (active === "loans") body = '<div class="pc-section"><h3>Active loans &amp; credit line</h3>' + activeHtml + "</div>";
  else body = '<div class="pc-section">' + founder + "</div>";

  return '<div data-personal-credit-shell>' + creditTabBar(active) + body + "</div>";
}

export function refreshPersonalCreditPreview(root = document) {
  const toK = (raw) => wholeDollarsToK(raw);
  const studentForm = root.querySelector("[data-pc-student-form]");
  if (studentForm) {
    const preview = studentForm.querySelector("[data-pc-preview]");
    const amount = toK(studentForm.querySelector("[data-pc-student-amount]")?.value);
    if (preview) preview.textContent = "Borrow " + creditMoney(amount) + " · payments stay paused while you are enrolled";
  }
  const cardForm = root.querySelector("[data-pc-card-form]");
  if (cardForm) {
    const preview = cardForm.querySelector("[data-pc-preview]");
    const amount = toK(cardForm.querySelector("[data-pc-card-amount]")?.value);
    if (preview) preview.textContent = "Charge " + creditMoney(amount) + " to personal cash. Interest accrues weekly until you repay.";
  }
  const lineForm = root.querySelector("[data-pc-line-form]");
  if (lineForm) {
    const preview = lineForm.querySelector("[data-pc-preview]");
    const amount = toK(lineForm.querySelector("[data-pc-line-amount]")?.value);
    if (preview) preview.textContent = "Draw " + creditMoney(amount) + " into personal cash. Interest accrues weekly on the drawn balance.";
  }
  for (const form of root.querySelectorAll("[data-pc-term-form]")) {
    const amount = toK(form.querySelector("[data-pc-term-amount]")?.value);
    const term = Number(form.querySelector("[data-pc-term-length]")?.value) || 104;
    const apr = Number(form.dataset.apr) || 0.1;
    const preview = form.querySelector("[data-pc-preview]");
    if (preview) preview.textContent = "Est. payment " + creditMoney(amortizedPayment(amount, apr, term)) + " every 4 weeks · APR " + pct(apr);
  }
}

export function convertPersonalCreditDollarPayload(action, payload) {
  if (!PERSONAL_CREDIT_DOLLAR_ACTIONS.includes(action) || !payload || payload.amount == null || payload.amount === "") return payload;
  return { ...payload, amount: wholeDollarsToK(payload.amount) };
}
