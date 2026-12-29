import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { computeBalanceSheet } from "../work/studio-empire/corporate.js";
import { capTable } from "../work/studio-empire/ownership.js";
import { money } from "../work/studio-empire/currency.js";
import {
  CAP_TABLE_SUB_TABS,
  CAP_TABLE_ALERT_MAX_AGE_WEEKS,
  capTableAlertKey,
  isCapTableAlertStale,
  capTableAndStartupPanel,
} from "../work/studio-empire/phase4c-ui.js";

function makeStudio(opts = {}) {
  return create(
    {
      studio: "Subtab Pictures",
      producer: "Austin",
      year: 2026,
      level: 1,
      startPreset: "bootstrapped",
      ...opts,
    },
    4242,
  );
}

function makeUiHelpers() {
  const esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
  const panel = (title, body) => "<section><h3>" + title + "</h3>" + body + "</section>";
  const stats = (items) =>
    '<div class="stats">' +
    items.map(([a, b]) => "<div><small>" + a + "</small><b>" + b + "</b></div>").join("") +
    "</div>";
  const table = (cols, rows) =>
    rows.length
      ? '<div class="scroll"><table><thead><tr>' +
        cols.split("|").map((c) => "<th>" + c + "</th>").join("") +
        "</tr></thead><tbody>" +
        rows.map((row) => "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
        "</tbody></table></div>"
      : "<p>No entries yet.</p>";
  const form = (action, html, label, id = "") =>
    `<form data-action="${action}" data-id="${id}">${html}<button class="gold">${label}</button></form>`;
  const field = (label, key, value = "") =>
    `<label>${label}<input required name="${key}" value="${esc(value)}" maxlength="150"></label>`;
  const select = (label, key, opts, v) =>
    `<label>${label}<select name="${key}">${opts
      .map((x) => {
        const [id, t] = Array.isArray(x) ? x : [x, x];
        return '<option value="' + esc(id) + '" ' + (id === v ? "selected" : "") + ">" + esc(t) + "</option>";
      })
      .join("")}</select></label>`;
  const btn = (label, action, id = "", cls = "") =>
    `<button type="button" class="${cls}" data-action="${action}" data-id="${id}">${label}</button>`;
  return { panel, stats, table, form, field, select, btn, esc, money };
}

function acceptPath(s, pathId, extra = {}) {
  const copy = structuredClone(s);
  copy.rules = { ...(copy.rules || {}), accept: true };
  return command(copy, "applyForFinancing", { pathId, ...extra });
}

function seedAcceptedOutcome(s, week = 5) {
  const next = structuredClone(s);
  next.week = week;
  next.startup = {
    ...(next.startup || {}),
    lastOutcome: {
      week,
      name: "Y Combinator",
      approved: true,
      amount: 500,
      dilutive: true,
      equityPct: 7,
    },
  };
  return next;
}

test("Cap Table & Startup exposes exactly six named sub-tabs", () => {
  assert.equal(CAP_TABLE_SUB_TABS.length, 6);
  assert.deepEqual(
    CAP_TABLE_SUB_TABS.map(([id, label]) => [id, label]),
    [
      ["cap", "Cap Table"],
      ["financing", "Financing Hub"],
      ["credit", "Credit & Liquidity"],
      ["capital", "Capital Structure"],
      ["ipo", "IPO"],
      ["history", "History"],
    ],
  );
});

test("each Cap Table sub-tab renders its panel and keeps the shared summary strip", () => {
  const s = makeStudio();
  const helpers = makeUiHelpers();
  const expectations = {
    cap: /Capitalization Table &amp; Ownership|Capitalization Table & Ownership/,
    financing: /Corporate Lifecycle &amp; Financing Hub|Corporate Lifecycle & Financing Hub/,
    credit: /Studio Credit &amp; Revolving Liquidity Stack|Studio Credit & Revolving Liquidity Stack/,
    capital: /Capital Structure/,
    ipo: /Public Company &amp; IPO|Public Company & IPO/,
    history: /Permanent Funding History/,
  };

  for (const [id] of CAP_TABLE_SUB_TABS) {
    const html = capTableAndStartupPanel(s, helpers, { capTableTab: id });
    assert.match(html, /cap-startup-shell/);
    assert.match(html, /cap-startup-tabs/);
    if (id !== "ipo") assert.match(html, /Founder Ownership/);
    assert.match(html, new RegExp('data-action="capTableTab" data-id="' + id + '"'));
    assert.match(html, new RegExp('aria-selected="true"[^>]*data-id="' + id + '"|data-id="' + id + '"[^>]*aria-selected="true"'));
    assert.match(html, expectations[id]);
    // Only the active tab's main body panel should mount (History can mount 3 panels).
    if (id !== "history") {
      assert.ok(!html.includes("Permanent Funding History") || id === "history");
    }
    if (id === "cap") {
      assert.ok(!/Dilutive Capital — Equity/i.test(html));
      assert.ok(!/Studio Credit &amp; Revolving Liquidity Stack|Studio Credit & Revolving Liquidity Stack/i.test(html));
    }
    if (id === "financing") {
      assert.match(html, /Dilutive Capital — Equity &amp; Venture/i);
      assert.match(html, /Non-Dilutive Capital — Grants, Advances &amp; Production\/Slate Debt/i);
      assert.match(html, /Apply \(\$0\)|Launch Campaign/);
      assert.match(html, /class="stats cap-financing-kpis"/, "Financing Hub KPIs use the 4×3 desktop grid class");
      assert.match(html, /Maturity Stage/);
      assert.match(html, /Starting Preset/);
      assert.ok(!/Permanent Funding History/i.test(html), "History sections move off Financing Hub");
    }
    if (id === "history") {
      assert.match(html, /Corporate Lifecycle Milestones/);
      assert.match(html, /Recent Applications/);
    }
  }

  // Unknown tab falls back to Cap Table
  const fallback = capTableAndStartupPanel(s, helpers, { capTableTab: "nope" });
  assert.match(fallback, /Capitalization Table/);
  assert.match(fallback, /data-cap-tab="cap"/);
});

test("financing outcome banners auto-expire after more than 10 in-game weeks", () => {
  assert.equal(CAP_TABLE_ALERT_MAX_AGE_WEEKS, 10);
  assert.equal(isCapTableAlertStale(5, 15), false, "exactly 10 weeks old still visible");
  assert.equal(isCapTableAlertStale(5, 16), true, "11 weeks old must hide");

  const helpers = makeUiHelpers();
  const fresh = seedAcceptedOutcome(makeStudio(), 5);
  fresh.week = 10;
  const freshHtml = capTableAndStartupPanel(fresh, helpers, { capTableTab: "cap" });
  assert.match(freshHtml, /Accepted &amp; Funded/);
  assert.match(freshHtml, /notice-banner-dismiss/);
  assert.match(freshHtml, /data-action="dismissCapTableAlert"/);

  const stale = structuredClone(fresh);
  stale.week = 16; // 11 weeks after week-5 outcome
  const staleHtml = capTableAndStartupPanel(stale, helpers, { capTableTab: "cap" });
  assert.doesNotMatch(staleHtml, /Accepted &amp; Funded/);
  assert.doesNotMatch(staleHtml, /notice-banner/);
  // Underlying financing history must remain untouched
  assert.equal(stale.startup.lastOutcome.approved, true);
  assert.equal(stale.startup.lastOutcome.week, 5);
});

test("manual dismiss hides the banner via UI state without altering financing history", () => {
  const helpers = makeUiHelpers();
  const s = seedAcceptedOutcome(makeStudio(), 3);
  s.week = 5;
  const key = capTableAlertKey("app", 3, "Y Combinator");
  assert.equal(key, "app:3:Y Combinator");

  const shown = capTableAndStartupPanel(s, helpers, { capTableTab: "financing" });
  assert.match(shown, /Accepted &amp; Funded/);
  assert.match(shown, new RegExp('data-id="' + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"'));

  const dismissed = capTableAndStartupPanel(s, helpers, {
    capTableTab: "financing",
    capTableDismissedAlert: key,
  });
  assert.doesNotMatch(dismissed, /Accepted &amp; Funded/);
  assert.equal(s.startup.lastOutcome.name, "Y Combinator");
  assert.equal(s.startup.lastOutcome.approved, true);

  // A different/newer outcome key still shows
  const newer = structuredClone(s);
  newer.week = 8;
  newer.startup.lastOutcome = {
    week: 8,
    name: "Arts Grant",
    approved: true,
    amount: 100,
    dilutive: false,
  };
  const newerHtml = capTableAndStartupPanel(newer, helpers, {
    capTableTab: "cap",
    capTableDismissedAlert: key,
  });
  assert.match(newerHtml, /Accepted &amp; Funded/);
  assert.match(newerHtml, /Arts Grant/);
});

test("UI-only Cap Table pass does not change ownership or financing calculations", () => {
  let s = makeStudio();
  assert.equal(s.cash, 0);
  assert.equal(capTable(s).founderPct, 100);

  // Non-dilutive grant
  const grant = acceptPath(s, "arts_micro_grant");
  assert.equal(capTable(grant).founderPct, 100);
  assert.ok(grant.cash > 0);
  assert.equal(computeBalanceSheet(grant).reconciles, true);

  // Dilutive friends & family
  const dil = acceptPath(s, "friends_and_family");
  assert.ok(Math.abs(capTable(dil).founderPct - 96) < 0.01);
  assert.ok(Math.abs(capTable(dil).exactTotalPct - 100) < 0.001);
  assert.equal(computeBalanceSheet(dil).reconciles, true);

  // Rendering every sub-tab must not mutate save/state math
  const helpers = makeUiHelpers();
  const beforeCash = dil.cash;
  const beforeFounder = capTable(dil).founderPct;
  const beforeOutcome = structuredClone(dil.startup.lastOutcome);
  for (const [id] of CAP_TABLE_SUB_TABS) {
    capTableAndStartupPanel(dil, helpers, { capTableTab: id });
  }
  assert.equal(dil.cash, beforeCash);
  assert.equal(capTable(dil).founderPct, beforeFounder);
  assert.deepEqual(dil.startup.lastOutcome, beforeOutcome);
});
