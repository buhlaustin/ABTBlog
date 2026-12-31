import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  initExecSuite,
  subsidiarySeatRole,
  PORTFOLIO_PRESIDENT_ROLE,
  SUBSIDIARY_PRESIDENT_ROLE,
} from "../work/studio-empire/executives-p4c.js";
import {
  EXECUTIVES_SUB_TABS,
  resolveExecutivesSubTab,
  office,
} from "../work/studio-empire/empire-ui.js";
import { money } from "../work/studio-empire/currency.js";
import { capTable } from "../work/studio-empire/ownership.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) =>
    '<div class="stats">' +
    rows.map(([k, v]) => "<div><small>" + k + "</small><b>" + v + "</b></div>").join("") +
    "</div>",
  table: (h, rows) =>
    rows.length
      ? '<div class="scroll"><table data-cols="' +
        h +
        '"><thead><tr>' +
        h
          .split("|")
          .map((c) => "<th>" + c + "</th>")
          .join("") +
        "</tr></thead><tbody>" +
        rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
        "</tbody></table></div>"
      : "<p>No entries yet.</p>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' +
    cls +
    '" data-action="' +
    action +
    '" data-id="' +
    id +
    '">' +
    label +
    "</button>",
  form: (a, b, l, id = "") =>
    '<form data-action="' + a + '" data-id="' + id + '">' + b + "<button class=\"gold\">" + l + "</button></form>",
  field: (l, k, v = "") => '<label>' + l + '<input name="' + k + '" value="' + v + '"></label>',
  select: (l, k, opts, v) =>
    "<label>" +
    l +
    '<select name="' +
    k +
    '">' +
    (opts || [])
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return (
          '<option value="' +
          id +
          '"' +
          (String(id) === String(v) ? " selected" : "") +
          ">" +
          t +
          "</option>"
        );
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money,
  go: () => "",
  filmLink: () => "",
};

function sandbox(seed = 4242, mode = "Sandbox") {
  return create(
    {
      studio: "Subtab Pictures",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: 1000000,
      mode,
      unlimited: true,
      accept: true,
      rivals: 12,
    },
    seed,
  );
}

function executivesHtml(s, filters = {}) {
  return office(s, { ...helpers, filters }).views[2]();
}

function hireRole(s, roleId, poolRole = roleId) {
  initExecSuite(s);
  const cand = s.execSuite.candidates.find((c) => c.role === poolRole);
  assert.ok(cand, "candidate for " + poolRole);
  return command(s, "hireExecutive", { candidateId: cand.id, role: roleId, signingBonus: 0 });
}

test("resolveExecutivesSubTab defaults to org and hides sandbox outside Sandbox mode", () => {
  assert.equal(resolveExecutivesSubTab({}), "org");
  assert.equal(resolveExecutivesSubTab({ executivesSubTab: "roster" }), "roster");
  assert.equal(resolveExecutivesSubTab({ executivesSubTab: "sandbox" }, { sandbox: false }), "org");
  assert.equal(resolveExecutivesSubTab({ executivesSubTab: "sandbox" }, { sandbox: true }), "sandbox");
  assert.equal(resolveExecutivesSubTab({ executivesSubTab: "nope" }), "org");
  assert.deepEqual(
    EXECUTIVES_SUB_TABS.map(([id]) => id),
    ["org", "subsidiary", "roster", "comp", "sandbox"],
  );
});

