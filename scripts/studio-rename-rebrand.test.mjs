import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  renameStudio,
  studioNameAt,
  STUDIO_NAME_MAX,
} from "../work/studio-empire/corporate.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { executiveOverviewPanel } from "../work/studio-empire/executive-overview-ui.js";
import { office, setAnnualReportYear, resetAnnualReportView } from "../work/studio-empire/empire-ui.js";
import { studioIdentityPanel } from "../work/studio-empire/corporate-ui.js";
import { generateFinancialReport } from "../work/studio-empire/corporate.js";
import { captureAnnualArchive, getArchiveYear } from "../work/studio-empire/archives.js";
import { money } from "../work/studio-empire/currency.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (cols, rows) => cols + " :: " + rows.map((r) => r.join(",")).join("; "),
  select: (l, k, opts, v) => "<select name=" + k + ">" + (opts || []).length + ":" + v + "</select>",
  btn: (l, a, id = "") => "<button data-action=" + a + " data-id=" + id + ">" + l + "</button>",
  form: (action, html, label) => "<form data-action=" + action + ">" + html + "<button>" + label + "</button></form>",
  field: (label, key, value = "") => "<label>" + label + '<input name="' + key + '" value="' + value + '"></label>',
  esc: (x) => String(x ?? ""),
  money,
};

function start(studio = "Novux Studios") {
  return create({ studio, producer: "Alex West", year: 2026, cash: 50000, level: 1 }, 4242);
}

function roundTrip(s) {
  return parseSaveFile(serializeSaveFile(s, 0)).state;
}

test("renaming a studio updates live identity, history, news, and corporate life", () => {
  let s = start();
  s.news.unshift({ week: s.week, text: "Novux Studios opens the rights market." });
  const newsBefore = s.news.map((n) => n.text);
  s = command(s, "renameStudio", { newName: "  Novux Entertainment  " });

  assert.equal(s.studio, "Novux Entertainment");
  assert.equal(s.studioNameHistory.length, 1);
  assert.deepEqual(s.studioNameHistory[0], {
    from: "Novux Studios",
    to: "Novux Entertainment",
    week: 0,
    year: 2026,
  });
  assert.ok(s.news.some((n) => n.text === "Novux Studios officially rebrands as Novux Entertainment"));
  assert.ok(s.press.items.some((a) => /rebrands as Novux Entertainment/.test(a.headline)));
  assert.ok(
    s.corporateLife.history.some((h) => h.kind === "milestone" && /rebrands as Novux Entertainment/.test(h.title)),
  );
  assert.ok(newsBefore.every((text) => s.news.some((n) => n.text === text) || text.includes("Novux Studios")));
  assert.ok(s.news.some((n) => n.text === "Novux Studios opens the rights market."));

  const overview = executiveOverviewPanel(s, { execSubView: "overview" }, helpers);
  assert.match(overview, /Novux Entertainment/);
  assert.match(overview, /Current studio name: <strong>Novux Entertainment<\/strong>/);
  assert.match(overview, /Studio Identity/);

  const org = office(s, helpers).views[2]();
  assert.match(org, /President, Novux Entertainment/);

  const identity = studioIdentityPanel(s, helpers);
  assert.match(identity, /Current studio name: <strong>Novux Entertainment<\/strong>/);
  assert.match(identity, /Novux Studios/);
  assert.match(identity, /Rename Studio/);

  const report = generateFinancialReport(s, "Annual");
  assert.equal(report.branding.studio, "Novux Entertainment");

  const envelope = JSON.parse(serializeSaveFile(s, 0));
  assert.equal(envelope.studio, "Novux Entertainment");
});

test("validation rejects empty, identical, oversized, and rival names", () => {
  const s = start();
  assert.throws(() => command(s, "renameStudio", { newName: "" }), /Enter a studio name/);
  assert.throws(() => command(s, "renameStudio", { newName: "   " }), /Enter a studio name/);
  assert.throws(() => command(s, "renameStudio", { newName: "Novux Studios" }), /already the studio name/);
  assert.throws(
    () => command(s, "renameStudio", { newName: "X".repeat(STUDIO_NAME_MAX + 1) }),
    /characters or fewer/,
  );
  const rival = s.companies[0].label;
  assert.throws(() => command(s, "renameStudio", { newName: rival }), /already used/);
  assert.equal(s.studio, "Novux Studios");
});

test("save/load round-trip preserves renamed studio and history", () => {
  let s = start();
  s = command(s, "renameStudio", { newName: "Novux Entertainment" });
  const loaded = roundTrip(s);
  assert.equal(loaded.studio, "Novux Entertainment");
  assert.equal(loaded.studioNameHistory.length, 1);
  assert.equal(loaded.studioNameHistory[0].from, "Novux Studios");
  assert.equal(loaded.studioNameHistory[0].to, "Novux Entertainment");
});

test("existing saves without studioNameHistory load cleanly", () => {
  const s = start("Meridian Pictures");
  delete s.studioNameHistory;
  const migrated = migrate(s);
  assert.ok(Array.isArray(migrated.studioNameHistory));
  assert.equal(migrated.studioNameHistory.length, 0);
  assert.equal(migrated.studio, "Meridian Pictures");
  const renamed = command(migrated, "renameStudio", { newName: "Meridian Entertainment" });
  assert.equal(renamed.studio, "Meridian Entertainment");
  assert.equal(studioNameAt(renamed, 0), "Meridian Entertainment");
});

test("captured archives and past annual report names stay historical after a rebrand", () => {
  let s = start();
  s = command(s, "advance", { weeks: 4 });
  const captured = captureAnnualArchive(s, 2026);
  assert.equal(captured.studio, "Novux Studios");
  s.empire.reports.push({
    year: 2026,
    studio: "Novux Studios",
    values: { Revenue: 0, Profit: 0, Releases: 0 },
    goals: {},
    advice: [],
  });
  s = command(s, "renameStudio", { newName: "Novux Entertainment" });
  const archived = getArchiveYear(s, 2026);
  assert.equal(archived.studio, "Novux Studios");
  resetAnnualReportView();
  const reportsHtml = office(s, helpers).views[3]();
  assert.match(reportsHtml, /Novux Studios/);
  setAnnualReportYear(2026);
  const yearHtml = office(s, helpers).views[3]();
  assert.match(yearHtml, /Novux Studios Executive Annual Report/);
  resetAnnualReportView();
  assert.equal(generateFinancialReport(s, "Annual").branding.studio, "Novux Entertainment");
});

test("renameStudio can be called directly and keeps IP ownership aligned", () => {
  const s = start();
  s.empire.ips.push({
    id: 99001,
    title: "Harbor Lights Rebrand Test",
    holder: "Novux Studios",
    deal: "Purchase",
  });
  renameStudio(s, "Novux Entertainment");
  assert.equal(s.studio, "Novux Entertainment");
  assert.equal(s.empire.ips.find((ip) => ip.title === "Harbor Lights Rebrand Test").holder, "Novux Entertainment");
});
