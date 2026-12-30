import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { computeCareerStats, initCareer, recordPersonalEarning } from "../work/studio-empire/career.js";
import { compensationSummary } from "../work/studio-empire/president-comp.js";
import { personalCareerPanel } from "../work/studio-empire/phase4a-ui.js";
import { queryPersonalLedger, defaultPersonalLedgerView } from "../work/studio-empire/personal-ledger-ui.js";
import { convertPersonalCreditDollarPayload, kToWholeDollars } from "../work/studio-empire/personal-credit-ui.js";
import { money } from "../work/studio-empire/currency.js";
import { previewFounderSale } from "../work/studio-empire/ownership.js";

const helpers = {
  esc: (x) => String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]),
  money,
  exact: money,
  date: () => "",
  panel: (title, body) => `<section><h3>${title}</h3>${body}</section>`,
  stats: (items) => '<div class="stats">' + items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") + "</div>",
  table: (cols, rows) =>
    "<table><thead><tr>" +
    cols.split("|").map((c) => "<th>" + c + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</tbody></table>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
};

function publicStudio(seed = 77001) {
  let s = create(
    { studio: "Northline Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    seed,
  );
  s.cash = 6_400_000;
  s = command(s, "launchIPO", { ticker: "NLX", floatPct: 15 });
  return s;
}

function wealthHtml(s, extra = {}) {
  return personalCareerPanel(s, { careerSubTab: "wealth", ...extra }, helpers);
}

test("founder share sales increase cash without counting as producer compensation", () => {
  let s = publicStudio(77011);
  const cashBefore = s.career.personalWealth || 0;
  const producingBefore = compensationSummary(s).lifetime.producing;
  const producerEarnBefore = computeCareerStats(s).byRole.Producer.earnings;
  const preview = previewFounderSale(s, { pct: 5 });
  s = command(s, "executeFounderSale", { pct: 5 });
  const cashAfter = s.career.personalWealth || 0;
  assert.ok(cashAfter > cashBefore);
  assert.equal(Math.round(cashAfter - cashBefore), Math.round(preview.proceeds));

  const sale = s.career.earningsLog.find((e) => e.source === "Founder secondary share sale");
  assert.ok(sale);
  assert.equal(sale.bucket, "shareSale");
  assert.equal(sale.role, "Shareholder");

  const cs = compensationSummary(s);
  assert.equal(cs.lifetime.producing, producingBefore);
  assert.equal(cs.lifetime.shareSale, sale.amount);
  assert.equal(
    cs.lifetime.totalCompensation,
    cs.lifetime.execSalary + cs.lifetime.execBonus + cs.lifetime.writing + cs.lifetime.directing + cs.lifetime.acting + cs.lifetime.producing + cs.lifetime.showrunning + cs.lifetime.backend,
  );
  assert.equal(cs.lifetime.totalCashReceived, cs.lifetime.totalCompensation + cs.lifetime.dividend + cs.lifetime.shareSale);
  assert.equal(computeCareerStats(s).byRole.Producer.earnings, producerEarnBefore);
  assert.ok(!cs.rows.some((r) => r.bucket === "producing" && /share sale/i.test(r.source)));

  const summary = wealthHtml(s, { wealthSubTab: "summary" });
  assert.match(summary, /Realized Share-Sale Proceeds/);
  assert.match(summary, /Share-sale proceeds/);
  const compensation = wealthHtml(s, { wealthSubTab: "compensation" });
  assert.match(compensation, />Sales</);
  assert.doesNotMatch(compensation, /Founder secondary share sale/);
});

test("legacy founder share-sale earnings migrate without changing personal cash", () => {
  const s = publicStudio(77012);
  const c = initCareer(s);
  c.personalWealth = 412345;
  c.earningsLog.push({
    week: 8,
    role: "Producer",
    amount: 377700,
    source: "Founder secondary share sale",
  });
  recordPersonalEarning(s, { amount: 1200, role: "Producer", source: "Night Harbor · Producer fee", filmId: 1 });
  const cash = c.personalWealth;
  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(loaded.career.personalWealth, cash);
  const migrated = loaded.career.earningsLog.find((e) => e.source === "Founder secondary share sale");
  assert.equal(migrated.bucket, "shareSale");
  assert.equal(migrated.role, "Shareholder");
  const cs = compensationSummary(loaded);
  assert.equal(cs.lifetime.shareSale, 377700);
  assert.equal(cs.lifetime.producing, 1200);
  assert.equal(cs.lifetime.totalCompensation, 1200 + cs.lifetime.execSalary + cs.lifetime.execBonus);
  assert.equal(computeCareerStats(loaded).byRole.Producer.earnings, 1200);
});

test("personal ledger filters, sorts, searches, and paginates recorded cash", () => {
  let s = create(
    { studio: "Ledger House", producer: "Austin", year: 2026, level: 1, cash: 400000, mode: "Sandbox", noIncident: true, rivals: 0, accept: true },
    44,
  );
  s.career.personalWealth = 80;
  s = command(s, "drawPersonalLine", { amount: 10 });
  s = command(s, "contributeFounderCapital", { amount: 4 });
  const c = initCareer(s);
  c.earningsLog.push(
    { week: 2, role: "Director", amount: 50, source: "Harbor Lights · Director fee", bucket: "directing", projectTitle: "Harbor Lights" },
    { week: 6, role: "Shareholder", amount: 90, source: "Founder secondary share sale", bucket: "shareSale" },
  );
  c.personalSpendLog = [
    { week: 3, kind: "purchase", label: "Bought a used daily driver", amount: -8, balanceAfter: 70 },
  ];

  const all = queryPersonalLedger(s, defaultPersonalLedgerView());
  assert.ok(all.ledgerCount >= 4);
  assert.ok(all.matched.some((r) => r.category === "Share sales"));
  assert.ok(all.matched.some((r) => r.category === "Credit"));
  assert.ok(all.matched.some((r) => r.category === "Studio funding"));
  assert.ok(all.matched.some((r) => r.category === "Lifestyle"));

  const sales = queryPersonalLedger(s, { ...defaultPersonalLedgerView(), category: "Share sales" });
  assert.equal(sales.matched.length, 1);
  assert.equal(sales.matched[0].amount, 90);

  const search = queryPersonalLedger(s, { ...defaultPersonalLedgerView(), query: "daily driver" });
  assert.equal(search.matched.length, 1);
  assert.match(search.matched[0].description, /daily driver/);

  const year = queryPersonalLedger(s, { ...defaultPersonalLedgerView(), year: "2026" });
  assert.ok(year.matched.length >= 1);
  assert.ok(year.matched.every((r) => r.year === 2026));

  const byAmount = queryPersonalLedger(s, { ...defaultPersonalLedgerView(), sort: "amount", dir: "desc" });
  for (let i = 1; i < byAmount.matched.length; i++) {
    assert.ok(byAmount.matched[i - 1].amount >= byAmount.matched[i].amount);
  }

  for (let i = 0; i < 30; i++) {
    c.earningsLog.push({ week: 10 + i, role: "Writer", amount: 3, source: "Filler " + i, bucket: "writing" });
  }
  const page1 = queryPersonalLedger(s, { ...defaultPersonalLedgerView(), page: 1 });
  const page2 = queryPersonalLedger(s, { ...defaultPersonalLedgerView(), page: 2 });
  assert.equal(page1.pageRows.length, 25);
  assert.ok(page2.pageRows.length >= 1);
  assert.notEqual(page1.pageRows[0].description, page2.pageRows[0].description);

  const html = wealthHtml(s, {
    wealthSubTab: "ledger",
    personalLedgerCategory: "Share sales",
    personalLedgerQuery: "share",
  });
  assert.match(html, /Personal Ledger/);
  assert.match(html, /data-personal-ledger-toolbar/);
  assert.match(html, /Share sales/);
  assert.doesNotMatch(html, /Itemized compensation history/);
});

test("wealth and compensation renders one sub-tab at a time and keeps the choice", () => {
  const s = create(
    { studio: "Tab House", producer: "Austin", year: 2026, level: 1, cash: 200000, mode: "Sandbox", noIncident: true, rivals: 0, accept: true },
    19,
  );
  const summary = wealthHtml(s, { wealthSubTab: "summary" });
  assert.match(summary, /wealth-sub-tabs/);
  assert.match(summary, /Personal Balance Sheet/);
  assert.match(summary, /Ownership &amp; Personal Wealth/);
  assert.doesNotMatch(summary, /Available credit/);
  assert.doesNotMatch(summary, /data-personal-ledger-toolbar/);
  assert.doesNotMatch(summary, /Year by Year/);
  assert.doesNotMatch(summary, /<h3>Compensation<\/h3>/);

  const compensation = wealthHtml(s, { wealthSubTab: "compensation" });
  assert.match(compensation, /Earned Compensation/);
  assert.match(compensation, /Year by Year/);
  assert.doesNotMatch(compensation, /Personal Balance Sheet/);
  assert.doesNotMatch(compensation, /Credited Films/);

  const credit = wealthHtml(s, { wealthSubTab: "credit", creditSubTab: "overview" });
  assert.match(credit, /credit-sub-tabs/);
  assert.match(credit, /pc-score/);
  assert.doesNotMatch(credit, /Starter \/ Bridge Loan/);

  const borrow = wealthHtml(s, { wealthSubTab: "credit", creditSubTab: "borrow" });
  assert.match(borrow, /Starter \/ Bridge Loan/);
  assert.match(borrow, /data-pc-dollars="1"/);
  assert.doesNotMatch(borrow, /Amount \(\$K\)/);
  assert.doesNotMatch(borrow, /step="0\.1"/);

  const credited = wealthHtml(s, { wealthSubTab: "credited" });
  assert.match(credited, /Credited Films &amp; Series/);
  assert.doesNotMatch(credited, /Itemized compensation history/);

  const persisted = wealthHtml(s, { wealthSubTab: "ledger" });
  assert.match(persisted, /aria-selected="true"[^>]*data-id="ledger"|data-id="ledger"[^>]*aria-selected="true"/);
  assert.match(persisted, /Personal Ledger/);
});

test("personal credit dollar inputs convert to engine thousands", () => {
  assert.equal(kToWholeDollars(4.0779), 4078);
  assert.equal(kToWholeDollars(0.41018), 410);
  const converted = convertPersonalCreditDollarPayload("repayPersonalCard", { amount: "4078" });
  assert.equal(converted.amount, 4.078);
  const untouched = convertPersonalCreditDollarPayload("advance", { amount: "4" });
  assert.equal(untouched.amount, "4");
});
