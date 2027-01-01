import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  MAX_DEPT_HEADCOUNT,
  AUTO_VP_THRESHOLD,
  DEPARTMENT_SPECS,
  OFFICE_TIERS,
  OFFICE_TIER_ORDER,
  initOpex,
  workforceSummary,
  computeOpexBreakdown,
  departmentOperationalEffects,
  previewDepartmentStaffing,
  setDepartmentStaffing,
  adjustDepartmentHeadcount,
  updateDepartment,
} from "../work/studio-empire/opex.js";
import { buildExecutiveOrgChart } from "../work/studio-empire/management.js";
import { captureAnnualArchive } from "../work/studio-empire/archives.js";
import { interest } from "../work/studio-empire/finance.js";
import { startResearch, licenseTechToRival } from "../work/studio-empire/novux.js";
import { networkWeek } from "../work/studio-empire/network.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { studioScaleRank } from "../work/studio-empire/staffing-demand.js";
import { getVenueAndHrModifiers } from "../work/studio-empire/corporate-life.js";
import { opexAndRestructuringPanel } from "../work/studio-empire/phase4c-ui.js";
import { money } from "../work/studio-empire/currency.js";

function makeStudio(opts = {}, seed = 9001) {
  return create(
    {
      studio: "Apex Pictures",
      producer: "Jordan Vance",
      year: 2020,
      level: 1,
      cash: 250000,
      ...opts,
    },
    seed,
  );
}

test("1. Solo $0 bootstrapped founder starts with 0 dept staff, 0 VPs, 1 total employee, $0 burn, and can develop a film", () => {
  let s = create(
    { studio: "Garage Indie", producer: "Samira Cole", year: 2020, level: 1, startPreset: "bootstrapped" },
    9101,
  );
  const wf = workforceSummary(s);
  const b = computeOpexBreakdown(s);
  assert.equal(wf.departmentStaff, 0);
  assert.equal(wf.departmentHeads, 0);
  assert.equal(wf.executives, 0);
  assert.equal(wf.president, 1);
  assert.equal(wf.totalEmployees, 1);
  assert.equal(wf.outsourcedContractors, 0);
  assert.equal(b.directChargedWeekly, 0);

  // Solo founder can create and write a first project without hiring anyone
  s = command(s, "create", { title: "First Feature", genre: "Drama", rating: "R", hook: "Original", premise: "A solo indie film.", budget: 500 });
  assert.equal(s.films.length, 1);
  s = command(s, "advance", { weeks: 1 });
  assert.equal(workforceSummary(s).totalEmployees, 1);
});

test("2. Flexible headcount controls (+1/-1, direct numeric entry, 1000 cap) and L0-L4 save migration", () => {
  let s = makeStudio({}, 9102);

  // Individual +1 and -1 adjustments
  const beforeProd = s.opex.departments.production.headcount;
  s = command(s, "adjustDepartmentHeadcount", { departmentId: "production", delta: 1 });
  assert.equal(s.opex.departments.production.headcount, beforeProd + 1);
  s = command(s, "adjustDepartmentHeadcount", { departmentId: "production", delta: -1 });
  assert.equal(s.opex.departments.production.headcount, beforeProd);

  // Direct numeric entry up to 1000 cap
  s = command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: 150 });
  assert.equal(s.opex.departments.marketing.headcount, 150);
  s = command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: MAX_DEPT_HEADCOUNT });
  assert.equal(s.opex.departments.marketing.headcount, 1000);
  assert.equal(MAX_DEPT_HEADCOUNT, 1000);

  // Rejects values above 1000 or below 0
  assert.throws(() => command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: 1001 }));
  assert.throws(() => command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: -1 }));

  // Clean L0-L4 legacy save migration preserving exact headcount
  const legacy = makeStudio({}, 9103);
  legacy.opex.departments = {
    corporate_admin: { id: "corporate_admin", level: 2, outsourced: false, suspended: false },
    production: { id: "production", level: 3, outsourced: false, suspended: false },
    marketing: { id: "marketing", level: 1, outsourced: true, suspended: false },
    hr: { id: "hr", level: 0, outsourced: false, suspended: false },
  };
  initOpex(legacy);
  assert.equal(legacy.opex.departments.corporate_admin.headcount, 6); // 2 * 3
  assert.equal(legacy.opex.departments.production.headcount, 18); // 3 * 6
  assert.equal(legacy.opex.departments.marketing.headcount, 5); // 1 * 5
  assert.equal(legacy.opex.departments.marketing.staffingModel, "outsourced");
  assert.equal(legacy.opex.departments.hr.headcount, 0);
  assert.equal("level" in legacy.opex.departments.production, false);

  // Migration is idempotent
  const snap1 = JSON.stringify(legacy.opex);
  initOpex(legacy);
  assert.equal(JSON.stringify(legacy.opex), snap1);
});

