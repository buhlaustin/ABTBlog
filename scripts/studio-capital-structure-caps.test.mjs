import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../work/studio-empire/world.js";
import { command } from "../work/studio-empire/engine.js";
import {
  FUNDING_ROUND_TYPES,
  FUNDING_ROUND_AMOUNT_MAX,
  CORPORATE_BOND_PRINCIPAL_MAX,
  CORPORATE_BOND_TERM_YEARS_MAX,
  SHARE_BUYBACK_AMOUNT_MAX,
  capTable,
  currentEquityValuation,
  initOwnership,
  activeBondPrincipal,
} from "../work/studio-empire/ownership.js";
import { capTableAndStartupPanel } from "../work/studio-empire/phase4c-ui.js";
import { money } from "../work/studio-empire/currency.js";

const CONGLOMERATE_VAL_K = 34_600_000; // $34.6B
const TEN_B_K = 10_000_000;
const FOUR_B_K = 4_000_000;
const ONE_T_K = 1_000_000_000;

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
  const field = (label, key, value = "", min, max = 100000) =>
    `<label>${label}<input required name="${key}" value="${esc(value)}" ${
      min == null ? 'maxlength="150"' : 'type="number" min="' + min + '" max="' + max + '"'
    }></label>`;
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

function pinPublicValuation(s, marketCapK) {
  const o = initOwnership(s);
  o.publicCompany.isPublic = true;
  o.publicCompany.ticker = "MEGA";
  o.publicCompany.marketCap = marketCapK;
  o.publicCompany.sharePrice = Math.round(((marketCapK * 1000) / Math.max(1, o.totalShares)) * 100) / 100;
  return s;
}

function conglomerateStudio() {
  const s = create(
    {
      studio: "Apex Conglomerate",
      producer: "Austin",
      year: 2026,
      level: 1,
      startPreset: "conglomerate",
    },
    34600,
  );
  s.cash = CONGLOMERATE_VAL_K;
  return s;
}

function earlyStudio() {
  return create(
    {
      studio: "Garage Pictures",
      producer: "Austin",
      year: 2026,
      level: 1,
      startPreset: "bootstrapped",
    },
    2026,
  );
}

test("capital-structure ceilings: $100B bonds, 30-year notes, $50B rounds, conglomerate auto-size", () => {
  assert.equal(CORPORATE_BOND_PRINCIPAL_MAX, 100_000_000);
  assert.equal(CORPORATE_BOND_TERM_YEARS_MAX, 30);
  assert.equal(FUNDING_ROUND_AMOUNT_MAX, 50_000_000);
  assert.equal(SHARE_BUYBACK_AMOUNT_MAX, 100_000_000);
  assert.equal(FUNDING_ROUND_TYPES.series_a.maxAmount, 5_000_000);
  assert.equal(FUNDING_ROUND_TYPES.pe.maxAmount, 25_000_000);
  assert.equal(FUNDING_ROUND_TYPES.strategic.maxAmount, 15_000_000);
  assert.equal(FUNDING_ROUND_TYPES.angel.maxAmount, 2000);
  assert.equal(FUNDING_ROUND_TYPES.pre_seed.maxAmount, 3000);
  assert.equal(FUNDING_ROUND_TYPES.seed.maxAmount, 10000);
});

test("$34.6B conglomerate can issue a $10B 30-year corporate bond", () => {
  let s = conglomerateStudio();
  assert.equal(currentEquityValuation(s), CONGLOMERATE_VAL_K);

  const cashBefore = s.cash;
  s = command(s, "issueCorporateBond", {
    label: "30-Year Senior Notes",
    principal: TEN_B_K,
    termYears: 30,
    couponRate: 6,
  });
  assert.equal(s.cash, cashBefore + TEN_B_K);
  assert.equal(activeBondPrincipal(s), TEN_B_K);
  assert.equal(s.ownership.bonds[0].maturityWeek, (s.week || 0) + 30 * 52);
});

test("$1T principal and 500-year bonds are still rejected", () => {
  const s = conglomerateStudio();
  assert.throws(
    () =>
      command(s, "issueCorporateBond", {
        label: "Absurd Notes",
        principal: ONE_T_K,
        termYears: 10,
      }),
    /whole number from 500 to 100000000/,
  );
  assert.throws(
    () =>
      command(s, "issueCorporateBond", {
        label: "Century Notes",
        principal: 5000,
        termYears: 500,
      }),
    /whole number from 1 to 30/,
  );
});

test("Career can issue a bond far above 1.5x valuation and pays a higher coupon", () => {
  const careerStudio = () =>
    create(
      {
        studio: "Career Bond Pictures",
        producer: "Austin",
        year: 2026,
        level: 1,
        mode: "Career",
        startPreset: "bootstrapped",
      },
      2026,
    );
  const modestStart = careerStudio();
  const largeStart = careerStudio();
  assert.equal(modestStart.mode, "Career");
  assert.equal(largeStart.mode, "Career");

  const val = currentEquityValuation(largeStart);
  const formerCapacity = Math.max(10000, val * 1.5);
  const largePrincipal = 50000;
  assert.ok(
    largePrincipal > formerCapacity,
    "Career $50M bond must sit far above the former 1.5x valuation limit",
  );

  const modest = command(modestStart, "issueCorporateBond", {
    label: "Modest Notes",
    principal: 500,
    termYears: 5,
  });
  const large = command(largeStart, "issueCorporateBond", {
    label: "Large Notes",
    principal: largePrincipal,
    termYears: 5,
  });
  assert.equal(activeBondPrincipal(large), largePrincipal);
  assert.ok(
    large.ownership.bonds[0].couponRate > modest.ownership.bonds[0].couponRate,
    "larger Career bond must price a higher leverage-based coupon",
  );
  assert.ok(large.ownership.bonds[0].couponRate >= 0.045);
  assert.ok(large.ownership.bonds[0].couponRate <= 0.115);
});

