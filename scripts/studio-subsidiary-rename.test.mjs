import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import {
  filmDisplayLabel,
  subsidiaryNameFor,
  subsidiaryForName,
  SUBSIDIARY_NAME_MAX,
  computeAuthoritativeFinancials,
} from "../work/studio-empire/corporate.js";
import { serializeSaveFile, parseSaveFile } from "../work/studio-empire/saves.js";
import { acquisitionsPanel, filmLabelSelectOptions, subsidiaryBadge } from "../work/studio-empire/corporate-ui.js";
import { subsidiaryPageHtml } from "../work/studio-empire/subsidiary-page-ui.js";
import { filmDetailHeaderHtml } from "../work/studio-empire/film-detail-ui.js";
import { labelLedgerProject } from "../work/studio-empire/ledger-ui.js";
import { money } from "../work/studio-empire/currency.js";
import { DISTRIBUTION_ARM_KIND, FACILITIES_KIND } from "../work/studio-empire/operating-division-benefits.js";
import { initExecSuite } from "../work/studio-empire/executives-p4c.js";

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => '<div class="stats">' + rows.map(([k, v]) => k + ":" + v).join(" | ") + "</div>",
  table: (h, rows) =>
    "<table><thead><tr><th>" +
    h.split("|").join("</th><th>") +
    "</th></tr></thead><tbody>" +
    rows.map((r) => "<tr><td>" + r.join("</td><td>") + "</td></tr>").join("") +
    "</tbody></table>",
  btn: (label, action, id = "", cls = "") =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-id="' + id + '">' + label + "</button>",
  form: (a, b, l) => '<form data-action="' + a + '">' + b + l + "</form>",
  field: (l, k) => '<label>' + l + '<input name="' + k + '"></label>',
  select: (l, k, opts) =>
    "<label>" +
    l +
    "<select name=\"" +
    k +
    "\">" +
    (opts || []).map((o) => "<option>" + o + "</option>").join("") +
    "</select></label>",
  esc: (x) => String(x ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  money,
};

function start(studio = "Harbor Pictures") {
  return create(
    {
      studio,
      producer: "Alex West",
      year: 2026,
      cash: 1000000,
      level: 1,
      mode: "Sandbox",
      unlimited: true,
      accept: true,
      rivals: 8,
    },
    4242,
  );
}

function found(s, name, kind = "Imprint") {
  return command(s, "createSubsidiary", { name, kind });
}

function makeFilm(s, title, subsidiaryId) {
  return command(s, "create", {
    title,
    genre: "Drama",
    premise: "Subsidiary rename test",
    audience: "Adults",
    rating: "PG-13",
    budget: 2000,
    brand: "",
    kind: "Original",
    subsidiaryId: String(subsidiaryId),
  });
}

function owned(s, extra = {}) {
  return acquisitionsPanel(s, { acquisitionsSubTab: "owned", maDiligenceTarget: null, ...extra }, helpers);
}

function roundTrip(s) {
  return parseSaveFile(serializeSaveFile(s, 0)).state;
}

test("renameSubsidiary updates the display name, keeps the id, and writes news", () => {
  let s = start();
  s = found(s, "Northlight Pictures");
  const sub = s.corporate.subsidiaries[0];
  const id = sub.id;
  s = command(s, "renameSubsidiary", { id, name: "  Northlight Group  " });
  const renamed = s.corporate.subsidiaries.find((row) => String(row.id) === String(id));
  assert.equal(renamed.id, id);
  assert.equal(renamed.name, "Northlight Group");
  assert.equal(renamed.nameHistory.length, 1);
  assert.equal(renamed.nameHistory[0].from, "Northlight Pictures");
  assert.equal(renamed.nameHistory[0].to, "Northlight Group");
  assert.ok(s.news.some((n) => n.text === "Harbor Pictures renamed Northlight Pictures to Northlight Group"));
  assert.equal(subsidiaryNameFor(s, id), "Northlight Group");
});

