import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  defaultSlateView,
  nextSlateSort,
  scheduledReleaseWeek,
  slateTableHtml,
  sortSlate,
} from "../work/studio-empire/slate-table.js";

const helpers = {
  btn: (label, action, id = "", cls = "") =>
    `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`,
  filmLink: (f) => f.title,
  esc: (x) => String(x ?? ""),
};

function film(extra) {
  return {
    id: extra.id,
    title: extra.title,
    audience: extra.audience || "Adults",
    stage: extra.stage,
    left: extra.left ?? 0,
    duration: extra.duration ?? 8,
    cost: extra.cost ?? 1000,
    revenue: extra.revenue ?? 0,
    weekly: extra.weekly || [],
    release: extra.release ?? null,
    ...extra,
  };
}

function mixedSlate() {
  return [
    film({ id: 1, title: "Zebra Draft", stage: "Writing", left: 6, duration: 8 }),
    film({ id: 2, title: "Late Date", stage: "Scheduled", release: 40, left: 12, duration: 12 }),
    film({ id: 3, title: "Now Playing", stage: "In theaters", release: 10, weekly: [{ total: 800 }], revenue: 800, cost: 2200 }),
    film({ id: 4, title: "Campaign Push", stage: "Marketing", release: 22, left: 0, duration: 0, cost: 1800 }),
    film({ id: 5, title: "Soon Date", stage: "Scheduled", release: 16, left: 4, duration: 4 }),
    film({ id: 6, title: "Alpha Cut", stage: "Post", left: 2, duration: 6 }),
    film({ id: 7, title: "Second Screen", stage: "In theaters", release: 8, weekly: [{ total: 400 }, { total: 200 }], revenue: 600, cost: 1500 }),
    film({ id: 8, title: "Open Set", stage: "Filming", left: 5, duration: 10 }),
    film({ id: 9, title: "Beta Cut", stage: "Post", left: 2, duration: 6 }),
  ];
}

function titles(films) {
  return films.map((f) => f.title);
}

test("scheduled release week uses film.release, the Release Calendar booking field", () => {
  assert.equal(scheduledReleaseWeek(film({ title: "Booked", stage: "Scheduled", release: 18 })), 18);
  assert.equal(scheduledReleaseWeek(film({ title: "Campaign", stage: "Marketing", release: 21 })), 21);
  assert.equal(scheduledReleaseWeek(film({ title: "Draft", stage: "Writing" })), null);
  assert.equal(scheduledReleaseWeek(film({ title: "Playing", stage: "In theaters", release: 9 })), null);
});

test("default slate order is theaters, then scheduled by soonest release, then development", () => {
  const ordered = sortSlate(mixedSlate(), defaultSlateView());
  assert.deepEqual(titles(ordered), [
    "Now Playing",
    "Second Screen",
    "Soon Date",
    "Campaign Push",
    "Late Date",
    "Alpha Cut",
    "Beta Cut",
    "Open Set",
    "Zebra Draft",
  ]);
});

test("development ties break by title after stage progress and weeks left", () => {
  const ordered = sortSlate(
    [
      film({ id: 1, title: "Zulu Post", stage: "Post", left: 3 }),
      film({ id: 2, title: "Alpha Post", stage: "Post", left: 3 }),
      film({ id: 3, title: "Sooner Post", stage: "Post", left: 1 }),
    ],
    defaultSlateView(),
  );
  assert.deepEqual(titles(ordered), ["Sooner Post", "Alpha Post", "Zulu Post"]);
});

test("header sort reorders rows below in-theaters films and keeps theaters pinned on top", () => {
  const byTitle = sortSlate(mixedSlate(), { sort: "title", dir: "asc" });
  assert.deepEqual(titles(byTitle).slice(0, 2), ["Now Playing", "Second Screen"]);
  assert.deepEqual(titles(byTitle).slice(2), [
    "Alpha Cut",
    "Beta Cut",
    "Campaign Push",
    "Late Date",
    "Open Set",
    "Soon Date",
    "Zebra Draft",
  ]);

  const bySpent = sortSlate(mixedSlate(), { sort: "spent", dir: "desc" });
  assert.equal(bySpent[0].stage, "In theaters");
  assert.equal(bySpent[1].stage, "In theaters");
  assert.ok(bySpent.slice(2).every((f) => f.stage !== "In theaters"));
  const restSpent = bySpent.slice(2).map((f) => f.cost);
  assert.deepEqual(restSpent, [...restSpent].sort((a, b) => b - a));
});

test("header clicks cycle asc, desc, then back to the default order", () => {
  let view = defaultSlateView();
  view = nextSlateSort(view, "title");
  assert.deepEqual(view, { sort: "title", dir: "asc" });
  view = nextSlateSort(view, "title");
  assert.deepEqual(view, { sort: "title", dir: "desc" });
  view = nextSlateSort(view, "title");
  assert.deepEqual(view, defaultSlateView());
  view = nextSlateSort({ sort: "spent", dir: "desc" }, "release");
  assert.deepEqual(view, { sort: "release", dir: "asc" });
  view = nextSlateSort(view, "default");
  assert.deepEqual(view, defaultSlateView());
});

test("slate table shows release weeks, sort indicators, and a default-sort control", () => {
  const html = slateTableHtml(mixedSlate(), defaultSlateView(), helpers);
  assert.match(html, /data-slate-table/);
  assert.match(html, /Soon Date/);
  assert.match(html, /Wk 17/);
  assert.match(html, /data-action="slateSort"/);
  assert.doesNotMatch(html, /Default sort/);

  const sorted = slateTableHtml(mixedSlate(), { sort: "title", dir: "asc" }, helpers);
  assert.match(sorted, /aria-sort="ascending"/);
  assert.match(sorted, /Production ▲/);
  assert.match(sorted, /Default sort/);
  const body = sorted.match(/<tbody>([\s\S]*?)<\/tbody>/)[1];
  const rowTitles = [...body.matchAll(/<tr><td>([^<]+)<\/td>/g)].map((m) => m[1]);
  assert.deepEqual(rowTitles.slice(0, 2), ["Now Playing", "Second Screen"]);
});

test("Dashboard and Productions render the shared sorted slate table", () => {
  const ui = readFileSync(new URL("../work/studio-empire/ui.js", import.meta.url), "utf8");
  assert.match(ui, /slateTableHtml/);
  assert.match(ui, /sortSlate\(slate\(\), slateView\)/);
  assert.match(ui, /slateList\(slate\(\)\)/);
  assert.match(ui, /case "slateSort"/);
  assert.match(ui, /let slateView = defaultSlateView\(\)/);
});
