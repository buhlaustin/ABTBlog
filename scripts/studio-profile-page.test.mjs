import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { money } from "../work/studio-empire/currency.js";
import { studioDirectoryPanel } from "../work/studio-empire/history-ui.js";

const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const btn = (label, action, id = "", cls = "") =>
  `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`;
const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
const table = (cols, rows) =>
  rows.length
    ? '<div class="scroll"><table><thead><tr>' +
      cols
        .split("|")
        .map((c) => "<th>" + c + "</th>")
        .join("") +
      "</tr></thead><tbody>" +
      rows.map((row) => "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
      "</tbody></table></div>"
    : "<p>No entries yet.</p>";
const stats = (items) =>
  '<div class="stats">' + items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") + "</div>";
const select = (label, key, opts, v) =>
  `<label>${label}<select name="${key}">${opts
    .map((x) => {
      const [id, t] = Array.isArray(x) ? x : [x, x];
      return '<option value="' + esc(id) + '" ' + (id === v ? "selected" : "") + ">" + esc(t) + "</option>";
    })
    .join("")}</select></label>`;

const helpers = { panel, table, stats, select, btn, esc, money };
const makeWorld = (opts = {}) =>
  create(
    {
      studio: "Apex Pictures",
      producer: "Austin Buhl",
      cash: 100000,
      year: 2026,
      level: 1,
      ...opts,
    },
    77,
  );

test("directory view lists studios and wraps the market-share table", () => {
  const html = studioDirectoryPanel(makeWorld(), helpers, { studioView: "studios" });
  assert.match(html, /Industry Market Share & Studio Directory/);
  assert.match(html, /class="studio-dir"/);
  assert.match(html, /Historical Records/);
  assert.match(html, /data-action="inspectStudio" data-id="Marvel Studios"/);
  assert.doesNotMatch(html, /studio-profile/);
});

test("selecting a studio renders a dedicated multi-tab profile without the directory list", () => {
  const html = studioDirectoryPanel(makeWorld(), helpers, {
    studioView: "studios",
    selectedStudio: "Marvel Studios",
    studioTab: "overview",
  });
  assert.match(html, /← Back to Studio Directory/);
  assert.match(html, /Marvel Studios/);
  assert.match(html, /The Walt Disney Company/);
  assert.match(html, /Kevin Feige/);
  assert.match(html, /Overview/);
  assert.match(html, /Filmography/);
  assert.match(html, /Leadership &amp; Ownership/);
  assert.match(html, /Market &amp; Slate/);
  assert.match(html, /Rolling 52-Wk Share/);
  assert.doesNotMatch(html, /Industry Market Share & Studio Directory/);
  assert.doesNotMatch(html, /This week/);
});

test("studio profile tabs render filmography, leadership, and market data from game state", () => {
  const s = makeWorld();
  const filmography = studioDirectoryPanel(s, helpers, {
    selectedStudio: "Marvel Studios",
    studioTab: "filmography",
    studioFilmType: "Historical",
    studioFilmSort: "gross",
    studioFilmPage: 1,
  });
  assert.match(filmography, /name="studioFilmQuery"/);
  assert.match(filmography, /Avengers: Endgame/);
  assert.match(filmography, /Historical/);

  const leadership = studioDirectoryPanel(s, helpers, {
    selectedStudio: "Marvel Studios",
    studioTab: "leadership",
  });
  assert.match(leadership, /Kevin Feige/);
  assert.match(leadership, /Ownership History/);
  assert.match(leadership, /Also Credited Producer/);

  const market = studioDirectoryPanel(s, helpers, {
    selectedStudio: "Marvel Studios",
    studioTab: "market",
  });
  assert.match(market, /Lifetime WW Gross/);
  assert.match(market, /Sim Studio Revenue/);
  assert.match(market, /No simulated releases yet/);
});

test("parent company selection opens a dedicated consolidated profile", () => {
  const html = studioDirectoryPanel(makeWorld({ year: 2020 }), helpers, {
    studioView: "parents",
    selectedStudio: "parent:The Walt Disney Company",
    studioTab: "overview",
  });
  assert.match(html, /The Walt Disney Company/);
  assert.match(html, /← Back to Studio Directory/);
  assert.match(html, /data-action="inspectStudio" data-id="Marvel Studios"/);
  assert.doesNotMatch(html, /Parent Companies · Consolidated Market Share/);
});

test("filmography pagination keeps large catalogs to one page of rows", () => {
  const html = studioDirectoryPanel(makeWorld(), helpers, {
    selectedStudio: "Walt Disney Pictures",
    studioTab: "filmography",
    studioFilmSort: "title",
    studioFilmPage: 1,
  });
  const rows = [...html.matchAll(/<tr>/g)].length - 1;
  assert.ok(rows <= 18, "filmography page should show at most 18 titles, got " + rows);
  assert.match(html, /Next/);
});
