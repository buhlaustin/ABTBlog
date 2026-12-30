import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { computeCareerStats } from "../work/studio-empire/career.js";
import { personalLifeJournalSummary } from "../work/studio-empire/personal-life.js";
import { personalCareerPanel } from "../work/studio-empire/phase4a-ui.js";
import { money } from "../work/studio-empire/currency.js";
import {
  STARTING_CREDIT_SCORE,
  computePersonalCreditProfile,
  personalDebtTotal,
  initPersonalCredit,
} from "../work/studio-empire/personal-credit.js";
import { isPreFundingProtected } from "../work/studio-empire/startup-finance.js";
import { credit, lineAvailable } from "../work/studio-empire/engine.js";
import { readFileSync } from "node:fs";

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-4, (msg || "") + ` expected ${b}, got ${a}`);

function zeroStart(opts = {}) {
  const s = create(
    {
      studio: "Zero Pictures",
      producer: "Riley",
      year: 2026,
      level: 1,
      cash: 0,
      mode: opts.mode || "Career",
      startPreset: opts.startPreset,
      noIncident: true,
      rivals: 0,
      accept: true,
    },
    11,
  );
  s.career.personalWealth = 0;
  if (s.execSuite?.seats?.President) s.execSuite.seats.President.baseSalary = 0;
  return s;
}

const helpers = {
  esc: (x) => String(x ?? ""),
  money,
  exact: money,
  date: () => "",
  panel: (title, body) => `<section><h3>${title}</h3>${body}</section>`,
  stats: (items) => '<div class="stats">' + items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") + "</div>",
  table: () => "",
  btn: () => "",
};

test("legacy saves gain a personal credit profile without changing cash", () => {
  const s = zeroStart({ mode: "Sandbox" });
  s.career.personalWealth = 42;
  delete s.career.personalCredit;
  const loaded = migrate(parseSaveFile(serializeSaveFile(s, 4), 4).state);
  const pc = initPersonalCredit(loaded);
  assert.equal(pc.score, STARTING_CREDIT_SCORE);
  assert.equal(pc.loans.length, 0);
  near(loaded.career.personalWealth, 42);
  const profile = computePersonalCreditProfile(loaded);
  assert.ok(profile.lineLimit >= 12, "starter line exists at $0");
  assert.equal(profile.tier, "Good");
});

test("$0 personal and $0 company career start can borrow, enroll, and fund the studio", () => {
  let s = zeroStart({ startPreset: "bootstrapped" });
  assert.equal(s.cash, 0);
  near(s.career.personalWealth, 0);
  assert.equal(isPreFundingProtected(s), true);
  s = command(s, "advance", { weeks: 2 });
  assert.ok(!s.bankrupt, "bootstrapped $0 start is not a soft-lock");

  const beforeScore = computePersonalCreditProfile(s).score;
  s = command(s, "drawPersonalLine", { amount: 8 });
  near(s.career.personalWealth, 8);
  assert.ok(personalDebtTotal(s) >= 8);
  const afterDraw = computeCareerStats(s);
  near(afterDraw.estimatedNetWorth, afterDraw.personalCash + afterDraw.ownedPersonalAssetsValue + afterDraw.unrealizedEquityValue + (afterDraw.ownerLoanReceivable || 0) - afterDraw.personalDebt);

  s = command(s, "takeTermLoan", { product: "starter", amount: 10, term: 104 });
  near(s.career.personalWealth, 18);
  const overview = personalCareerPanel(s, { careerSubTab: "wealth", wealthSubTab: "credit", creditSubTab: "overview" }, helpers);
  assert.match(overview, /Personal Credit &amp; Loans/);
  assert.match(overview, /data-personal-credit/);
  const borrow = personalCareerPanel(s, { careerSubTab: "wealth", wealthSubTab: "credit", creditSubTab: "borrow" }, helpers);
  assert.match(borrow, /Starter \/ Bridge Loan/);
  const loans = personalCareerPanel(s, { careerSubTab: "wealth", wealthSubTab: "credit", creditSubTab: "loans" }, helpers);
  assert.match(loans, /Pay off/);

  const studioBefore = s.cash;
  s = command(s, "contributeFounderCapital", { amount: 6 });
  near(s.career.personalWealth, 12);
  near(s.cash, studioBefore + 6);
  assert.ok(s.cash > 0, "founder contribution funds a $0 studio");

  s.career.personalWealth = 0;
  s = command(s, "doPersonalLifeActivity", {
    id: "college-tuition",
    institution: "Maryville College",
    major: "Business Administration",
    finance: "student-loan",
  });
  const journal = personalLifeJournalSummary(s);
  assert.equal(journal.enrolled, true);
  assert.ok(journal.college.financed);
  assert.ok(personalDebtTotal(s) > 18, "student loan covers tuition");
  near(s.career.personalWealth, 0, "tuition paid from the student loan");
  assert.ok(computePersonalCreditProfile(s).score <= beforeScore);

  s = command(s, "advance", { weeks: 52 });
  const year2 = personalLifeJournalSummary(s);
  assert.equal(year2.enrolled, true);
  assert.equal(year2.college.yearsBilled, 2);
  assert.equal(year2.college.pendingBill, false, "year-2 tuition is financed instead of stalling");
});

