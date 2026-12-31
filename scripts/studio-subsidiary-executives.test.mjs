import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  initExecSuite,
  execSuiteWeeklyBaseSalary,
  execSuiteLeadershipPayroll,
  subsidiarySeatRole,
  PORTFOLIO_PRESIDENT_ROLE,
  SUBSIDIARY_PRESIDENT_ROLE,
  EXEC_ROLE_IDS,
} from "../work/studio-empire/executives-p4c.js";
import { studioExecutive } from "../work/studio-empire/history.js";
import { computeOpexBreakdown } from "../work/studio-empire/opex.js";
import { cSuiteExecutivesPanel, subsidiaryLeadershipPanel } from "../work/studio-empire/phase4c-ui.js";
import { buildExecutiveOrgChart } from "../work/studio-empire/management.js";
import { office } from "../work/studio-empire/empire-ui.js";
import { money } from "../work/studio-empire/currency.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) => "<table data-cols=\"" + h + "\">" + rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</table>",
  btn: (label, action, id = "") => "<button data-action=\"" + action + "\" data-id=\"" + id + "\">" + label + "</button>",
  form: (_a, b, l) => "<form>" + b + l + "</form>",
  field: (l) => "<label>" + l + "</label>",
  select: (l) => "<label>" + l + "</label>",
  esc: (x) => String(x ?? ""),
  money,
  go: () => "",
  filmLink: () => "",
};

function leadershipHtml(s, department = "Finance", executivesSubTab = "org") {
  return office(s, { ...helpers, filters: { department, executivesSubTab } }).views[2]();
}

function leadershipChart(html) {
  const start = html.indexOf("<h3>Leadership team</h3>");
  assert.ok(start >= 0, "Leadership team panel is rendered");
  const end = html.indexOf("</section>", start);
  assert.ok(end > start, "Leadership team panel is closed");
  return html.slice(start, end);
}

const fresh = () =>
  create(
    {
      studio: "Portfolio Pictures",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: 1000000,
      mode: "Sandbox",
      unlimited: true,
      accept: true,
      rivals: 20,
    },
    4242,
  );

const idxOf = (s, label) => s.companies.findIndex((c) => c.label === label);
const activeSubs = (s) => (s.corporate?.subsidiaries || []).filter((x) => x && x.active !== false);
const seatFor = (s, sub) => s.execSuite.subsidiarySeats[String(sub.id)];

function hireInto(s, roleId, poolRole = roleId) {
  initExecSuite(s);
  const cand = s.execSuite.candidates.find((c) => c.role === poolRole);
  assert.ok(cand, "candidate for " + poolRole);
  return command(s, "hireExecutive", { candidateId: cand.id, role: roleId, signingBonus: 0 });
}

test("acquiring a rival studio retains the incumbent subsidiary president and allows replacement", () => {
  let s = fresh();
  const idx = idxOf(s, "Lionsgate");
  const incumbent = studioExecutive(s, s.companies[idx]);
  assert.ok(incumbent?.name, "rival studio has an incumbent executive");
  s = command(s, "acquireRivalStudio", { companyIndex: idx });
  initExecSuite(s);
  const sub = activeSubs(s)[0];
  const seat = seatFor(s, sub);
  assert.ok(seat, "acquired studio receives a subsidiary executive seat");
  assert.equal(seat.name, incumbent.name);
  assert.equal(seat.retained, true);
  assert.equal(seat.payroll, "opex");
  assert.ok(seat.baseSalary > 0);

  const salary = seat.baseSalary;
  const skill = seat.skill;
  s = command(s, "terminateExecutive", { role: subsidiarySeatRole(sub.id) });
  assert.equal(seatFor(s, sub), null);
  s = hireInto(s, subsidiarySeatRole(sub.id), SUBSIDIARY_PRESIDENT_ROLE);
  const replacement = seatFor(s, sub);
  assert.ok(replacement);
  assert.notEqual(replacement.name, incumbent.name);
  assert.equal(replacement.retained, undefined);
  assert.ok(replacement.baseSalary > 0);
  assert.notEqual(replacement.skill, undefined);
  void salary;
  void skill;
});