test("3. Automatic VP threshold (>4 staff adds paid VP; <=4 removes VP with VP-tier severance; no phantom VPs)", () => {
  let s = makeStudio({ cash: 500000 }, 9104);
  // Zero out all departments first to isolate Marketing cleanly
  for (const spec of DEPARTMENT_SPECS) {
    s.opex.departments[spec.id].headcount = 0;
  }

  const cases = [
    [0, 0, 0],
    [1, 0, 1],
    [4, 0, 4],
    [5, 1, 6],
    [100, 1, 101],
    [500, 1, 501],
    [1000, 1, 1001],
  ];

  for (const [staff, expectedVp, expectedDeptEmp] of cases) {
    s = command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: staff, staffingModel: "in_house" });
    const row = workforceSummary(s).byDepartment.find((d) => d.id === "marketing");
    assert.equal(row.inHouseStaff, staff, "inHouseStaff for " + staff);
    assert.equal(row.vpCount, expectedVp, "VP count for " + staff);
    assert.equal(row.deptEmployees, expectedDeptEmp, "deptEmployees for " + staff);

    const orgRow = buildExecutiveOrgChart(s).departmentHeads.find((d) => d.id === "marketing");
    assert.equal(orgRow.hasVp, expectedVp === 1);
    if (expectedVp === 0) {
      assert.doesNotMatch(orgRow.headTitle, /^VP,/);
    } else {
      assert.match(orgRow.headTitle, /^VP, Marketing/);
      assert.equal(orgRow.reportsTo, "CMO");
    }
  }

  // Verify VP salary is added at 5 staff vs 4 staff
  s = command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: 4 });
  const costAt4 = computeOpexBreakdown(s).departmentRows.find((d) => d.id === "marketing");
  assert.equal(costAt4.weeklyVpCost, 0);

  const previewTo5 = previewDepartmentStaffing(s, { departmentId: "marketing", headcount: 5 });
  assert.equal(previewTo5.vpAdded, true);
  assert.ok(previewTo5.weeklyDelta > 2, "Crossing 4->5 adds staff + VP salary");

  s = command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: 5 });
  const costAt5 = computeOpexBreakdown(s).departmentRows.find((d) => d.id === "marketing");
  assert.ok(costAt5.weeklyVpCost >= 5, "VP salary reflects senior tier");

  // Downsizing 5 -> 4 removes VP and charges VP-tier severance
  const previewTo4 = previewDepartmentStaffing(s, { departmentId: "marketing", headcount: 4 });
  assert.equal(previewTo4.vpRemoved, true);
  assert.ok(previewTo4.vpSeverance > previewTo4.staffSeverance, "VP severance reflects senior compensation");
  assert.equal(previewTo4.severanceCost, previewTo4.staffSeverance + previewTo4.vpSeverance);

  const cashBefore = s.cash;
  const moraleBefore = s.opex.morale;
  s = command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: 4 });
  assert.equal(s.cash, cashBefore - previewTo4.severanceCost);
  assert.ok(s.opex.morale < moraleBefore, "Layoff + VP removal lowers morale");
  assert.equal(workforceSummary(s).byDepartment.find((d) => d.id === "marketing").hasVp, false);
});

