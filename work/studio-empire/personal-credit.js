// Personal credit & loans for the President.
// All amounts are in thousands of dollars ($K), matching personal cash.
// Nothing here spends studio cash except founder capital contributions and owner loans,
// which move personal cash into the company treasury.
import { check, news } from "./world.js";
import { initCareer } from "./career.js";
import { roundCents, personalMoney } from "./personal-wealth.js";
import { degreeMaxYears, isGraduateDegree } from "./universities.js";

export const CREDIT_SCORE_MIN = 300;
export const CREDIT_SCORE_MAX = 850;
export const STARTING_CREDIT_SCORE = 680;
export const STUDENT_LOAN_CAP = 250;
export const STUDENT_APR_UNDERGRAD = 0.055;
export const STUDENT_APR_GRADUATE = 0.0705;
export const STUDENT_GRACE_WEEKS = 26;
export const STUDENT_TERM_WEEKS = 520;
export const LINE_STARTER_LIMIT = 12;
export const CARD_STARTER_LIMIT = 2.5;
export const PAYMENT_INTERVAL_WEEKS = 4;
export const AUTO_DOWN_PCT = 0.1;
export const MORTGAGE_DOWN_PCT = 0.2;
export const AUTO_TERM_WEEKS = 260;
export const MORTGAGE_TERM_15Y = 780;
export const MORTGAGE_TERM_30Y = 1560;

const LOG_LIMIT = 80;
const HISTORY_LIMIT = 40;
const MAX_TERM_LOANS = 5;

export const TERM_LOAN_PRODUCTS = [
  {
    id: "starter",
    label: "Starter / Bridge Loan",
    blurb: "A small installment loan for a founder starting from little or no cash.",
    minAmount: 3,
    maxAmount: 25,
    terms: [52, 78, 104],
    baseApr: 0.149,
    minScore: 580,
    minNetWorth: -50,
  },
  {
    id: "personal",
    label: "Personal Term Loan",
    blurb: "A fixed-rate personal loan with a set monthly payment.",
    minAmount: 8,
    maxAmount: 150,
    terms: [104, 156, 208, 260],
    baseApr: 0.109,
    minScore: 640,
    minNetWorth: 0,
  },
  {
    id: "executive",
    label: "Executive / Asset-Backed Loan",
    blurb: "A larger loan priced against personal net worth, salary, and owned assets.",
    minAmount: 40,
    maxAmount: 2500,
    terms: [156, 260, 364],
    baseApr: 0.074,
    minScore: 700,
    minNetWorth: 80,
  },
];

export const TERM_LOAN_BY_ID = Object.fromEntries(TERM_LOAN_PRODUCTS.map((p) => [p.id, p]));

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export function creditTierLabel(score) {
  const n = Number(score) || 0;
  if (n >= 800) return "Excellent";
  if (n >= 740) return "Very Good";
  if (n >= 670) return "Good";
  if (n >= 580) return "Fair";
  return "Poor";
}

export function aprForScore(baseApr, score) {
  const adj = (680 - (Number(score) || STARTING_CREDIT_SCORE)) * 0.00018;
  return Math.round(clamp(baseApr + adj, 0.049, 0.289) * 10000) / 10000;
}

export function amortizedPayment(principal, apr, termWeeks) {
  const p = Math.max(0, Number(principal) || 0);
  const periods = Math.max(1, Math.round((Number(termWeeks) || 52) / PAYMENT_INTERVAL_WEEKS));
  const r = (Number(apr) || 0) / 12;
  if (p <= 0) return 0;
  if (r <= 1e-9) return roundCents(p / periods);
  const factor = Math.pow(1 + r, periods);
  return roundCents((p * r * factor) / (factor - 1));
}

function nextLoanId(pc) {
  pc.seq = (pc.seq || 0) + 1;
  return "pl-" + pc.seq;
}

function logCredit(pc, s, kind, label, amount) {
  pc.log.unshift({
    week: s.week || 0,
    kind,
    label,
    amount: roundCents(amount),
    cashAfter: roundCents(s.career?.personalWealth || 0),
    scoreAfter: pc.score,
  });
  if (pc.log.length > LOG_LIMIT) pc.log.length = LOG_LIMIT;
}

function bumpScore(pc, s, delta, reason) {
  const before = pc.score;
  pc.score = Math.round(clamp(pc.score + delta, CREDIT_SCORE_MIN, CREDIT_SCORE_MAX));
  if (pc.score === before) return;
  pc.history.unshift({
    week: s.week || 0,
    score: pc.score,
    delta: pc.score - before,
    reason,
  });
  if (pc.history.length > HISTORY_LIMIT) pc.history.length = HISTORY_LIMIT;
}