test("founding a new subsidiary creates a vacant executive seat that can be hired", () => {
  let s = fresh();
  s = command(s, "createSubsidiary", { name: "Northlight Label", kind: "Specialty Label" });
  initExecSuite(s);
  const sub = activeSubs(s)[0];
  assert.equal(seatFor(s, sub), null, "founded subsidiary seat starts vacant");
  const html = subsidiaryLeadershipPanel(s, helpers);
  assert.match(html, /President, Northlight Label/);
  assert.match(html, /Vacant/);
  s = hireInto(s, subsidiarySeatRole(sub.id), SUBSIDIARY_PRESIDENT_ROLE);
  assert.ok(seatFor(s, sub)?.name);
  assert.equal(seatFor(s, sub).payroll, "opex");
});

test("1-4 subsidiary presidents render as clickable seats inside the Leadership team org chart", () => {
  let s = fresh();
  s = command(s, "createSubsidiary", { name: "Sample Sub", kind: "Imprint" });
  initExecSuite(s);
  const sub = activeSubs(s)[0];
  const roleId = subsidiarySeatRole(sub.id);
  let html = leadershipHtml(s);
  const chart = leadershipChart(html);
  assert.match(chart, /President, Sample Sub/);
  assert.match(chart, /data-org-seat="subsidiary"/);
  assert.match(chart, new RegExp('data-id="' + roleId + '"'));
  assert.doesNotMatch(html, /<h3>Subsidiary Leadership<\/h3>/);
  html = leadershipHtml(s, roleId, "org");
  assert.match(html, /President, Sample Sub · Imprint/);
  assert.match(html, new RegExp('data-action="appointPlayerExecutive" data-role="' + roleId + '"'));
  assert.match(html, new RegExp('data-action="hireExecutive"[^>]*data-role="' + roleId + '"'));
  s = command(s, "appointPlayerExecutive", { role: roleId });
  html = leadershipHtml(s, roleId, "org");
  assert.match(html, /Austin Buhl/);
  assert.match(html, /Vacate \/ Terminate/);
});

test("org chart shows individual subsidiary seats for 1-4 subsidiaries and adds President, Portfolio Companies at 5+", () => {
  let s = fresh();
  const names = ["Alpha Label", "Bravo Label", "Charlie Label", "Delta Label", "Echo Label"];
  for (let i = 0; i < 4; i++) {
    s = command(s, "createSubsidiary", { name: names[i], kind: "Imprint" });
    s = hireInto(s, subsidiarySeatRole(activeSubs(s)[i].id), SUBSIDIARY_PRESIDENT_ROLE);
  }
  initExecSuite(s);
  assert.equal(activeSubs(s).length, 4);
  assert.equal(s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE], undefined);
  let html = cSuiteExecutivesPanel(s, helpers);
  assert.match(html, /<h3>Subsidiary Leadership<\/h3>/);
  assert.doesNotMatch(html, /<h3>President, Portfolio Companies<\/h3>/);
  for (const name of names.slice(0, 4)) assert.match(html, new RegExp("President, " + name));
  const before = activeSubs(s).map((sub) => ({
    id: sub.id,
    name: seatFor(s, sub).name,
    salary: seatFor(s, sub).baseSalary,
    skill: seatFor(s, sub).skill,
    experience: seatFor(s, sub).experience,
  }));

  s = command(s, "createSubsidiary", { name: names[4], kind: "Imprint" });
  initExecSuite(s);
  assert.equal(activeSubs(s).length, 5);
  assert.equal(s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE], null);
  html = cSuiteExecutivesPanel(s, helpers);
  assert.match(html, /<h3>President, Portfolio Companies<\/h3>/);
  assert.match(html, /Subsidiary Leadership \(5\)/);
  assert.match(html, /<details class="subsidiary-leadership"( open)?>/);
  for (const row of before) {
    const seat = s.execSuite.subsidiarySeats[String(row.id)];
    assert.equal(seat.name, row.name);
    assert.equal(seat.baseSalary, row.salary);
    assert.equal(seat.skill, row.skill);
    assert.equal(seat.experience, row.experience);
    assert.match(html, new RegExp(row.name));
    assert.match(html, /Vacate \/ Terminate/);
  }
  const org = buildExecutiveOrgChart(s);
  assert.equal(org.reportingMode, "portfolio");
  assert.equal(org.studioPresidents.length, 5);
  assert.equal(org.portfolioPresident.role, PORTFOLIO_PRESIDENT_ROLE);
  const visual = leadershipHtml(s);
  const chart = leadershipChart(visual);
  assert.match(chart, /President, Portfolio Companies/);
  assert.match(chart, /data-org-seat="portfolio"/);
  assert.doesNotMatch(chart, /President, Alpha Label/);
  const subTab = leadershipHtml(s, "Finance", "subsidiary");
  assert.match(subTab, /<details class="subsidiary-leadership"( open)?>/);
  assert.match(subTab, /Subsidiary Leadership \(5\)/);
  for (const name of names) assert.match(subTab, new RegExp("President, " + name));
  const selected = leadershipHtml(s, PORTFOLIO_PRESIDENT_ROLE);
  assert.match(selected, /President, Portfolio Companies · Portfolio/);
  assert.match(selected, /data-action="appointPlayerExecutive" data-role="President, Portfolio Companies"/);

  s = hireInto(s, PORTFOLIO_PRESIDENT_ROLE);
  assert.ok(s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE]?.name);

  const drop = activeSubs(s)[4];
  s = command(s, "divestSubsidiary", { subsidiaryId: drop.id });
  initExecSuite(s);
  assert.equal(activeSubs(s).length, 4);
  assert.equal(s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE], undefined);
  assert.equal(s.execSuite.subsidiarySeats[String(drop.id)], undefined);
  html = cSuiteExecutivesPanel(s, helpers);
  assert.doesNotMatch(html, /<h3>President, Portfolio Companies<\/h3>/);
  for (const row of before) {
    assert.equal(s.execSuite.subsidiarySeats[String(row.id)].name, row.name);
    assert.equal(s.execSuite.subsidiarySeats[String(row.id)].baseSalary, row.salary);
  }
});