test("custom $0 sandbox start is playable and company credit is available", () => {
  let s = zeroStart({ mode: "Sandbox" });
  assert.equal(s.cash, 0);
  near(s.career.personalWealth, 0);
  assert.ok(isPreFundingProtected(s) || credit(s) + lineAvailable(s) > 0);
  s = command(s, "takeStudentLoan", { amount: 20 });
  near(s.career.personalWealth, 20);
  s = command(s, "makeOwnerLoan", { amount: 12 });
  near(s.career.personalWealth, 8);
  near(s.cash, 12);
  const stats = computeCareerStats(s);
  assert.ok(stats.ownerLoanReceivable >= 12);
  s = command(s, "repayOwnerLoan", { amount: 12 });
  near(s.cash, 0);
  near(s.career.personalWealth, 20);
});

test("interest accrues, scheduled payments collect, early payoff works, and score moves", () => {
  let s = zeroStart({ mode: "Sandbox" });
  s = command(s, "takeTermLoan", { product: "starter", amount: 12, term: 52 });
  const opened = computePersonalCreditProfile(s);
  const loan = opened.loans.find((l) => l.product === "starter");
  assert.ok(loan);
  const scoreAfterOpen = opened.score;
  s.career.personalWealth = 40;
  const cashBefore = s.career.personalWealth;
  s = command(s, "advance", { weeks: 4 });
  const after = computePersonalCreditProfile(s);
  const still = after.loans.find((l) => l.id === loan.id);
  assert.ok(still, "loan remains after first installment window");
  assert.ok(still.balance < loan.principal + 0.2, "scheduled payment reduced principal after interest");
  assert.ok(s.career.personalWealth < cashBefore, "payment came from personal cash");
  assert.ok(after.onTimePayments >= 1);
  assert.ok(after.score >= scoreAfterOpen - 1);

  const payoffCash = s.career.personalWealth;
  s = command(s, "payOffPersonalLoan", { id: still.id });
  assert.equal(computePersonalCreditProfile(s).loans.filter((l) => l.product === "starter").length, 0);
  assert.ok(s.career.personalWealth < payoffCash);
  assert.ok(computePersonalCreditProfile(s).score >= after.score);
});