function sanitizeLoan(raw, i) {
  if (!raw || typeof raw !== "object") return null;
  const kind = ["student", "auto", "mortgage"].includes(raw.kind) ? raw.kind : "term";
  const product = kind === "student" ? "student" : kind === "auto" ? "auto" : kind === "mortgage" ? "mortgage" : TERM_LOAN_BY_ID[raw.product] ? raw.product : "personal";
  const principal = roundCents(Math.max(0, Number(raw.principal) || 0));
  const balance = roundCents(Math.max(0, Number(raw.balance) || 0));
  if (principal <= 0 && balance <= 0) return null;
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id.slice(0, 40) : "pl-legacy-" + (i + 1),
    kind,
    product,
    label: String(raw.label || (kind === "student" ? "Student Loan" : kind === "auto" ? "Auto Loan" : kind === "mortgage" ? "Mortgage" : TERM_LOAN_BY_ID[product].label)).slice(0, 80),
    principal: principal || balance,
    balance,
    apr: clamp(Number(raw.apr) || (kind === "student" ? STUDENT_APR_UNDERGRAD : 0.109), 0.01, 0.36),
    termWeeks: Math.max(PAYMENT_INTERVAL_WEEKS, Math.round(Number(raw.termWeeks) || (kind === "student" ? STUDENT_TERM_WEEKS : 104))),
    scheduledPayment: roundCents(Math.max(0, Number(raw.scheduledPayment) || 0)),
    paidPeriods: Math.max(0, Math.round(Number(raw.paidPeriods) || 0)),
    startWeek: Math.max(0, Math.round(Number(raw.startWeek) || 0)),
    nextDueWeek: Math.max(0, Math.round(Number(raw.nextDueWeek) || 0)),
    deferredUntilWeek: raw.deferredUntilWeek == null ? null : Math.max(0, Math.round(Number(raw.deferredUntilWeek) || 0)),
    status: ["deferred", "grace", "repaying", "paid"].includes(raw.status) ? raw.status : balance > 0 ? "repaying" : "paid",
    missed: Math.max(0, Math.round(Number(raw.missed) || 0)),
    graduate: !!raw.graduate,
    degreeId: typeof raw.degreeId === "string" ? raw.degreeId.slice(0, 40) : null,
    collateralId: typeof raw.collateralId === "string" ? raw.collateralId.slice(0, 60) : null,
  };
}

export function initPersonalCredit(s) {
  const c = initCareer(s);
  if (!c.personalCredit || typeof c.personalCredit !== "object" || Array.isArray(c.personalCredit)) {
    c.personalCredit = {};
  }
  const pc = c.personalCredit;
  if (typeof pc.score !== "number" || !Number.isFinite(pc.score)) pc.score = STARTING_CREDIT_SCORE;
  pc.score = Math.round(clamp(pc.score, CREDIT_SCORE_MIN, CREDIT_SCORE_MAX));
  if (!pc.line || typeof pc.line !== "object" || Array.isArray(pc.line)) pc.line = {};
  pc.line.drawn = roundCents(Math.max(0, Number(pc.line.drawn) || 0));
  pc.line.limit = roundCents(Math.max(0, Number(pc.line.limit) || 0));
  pc.line.apr = clamp(Number(pc.line.apr) || 0.139, 0.05, 0.32);
  pc.line.nextDueWeek = Math.max(0, Math.round(Number(pc.line.nextDueWeek) || 0));
  pc.line.missed = Math.max(0, Math.round(Number(pc.line.missed) || 0));
  if (!pc.card || typeof pc.card !== "object" || Array.isArray(pc.card)) pc.card = {};
  pc.card.balance = roundCents(Math.max(0, Number(pc.card.balance) || 0));
  pc.card.limit = roundCents(Math.max(0, Number(pc.card.limit) || 0));
  pc.card.apr = clamp(Number(pc.card.apr) || 0.219, 0.08, 0.36);
  pc.card.nextDueWeek = Math.max(0, Math.round(Number(pc.card.nextDueWeek) || 0));
  pc.card.missed = Math.max(0, Math.round(Number(pc.card.missed) || 0));
  if (!Array.isArray(pc.loans)) pc.loans = [];
  pc.loans = pc.loans.map(sanitizeLoan).filter(Boolean);
  if (!Array.isArray(pc.ownerLoans)) pc.ownerLoans = [];
  pc.ownerLoans = pc.ownerLoans
    .filter((x) => x && typeof x === "object")
    .map((x, i) => ({
      id: typeof x.id === "string" && x.id ? x.id.slice(0, 40) : "ol-" + (i + 1),
      principal: roundCents(Math.max(0, Number(x.principal) || 0)),
      balance: roundCents(Math.max(0, Number(x.balance) || 0)),
      week: Math.max(0, Math.round(Number(x.week) || 0)),
    }))
    .filter((x) => x.balance > 0);
  if (!Array.isArray(pc.log)) pc.log = [];
  if (!Array.isArray(pc.history)) pc.history = [];
  if (typeof pc.seq !== "number") pc.seq = pc.loans.length + pc.ownerLoans.length;
  if (typeof pc.onTimePayments !== "number") pc.onTimePayments = 0;
  if (typeof pc.missedPayments !== "number") pc.missedPayments = 0;
  if (typeof pc.totalBorrowed !== "number") pc.totalBorrowed = 0;
  if (typeof pc.totalRepaid !== "number") pc.totalRepaid = 0;
  if (typeof pc.studentBorrowed !== "number") pc.studentBorrowed = 0;
  if (typeof pc.studentRepaid !== "number") pc.studentRepaid = 0;
  if (typeof pc.lastScoreWeek !== "number") pc.lastScoreWeek = 0;
  return pc;
}

export function personalDebtTotal(s) {
  const pc = initPersonalCredit(s);
  const loans = pc.loans.reduce((n, loan) => n + (loan.balance || 0), 0);
  return roundCents((pc.line.drawn || 0) + (pc.card.balance || 0) + loans);
}

export function personalReceivables(s) {
  const pc = initPersonalCredit(s);
  return roundCents(pc.ownerLoans.reduce((n, loan) => n + (loan.balance || 0), 0));
}

function annualCompensation(s) {
  const salary = Number(s.execSuite?.seats?.President?.baseSalary) || 0;
  return Math.max(0, salary);
}

function personalAssetsApprox(s) {
  try {
    const owned = s.career?.personalAssets;
    if (!Array.isArray(owned)) return 0;
    return owned.length * 8;
  } catch {
    return 0;
  }
}

function estimatedPersonalNetWorthLite(s) {
  const cash = roundCents(s.career?.personalWealth || 0);
  return roundCents(cash + personalAssetsApprox(s) + personalReceivables(s) - personalDebtTotal(s));
}

