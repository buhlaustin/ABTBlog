import { sum, news } from "./world.js";

export const term = (amount, week) => ({
  principal: amount,
  balance: amount,
  start: week,
  paid: 0,
});
export const loans = (s) => s.loans ?? (s.debt ? [term(s.debt, s.week)] : []);
export const installment = (loan, count = 1) =>
  Math.min(
    loan.balance,
    Math.round((loan.principal * Math.min(72, loan.paid + count)) / 72) -
      Math.round((loan.principal * loan.paid) / 72),
  );
export const due = (loan) => loan.start + 4 * (loan.paid + 1);
export const interest = (s) =>
  Math.ceil((s.debt * (2 + s.level) + (s.drawn || 0)) / 1000);
export function serviceDebt(s, pay) {
  for (const loan of s.loans) {
    if (s.week < due(loan)) continue;
    const amount = installment(loan);
    pay(s, null, "Repayment", -amount, true);
    loan.balance -= amount;
    loan.paid++;
    s.debt -= amount;
    if (!loan.balance) news(s, "Term loan paid in full.");
  }
  s.loans = s.loans.filter((x) => x.balance);
}
export function outlook(s) {
  const rows = s.ledger.filter(
    ([w, t]) =>
      w > s.week - 4 &&
      !["Loan", "Repayment", "Credit draw", "Credit payment"].includes(t),
  );
  return {
    income: sum(rows, (r) => Math.max(0, r[2])),
    expenses: sum(rows, (r) => Math.max(0, -r[2])),
    principal: sum(loans(s), (x) => installment(x)),
  };
}
