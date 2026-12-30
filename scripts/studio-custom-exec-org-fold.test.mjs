import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  initExecSuite,
  subsidiarySeatRole,
  PORTFOLIO_PRESIDENT_ROLE,
  SUBSIDIARY_PRESIDENT_ROLE,
  activeOwnedSubsidiaries,
  usesPortfolioPresident,
} from "../work/studio-empire/executives-p4c.js";
import { office } from "../work/studio-empire/empire-ui.js";
import { acquisitionsPanel } from "../work/studio-empire/corporate-ui.js";
import { consolidatedParentSummary } from "../work/studio-empire/corporate.js";
import { acquiredLibraryFilms } from "../work/studio-empire/acquired-library.js";
import { money } from "../work/studio-empire/currency.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) =>
    "<table data-cols=\"" + h + "\">" + rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</table>",
  btn: (label, action, id = "") => "<button data-action=\"" + action + "\" data-id=\"" + id + "\">" + label + "</button>",
  form: (a, b, l) => "<form data-action=\"" + a + "\">" + b + l + "</form>",
  field: (l, k) => "<label>" + l + "<input name=\"" + k + "\"></label>",
  select: (l, k, opts) =>
    "<label>" +
    l +
    "<select name=\"" +
    k +
    "\">" +
    (opts || [])
      .map((o) => {
        const [id, t] = Array.isArray(o) ? o : [o, o];
        return "<option value=\"" + id + "\">" + t + "</option>";
      })
      .join("") +
    "</select></label>",
  esc: (x) => String(x ?? ""),
  money,
  go: () => "",
  filmLink: () => "",
};

const fresh = () =>
  create(
    {
      studio: "Fold Pictures",
      producer: "Austin Buhl",
      year: 2026,
      level: 1,
      cash: 1000000,
      mode: "Sandbox",
      unlimited: true,
      accept: true,
      rivals: 20,
    },
    5151,
  );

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

function rosterHtml(html) {
  const start = html.indexOf("<h3>Executive Leadership Roster</h3>");
  assert.ok(start >= 0, "Executive Leadership Roster is rendered");
  const end = html.indexOf("</section>", start);
  assert.ok(end > start, "Executive Leadership Roster is closed");
  return html.slice(start, end);
}

function customCreatorHtml(html) {
  const start = html.indexOf("<h3>Sandbox · Custom Executive Creator</h3>");
  assert.ok(start >= 0, "Custom Executive Creator is rendered");
  const end = html.indexOf("</section>", start);
  assert.ok(end > start, "Custom Executive Creator is closed");
  return html.slice(start, end);
}

function makeFilm(s, title, subsidiaryId) {
  s = command(s, "create", {
    title,
    genre: "Drama",
    premise: "Fold test",
    audience: "Adults",
    rating: "PG-13",
    budget: 2000,
    brand: "",
    kind: "Original",
    subsidiaryId,
  });
  return { s, film: s.films.at(-1) };
}

function makeShow(s, title, subsidiaryId) {
  s = command(s, "createTvSeries", {
    title,
    format: "Ongoing Series",
    genre: "Drama",
    episodes: 8,
    budgetPerEpisode: 1000,
    distribution: "Broadcast/Cable",
    partner: "NBC",
    subsidiaryId,
  });
  return { s, show: s.television.series.at(-1) };
}