export function lineLimitFor(s) {
  const pc = initPersonalCredit(s);
  const score = pc.score;
  const scoreFactor = clamp((score - 540) / 260, 0, 1);
  const starter = LINE_STARTER_LIMIT + scoreFactor * 10;
  const income = annualCompensation(s) * 0.12;
  const nw = Math.max(0, estimatedPersonalNetWorthLite(s)) * 0.04;
  const raw = starter + income + nw;
  const cap = score >= 800 ? 800 : score >= 740 ? 400 : score >= 670 ? 180 : score >= 580 ? 60 : 20;
  return roundCents(Math.max(pc.line.drawn || 0, clamp(raw, LINE_STARTER_LIMIT, cap)));
}

export function lineAprFor(s) {
  const pc = initPersonalCredit(s);
  return aprForScore(0.139, pc.score);
}

export function cardLimitFor(s) {
  const pc = initPersonalCredit(s);
  const score = pc.score;
  const scoreFactor = clamp((score - 540) / 260, 0, 1);
  const starter = CARD_STARTER_LIMIT + scoreFactor * 5;
  const income = annualCompensation(s) * 0.06;
  const nw = Math.max(0, estimatedPersonalNetWorthLite(s)) * 0.02;
  const cap = score >= 800 ? 250 : score >= 740 ? 120 : score >= 670 ? 40 : score >= 580 ? 12 : 4;
  return roundCents(Math.max(pc.card.balance || 0, clamp(starter + income + nw, CARD_STARTER_LIMIT, cap)));
}

export function cardAprFor(s) {
  const pc = initPersonalCredit(s);
  return aprForScore(0.219, pc.score);
}

export function quoteAssetFinance(s, spec, termWeeks) {
  if (!spec || spec.resale <= 0) return null;
  const pc = initPersonalCredit(s);
  const vehicle = spec.category === "vehicles";
  const home = spec.category === "realestate";
  if (!vehicle && !home) return null;
  const downPct = vehicle ? AUTO_DOWN_PCT : pc.score >= 740 ? 0.1 : MORTGAGE_DOWN_PCT;
  const downPayment = roundCents(spec.cost * downPct);
  const principal = roundCents(spec.cost - downPayment);
  const apr = vehicle ? aprForScore(0.069, pc.score) : aprForScore(0.064, pc.score);
  const allowedTerms = vehicle ? [156, 208, 260, 312] : [MORTGAGE_TERM_15Y, MORTGAGE_TERM_30Y];
  const term = allowedTerms.includes(Number(termWeeks)) ? Number(termWeeks) : vehicle ? AUTO_TERM_WEEKS : MORTGAGE_TERM_30Y;
  const minScore = vehicle ? 580 : 620;
  const eligible = pc.score >= minScore && principal > 0;
  return {
    kind: vehicle ? "auto" : "mortgage",
    label: vehicle ? "Auto Loan" : "Mortgage",
    downPct,
    downPayment,
    principal,
    apr,
    termWeeks: term,
    terms: allowedTerms,
    payment: amortizedPayment(principal, apr, term),
    eligible,
    reason: eligible ? "" : "Needs a credit score of " + minScore + "+",
    cashNeeded: downPayment,
  };
}

export function collateralLoanFor(s, assetId) {
  const pc = initPersonalCredit(s);
  return pc.loans.find((l) => l.collateralId === assetId && l.balance > 0) || null;
}

export function originateSecuredLoan(s, spec, quote) {
  const pc = initPersonalCredit(s);
  check(quote?.eligible, quote?.reason || "Financing is not available");
  const loan = {
    id: nextLoanId(pc),
    kind: quote.kind,
    product: quote.kind,
    label: quote.label + " · " + spec.label,
    principal: quote.principal,
    balance: quote.principal,
    apr: quote.apr,
    termWeeks: quote.termWeeks,
    scheduledPayment: quote.payment,
    paidPeriods: 0,
    startWeek: s.week || 0,
    nextDueWeek: (s.week || 0) + PAYMENT_INTERVAL_WEEKS,
    deferredUntilWeek: null,
    status: "repaying",
    missed: 0,
    graduate: false,
    degreeId: null,
    collateralId: spec.id,
  };
  pc.loans.push(loan);
  pc.totalBorrowed = roundCents(pc.totalBorrowed + quote.principal);
  bumpScore(pc, s, quote.kind === "mortgage" ? -3 : -4, "Opened " + quote.label);
  logCredit(pc, s, "borrow", loan.label + " funded", quote.principal);
  return loan;
}

export function settleCollateralLoan(s, assetId, proceeds) {
  const pc = initPersonalCredit(s);
  const loan = collateralLoanFor(s, assetId);
  if (!loan) return { proceeds: roundCents(proceeds), settled: 0 };
  const payoff = loan.balance;
  const fromSale = Math.min(roundCents(proceeds), payoff);
  let leftover = roundCents(proceeds - fromSale);
  let stillOwed = roundCents(payoff - fromSale);
  if (stillOwed > 0) {
    debitCash(s, stillOwed, loan.label + " payoff on sale");
    stillOwed = 0;
  }
  loan.balance = 0;
  loan.status = "paid";
  pc.totalRepaid = roundCents(pc.totalRepaid + payoff);
  pc.onTimePayments += 1;
  bumpScore(pc, s, 8, "Settled " + loan.label);
  logCredit(pc, s, "payoff", "Settled " + loan.label + " on sale", -payoff);
  return { proceeds: leftover, settled: payoff };
}

function enrolledCollege(s) {
  const pl = s.career?.personalLife;
  if (!pl || typeof pl !== "object") return null;
  if (pl.college?.active) return pl.college;
  return null;
}

