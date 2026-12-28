import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { chief } from "../work/studio-empire/empire.js";
import {
  initExecSuite,
  subsidiarySeatRole,
  PORTFOLIO_PRESIDENT_ROLE,
  SUBSIDIARY_PRESIDENT_ROLE,
} from "../work/studio-empire/executives-p4c.js";
import { office } from "../work/studio-empire/empire-ui.js";
import { cSuiteExecutivesPanel } from "../work/studio-empire/phase4c-ui.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { capTable } from "../work/studio-empire/ownership.js";
import { money } from "../work/studio-empire/currency.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) =>
    "<table data-cols=\"" + h + "\">" + rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</table>",
  btn: (label, action, id = "") => "<button data-action=\"" + action + "\" data-id=\"" + id + "\">" + label + "</button>",
  form: (a, b, l, id = "") => "<form data-action=\"" + a + "\" data-id=\"" + id + "\">" + b + l + "</form>",
  field: (l, k, v = "") => "<label>" + l + "<input name=\"" + k + "\" value=\"" + v + "\"></label>",
  select: (l, k, opts, v) =>
    "<label>" +
    l +
    "<select name=\"" +
    k +
    "\">" +
    (opts || [])
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return "<option value=\"" + id + "\"" + (String(id) === String(v) ? " selected" : "") + ">" + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money,
  go: () => "",
  filmLink: () => "",
};

const sandbox = (seed = 4242) =>
  create(
    {
      studio: "Renegotiate Pictures",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: 1000000,
      mode: "Sandbox",
      unlimited: true,
      accept: true,
      rivals: 12,
    },
    seed,
  );

function leadershipHtml(s, department, renegRole, executivesSubTab = "comp") {
  return office(s, { ...helpers, filters: { department, renegRole, executivesSubTab } }).views[2]();
}

function compensationForm(html) {
  const start = html.indexOf('data-action="renegotiateExecutive"');
  assert.ok(start >= 0, "compensation form missing");
  const formStart = html.lastIndexOf("<form", start);
  const end = html.indexOf("</form>", start);
  assert.ok(formStart >= 0 && end > formStart, "compensation form closed");
  return html.slice(formStart, end);
}

function inputValue(formHtml, name) {
  const match = formHtml.match(new RegExp('name="' + name + '"[^>]*value="([^"]*)"'));
  assert.ok(match, "missing input " + name);
  return match[1];
}

function hireRole(s, roleId, poolRole = roleId) {
  initExecSuite(s);
  const cand = s.execSuite.candidates.find((c) => c.role === poolRole);
  assert.ok(cand, "candidate for " + poolRole);
  return command(s, "hireExecutive", { candidateId: cand.id, role: roleId, signingBonus: 0 });
}

function staffFor(s, dept) {
  return s.empire.staff.find((x) => x.role === dept && !x.hired && !x.retired);
}

function roundTrip(s) {
  return parseSaveFile(serializeSaveFile(s, 4)).state;
}

test("renegotiateExecutive persists CFO salary, bonus, profit share, and decimal equity onto seat, staff, and cap table", () => {
  let s = sandbox();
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

  const seat = s.execSuite.seats.CFO;
  assert.equal(seat.baseSalary, 1875);
  assert.equal(seat.performanceBonusPct, 18);
  assert.equal(seat.profitParticipationPct, 1.25);
  assert.ok(seat.equityPct >= beforeEquity + 0.49, "decimal equity grant must land on the seat");
  assert.ok(capTable(s).founderPct < founderBefore, "equity grant must dilute the cap table");
  assert.ok(capTable(s).rows.some((r) => r.category === "Executive" && r.name === seat.name));

  initExecSuite(s);
  assert.equal(s.execSuite.seats.CFO.baseSalary, 1875, "reconcile must not revert the renegotiated salary");

  const orgHtml = leadershipHtml(s, "Finance", "CFO", "org");
  assert.match(orgHtml, /\$1\.88M\/yr|\$1\.875M\/yr|\$1\.9M\/yr|\$1\.88M \/ yr|\$1\.875M \/ yr|\$1\.9M \/ yr/);
  assert.match(orgHtml, new RegExp(seat.equityPct.toFixed(2) + "%"));
  const html = leadershipHtml(s, "Finance", "CFO", "comp");
  const formHtml = compensationForm(html);
  assert.equal(inputValue(formHtml, "baseSalary"), "1875");
  assert.equal(inputValue(formHtml, "performanceBonusPct"), "18");
  assert.equal(inputValue(formHtml, "profitParticipationPct"), "1.25");
  assert.equal(inputValue(formHtml, "equityGrantPct"), "0");
  assert.match(formHtml, /step="0.01"/);
  assert.match(formHtml, /currently /);
  assert.doesNotMatch(formHtml, /value="800"/);

  const loaded = roundTrip(s);
  assert.equal(loaded.execSuite.seats.CFO.baseSalary, 1875);
  assert.equal(loaded.execSuite.seats.CFO.performanceBonusPct, 18);
  assert.equal(loaded.execSuite.seats.CFO.profitParticipationPct, 1.25);
  assert.equal(loaded.execSuite.seats.CFO.equityPct, seat.equityPct);
});