test("sandbox custom creator lists and accepts portfolio and subsidiary executives in pool and appoint modes", () => {
  let s = fresh();
  s = command(s, "createSubsidiary", { name: "Northlight Label", kind: "Specialty Label" });
  initExecSuite(s);
  const sub = activeOwnedSubsidiaries(s)[0];
  const seatRole = subsidiarySeatRole(sub.id);

  let html = leadershipHtml(s, "Finance", "sandbox");
  const creator = customCreatorHtml(html);
  assert.match(creator, /President, Portfolio Companies/);
  assert.match(creator, /Subsidiary President/);
  assert.match(creator, new RegExp("President, Northlight Label"));
  assert.match(creator, new RegExp('value="' + seatRole + '"'));

  s = command(s, "sbCreateCustomExecutive", {
    mode: "pool",
    name: "Pool Portfolio",
    role: PORTFOLIO_PRESIDENT_ROLE,
    skill: 91,
    experience: 18,
    baseSalary: 1700,
    equityPct: 0.4,
    specialty: "",
    formerStudio: "Universal Pictures",
  });
  const portCand = s.execSuite.candidates.find((c) => c.name === "Pool Portfolio");
  assert.ok(portCand);
  assert.equal(portCand.role, PORTFOLIO_PRESIDENT_ROLE);
  assert.ok(portCand.specialty);

  s = command(s, "sbCreateCustomExecutive", {
    mode: "pool",
    name: "Pool Subsidiary",
    role: SUBSIDIARY_PRESIDENT_ROLE,
    skill: 86,
    experience: 14,
    baseSalary: 1200,
    equityPct: 0.3,
    specialty: "",
    formerStudio: "A24",
  });
  const subCand = s.execSuite.candidates.find((c) => c.name === "Pool Subsidiary");
  assert.ok(subCand);
  assert.equal(subCand.role, SUBSIDIARY_PRESIDENT_ROLE);
  assert.ok(subCand.specialty);

  s = command(s, "sbCreateCustomExecutive", {
    mode: "appoint",
    name: "Appointed Label Head",
    role: seatRole,
    skill: 93,
    experience: 16,
    baseSalary: 1400,
    equityPct: 0.5,
    specialty: "",
    formerStudio: "Searchlight Pictures",
  });
  const appointed = s.execSuite.subsidiarySeats[String(sub.id)];
  assert.ok(appointed);
  assert.equal(appointed.name, "Appointed Label Head");
  assert.equal(appointed.role, seatRole);
  assert.equal(appointed.title, "President, Northlight Label");
  assert.ok(appointed.specialty);
  assert.equal(s.execSuite.seats.CFO?.name === "Appointed Label Head", false);

  html = leadershipHtml(s, seatRole, "org");
  const chart = leadershipChart(html);
  assert.match(chart, /Appointed Label Head/);
  assert.match(chart, /President, Northlight Label/);
  const roster = rosterHtml(leadershipHtml(s, seatRole, "roster"));
  assert.match(roster, /President, Northlight Label/);
  assert.match(roster, /Appointed Label Head/);
  assert.match(leadershipHtml(s, seatRole, "comp"), /Custom Appointed/);
  assert.ok(s.execSuite.history.some((h) => h.type === "Custom Appointed" && h.name === "Appointed Label Head"));
  assert.ok(s.news.some((n) => n.text.includes("President, Northlight Label")));

  for (const name of ["Bravo Label", "Charlie Label", "Delta Label", "Echo Label"]) {
    s = command(s, "createSubsidiary", { name, kind: "Imprint" });
  }
  initExecSuite(s);
  assert.equal(usesPortfolioPresident(s), true);
  html = leadershipHtml(s, "Finance", "sandbox");
  assert.match(customCreatorHtml(html), /President, Portfolio Companies/);

  s = command(s, "sbCreateCustomExecutive", {
    mode: "appoint",
    name: "Appointed Portfolio",
    role: PORTFOLIO_PRESIDENT_ROLE,
    skill: 94,
    experience: 20,
    baseSalary: 1800,
    equityPct: 0.6,
    specialty: "",
    formerStudio: "Warner Bros. Pictures",
  });
  assert.equal(s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE]?.name, "Appointed Portfolio");
  html = leadershipHtml(s, PORTFOLIO_PRESIDENT_ROLE, "org");
  assert.match(leadershipChart(html), /Appointed Portfolio/);
  const portRoster = rosterHtml(leadershipHtml(s, PORTFOLIO_PRESIDENT_ROLE, "roster"));
  assert.match(portRoster, /Appointed Portfolio/);
  assert.match(portRoster, /President, Portfolio Companies/);
});

