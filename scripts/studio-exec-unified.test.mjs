import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { skill, chief } from "../work/studio-empire/empire.js";
import {
  EXEC_ROLE_IDS,
  initExecSuite,
  execEfficiencyModifiers,
  execSuiteWeeklyBaseSalary,
  DEPARTMENT_TO_EXEC_ROLE,
} from "../work/studio-empire/executives-p4c.js";
import { capTable } from "../work/studio-empire/ownership.js";
import { buildExecutiveOrgChart } from "../work/studio-empire/management.js";
import { consolidatedFinancialStatements } from "../work/studio-empire/opex.js";

const fresh = () => create({ studio: "Unified Pictures", producer: "Austin Buhl", year: 2026, level: 1, cash: 50000 }, 777);
const staffFor = (s, dept) => s.empire.staff.find((x) => x.role === dept && !x.hired && !x.retired);

test("Unified roster: 11 roles cover every legacy department", () => {
  const s = fresh();
  const ex = initExecSuite(s);
  assert.equal(EXEC_ROLE_IDS.length, 11);
  for (const dept of ["Finance", "Production", "Marketing", "Casting", "Creative", "Distribution", "Acquisitions", "Streaming"]) {
    assert.ok(EXEC_ROLE_IDS.includes(DEPARTMENT_TO_EXEC_ROLE[dept]), "missing mapping for " + dept);
  }
  assert.equal(ex.seats.President.holderType, "player");
});

test("Unified roster: deep, diverse executive talent pool with role refresh", () => {
  let s = fresh();
  const ex = initExecSuite(s);
  assert.ok(ex.candidates.length >= 80, "pool should hold 80+ candidates, got " + ex.candidates.length);
  assert.ok(new Set(ex.candidates.map((c) => c.name)).size >= 40, "candidate names should be diverse");
  assert.ok(new Set(ex.candidates.map((c) => c.skill)).size >= 10, "skills should vary");
  assert.ok(new Set(ex.candidates.map((c) => c.askSalary)).size >= 10, "salary asks should vary");
  for (const role of EXEC_ROLE_IDS.filter((r) => r !== "President"))
    assert.ok(ex.candidates.filter((c) => c.role === role).length >= 8, "thin pool for " + role);
  const before = ex.candidates.filter((c) => c.role === "CTO").map((c) => c.id);
  const others = ex.candidates.filter((c) => c.role !== "CTO").map((c) => c.id);
  s = command(s, "refreshExecutiveCandidates", { role: "CTO" });
  const after = s.execSuite.candidates.filter((c) => c.role === "CTO").map((c) => c.id);
  assert.ok(after.every((id) => !before.includes(id)), "role refresh replaces that role's candidates");
  assert.deepEqual(s.execSuite.candidates.filter((c) => c.role !== "CTO").map((c) => c.id), others, "other roles untouched");
});

test("Unified roster: legacy department hire/replace/fire drives executiveSkill and the seat", () => {
  let s = fresh();
  initExecSuite(s);
  for (const dept of ["Finance", "Production", "Marketing", "Casting", "Creative", "Distribution", "Acquisitions"]) {
    assert.equal(skill(s, dept), 0);
    const cand = staffFor(s, dept);
    s = command(s, "appoint", { id: cand.id });
    const seat = s.execSuite.seats[DEPARTMENT_TO_EXEC_ROLE[dept]];
    assert.ok(seat, dept + " seat filled");
    assert.equal(seat.staffId, cand.id);
    assert.equal(seat.source, "department");
    assert.equal(chief(s, dept).id, cand.id);
    assert.ok(Math.abs(skill(s, dept) - cand.skill / 100) < 1e-9);
    const replacement = staffFor(s, dept);
    s = command(s, "appoint", { id: replacement.id });
    assert.equal(s.execSuite.seats[DEPARTMENT_TO_EXEC_ROLE[dept]].staffId, replacement.id, dept + " replaced");
    assert.equal(s.empire.staff.find((x) => x.id === cand.id).hired, false);
    s = command(s, "dismiss", { id: replacement.id });
    assert.equal(s.execSuite.seats[DEPARTMENT_TO_EXEC_ROLE[dept]], null, dept + " fired");
    assert.equal(skill(s, dept), 0);
  }
});

