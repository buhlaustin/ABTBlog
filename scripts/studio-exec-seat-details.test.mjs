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
import { office } from "../work/studio-empire/empire-ui.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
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
        return "<option value=\"" + id + "\"" + (id === v ? " selected" : "") + ">" + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money,
  go: () => "",
  filmLink: () => "",
};

const sandbox = (seed = 9090) =>
  create(
    {
      studio: "Seat Pictures",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: 1000000,
      mode: "Sandbox",
      unlimited: true,
      accept: true,
      rivals: 8,
    },
    seed,
  );

const career = (seed = 9091) =>
  create(
    {
      studio: "Career Pictures",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: 50000,
    },
    seed,
  );

function leadershipHtml(s, department) {
  return office(s, { ...helpers, filters: { department } }).views[2]();
}

function inspectorHtml(html, title) {
  const start = html.indexOf("<h3>" + title + "</h3>");
  assert.ok(start >= 0, "inspector panel missing: " + title);
  const end = html.indexOf("</section>", start);
  assert.ok(end > start, "inspector panel closed: " + title);
  return html.slice(start, end);
}

function hireRole(s, roleId, poolRole = roleId) {
  initExecSuite(s);
  const cand = s.execSuite.candidates.find((c) => c.role === poolRole);
  assert.ok(cand, "candidate for " + poolRole);
  return command(s, "hireExecutive", { candidateId: cand.id, role: roleId, signingBonus: 0 });
}