test("student-financed degrees are marked Financed, then Paid off after repayment", () => {
  let s = zeroStart({ mode: "Sandbox" });
  s.career.personalWealth = 0;
  s = command(s, "doPersonalLifeActivity", {
    id: "college-tuition",
    institution: "Maryville College",
    major: "Marketing",
    finance: "student-loan",
  });
  s.career.personalWealth = 5;
  s = command(s, "doPersonalLifeActivity", { id: "college-graduate" });
  let p = personalLifeJournalSummary(s);
  assert.equal(p.earnedDegrees.length, 1);
  assert.equal(p.earnedDegrees[0].financed, true);
  assert.equal(p.earnedDegrees[0].debtFree, false);
  assert.ok(p.credentials.some((c) => /College Graduate \(Financed\)/.test(c)), p.credentials.join(" | "));

  const student = computePersonalCreditProfile(s).loans.find((l) => l.kind === "student");
  assert.ok(student);
  s.career.personalWealth = student.balance + 1;
  s = command(s, "payOffPersonalLoan", { id: student.id });
  p = personalLifeJournalSummary(s);
  assert.equal(p.earnedDegrees[0].debtFree, true);
  assert.ok(p.credentials.some((c) => /College Graduate \(Paid off\)/.test(c)), p.credentials.join(" | "));
});

test("partial line repayment and missed payment both update the profile", () => {
  let s = zeroStart({ mode: "Sandbox" });
  s = command(s, "drawPersonalLine", { amount: 10 });
  s = command(s, "repayPersonalLine", { amount: 4 });
  assert.ok(computePersonalCreditProfile(s).lineDrawn > 5.5);
  s.career.personalWealth = 0;
  const score = computePersonalCreditProfile(s).score;
  s = command(s, "advance", { weeks: 4 });
  const after = computePersonalCreditProfile(s);
  assert.ok(after.missedPayments >= 1);
  assert.ok(after.score < score);
});

test("wealth tab UI includes modern credit dashboard landmarks", () => {
  const s = zeroStart({ mode: "Sandbox" });
  const overview = personalCareerPanel(s, { careerSubTab: "wealth", wealthSubTab: "credit", creditSubTab: "overview" }, helpers);
  assert.match(overview, /Credit utilization/);
  assert.match(overview, /pc-score/);
  const borrow = personalCareerPanel(s, { careerSubTab: "wealth", wealthSubTab: "credit", creditSubTab: "borrow" }, helpers);
  assert.match(borrow, /Personal Line of Credit/);
  assert.match(borrow, /Personal Credit Card/);
  assert.match(borrow, /Student Loans/);
  const loans = personalCareerPanel(s, { careerSubTab: "wealth", wealthSubTab: "credit", creditSubTab: "loans" }, helpers);
  assert.match(loans, /Debt-free/);
  const fund = personalCareerPanel(s, { careerSubTab: "wealth", wealthSubTab: "credit", creditSubTab: "fund" }, helpers);
  assert.match(fund, /Contribute capital/);
});

test("starter credit card can be charged, paid partially, and paid off at $0 cash", () => {
  let s = zeroStart({ mode: "Sandbox" });
  const profile = computePersonalCreditProfile(s);
  assert.ok(profile.cardLimit >= 2.5, "starter card exists at $0");
  s = command(s, "chargePersonalCard", { amount: 2 });
  near(s.career.personalWealth, 2);
  assert.ok(computePersonalCreditProfile(s).cardBalance >= 2);
  s.career.personalWealth = 5;
  s = command(s, "repayPersonalCard", { amount: 0.5 });
  assert.ok(computePersonalCreditProfile(s).cardBalance > 1);
  const bal = computePersonalCreditProfile(s).cardBalance;
  s.career.personalWealth = bal + 1;
  s = command(s, "repayPersonalCard", { amount: bal });
  near(computePersonalCreditProfile(s).cardBalance, 0);
  const stats = computeCareerStats(s);
  near(stats.estimatedNetWorth, stats.personalCash + stats.ownedPersonalAssetsValue + stats.unrealizedEquityValue + (stats.ownerLoanReceivable || 0) - stats.personalDebt);
});