test("org chart renders subsidiary and portfolio seats inside the single exec-seats grid", () => {
  let s = fresh();
  s = command(s, "createSubsidiary", { name: "Sample Sub", kind: "Imprint" });
  initExecSuite(s);
  let html = leadershipHtml(s);
  let chart = leadershipChart(html);
  assert.doesNotMatch(chart, /exec-sub-seats/);
  const gridStart = chart.indexOf('<div class="exec-seats"');
  assert.ok(gridStart >= 0, "main exec-seats grid is rendered");
  const gridEnd = chart.indexOf("</div>", gridStart);
  const grid = chart.slice(gridStart, gridEnd);
  assert.match(grid, /data-org-seat="subsidiary"/);
  assert.match(grid, /President, Sample Sub/);
  assert.equal((chart.match(/class="exec-seats"/g) || []).length, 1);

  for (const name of ["North Label", "South Label", "East Label", "West Label"]) {
    s = command(s, "createSubsidiary", { name, kind: "Imprint" });
  }
  html = leadershipHtml(s);
  chart = leadershipChart(html);
  assert.doesNotMatch(chart, /exec-sub-seats/);
  const portGridStart = chart.indexOf('<div class="exec-seats"');
  const portGrid = chart.slice(portGridStart, chart.indexOf("</div>", portGridStart));
  assert.match(portGrid, /data-org-seat="portfolio"/);
  assert.match(portGrid, /President, Portfolio Companies/);
  assert.doesNotMatch(portGrid, /data-org-seat="subsidiary"/);
});

test("folding a subsidiary returns titles to the parent and cleans up its executive seat", () => {
  let s = fresh();
  s = command(s, "createSubsidiary", { name: "Keep Label", kind: "Imprint" });
  s = command(s, "createSubsidiary", { name: "Fold Label", kind: "Specialty Label" });
  initExecSuite(s);
  const keep = activeOwnedSubsidiaries(s).find((x) => x.name === "Keep Label");
  const fold = activeOwnedSubsidiaries(s).find((x) => x.name === "Fold Label");
  const foldRole = subsidiarySeatRole(fold.id);

  let film;
  ({ s, film } = makeFilm(s, "Fold Feature", String(fold.id)));
  let keepFilm;
  ({ s, film: keepFilm } = makeFilm(s, "Keep Feature", String(keep.id)));
  let show;
  ({ s, show } = makeShow(s, "Fold Series", String(fold.id)));
  assert.equal(s.films.find((f) => f.id === film.id).subsidiaryId, fold.id);
  assert.equal(s.television.series.find((x) => x.id === show.id).subsidiaryId, fold.id);

  s = command(s, "appointPlayerExecutive", { role: foldRole });
  assert.equal(s.execSuite.subsidiarySeats[String(fold.id)]?.holderType, "player");
  assert.ok((s.execSuite.playerExtraRoles || []).includes(foldRole));

  const ownedHtml = acquisitionsPanel(s, { acquisitionsSubTab: "owned", maDiligenceTarget: null }, helpers);
  assert.match(ownedHtml, /data-action="openSubsidiary"/);
  assert.doesNotMatch(ownedHtml, /data-action="foldSubsidiary"/);
  const foldPage = acquisitionsPanel(
    s,
    { acquisitionsSubTab: "owned", maDiligenceTarget: null, subsidiaryDetailId: fold.id, subsidiaryDetailTab: "overview" },
    helpers,
  );
  assert.match(foldPage, /data-action="requestFoldSubsidiary"/);
  assert.match(foldPage, /Fold Label/);

  const beforeCount = consolidatedParentSummary(s).subsidiaryCount;
  s = command(s, "foldSubsidiary", { id: fold.id, subsidiaryId: fold.id });
  initExecSuite(s);

  const folded = s.corporate.subsidiaries.find((x) => x.id === fold.id);
  assert.equal(folded.active, false);
  assert.equal(folded.foldedWeek, s.week);
  assert.equal(activeOwnedSubsidiaries(s).length, beforeCount - 1);
  const cons = consolidatedParentSummary(s);
  assert.equal(cons.subsidiaryCount, beforeCount - 1);
  assert.equal(cons.subsidiaries.some((x) => x.id === fold.id), false);
  assert.equal(s.films.find((f) => f.id === film.id).subsidiaryId, undefined);
  assert.equal(s.films.find((f) => f.id === keepFilm.id).subsidiaryId, keep.id);
  assert.equal(s.television.series.find((x) => x.id === show.id).subsidiaryId, null);
  assert.equal(s.execSuite.subsidiarySeats[String(fold.id)], undefined);
  assert.equal((s.execSuite.playerExtraRoles || []).includes(foldRole), false);
  assert.ok(s.execSuite.history.some((h) => h.role === "President, Fold Label" && h.type === "Departed"));
  assert.ok(s.news.some((n) => n.text.includes("folded subsidiary Fold Label")));

  const html = leadershipHtml(s);
  assert.doesNotMatch(leadershipChart(html), /President, Fold Label/);
  assert.match(leadershipChart(html), /President, Keep Label/);
  const afterOwned = acquisitionsPanel(s, { acquisitionsSubTab: "owned", maDiligenceTarget: null }, helpers);
  assert.doesNotMatch(afterOwned, /Fold Label/);
  assert.match(afterOwned, /Keep Label/);
});

