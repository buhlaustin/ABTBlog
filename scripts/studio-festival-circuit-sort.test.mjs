import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate, festivalCatalog, festivals } from "../work/studio-empire/calendar.js";
import { money } from "../work/studio-empire/currency.js";
import {
  screens,
  sortFestivalCircuit,
  nextFestCircuitSort,
} from "../work/studio-empire/industry-ui.js";

const src = (f) => readFileSync(new URL("../work/studio-empire/" + f, import.meta.url), "utf8");

function career(opts = {}, seed = 2026) {
  return migrate(
    create({ studio: "Quartz", producer: "Rae", year: 2026, cash: 250000, level: 1, ...opts }, seed),
  );
}

function helpers(overrides = {}) {
  return {
    esc: (x) => String(x ?? ""),
    btn: (l, a, v) => `<button data-action="${a}" data-id="${v}">${l}</button>`,
    form: (a, b) => `<form data-action="${a}">${b}</form>`,
    field: () => "",
    select: (label, key, values) =>
      `<label>${label}<select name="${key}">${(values || [])
        .map((x) => {
          const [id, t] = Array.isArray(x) ? x : [x, x];
          return `<option value="${id}">${t}</option>`;
        })
        .join("")}</select></label>`,
    table: () => "",
    stats: () => "",
    panel: (t, b) => `<h3>${t}</h3>${b}`,
    go: (i, l) => `<button data-page="${i}">${l ?? ""}</button>`,
    money,
    person: () => "Director",
    filmLink: (f) => f.title,
    ...overrides,
  };
}

function circuitHtml(s, sort = {}) {
  return screens(s, helpers({ festSubTab: "circuit", ...sort })).views[3]();
}

function marketHtml(s, sort = {}) {
  return screens(s, helpers({ festSubTab: "market", ...sort })).views[3]();
}