test("$34.6B conglomerate can close $4B+ Strategic and PE rounds, auto-sized and manual", () => {
  const base = conglomerateStudio();
  assert.equal(currentEquityValuation(base), CONGLOMERATE_VAL_K);

  const autoStrategic = command(base, "raiseFundingRound", {
    roundType: "strategic",
    investorName: "Harbor Media",
  });
  const strategicAmt = autoStrategic.ownership.lastRoundOutcome.amount;
  assert.ok(strategicAmt >= FOUR_B_K, "auto Strategic round must clear the old $2B / $250M caps, got " + strategicAmt);
  assert.ok(strategicAmt <= FUNDING_ROUND_TYPES.strategic.maxAmount);

  const autoPe = command(base, "raiseFundingRound", {
    roundType: "pe",
    investorName: "North Peak PE",
  });
  const peAmt = autoPe.ownership.lastRoundOutcome.amount;
  assert.ok(peAmt >= FOUR_B_K, "auto PE round must clear the old $2B / $500M caps, got " + peAmt);
  assert.ok(peAmt <= FUNDING_ROUND_TYPES.pe.maxAmount);

  const manualStrategic = command(base, "raiseFundingRound", {
    roundType: "strategic",
    investorName: "Manual Strategic",
    equityPct: 12,
    amount: FOUR_B_K,
  });
  assert.equal(manualStrategic.ownership.lastRoundOutcome.amount, FOUR_B_K);

  const manualPe = command(base, "raiseFundingRound", {
    roundType: "pe",
    investorName: "Manual PE",
    equityPct: 15,
    amount: 5_000_000,
  });
  assert.equal(manualPe.ownership.lastRoundOutcome.amount, 5_000_000);

  assert.throws(
    () =>
      command(base, "raiseFundingRound", {
        roundType: "pe",
        investorName: "Too Big",
        equityPct: 10,
        amount: FUNDING_ROUND_AMOUNT_MAX + 1,
      }),
    /whole number from 50 to 50000000/,
  );
});

test("early-stage studios keep realistic auto-round caps and can still raise modest amounts", () => {
  let s = earlyStudio();
  s.cash = 5000;
  const seedAuto = command(s, "raiseFundingRound", {
    roundType: "seed",
    investorName: "Seed Partners",
  });
  const seedAmt = seedAuto.ownership.lastRoundOutcome.amount;
  assert.ok(seedAmt >= FUNDING_ROUND_TYPES.seed.minAmount);
  assert.ok(seedAmt <= FUNDING_ROUND_TYPES.seed.maxAmount, "seed auto-size must stay at the early-stage ceiling");

  const angel = command(earlyStudio(), "raiseFundingRound", {
    roundType: "angel",
    investorName: "Angel Desk",
    amount: 1500,
  });
  assert.equal(angel.ownership.lastRoundOutcome.amount, 1500);
  assert.ok(capTable(angel).founderPct >= 10);
});

test("Capital Structure forms expose the raised bond, term, round, and buyback maxima", () => {
  const helpers = makeUiHelpers();
  const mega = conglomerateStudio();
  const html = capTableAndStartupPanel(mega, helpers, { capTableTab: "capital" });

  assert.match(html, /Capital Structure/);
  assert.match(html, /Funding Rounds/);
  assert.match(html, /Corporate Bonds/);
  assert.match(html, new RegExp('name="amount"[^>]*max="' + FUNDING_ROUND_AMOUNT_MAX + '"'));
  assert.match(html, new RegExp('name="principal"[^>]*max="' + CORPORATE_BOND_PRINCIPAL_MAX + '"'));
  assert.match(html, new RegExp('name="termYears"[^>]*max="' + CORPORATE_BOND_TERM_YEARS_MAX + '"'));
  assert.doesNotMatch(html, /name="principal"[^>]*max="1000000"/);
  assert.doesNotMatch(html, /name="amount"[^>]*max="2000000"/);
  assert.doesNotMatch(html, /name="termYears"[^>]*max="10"/);
  assert.doesNotMatch(html, /bond capacity/i);
  assert.doesNotMatch(html, /debt capacity/i);

  const careerHtml = capTableAndStartupPanel(earlyStudio(), helpers, { capTableTab: "capital" });
  assert.match(careerHtml, new RegExp('name="principal"[^>]*max="' + CORPORATE_BOND_PRINCIPAL_MAX + '"'));
  assert.doesNotMatch(careerHtml, /bond capacity/i);
  assert.doesNotMatch(careerHtml, /debt capacity/i);

  const pub = pinPublicValuation(structuredClone(mega), CONGLOMERATE_VAL_K);
  const pubHtml = capTableAndStartupPanel(pub, helpers, { capTableTab: "capital" });
  assert.match(pubHtml, /public markets/);
  assert.doesNotMatch(pubHtml, /Close Funding Round/);
  assert.match(pubHtml, new RegExp('name="principal"[^>]*max="' + CORPORATE_BOND_PRINCIPAL_MAX + '"'));

  const withOutside = command(mega, "raiseFundingRound", {
    roundType: "strategic",
    investorName: "Float Maker",
    equityPct: 10,
    amount: 100000,
  });
  const buybackHtml = capTableAndStartupPanel(withOutside, helpers, { capTableTab: "capital" });
  assert.match(buybackHtml, new RegExp('name="amount"[^>]*max="' + SHARE_BUYBACK_AMOUNT_MAX + '"'));
});
