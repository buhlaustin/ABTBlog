import test from "node:test";
import assert from "node:assert/strict";

import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";

const start = (studio, producer, mode, opts = {}) => create({ studio, producer, mode, year: 2026, cash: 50000, level: 1, ...opts }, 4242);
import { buildAcquisitionDueDiligence } from "../work/studio-empire/ma-diligence.js";
import { renderAcquisitionDueDiligence } from "../work/studio-empire/ma-diligence-ui.js";
import { acquisitionsPanel } from "../work/studio-empire/corporate-ui.js";
import { effectiveIpCatalogPrice, initCorporate } from "../work/studio-empire/corporate.js";
import { findDatabaseFilm } from "../work/studio-empire/film-database.js";
import { money } from "../work/studio-empire/currency.js";

const mockHelpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => "<div>" + rows.map(([k, v]) => k + ":" + v).join(" | ") + "</div>",
  table: (hdr, rows) =>
    "<table><thead><tr><th>" +
    hdr.split("|").join("</th><th>") +
    "</th></tr></thead><tbody>" +
    rows.map((r) => "<tr><td>" + r.join("</td><td>") + "</td></tr>").join("") +
    "</tbody></table>",
  form: (a, f, lbl) => '<form data-action="' + a + '">' + f + "<button>" + lbl + "</button></form>",
  field: (l, n) => '<input name="' + n + '" placeholder="' + l + '">',
  select: (l, n, opts) =>
    '<select name="' + n + '">' + opts.map((o) => "<option>" + o + "</option>").join("") + "</select>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  esc: (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  money,
};

function assertNoBadNumbers(obj, path = "root") {
  if (typeof obj === "number") {
    assert.ok(Number.isFinite(obj), path + " must be finite, got " + obj);
    return;
  }
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => assertNoBadNumbers(v, path + "[" + i + "]"));
    return;
  }
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) {
      assertNoBadNumbers(v, path + "." + k);
    }
  }
}

test("1. IP & Acquisitions sub-views render independently without vertical stacking", () => {
  const s = start("Test Studio", "Producer", "Career", { year: 2016 });

  const pubHtml = acquisitionsPanel(s, { acquisitionsSubTab: "publishers", maDiligenceTarget: null }, mockHelpers);
  assert.match(pubHtml, /External IP Publishers & Catalogs/);
  assert.match(pubHtml, /Vanguard Pulp/);
  assert.match(pubHtml, /Inspect \/ Due Diligence/);
  assert.equal(/<h3>Rival Studio Acquisitions<\/h3>/.test(pubHtml), false, "Publishers tab must NOT stack Rival Studio Acquisitions");

  const studioHtml = acquisitionsPanel(s, { acquisitionsSubTab: "studios", maDiligenceTarget: null }, mockHelpers);
  assert.match(studioHtml, /<h3>Rival Studio Acquisitions<\/h3>/);
  assert.match(studioHtml, /20th Century Fox/);
  assert.match(studioHtml, /Inspect \/ Due Diligence/);
  assert.equal(/<h3>External IP Publishers & Catalogs<\/h3>/.test(studioHtml), false, "Studios tab must NOT stack External IP Publishers");

  const ownedHtml = acquisitionsPanel(s, { acquisitionsSubTab: "owned", maDiligenceTarget: null }, mockHelpers);
  assert.match(ownedHtml, /<h3>Owned IP & Subsidiaries<\/h3>/);
  assert.match(ownedHtml, /Launch New Subsidiary Imprint/);
  assert.equal(/<h3>Rival Studio Acquisitions<\/h3>/.test(ownedHtml), false, "Owned tab must NOT stack Rival Studio Acquisitions");
});