test("4. Single authoritative workforceSummary matches across payroll, org chart, annual archives, and history (contractors separate)", () => {
  let s = makeStudio({ cash: 1000000 }, 9105);
  // Set 19 staff in each of 10 departments = 190 staff + 10 auto VPs
  for (const spec of DEPARTMENT_SPECS) {
    s = command(s, "setDepartmentStaffing", {
      departmentId: spec.id,
      headcount: 19,
      staffingModel: "in_house",
      workArrangement: "hybrid",
    });
  }
  // Add 10 outsourced contractors via Hybrid in Marketing (10 in-house + 10 contractors = 20 total in Marketing, still 10 in-house -> 1 VP)
  s = command(s, "setDepartmentStaffing", {
    departmentId: "marketing",
    headcount: 20,
    staffingModel: "hybrid",
  });
  // Dept staff = 9*19 + 10 = 181, Auto VPs = 10, Contractors = 10

  // Hire 2 C-Suite executives
  const cands = s.execSuite.candidates;
  const cfo = cands.find((c) => c.role === "CFO");
  const coo = cands.find((c) => c.role === "COO");
  if (cfo) s = command(s, "hireExecutive", { candidateId: cfo.id, role: "CFO", baseSalary: cfo.askSalary });
  if (coo) s = command(s, "hireExecutive", { candidateId: coo.id, role: "COO", baseSalary: coo.askSalary });

  const wf = workforceSummary(s);
  assert.equal(wf.departmentStaff, 181);
  assert.equal(wf.departmentHeads, 10);
  assert.equal(wf.president, 1);
  assert.equal(wf.outsourcedContractors, 10);
  assert.equal(wf.totalEmployees, wf.departmentStaff + wf.departmentHeads + wf.executives + wf.president);
  assert.equal(wf.totalWorkforce, wf.totalEmployees + wf.outsourcedContractors);

  // Matches OpEx breakdown
  const opexB = computeOpexBreakdown(s);
  assert.equal(opexB.totalHeadcount, wf.totalEmployees);
  assert.equal(opexB.workforce.outsourcedContractors, 10);

  // Matches Org Chart
  const org = buildExecutiveOrgChart(s);
  assert.equal(org.workforce.totalEmployees, wf.totalEmployees);
  assert.equal(org.workforce.departmentHeads, wf.departmentHeads);

  // Matches Annual Archive snapshot
  const archive = captureAnnualArchive(s);
  assert.equal(archive.workforce.totalEmployees, wf.totalEmployees);
  assert.equal(archive.workforce.outsourcedContractors, 10);
  assert.ok(Number.isFinite(archive.financials.opex) && archive.financials.opex > 0);

  // Matches weekly opex.history record after ticking a week
  s = command(s, "advance", { weeks: 1 });
  const lastHist = s.opex.history.at(-1);
  assert.equal(lastHist.totalEmployees, wf.totalEmployees);
  assert.equal(lastHist.outsourcedContractors, 10);
});