function currentlyEnrolledLite(s) {
  const pl = s.career?.personalLife;
  if (!pl) return false;
  if (pl.college?.active) return true;
  return Array.isArray(pl.degrees) && pl.degrees.some((d) => d && d.graduationYear == null);
}

export function studentLoanOutstanding(s) {
  const pc = initPersonalCredit(s);
  return roundCents(pc.loans.filter((l) => l.kind === "student").reduce((n, l) => n + l.balance, 0));
}

export function studentLoanCapacity(s) {
  const outstanding = studentLoanOutstanding(s);
  const college = enrolledCollege(s);
  let programNeed = 80;
  if (college) {
    const maxYears = college.maxYears || degreeMaxYears(college.degreeType || "Bachelor's Degree");
    const remainingYears = Math.max(1, maxYears - Math.max(0, (college.yearsBilled || 1) - 1));
    programNeed = roundCents((college.annualTuition || 28) * remainingYears);
  } else {
    programNeed = 140;
  }
  return roundCents(Math.max(0, Math.min(STUDENT_LOAN_CAP - outstanding, Math.max(programNeed, 20))));
}

function studentApr(s, graduate) {
  return graduate || isGraduateDegree(enrolledCollege(s)?.degreeType) ? STUDENT_APR_GRADUATE : STUDENT_APR_UNDERGRAD;
}

export function termLoanOffer(s, productId) {
  const spec = TERM_LOAN_BY_ID[productId];
  if (!spec) return null;
  const pc = initPersonalCredit(s);
  const nw = estimatedPersonalNetWorthLite(s);
  const scoreOk = pc.score >= spec.minScore;
  const nwOk = nw + 1e-9 >= spec.minNetWorth;
  const activeSame = pc.loans.filter((l) => l.kind === "term" && l.product === spec.id && l.balance > 0).length;
  const activeTerm = pc.loans.filter((l) => l.kind === "term" && l.balance > 0).length;
  let maxAmount = spec.maxAmount;
  if (spec.id === "personal") {
    maxAmount = clamp(20 + Math.max(0, pc.score - 640) * 0.6 + annualCompensation(s) * 0.25 + Math.max(0, nw) * 0.08, spec.minAmount, spec.maxAmount);
  } else if (spec.id === "executive") {
    maxAmount = clamp(Math.max(spec.minAmount, nw * 0.35 + annualCompensation(s) * 0.8), spec.minAmount, spec.maxAmount);
  } else {
    maxAmount = clamp(spec.maxAmount - Math.max(0, 680 - pc.score) * 0.03, spec.minAmount, spec.maxAmount);
  }
  maxAmount = roundCents(maxAmount);
  const eligible = scoreOk && nwOk && activeSame < 1 && activeTerm < MAX_TERM_LOANS;
  let reason = "";
  if (!scoreOk) reason = "Needs a credit score of " + spec.minScore + "+";
  else if (!nwOk) reason = "Needs personal net worth of at least " + personalMoney(spec.minNetWorth);
  else if (activeSame >= 1) reason = "You already have an open " + spec.label;
  else if (activeTerm >= MAX_TERM_LOANS) reason = "You already have the maximum number of term loans";
  const defaultTerm = spec.terms[Math.min(1, spec.terms.length - 1)];
  const apr = aprForScore(spec.baseApr, pc.score);
  return {
    ...spec,
    maxAmount,
    apr,
    defaultTerm,
    eligible,
    reason,
    payment: amortizedPayment(Math.min(maxAmount, Math.max(spec.minAmount, Math.round(maxAmount / 2))), apr, defaultTerm),
  };
}

export function computePersonalCreditProfile(s) {
  const pc = initPersonalCredit(s);
  const limit = lineLimitFor(s);
  pc.line.limit = limit;
  pc.line.apr = lineAprFor(s);
  const cardLimit = cardLimitFor(s);
  pc.card.limit = cardLimit;
  pc.card.apr = cardAprFor(s);
  const drawn = pc.line.drawn || 0;
  const cardBalance = pc.card.balance || 0;
  const debt = personalDebtTotal(s);
  const revolvingLimit = Math.max(limit + cardLimit, 0.00001);
  const utilization = clamp((drawn + cardBalance) / revolvingLimit, 0, 1);
  const score = pc.score;
  const cash = roundCents(s.career?.personalWealth || 0);
  const receivables = personalReceivables(s);
  const student = studentLoanCapacity(s);
  const enrolled = currentlyEnrolledLite(s);
  const college = enrolledCollege(s);
  const graduate = !!(college && isGraduateDegree(college.degreeType));
  return {
    score,
    tier: creditTierLabel(score),
    cash,
    debt,
    receivables,
    lineLimit: limit,
    lineDrawn: drawn,
    lineAvailable: roundCents(Math.max(0, limit - drawn)),
    lineApr: pc.line.apr,
    cardLimit,
    cardBalance,
    cardAvailable: roundCents(Math.max(0, cardLimit - cardBalance)),
    cardApr: pc.card.apr,
    nextCardDueWeek: pc.card.nextDueWeek,
    utilization,
    utilizationPct: Math.round(utilization * 100),
    studentCapacity: student,
    studentOutstanding: studentLoanOutstanding(s),
    studentApr: studentApr(s, graduate),
    enrolled,
    college,
    termOffers: TERM_LOAN_PRODUCTS.map((p) => termLoanOffer(s, p.id)),
    loans: pc.loans.filter((l) => l.balance > 0),
    ownerLoans: pc.ownerLoans,
    log: pc.log,
    history: pc.history,
    onTimePayments: pc.onTimePayments,
    missedPayments: pc.missedPayments,
    totalBorrowed: roundCents(pc.totalBorrowed),
    totalRepaid: roundCents(pc.totalRepaid),
    studentBorrowed: roundCents(pc.studentBorrowed),
    studentRepaid: roundCents(pc.studentRepaid),
    nextLineDueWeek: pc.line.nextDueWeek,
  };
}