test("Executives sub-tabs render exclusively; KPI strip and tab bar persist across views", () => {
  let s = sandbox();
  s = command(s, "createSubsidiary", { name: "North Label", kind: "Imprint" });
  initExecSuite(s);

  const org = executivesHtml(s, { executivesSubTab: "org" });
  assert.match(org, /class="exec-panel"/);
  assert.match(org, /aria-label="Executives summary"/);
  assert.match(org, /Filled Seats/);
  assert.match(org, /Annual Payroll/);
  assert.match(org, /Weekly Payroll/);
  assert.match(org, /CFO Efficiency/);
  assert.match(org, /data-action="executivesSubTab" data-id="org"/);
  assert.match(org, /data-action="executivesSubTab" data-id="subsidiary"/);
  assert.match(org, /data-action="executivesSubTab" data-id="roster"/);
  assert.match(org, /data-action="executivesSubTab" data-id="comp"/);
  assert.match(org, /data-action="executivesSubTab" data-id="sandbox"/);
  assert.match(org, /aria-selected="true"[^>]*data-id="org"|data-id="org"[^>]*aria-selected="true"|class="selected"[^>]*data-id="org"|data-id="org"[^>]*class="selected"/);
  assert.match(org, /<h3>Leadership team<\/h3>/);
  assert.doesNotMatch(org, /<h3>Executive Leadership Roster<\/h3>/);
  assert.doesNotMatch(org, /<h3>Executive Compensation & Equity<\/h3>/);
  assert.doesNotMatch(org, /Sandbox · Custom Executive Creator/);

  const sub = executivesHtml(s, { executivesSubTab: "subsidiary" });
  assert.match(sub, /<h3>Subsidiary Leadership<\/h3>/);
  assert.match(sub, /President, North Label/);
  assert.doesNotMatch(sub, /<h3>Leadership team<\/h3>/);
  assert.doesNotMatch(sub, /<h3>Executive Leadership Roster<\/h3>/);

  const roster = executivesHtml(s, { executivesSubTab: "roster" });
  assert.match(roster, /<h3>Executive Leadership Roster<\/h3>/);
  assert.match(roster, /exec-roster-table/);
  assert.doesNotMatch(roster, /<h3>Leadership team<\/h3>/);
  assert.doesNotMatch(roster, /Sandbox · Custom Executive Creator/);

  const comp = executivesHtml(s, { executivesSubTab: "comp" });
  assert.match(comp, /<h3>Executive Compensation & Equity<\/h3>/);
  assert.doesNotMatch(comp, /<h3>Leadership team<\/h3>/);
  assert.doesNotMatch(comp, /<h3>Executive Leadership Roster<\/h3>/);

  const creator = executivesHtml(s, { executivesSubTab: "sandbox" });
  assert.match(creator, /Sandbox · Custom Executive Creator/);
  assert.match(creator, /Add to Recruiting Pool/);
  assert.match(creator, /Appoint Directly to Seat/);
  assert.doesNotMatch(creator, /<h3>Leadership team<\/h3>/);
});

test("Sandbox Creator sub-tab appears only in Sandbox mode", () => {
  const career = sandbox(99, "Career");
  const html = executivesHtml(career, { executivesSubTab: "org" });
  assert.doesNotMatch(html, /data-id="sandbox"/);
  assert.doesNotMatch(html, /Sandbox Creator/);
  assert.equal(resolveExecutivesSubTab({ executivesSubTab: "sandbox" }, { sandbox: false }), "org");

  const forced = executivesHtml(career, { executivesSubTab: "sandbox" });
  assert.doesNotMatch(forced, /Sandbox · Custom Executive Creator/);
  assert.match(forced, /<h3>Leadership team<\/h3>/);
});

