import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  evaluateFinancingOdds,
  eligibleFinancingPaths,
  FINANCING_PATH_MAP,
} from "../work/studio-empire/startup-finance.js";
import { currentEquityValuation } from "../work/studio-empire/ownership.js";
import { capTableAndStartupPanel } from "../work/studio-empire/phase4c-ui.js";
import { money } from "../work/studio-empire/currency.js";

const HIGH_VAL = 34_583_000; // $34.583B in $K
const STRATEGIC_CAP = 1_500_000;

function conglomerateAt(valK, seed = 34583) {
  const s = create(
    { studio: "Apex Global Media", producer: "Morgan", year: 2026, level: 1, startPreset: "conglomerate" },
    seed,
  );
  s.cash = valK;
  return s;
}

function acceptPath(s, pathId, extra = {}) {
  const copy = structuredClone(s);
  copy.rules = { ...(copy.rules || {}), accept: true, bypassFinancingEligibility: true };
  return command(copy, "applyForFinancing", { pathId, ...extra });
}

function fairPct(raise, pre, listed) {
  const raw = Math.round((raise / (pre + raise)) * 10000) / 100;
  if (raw < listed) return Math.max(0.1, Math.min(listed, raw));
  return listed;
}

function impliedPost(raise, equityPct) {
  return Math.round((raise * 100) / equityPct);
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

test("capped Strategic Co-Financing at $34.583B prices 4.16% equity with no down-round haircut", () => {
  const s = conglomerateAt(HIGH_VAL);
  assert.equal(currentEquityValuation(s), HIGH_VAL);

  const ev = evaluateFinancingOdds(s, "inst_strategic_cofinance");
  assert.equal(ev.eligible, true);
  assert.equal(ev.amount, STRATEGIC_CAP);
  assert.equal(ev.equityPct, 4.16, "1.5 / (34.583 + 1.5) rounds to 4.16%");
  assert.notEqual(ev.equityPct, 10);
  assert.match(ev.path.description, /\$1\.5B/);
  assert.match(ev.path.description, /scaled to valuation/);
  assert.doesNotMatch(ev.path.description, /\$15M–\$200M/);

  const listed = eligibleFinancingPaths(s).available.find((e) => e.pathId === "inst_strategic_cofinance");
  assert.equal(listed.equityPct, 4.16);
  assert.equal(listed.amount, STRATEGIC_CAP);

  const html = capTableAndStartupPanel(s, makeUiHelpers(), { capTableTab: "financing" });
  assert.match(html, /Strategic Co-Financing/);
  assert.match(html, /4\.16% equity/);
  assert.match(html, /up to \$1\.5B, up to 10% equity scaled to valuation/);
  assert.doesNotMatch(html, /4\.160000/);

  const preMoney = currentEquityValuation(s);
  const closed = acceptPath(s, "inst_strategic_cofinance");
  const holder = closed.ownership.shareholders.find((h) => /Strategic Co-Financing/.test(h.round || h.name || ""));
  assert.ok(holder, "Strategic round must add a priced shareholder");
  const expectedPost = preMoney + STRATEGIC_CAP;
  assert.ok(
    Math.abs(holder.postMoneyAtEntry - expectedPost) / expectedPost < 0.01,
    "postMoneyAtEntry " + holder.postMoneyAtEntry + " must be within 1% of pre-money + $1.5B (" + expectedPost + ")",
  );
  assert.equal(closed.startup.fundingHistory.at(-1).equityPct, 4.16);
});

test("other capped dilutive paths scale equity to fair post-money at high valuations", () => {
  const s = conglomerateAt(HIGH_VAL, 34584);
  const cases = [
    { id: "inst_growth_mezzanine", cap: 1_000_000, listed: 10 },
    { id: "pe_growth_recap", cap: 400_000, listed: 14 },
    { id: "slate_equity_co_investor", cap: 150_000, listed: 8 },
    { id: "vc_series_a", cap: 25_000, listed: 16 },
    { id: "vc_series_b", cap: 75_000, listed: 14 },
    { id: "vc_series_c", cap: 180_000, listed: 12 },
  ];

  for (const c of cases) {
    const ev = evaluateFinancingOdds(s, c.id);
    assert.equal(ev.amount, c.cap, c.id + " must offer the dollar cap at $34.583B");
    const expected = fairPct(c.cap, HIGH_VAL, c.listed);
    assert.equal(ev.equityPct, expected, c.id + " equity must scale to fair post-money");
    assert.ok(ev.equityPct < c.listed, c.id + " must not keep the listed " + c.listed + "% at conglomerate scale");
    if (c.cap >= 150_000) {
      const post = impliedPost(c.cap, ev.equityPct);
      const fairPost = HIGH_VAL + c.cap;
      assert.ok(
        Math.abs(post - fairPost) / fairPost < 0.01,
        c.id + " implied post-money " + post + " must stay within 1% of " + fairPost,
      );
    }
  }

  // Follow-on gross cap is $3B, which binds above ~$47B. At $60B the 6% float must scale down.
  let pub = conglomerateAt(60_000_000, 34585);
  pub = command(pub, "launchIPO", { ticker: "APEX", floatPct: 20 });
  pub.cash = 60_000_000;
  if (pub.ownership?.publicCompany) pub.ownership.publicCompany.marketCap = 60_000_000;
  const follow = evaluateFinancingOdds(pub, "inst_public_follow_on");
  const followVal = Math.max(currentEquityValuation(pub), pub.ownership?.publicCompany?.marketCap || 0);
  const gross = 3_000_000;
  assert.equal(follow.amount, Math.round(gross * 0.97));
  const expectedFollow = fairPct(gross, followVal, 6);
  assert.equal(follow.equityPct, expectedFollow);
  assert.ok(follow.equityPct < 6, "Follow-on float must scale below 6% once the $3B gross cap binds");
  const followPost = impliedPost(gross, follow.equityPct);
  assert.ok(Math.abs(followPost - (followVal + gross)) / (followVal + gross) < 0.01);
});

test("below-cap studios keep listed equity percentages for startup, VC, and mid-scale raises", () => {
  const boot = create(
    { studio: "ZeroStart Pictures", producer: "Austin", year: 2026, level: 1, startPreset: "bootstrapped" },
    2001,
  );
  assert.equal(evaluateFinancingOdds(boot, "vc_pre_seed").equityPct, FINANCING_PATH_MAP.vc_pre_seed.equityPct);
  assert.equal(evaluateFinancingOdds(boot, "friends_and_family").equityPct, 4);

  const venture = create(
    { studio: "Seeded Co", producer: "Casey", year: 2026, level: 1, startPreset: "venture" },
    3302,
  );
  const seriesA = evaluateFinancingOdds(venture, "vc_series_a");
  assert.ok(seriesA.amount < 25000, "Venture-scale Series A must stay below the $25M cap");
  assert.equal(seriesA.equityPct, 16);

  const mid = create(
    { studio: "Established Studio", producer: "Austin", year: 2026, level: 1, startPreset: "established" },
    4402,
  );
  const strategicMid = evaluateFinancingOdds(mid, "inst_strategic_cofinance");
  if (strategicMid.amount < STRATEGIC_CAP) {
    assert.equal(strategicMid.equityPct, 10, "Below-cap Strategic Co-Financing keeps 10% equity");
  }

  const cong = create(
    { studio: "Apex Global Media", producer: "Morgan", year: 2026, level: 1, startPreset: "conglomerate" },
    5501,
  );
  const strategic1B = evaluateFinancingOdds(cong, "inst_strategic_cofinance");
  assert.ok(strategic1B.amount < STRATEGIC_CAP, "$1B conglomerate strategic check stays below the $1.5B cap");
  assert.equal(strategic1B.equityPct, 10);

  const closed = acceptPath(venture, "vc_series_a");
  assert.equal(closed.startup.fundingHistory.at(-1).equityPct, 16);
});
