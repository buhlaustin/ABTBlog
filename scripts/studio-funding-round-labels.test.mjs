import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import { migrate } from "../work/studio-empire/calendar.js";
import { money } from "../work/studio-empire/currency.js";
import { syncCareerTimeline } from "../work/studio-empire/career.js";
import { buildRetrospective } from "../work/studio-empire/retrospective.js";
import { equityAndCompPanel } from "../work/studio-empire/corporate-ui.js";
import {
  FUNDING_ROUND_TYPES,
  capTable,
  fundingRoundDropdownLabel,
  initOwnership,
  nextSeriesRoundLabel,
} from "../work/studio-empire/ownership.js";
import { capTableAndStartupPanel } from "../work/studio-empire/phase4c-ui.js";

function makeStudio(opts = {}, seed = 4242) {
  return create(
    {
      studio: "Label Pictures",
      producer: "Austin",
      year: 2026,
      level: 1,
      startPreset: "bootstrapped",
      cash: 25000,
      ...opts,
    },
    seed,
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
  return { panel, stats, table, form, field, select, btn, esc, money, date: () => "W0" };
}

function assertCleanLabel(value, where) {
  const text = String(value ?? "");
  assert.ok(text.trim(), where + " must be a non-empty round label");
  assert.notEqual(text, "undefined", where + " must not be the string undefined");
  assert.notEqual(text, "Undefined", where + " must not be Undefined");
  assert.doesNotMatch(text, /\bundefined\b/i, where + " must not contain undefined");
}

function raise(s, roundType, extra = {}) {
  return command(s, "raiseFundingRound", {
    roundType,
    investorName: extra.investorName || roundType + " Capital",
    equityPct: extra.equityPct ?? 4,
    amount: extra.amount ?? 800,
  });
}

test("every Capital Structure round type stores and renders a real label", () => {
  const helpers = makeUiHelpers();
  for (const spec of Object.values(FUNDING_ROUND_TYPES)) {
    let s = makeStudio({ studio: spec.id + " Studio" }, 5100 + spec.defaultPct);
    s = raise(s, spec.id, { investorName: spec.id + " Partners" });

    const expected =
      spec.id === "series_a" ? "Series A VC" : spec.label;
    const round = s.ownership.rounds.at(-1);
    const holder = s.ownership.shareholders.find((h) => h.name === spec.id + " Partners");
    const investor = s.corporate.investors.at(-1);

    assert.equal(round.roundName, expected);
    assertCleanLabel(round.roundName, spec.id + " o.rounds.roundName");
    assertCleanLabel(holder.round, spec.id + " shareholder.round");
    assertCleanLabel(investor.round, spec.id + " corporate investor.round");
    assert.equal(s.ownership.lastRoundOutcome.roundName, expected);
    assertCleanLabel(s.ownership.lastRoundOutcome.roundName, spec.id + " lastRoundOutcome");

    const newsHit = (s.news || []).some((n) => String(n.text || "").includes(expected));
    assert.ok(newsHit, spec.id + " news wire must include " + expected);
    const article = (s.press?.items || []).find((a) =>
      /funding-round/.test(a.source || "") || String(a.headline + " " + (a.body || []).join(" ")).includes(spec.id + " Partners"),
    );
    assert.ok(article, spec.id + " must publish an Industry News article");
    assertCleanLabel(article.headline, spec.id + " article headline");
    assert.match(article.headline + " " + article.body.join(" "), new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

    const historyHtml = capTableAndStartupPanel(s, helpers, { capTableTab: "history" });
    const capitalHtml = capTableAndStartupPanel(s, helpers, { capTableTab: "capital" });
    const bannerHtml = capTableAndStartupPanel(s, helpers, { capTableTab: "cap" });
    assert.match(historyHtml, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.doesNotMatch(historyHtml, />undefined<|>Undefined</);
    assert.doesNotMatch(capitalHtml, /undefined|Undefined/);
    assert.match(bannerHtml, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + " closed with"));

    const corpHtml = equityAndCompPanel(s, helpers);
    assert.match(corpHtml, new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.doesNotMatch(corpHtml, />undefined<|>Undefined</);

    const timeline = syncCareerTimeline(s);
    const entry = timeline.find((e) => e.id === "round_" + round.id);
    assert.ok(entry, spec.id + " career timeline must record the round");
    assertCleanLabel(entry.title, spec.id + " career title");
    assertCleanLabel(entry.detail, spec.id + " career detail");

    const retro = buildRetrospective(s);
    const retroRound = retro.events.find((e) => String(e.key || e.id || "").includes("round_"));
    assert.ok(retroRound, spec.id + " retrospective must include the round");
    assertCleanLabel(retroRound.title, spec.id + " retrospective title");
  }
});

test("closing Series A+ four times labels Series A through Series D in order", () => {
  let s = makeStudio({ studio: "Series Ladder" }, 5201);
  const seen = [];
  for (let i = 0; i < 4; i++) {
    const next = nextSeriesRoundLabel(s);
    assert.equal(next, "Series " + String.fromCharCode(65 + i) + " VC");
    assert.equal(
      fundingRoundDropdownLabel(s, FUNDING_ROUND_TYPES.series_a),
      next + " (default 18%)",
    );
    s = raise(s, "series_a", { investorName: "Series Investor " + (i + 1), equityPct: 4, amount: 1200 });
    seen.push(s.ownership.rounds.at(-1).roundName);
    assert.equal(s.ownership.shareholders.at(-1).round, seen.at(-1));
    assert.equal(s.corporate.investors.at(-1).round, seen.at(-1));
    assert.equal(s.ownership.lastRoundOutcome.roundName, seen.at(-1));
  }
  assert.deepEqual(seen, ["Series A VC", "Series B VC", "Series C VC", "Series D VC"]);
  assert.equal(nextSeriesRoundLabel(s), "Series E VC");

  const helpers = makeUiHelpers();
  const capitalHtml = capTableAndStartupPanel(s, helpers, { capTableTab: "capital" });
  assert.match(capitalHtml, /Series E VC \(default 18%\)/);
  const historyHtml = capTableAndStartupPanel(s, helpers, { capTableTab: "history" });
  for (const label of seen) assert.match(historyHtml, new RegExp(label));
  assert.doesNotMatch(historyHtml, /undefined|Undefined/);
});

test("Financing Hub Series A makes the next Capital Structure Series A+ round Series B", () => {
  let s = makeStudio({ studio: "Hub Then Cap", startPreset: "venture", cash: 8000 }, 3302);
  s.rules = { ...(s.rules || {}), accept: true };
  s = command(s, "applyForFinancing", { pathId: "vc_series_a" });
  assert.equal(s.startup.lastOutcome.approved, true);
  assert.equal(nextSeriesRoundLabel(s), "Series B VC");
  assert.equal(fundingRoundDropdownLabel(s, FUNDING_ROUND_TYPES.series_a), "Series B VC (default 18%)");

  const helpers = makeUiHelpers();
  const beforeHtml = capTableAndStartupPanel(s, helpers, { capTableTab: "capital" });
  assert.match(beforeHtml, /Series B VC \(default 18%\)/);
  assert.doesNotMatch(beforeHtml, /Series A VC \(default 18%\)/);

  s = raise(s, "series_a", { investorName: "Cap Partners", equityPct: 5, amount: 5000 });
  assert.equal(s.ownership.rounds.at(-1).roundName, "Series B VC");
  assert.equal(s.ownership.shareholders.at(-1).round, "Series B VC");
  assert.equal(s.corporate.investors.at(-1).round, "Series B VC");
  assert.equal(s.ownership.lastRoundOutcome.roundName, "Series B VC");
  assert.equal(nextSeriesRoundLabel(s), "Series C VC");
});

test("legacy saves with missing round fields and undefined career titles are repaired", () => {
  let s = makeStudio({ studio: "Legacy Labels" }, 5301);
  s = raise(s, "seed", { investorName: "Legacy Seed", equityPct: 5, amount: 900 });
  const round = s.ownership.rounds[0];
  delete round.roundName;
  delete round.stage;
  round.investor = undefined;
  s.ownership.shareholders.at(-1).round = undefined;
  s.corporate.investors.at(-1).round = undefined;
  s.ownership.lastRoundOutcome.roundName = undefined;
  s.career = s.career || {};
  s.career.timeline = [
    {
      id: "round_" + round.id,
      week: 0,
      year: 2026,
      category: "Financing",
      title: "Closed undefined Round",
      detail: "Raised funding with undefined.",
    },
  ];
  if (s.startup?.fundingHistory?.length) {
    s.startup.fundingHistory.at(-1).pathGroup = undefined;
    s.startup.fundingHistory.at(-1).name = undefined;
  }

  s = migrate(s);
  initOwnership(s);
  assertCleanLabel(s.ownership.rounds[0].roundName, "migrated roundName");
  assertCleanLabel(s.ownership.shareholders.at(-1).round, "migrated shareholder.round");
  assertCleanLabel(s.corporate.investors.at(-1).round, "migrated investor.round");
  assertCleanLabel(s.ownership.lastRoundOutcome.roundName, "migrated lastRoundOutcome");

  const timeline = syncCareerTimeline(s);
  const entry = timeline.find((e) => e.id === "round_" + round.id);
  assertCleanLabel(entry.title, "repaired career title");
  assertCleanLabel(entry.detail, "repaired career detail");

  const helpers = makeUiHelpers();
  const historyHtml = capTableAndStartupPanel(s, helpers, { capTableTab: "history" });
  assert.doesNotMatch(historyHtml, /undefined|Undefined/);
  assert.match(historyHtml, /Seed VC/);
  assert.ok(Math.abs(capTable(s).exactTotalPct - 100) < 0.001);
});

test("custom funding amounts still use the shared $50K–$50B clamp without changing auto pricing", () => {
  let s = makeStudio({ studio: "Amount Clamp" }, 5401);
  const auto = command(s, "raiseFundingRound", {
    roundType: "angel",
    investorName: "Auto Angel",
    equityPct: 6,
  });
  const autoRound = auto.ownership.rounds.at(-1);
  assert.ok(autoRound.amount >= FUNDING_ROUND_TYPES.angel.minAmount);
  assert.ok(autoRound.amount <= FUNDING_ROUND_TYPES.angel.maxAmount);

  s = makeStudio({ studio: "Amount Clamp Custom" }, 5402);
  s = command(s, "raiseFundingRound", {
    roundType: "angel",
    investorName: "Custom Angel",
    equityPct: 6,
    amount: 50,
  });
  assert.equal(s.ownership.rounds.at(-1).amount, 50);
  assert.equal(s.ownership.rounds.at(-1).roundName, "Angel Round");
});