test("Subsidiary Select Candidate flow keeps portfolio hire targeting on the Subsidiary Leadership sub-tab", () => {
  let s = sandbox(5151);
  const names = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot"];
  for (const name of names) s = command(s, "createSubsidiary", { name, kind: "Imprint" });
  initExecSuite(s);
  const target = (s.corporate.subsidiaries || []).find((x) => x.name === "Echo");
  const other = (s.corporate.subsidiaries || []).find((x) => x.name === "Alpha");
  const roleId = subsidiarySeatRole(target.id);
  const otherRole = subsidiarySeatRole(other.id);
  const pool = s.execSuite.candidates.filter((c) => c.role === SUBSIDIARY_PRESIDENT_ROLE);
  const ranked = [...pool].sort((a, b) => b.skill - a.skill);
  const chosen = ranked[1];

  const list = executivesHtml(s, { executivesSubTab: "subsidiary" });
  assert.match(list, /Select Candidate/);
  assert.match(list, new RegExp('data-action="department" data-id="' + roleId + '"'));

  const html = executivesHtml(s, { department: roleId, executivesSubTab: "subsidiary" });
  assert.match(html, /subsidiary-seat-selected/);
  assert.match(html, /President, Echo · Imprint/);
  const hires = [...html.matchAll(/data-action="hireExecutive" data-candidate-id="(\d+)" data-role="([^"]+)"/g)].filter(
    (m) => m[2] === roleId,
  );
  assert.ok(hires.length >= 2);
  assert.ok(hires.some((m) => Number(m[1]) === chosen.id));

  s = command(s, "hireExecutive", { candidateId: chosen.id, role: roleId, signingBonus: 0 });
  assert.equal(s.execSuite.subsidiarySeats[String(target.id)].name, chosen.name);
  assert.equal(s.execSuite.subsidiarySeats[String(other.id)], null);

  const after = executivesHtml(s, { department: roleId, executivesSubTab: "subsidiary" });
  assert.match(after, new RegExp(chosen.name));
  assert.match(after, /Vacate \/ Terminate/);
  const vacantOther = executivesHtml(s, { department: otherRole, executivesSubTab: "subsidiary" });
  assert.match(vacantOther, /currently vacant/);
});

test("Compensation & Equity sub-tab preserves renegotiate save behavior for C-Suite and portfolio/subsidiary presidents", () => {
  let s = sandbox(6161);
  s = hireRole(s, "CFO");
  const beforeEquity = s.execSuite.seats.CFO.equityPct || 0;
  const founderBefore = capTable(s).founderPct;
  s = command(s, "renegotiateExecutive", {
    role: "CFO",
    baseSalary: 1875,
    performanceBonusPct: 18,
    profitParticipationPct: 1.25,
    equityGrantPct: 0.5,
  });
  assert.equal(s.execSuite.seats.CFO.baseSalary, 1875);
  assert.ok(s.execSuite.seats.CFO.equityPct >= beforeEquity + 0.49);
  assert.ok(capTable(s).founderPct < founderBefore);

  const formHtml = executivesHtml(s, { department: "Finance", renegRole: "CFO", executivesSubTab: "comp" });
  assert.match(formHtml, /data-action="renegotiateExecutive"/);
  assert.match(formHtml, /value="1875"/);
  assert.match(formHtml, /value="18"/);
  assert.match(formHtml, /value="1.25"/);
  assert.match(formHtml, /step="0.01"/);
  assert.doesNotMatch(formHtml, /value="800"/);

  s = command(s, "createSubsidiary", { name: "Harbor Label", kind: "Specialty Label" });
  initExecSuite(s);
  const sub = (s.corporate.subsidiaries || []).find((x) => x.name === "Harbor Label");
  const subRole = subsidiarySeatRole(sub.id);
  s = hireRole(s, subRole, SUBSIDIARY_PRESIDENT_ROLE);
  s = command(s, "renegotiateExecutive", {
    role: subRole,
    baseSalary: 1325,
    performanceBonusPct: 8,
    profitParticipationPct: 0.75,
    equityGrantPct: 0.5,
  });
  assert.equal(s.execSuite.subsidiarySeats[String(sub.id)].baseSalary, 1325);

  for (const name of ["Alpha Lab", "Bravo Lab", "Charlie Lab", "Delta Lab"]) {
    s = command(s, "createSubsidiary", { name, kind: "Imprint" });
  }
  initExecSuite(s);
  s = hireRole(s, PORTFOLIO_PRESIDENT_ROLE);
  s = command(s, "renegotiateExecutive", {
    role: PORTFOLIO_PRESIDENT_ROLE,
    baseSalary: 2400,
    performanceBonusPct: 20,
    profitParticipationPct: 3.5,
    equityGrantPct: 1,
  });
  assert.equal(s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE].baseSalary, 2400);

  const portForm = executivesHtml(s, {
    department: PORTFOLIO_PRESIDENT_ROLE,
    renegRole: PORTFOLIO_PRESIDENT_ROLE,
    executivesSubTab: "comp",
  });
  assert.match(portForm, /President, Portfolio Companies/);
  assert.match(portForm, /value="2400"/);
  assert.match(portForm, /value="3.5"/);
  assert.match(portForm, /Executive Lifecycle & Moves/);
});