test("subsidiary executive payroll is charged once through OpEx", () => {
  let s = fresh();
  const baseline = execSuiteWeeklyBaseSalary(s);
  s = command(s, "acquireRivalStudio", { companyIndex: idxOf(s, "Neon") });
  initExecSuite(s);
  const sub = activeSubs(s)[0];
  const weekly = Math.max(1, Math.round(seatFor(s, sub).baseSalary / 52));
  assert.equal(execSuiteWeeklyBaseSalary(s), baseline + weekly);
  const breakdown = computeOpexBreakdown(s);
  assert.equal(breakdown.categories.execSuite, execSuiteWeeklyBaseSalary(s));

  const names = ["One", "Two", "Three", "Four"];
  for (const name of names) {
    s = command(s, "createSubsidiary", { name: name + " Label", kind: "Imprint" });
    s = hireInto(s, subsidiarySeatRole(activeSubs(s).at(-1).id), SUBSIDIARY_PRESIDENT_ROLE);
  }
  s = hireInto(s, PORTFOLIO_PRESIDENT_ROLE);
  const expected =
    baseline +
    weekly +
    names.reduce((n, _name, i) => n + Math.max(1, Math.round(seatFor(s, activeSubs(s)[i + 1]).baseSalary / 52)), 0) +
    Math.max(1, Math.round(s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE].baseSalary / 52));
  assert.equal(execSuiteWeeklyBaseSalary(s), expected);
  assert.equal(computeOpexBreakdown(s).categories.execSuite, expected);

  const ledgerStart = s.ledger.length;
  s = command(s, "advance", { weeks: 2 });
  const charged = s.ledger.slice(ledgerStart).filter((r) => r[1] === "Executive · C-Suite Base Salaries").reduce((n, r) => n - r[2], 0);
  assert.equal(charged, expected * 2);
});

