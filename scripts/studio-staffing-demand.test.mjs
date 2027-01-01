import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  computeDepartmentWorkloads,
  computeCurrentDepartmentDemand,
  departmentOperationalEffects,
  updateSmoothedDepartmentDemand,
} from "../work/studio-empire/staffing.js";
import {
  DIVISION_STAFFING_DEMAND,
  DEMAND_SMOOTH_HALF_LIFE_DROP,
  DEMAND_SMOOTH_HALF_LIFE_RISE,
  SCALE_FLOOR_BY_RANK,
  studioScaleRank,
} from "../work/studio-empire/staffing-demand.js";
import {
  DISTRIBUTION_ARM_KIND,
  FACILITIES_KIND,
  FILM_FINANCE_KIND,
  GAMING_KIND,
  HOME_ENTERTAINMENT_KIND,
  INTERNATIONAL_SALES_KIND,
  IP_ARM_KIND,
  MARKETING_AGENCY_KIND,
  MUSIC_LABEL_KIND,
  POST_HOUSE_KIND,
  TALENT_AGENCY_KIND,
  TECH_KIND,
  TV_STUDIO_KIND,
  VENUES_KIND,
} from "../work/studio-empire/operating-division-benefits.js";
import { opexAndRestructuringPanel } from "../work/studio-empire/phase4c-ui.js";
import { money } from "../work/studio-empire/currency.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) => "<table>" + rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</table>",
  btn: (label, action, id = "") => '<button data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  form: (a, b, l) => '<form data-action="' + a + '">' + b + l + "</form>",
  field: (l, k) => "<label>" + l + '<input name="' + k + '"></label>',
  select: (l, k, opts) =>
    "<label>" + l + '<select name="' + k + '">' +
    opts.map((o) => {
      const [id, t] = Array.isArray(o) ? o : [o, o];
      return '<option value="' + id + '">' + t + "</option>";
    }).join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money,
};

function makeStudio(opts = {}, seed = 4401) {
  return create(
    {
      studio: "Demand Pictures",
      producer: "Austin Buhl",
      year: 2024,
      level: 1,
      cash: 250000,
      ...opts,
    },
    seed,
  );
}

function sourceAmount(workload, label) {
  return (workload.sources || []).filter((row) => row.label === label).reduce((n, row) => n + row.amount, 0);
}

test("division-kind demand adds steady load for each operating division and film labels", () => {
  const cases = [
    [TECH_KIND, "rd", "tech_ops"],
    [TV_STUDIO_KIND, "production", "marketing"],
    [POST_HOUSE_KIND, "production", "tech_ops"],
    [DISTRIBUTION_ARM_KIND, "distribution"],
    [IP_ARM_KIND, "legal_compliance", "marketing"],
    [VENUES_KIND, "marketing", "distribution"],
    [FACILITIES_KIND, "tech_ops", "corporate_admin"],
    [GAMING_KIND, "legal_compliance", "tech_ops"],
    [MARKETING_AGENCY_KIND, "marketing", "corporate_admin"],
    [MUSIC_LABEL_KIND, "marketing", "legal_compliance"],
    [HOME_ENTERTAINMENT_KIND, "distribution", "marketing"],
    [INTERNATIONAL_SALES_KIND, "distribution", "legal_compliance"],
    [TALENT_AGENCY_KIND, "legal_compliance", "production"],
    [FILM_FINANCE_KIND, "finance_accounting", "legal_compliance"],
  ];

  for (const kind of Object.keys(DIVISION_STAFFING_DEMAND)) {
    assert.ok(cases.some(([k]) => k === kind), "known kind is covered: " + kind);
  }

  for (const [kind, ...depts] of cases) {
    const s = makeStudio({ cash: 1_000_000 }, 4410);
    const before = computeCurrentDepartmentDemand(s);
    s.corporate = s.corporate || { subsidiaries: [] };
    s.corporate.subsidiaries = [
      ...(s.corporate.subsidiaries || []),
      { id: 99, name: "Named Division", kind, active: true, canBeFilmLabel: kind === DISTRIBUTION_ARM_KIND, canBeTvLabel: kind === TV_STUDIO_KIND || kind === DISTRIBUTION_ARM_KIND },
    ];
    const after = computeCurrentDepartmentDemand(s);
    for (const dept of depts) {
      assert.ok(
        after[dept].currentUnits > before[dept].currentUnits,
        kind + " raises " + dept + " (" + before[dept].currentUnits + " → " + after[dept].currentUnits + ")",
      );
      assert.ok(sourceAmount(after[dept], DIVISION_STAFFING_DEMAND[kind].label) > 0, kind + " listed on " + dept);
    }
  }

  const labeled = makeStudio({ cash: 1_000_000 }, 4411);
  const beforeProd = computeCurrentDepartmentDemand(labeled).production.currentUnits;
  labeled.corporate.subsidiaries = [{ id: 3, name: "North Label", kind: "Imprint", active: true, canBeFilmLabel: true, canBeTvLabel: true }];
  const afterLabel = computeCurrentDepartmentDemand(labeled);
  assert.ok(afterLabel.production.currentUnits > beforeProd);
  assert.ok(afterLabel.marketing.currentUnits > 0);
  assert.ok(sourceAmount(afterLabel.production, "Film label") > 0);
});