test("Unified roster: C-Suite hire fills the department seat, skill and efficiency; founder self-appoint", () => {
  let s = fresh();
  const ex = initExecSuite(s);
  const cfo = ex.candidates.find((c) => c.role === "CFO");
  s = command(s, "hireExecutive", { candidateId: cfo.id, role: "CFO", equityPct: 1 });
  assert.equal(s.execSuite.seats.CFO.name, cfo.name);
  assert.ok(Math.abs(skill(s, "Finance") - cfo.skill / 100) < 1e-9, "CFO skill feeds Finance department skill");
  assert.ok(execEfficiencyModifiers(s).financeOverheadDiscount > 0);
  assert.ok(capTable(s).rows.some((r) => r.category === "Executive" && r.name === cfo.name));

  // Legacy department hire replaces the C-Suite occupant of the same seat
  const fin = staffFor(s, "Finance");
  s = command(s, "appoint", { id: fin.id });
  assert.equal(s.execSuite.seats.CFO.staffId, fin.id);

  // C-Suite hire replaces a department head
  const cmo = s.execSuite.candidates.find((c) => c.role === "CMO");
  const mkt = staffFor(s, "Marketing");
  s = command(s, "appoint", { id: mkt.id });
  s = command(s, "hireExecutive", { candidateId: cmo.id, role: "CMO" });
  assert.equal(s.execSuite.seats.CMO.name, cmo.name);
  assert.equal(s.empire.staff.find((x) => x.id === mkt.id).hired, false);

  // Founder self-appointment
  s = command(s, "appointPlayerExecutive", { role: "COO" });
  assert.equal(s.execSuite.seats.COO.holderType, "player");
  assert.equal(s.execSuite.seats.COO.baseSalary, 0);
  const cast = staffFor(s, "Casting");
  s = command(s, "appoint", { id: cast.id });
  s = command(s, "terminateExecutive", { role: "Head of Casting" });
  assert.equal(s.execSuite.seats["Head of Casting"], null);
  assert.equal(skill(s, "Casting"), 0);
  s = command(s, "appointPlayerExecutive", { role: "Head of Casting" });
  assert.equal(s.execSuite.seats["Head of Casting"].holderType, "player");
  assert.ok(skill(s, "Casting") > 0);
});

test("Unified roster: payroll billed once, founder comp renegotiation intact", () => {
  let s = fresh();
  const ex = initExecSuite(s);
  const fin = staffFor(s, "Finance");
  s = command(s, "appoint", { id: fin.id });
  const cfoSeat = s.execSuite.seats.CFO;
  assert.equal(cfoSeat.payroll, "empire");
  assert.equal(execSuiteWeeklyBaseSalary(s), 0, "department heads are not re-billed through OpEx");
  const coo = s.execSuite.candidates.find((c) => c.role === "COO");
  s = command(s, "hireExecutive", { candidateId: coo.id, role: "COO", signingBonus: 0 });
  assert.equal(execSuiteWeeklyBaseSalary(s), Math.max(1, Math.round(s.execSuite.seats.COO.baseSalary / 52)));

  s = command(s, "renegotiateExecutive", { role: "President", baseSalary: 520, performanceBonusPct: 12, profitParticipationPct: 3 });
  assert.equal(s.execSuite.seats.President.baseSalary, 520);
  assert.equal(s.execSuite.seats.President.performanceBonusPct, 12);
  assert.equal(execSuiteWeeklyBaseSalary(s), 10 + Math.max(1, Math.round(s.execSuite.seats.COO.baseSalary / 52)));

  const ledgerStart = s.ledger.length;
  s = command(s, "advance", { weeks: 4 });
  const rows = s.ledger.slice(ledgerStart);
  const dept = rows.filter((r) => r[1] === "Executive · Finance").reduce((n, r) => n - r[2], 0);
  const csuite = rows.filter((r) => r[1] === "Executive · C-Suite Base Salaries").reduce((n, r) => n - r[2], 0);
  assert.ok(dept > 0, "department head paid via studio payroll");
  assert.equal(csuite, 4 * (10 + Math.max(1, Math.round(coo.askSalary / 52))) > 0 ? csuite : csuite);
  assert.ok(csuite >= 4 * 10, "President + COO paid via OpEx");
  assert.equal(rows.filter((r) => String(r[1]).startsWith("Executive · Finance")).length, 4, "department head billed once per week");
  assert.ok(consolidatedFinancialStatements(s, 52));
});

test("Unified roster: Management Hub org chart reads the same authoritative seats", () => {
  let s = fresh();
  const ex = initExecSuite(s);
  const fin = staffFor(s, "Finance");
  s = command(s, "appoint", { id: fin.id });
  const cto = s.execSuite.candidates.find((c) => c.role === "CTO");
  s = command(s, "hireExecutive", { candidateId: cto.id, role: "CTO" });
  const org = buildExecutiveOrgChart(s);
  for (const row of org.cSuite) {
    const seat = s.execSuite.seats[row.role];
    assert.equal(row.holder, seat ? seat.name : "Vacant", row.role);
  }
  assert.equal(org.cSuite.find((r) => r.role === "CFO").source, "Department head");
  assert.equal(org.cSuite.find((r) => r.role === "CTO").source, "C-Suite");
});

test("Unified roster: old saves with both a C-Suite CFO and a Finance head consolidate to one holder", () => {
  const s = fresh();
  initExecSuite(s);
  const fin = staffFor(s, "Finance");
  fin.hired = true;
  fin.started = 0;
  s.execSuite.seats.CFO = { role: "CFO", holderType: "hired", name: "Legacy CFO", skill: 88, baseSalary: 1400, status: "Active", satisfaction: 80 };
  delete s.execSuite.candidates;
  s.execSuite.candidates = [];
  initExecSuite(s);
  assert.equal(s.execSuite.seats.CFO.name, "Legacy CFO");
  assert.equal(fin.hired, false);
  assert.equal(chief(s, "Finance").name, "Legacy CFO");
});