test("save/load migration backfills subsidiary seats without resetting existing executives", () => {
  let s = fresh();
  s = command(s, "hireExecutive", {
    candidateId: initExecSuite(s).candidates.find((c) => c.role === "CFO").id,
    role: "CFO",
    signingBonus: 0,
  });
  const cfoName = s.execSuite.seats.CFO.name;
  const cfoSalary = s.execSuite.seats.CFO.baseSalary;
  s = command(s, "acquireRivalStudio", { companyIndex: idxOf(s, "A24") });
  s = command(s, "createSubsidiary", { name: "Founded Division", kind: "Animation Division" });
  const acquired = activeSubs(s).find((x) => x.kind === "Rival Studio");
  const founded = activeSubs(s).find((x) => x.name === "Founded Division");
  const incumbent = seatFor(s, acquired).name;

  const raw = JSON.parse(JSON.stringify(s));
  delete raw.execSuite.subsidiarySeats;
  delete raw.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE];
  const loaded = migrate(raw);
  initExecSuite(loaded);
  assert.equal(loaded.execSuite.seats.CFO.name, cfoName);
  assert.equal(loaded.execSuite.seats.CFO.baseSalary, cfoSalary);
  assert.equal(loaded.execSuite.subsidiarySeats[String(acquired.id)].name, incumbent);
  assert.equal(loaded.execSuite.subsidiarySeats[String(founded.id)], null);
});

test("portfolio mode lets the player inspect a specific subsidiary and hire a chosen candidate into that seat", () => {
  let s = fresh();
  const names = ["Sky Ranch Facilities", "Novux Pictures", "Harbor Label", "Northline", "Eastmark", "Westfield", "Central Division"];
  for (const name of names) s = command(s, "createSubsidiary", { name, kind: "Imprint" });
  initExecSuite(s);
  assert.equal(activeSubs(s).length, 7);
  const rows = activeSubs(s).map((sub) => ({
    id: sub.id,
    name: sub.name,
    roleId: subsidiarySeatRole(sub.id),
  }));
  const target = rows.find((row) => row.name === "Novux Pictures");
  const other = rows.find((row) => row.name === "Sky Ranch Facilities");
  assert.ok(target && other);

  const pool = s.execSuite.candidates.filter((c) => c.role === SUBSIDIARY_PRESIDENT_ROLE);
  assert.ok(pool.length >= 2, "subsidiary president pool includes multiple candidates");
  const ranked = [...pool].sort((a, b) => b.skill - a.skill);
  const firstCand = ranked[0];
  const chosen = ranked[1];
  assert.notEqual(chosen.id, firstCand.id);

  let html = leadershipHtml(s, "Finance", "subsidiary");
  const chart = leadershipChart(leadershipHtml(s));
  assert.doesNotMatch(chart, /President, Novux Pictures/);
  assert.match(html, new RegExp('data-action="department" data-id="' + target.roleId + '"'));
  assert.match(html, /Select Candidate/);
  assert.match(html, /Appoint Self/);

  html = leadershipHtml(s, target.roleId, "subsidiary");
  assert.match(html, /<details class="subsidiary-leadership" open>/);
  assert.match(html, /subsidiary-seat-selected/);
  assert.match(html, /President, Novux Pictures · Imprint/);
  assert.match(html, /Leads Novux Pictures and reports to the President, Portfolio Companies/);
  assert.match(html, /Refresh Subsidiary President|Refresh President, Novux Pictures/);
  const hireButtons = [...html.matchAll(/data-action="hireExecutive" data-candidate-id="(\d+)" data-role="([^"]+)"/g)];
  const targetHires = hireButtons.filter((m) => m[2] === target.roleId);
  assert.ok(targetHires.length >= 2, "inspector lists multiple hireable Subsidiary President candidates");
  assert.ok(targetHires.some((m) => Number(m[1]) === chosen.id), "non-first candidate is selectable for the chosen subsidiary");
  assert.ok(targetHires.every((m) => m[2] === target.roleId));
  assert.match(html, new RegExp(chosen.name));
  assert.match(html, /Hire at Ask/);
  assert.match(html, /yrs exp/);
  assert.match(html, /equity/);

  const csuite = cSuiteExecutivesPanel(s, helpers);
  assert.match(csuite, /subsidiary-hire-form/);
  assert.match(csuite, new RegExp('value="' + target.roleId + '"'));
  assert.match(csuite, new RegExp('value="' + other.roleId + '"'));
  assert.doesNotMatch(
    csuite,
    new RegExp('data-action="hireExecutive" data-candidate-id="' + firstCand.id + '" data-role="' + rows[0].roleId + '"'),
  );

  s = command(s, "hireExecutive", { candidateId: chosen.id, role: target.roleId, signingBonus: 0 });
  assert.equal(seatFor(s, { id: target.id }).name, chosen.name);
  assert.equal(seatFor(s, { id: target.id }).role, target.roleId);
  assert.equal(seatFor(s, { id: other.id }), null, "hiring one subsidiary does not fill a different vacant seat");
  assert.equal(s.execSuite.candidates.some((c) => c.id === chosen.id), false);

  html = leadershipHtml(s, target.roleId, "subsidiary");
  assert.match(html, new RegExp(chosen.name));
  assert.match(html, /Vacate \/ Terminate/);
  html = leadershipHtml(s, other.roleId, "subsidiary");
  assert.match(html, /President, Sky Ranch Facilities · Imprint/);
  assert.match(html, /currently vacant/);
});