function assertSeatInspector(html, { name, formId, sandboxEdit }) {
  assert.match(html, /Career history & details/);
  assert.match(html, /Age /);
  assert.match(html, /yrs experience/);
  assert.match(html, /Satisfaction /);
  assert.match(html, /% equity/);
  assert.match(html, /Effectiveness /);
  assert.match(html, /Base salary /);
  assert.doesNotMatch(html, /Contract term /);
  assert.doesNotMatch(html, /-year term/);
  assert.match(html, /In office since /);
  if (name) assert.match(html, new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  if (sandboxEdit) {
    assert.match(html, /Direct executive †/);
    assert.match(html, /Reputation \/ Satisfaction/);
    assert.match(html, /Equity \(%\)/);
    assert.match(html, /Specialty/);
    assert.match(html, /Former Studio/);
    assert.match(html, /Career History/);
    if (formId) assert.match(html, new RegExp('data-id="' + formId.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"'));
  } else {
    assert.doesNotMatch(html, /Direct executive †/);
  }
}

const edit = {
  title: "Edited Morgan",
  age: "51",
  experience: "22",
  skill: "88",
  rep: "73",
  salary: "1640",
  equityPct: "1.25",
  specialty: "Cloud Render Pipelines",
  formerStudio: "Pixar Animation Studios",
  careerHistory: "Former CTO at Pixar Animation Studios",
};

function assertPersistedSeat(seat, roleId) {
  assert.equal(seat.role, roleId);
  assert.equal(seat.name, "Edited Morgan");
  assert.equal(seat.age, 51);
  assert.equal(seat.experience, 22);
  assert.equal(seat.skill, 88);
  assert.equal(seat.rep, 73);
  assert.equal(seat.satisfaction, 73);
  assert.equal(seat.baseSalary, 1640);
  assert.equal(seat.equityPct, 1.25);
  assert.equal(seat.specialty, "Cloud Render Pipelines");
  assert.equal(seat.formerStudio, "Pixar Animation Studios");
  assert.equal(seat.careerHistory, "Former CTO at Pixar Animation Studios");
  assert.equal(seat.manual, true);
  assert.equal(seat.custom, true);
  assert.ok(seat.effectiveness > 0);
}

test("C-Suite, department, portfolio, and subsidiary inspectors show career details and Sandbox edits", () => {
  let s = sandbox();
  s = hireRole(s, "CTO");
  s = hireRole(s, "COO");
  s = hireRole(s, "CFO");
  s = hireRole(s, "CCO");
  s = hireRole(s, "CMO");
  const prod = s.empire.staff.find((x) => x.role === "Production" && !x.hired);
  s = command(s, "appoint", { id: String(prod.id) });

  const cto = inspectorHtml(leadershipHtml(s, "CTO"), "Chief Technology Officer · Technology");
  assertSeatInspector(cto, { name: s.execSuite.seats.CTO.name, formId: "seat:CTO", sandboxEdit: true });
  assert.match(cto, /<option value="CTO"/);
  assert.doesNotMatch(cto, /<option value="Finance"/);

  const coo = inspectorHtml(leadershipHtml(s, "COO"), "Chief Operating Officer · Operations");
  assertSeatInspector(coo, { name: s.execSuite.seats.COO.name, formId: "seat:COO", sandboxEdit: true });

  const cfo = inspectorHtml(leadershipHtml(s, "Finance"), "Chief Financial Officer · Finance");
  assertSeatInspector(cfo, { name: s.execSuite.seats.CFO.name, formId: "seat:CFO", sandboxEdit: true });

  const production = inspectorHtml(leadershipHtml(s, "Production"), "Head of Production · Production");
  assertSeatInspector(production, { name: s.execSuite.seats["Head of Production"].name, sandboxEdit: true });

  s = command(s, "createSubsidiary", { name: "Northlight Label", kind: "Imprint" });
  initExecSuite(s);
  const sub = s.corporate.subsidiaries.find((x) => x.name === "Northlight Label");
  const seatRole = subsidiarySeatRole(sub.id);
  s = hireRole(s, seatRole, SUBSIDIARY_PRESIDENT_ROLE);
  const subHtml = inspectorHtml(leadershipHtml(s, seatRole), "President, Northlight Label · Imprint");
  assertSeatInspector(subHtml, {
    name: s.execSuite.subsidiarySeats[String(sub.id)].name,
    formId: "seat:" + seatRole,
    sandboxEdit: true,
  });
  assert.match(subHtml, new RegExp('<option value="' + seatRole + '"'));
  assert.match(subHtml, /President, Northlight Label/);

  for (const name of ["Bravo Label", "Charlie Label", "Delta Label", "Echo Label"]) {
    s = command(s, "createSubsidiary", { name, kind: "Imprint" });
  }
  initExecSuite(s);
  s = hireRole(s, PORTFOLIO_PRESIDENT_ROLE);
  const portHtml = inspectorHtml(
    leadershipHtml(s, PORTFOLIO_PRESIDENT_ROLE),
    "President, Portfolio Companies · Portfolio",
  );
  assertSeatInspector(portHtml, {
    name: s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE].name,
    formId: "seat:" + PORTFOLIO_PRESIDENT_ROLE,
    sandboxEdit: true,
  });
});

test("founder and custom C-Suite seats keep expandable details and Sandbox editing", () => {
  let s = sandbox(4242);
  s = command(s, "appointPlayerExecutive", { role: "CTO" });
  let html = inspectorHtml(leadershipHtml(s, "CTO"), "Chief Technology Officer · Technology");
  assertSeatInspector(html, { name: "Austin Buhl", formId: "seat:CTO", sandboxEdit: true });
  assert.match(html, /Founder/);

  s = command(s, "sbCreateCustomExecutive", {
    mode: "appoint",
    name: "Custom Taylor",
    role: "COO",
    skill: 91,
    experience: 17,
    baseSalary: 1500,
    equityPct: 0.4,
    specialty: "Studio Restructuring",
    formerStudio: "A24",
  });
  html = inspectorHtml(leadershipHtml(s, "COO"), "Chief Operating Officer · Operations");
  assertSeatInspector(html, { name: "Custom Taylor", formId: "seat:COO", sandboxEdit: true });
  assert.match(html, /Studio Restructuring/);
  assert.match(html, /A24/);
});

test("Career mode inspectors show executive details without the Sandbox edit form", () => {
  let s = career();
  s = command(s, "appointPlayerExecutive", { role: "CTO" });
  const html = inspectorHtml(leadershipHtml(s, "CTO"), "Chief Technology Officer · Technology");
  assertSeatInspector(html, { name: "Austin Buhl", sandboxEdit: false });
});

test("Direct executive edit persists every field on a C-Suite CTO seat without changing role", () => {
  let s = sandbox(111);
  s = hireRole(s, "CTO");
  const beforeRole = s.execSuite.seats.CTO.role;
  const staffBefore = s.empire.staff.length;
  s = command(s, "directExec", { id: "seat:CTO", role: "CTO", ...edit });
  const seat = s.execSuite.seats.CTO;
  assert.equal(beforeRole, "CTO");
  assertPersistedSeat(seat, "CTO");
  assert.equal(s.empire.staff.length, staffBefore, "C-Suite edit must not spawn a department recruit");
  assert.equal(s.execSuite.seats.CFO?.name === "Edited Morgan", false);

  const loaded = parseSaveFile(serializeSaveFile(s, 4)).state.execSuite.seats.CTO;
  assertPersistedSeat(loaded, "CTO");
});

test("Direct executive edit persists every field on a Subsidiary President seat without changing role", () => {
  let s = sandbox(222);
  s = command(s, "createSubsidiary", { name: "Echo Label", kind: "Imprint" });
  initExecSuite(s);
  const sub = s.corporate.subsidiaries.find((x) => x.name === "Echo Label");
  const seatRole = subsidiarySeatRole(sub.id);
  s = hireRole(s, seatRole, SUBSIDIARY_PRESIDENT_ROLE);
  s = command(s, "directExec", {
    id: "seat:" + seatRole,
    role: seatRole,
    ...edit,
    specialty: "Label Slate Leadership",
    careerHistory: "Former president at Echo Label",
  });
  const seat = s.execSuite.subsidiarySeats[String(sub.id)];
  assert.equal(seat.role, seatRole);
  assert.equal(seat.name, "Edited Morgan");
  assert.equal(seat.age, 51);
  assert.equal(seat.experience, 22);
  assert.equal(seat.skill, 88);
  assert.equal(seat.satisfaction, 73);
  assert.equal(seat.baseSalary, 1640);
  assert.equal(seat.equityPct, 1.25);
  assert.equal(seat.specialty, "Label Slate Leadership");
  assert.equal(seat.formerStudio, "Pixar Animation Studios");
  assert.equal(seat.careerHistory, "Former president at Echo Label");
  assert.equal(seat.manual, true);
  assert.equal(seat.custom, true);
  assert.equal(s.execSuite.seats.CTO, null);
  assert.equal(s.execSuite.seats[seatRole], undefined);

  const loaded = parseSaveFile(serializeSaveFile(s, 4)).state.execSuite.subsidiarySeats[String(sub.id)];
  assert.equal(loaded.role, seatRole);
  assert.equal(loaded.name, "Edited Morgan");
  assert.equal(loaded.baseSalary, 1640);
  assert.equal(loaded.equityPct, 1.25);
});

test("Direct executive edit rejects moving a CTO or subsidiary president to another seat", () => {
  let s = sandbox(333);
  s = hireRole(s, "CTO");
  assert.throws(() => command(s, "directExec", { id: "seat:CTO", role: "COO", ...edit }));
  assert.equal(s.execSuite.seats.CTO.role, "CTO");
  assert.notEqual(s.execSuite.seats.CTO.name, "Edited Morgan");

  s = command(s, "createSubsidiary", { name: "Hold Label", kind: "Imprint" });
  initExecSuite(s);
  const sub = s.corporate.subsidiaries.find((x) => x.name === "Hold Label");
  const seatRole = subsidiarySeatRole(sub.id);
  s = hireRole(s, seatRole, SUBSIDIARY_PRESIDENT_ROLE);
  const original = s.execSuite.subsidiarySeats[String(sub.id)].name;
  assert.throws(() => command(s, "directExec", { id: "seat:" + seatRole, role: "CTO", ...edit }));
  assert.equal(s.execSuite.subsidiarySeats[String(sub.id)].name, original);
  assert.equal(s.execSuite.subsidiarySeats[String(sub.id)].role, seatRole);
});