test("5. Meaningful operational benefits across all 10 departments, dynamic workload scaling, and diminishing returns", () => {
  // Compare unstaffed vs well-staffed studio on identical real mechanics
  const base = makeStudio({ cash: 500000 }, 9106);
  for (const spec of DEPARTMENT_SPECS) base.opex.departments[spec.id].headcount = 0;
  base.debt = 50000;

  const staffed = structuredClone(base);
  for (const spec of DEPARTMENT_SPECS) {
    staffed.opex.departments[spec.id].headcount = 25;
    staffed.opex.departments[spec.id].workArrangement = "remote";
  }

  const fx0 = departmentOperationalEffects(base);
  const fx1 = departmentOperationalEffects(staffed);

  // Every single one of the 10 departments produces real non-zero effectiveness when staffed
  for (const spec of DEPARTMENT_SPECS) {
    assert.equal(fx0.byDept[spec.id].effectivenessPct, 0, spec.id + " unstaffed = 0%");
    assert.ok(fx1.byDept[spec.id].effectivenessPct > 50, spec.id + " staffed > 50%");
  }

  // Finance & Accounting genuinely lowers weekly loan interest
  assert.ok(interest(staffed) < interest(base), "Finance & Accounting lowers loan interest");

  // R&D genuinely discounts research cost
  const cash0 = base.cash;
  const cash1 = staffed.cash;
  startResearch(base, "novux_audio", (st, _f, _l, amt) => { st.cash += amt; }, base.cash);
  startResearch(staffed, "novux_audio", (st, _f, _l, amt) => { st.cash += amt; }, staffed.cash);
  assert.ok(cash1 - staffed.cash < cash0 - base.cash, "R&D discounts research project cost");

  // Tech Ops genuinely boosts rival tech licensing fee
  base.novux = base.novux || { techs: {}, licenses: [], totalLicensingRevenue: 0, nextLicenseId: 1 };
  staffed.novux = staffed.novux || { techs: {}, licenses: [], totalLicensingRevenue: 0, nextLicenseId: 1 };
  base.novux.techs.novux_render = { unlocked: true, level: 1, researching: false, weeksLeft: 0 };
  staffed.novux.techs.novux_render = { unlocked: true, level: 1, researching: false, weeksLeft: 0 };
  const lic0 = licenseTechToRival(base, { techId: "novux_render" }, () => {});
  const lic1 = licenseTechToRival(staffed, { techId: "novux_render" }, () => {});
  assert.ok(lic1.upfrontFee > lic0.upfrontFee, "Tech Ops boosts rival tech licensing upfront fee");

  // Streaming Ops genuinely reduces churn and improves satisfaction
  for (const st of [base, staffed]) {
    st.empire = st.empire || {};
    st.empire.service = {
      name: "TestStream",
      launch: 0,
      price: 12,
      marketing: 500,
      content: 500,
      territories: 2,
      subs: 500000,
      reputation: 60,
      leases: [],
      lost: 0,
      peak: 500000,
      weekly: [],
      history: [],
    };
  }
  networkWeek(base, () => {});
  networkWeek(staffed, () => {});
  assert.ok(staffed.empire.service.churn < base.empire.service.churn, "Streaming Ops lowers subscriber churn");
  assert.ok(staffed.empire.service.satisfaction >= base.empire.service.satisfaction, "Streaming Ops boosts platform satisfaction");

  // Diminishing returns: 500 marketers is strictly bounded and marginal gain from 50->500 is tiny compared to 0->50
  const m0 = makeStudio({}, 9107);
  m0.opex.departments.marketing.headcount = 0;
  const m50 = structuredClone(m0);
  m50.opex.departments.marketing.headcount = 50;
  m50.opex.departments.marketing.workArrangement = "remote";
  const m500 = structuredClone(m0);
  m500.opex.departments.marketing.headcount = 500;
  m500.opex.departments.marketing.workArrangement = "remote";

  const lift0 = departmentOperationalEffects(m0).marketingLift;
  const lift50 = departmentOperationalEffects(m50).marketingLift;
  const lift500 = departmentOperationalEffects(m500).marketingLift;
  assert.equal(lift0, 0);
  assert.ok(lift50 > 0.12 && lift50 < 0.18);
  assert.ok(lift500 <= 0.18, "500 marketers remains strictly bounded <= +18%");
  assert.ok(lift500 - lift50 < (lift50 - lift0) * 0.25, "Strong diminishing returns between 50 and 500 marketers");

  // Dynamic workload: conglomerate slate requires much higher staffing than 1-film indie
  const indie = makeStudio({}, 9108);
  indie.opex.departments.production.headcount = 10;
  indie.films = [{ id: 1, title: "Indie", stage: "Filming" }];

  const conglom = makeStudio({}, 9108);
  conglom.opex.departments.production.headcount = 10;
  conglom.films = Array.from({ length: 15 }, (_, i) => ({ id: i + 1, title: "Film " + i, stage: "Filming" }));
  conglom.television = { series: Array.from({ length: 10 }, (_, i) => ({ id: i + 1, title: "TV " + i, status: "In Production" })) };

  const indieProd = departmentOperationalEffects(indie).byDept.production;
  const conglomProd = departmentOperationalEffects(conglom).byDept.production;
  assert.ok(conglomProd.recommendedStaff > indieProd.recommendedStaff * 4, "Conglomerate workload demands far larger team");
  assert.ok(conglomProd.effectivenessPct < indieProd.effectivenessPct, "Same 10 staff is far less effective under conglomerate workload");
});