test("2. Complete 7-section Due Diligence accuracy for Rival Studios (2016 era-gating & clickable films)", () => {
  const s = start("Test Studio", "Producer", "Career", { year: 2016 });
  const foxIdx = s.companies.findIndex((c) => c.label === "20th Century Studios");
  const colIdx = s.companies.findIndex((c) => c.label === "Columbia Pictures");
  const a24Idx = s.companies.findIndex((c) => c.label === "A24");
  assert.ok(foxIdx >= 0 && colIdx >= 0 && a24Idx >= 0, "Expected Fox, Columbia, and A24 in companies");

  const foxDd = buildAcquisitionDueDiligence(s, { kind: "studio", companyIndex: foxIdx });
  assert.ok(foxDd);
  assertNoBadNumbers(foxDd, "foxDd");
  assert.equal(foxDd.name, "20th Century Fox", "2016 Fox must display as 20th Century Fox");
  assert.equal(foxDd.parentWillingness.parentCompany, "21st Century Fox", "2016 Fox parent must be 21st Century Fox");
  assert.equal(
    foxDd.financialPerformance.valuationBreakdown.netEquityPurchasePrice,
    foxDd.financialPerformance.askingPrice,
    "Valuation bridge must reconcile exactly to askingPrice",
  );
  assert.ok(foxDd.ipAndLibrary.totalFilmCount > 0, "Fox must have historical films in 2016");
  const clickableFilm = foxDd.ipAndLibrary.films.find((f) => f.clickable);
  assert.ok(clickableFilm, "Fox film library must include clickable Film Database links");
  assert.ok(findDatabaseFilm(s, clickableFilm.dbId), "Clickable dbId must resolve in Film Database");
  assert.ok(foxDd.employeesAndFacilities.executive?.name, "Studio executive must be populated");
  assert.ok(foxDd.employeesAndFacilities.headcount > 0);
  assert.ok(foxDd.debtAndLiabilities.assumedCorporateDebtK >= 0);
  assert.ok(foxDd.parentWillingness.score >= 0 && foxDd.parentWillingness.score <= 100);
  assert.equal(foxDd.financing.options.length, 3);

  // Date-gating check: Columbia must NOT show Spider-Verse (2018), A24 must NOT show Everything Everywhere (2022) in 2016
  const colDd = buildAcquisitionDueDiligence(s, { kind: "studio", companyIndex: colIdx });
  const a24Dd = buildAcquisitionDueDiligence(s, { kind: "studio", companyIndex: a24Idx });
  assert.ok(!colDd.ipAndLibrary.franchises.some((f) => /Spider-Verse/i.test(f.title)), "No Spider-Verse in 2016");
  assert.ok(!a24Dd.ipAndLibrary.franchises.some((f) => /Everything Everywhere/i.test(f.title)), "No EEAAO in 2016");

  // UI renders all 7 sections cleanly
  const html = renderAcquisitionDueDiligence(s, { kind: "studio", companyIndex: foxIdx }, mockHelpers);
  for (let i = 1; i <= 7; i++) {
    assert.match(html, new RegExp("<h3>" + i + "\\."), "Section " + i + " must render");
  }
  assert.match(html, /data-action="openFilmDb"/, "Clickable Film Database link must render");
});

test("3. Complete 7-section Due Diligence accuracy for External IP Publisher / Catalog", () => {
  const s = start("Test Studio", "Producer", "Career", { year: 2016 });
  const dd = buildAcquisitionDueDiligence(s, { kind: "publisher", catalogId: "vanguard-pulp" });
  assert.ok(dd);
  assertNoBadNumbers(dd, "publisherDd");
  assert.equal(dd.name, "Vanguard Pulp & Genre Press");
  const cat = initCorporate(s).ipCatalogs.find((x) => x.id === "vanguard-pulp");
  assert.equal(dd.financialPerformance.askingPrice, effectiveIpCatalogPrice(s, cat));
  assert.equal(
    dd.financialPerformance.valuationBreakdown.netEquityPurchasePrice,
    dd.financialPerformance.askingPrice,
    "Publisher valuation bridge must reconcile exactly",
  );
  assert.equal(dd.ipAndLibrary.franchiseCount, cat.properties.length);
  assert.equal(dd.licensingAndStreaming.activeContractCount, 1);
  assert.equal(dd.parentWillingness.parentCompany, "Independent Publisher");
  assert.equal(dd.financing.options.length, 3);

  const html = renderAcquisitionDueDiligence(s, { kind: "publisher", catalogId: "vanguard-pulp" }, mockHelpers);
  for (let i = 1; i <= 7; i++) {
    assert.match(html, new RegExp("<h3>" + i + "\\."), "Publisher Section " + i + " must render");
  }
});

