import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  FOUNDED_SUBSIDIARY_KINDS,
  LEGACY_FOUNDED_SUBSIDIARY_KINDS,
  OPERATING_DIVISION_SUBSIDIARY_KINDS,
  resolveFoundedSubsidiaryKind,
  subsidiaryCanBeFilmLabel,
} from "../work/studio-empire/corporate.js";
import { filmSubsidiaryPanel, subsidiaryPickerField } from "../work/studio-empire/corporate-ui.js";
import { initExecSuite, subsidiarySeatRole } from "../work/studio-empire/executives-p4c.js";
import { execSuiteWeeklyBaseSalary } from "../work/studio-empire/executives-p4c.js";
import { acquisitionsPanel } from "../work/studio-empire/corporate-ui.js";
import { distributionPanel, setDistributionTab } from "../work/studio-empire/distribution-ui.js";
import { listAgreements } from "../work/studio-empire/distribution.js";
import { office } from "../work/studio-empire/empire-ui.js";
import { money } from "../work/studio-empire/currency.js";

const NEW_KINDS = [
  "Distribution Arm",
  "Television Studio",
  "Animation Studio",
  "Prestige / Arthouse Label",
  "Genre / Horror Label",
  "Documentary & Non-Fiction Label",
  "International / Co-Production Arm",
  "Streaming & Digital Studio",
  "IP, Licensing & Consumer Products Arm",
  "Entertainment & Venues Division",
  "Technology & R&D Division",
  "Studio Facilities & Lots Division",
  "Interactive & Gaming Division",
  "Post-Production & VFX House",
  "Marketing & Publicity Agency",
  "Music & Soundtrack Label",
  "Home Entertainment Division",
  "International Sales Agency",
  "Talent & Casting Agency",
  "Film Finance Arm",
];

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) => "<table>" + rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</table>",
  btn: (label, action, id = "") => "<button data-action=\"" + action + "\" data-id=\"" + id + "\">" + label + "</button>",
  form: (a, b, l) => "<form data-action=\"" + a + "\">" + b + l + "</form>",
  field: (l, k) => "<label>" + l + "<input name=\"" + k + "\"></label>",
  select: (l, k, opts) =>
    "<label>" + l + "<select name=\"" + k + "\">" +
    opts.map((o) => {
      const [id, t] = Array.isArray(o) ? o : [o, o];
      return "<option value=\"" + id + "\">" + t + "</option>";
    }).join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money,
  go: () => "",
  filmLink: () => "",
};