function creditCash(s, amount) {
  const c = initCareer(s);
  c.personalWealth = roundCents((c.personalWealth || 0) + amount);
}

function debitCash(s, amount, label) {
  const c = initCareer(s);
  const cash = roundCents(c.personalWealth || 0);
  check(cash + 1e-9 >= amount, "Insufficient personal cash for " + label + ": needs " + personalMoney(amount) + ", you have " + personalMoney(cash));
  c.personalWealth = roundCents(cash - amount);
}

function markFundingClosed(s) {
  if (s.startup && typeof s.startup === "object") s.startup.initialFundingClosed = true;
}

function addCompanyCash(s, amount, label) {
  s.cash = roundCents((s.cash || 0) + amount);
  if (!Array.isArray(s.ledger)) s.ledger = [];
  s.ledger.push([s.week || 0, label, amount, 0]);
  markFundingClosed(s);
}

export function syncStudentLoanStatus(s) {
  const pc = initPersonalCredit(s);
  for (const loan of pc.loans) refreshStudentLoanServicing(s, loan);
}

function refreshStudentLoanServicing(s, loan) {
  if (loan.kind !== "student" || loan.balance <= 0) return;
  const enrolled = currentlyEnrolledLite(s);
  const week = s.week || 0;
  if (enrolled) {
    loan.status = "deferred";
    loan.deferredUntilWeek = null;
    loan.nextDueWeek = 0;
    return;
  }
  if (loan.status === "deferred" || loan.deferredUntilWeek == null) {
    loan.status = "grace";
    loan.deferredUntilWeek = week + STUDENT_GRACE_WEEKS;
    loan.nextDueWeek = loan.deferredUntilWeek;
  }
  if (loan.status === "grace" && week >= (loan.deferredUntilWeek || 0)) {
    loan.status = "repaying";
    loan.scheduledPayment = amortizedPayment(loan.balance, loan.apr, loan.termWeeks);
    loan.nextDueWeek = week + PAYMENT_INTERVAL_WEEKS;
  }
}

function activeStudentLoan(pc) {
  return pc.loans.find((l) => l.kind === "student" && l.balance > 0 && (l.status === "deferred" || l.status === "grace" || l.status === "repaying")) || null;
}

export function takeStudentLoan(s, amount, meta = {}) {
  const pc = initPersonalCredit(s);
  const cap = studentLoanCapacity(s);
  const n = roundCents(Number(amount) || 0);
  check(n > 0, "Choose a student loan amount");
  check(n <= cap + 1e-9, "Student loan amount exceeds remaining eligibility of " + personalMoney(cap));
  const graduate = !!(meta.graduate || isGraduateDegree(meta.degreeType || enrolledCollege(s)?.degreeType));
  const apr = studentApr(s, graduate);
  let loan = activeStudentLoan(pc);
  if (loan && loan.status === "repaying") loan = null;
  if (loan) {
    loan.principal = roundCents(loan.principal + n);
    loan.balance = roundCents(loan.balance + n);
    loan.apr = apr;
    loan.graduate = loan.graduate || graduate;
    if (meta.degreeId) loan.degreeId = meta.degreeId;
  } else {
    loan = {
      id: nextLoanId(pc),
      kind: "student",
      product: "student",
      label: graduate ? "Graduate Student Loan" : "Student Loan",
      principal: n,
      balance: n,
      apr,
      termWeeks: STUDENT_TERM_WEEKS,
      scheduledPayment: amortizedPayment(n, apr, STUDENT_TERM_WEEKS),
      paidPeriods: 0,
      startWeek: s.week || 0,
      nextDueWeek: 0,
      deferredUntilWeek: null,
      status: currentlyEnrolledLite(s) ? "deferred" : "grace",
      missed: 0,
      graduate,
      degreeId: meta.degreeId || null,
    };
    if (!currentlyEnrolledLite(s)) loan.deferredUntilWeek = (s.week || 0) + STUDENT_GRACE_WEEKS;
    pc.loans.push(loan);
  }
  creditCash(s, n);
  pc.totalBorrowed = roundCents(pc.totalBorrowed + n);
  pc.studentBorrowed = roundCents(pc.studentBorrowed + n);
  bumpScore(pc, s, -4, "New student loan");
  logCredit(pc, s, "borrow", loan.label + " disbursed", n);
  news(s, (s.producer || "The President") + " received a " + personalMoney(n) + " student loan.");
  markDegreesFinanced(s);
  return loan;
}

export function financeTuitionWithStudentLoan(s, amount, meta = {}) {
  const n = roundCents(Math.max(0, Number(amount) || 0));
  if (n <= 0) return null;
  return takeStudentLoan(s, n, meta);
}

export function drawPersonalLine(s, amount) {
  const pc = initPersonalCredit(s);
  const profile = computePersonalCreditProfile(s);
  const n = roundCents(Number(amount) || 0);
  check(n > 0, "Choose an amount to draw");
  check(n <= profile.lineAvailable + 1e-9, "Draw exceeds available credit of " + personalMoney(profile.lineAvailable));
  pc.line.drawn = roundCents(pc.line.drawn + n);
  if (!pc.line.nextDueWeek) pc.line.nextDueWeek = (s.week || 0) + PAYMENT_INTERVAL_WEEKS;
  creditCash(s, n);
  pc.totalBorrowed = roundCents(pc.totalBorrowed + n);
  const util = pc.line.limit > 0 ? pc.line.drawn / pc.line.limit : 1;
  bumpScore(pc, s, util > 0.7 ? -8 : -2, "Drew on personal line of credit");
  logCredit(pc, s, "draw", "Drew personal line of credit", n);
  return n;
}

