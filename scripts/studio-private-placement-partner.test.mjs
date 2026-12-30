import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { capTable } from "../work/studio-empire/ownership.js";
import { capTableAndStartupPanel } from "../work/studio-empire/phase4c-ui.js";
import { previewPrivatePlacement } from "../work/studio-empire/public-markets.js";
import {
  eligibleCommercialPartners,
  selectCommercialPartner,
} from "../work/studio-empire/startup-finance.js";
import { money } from "../work/studio-empire/currency.js";

function publicStudio(seed = 58441) {
  let s = create(
    { studio: "Northline Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "conglomerate" },
    seed,
  );
  s.cash = 6_400_000;
  s = command(s, "launchIPO", { ticker: "NLX", floatPct: 15 });
  return s;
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
  const table = () => "";
  const form = (action, html, label, id = "") =>
    `<form data-action="${action}" data-id="${id}">${html}<button class="gold">${label}</button></form>`;
  const field = (label, key, value = "") =>
    `<label>${label}<input required name="${key}" value="${esc(value)}"></label>`;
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

test("private placement default partner matches the previous auto pick", () => {
  const s = publicStudio(58501);
  const auto = selectCommercialPartner(s, (s.ownership.placements || []).length + 1);
  const preview = previewPrivatePlacement(s, { pct: 5 });
  assert.equal(preview.partner, auto);
  const html = capTableAndStartupPanel(s, makeUiHelpers(), {
    capTableTab: "ipo",
    ipoSubTab: "actions",
  });
  assert.match(html, /name="placementPartner"/);
  assert.match(html, new RegExp(">" + auto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "<"));
});

test("eligible placement partners are alphabetical and include sandbox custom companies", () => {
  const s = publicStudio(58502);
  s.companies.push({
    label: "Sandbox Custom Studio",
    acquired: false,
    custom: true,
  });
  s.companies.push({
    label: "Acquired Rival",
    acquired: true,
  });
  const partners = eligibleCommercialPartners(s);
  assert.ok(partners.includes("Sandbox Custom Studio"));
  assert.ok(!partners.includes("Acquired Rival"));
  const sorted = partners.slice().sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
  assert.deepEqual(partners, sorted);
});

test("chosen partner flows through to the shareholder, ledger, and funding history", () => {
  let s = publicStudio(58503);
  const auto = previewPrivatePlacement(s, { pct: 5 }).partner;
  const partners = eligibleCommercialPartners(s);
  const chosen = partners.find((name) => name !== auto) || partners[0];
  assert.ok(chosen);
  assert.notEqual(chosen, auto);
  const preview = previewPrivatePlacement(s, { pct: 5, partner: chosen });
  assert.equal(preview.partner, chosen);
  s = command(s, "executePrivatePlacement", { pct: 5, partner: chosen });
  const holder = s.ownership.shareholders.find((h) => h.round === "Private Placement");
  assert.ok(holder);
  assert.equal(holder.name, chosen);
  assert.equal(holder.shares, preview.shares);
  const ledgerHit = (s.ledger || []).some((row) => String(row?.[1] || "") === "Private Placement · " + chosen);
  assert.ok(ledgerHit);
  const history = (s.startup?.fundingHistory || []).find((row) => row.pathId === "private_placement");
  assert.ok(history);
  assert.equal(history.investor, chosen);
  assert.equal(s.ownership.placements.at(-1).partner, chosen);
});

test("ineligible partner is rejected", () => {
  const s = publicStudio(58504);
  assert.throws(
    () => previewPrivatePlacement(s, { pct: 5, partner: "Not An Eligible Partner" }),
    /Pick an eligible partner/,
  );
  assert.throws(
    () => command(s, "executePrivatePlacement", { pct: 5, partner: "Not An Eligible Partner" }),
    /Pick an eligible partner/,
  );
});

test("private placement issues a whole number of shares", () => {
  let s = publicStudio(58505);
  const preview = previewPrivatePlacement(s, { pct: 5 });
  assert.equal(preview.shares, Math.floor(preview.shares));
  assert.ok(Number.isInteger(preview.shares));
  const raw = (s.ownership.totalShares * 5) / 100;
  assert.equal(preview.shares, Math.floor(raw));
  const expectedProceeds = Math.max(1, Math.round((preview.shares * preview.dealPrice) / 1000));
  assert.equal(preview.proceeds, expectedProceeds);
  const founderPct = capTable(s).founderPct;
  const expectedAfter = founderPct * (s.ownership.totalShares / (s.ownership.totalShares + preview.shares));
  assert.ok(Math.abs(preview.founderPctAfter - expectedAfter) < 1e-9);
  s = command(s, "executePrivatePlacement", { pct: 5, partner: preview.partner });
  const holder = s.ownership.shareholders.find((h) => h.round === "Private Placement");
  assert.equal(holder.shares, preview.shares);
  assert.ok(Number.isInteger(holder.shares));
});

test("placement card preview uses the persisted partner choice", () => {
  const s = publicStudio(58506);
  const auto = previewPrivatePlacement(s, { pct: 5 }).partner;
  const chosen = eligibleCommercialPartners(s).find((name) => name !== auto);
  const html = capTableAndStartupPanel(s, makeUiHelpers(), {
    capTableTab: "ipo",
    ipoSubTab: "actions",
    placementPartner: chosen,
    placementPct: 5,
    placementConfirm: true,
  });
  assert.match(html, new RegExp('name="placementPartner"[\\s\\S]*value="' + chosen.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"[^>]*selected'));
  assert.match(html, /<small>Partner<\/small><b>/);
  assert.match(html, new RegExp("<small>Partner</small><b>" + chosen.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "</b>"));
  assert.match(html, new RegExp('name="partner" value="' + chosen.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"'));
});