test("idle R&D stays meaningful when a Technology & R&D Division is owned and no research is running", () => {
  const bare = makeStudio({ cash: 1_000_000 }, 4420);
  const withTech = makeStudio({ cash: 1_000_000 }, 4420);
  withTech.corporate.subsidiaries = [
    { id: 7, name: "Any Tech Name", kind: TECH_KIND, active: true, canBeFilmLabel: false, canBeTvLabel: false },
  ];
  withTech.startup = withTech.startup || {};
  withTech.startup.lifecycle = { ...(withTech.startup.lifecycle || {}), highestStageRank: 3, stage: "mid_major" };

  const bareRd = computeDepartmentWorkloads(bare).rd;
  const techRd = computeDepartmentWorkloads(withTech).rd;
  const techOps = computeDepartmentWorkloads(withTech).tech_ops;
  assert.equal(Object.values(withTech.novux?.techs || {}).filter((t) => t.researching).length, 0);
  assert.ok(bareRd.recommendedStaff <= 2, "studio without a tech division stays lean on idle R&D");
  assert.ok(techRd.currentUnits >= 1.5, "tech division keeps idle R&D load");
  assert.ok(techRd.recommendedStaff >= 5 && techRd.recommendedStaff <= 16, "mid-size idle R&D staff stays in a reasonable range, got " + techRd.recommendedStaff);
  assert.ok(techOps.recommendedStaff >= 4 && techOps.recommendedStaff <= 16, "mid-size idle Tech Ops staff stays in a reasonable range, got " + techOps.recommendedStaff);
  assert.ok(sourceAmount(techRd, "Tech & R&D Division") > 0);
});

test("owned assets, library size, and IP licenses add baseline demand", () => {
  const s = makeStudio({ cash: 1_000_000 }, 4430);
  const before = computeCurrentDepartmentDemand(s);

  s.realEstate = s.realEstate || { assets: [] };
  s.realEstate.assets = [
    { id: 1, type: "studio_supercomputer", ownership: "Owned", status: "Operational" },
    { id: 2, type: "virtual_production", ownership: "Owned", status: "Operational" },
    { id: 3, type: "hollywood_studios_lot", ownership: "Owned", status: "Operational" },
  ];
  s.novux = s.novux || { techs: {}, licenses: [] };
  s.novux.techs = {
    ...(s.novux.techs || {}),
    novux_sphere: { unlocked: true },
    extra_a: { unlocked: true },
    extra_b: { unlocked: true },
    extra_c: { unlocked: true },
  };
  s.films = [
    ...(s.films || []),
    { id: 11, title: "Catalog One", stage: "Library" },
    { id: 12, title: "Catalog Two", stage: "Library" },
    { id: 13, title: "Catalog Three", stage: "Library" },
  ];
  s.ipPortfolio = {
    entries: [
      {
        id: 1,
        title: "Hero IP",
        licenses: [{ id: "lic1", active: true, endWeek: (s.week || 0) + 40 }],
      },
    ],
  };

  const after = computeCurrentDepartmentDemand(s);
  assert.ok(after.rd.currentUnits > before.rd.currentUnits, "assets and unlocked tech raise R&D");
  assert.ok(after.tech_ops.currentUnits > before.tech_ops.currentUnits, "assets raise Tech Ops");
  assert.ok(sourceAmount(after.rd, "Moonshot facilities") > 0);
  assert.ok(sourceAmount(after.rd, "R&D labs") > 0);
  assert.ok(sourceAmount(after.rd, "Unlocked tech") > 0.5, "unlocked tech weighs more than the old 0.5 maintenance tick");
  assert.ok(sourceAmount(after.tech_ops, "Studio lots") > 0);
  assert.ok(after.distribution.currentUnits > before.distribution.currentUnits);
  assert.ok(after.legal_compliance.currentUnits > before.legal_compliance.currentUnits);
  assert.ok(sourceAmount(after.legal_compliance, "Library") > 0);
  assert.ok(sourceAmount(after.marketing, "IP licenses") > 0);
});

