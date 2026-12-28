import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import {
  createAgreement,
  listAgreements,
  parseAgreementSpec,
} from "../work/studio-empire/distribution.js";
import {
  distributionPanel,
  setDistributionTab,
  setSelectedAgreement,
} from "../work/studio-empire/distribution-ui.js";

function career(opts = {}, seed = 2016) {
  return create(
    { studio: "Quartz", producer: "Rae", year: 2016, cash: 80000, level: 1, ...opts },
    seed,
  );
}

function marketingFilm(s, extra = {}) {
  const f = {
    id: ++s.seq,
    title: extra.title || "Developmental Feature",
    genre: "Drama",
    stage: "Marketing",
    budget: 4000,
    ads: 500,
    quality: 70,
    script: 68,
    weekly: [],
    history: [],
    contracts: [],
    brands: [],
    spots: [],
    deals: [],
    offers: [],
    cast: [],
    crew: [],
    dom: 0,
    int: 0,
    cost: 0,
    revenue: 0,
    buzz: 20,
    awareness: 20,
    chemistry: 0,
    rating: "PG-13",
    audience: "Adults",
    kind: "Original",
    ...extra,
  };
  s.films.push(f);
  return f;
}

const helpers = {
  panel: (t, b) => "<section><h3>" + t + "</h3>" + b + "</section>",
  stats: (rows) => rows.map(([k, v]) => k + ":" + v).join(" | "),
  table: (h, rows) =>
    "<table><thead><tr>" +
    h.split("|").map((c) => "<th>" + c + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
    "</tbody></table>",
  btn: (label, action, id = "", cls = "") =>
    "<button" +
    (cls ? ' class="' + cls + '"' : "") +
    ' data-action="' +
    action +
    '" data-id="' +
    id +
    '">' +
    label +
    "</button>",
  form: (a, b, l) => '<form data-action="' + a + '">' + b + l + "</form>",
  field: (l, k) => "<label>" + l + '<input name="' + k + '"></label>',
  select: (l, k, opts) =>
    "<label>" +
    l +
    '<select name="' +
    k +
    '">' +
    opts.map((o) => (Array.isArray(o) ? '<option value="' + o[0] + '">' + o[1] + "</option>" : "<option>" + o + "</option>")).join("") +
    "</select></label>",
  esc: (v) => String(v ?? ""),
  money: (n) => "$" + Number(n || 0).toLocaleString(),
};

function signExhibition(s, extra = {}) {
  const spec = parseAgreementSpec(s, {
    kind: "exhibition",
    exhibitor: extra.exhibitor || "regal",
    guaranteedFilms: 1,
    optionFilms: 0,
    optionalFilms: 0,
    studioShare: 45,
    exhibitorShare: 55,
    domestic: true,
    international: false,
    ...extra,
  });
  return createAgreement(s, spec, () => {}, { sign: true });
}

function overviewHtml(s) {
  setDistributionTab("overview");
  setSelectedAgreement(null);
  return distributionPanel(s, helpers);
}

function sectionBetween(html, heading) {
  const start = html.indexOf("<h3>" + heading + "</h3>");
  if (start < 0) return "";
  const after = html.slice(start);
  const next = after.search(/<\/section>\s*<section>|<p class="historical-agreements-quiet"/);
  return next >= 0 ? after.slice(0, next) : after;
}

test("Current agreements lists only Active deals and keeps Overview as a single view", () => {
  const s = career();
  const active = signExhibition(s, { exhibitor: "regal", title: "Active Regal Deal" });
  active.title = "Active Regal Deal";
  const fulfilled = signExhibition(s, { exhibitor: "amc" });
  fulfilled.title = "Fulfilled AMC Deal";
  fulfilled.status = "Fulfilled";
  fulfilled.endWeek = s.week - 10;
  const film = marketingFilm(s, { title: "Delivered Title", stage: "Library", dom: 12000, int: 8000 });
  fulfilled.filmIds.push(film.id);
  film.distributionAgreementId = fulfilled.id;
  const terminated = signExhibition(s, { exhibitor: "cinemark" });
  terminated.title = "Terminated Cinemark Deal";
  terminated.status = "Terminated";
  terminated.endWeek = s.week - 5;
  const expired = signExhibition(s, { exhibitor: "marcus" });
  expired.title = "Expired Marcus Deal";
  expired.status = "Expired";
  expired.endWeek = s.week - 20;

  const html = overviewHtml(s);
  assert.match(html, /Overview & Agreements/);
  assert.doesNotMatch(html, /Historical Agreements<\/button>|data-action="distTab"[^>]*>Historical/i);
  assert.match(html, /<h3>Current agreements<\/h3>/);
  assert.match(html, /<h3>Historical Agreements<\/h3>/);

  const current = sectionBetween(html, "Current agreements");
  const historical = sectionBetween(html, "Historical Agreements");
  assert.match(current, /Active Regal Deal/);
  assert.match(current, /agreement-list-card/);
  assert.doesNotMatch(current, /Fulfilled AMC Deal/);
  assert.doesNotMatch(current, /Terminated Cinemark Deal/);
  assert.doesNotMatch(current, /Expired Marcus Deal/);
  assert.doesNotMatch(current, /historical-agreement-row/);

  assert.match(historical, /historical-agreement-list/);
  assert.match(historical, /historical-agreement-row/);
  assert.match(historical, /<details class="historical-agreement-row">/);
  assert.match(historical, /<summary class="historical-agreement-summary">/);
  assert.doesNotMatch(historical, /Active Regal Deal/);
  assert.match(historical, /AMC Theatres/);
  assert.match(historical, /Cinemark/);
  assert.match(historical, /Marcus/);
  assert.match(historical, /historical-agreement-status historical-status-fulfilled[^>]*>Fulfilled</);
  assert.match(historical, /historical-agreement-status historical-status-terminated[^>]*>Terminated</);
  assert.match(historical, /historical-agreement-status historical-status-expired[^>]*>Expired</);
  assert.match(historical, /film delivered|films delivered/);
  assert.match(historical, /historical-agreement-details/);
  assert.match(historical, /Open agreement/);

  const activeOnly = listAgreements(s, { status: "Active" });
  assert.equal(activeOnly.length, 1);
  assert.equal(activeOnly[0].id, active.id);
});

test("Current agreements shows a compact empty state when only historical deals exist", () => {
  const s = career();
  const ended = signExhibition(s, { exhibitor: "regal" });
  ended.status = "Terminated";
  ended.endWeek = s.week - 2;
  const html = overviewHtml(s);
  const current = sectionBetween(html, "Current agreements");
  assert.match(current, /agreement-empty/);
  assert.match(current, /No active agreements/);
  assert.doesNotMatch(current, /agreement-list-card/);
  assert.match(html, /Historical Agreements/);
  assert.match(html, /historical-agreement-row/);
  assert.match(html, /Terminated/);
});

test("Historical Agreements hides when there are no fulfilled, terminated, or expired deals", () => {
  const s = career();
  signExhibition(s, { exhibitor: "regal" });
  const html = overviewHtml(s);
  assert.match(html, /Current agreements/);
  assert.doesNotMatch(html, /Historical Agreements/);
  assert.doesNotMatch(html, /historical-agreement-row/);
});

test("Historical Agreements sorts most recent first", () => {
  const s = career();
  const older = signExhibition(s, { exhibitor: "amc" });
  older.status = "Expired";
  older.endWeek = 40;
  older.title = "Older Expired";
  const newer = signExhibition(s, { exhibitor: "regal" });
  newer.status = "Fulfilled";
  newer.endWeek = 90;
  newer.title = "Newer Fulfilled";
  const mid = signExhibition(s, { exhibitor: "cinemark" });
  mid.status = "Terminated";
  mid.endWeek = 70;
  mid.history = [{ week: 75, text: "Terminated" }];
  mid.title = "Mid Terminated";

  const html = overviewHtml(s);
  const historical = sectionBetween(html, "Historical Agreements");
  const regalAt = historical.indexOf("Regal Cinemas");
  const cinemarkAt = historical.indexOf("Cinemark");
  const amcAt = historical.indexOf("AMC Theatres");
  assert.ok(regalAt >= 0 && cinemarkAt >= 0 && amcAt >= 0);
  assert.ok(regalAt < cinemarkAt, "newer fulfilled should appear before mid terminated");
  assert.ok(cinemarkAt < amcAt, "mid terminated should appear before older expired");
});
