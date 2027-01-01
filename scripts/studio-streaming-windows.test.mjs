import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { library } from "../work/studio-empire/network.js";
import {
  renderStreamingHub,
  setStreamingTab,
  setWindowsQuery,
} from "../work/studio-empire/streaming-ui.js";
import { money } from "../work/studio-empire/currency.js";

function sandbox(extra = {}) {
  return create(
    {
      studio: "Signal Pictures",
      producer: "Austin Buhl",
      level: "1",
      cash: "1000000",
      seed: 42,
      year: extra.year ?? 2021,
      mode: "Sandbox",
      unlimited: true,
      rivals: 20,
      openStreaming: true,
      ...extra,
    },
    extra.seed ?? 42,
  );
}

function readyStudio(extra = {}) {
  const s = sandbox(extra);
  s.cash = Math.max(s.cash, 500000);
  s.rep = 70;
  return s;
}

const launch = {
  title: "Signal Play",
  price: 11,
  wait: 0,
  territories: 1,
  marketing: 80,
  content: 40,
  initial: "All",
};

const uiHelpers = {
  btn: (label, action, id = "", cls = "") =>
    `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`,
  field: (label, key, value = "", min, max) =>
    `<label>${label}<input name="${key}" value="${value}"${
      min == null ? "" : ` type="number" min="${min}" max="${max}"`
    }></label>`,
  form: (action, html, label, id = "") => `<form data-action="${action}" data-id="${id}">${html}<button>${label}</button></form>`,
  select: (label, key, opts, v) =>
    `<label>${label}<select name="${key}">${opts
      .map((x) => {
        const [id, t] = Array.isArray(x) ? x : [x, x];
        return `<option value="${id}" ${id === v ? "selected" : ""}>${t}</option>`;
      })
      .join("")}</select></label>`,
  panel: (title, body) => `<section><h3>${title}</h3>${body}</section>`,
  esc: (x) => String(x).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;"),
  money,
  filmLink: (f) => f.title,
  go: () => "",
  stats: () => "",
};

function libraryFilm(id, title, release) {
  return {
    id,
    title,
    stage: "Library",
    release,
    genre: "Drama",
    deals: [],
    offers: [],
    contracts: [],
    brands: [],
    audienceScore: 70,
  };
}

function windowCards(html) {
  const start = html.indexOf("Streaming windows");
  assert.ok(start >= 0, "Streaming windows panel is rendered");
  return html.slice(start);
}

test("Streaming windows lists the full owned library past the old 12-title cap", () => {
  let s = readyStudio();
  for (let i = 1; i <= 18; i++) s.films.push(libraryFilm(i, "Library Title " + String(i).padStart(2, "0"), i));
  s = command(s, "launch", launch);
  setStreamingTab("originals");
  setWindowsQuery("");
  const html = renderStreamingHub(s, uiHelpers);
  const panel = windowCards(html);
  assert.match(panel, /Streaming windows \(18\)/);
  assert.match(panel, /name="windowsQuery"/);
  const titles = [...panel.matchAll(/Library Title \d+/g)].map((m) => m[0]);
  assert.equal(new Set(titles).size, 18);
  assert.ok(titles.length > 12, "panel renders more than 12 titles");
  assert.match(panel, /Set window/);
  const uiSrc = readFileSync(new URL("../work/studio-empire/streaming-ui.js", import.meta.url), "utf8");
  assert.doesNotMatch(uiSrc, /filter\(\(f\) => !f\.original\)[\s\S]{0,80}slice\(0,\s*12\)/);
});

test("Streaming windows search filters titles and acquired catalogs stay in library()", () => {
  let s = readyStudio({ year: 2021 });
  for (let i = 0; i < 80; i++) s = command(s, "advance", { weeks: 1 });
  const lucas = s.companies.findIndex((c) => c.label === "Lucasfilm");
  assert.ok(lucas >= 0, "Lucasfilm is a rival studio");
  s = command(s, "acquireRivalStudio", { companyIndex: lucas });
  const owned = library(s);
  const acquired = owned.filter((f) => f.acquiredCatalog);
  assert.ok(acquired.length > 0, "Lucasfilm catalog is in the owned library");
  const starWars = acquired.filter((f) => /Star Wars/i.test(f.title));
  const indiana = acquired.filter((f) => /Indiana Jones|Raiders of the Lost Ark/i.test(f.title));
  assert.ok(starWars.length >= 6, "owned library includes Star Wars films");
  assert.ok(indiana.length >= 3, "owned library includes Indiana Jones films");
  s.rep = 70;
  s.cash = 500000;
  s = command(s, "launch", launch);
  setStreamingTab("originals");
  setWindowsQuery("");
  const html = renderStreamingHub(s, uiHelpers);
  const panel = windowCards(html);
  const eligible = library(s).filter((f) => !f.original);
  assert.ok(eligible.length > 12, "owned library including Lucasfilm is larger than 12 titles");
  assert.match(panel, new RegExp("Streaming windows \\(" + eligible.length + "\\)"));
  for (const film of [...starWars, ...indiana]) {
    assert.match(panel, new RegExp(film.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  const cards = [...panel.matchAll(/<article class="stream-card">/g)];
  assert.ok(cards.length > 12, "acquired catalog titles are listed past 12");
  assert.equal(cards.length, eligible.length);

  setWindowsQuery("Star Wars");
  const filtered = windowCards(renderStreamingHub(s, uiHelpers));
  const filteredCards = [...filtered.matchAll(/<article class="stream-card">/g)];
  assert.equal(filteredCards.length, starWars.length);
  assert.match(filtered, /Star Wars/);
  assert.doesNotMatch(filtered, /Raiders of the Lost Ark/);
  setWindowsQuery("");
});