test("6. Outsourcing trade-offs, work arrangements (office capacity), and department suspension", () => {
  let s = makeStudio({ cash: 500000 }, 9109);
  s = command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: 20, staffingModel: "in_house", workArrangement: "remote" });
  const inHouseCost = computeOpexBreakdown(s).departmentRows.find((d) => d.id === "marketing").weeklyCost;
  const inHouseEff = departmentOperationalEffects(s).byDept.marketing.effectivenessPct;

  s = command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: 20, staffingModel: "outsourced", workArrangement: "remote" });
  const outCost = computeOpexBreakdown(s).departmentRows.find((d) => d.id === "marketing").weeklyCost;
  const outEff = departmentOperationalEffects(s).byDept.marketing.effectivenessPct;
  assert.ok(outCost < inHouseCost, "Outsourcing reduces weekly payroll cost");
  assert.ok(outEff < inHouseEff, "Outsourcing introduces realistic effectiveness trade-off");
  assert.equal(workforceSummary(s).byDepartment.find((d) => d.id === "marketing").contractors, 20);
  assert.equal(workforceSummary(s).byDepartment.find((d) => d.id === "marketing").inHouseStaff, 0);

  // Office capacity: overcrowded in-office reduces effectiveness; switching to remote removes overcrowding
  let crowded = makeStudio({ cash: 500000 }, 9110);
  crowded.opex.officeTier = "shared"; // 30 seats
  crowded = command(crowded, "setDepartmentStaffing", { departmentId: "production", headcount: 80, staffingModel: "in_house", workArrangement: "in_office" });
  assert.equal(workforceSummary(crowded).overcrowded, true);
  assert.ok(departmentOperationalEffects(crowded).crowdMult < 1, "Overcrowded office applies effectiveness drag");

  crowded = command(crowded, "setDepartmentStaffing", { departmentId: "production", headcount: 80, staffingModel: "in_house", workArrangement: "remote" });
  assert.equal(workforceSummary(crowded).overcrowded, false, "Remote arrangement relieves office seating pressure");

  // Suspending a nonessential department drops effectiveness to 0% and cuts cost; essential cannot be suspended
  s = command(s, "updateDepartment", { departmentId: "marketing", mode: "suspend" });
  assert.equal(departmentOperationalEffects(s).byDept.marketing.effectivenessPct, 0);
  assert.ok(computeOpexBreakdown(s).departmentRows.find((d) => d.id === "marketing").weeklyCost < outCost);
  assert.throws(() => command(s, "updateDepartment", { departmentId: "corporate_admin", mode: "suspend" }));
});

const opexHelpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) =>
    '<div class="stats">' +
    rows.map(([k, v]) => "<div><small>" + k + "</small><b>" + v + "</b></div>").join("") +
    "</div>",
  table: (h, rows) =>
    "<table>" + rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</table>",
  btn: (l) => "<button>" + l + "</button>",
  form: (_a, b, l) => "<form>" + b + l + "</form>",
  field: (l) => "<label>" + l + "</label>",
  select: (l, k, opts = []) =>
    "<label>" +
    l +
    '<select name="' +
    k +
    '">' +
    opts
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return '<option value="' + id + '">' + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money,
};