test("Sandbox Creator actions still add pool candidates and appoint seats without math changes", () => {
  let s = sandbox(7171);
  s = command(s, "createSubsidiary", { name: "Lab Label", kind: "Imprint" });
  initExecSuite(s);
  const sub = (s.corporate.subsidiaries || [])[0];
  const seatRole = subsidiarySeatRole(sub.id);

  const html = executivesHtml(s, { executivesSubTab: "sandbox" });
  assert.match(html, /sbCreateCustomExecutive/);
  assert.match(html, /mode" value="pool"/);
  assert.match(html, /mode" value="appoint"/);

  s = command(s, "sbCreateCustomExecutive", {
    mode: "pool",
    name: "Pool Lead",
    role: "CFO",
    skill: 90,
    experience: 15,
    baseSalary: 1500,
    equityPct: 0.4,
    specialty: "Finance Ops",
    formerStudio: "Paramount Pictures",
  });
  assert.ok(s.execSuite.candidates.some((c) => c.name === "Pool Lead" && c.role === "CFO"));

  s = command(s, "sbCreateCustomExecutive", {
    mode: "appoint",
    name: "Appointed Lab",
    role: seatRole,
    skill: 91,
    experience: 16,
    baseSalary: 1400,
    equityPct: 0.5,
    specialty: "Label Ops",
    formerStudio: "A24",
  });
  assert.equal(s.execSuite.subsidiarySeats[String(sub.id)].name, "Appointed Lab");
  assert.equal(s.execSuite.subsidiarySeats[String(sub.id)].baseSalary, 1400);
});

test("Full Roster in portfolio mode lists the portfolio president and every subsidiary president", () => {
  let s = sandbox(8181);
  const names = ["North Label", "South Label", "East Label", "West Label", "Central Label", "Harbor Label"];
  for (const name of names) s = command(s, "createSubsidiary", { name, kind: "Imprint" });
  initExecSuite(s);
  const subs = (s.corporate.subsidiaries || []).filter((x) => x && x.active !== false);
  assert.equal(subs.length, 6);

  const hired = subs.slice(0, 5);
  const vacant = subs[5];
  for (const sub of hired) s = hireRole(s, subsidiarySeatRole(sub.id), SUBSIDIARY_PRESIDENT_ROLE);
  s = hireRole(s, PORTFOLIO_PRESIDENT_ROLE);

  const html = executivesHtml(s, { executivesSubTab: "roster" });
  assert.match(html, /<h3>Executive Leadership Roster<\/h3>/);
  assert.match(html, /President, Portfolio Companies/);
  assert.match(html, new RegExp(s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE].name));
  for (const sub of hired) {
    const seat = s.execSuite.subsidiarySeats[String(sub.id)];
    assert.match(html, new RegExp("President, " + sub.name));
    assert.match(html, new RegExp(seat.name));
    assert.match(html, new RegExp(money(seat.baseSalary).replace("$", "\\$") + "/yr"));
    assert.match(html, new RegExp('data-action="terminateExecutive" data-role="' + subsidiarySeatRole(sub.id) + '"'));
  }
  assert.match(html, new RegExp("President, " + vacant.name));
  const vacantRow = html.slice(html.indexOf("President, " + vacant.name));
  assert.match(vacantRow.slice(0, 400), /Vacant/);
  assert.match(html, /Vacate \/ Terminate/);
});
