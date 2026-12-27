import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { initExecSuite } from "../work/studio-empire/executives-p4c.js";
import { office } from "../work/studio-empire/empire-ui.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { money } from "../work/studio-empire/currency.js";
import { getContractExpirationAlerts } from "../work/studio-empire/qol.js";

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

const sandbox = (seed = 6161) =>
  create(
    {
      studio: "At Will Pictures",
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

function leadershipHtml(s, department) {
  return office(s, { ...helpers, filters: { department } }).views[2]();
}

function hireRole(s, roleId) {
  initExecSuite(s);
  const cand = s.execSuite.candidates.find((c) => c.role === roleId);
  assert.ok(cand, "candidate for " + roleId);
  return command(s, "hireExecutive", { candidateId: cand.id, role: roleId, signingBonus: 0, contractYears: 3 });
}

function assertNoExecutiveContractTerms(html) {
  assert.doesNotMatch(html, /Contract term/);
  assert.doesNotMatch(html, /-year term/);
  assert.match(html, /In office since /);
}

test("new executive appointments keep tenure start dates and omit contract years", () => {
  let s = sandbox();
  s = hireRole(s, "CFO");
  const hired = s.execSuite.seats.CFO;
  assert.equal(hired.contractStart, s.week);
  assert.equal(hired.contractYears, undefined);

  s = command(s, "appointPlayerExecutive", { role: "CTO" });
  assert.equal(s.execSuite.seats.CTO.contractStart, s.week);
  assert.equal(s.execSuite.seats.CTO.contractYears, undefined);

  s = command(s, "sbCreateCustomExecutive", {
    mode: "appoint",
    name: "Custom Riley",
    role: "COO",
    skill: 88,
    experience: 14,
    baseSalary: 1400,
    equityPct: 0.3,
  });
  assert.equal(s.execSuite.seats.COO.contractStart, s.week);
  assert.equal(s.execSuite.seats.COO.contractYears, undefined);

  const startBefore = hired.contractStart;
  s = command(s, "renegotiateExecutive", { role: "CFO", baseSalary: hired.baseSalary, contractYears: 5 });
  assert.equal(s.execSuite.seats.CFO.contractStart, startBefore);
  assert.equal(s.execSuite.seats.CFO.contractYears, undefined);
});

test("executive cards and details never render contract terms, including legacy saves", () => {
  let s = sandbox(7171);
  s = hireRole(s, "CFO");
  s = hireRole(s, "CTO");
  const prod = s.empire.staff.find((x) => x.role === "Production" && !x.hired);
  s = command(s, "appoint", { id: String(prod.id) });

  s.execSuite.seats.CFO.contractYears = 3;
  s.execSuite.seats.CTO.contractYears = 99;
  s.execSuite.seats["Head of Production"].contractYears = 4;
  s.execSuite.seats.President.contractYears = 99;

  const loaded = parseSaveFile(serializeSaveFile(s, 4)).state;
  assert.equal(loaded.execSuite.seats.CFO.contractYears, 3);
  assert.equal(loaded.execSuite.seats.CFO.contractStart, s.execSuite.seats.CFO.contractStart);

  const cfoHtml = leadershipHtml(loaded, "Finance");
  assertNoExecutiveContractTerms(cfoHtml);
  assert.match(cfoHtml, /Chief Financial Officer/);

  const ctoHtml = leadershipHtml(loaded, "CTO");
  assertNoExecutiveContractTerms(ctoHtml);

  const productionHtml = leadershipHtml(loaded, "Production");
  assertNoExecutiveContractTerms(productionHtml);
  assert.match(productionHtml, /Head of Production/);
});

test("annual executive lifecycle never fires Contract Expired, even on legacy terms", () => {
  let s = sandbox(8181);
  s = hireRole(s, "CFO");
  s = hireRole(s, "CMO");
  const cfoName = s.execSuite.seats.CFO.name;
  const cmoName = s.execSuite.seats.CMO.name;

  s.execSuite.seats.CFO.contractYears = 1;
  s.execSuite.seats.CFO.contractStart = 0;
  s.execSuite.seats.CFO.satisfaction = 95;
  s.execSuite.seats.CFO.age = 41;
  s.execSuite.seats.CMO.contractYears = 1;
  s.execSuite.seats.CMO.contractStart = 0;
  s.execSuite.seats.CMO.satisfaction = 95;
  s.execSuite.seats.CMO.age = 39;
  s.rules = { ...(s.rules || {}), stableTeam: true, noExit: true, noRetire: true };

  for (let year = 0; year < 4; year++) {
    s = command(s, "advance", { weeks: 52 });
  }

  assert.equal(s.week, 208);
  assert.equal(s.execSuite.seats.CFO?.name, cfoName);
  assert.equal(s.execSuite.seats.CMO?.name, cmoName);
  assert.equal(
    (s.execSuite.history || []).some((h) => h.type === "Contract Expired"),
    false,
  );
  assert.equal(
    (s.news || []).some((n) => /contract as .+ expired/i.test(String(n.text || n))),
    false,
  );

  const html = leadershipHtml(s, "Finance");
  assertNoExecutiveContractTerms(html);
});

test("non-executive contract expiration alerts still cover talent and IP deals", () => {
  const s = sandbox(9191);
  s.agreements.push({
    id: 4242,
    person: 0,
    kind: "Multi-picture",
    status: "Active",
    start: s.week,
    end: s.week + 10,
    pictures: 3,
    used: 1,
    salary: 400,
  });
  if (s.empire.ips[0]) {
    s.empire.ips[0].deal = "License";
    s.empire.ips[0].end = s.week + 8;
  }
  const alerts = getContractExpirationAlerts(s, 26);
  assert.ok(alerts.some((a) => a.kind === "Talent Agreement"));
  assert.ok(alerts.some((a) => a.kind === "IP Rights"));
  assert.equal(
    alerts.some((a) => /executive|c-suite|contract term/i.test(a.kind + " " + a.title + " " + a.detail)),
    false,
  );
});