test("company-scale floor lifts large studios and stays low for startups", () => {
  const startup = makeStudio({ startPreset: "bootstrapped", cash: 0 }, 4440);
  startup.startup = startup.startup || {};
  startup.startup.lifecycle = { highestStageRank: 0, stage: "pre_seed" };
  const startupDemand = computeCurrentDepartmentDemand(startup);
  assert.equal(studioScaleRank(startup), 0);
  assert.equal(sourceAmount(startupDemand.marketing, "Scale floor"), 0);
  assert.ok(startupDemand.marketing.currentUnits < 0.2);
  assert.ok(startupDemand.rd.currentUnits < 0.2);

  const major = makeStudio({ cash: 1_000_000 }, 4441);
  major.startup = major.startup || {};
  major.startup.lifecycle = { highestStageRank: 4, stage: "conglomerate" };
  const majorDemand = computeCurrentDepartmentDemand(major);
  assert.equal(studioScaleRank(major), 4);
  major.opex.officeTier = "worldwide_hq";
  delete major.startup.lifecycle;
  assert.equal(studioScaleRank(major), 4, "Worldwide Headquarters stays at the capped scale rank");
  assert.equal(sourceAmount(majorDemand.marketing, "Scale floor"), SCALE_FLOOR_BY_RANK[4].marketing);
  assert.ok(majorDemand.marketing.currentUnits > startupDemand.marketing.currentUnits);
  assert.ok(majorDemand.distribution.currentUnits > startupDemand.distribution.currentUnits);
  assert.ok(majorDemand.legal_compliance.currentUnits > 0);
});

test("smoothed demand rises faster than it falls and recommended staff follows the smoothed value", () => {
  const s = makeStudio({ cash: 1_000_000 }, 4450);
  const idle = computeDepartmentWorkloads(s).production;
  assert.equal(idle.smoothedUnits, idle.currentUnits);
  updateSmoothedDepartmentDemand(s);

  s.films = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, title: "Shoot " + i, stage: "Filming" }));
  const spiked = computeCurrentDepartmentDemand(s).production.currentUnits;
  assert.ok(spiked > idle.currentUnits + 10);

  const afterRise = computeDepartmentWorkloads(s).production;
  const riseDelta = afterRise.smoothedUnits - idle.smoothedUnits;
  assert.ok(afterRise.smoothedUnits > idle.smoothedUnits);
  assert.equal(afterRise.smoothedUnits, afterRise.currentUnits, "rises apply immediately");
  assert.equal(afterRise.units, afterRise.smoothedUnits);
  assert.equal(afterRise.recommendedStaff, Math.max(2, Math.round(afterRise.smoothedUnits * 4.5)));

  s.films = [];
  const droppedCurrent = computeCurrentDepartmentDemand(s).production.currentUnits;
  s.week += 1;
  updateSmoothedDepartmentDemand(s);
  const afterDrop = computeDepartmentWorkloads(s).production;
  const dropDelta = afterRise.smoothedUnits - afterDrop.smoothedUnits;
  assert.ok(afterDrop.smoothedUnits > droppedCurrent, "demand does not crash in one week");
  assert.ok(dropDelta < riseDelta, "drops decay slower than rises (half-life " + DEMAND_SMOOTH_HALF_LIFE_DROP + " vs immediate rise)");
  assert.ok(DEMAND_SMOOTH_HALF_LIFE_RISE < DEMAND_SMOOTH_HALF_LIFE_DROP);
});