test("rename validation blocks blank, oversized, studio, subsidiary, and rival names", () => {
  let s = start("Harbor Pictures");
  s = found(s, "Northlight Pictures");
  s = found(s, "Lot Division", FACILITIES_KIND);
  const label = s.corporate.subsidiaries.find((row) => row.name === "Northlight Pictures");
  const rival = s.companies[0].label;

  assert.throws(() => command(s, "renameSubsidiary", { id: label.id, name: "" }), /Enter a subsidiary name/);
  assert.throws(() => command(s, "renameSubsidiary", { id: label.id, name: "   " }), /Enter a subsidiary name/);
  assert.throws(
    () => command(s, "renameSubsidiary", { id: label.id, name: "X".repeat(SUBSIDIARY_NAME_MAX + 1) }),
    /characters or fewer/,
  );
  assert.throws(() => command(s, "renameSubsidiary", { id: label.id, name: "Harbor Pictures" }), /already used/);
  assert.throws(() => command(s, "renameSubsidiary", { id: label.id, name: "lot division" }), /already used/);
  assert.throws(() => command(s, "renameSubsidiary", { id: label.id, name: "LotDivision" }), /already used/);
  assert.throws(() => command(s, "renameSubsidiary", { id: label.id, name: rival }), /already used/);
  assert.equal(s.corporate.subsidiaries.find((row) => row.id === label.id).name, "Northlight Pictures");
});

test("every subsidiary type can be renamed from the same action", () => {
  let s = start();
  s = found(s, "Harbor Distribution", DISTRIBUTION_ARM_KIND);
  s = found(s, "Harbor Lot", FACILITIES_KIND);
  const dist = s.corporate.subsidiaries.find((row) => row.kind === DISTRIBUTION_ARM_KIND);
  const lot = s.corporate.subsidiaries.find((row) => row.kind === FACILITIES_KIND);
  s = command(s, "renameSubsidiary", { subsidiaryId: dist.id, newName: "Harbor Releasing" });
  s = command(s, "renameSubsidiary", { id: lot.id, name: "Harbor Stages" });
  assert.equal(s.corporate.subsidiaries.find((row) => row.id === dist.id).name, "Harbor Releasing");
  assert.equal(s.corporate.subsidiaries.find((row) => row.id === lot.id).name, "Harbor Stages");
  assert.equal(s.corporate.subsidiaries.find((row) => row.id === dist.id).id, dist.id);
});

test("renamed labels stay attached to projects, credits, lists, and financials", () => {
  let s = start();
  s = found(s, "Northlight Pictures");
  const sub = s.corporate.subsidiaries[0];
  s = makeFilm(s, "Night Train", sub.id);
  const film = s.films.find((f) => f.title === "Night Train");
  assert.equal(film.subsidiaryId, sub.id);
  assert.equal(filmDisplayLabel(s, film), "Northlight Pictures");

  film.stage = "Library";
  film.release = 4;
  film.actualRelease = 4;
  film.weekly = [{ total: 800 }];
  film.releaseLabel = "Northlight Pictures";
  s.week = 12;
  s.ledger.push([8, "Subsidiary catalog · Northlight Pictures", 120, null]);

  s = command(s, "renameSubsidiary", { id: sub.id, name: "Northlight Group" });
  const liveFilm = s.films.find((f) => f.id === film.id);
  assert.equal(liveFilm.subsidiaryId, sub.id);
  assert.equal(liveFilm.releaseLabel, "Northlight Group");
  assert.equal(filmDisplayLabel(s, liveFilm), "Northlight Group");
  assert.equal(subsidiaryForName(s, "Northlight Pictures")?.id, sub.id);
  assert.equal(labelLedgerProject(s, "Subsidiary catalog · Northlight Group", null), "Northlight Group");
  assert.ok(s.ledger.some((row) => row[1] === "Subsidiary catalog · Northlight Group"));
  assert.ok(!s.ledger.some((row) => row[1] === "Subsidiary catalog · Northlight Pictures"));

  const options = filmLabelSelectOptions(s).map((row) => row[1]);
  assert.ok(options.includes("Northlight Group"));
  assert.ok(!options.includes("Northlight Pictures"));

  const badge = subsidiaryBadge(s, sub.id, helpers.esc);
  assert.match(badge, /Northlight Group/);
  assert.doesNotMatch(badge, /Northlight Pictures/);

  const list = owned(s);
  assert.match(list, /Northlight Group/);
  assert.doesNotMatch(list, /Northlight Pictures/);

  initExecSuite(s);
  const detail = owned(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "overview" });
  assert.match(detail, /Northlight Group/);
  assert.match(detail, /data-action="promptRenameSubsidiary"/);
  assert.match(detail, />Rename</);

  const header = filmDetailHeaderHtml(s, liveFilm, helpers);
  assert.match(header, /Northlight Group/);

  const scoped = computeAuthoritativeFinancials(s, { period: "trailing_52w", scope: "subsidiary:" + sub.id });
  assert.ok((scoped.incomeStatement.catalogSubsidiaryRevenue || 0) >= 120);
});