export function chargePersonalCard(s, amount) {
  const pc = initPersonalCredit(s);
  const profile = computePersonalCreditProfile(s);
  const n = roundCents(Number(amount) || 0);
  check(n > 0, "Choose an amount to charge");
  check(n <= profile.cardAvailable + 1e-9, "Charge exceeds available card credit of " + personalMoney(profile.cardAvailable));
  pc.card.balance = roundCents(pc.card.balance + n);
  if (!pc.card.nextDueWeek) pc.card.nextDueWeek = (s.week || 0) + PAYMENT_INTERVAL_WEEKS;
  creditCash(s, n);
  pc.totalBorrowed = roundCents(pc.totalBorrowed + n);
  const util = pc.card.limit > 0 ? pc.card.balance / pc.card.limit : 1;
  bumpScore(pc, s, util > 0.7 ? -8 : -2, "Charged personal credit card");
  logCredit(pc, s, "charge", "Charged personal credit card", n);
  return n;
}

export function repayPersonalCard(s, amount) {
  const pc = initPersonalCredit(s);
  const balance = pc.card.balance || 0;
  check(balance > 0, "No credit card balance to repay");
  const n = roundCents(Math.min(balance, Number(amount) || 0));
  check(n > 0, "Choose a repayment amount");
  debitCash(s, n, "credit card payment");
  pc.card.balance = roundCents(balance - n);
  pc.totalRepaid = roundCents(pc.totalRepaid + n);
  pc.onTimePayments += 1;
  bumpScore(pc, s, n + 1e-9 >= balance ? 8 : 3, "Repaid personal credit card");
  logCredit(pc, s, "repay", pc.card.balance > 0 ? "Paid down personal credit card" : "Paid off personal credit card", -n);
  return n;
}

export function payPersonalCardMinimum(s) {
  const pc = initPersonalCredit(s);
  const profile = computePersonalCreditProfile(s);
  check(profile.cardBalance > 0, "No credit card balance to repay");
  const minPay = cardMinimumPayment(profile.cardBalance, profile.cardApr);
  return repayPersonalCard(s, minPay);
}

export function cardMinimumPayment(balance, apr) {
  const interest = roundCents(balance * (apr || 0) / 12);
  return roundCents(Math.min(balance, Math.max(interest, balance * 0.02, 0.025)));
}

export function lineMinimumPayment(drawn, apr) {
  const balance = Math.max(0, Number(drawn) || 0);
  if (balance <= 0) return 0;
  const interest = accrueInterest(balance, apr);
  return roundCents(Math.min(balance, Math.max(interest * 4, balance * 0.03, 0.05)));
}

export function repayPersonalLine(s, amount) {
  const pc = initPersonalCredit(s);
  const drawn = pc.line.drawn || 0;
  check(drawn > 0, "No personal line of credit balance to repay");
  const n = roundCents(Math.min(drawn, Number(amount) || 0));
  check(n > 0, "Choose a repayment amount");
  debitCash(s, n, "line repayment");
  pc.line.drawn = roundCents(drawn - n);
  pc.totalRepaid = roundCents(pc.totalRepaid + n);
  pc.onTimePayments += 1;
  bumpScore(pc, s, n + 1e-9 >= drawn ? 8 : 3, "Repaid personal line of credit");
  logCredit(pc, s, "repay", pc.line.drawn > 0 ? "Paid down personal line of credit" : "Paid off personal line of credit", -n);
  return n;
}

export function takeTermLoan(s, productId, amount, termWeeks) {
  const offer = termLoanOffer(s, productId);
  check(offer, "Choose a valid term loan");
  check(offer.eligible, offer.reason || "This loan is not available");
  const n = roundCents(Number(amount) || 0);
  check(n + 1e-9 >= offer.minAmount, offer.label + " starts at " + personalMoney(offer.minAmount));
  check(n <= offer.maxAmount + 1e-9, offer.label + " is limited to " + personalMoney(offer.maxAmount));
  const term = offer.terms.includes(Number(termWeeks)) ? Number(termWeeks) : offer.defaultTerm;
  const pc = initPersonalCredit(s);
  const payment = amortizedPayment(n, offer.apr, term);
  const loan = {
    id: nextLoanId(pc),
    kind: "term",
    product: offer.id,
    label: offer.label,
    principal: n,
    balance: n,
    apr: offer.apr,
    termWeeks: term,
    scheduledPayment: payment,
    paidPeriods: 0,
    startWeek: s.week || 0,
    nextDueWeek: (s.week || 0) + PAYMENT_INTERVAL_WEEKS,
    deferredUntilWeek: null,
    status: "repaying",
    missed: 0,
    graduate: false,
    degreeId: null,
  };
  pc.loans.push(loan);
  creditCash(s, n);
  pc.totalBorrowed = roundCents(pc.totalBorrowed + n);
  bumpScore(pc, s, -6, "Opened " + offer.label);
  logCredit(pc, s, "borrow", offer.label + " funded", n);
  news(s, (s.producer || "The President") + " opened a " + offer.label + " for " + personalMoney(n) + ".");
  return loan;
}

function findLoan(pc, id) {
  return pc.loans.find((l) => l.id === id) || null;
}

