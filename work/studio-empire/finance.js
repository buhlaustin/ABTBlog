import { sum, news } from "./world.js";
import { studioValuation } from "./production.js";
import { departmentOperationalEffects } from "./staffing.js";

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
export function borrowingLimit(s) {
  const baseLimit = Math.max(500, 3000 - (s.level || 0) * 1000 + (s.rep || 0) * 100);
  const val = studioValuation(s);
  const subValue = sum(s.corporate?.subsidiaries || [], (sub) => {
    if (!sub || sub.active === false) return 0;
    if (sub.kind === "Rival Studio") {
      return Math.round((sub.annualCatalogRevenue || 0) * 3.5 + (sub.libraryFilmIds?.length || 0) * 180);
    }
    if (sub.kind === "IP Publisher") {
      return Math.round((sub.annualCatalogRevenue || 0) * 2.5);
    }
    return Math.round(sub.valuation || 0);
  });
  const currentDebt = s.debt || 0;
  const creditMult = 0.85 + Math.min(0.6, ((s.rep || 0) / 100) * 0.6);
  const netCash = Math.max(0, val.cash - currentDebt);
  const netEquityVal = Math.max(
    0,
    val.cash - currentDebt + val.wip + val.library + val.facilities + val.ip + val.goodwill,
  );
  const assetBacked = Math.round(
    (netCash * 0.45 +
      val.facilities * 0.65 +
      val.library * 0.55 +
      val.ip * 0.4 +
      subValue * 0.5 +
      netEquityVal * 0.25) *
      creditMult,
  );
  return Math.max(baseLimit, Math.round(assetBacked / 100) * 100);
}

export const interest = (s) => {
  const raw = Math.ceil((s.debt * (2 + s.level) + (s.drawn || 0)) / 1000);
  if (raw <= 0) return 0;
  const disc = departmentOperationalEffects(s).interestRateDiscount || 0;
  return Math.max(1, Math.round(raw * (1 - disc)));
};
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
const OUTLOOK_NON_OP = /^(Capital$|Sandbox capital$|Sandbox adjustment$|Loan$|Repayment$|Credit draw$|Credit payment$|Credit line|Funding Round|Equity Round|IPO Proceeds|Follow-On Equity|Dividend distribution|Share Repurchase|Corporate Bond Issuance|Corporate Bond Maturity|Corporate Bond Redemption|IP Acquisition|Studio Acquisition|Acquisition Cash|Subsidiary formation|Subsidiary Divestiture|Franchise sale|Platform launch|Facility ·|Office Upgrade|Office Consolidation Exit Fee|Virtual Stage)|^Real estate · (Purchase|Construct|Upgrade|Sale of|Lease deposit)/i;
const OUTLOOK_DILUTIVE_STARTUP = /Y Combinator|Techstars|Angel|Venture Capital|Pre-Seed|Seed VC|Series [A-C]|Growth Equity|Mezzanine|Strategic|Co-Financing|Follow-On/i;

export function outlook(s) {
  const rows = (s.ledger || []).filter(([w, tRaw]) => {
    if (w <= s.week - 4) return false;
    const t = String(tRaw || "");
    if (OUTLOOK_NON_OP.test(t)) return false;
    if (t.startsWith("Startup Financing") && OUTLOOK_DILUTIVE_STARTUP.test(t)) return false;
    return true;
  });
  return {
    income: sum(rows, (r) => Math.max(0, r[2])),
    expenses: sum(rows, (r) => Math.max(0, -r[2])),
    principal: sum(loans(s), (x) => installment(x)),
  };
}
