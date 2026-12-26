import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { computeCareerStats } from "../work/studio-empire/career.js";
import { personalMoney, personalKpiMoney } from "../work/studio-empire/personal-wealth.js";
import { personalCareerPanel } from "../work/studio-empire/phase4a-ui.js";
import { personalLifestylePanel } from "../work/studio-empire/personal-wealth-ui.js";
import { personalLifeJournalPanel } from "../work/studio-empire/personal-life-ui.js";
import { money, exact } from "../work/studio-empire/currency.js";

const strip = (html) => String(html).replace(/<[^>]*>/g, "");

test("personal KPI money compacts $1M+ balances without a unit mismatch", () => {
  // Internal unit is $K: 10,549,596.3 = $10,549,596,300.
  assert.equal(personalMoney(10549596.3), "$10,549,596,300");
  assert.equal(strip(personalKpiMoney(10549596.3)), "$10.55B");
  assert.equal(strip(personalKpiMoney(10549596.3)), money(10549596.3));
  assert.match(personalKpiMoney(10549596.3), /title="\$10,549,596,300"/);
  assert.equal(strip(personalKpiMoney(1178000)), "$1.178B");
  assert.equal(strip(personalKpiMoney(2500)), "$2.5M");
  assert.equal(strip(personalKpiMoney(1000)), "$1M");
  assert.equal(strip(personalKpiMoney(-10549596.3)), "-$10.55B");
  // Below $1M stays exact, including cents.
  assert.equal(personalKpiMoney(999.999), "$999,999");
  assert.equal(personalKpiMoney(12.3456), "$12,345.60");
  assert.equal(personalKpiMoney(0.1875), "$187.50");
  assert.equal(personalKpiMoney(0), "$0");
  assert.equal(exact(10549596.3), "$10,549,596,300");
});

function fresh(personal) {
  const s = create(
    { studio: "Atlas", producer: "Jo", year: 2026, level: 1, cash: 100000, mode: "Sandbox", noIncident: true, rivals: 0, accept: true },
    7,
  );
  s.career.personalWealth = personal;
  return s;
}

const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const helpers = {
  esc,
  money,
  exact,
  date: () => "",
  panel: (title, body) => `<section><h3>${title}</h3>${body}</section>`,
  stats: (items) => '<div class="stats">' + items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") + "</div>",
  table: () => "",
  btn: () => "",
  select: () => "",
};

function kpi(html, label) {
  const re = new RegExp("<small>" + label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "</small><b>(.*?)</b>");
  const m = html.match(re);
  assert.ok(m, "missing KPI " + label);
  return m[1];
}

test("Personal Career KPI cards render multi-billion personal wealth compactly", () => {
  const s = fresh(10549596.3);
  const stats = computeCareerStats(s);
  assert.equal(personalMoney(stats.personalCash), "$10,549,596,300");

  const overview = personalCareerPanel(s, { careerSubTab: "overview" }, helpers);
  assert.equal(strip(kpi(overview, "Personal Cash \(Liquid\)")), "$10.55B");
  assert.equal(strip(kpi(overview, "Est. Personal Net Worth")), strip(personalKpiMoney(stats.estimatedNetWorth)));
  assert.doesNotMatch(strip(kpi(overview, "Est. Personal Net Worth")), /\d,\d{3},\d{3}/);

  const wealth = personalCareerPanel(s, { careerSubTab: "wealth" }, helpers);
  assert.equal(strip(kpi(wealth, "Personal Cash \(Liquid\)")), "$10.55B");
  assert.doesNotMatch(strip(kpi(wealth, "Estimated Personal Net Worth")), /\d,\d{3},\d{3}/);

  const lifestyle = personalLifestylePanel(s, helpers);
  assert.equal(strip(kpi(lifestyle, "Personal Cash \(Liquid\)")), "$10.55B");
  assert.doesNotMatch(strip(kpi(lifestyle, "Personal Net Worth")), /\d,\d{3},\d{3}/);

  const life = personalLifeJournalPanel(s, helpers);
  assert.equal(strip(kpi(life, "Personal Cash \(Liquid\)")), "$10.55B");
});