function paidSeatAnnual(seat) {
  if (!seat || seat.status !== "Active" || seat.deferredComp) return 0;
  return seat.baseSalary || 0;
}

function paidSeatWeekly(seat) {
  const annual = paidSeatAnnual(seat);
  return annual > 0 ? Math.max(1, Math.round(annual / 52)) : 0;
}

test("Executives header payroll includes portfolio and subsidiary president salaries", () => {
  let s = fresh();
  s = command(s, "setPresidentSalary", { baseSalary: 5000 });
  s = command(s, "hireExecutive", {
    candidateId: initExecSuite(s).candidates.find((c) => c.role === "CFO").id,
    role: "CFO",
    signingBonus: 0,
  });
  const names = ["North Label", "South Label", "East Label", "West Label", "Central Label", "Harbor Label"];
  for (const name of names) s = command(s, "createSubsidiary", { name, kind: "Imprint" });
  initExecSuite(s);
  for (const sub of activeSubs(s)) {
    s = hireInto(s, subsidiarySeatRole(sub.id), SUBSIDIARY_PRESIDENT_ROLE);
  }
  s = hireInto(s, PORTFOLIO_PRESIDENT_ROLE);

  const seats = [
    ...EXEC_ROLE_IDS.map((id) => s.execSuite.seats[id]),
    s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE],
    ...activeSubs(s).map((sub) => seatFor(s, sub)),
  ];
  const expectedAnnual = seats.reduce((n, seat) => n + paidSeatAnnual(seat), 0);
  const expectedWeekly = seats.reduce((n, seat) => n + paidSeatWeekly(seat), 0);
  const omittedAnnual = EXEC_ROLE_IDS.reduce((n, id) => n + paidSeatAnnual(s.execSuite.seats[id]), 0);
  const subsidiaryAnnual =
    paidSeatAnnual(s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE]) +
    activeSubs(s).reduce((n, sub) => n + paidSeatAnnual(seatFor(s, sub)), 0);

  assert.equal(s.execSuite.seats.President.baseSalary, 5000);
  assert.ok(subsidiaryAnnual > 0, "portfolio and subsidiary presidents have salaries");
  assert.equal(expectedAnnual, omittedAnnual + subsidiaryAnnual);
  assert.ok(expectedAnnual > omittedAnnual, "header total must grow once subsidiary leadership is counted");

  const payroll = execSuiteLeadershipPayroll(s);
  assert.equal(payroll.annual, expectedAnnual);
  assert.equal(payroll.weekly, expectedWeekly);

  const html = leadershipHtml(s);
  const filled = EXEC_ROLE_IDS.filter((id) => s.execSuite.seats[id]).length;
  assert.match(html, new RegExp("Filled Seats</small><b>" + filled + " / " + EXEC_ROLE_IDS.length + "</b>"));
  assert.match(html, new RegExp("Annual Payroll</small><b>" + money(expectedAnnual).replace("$", "\\$") + "</b>"));
  assert.match(html, new RegExp("Weekly Payroll</small><b>" + money(expectedWeekly).replace("$", "\\$") + "</b>"));
  assert.doesNotMatch(html, new RegExp("Annual Payroll</small><b>" + money(omittedAnnual).replace("$", "\\$") + "</b>"));

  const chargedWeekly = execSuiteWeeklyBaseSalary(s);
  const opexWeekly = seats
    .filter((seat) => seat && seat.payroll !== "empire")
    .reduce((n, seat) => n + paidSeatWeekly(seat), 0);
  assert.equal(chargedWeekly, opexWeekly, "weekly OpEx charge stays the existing paid-seat total");
  assert.equal(computeOpexBreakdown(s).categories.execSuite, chargedWeekly);
});