const fresh = () =>
  create(
    {
      studio: "Conglomerate Pictures",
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

test("legacy subsidiary type IDs stay valid and unknown kinds still fall back to Imprint", () => {
  for (const kind of LEGACY_FOUNDED_SUBSIDIARY_KINDS) {
    assert.equal(resolveFoundedSubsidiaryKind(kind), kind);
    assert.ok(FOUNDED_SUBSIDIARY_KINDS.includes(kind));
  }
  assert.equal(resolveFoundedSubsidiaryKind("Animation"), "Animation");
  assert.equal(resolveFoundedSubsidiaryKind("Not A Real Kind"), "Imprint");
  let s = fresh();
  s = command(s, "createSubsidiary", { name: "Legacy Imprint", kind: "Imprint" });
  s = command(s, "createSubsidiary", { name: "Legacy Specialty", kind: "Specialty Label" });
  s = command(s, "createSubsidiary", { name: "Legacy Animation", kind: "Animation Division" });
  s = command(s, "createSubsidiary", { name: "Legacy Genre", kind: "Genre Label" });
  assert.deepEqual(
    s.corporate.subsidiaries.map((sub) => sub.kind),
    ["Imprint", "Specialty Label", "Animation Division", "Genre Label"],
  );
});

test("founding each new subsidiary type creates a president seat, survives save/load, and charges OpEx", () => {
  let s = fresh();
  for (const kind of NEW_KINDS) {
    const name = kind.replace(/[^A-Za-z0-9]+/g, " ").trim() + " Co";
    s = command(s, "createSubsidiary", { name, kind });
    const sub = s.corporate.subsidiaries.find((x) => x.name === name);
    assert.ok(sub, "founded " + kind);
    assert.equal(sub.kind, kind);
    initExecSuite(s);
    assert.equal(s.execSuite.subsidiarySeats[String(sub.id)], null);
    const html = office(s, { ...helpers, filters: { executivesSubTab: "subsidiary" } }).views[2]();
    assert.match(html, new RegExp("President, " + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.equal(s.corporate.subsidiaries.length, NEW_KINDS.length);

  const dist = s.corporate.subsidiaries.find((x) => x.kind === "Distribution Arm");
  s = command(s, "appointPlayerExecutive", { role: subsidiarySeatRole(dist.id) });
  const before = execSuiteWeeklyBaseSalary(s);
  const hired = s.corporate.subsidiaries.find((x) => x.kind === "Television Studio");
  initExecSuite(s);
  const cand = s.execSuite.candidates.find((c) => c.role === "Subsidiary President");
  s = command(s, "hireExecutive", { candidateId: cand.id, role: subsidiarySeatRole(hired.id), signingBonus: 0 });
  assert.ok(execSuiteWeeklyBaseSalary(s) >= before);

  const loaded = migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(
    loaded.corporate.subsidiaries.map((sub) => sub.kind),
    NEW_KINDS,
  );
  initExecSuite(loaded);
  assert.equal(loaded.execSuite.subsidiarySeats[String(dist.id)].holderType, "player");
  assert.ok(loaded.execSuite.subsidiarySeats[String(hired.id)]?.name);
});

test("Distribution Arm appears in distribution entity choices and can own a theatrical agreement", () => {
  let s = fresh();
  s = command(s, "createSubsidiary", { name: "Summit Distribution", kind: "Distribution Arm" });
  const sub = s.corporate.subsidiaries[0];
  assert.ok(s.distribution, "founding a Distribution Arm initializes distribution records");
  setDistributionTab("negotiate");
  const html = distributionPanel(s, helpers);
  assert.match(html, /Summit Distribution · Distribution Arm/);
  setDistributionTab("overview");
  s = command(s, "distNegotiate", {
    kind: "exhibition",
    exhibitor: "cinemark",
    entityId: sub.id,
    studioShare: 42,
    exhibitorShare: 58,
    guaranteedScreens: 2000,
    minRunWeeks: 3,
    bookingNoticeWeeks: 4,
    guaranteedFilms: 1,
    domestic: true,
    international: false,
  });
  const agreement = listAgreements(s)[0];
  assert.equal(String(agreement.entityId), String(sub.id));
});

test("launch form lists every founded subsidiary type including the new conglomerate labels", () => {
  const s = fresh();
  const html = acquisitionsPanel(s, { acquisitionsSubTab: "owned", maDiligenceTarget: null }, helpers);
  for (const kind of FOUNDED_SUBSIDIARY_KINDS) {
    assert.match(html, new RegExp(kind.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("non-label operating divisions get org-chart president seats and stay out of the film label dropdown", () => {
  let s = fresh();
  s = command(s, "createSubsidiary", { name: "Northlight Pictures", kind: "Imprint" });
  for (const kind of OPERATING_DIVISION_SUBSIDIARY_KINDS) {
    const name = kind.replace(/[^A-Za-z0-9]+/g, " ").trim();
    s = command(s, "createSubsidiary", { name, kind });
  }
  initExecSuite(s);
  assert.equal(s.corporate.subsidiaries.length, 1 + OPERATING_DIVISION_SUBSIDIARY_KINDS.length);
  assert.ok(s.corporate.subsidiaries.length > 4, "operating divisions count toward the portfolio threshold");
  assert.equal(s.execSuite.seats["President, Portfolio Companies"], null);

  const orgHtml = office(s, { ...helpers, filters: { executivesSubTab: "org" } }).views[2]();
  assert.match(orgHtml, /President, Portfolio Companies/);
  const html = office(s, { ...helpers, filters: { executivesSubTab: "subsidiary" } }).views[2]();
  for (const sub of s.corporate.subsidiaries) {
    assert.equal(s.execSuite.subsidiarySeats[String(sub.id)], null);
    assert.match(html, new RegExp("President, " + sub.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    if (OPERATING_DIVISION_SUBSIDIARY_KINDS.includes(sub.kind)) {
      assert.equal(sub.canBeFilmLabel, false);
      assert.equal(subsidiaryCanBeFilmLabel(sub), false);
    }
  }

  s = command(s, "create", {
    title: "Label Test Film",
    genre: "Drama",
    premise: "Subsidiary label eligibility",
    audience: "Adults",
    rating: "PG-13",
    budget: 2000,
    brand: "",
    kind: "Original",
  });
  const film = s.films.at(-1);
  const picker = subsidiaryPickerField(s, helpers.select);
  const panel = filmSubsidiaryPanel(s, film, helpers);
  assert.match(picker, /Northlight Pictures/);
  assert.match(panel, /Northlight Pictures/);
  for (const kind of OPERATING_DIVISION_SUBSIDIARY_KINDS) {
    const sub = s.corporate.subsidiaries.find((x) => x.kind === kind);
    assert.doesNotMatch(picker, new RegExp(sub.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.doesNotMatch(panel, new RegExp(">" + sub.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "<"));
    assert.throws(
      () => command(s, "assignFilmSubsidiary", { id: film.id, subsidiaryId: String(sub.id) }),
      /operating division, not a film release label/,
    );
  }
  s = command(s, "assignFilmSubsidiary", { id: film.id, subsidiaryId: String(s.corporate.subsidiaries[0].id) });
  assert.equal(s.films.find((f) => f.id === film.id).subsidiaryId, s.corporate.subsidiaries[0].id);

  const tvStudio = s.corporate.subsidiaries.find((x) => x.kind === "Television Studio");
  s = command(s, "createTvSeries", {
    title: "Division Series",
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 8,
    budgetPerEpisode: 1000,
    distribution: "Broadcast/Cable",
    partner: "NBC",
    subsidiaryId: String(tvStudio.id),
  });
  assert.equal(s.television.series.at(-1).subsidiaryId, tvStudio.id);
});