test("department-head CFO renegotiation writes through to empire staff so the inspector stays in sync", () => {
  let s = sandbox(5151);
  initExecSuite(s);
  const fin = staffFor(s, "Finance");
  assert.ok(fin);
  s = command(s, "appoint", { id: fin.id });
  const seat = s.execSuite.seats.CFO;
  assert.equal(seat.source, "department");
  const nextSalary = (seat.baseSalary || 0) + 250;

  s = command(s, "renegotiateExecutive", {
    role: "CFO",
    baseSalary: nextSalary,
    performanceBonusPct: 14,
    profitParticipationPct: 0.5,
    equityGrantPct: 1,
  });

  const head = chief(s, "Finance");
  assert.equal(s.execSuite.seats.CFO.baseSalary, nextSalary);
  assert.equal(head.salary, nextSalary);
  assert.equal(head.performanceBonusPct, 14);
  assert.equal(head.profitParticipationPct, 0.5);
  assert.ok((head.equityPct || 0) >= 0.99);

  initExecSuite(s);
  assert.equal(s.execSuite.seats.CFO.baseSalary, nextSalary, "department roster reconcile must keep the new salary");
  assert.equal(chief(s, "Finance").salary, nextSalary);

  const orgHtml = leadershipHtml(s, "Finance", "CFO", "org");
  assert.match(orgHtml, new RegExp(money(nextSalary).replace("$", "\\$") + " / yr"));
  const html = leadershipHtml(s, "Finance", "CFO", "comp");
  const formHtml = compensationForm(html);
  assert.equal(inputValue(formHtml, "baseSalary"), String(nextSalary));
  assert.equal(inputValue(formHtml, "performanceBonusPct"), "14");
  assert.equal(inputValue(formHtml, "profitParticipationPct"), "0.5");
});

test("COO renegotiation updates the Leadership Team inspector and form defaults", () => {
  let s = sandbox(6161);
  s = hireRole(s, "COO");
  s = command(s, "renegotiateExecutive", {
    role: "COO",
    baseSalary: 2100,
    performanceBonusPct: 16,
    profitParticipationPct: 2.5,
    equityGrantPct: 0.5,
  });
  assert.equal(s.execSuite.seats.COO.baseSalary, 2100);
  assert.match(leadershipHtml(s, "COO", "COO", "org"), /\$2\.1M \/ yr/);
  const html = leadershipHtml(s, "COO", "COO", "comp");
  const formHtml = compensationForm(html);
  assert.match(formHtml, /<option value="COO" selected>/);
  assert.equal(inputValue(formHtml, "baseSalary"), "2100");
  assert.equal(inputValue(formHtml, "performanceBonusPct"), "16");
  assert.equal(inputValue(formHtml, "profitParticipationPct"), "2.5");
});

test("switching the compensation form to another filled seat shows that executive's saved package", () => {
  let s = sandbox(7171);
  s = hireRole(s, "CFO");
  s = hireRole(s, "COO");
  s = command(s, "renegotiateExecutive", { role: "CFO", baseSalary: 1600, performanceBonusPct: 11, profitParticipationPct: 1 });
  s = command(s, "renegotiateExecutive", { role: "COO", baseSalary: 1900, performanceBonusPct: 9, profitParticipationPct: 2 });

  const cfoForm = compensationForm(leadershipHtml(s, "Finance", "CFO"));
  assert.equal(inputValue(cfoForm, "baseSalary"), "1600");
  assert.equal(inputValue(cfoForm, "performanceBonusPct"), "11");

  const cooForm = compensationForm(leadershipHtml(s, "COO", "COO"));
  assert.equal(inputValue(cooForm, "baseSalary"), "1900");
  assert.equal(inputValue(cooForm, "performanceBonusPct"), "9");
  assert.equal(inputValue(cooForm, "profitParticipationPct"), "2");
});

test("subsidiary and portfolio presidents can be renegotiated from the compensation form", () => {
  let s = sandbox(8181);
  s = command(s, "createSubsidiary", { name: "Northlight Label", kind: "Specialty Label" });
  initExecSuite(s);
  const sub = (s.corporate.subsidiaries || []).find((x) => x && x.active !== false);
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
  assert.equal(s.execSuite.subsidiarySeats[String(sub.id)].profitParticipationPct, 0.75);

  let html = leadershipHtml(s, subRole, subRole);
  assert.match(html, /President, Northlight Label/);
  let formHtml = compensationForm(html);
  assert.match(formHtml, new RegExp('value="' + subRole + '"'));
  assert.equal(inputValue(formHtml, "baseSalary"), "1325");

  for (const name of ["Alpha Label", "Bravo Label", "Charlie Label", "Delta Label"]) {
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
  html = leadershipHtml(s, PORTFOLIO_PRESIDENT_ROLE, PORTFOLIO_PRESIDENT_ROLE);
  formHtml = compensationForm(html);
  assert.match(formHtml, /President, Portfolio Companies/);
  assert.equal(inputValue(formHtml, "baseSalary"), "2400");
  assert.equal(inputValue(formHtml, "profitParticipationPct"), "3.5");

  const phaseHtml = cSuiteExecutivesPanel(s, { ...helpers, filters: { renegRole: PORTFOLIO_PRESIDENT_ROLE } });
  const phaseForm = compensationForm(phaseHtml);
  assert.equal(inputValue(phaseForm, "baseSalary"), "2400");
  assert.match(phaseForm, /step="0.01"/);
});

test("deferred executive salary still updates when compensation is renegotiated", () => {
  let s = sandbox(9191);
  s = hireRole(s, "CTO");
  s.execSuite.seats.CTO.deferredComp = true;
  s = command(s, "renegotiateExecutive", {
    role: "CTO",
    baseSalary: 1550,
    deferredComp: true,
    performanceBonusPct: 12,
    profitParticipationPct: 1,
  });
  assert.equal(s.execSuite.seats.CTO.deferredComp, true);
  assert.equal(s.execSuite.seats.CTO.baseSalary, 1550);
  const html = leadershipHtml(s, "CTO", "CTO");
  const formHtml = compensationForm(html);
  assert.equal(inputValue(formHtml, "baseSalary"), "1550");
});
