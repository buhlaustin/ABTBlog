import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { initExecSuite } from "../work/studio-empire/executives-p4c.js";
import { capTable, initOwnership } from "../work/studio-empire/ownership.js";
import { office } from "../work/studio-empire/empire-ui.js";
import { sandboxExpansionPanel } from "../work/studio-empire/phase4d-ui.js";
import { capTableAndStartupPanel } from "../work/studio-empire/phase4c-ui.js";
import { money } from "../work/studio-empire/currency.js";

const uiSrc = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
const fieldSrc = uiSrc.match(/const field = \(label[\s\S]*?;\n/)?.[0];
assert.ok(fieldSrc, "ui.js field() helper must be present");
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const field = new Function("esc", fieldSrc + "; return field;")(esc);

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) =>
    "<table data-cols=\"" +
    h +
    "\">" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</table>",
  btn: (label, action, id = "") =>
    "<button data-action=\"" + action + "\" data-id=\"" + id + "\">" + label + "</button>",
  form: (a, b, l, id = "") =>
    "<form data-action=\"" + a + "\" data-id=\"" + id + "\">" + b + l + "</form>",
  field,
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
  esc,
  money,
  go: () => "",
  filmLink: () => "",
};

const sandbox = (seed = 4242) =>
  create(
    {
      studio: "Fractional Pictures",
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

function inputTag(html, name) {
  const match = html.match(new RegExp("<input[^>]*name=\"" + name + "\"[^>]*>"));
  assert.ok(match, "missing input " + name);
  return match[0];
}

function html5StepValid(inputHtml, value) {
  const min = Number((inputHtml.match(/\bmin="([^"]+)"/) || [])[1] ?? 0);
  const stepAttr = (inputHtml.match(/\bstep="([^"]+)"/) || [])[1];
  const step = stepAttr == null ? 1 : Number(stepAttr);
  const steps = (Number(value) - min) / step;
  return Math.abs(steps - Math.round(steps)) < 1e-8;
}

function executiveHolder(s, namePart) {
  return capTable(s).rows.find((r) => r.category === "Executive" && String(r.name).includes(namePart));
}

test("field() emits optional step and leaves integer inputs unchanged", () => {
  const integer = field("Skill (1–99)", "skill", 88, 1, 99);
  assert.match(integer, /type="number"/);
  assert.match(integer, /min="1"/);
  assert.match(integer, /max="99"/);
  assert.doesNotMatch(integer, /\bstep=/);

  const fractional = field("Equity (%)", "equityPct", 0.5, 0, 25, "0.01");
  assert.match(fractional, /step="0.01"/);
  assert.equal(html5StepValid(fractional, 0.5), true);
  assert.equal(html5StepValid(fractional, 0.25), true);
  assert.equal(html5StepValid(fractional, 0.05), true);
});

test("executive equity grant forms render step=0.01 so 0.5 passes HTML5 validation", () => {
  let s = sandbox();
  initExecSuite(s);
  initOwnership(s);

  const sandboxHtml = sandboxExpansionPanel(s, helpers);
  const sandboxEquity = inputTag(sandboxHtml, "equityPct");
  assert.match(sandboxEquity, /step="0.01"/);
  assert.match(sandboxEquity, /min="0"/);
  assert.equal(html5StepValid(sandboxEquity, 0.5), true);

  const creatorHtml = office(s, { ...helpers, filters: { executivesSubTab: "sandbox" } }).views[2]();
  const creatorInputs = [...creatorHtml.matchAll(/<input[^>]*name="equityPct"[^>]*>/g)].map((m) => m[0]);
  assert.ok(creatorInputs.length >= 2, "Sandbox Creator equity inputs missing");
  for (const tag of creatorInputs) {
    assert.match(tag, /step="0.01"/);
    assert.equal(html5StepValid(tag, 0.5), true);
  }

  s = command(s, "sbCreateCustomExecutive", {
    mode: "appoint",
    name: "Grant Casey",
    role: "CFO",
    skill: 90,
    experience: 14,
    baseSalary: 1400,
    equityPct: 0,
    specialty: "Finance",
    formerStudio: "Universal",
  });
  const editHtml = office(s, { ...helpers, filters: { department: "Finance", executivesSubTab: "org" } }).views[2]();
  const editEquity = inputTag(editHtml, "equityPct");
  assert.match(editEquity, /step="0.01"/);
  assert.equal(html5StepValid(editEquity, 0.5), true);

  const compHtml = office(s, {
    ...helpers,
    filters: { department: "Finance", renegRole: "CFO", executivesSubTab: "comp" },
  }).views[2]();
  const grantInput = inputTag(compHtml, "equityGrantPct");
  assert.match(grantInput, /step="0.01"/);
  assert.equal(html5StepValid(grantInput, 0.5), true);
  assert.equal(html5StepValid(grantInput, 0.25), true);
  assert.equal(html5StepValid(grantInput, 0.05), true);

  const capitalHtml = capTableAndStartupPanel(s, helpers, { capTableTab: "capital" });
  const soldInput = inputTag(capitalHtml, "equityPct");
  assert.match(soldInput, /step="0.01"/);
  assert.equal(html5StepValid(soldInput, 0.5), true);
  assert.equal(html5StepValid(soldInput, 12.5), true);
});

test("renegotiation grants of 0.5% and 0.25% issue fractional shares and keep seat equity", () => {
  for (const grant of [0.5, 0.25]) {
    let s = sandbox(grant === 0.5 ? 5101 : 5102);
    initExecSuite(s);
    const cand = s.execSuite.candidates.find((c) => c.role === "CFO");
    assert.ok(cand);
    s = command(s, "hireExecutive", {
      candidateId: cand.id,
      role: "CFO",
      signingBonus: 0,
      equityPct: 0,
    });
    assert.equal(s.execSuite.seats.CFO.equityPct, 0);

    const sharesBefore = capTable(s).totalShares;
    s = command(s, "renegotiateExecutive", {
      role: "CFO",
      equityGrantPct: String(grant),
    });

    const seat = s.execSuite.seats.CFO;
    assert.equal(seat.equityPct, grant, "seat must keep " + grant + " rather than rounding to 1 or 0");
    const holder = executiveHolder(s, seat.name);
    assert.ok(holder, "executive grant must appear on the cap table");
    assert.ok(holder.shares > 0, "fractional grant must issue shares");
    assert.ok(capTable(s).totalShares > sharesBefore);
    assert.equal(holder.pct, grant);
    assert.match(
      office(s, { ...helpers, filters: { executivesSubTab: "roster" } }).views[2](),
      new RegExp(grant.toFixed(2) + "%"),
    );
  }
});

test("custom executive appointment stores 0.5% and 0.25% and issues matching cap-table shares", () => {
  for (const grant of [0.5, 0.25]) {
    let s = sandbox(grant === 0.5 ? 6201 : 6202);
    initExecSuite(s);
    const sharesBefore = capTable(s).totalShares;
    s = command(s, "sbCreateCustomExecutive", {
      mode: "appoint",
      name: grant === 0.5 ? "Half Point" : "Quarter Point",
      role: "COO",
      skill: 91,
      experience: 16,
      baseSalary: 1500,
      equityPct: String(grant),
      specialty: "Operations",
      formerStudio: "Warner Bros. Pictures",
    });

    const seat = s.execSuite.seats.COO;
    assert.equal(seat.equityPct, grant, "appointed seat must store " + grant);
    const holder = executiveHolder(s, seat.name);
    assert.ok(holder, "custom appointment must issue executive shares");
    assert.ok(holder.shares > 0);
    assert.ok(capTable(s).totalShares > sharesBefore);
    assert.equal(holder.pct, grant);

    const roster = office(s, { ...helpers, filters: { executivesSubTab: "roster" } }).views[2]();
    assert.match(roster, new RegExp(seat.name));
    assert.match(roster, new RegExp(grant.toFixed(2) + "%"));
  }
});

test("hire and funding-round parsers keep two-decimal equity instead of requiring whole numbers", () => {
  let s = sandbox(7301);
  initExecSuite(s);
  s = command(s, "sbCreateCustomExecutive", {
    mode: "pool",
    name: "Pool Quinn",
    role: "CMO",
    skill: 86,
    experience: 12,
    baseSalary: 1100,
    equityPct: "0.25",
    specialty: "Marketing",
    formerStudio: "Sony",
  });
  const cand = s.execSuite.candidates.find((c) => c.name === "Pool Quinn");
  assert.equal(cand.askEquityPct, 0.25);
  s = command(s, "hireExecutive", {
    candidateId: cand.id,
    role: "CMO",
    signingBonus: 0,
    equityPct: "0.25",
  });
  assert.equal(s.execSuite.seats.CMO.equityPct, 0.25);
  assert.equal(executiveHolder(s, "Pool Quinn").pct, 0.25);

  s = command(s, "raiseFundingRound", {
    roundType: "seed",
    investorName: "Fractional Ventures",
    equityPct: "12.5",
    amount: 4000,
  });
  const round = s.ownership.rounds.at(-1);
  assert.equal(round.equityPct, 12.5);
  const investor = capTable(s).rows.find((r) => r.name === "Fractional Ventures");
  assert.ok(investor);
  assert.equal(investor.pct, 12.5);
});