function circuitRows(html) {
  const table = html.match(/<table data-fest-circuit>[\s\S]*?<\/table>/);
  assert.ok(table, "festival circuit table is rendered");
  const body = table[0].match(/<tbody>([\s\S]*?)<\/tbody>/)[1];
  return [...body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((row) =>
    [...row[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((c) => c[1]),
  );
}

const EXPECTED_WEEKS = [4, 5, 7, 11, 17, 20, 32, 35, 36, 37, 39, 40, 45];
const EXPECTED_NAMES = [
  "Sundance Film Festival",
  "International Film Festival Rotterdam",
  "Berlin International Film Festival",
  "SXSW Film Festival",
  "Tribeca Festival",
  "Cannes Film Festival",
  "Locarno Film Festival",
  "Venice International Film Festival",
  "Telluride Film Festival",
  "Toronto International Film Festival",
  "Fantastic Fest",
  "Busan International Film Festival",
  "AFI Fest",
];

test("festival catalog index order stays stable for saved submissions", () => {
  assert.deepEqual(
    festivals.slice(0, 5).map((f) => f[0]),
    [
      "Sundance Film Festival",
      "SXSW Film Festival",
      "Cannes Film Festival",
      "Venice International Film Festival",
      "Toronto International Film Festival",
    ],
  );
  assert.equal(festivalCatalog.length, 13);
});

test("Festival circuit defaults to chronological week order", () => {
  const html = circuitHtml(career());
  const rows = circuitRows(html);
  assert.deepEqual(
    rows.map((r) => Number(r[1])),
    EXPECTED_WEEKS,
  );
  assert.deepEqual(
    rows.map((r) => r[0]),
    EXPECTED_NAMES,
  );
  assert.match(html, /<th scope="col" aria-sort="ascending"><button type="button" class="fest-sort" data-action="festCircuitSort" data-id="week">Week <span class="fest-sort-ind"/);
  assert.match(html, /data-id="name">Festival<\/button>/);
  assert.match(html, /data-id="preference">Preference<\/button>/);
  assert.match(html, /data-id="budget">Budget ceiling<\/button>/);
  assert.match(html, /data-id="fee">Entry \/ attendance<\/button>/);
});

test("Festival circuit headers sort every column and toggle direction", () => {
  const s = career();
  const byName = circuitRows(circuitHtml(s, { festSort: "name", festDir: "asc" }));
  assert.deepEqual(
    byName.map((r) => r[0]),
    [...EXPECTED_NAMES].sort((a, b) => a.localeCompare(b)),
  );

  const weekDesc = circuitRows(circuitHtml(s, { festSort: "week", festDir: "desc" }));
  assert.deepEqual(
    weekDesc.map((r) => Number(r[1])),
    [...EXPECTED_WEEKS].reverse(),
  );
  const weekDescHtml = circuitHtml(s, { festSort: "week", festDir: "desc" });
  assert.match(weekDescHtml, /aria-sort="descending"/);
  assert.match(weekDescHtml, /▼/);

  const pref = circuitRows(circuitHtml(s, { festSort: "preference", festDir: "asc" }));
  const prefs = pref.map((r) => r[2]);
  assert.deepEqual(prefs, [...prefs].sort((a, b) => a.localeCompare(b)));

  const budgetAsc = circuitRows(circuitHtml(s, { festSort: "budget", festDir: "asc" }));
  const openCount = festivalCatalog.filter((f) => !Number.isFinite(f.max)).length;
  assert.ok(budgetAsc.slice(0, -openCount).every((r) => r[3] !== "Open"));
  assert.ok(budgetAsc.slice(-openCount).every((r) => r[3] === "Open"));
  const finite = budgetAsc.filter((r) => r[3] !== "Open").map((r) => r[3]);
  const catalogFinite = festivalCatalog
    .filter((f) => Number.isFinite(f.max))
    .sort((a, b) => a.max - b.max || a.label.localeCompare(b.label))
    .map((f) => money(f.max));
  assert.deepEqual(finite, catalogFinite);

  const budgetDesc = circuitRows(circuitHtml(s, { festSort: "budget", festDir: "desc" }));
  assert.ok(budgetDesc.slice(0, openCount).every((r) => r[3] === "Open"));
  assert.ok(budgetDesc.slice(openCount).every((r) => r[3] !== "Open"));

  const feeAsc = circuitRows(circuitHtml(s, { festSort: "fee", festDir: "asc" }));
  const fees = feeAsc.map((r) => r[4]);
  const expectedFees = [...festivalCatalog]
    .sort((a, b) => a.prestige - b.prestige || a.label.localeCompare(b.label))
    .map((f) => money(Math.round(f.prestige / 4)) + " / " + money(f.prestige));
  assert.deepEqual(fees, expectedFees);
});

test("sortFestivalCircuit breaks week ties by festival name and treats Open as no ceiling", () => {
  const rows = [
    { row: ["Zulu Fest", 10, 50, "Drama", 8000] },
    { row: ["Alpha Fest", 10, 40, "Horror", Infinity] },
    { row: ["Mid Fest", 4, 60, "Comedy", 5000] },
  ];
  assert.deepEqual(
    sortFestivalCircuit(rows, "week", "asc").map((x) => x.row[0]),
    ["Mid Fest", "Alpha Fest", "Zulu Fest"],
  );
  assert.deepEqual(
    sortFestivalCircuit(rows, "budget", "asc").map((x) => x.row[0]),
    ["Mid Fest", "Zulu Fest", "Alpha Fest"],
  );
  assert.deepEqual(
    sortFestivalCircuit(rows, "budget", "desc").map((x) => x.row[0]),
    ["Alpha Fest", "Zulu Fest", "Mid Fest"],
  );
});

test("clicking the active festival column toggles direction; another column starts ascending", () => {
  assert.deepEqual(nextFestCircuitSort("week", "asc", "week"), { sortBy: "week", sortDir: "desc" });
  assert.deepEqual(nextFestCircuitSort("week", "desc", "week"), { sortBy: "week", sortDir: "asc" });
  assert.deepEqual(nextFestCircuitSort("week", "desc", "name"), { sortBy: "name", sortDir: "asc" });
  assert.deepEqual(nextFestCircuitSort("name", "asc", "budget"), { sortBy: "budget", sortDir: "asc" });
});

test("Submit to and Festival market filters list festivals in week order", () => {
  let s = career();
  s = command(s, "advance", { weeks: 4 });
  s.films.push({
    id: 4242,
    title: "Harbor Lights",
    genre: "Drama",
    stage: "Marketing",
    budget: 4000,
    series: false,
  });
  const html = circuitHtml(s);
  const market = marketHtml(s);
  const submit = html.match(/<select name="fest">([\s\S]*?)<\/select>/);
  assert.ok(submit, "submit selector is present for a finished cut");
  const submitNames = [...submit[1].matchAll(/<option value="(\d+)">([^<]+)<\/option>/g)].map((m) => ({
    index: Number(m[1]),
    name: m[2],
  }));
  const submitWeeks = submitNames.map((x) => festivalCatalog[x.index].week);
  assert.deepEqual(
    submitWeeks,
    [...submitWeeks].sort((a, b) => a - b),
  );
  assert.equal(submitNames[0].name, "Sundance Film Festival");
  assert.equal(submitNames[0].index, 0, "submit values keep original festival indices");

  const filter = market.match(/<select data-fest-filter="festival">([\s\S]*?)<\/select>/);
  assert.ok(filter, "festival market filter is present");
  const filterNames = [...filter[1].matchAll(/<option value="([^"]+)">/g)]
    .map((m) => m[1])
    .filter(Boolean);
  if (filterNames.length > 1) {
    const weeks = filterNames.map((name) => festivalCatalog.find((f) => f.label === name).week);
    assert.deepEqual(
      weeks,
      [...weeks].sort((a, b) => a - b),
    );
  }
});

test("festival circuit sort state is stored in page UI state so ticks do not reset it", () => {
  const ui = src("ui.js");
  assert.match(ui, /festSort: "week", festDir: "asc"/);
  assert.match(ui, /festSort: p4dState\.festSort \|\| "week"/);
  assert.match(ui, /case "festCircuitSort"/);
  assert.match(ui, /nextFestCircuitSort/);
});