test("detail page rename controls switch to an inline save and cancel form", () => {
  let s = start();
  s = found(s, "Northlight Pictures");
  const sub = s.corporate.subsidiaries[0];
  const closed = subsidiaryPageHtml(s, { subsidiaryDetailId: sub.id, subsidiaryDetailTab: "overview" }, helpers);
  assert.match(closed, /data-action="promptRenameSubsidiary"/);
  assert.doesNotMatch(closed, /data-action="renameSubsidiary"/);

  const open = subsidiaryPageHtml(
    s,
    {
      subsidiaryDetailId: sub.id,
      subsidiaryDetailTab: "overview",
      subsidiaryRenameId: sub.id,
      subsidiaryRenameError: "That name is already used by your studio, another subsidiary, or a rival studio",
      subsidiaryRenameDraft: "Harbor Pictures",
    },
    helpers,
  );
  assert.match(open, /data-action="renameSubsidiary"/);
  assert.match(open, /name="name"/);
  assert.match(open, />Save</);
  assert.match(open, /data-action="cancelRenameSubsidiary"/);
  assert.match(open, /already used by your studio, another subsidiary, or a rival studio/);
  assert.match(open, /value="Harbor Pictures"/);
});

test("saves made before a rename still load, and renamed saves round-trip", () => {
  let s = start();
  s = found(s, "Northlight Pictures");
  const sub = s.corporate.subsidiaries[0];
  s = makeFilm(s, "Night Train", sub.id);
  const before = migrate(roundTrip(s));
  delete before.corporate.subsidiaries[0].nameHistory;
  const loadedBefore = migrate(before);
  assert.equal(loadedBefore.corporate.subsidiaries[0].name, "Northlight Pictures");
  assert.ok(Array.isArray(loadedBefore.corporate.subsidiaries[0].nameHistory));
  assert.equal(loadedBefore.films.find((f) => f.title === "Night Train").subsidiaryId, sub.id);

  let renamed = command(loadedBefore, "renameSubsidiary", { id: sub.id, name: "Northlight Group" });
  const loadedAfter = migrate(roundTrip(renamed));
  assert.equal(loadedAfter.corporate.subsidiaries[0].id, sub.id);
  assert.equal(loadedAfter.corporate.subsidiaries[0].name, "Northlight Group");
  assert.equal(loadedAfter.films.find((f) => f.title === "Night Train").subsidiaryId, sub.id);
  assert.equal(filmDisplayLabel(loadedAfter, loadedAfter.films.find((f) => f.title === "Night Train")), "Northlight Group");
  assert.equal(subsidiaryNameFor(loadedAfter, sub.id), "Northlight Group");
});