export function repayPersonalLoan(s, loanId, amount) {
  const pc = initPersonalCredit(s);
  const loan = findLoan(pc, loanId);
  check(loan && loan.balance > 0, "Choose an open personal loan");
  const n = roundCents(Math.min(loan.balance, Number(amount) || 0));
  check(n > 0, "Choose a repayment amount");
  debitCash(s, n, loan.label + " payment");
  loan.balance = roundCents(loan.balance - n);
  pc.totalRepaid = roundCents(pc.totalRepaid + n);
  if (loan.kind === "student") pc.studentRepaid = roundCents(pc.studentRepaid + n);
  pc.onTimePayments += 1;
  if (loan.balance <= 1e-9) {
    loan.balance = 0;
    loan.status = "paid";
    bumpScore(pc, s, 12, "Paid off " + loan.label);
    logCredit(pc, s, "payoff", "Paid off " + loan.label, -n);
    news(s, (s.producer || "The President") + " paid off a " + loan.label + ".");
  } else {
    loan.scheduledPayment = amortizedPayment(loan.balance, loan.apr, Math.max(PAYMENT_INTERVAL_WEEKS, loan.termWeeks - loan.paidPeriods * PAYMENT_INTERVAL_WEEKS));
    bumpScore(pc, s, 2, "Paid down " + loan.label);
    logCredit(pc, s, "repay", "Paid down " + loan.label, -n);
  }
  refreshDegreeFinanceBadges(s);
  return n;
}

export function payOffPersonalLoan(s, loanId) {
  const pc = initPersonalCredit(s);
  const loan = findLoan(pc, loanId);
  check(loan && loan.balance > 0, "Choose an open personal loan");
  return repayPersonalLoan(s, loanId, loan.balance);
}

export function contributeFounderCapital(s, amount) {
  const n = roundCents(Number(amount) || 0);
  check(n > 0, "Choose a capital contribution amount");
  debitCash(s, n, "founder capital contribution");
  addCompanyCash(s, n, "Founder capital contribution");
  const pc = initPersonalCredit(s);
  logCredit(pc, s, "contribute", "Founder capital contribution to " + (s.studio || "the studio"), -n);
  news(s, (s.producer || "The President") + " contributed " + personalMoney(n) + " of personal cash to " + (s.studio || "the studio") + ".");
  return n;
}

export function makeOwnerLoan(s, amount) {
  const n = roundCents(Number(amount) || 0);
  check(n > 0, "Choose an owner loan amount");
  debitCash(s, n, "owner loan to the studio");
  addCompanyCash(s, n, "Owner loan from founder");
  const pc = initPersonalCredit(s);
  pc.ownerLoans.push({
    id: "ol-" + nextLoanId(pc).slice(3),
    principal: n,
    balance: n,
    week: s.week || 0,
  });
  logCredit(pc, s, "owner-loan", "Owner loan to " + (s.studio || "the studio"), -n);
  news(s, (s.producer || "The President") + " lent " + personalMoney(n) + " to " + (s.studio || "the studio") + ".");
  return n;
}

export function repayOwnerLoan(s, amount) {
  const pc = initPersonalCredit(s);
  const outstanding = personalReceivables(s);
  check(outstanding > 0, "The studio has no owner loan to repay");
  const n = roundCents(Math.min(outstanding, Number(amount) || 0));
  check(n > 0, "Choose a repayment amount");
  check((s.cash || 0) + 1e-9 >= n, "Studio cash is too low to repay the owner loan");
  s.cash = roundCents((s.cash || 0) - n);
  if (!Array.isArray(s.ledger)) s.ledger = [];
  s.ledger.push([s.week || 0, "Owner loan repayment", -n, 0]);
  let left = n;
  for (const loan of pc.ownerLoans) {
    const pay = Math.min(left, loan.balance);
    loan.balance = roundCents(loan.balance - pay);
    left = roundCents(left - pay);
    if (left <= 0) break;
  }
  pc.ownerLoans = pc.ownerLoans.filter((l) => l.balance > 0);
  creditCash(s, n);
  logCredit(pc, s, "owner-repay", "Studio repaid owner loan", n);
  return n;
}

function markDegreesFinanced(s) {
  const pl = s.career?.personalLife;
  if (!pl || !Array.isArray(pl.degrees)) return;
  const open = pl.degrees.find((d) => d && d.graduationYear == null);
  if (open) {
    open.financed = true;
    open.debtFree = false;
  }
  if (pl.college) pl.college.financed = true;
}

export function refreshDegreeFinanceBadges(s) {
  const pl = s.career?.personalLife;
  if (!pl || !Array.isArray(pl.degrees)) return;
  const studentOpen = studentLoanOutstanding(s) > 1e-9;
  for (const d of pl.degrees) {
    if (!d) continue;
    if (d.financed) {
      d.debtFree = !studentOpen;
      d.paidOff = !studentOpen;
    }
  }
}

function collectPayment(s, pc, amount, label) {
  const cash = roundCents(s.career.personalWealth || 0);
  if (cash + 1e-9 >= amount) {
    s.career.personalWealth = roundCents(cash - amount);
    pc.onTimePayments += 1;
    pc.totalRepaid = roundCents(pc.totalRepaid + amount);
    return { paid: amount, missed: false };
  }
  pc.missedPayments += 1;
  bumpScore(pc, s, -28, "Missed " + label);
  return { paid: 0, missed: true };
}

function accrueInterest(balance, apr) {
  return roundCents(Math.max(0, balance) * Math.max(0, apr) / 52);
}