test("smoothed demand is save-compatible and initializes from current load", () => {
  let s = makeStudio({ cash: 1_000_000 }, 4460);
  s.corporate.subsidiaries = [
    { id: 4, name: "House Tech", kind: TECH_KIND, active: true, canBeFilmLabel: false, canBeTvLabel: false },
  ];
  delete s.opex.smoothedDemand;
  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  assert.ok(loaded.opex.smoothedDemand);
  const wl = computeDepartmentWorkloads(loaded);
  assert.equal(wl.rd.smoothedUnits, wl.rd.currentUnits);
  assert.ok(loaded.opex.smoothedDemand.units.rd > 0);

  loaded.opex.smoothedDemand.units.rd = 9.4;
  loaded.opex.smoothedDemand.week = loaded.week || 0;
  const restored = migrate(JSON.parse(JSON.stringify(loaded)));
  const again = computeDepartmentWorkloads(restored);
  assert.equal(again.rd.smoothedUnits, 9.4);
  assert.equal(again.rd.currentUnits, wl.rd.currentUnits);
});

test("suspended departments skip the scale floor and keep zero effectiveness", () => {
  let s = makeStudio({ cash: 1_000_000 }, 4470);
  s.startup = s.startup || {};
  s.startup.lifecycle = { highestStageRank: 4, stage: "conglomerate" };
  s = command(s, "setDepartmentStaffing", { departmentId: "marketing", headcount: 12, staffingModel: "in_house" });
  const active = computeCurrentDepartmentDemand(s).marketing;
  assert.ok(sourceAmount(active, "Scale floor") > 0);

  s = command(s, "updateDepartment", { departmentId: "marketing", mode: "suspend" });
  const suspended = computeCurrentDepartmentDemand(s).marketing;
  assert.equal(sourceAmount(suspended, "Scale floor"), 0);
  assert.ok(suspended.currentUnits < active.currentUnits);
  assert.equal(departmentOperationalEffects(s).byDept.marketing.effectivenessPct, 0);
  assert.equal(departmentOperationalEffects(s).byDept.marketing.suspended, true);
});

test("department demand breakdown stays behind Why? and does not add table columns", () => {
  const s = makeStudio({ cash: 1_000_000 }, 4480);
  s.corporate.subsidiaries = [
    { id: 8, name: "Quiet Tech", kind: TECH_KIND, active: true, canBeFilmLabel: false, canBeTvLabel: false },
  ];
  const closed = opexAndRestructuringPanel(s, helpers, { opexSubTab: "departments" });
  assert.match(closed, /data-dept-why="rd"/);
  assert.match(closed, /aria-label="Why this demand for R&amp;D"|aria-label="Why this demand for R&D"/);
  assert.match(closed, />\?</);
  assert.match(closed, /Idle \/ Baseline/);
  assert.match(closed, /dept-demand-label/);
  assert.doesNotMatch(closed, /dept-demand-pop/);
  assert.equal((closed.match(/<th>/g) || []).length, 7);

  const open = opexAndRestructuringPanel(s, helpers, { opexSubTab: "departments", deptDemandOpen: "rd" });
  assert.match(open, /dept-demand-pop/);
  assert.match(open, /Tech &amp; R&amp;D Division|Tech & R&D Division/);
  assert.match(open, /smoothed/);
  assert.equal((open.match(/<th>/g) || []).length, 7);

  const css = readFileSync(new URL("../work/studio-empire/style.css", import.meta.url), "utf8");
  assert.match(css, /\.dept-demand-pop \{[^}]*position: absolute;/);
  assert.match(css, /\.dept-demand-pop \{[^}]*min-width: 220px;/);
  assert.match(css, /\.dept-demand-label \{[^}]*max-width: 100%;/);
});