test("vehicle purchases can use an auto loan and selling settles the lien", () => {
  let s = zeroStart({ mode: "Sandbox" });
  s.career.personalWealth = 2;
  s = command(s, "buyPersonalAsset", { id: "used-daily-driver", finance: "auto", term: 260 });
  assert.equal(s.career.personalAssets.length, 1);
  near(s.career.personalWealth, 2 - 0.8, "10% down on the $8K daily driver");
  const loan = computePersonalCreditProfile(s).loans.find((l) => l.kind === "auto");
  assert.ok(loan);
  near(loan.balance, 7.2);
  const stats = computeCareerStats(s);
  near(stats.personalDebt, loan.balance);
  near(stats.estimatedNetWorth, stats.personalCash + stats.ownedPersonalAssetsValue + stats.unrealizedEquityValue - stats.personalDebt);
  s.career.personalWealth = 20;
  s = command(s, "sellPersonalAsset", { id: "used-daily-driver" });
  assert.equal(s.career.personalAssets.length, 0);
  assert.equal(computePersonalCreditProfile(s).loans.filter((l) => l.kind === "auto").length, 0);
});

test("home purchases can use a mortgage and selling settles the lien", () => {
  let s = zeroStart({ mode: "Sandbox" });
  s.career.personalWealth = 30;
  s = command(s, "buyPersonalAsset", { id: "starter-investment-condo", finance: "mortgage", term: 1560 });
  const loan = computePersonalCreditProfile(s).loans.find((l) => l.kind === "mortgage");
  assert.ok(loan);
  near(loan.principal, 76, "20% down on the $95K condo");
  near(s.career.personalWealth, 11);
  s.career.personalWealth = 20;
  s = command(s, "sellPersonalAsset", { id: "starter-investment-condo" });
  assert.equal(computePersonalCreditProfile(s).loans.filter((l) => l.kind === "mortgage").length, 0);
});

test("student loans stay deferred in school and enter repayment after graduation", () => {
  let s = zeroStart({ mode: "Sandbox" });
  s = command(s, "doPersonalLifeActivity", {
    id: "college-tuition",
    institution: "Maryville College",
    major: "Film",
    finance: "student-loan",
  });
  let loan = computePersonalCreditProfile(s).loans.find((l) => l.kind === "student");
  assert.equal(loan.status, "deferred");
  s = command(s, "advance", { weeks: 8 });
  loan = computePersonalCreditProfile(s).loans.find((l) => l.kind === "student");
  assert.equal(loan.status, "deferred");
  assert.equal(loan.paidPeriods, 0);
  s.career.personalWealth = 5;
  s = command(s, "doPersonalLifeActivity", { id: "college-graduate" });
  loan = computePersonalCreditProfile(s).loans.find((l) => l.kind === "student");
  assert.ok(loan.status === "grace" || loan.status === "deferred");
  s.career.personalWealth = 40;
  s = command(s, "advance", { weeks: 30 });
  loan = computePersonalCreditProfile(s).loans.find((l) => l.kind === "student");
  assert.ok(loan, "student loan remains after grace");
  assert.equal(loan.status, "repaying");
  const before = loan.balance;
  s = command(s, "repayPersonalLoan", { loan: loan.id, amount: 5 });
  assert.ok(computePersonalCreditProfile(s).loans.find((l) => l.id === loan.id).balance < before);
});

test("Wealth card headers stay in normal flow under the sticky HUD", () => {
  const css = readFileSync(new URL("../work/studio-empire/style.css", import.meta.url), "utf8");
  assert.match(css, /\.desk > header \{[^}]*position:\s*sticky/s);
  assert.doesNotMatch(css, /(?:^|\n)header \{[^}]*position:\s*sticky/s);
  assert.match(css, /\.pc-offer > header \{[^}]*position:\s*static/s);
  assert.match(css, /#app > aside \{[^}]*position:\s*sticky/s);
  assert.doesNotMatch(css, /(?:^|\n)aside \{[^}]*position:\s*(?:sticky|fixed)/s);
  assert.match(css, /\.start > article \{/);
  assert.doesNotMatch(css, /(?:^|\n)article \{/);
  assert.match(css, /\.desk section section \{/);
  const s = zeroStart();
  initPersonalCredit(s);
  const html = personalCareerPanel(s, { careerSubTab: "wealth", wealthSubTab: "credit", creditSubTab: "borrow" }, helpers);
  assert.match(html, /<article class="pc-offer"[^>]*>\s*<header>/);
});