export function personalCreditWeek(s) {
  const pc = initPersonalCredit(s);
  const week = s.week || 0;
  computePersonalCreditProfile(s);

  if (pc.card.balance > 0) {
    const interest = accrueInterest(pc.card.balance, pc.card.apr);
    pc.card.balance = roundCents(pc.card.balance + interest);
    if (week >= (pc.card.nextDueWeek || 0)) {
      const minPay = cardMinimumPayment(pc.card.balance, pc.card.apr);
      const result = collectPayment(s, pc, minPay, "credit card minimum payment");
      if (!result.missed) {
        pc.card.balance = roundCents(Math.max(0, pc.card.balance - result.paid));
        pc.card.missed = 0;
        bumpScore(pc, s, 2, "On-time credit card payment");
        logCredit(pc, s, "autopay", "Scheduled credit card payment", -result.paid);
      } else {
        pc.card.missed += 1;
        logCredit(pc, s, "missed", "Missed credit card payment", 0);
      }
      pc.card.nextDueWeek = week + PAYMENT_INTERVAL_WEEKS;
    }
  } else {
    pc.card.nextDueWeek = 0;
  }

  if (pc.line.drawn > 0) {
    const interest = accrueInterest(pc.line.drawn, pc.line.apr);
    pc.line.drawn = roundCents(pc.line.drawn + interest);
    if (week >= (pc.line.nextDueWeek || 0)) {
      const minPay = roundCents(Math.min(pc.line.drawn, Math.max(interest * 4, pc.line.drawn * 0.03, 0.05)));
      const result = collectPayment(s, pc, minPay, "line of credit payment");
      if (!result.missed) {
        pc.line.drawn = roundCents(Math.max(0, pc.line.drawn - result.paid));
        pc.line.missed = 0;
        bumpScore(pc, s, 2, "On-time line of credit payment");
        logCredit(pc, s, "autopay", "Scheduled line of credit payment", -result.paid);
      } else {
        pc.line.missed += 1;
        logCredit(pc, s, "missed", "Missed line of credit payment", 0);
      }
      pc.line.nextDueWeek = week + PAYMENT_INTERVAL_WEEKS;
    }
  } else {
    pc.line.nextDueWeek = 0;
  }

  for (const loan of pc.loans) {
    if (loan.balance <= 0) continue;
    refreshStudentLoanServicing(s, loan);
    const interest = accrueInterest(loan.balance, loan.apr);
    loan.balance = roundCents(loan.balance + interest);
    const deferred = loan.kind === "student" && (loan.status === "deferred" || loan.status === "grace");
    if (deferred) continue;
    if (week < (loan.nextDueWeek || 0)) continue;
    const due = roundCents(Math.min(loan.balance, Math.max(loan.scheduledPayment, interest)));
    const result = collectPayment(s, pc, due, loan.label + " payment");
    if (!result.missed) {
      loan.balance = roundCents(Math.max(0, loan.balance - result.paid));
      loan.paidPeriods += 1;
      loan.missed = 0;
      if (loan.kind === "student") pc.studentRepaid = roundCents(pc.studentRepaid + result.paid);
      if (loan.balance <= 1e-9) {
        loan.balance = 0;
        loan.status = "paid";
        bumpScore(pc, s, 10, "Paid off " + loan.label);
        logCredit(pc, s, "payoff", loan.label + " paid in full", -result.paid);
      } else {
        bumpScore(pc, s, 2, "On-time " + loan.label + " payment");
        logCredit(pc, s, "autopay", "Scheduled " + loan.label + " payment", -result.paid);
      }
    } else {
      loan.missed += 1;
      logCredit(pc, s, "missed", "Missed " + loan.label + " payment", 0);
    }
    loan.nextDueWeek = week + PAYMENT_INTERVAL_WEEKS;
  }
  pc.loans = pc.loans.filter((l) => l.balance > 0 || (l.status === "paid" && (s.week || 0) - (l.startWeek || 0) < 520));

  if (week - (pc.lastScoreWeek || 0) >= 4) {
    const profile = computePersonalCreditProfile(s);
    if (profile.utilization <= 0.3 && pc.line.drawn >= 0) bumpScore(pc, s, 1, "Low credit utilization");
    if (profile.utilization >= 0.9) bumpScore(pc, s, -6, "High credit utilization");
    else if (profile.utilization >= 0.7) bumpScore(pc, s, -3, "Elevated credit utilization");
    const nw = estimatedPersonalNetWorthLite(s);
    if (nw >= 250) bumpScore(pc, s, 1, "Personal net worth");
    pc.lastScoreWeek = week;
  }

  refreshDegreeFinanceBadges(s);
  s.career.personalWealth = roundCents(Math.max(0, s.career.personalWealth || 0));
  return computePersonalCreditProfile(s);
}

export function personalCreditAction(s, action, d = {}) {
  switch (action) {
    case "takeStudentLoan":
      takeStudentLoan(s, d.amount, d);
      return true;
    case "drawPersonalLine":
      drawPersonalLine(s, d.amount);
      return true;
    case "repayPersonalLine":
      repayPersonalLine(s, d.amount);
      return true;
    case "chargePersonalCard":
      chargePersonalCard(s, d.amount);
      return true;
    case "repayPersonalCard":
      repayPersonalCard(s, d.amount);
      return true;
    case "payPersonalCardMinimum":
      payPersonalCardMinimum(s);
      return true;
    case "takeTermLoan":
      takeTermLoan(s, d.product ?? d.id, d.amount, d.term ?? d.termWeeks);
      return true;
    case "repayPersonalLoan":
      repayPersonalLoan(s, d.loan ?? d.id, d.amount);
      return true;
    case "payOffPersonalLoan":
      payOffPersonalLoan(s, d.loan ?? d.id);
      return true;
    case "contributeFounderCapital":
      contributeFounderCapital(s, d.amount);
      return true;
    case "makeOwnerLoan":
      makeOwnerLoan(s, d.amount);
      return true;
    case "repayOwnerLoan":
      repayOwnerLoan(s, d.amount);
      return true;
    default:
      return false;
  }
}

export function tuitionShortfall(s, cost) {
  const cash = roundCents(s.career?.personalWealth || 0);
  return roundCents(Math.max(0, (Number(cost) || 0) - cash));
}

export function canFinanceTuition(s, cost) {
  const shortfall = tuitionShortfall(s, cost);
  if (shortfall <= 1e-9) return true;
  return studentLoanCapacity(s) + 1e-9 >= shortfall;
}