test("folding a hired subsidiary president records departure and dropping below five closes the portfolio seat", () => {
  let s = fresh();
  const names = ["Alpha Label", "Bravo Label", "Charlie Label", "Delta Label", "Echo Label"];
  for (const name of names) s = command(s, "createSubsidiary", { name, kind: "Imprint" });
  initExecSuite(s);
  assert.equal(usesPortfolioPresident(s), true);
  const echo = activeOwnedSubsidiaries(s).find((x) => x.name === "Echo Label");
  const cand = s.execSuite.candidates.find((c) => c.role === SUBSIDIARY_PRESIDENT_ROLE);
  s = command(s, "hireExecutive", { candidateId: cand.id, role: subsidiarySeatRole(echo.id), signingBonus: 0 });
  const hiredName = s.execSuite.subsidiarySeats[String(echo.id)].name;
  s = command(s, "hireExecutive", {
    candidateId: s.execSuite.candidates.find((c) => c.role === PORTFOLIO_PRESIDENT_ROLE).id,
    role: PORTFOLIO_PRESIDENT_ROLE,
    signingBonus: 0,
  });
  assert.ok(s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE]?.name);

  s = command(s, "foldSubsidiary", { subsidiaryId: echo.id });
  initExecSuite(s);
  assert.equal(activeOwnedSubsidiaries(s).length, 4);
  assert.equal(usesPortfolioPresident(s), false);
  assert.equal(s.execSuite.seats[PORTFOLIO_PRESIDENT_ROLE], undefined);
  assert.equal(s.execSuite.subsidiarySeats[String(echo.id)], undefined);
  assert.ok(s.execSuite.history.some((h) => h.name === hiredName && h.type === "Departed"));
  const html = leadershipHtml(s);
  assert.doesNotMatch(leadershipChart(html), /President, Portfolio Companies/);
  assert.match(leadershipChart(html), /President, Alpha Label/);
});

test("folding an acquired studio keeps its catalog titles with the parent", () => {
  let s = fresh();
  const idx = s.companies.findIndex((c) => c.label === "Lionsgate");
  s = command(s, "acquireRivalStudio", { companyIndex: idx });
  const sub = activeOwnedSubsidiaries(s)[0];
  const before = acquiredLibraryFilms(s);
  assert.ok(before.length > 0, "acquired studio catalog is owned before folding");
  s = command(s, "foldSubsidiary", { subsidiaryId: sub.id });
  const after = acquiredLibraryFilms(s);
  assert.equal(after.length, before.length);
  assert.ok(after.every((f) => f.subsidiaryId == null));
  assert.equal(consolidatedParentSummary(s).subsidiaryCount, 0);
});
