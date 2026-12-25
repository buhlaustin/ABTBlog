import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { computeOpexBreakdown, computeBurnAndRunway } from "../work/studio-empire/opex.js";
import { opexAndRestructuringPanel } from "../work/studio-empire/phase4c-ui.js";
import { money } from "../work/studio-empire/currency.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) => "<table data-cols=\"" + h + "\">" + rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</table>",
  btn: (l) => "<button>" + l + "</button>",
  form: (_a, b, l) => "<form>" + b + l + "</form>",
  field: (l) => "<label>" + l + "</label>",
  select: (l) => "<label>" + l + "</label>",
  esc: (x) => String(x ?? ""),
  money,
};

const UNIT = { "": 0.001, K: 1, M: 1e3, B: 1e6, T: 1e9 };
function parseMoney(text) {
  const m = String(text).trim().match(/^(-?)\$([0-9.,]+)([KMBT]?)$/);
  assert.ok(m, "unparseable money: " + text);
  const v = Number(m[2].replace(/,/g, "")) * UNIT[m[3]];
  return m[1] ? -v : v;
}

function categoryRows(s) {
  const html = opexAndRestructuringPanel(s, helpers);
  const start = html.indexOf('data-cols="Category|Weekly Cost|Cost Center"');
  assert.ok(start >= 0, "OpEx category table rendered");
  const end = html.indexOf("</table>", start);
  const body = html.slice(start, end);
  return [...body.matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map((m) => ({ label: m[1], amount: parseMoney(m[2]) }));
}

function hireFinance(s) {
  const cand = s.empire.staff.find((x) => x.role === "Finance" && !x.hired);
  return command(s, "appoint", { id: String(cand.id) });
}

const fresh = (extra = {}, seed = 777) =>
  create({ studio: "Reconcile Pictures", producer: "Austin", year: 2026, level: 1, cash: 50000, ...extra }, seed);

test("OpEx category rows reconcile to Weekly OpEx without a legacy Finance executive", () => {
  const s = fresh();
  const b = computeOpexBreakdown(s);
  assert.equal(b.categories.legacyFinanceDiscount, 0);
  const rows = categoryRows(s);
  assert.ok(!rows.some((r) => /Legacy Finance Executive Savings/.test(r.label)), "no credit row when there is no discount");
  const total = rows.reduce((a, r) => a + r.amount, 0);
  assert.ok(Math.abs(total - b.totalStructuralWeekly) < 0.01, `rows ${total} vs Weekly OpEx ${b.totalStructuralWeekly}`);
});

test("OpEx category rows reconcile to Weekly OpEx with a legacy Finance executive discount", () => {
  const s = hireFinance(fresh());
  const b = computeOpexBreakdown(s);
  assert.ok(b.categories.legacyFinanceDiscount > 0, "legacy Finance executive applies a discount");
  assert.equal(
    b.categories.departmentStaff + b.categories.departmentVps - b.categories.legacyFinanceDiscount,
    b.categories.departments,
    "discount is netted out of department payroll",
  );
  const rows = categoryRows(s);
  const credit = rows.find((r) => /Legacy Finance Executive Savings/.test(r.label));
  assert.ok(credit, "credit row is shown");
  assert.equal(credit.amount, -b.categories.legacyFinanceDiscount);
  const total = rows.reduce((a, r) => a + r.amount, 0);
  assert.ok(Math.abs(total - b.totalStructuralWeekly) < 0.01, `rows ${total} vs Weekly OpEx ${b.totalStructuralWeekly}`);
});

test("OpEx category rows reconcile to $0 Weekly OpEx when sandbox noOpex is enabled", () => {
  for (const withFinance of [false, true]) {
    let s = fresh({ mode: "Sandbox", noOpex: true }, 3030);
    if (withFinance) s = hireFinance(s);
    assert.equal(s.rules.noOpex, true);
    const b = computeOpexBreakdown(s);
    assert.equal(b.totalStructuralWeekly, 0);
    const rows = categoryRows(s);
    const total = rows.reduce((a, r) => a + r.amount, 0);
    assert.ok(Math.abs(total - b.totalStructuralWeekly) < 0.01, `noOpex rows ${total} (finance=${withFinance})`);
  }
});

test("Burn and runway ignore financing and investing inflows but count operating revenue", () => {
  const base = fresh();
  const w = base.week || 0;
  const opex = computeOpexBreakdown(base).totalStructuralWeekly;
  assert.ok(opex > 0);

  // Starting capital is a financing inflow recorded at week 0.
  assert.ok(base.ledger.some((x) => x[1] === "Capital" && x[2] > 0));
  const financed = structuredClone(base);
  financed.ledger.push(
    [w, "Loan", 40000, 0],
    [w, "Credit draw", 20000, 0],
    [w, "Corporate Card draw", 5000, 0],
    [w, "Funding Round · Seed", 30000, 0],
    [w, "Equity Round · Series A", 30000, 0],
    [w, "IPO Proceeds (RECN)", 90000, 0],
    [w, "Sandbox capital", 10000, 0],
    [w, "Subsidiary Divestiture · Label", 25000, 0],
    [w, "Real estate · Sale of Lot", 15000, 0],
  );
  const burnFin = computeBurnAndRunway(financed);
  assert.equal(burnFin.avgWeeklyInflow, 0, "financing/investing inflows are not operating inflow");
  assert.equal(burnFin.netWeeklyBurn, opex);
  assert.equal(burnFin.runwayWeeks, Math.floor(financed.cash / opex));
  assert.ok(Number.isFinite(burnFin.runwayWeeks));

  const operating = structuredClone(financed);
  operating.ledger.push([w, "Theatrical rentals", 8, 0], [w, "Subscriptions", 4, 0]);
  const burnOp = computeBurnAndRunway(operating);
  assert.equal(burnOp.avgWeeklyInflow, 3, "operating revenue of 12 over 4 weeks averages 3/wk");
  assert.equal(burnOp.netWeeklyBurn, Math.max(0, opex - 3));

  const covered = structuredClone(financed);
  covered.ledger.push([w, "Theatrical rentals", opex * 4 + 40, 0]);
  const burnCovered = computeBurnAndRunway(covered);
  assert.equal(burnCovered.netWeeklyBurn, 0, "real operating revenue can make the studio self-sustaining");
  assert.equal(burnCovered.runwayWeeks, Infinity);
});