test("4. Existing streaming/licensing obligations reflected live from state", () => {
  const s = start("Test Studio", "Producer", "Career", { year: 2026 });
  const blumIdx = s.companies.findIndex((c) => /Blumhouse/i.test(c.label));
  assert.ok(blumIdx >= 0);

  // Inject an active exclusive third-party streaming contract on a released Blumhouse film
  s.competition.push({
    id: 99991,
    company: blumIdx,
    title: "Midnight Signal",
    genre: "Horror",
    release: 0,
    dom: 42000,
    int: 31000,
    quality: 74,
    streamingContract: {
      platform: "Netflix",
      exclusive: true,
      end: 104,
      signedBeforeAcquisition: true,
    },
  });

  const dd = buildAcquisitionDueDiligence(s, { kind: "studio", companyIndex: blumIdx });
  assert.ok(dd.licensingAndStreaming.activeContracts.some((c) => c.title === "Midnight Signal" && c.platform === "Netflix" && c.exclusive));
});

test("5. Financing options & execution from Due Diligence: zero double-charging + save/reload", () => {
  let s = start("Test Studio", "Producer", "Career", { year: 2026 });
  s.cash = 10000;
  s.rep = 75;

  const cat = initCorporate(s).ipCatalogs.find((x) => x.id === "vanguard-pulp");
  const price = effectiveIpCatalogPrice(s, cat); // 12000 in 2026

  const ddBefore = buildAcquisitionDueDiligence(s, { kind: "publisher", catalogId: "vanguard-pulp" });
  const allCashOpt = ddBefore.financing.options.find((o) => o.id === "all-cash");
  const blendedOpt = ddBefore.financing.options.find((o) => o.id === "blended");
  assert.equal(allCashOpt.feasible, false, "All-cash ($12M) should not be feasible with $10M cash");
  assert.equal(blendedOpt.feasible, true, "Blended (40% cash = $4.8M) should be feasible with $10M cash");
  assert.ok(blendedOpt.founderPctAfter < blendedOpt.founderPctBefore, "Blended equity should reduce founder stake");

  // Execute blended acquisition (40% cash, 30% debt, 30% equity) via pipe-delimited UI payload
  const cashBefore = s.cash;
  const bondsBefore = (s.ownership?.bonds || []).length;
  s = command(s, "acquireIpCatalog", { id: "vanguard-pulp|40|30|30" });

  const expectedCashPart = Math.round(price * 0.4);
  const expectedDebtPart = Math.round(price * 0.3);
  assert.equal(cashBefore - s.cash, expectedCashPart, "Must charge ONLY cashPart (zero double-charging!)");
  assert.equal(s.ownership.bonds.length, bondsBefore + 1, "Must create exactly one acquisition bond");
  assert.equal(s.ownership.bonds[s.ownership.bonds.length - 1].principal, expectedDebtPart);
  assert.equal(s.corporate.subsidiaries.length, 1);
  assert.equal(s.corporate.subsidiaries[0].purchasePrice, price);

  // Save/reload round-trip compatibility
  const reloaded = JSON.parse(JSON.stringify(s));
  const ddAfter = buildAcquisitionDueDiligence(reloaded, { kind: "publisher", catalogId: "vanguard-pulp" });
  assert.equal(ddAfter.acquired, true);
  assert.equal(ddAfter.parentWillingness.label, "Owned Subsidiary");
  assert.ok(ddAfter.financing.options.every((o) => !o.feasible), "Cannot re-acquire already owned catalog");

  // Verify All-Cash execution on another catalog charges exact price once
  reloaded.cash = 50000;
  const indie = initCorporate(reloaded).ipCatalogs.find((x) => !x.acquired);
  const indiePrice = effectiveIpCatalogPrice(reloaded, indie);
  const c0 = reloaded.cash;
  const s2 = command(reloaded, "acquireIpCatalog", { id: indie.id + "|100|0|0" });
  assert.equal(c0 - s2.cash, indiePrice, "All-cash from Due Diligence must charge exact price once");
});