test("7. Worldwide Headquarters upgrades from Global Campus, seats 10,000, and existing saves still load", () => {
  assert.equal(OFFICE_TIER_ORDER.at(-1), "worldwide_hq");
  assert.equal(OFFICE_TIERS.worldwide_hq.label, "Worldwide Headquarters");
  assert.equal(OFFICE_TIERS.worldwide_hq.maxHeadcount, 10000);
  assert.equal(OFFICE_TIERS.worldwide_hq.weeklyCost, 1000);
  assert.equal(OFFICE_TIERS.worldwide_hq.upgradeCost, 15000);

  let s = makeStudio({ cash: 250000 }, 9111);
  s = command(s, "setOfficeTier", { targetTier: "global_campus" });
  assert.equal(s.opex.officeTier, "global_campus");
  assert.equal(workforceSummary(s).officeCapacity, 3000);

  const cashBefore = s.cash;
  s = command(s, "setOfficeTier", { targetTier: "worldwide_hq" });
  assert.equal(s.opex.officeTier, "worldwide_hq");
  assert.equal(workforceSummary(s).officeCapacity, 10000);
  assert.equal(workforceSummary(s).officeLabel, "Worldwide Headquarters");
  assert.ok(s.cash < cashBefore, "Worldwide Headquarters upgrade charges the move-in cost");
  assert.ok(
    s.ledger.some((row) => String(row[1]).includes("Office Upgrade · Worldwide Headquarters")),
    "ledger records the Worldwide Headquarters upgrade",
  );

  s.startup = s.startup || {};
  delete s.startup.lifecycle;
  assert.equal(studioScaleRank(s), 4, "Worldwide Headquarters uses the capped conglomerate scale rank");
  assert.equal(getVenueAndHrModifiers(s).campusVenueDiscount, 0.45);

  s = command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: 1000, staffingModel: "in_house", workArrangement: "in_office" });
  const wfHq = workforceSummary(s);
  const deptHtml = opexAndRestructuringPanel(s, opexHelpers, { opexSubTab: "departments" });
  assert.match(deptHtml, /Headcount \(0–1000\)/);
  assert.match(deptHtml, /max="1000"/);
  assert.match(deptHtml, /1,000 emp \+ 1 VP \(1,001 total\)/);
  assert.match(
    deptHtml,
    new RegExp(wfHq.totalEmployees.toLocaleString("en-US").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  );
  assert.match(
    deptHtml,
    new RegExp(
      wfHq.onSiteHeadcount.toLocaleString("en-US").replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
        "/" +
        wfHq.officeCapacity.toLocaleString("en-US").replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
        " on-site",
    ),
  );
  assert.doesNotMatch(deptHtml, /\d{4,}\/\d{4,} on-site/);
  const officeHtml = opexAndRestructuringPanel(s, opexHelpers, { opexSubTab: "restructuring" });
  assert.match(officeHtml, /Worldwide Headquarters/);
  assert.match(officeHtml, /10,000 seats/);
  assert.match(officeHtml, /opex-office-card/);
  assert.match(officeHtml, /\/10,000 on-site/);

  const savedWorldwide = migrate(parseSaveFile(serializeSaveFile(s, 0), 0).state);
  assert.equal(savedWorldwide.opex.officeTier, "worldwide_hq");
  assert.equal(workforceSummary(savedWorldwide).officeCapacity, 10000);

  // Existing Global Campus saves keep their office and prior 500-person departments.
  let legacy = makeStudio({ cash: 250000 }, 9112);
  legacy = command(legacy, "setOfficeTier", { targetTier: "global_campus" });
  legacy = command(legacy, "setDepartmentStaffing", { departmentId: "marketing", headcount: 500 });
  const loadedLegacy = migrate(parseSaveFile(serializeSaveFile(legacy, 0), 0).state);
  assert.equal(loadedLegacy.opex.officeTier, "global_campus");
  assert.equal(loadedLegacy.opex.departments.marketing.headcount, 500);
  assert.equal(workforceSummary(loadedLegacy).officeCapacity, 3000);

  // Consolidation from Worldwide Headquarters back to Global Campus still works.
  s = command(s, "setOfficeTier", { targetTier: "global_campus" });
  assert.equal(s.opex.officeTier, "global_campus");
  assert.equal(workforceSummary(s).officeCapacity, 3000);
  assert.ok(
    s.ledger.some((row) => String(row[1]).includes("Office Consolidation Exit Fee · Global Conglomerate Campus")),
    "downgrade from Worldwide Headquarters records a consolidation exit fee",
  );
});
