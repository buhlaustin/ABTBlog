// Personal Credit & Loans dashboard for Personal Career → Wealth & Compensation.
import {
  computePersonalCreditProfile,
  amortizedPayment,
} from "./personal-credit.js";
import { personalMoney, personalKpiMoney } from "./personal-wealth.js";
import { date } from "./world.js";

const escHtml = (x) =>
  String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const pct = (apr) => ((Number(apr) || 0) * 100).toFixed(2) + "%";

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

function moneyField(name, value, min, max, attrs = "") {
  return (
    '<label class="pc-field">Amount ($K)' +
    '<input type="number" name="' + name + '" min="' + min + '" max="' + max + '" step="0.1" value="' + value + '" ' + attrs + ">" +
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

export function personalCreditPanel(s) {
  const p = computePersonalCreditProfile(s);
  const netWorthHint = personalKpiMoney(p.cash + p.receivables - p.debt);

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
    '<div><small>Personal cash</small><b>' + personalKpiMoney(p.cash) + "</b></div>" +
    '<div><small>Total debt</small><b>' + personalKpiMoney(p.debt) + "</b></div>" +
    '<div><small>Credit score</small><b>' + p.score + " · " + escHtml(p.tier) + "</b></div>" +
    '<div><small>Line available</small><b>' + personalKpiMoney(p.lineAvailable) + "</b></div>" +
    '<div><small>Card available</small><b>' + personalKpiMoney(p.cardAvailable) + "</b></div>" +
    '<div><small>Owner loans out</small><b>' + personalKpiMoney(p.receivables) + "</b></div>" +
    "</div>" +
    utilBar(p.utilizationPct) +
    '<p class="pc-footnote">Liquid snapshot after debt: ' + netWorthHint + ". Personal net worth also counts owned assets and studio equity, then subtracts personal debt.</p>" +
    "</div>";

  const studentMax = Math.max(0, p.studentCapacity);
  const studentDefault = Math.min(studentMax, p.enrolled && p.college?.annualTuition ? p.college.annualTuition : Math.min(28, studentMax || 28));
  const studentForm = studentMax > 0
    ? '<form class="pc-form" data-action="takeStudentLoan" data-pc-student-form>' +
      moneyField("amount", studentDefault || 1, 0.5, studentMax, 'data-pc-student-amount') +
      previewLine("APR " + pct(p.studentApr) + " · deferred while enrolled · then a 10-year repayment") +
      '<button class="gold" type="submit">Take student loan</button></form>'
    : "";

  const cardDefault = Math.min(p.cardAvailable, Math.max(0.5, Math.round((p.cardAvailable / 2) * 10) / 10 || 0.5));
  const cardMin = p.cardBalance > 0 ? Math.min(p.cardBalance, Math.max(p.cardBalance * 0.02, 0.025)) : 0;
  const cardForm = p.cardAvailable > 0
    ? '<form class="pc-form" data-action="chargePersonalCard" data-pc-card-form>' +
      moneyField("amount", cardDefault, 0.1, p.cardAvailable, 'data-pc-card-amount') +
      previewLine("APR " + pct(p.cardApr) + " · available " + personalMoney(p.cardAvailable) + " of " + personalMoney(p.cardLimit)) +
      '<button class="gold" type="submit">Charge card</button></form>'
    : "";

  const lineDefault = Math.min(p.lineAvailable, Math.max(1, Math.round(p.lineAvailable / 2) || 1));
  const lineForm = p.lineAvailable > 0
    ? '<form class="pc-form" data-action="drawPersonalLine" data-pc-line-form>' +
      moneyField("amount", lineDefault, 0.1, p.lineAvailable, 'data-pc-line-amount') +
      previewLine("APR " + pct(p.lineApr) + " · available " + personalMoney(p.lineAvailable) + " of " + personalMoney(p.lineLimit)) +
      '<button class="gold" type="submit">Draw credit line</button></form>'
    : "";

  const termCards = p.termOffers.map((offer) => {
    const defaultAmt = Math.min(offer.maxAmount, Math.max(offer.minAmount, offer.id === "starter" ? 10 : offer.minAmount));
    const termOpts = offer.terms.map((w) => '<option value="' + w + '"' + (w === offer.defaultTerm ? " selected" : "") + ">" + Math.round(w / 4) + " months</option>").join("");
    const payment = amortizedPayment(defaultAmt, offer.apr, offer.defaultTerm);
    const form = offer.eligible
      ? '<form class="pc-form" data-action="takeTermLoan" data-pc-term-form data-apr="' + offer.apr + '">' +
        '<input type="hidden" name="product" value="' + offer.id + '">' +
        moneyField("amount", defaultAmt, offer.minAmount, offer.maxAmount, 'data-pc-term-amount') +
        '<label class="pc-field">Term<select name="term" data-pc-term-length>' + termOpts + "</select></label>" +
        previewLine("Est. payment " + personalMoney(payment) + " every 4 weeks · APR " + pct(offer.apr)) +
        '<button class="gold" type="submit">Open loan</button></form>'
      : "";
    return offerCard(
      offer.id,
      offer.label,
      offer.blurb,
      metaItem("APR", pct(offer.apr)) +
        metaItem("Eligible up to", personalMoney(offer.maxAmount)) +
        metaItem("From", personalMoney(offer.minAmount)),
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
        metaItem("Eligible now", personalMoney(studentMax)) +
        metaItem("Outstanding", personalMoney(p.studentOutstanding)),
      studentForm,
      studentMax > 0 ? "" : "Student loan eligibility is fully used.",
    ) +
    offerCard(
      "card",
      "Personal Credit Card",
      "A revolving card with a starter limit even at $0 cash. Charge, pay the minimum, pay extra, or pay it off. Utilization feeds your credit score.",
      metaItem("APR", pct(p.cardApr)) +
        metaItem("Limit", personalMoney(p.cardLimit)) +
        metaItem("Available", personalMoney(p.cardAvailable)),
      cardForm,
      p.cardAvailable > 0 ? "" : "The card is fully used. Repay to free up credit.",
    ) +
    offerCard(
      "line",
      "Personal Line of Credit",
      "A revolving line you can draw and repay as needed. A starter limit is available even with $0 personal cash.",
      metaItem("APR", pct(p.lineApr)) +
        metaItem("Limit", personalMoney(p.lineLimit)) +
        metaItem("Available", personalMoney(p.lineAvailable)),
      lineForm,
      p.lineAvailable > 0 ? "" : "The line is fully drawn. Repay to free up credit.",
    ) +
    termCards +
    "</div>";

  const activeLoans = [];
  if (p.cardBalance > 0) {
    const usedPct = p.cardLimit > 0 ? Math.round((p.cardBalance / p.cardLimit) * 100) : 0;
    activeLoans.push(
      '<article class="pc-loan" data-pc-loan="card">' +
        '<header><h4>Personal Credit Card</h4><span class="pc-chip">Revolving</span></header>' +
        '<div class="pc-loan-grid">' +
        "<div><small>Balance</small><b>" + personalMoney(p.cardBalance) + "</b></div>" +
        "<div><small>APR</small><b>" + pct(p.cardApr) + "</b></div>" +
        "<div><small>Minimum</small><b>" + personalMoney(cardMin) + "</b></div>" +
        "<div><small>Next payment</small><b>" + (p.nextCardDueWeek ? date(s, p.nextCardDueWeek) : "—") + "</b></div>" +
        "</div>" +
        '<div class="pc-progress"><i style="width:' + Math.max(4, usedPct) + '%"></i></div>' +
        '<div class="pc-loan-actions">' +
        '<button type="button" data-action="payPersonalCardMinimum">Pay minimum</button>' +
        '<form class="pc-inline-form" data-action="repayPersonalCard">' +
        moneyField("amount", p.cardBalance, 0.1, p.cardBalance) +
        '<button type="submit">Pay</button></form>' +
        '<form class="pc-inline-form" data-action="repayPersonalCard"><input type="hidden" name="amount" value="' + p.cardBalance + '"><button type="submit" class="gold">Pay off</button></form>' +
        "</div></article>",
    );
  }
  if (p.lineDrawn > 0) {
    const paidPct = p.lineLimit > 0 ? Math.round((1 - p.lineDrawn / p.lineLimit) * 100) : 0;
    activeLoans.push(
      '<article class="pc-loan" data-pc-loan="line">' +
        '<header><h4>Personal Line of Credit</h4><span class="pc-chip">Revolving</span></header>' +
        '<div class="pc-loan-grid">' +
        "<div><small>Balance</small><b>" + personalMoney(p.lineDrawn) + "</b></div>" +
        "<div><small>APR</small><b>" + pct(p.lineApr) + "</b></div>" +
        "<div><small>Next payment</small><b>" + (p.nextLineDueWeek ? date(s, p.nextLineDueWeek) : "—") + "</b></div>" +
        "</div>" +
        '<div class="pc-progress"><i style="width:' + Math.max(4, 100 - paidPct) + '%"></i></div>' +
        '<div class="pc-loan-actions">' +
        '<form class="pc-inline-form" data-action="repayPersonalLine">' +
        moneyField("amount", p.lineDrawn, 0.1, p.lineDrawn) +
        '<button type="submit">Pay</button></form>' +
        '<form class="pc-inline-form" data-action="repayPersonalLine"><input type="hidden" name="amount" value="' + p.lineDrawn + '"><button type="submit" class="gold">Pay off</button></form>' +
        "</div></article>",
    );
  }
  for (const loan of p.loans) {
    const progress = loan.principal > 0 ? Math.max(0, Math.min(100, Math.round((1 - loan.balance / loan.principal) * 100))) : 0;
    const status = loan.status === "deferred" ? "Deferred while enrolled" : loan.status === "grace" ? "Grace period" : "In repayment";
    const next = loan.status === "deferred" ? "Paused" : loan.nextDueWeek ? date(s, loan.nextDueWeek) : "—";
    activeLoans.push(
      '<article class="pc-loan" data-pc-loan="' + escHtml(loan.id) + '">' +
        "<header><h4>" + escHtml(loan.label) + '</h4><span class="pc-chip">' + escHtml(status) + "</span></header>" +
        '<div class="pc-loan-grid">' +
        "<div><small>Remaining</small><b>" + personalMoney(loan.balance) + "</b></div>" +
        "<div><small>APR</small><b>" + pct(loan.apr) + "</b></div>" +
        "<div><small>Payment</small><b>" + (loan.status === "deferred" || loan.status === "grace" ? "Deferred" : personalMoney(loan.scheduledPayment) + " / 4 wk") + "</b></div>" +
        "<div><small>Next payment</small><b>" + escHtml(String(next)) + "</b></div>" +
        "</div>" +
        '<div class="pc-progress" title="' + progress + '% repaid"><i style="width:' + Math.max(4, progress) + '%"></i></div>' +
        '<div class="pc-loan-actions">' +
        '<form class="pc-inline-form" data-action="repayPersonalLoan">' +
        '<input type="hidden" name="loan" value="' + escHtml(loan.id) + '">' +
        moneyField("amount", Math.min(loan.balance, loan.scheduledPayment || loan.balance), 0.1, loan.balance) +
        '<button type="submit">Pay</button></form>' +
        '<button type="button" class="gold" data-action="payOffPersonalLoan" data-id="' + escHtml(loan.id) + '">Pay off</button>' +
        "</div></article>",
    );
  }

  const active =
    '<div class="pc-active" data-pc-active>' +
    (activeLoans.length
      ? activeLoans.join("")
      : '<div class="pc-empty" data-pc-empty><strong>Debt-free</strong><p>No personal loans, card balance, or drawn credit. You can still open a starter card, line, or student loan whenever you need cash.</p></div>') +
    "</div>";

  const injectDefault = Math.min(Math.max(p.cash, 0), Math.max(1, p.cash || 1));
  const founder =
    '<div class="pc-founder" data-pc-founder>' +
    "<h4>Fund the studio from personal cash</h4>" +
    "<p>Move personal cash into the company. A capital contribution stays in the studio. An owner loan can be repaid to you later and counts as a personal asset while outstanding.</p>" +
    '<div class="pc-founder-grid">' +
    '<form class="pc-form" data-action="contributeFounderCapital">' +
    moneyField("amount", p.cash > 0 ? injectDefault : 1, 0.1, Math.max(p.cash, 0.1), p.cash > 0 ? "" : "disabled") +
    '<button class="gold" type="submit"' + (p.cash > 0 ? "" : " disabled") + ">Contribute capital</button></form>" +
    '<form class="pc-form" data-action="makeOwnerLoan">' +
    moneyField("amount", p.cash > 0 ? injectDefault : 1, 0.1, Math.max(p.cash, 0.1), p.cash > 0 ? "" : "disabled") +
    '<button type="submit"' + (p.cash > 0 ? "" : " disabled") + ">Make owner loan</button></form>" +
    (p.receivables > 0
      ? '<form class="pc-form" data-action="repayOwnerLoan">' +
        moneyField("amount", p.receivables, 0.1, p.receivables) +
        '<button type="submit">Studio repays owner loan</button></form>'
      : "") +
    "</div></div>";

  const logRows = p.log.slice(0, 12).map((e) =>
    "<tr><td>" + date(s, e.week) + "</td><td>" + escHtml(e.label) + "</td><td>" +
    (e.amount ? (e.amount > 0 ? "+" : "−") + personalMoney(Math.abs(e.amount)) : "—") +
    "</td><td>" + personalMoney(e.cashAfter) + "</td><td>" + e.scoreAfter + "</td></tr>",
  ).join("");
  const history =
    '<div class="pc-history">' +
    "<h4>Debt activity</h4>" +
    "<p>Borrowed to date " + personalMoney(p.totalBorrowed) + " · repaid " + personalMoney(p.totalRepaid) +
    " · on-time payments " + p.onTimePayments + " · missed " + p.missedPayments + "</p>" +
    (logRows
      ? '<div class="scroll"><table><thead><tr><th>Date</th><th>Activity</th><th>Personal cash</th><th>Cash after</th><th>Score</th></tr></thead><tbody>' + logRows + "</tbody></table></div>"
      : '<p class="pc-footnote">No borrowing or repayment yet.</p>') +
    "</div>";

  return summary + '<div class="pc-section"><h3>Available credit</h3>' + offers + "</div>" +
    '<div class="pc-section"><h3>Active loans &amp; credit line</h3>' + active + "</div>" +
    '<div class="pc-section">' + founder + "</div>" +
    '<div class="pc-section">' + history + "</div>";
}

export function refreshPersonalCreditPreview(root = document) {
  const studentForm = root.querySelector("[data-pc-student-form]");
  if (studentForm) {
    const preview = studentForm.querySelector("[data-pc-preview]");
    const amount = Number(studentForm.querySelector("[data-pc-student-amount]")?.value) || 0;
    if (preview) preview.textContent = "Borrow " + personalMoney(amount) + " · payments stay paused while you are enrolled";
  }
  const cardForm = root.querySelector("[data-pc-card-form]");
  if (cardForm) {
    const preview = cardForm.querySelector("[data-pc-preview]");
    const amount = Number(cardForm.querySelector("[data-pc-card-amount]")?.value) || 0;
    if (preview) preview.textContent = "Charge " + personalMoney(amount) + " to personal cash. Interest accrues weekly until you repay.";
  }
  const lineForm = root.querySelector("[data-pc-line-form]");
  if (lineForm) {
    const preview = lineForm.querySelector("[data-pc-preview]");
    const amount = Number(lineForm.querySelector("[data-pc-line-amount]")?.value) || 0;
    if (preview) preview.textContent = "Draw " + personalMoney(amount) + " into personal cash. Interest accrues weekly on the drawn balance.";
  }
  for (const form of root.querySelectorAll("[data-pc-term-form]")) {
    const amount = Number(form.querySelector("[data-pc-term-amount]")?.value) || 0;
    const term = Number(form.querySelector("[data-pc-term-length]")?.value) || 104;
    const apr = Number(form.dataset.apr) || 0.1;
    const preview = form.querySelector("[data-pc-preview]");
    if (preview) preview.textContent = "Est. payment " + personalMoney(amortizedPayment(amount, apr, term)) + " every 4 weeks · APR " + pct(apr);
  }
}
